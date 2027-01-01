import { Injectable } from "@nestjs/common";
import { Prisma } from "@talk2tax/database";
import { PrismaService } from "../common/prisma.service";
import { runAsSystem } from "../common/tenant-context";
import { SECURITY_EVENTS } from "../security-monitor/security-monitor.service";

/**
 * Audit log search for platform staff (ADMIN-013). Only the platform's own part of the audit trail:
 * what staff did (`platform.*`), support access to organisations (`support.access_*`), security
 * events and the alerts raised from them. Never an organisation's bookkeeping events: those stay
 * behind membership in the organisation's own audit trail.
 */
export const AUDIT_KINDS = ["staff", "support", "security", "alerts"] as const;
export type AuditKind = (typeof AUDIT_KINDS)[number];

const SUPPORT_ACTIONS = ["support.access_granted", "support.access_revoked"];
const SECURITY_ACTIONS = Object.keys(SECURITY_EVENTS).filter(
  (a) => !a.startsWith("platform."),
);
/** From events that organisations' members caused, only these details are shown; staff and system events show theirs in full. */
const MEMBER_EVENT_DETAILS = [
  "ip",
  "reason",
  "result",
  "role",
  "fromRole",
  "toRole",
  "device",
  "count",
  "sessionsEnded",
];

export function kindOf(action: string): AuditKind | null {
  if (action.startsWith("platform.")) return "staff";
  if (SUPPORT_ACTIONS.includes(action)) return "support";
  if (action.startsWith("security.")) return "alerts";
  if (SECURITY_ACTIONS.includes(action)) return "security";
  return null;
}

function whereFor(kind: AuditKind | undefined): Prisma.AuditEventWhereInput {
  const parts: Record<AuditKind, Prisma.AuditEventWhereInput> = {
    staff: { action: { startsWith: "platform." } },
    support: { action: { in: SUPPORT_ACTIONS } },
    alerts: { action: { startsWith: "security." } },
    security: { action: { in: SECURITY_ACTIONS } },
  };
  return kind ? parts[kind] : { OR: AUDIT_KINDS.map((k) => parts[k]) };
}

export interface AuditSearch {
  kind?: AuditKind;
  action?: string;
  actor?: string;
  orgId?: string;
  from?: string;
  to?: string;
  before?: string;
  limit: number;
}

@Injectable()
export class PlatformAuditService {
  constructor(private readonly prisma: PrismaService) {}

  async search(q: AuditSearch) {
    const and: Prisma.AuditEventWhereInput[] = [whereFor(q.kind)];
    if (q.action) and.push({ action: q.action });
    if (q.orgId) and.push({ orgId: q.orgId });
    if (q.from)
      and.push({ createdAt: { gte: new Date(`${q.from}T00:00:00.000Z`) } });
    if (q.to)
      and.push({
        createdAt: {
          lt: new Date(
            new Date(`${q.to}T00:00:00.000Z`).getTime() + 86_400_000,
          ),
        },
      });
    if (q.before) and.push({ id: { lt: BigInt(q.before) } });
    let noMatch = false;
    if (q.actor) {
      const term = q.actor.trim().toLowerCase();
      const people = await runAsSystem(() =>
        this.prisma.user.findMany({
          where: {
            OR: [
              { email: { contains: term, mode: "insensitive" } },
              { name: { contains: term, mode: "insensitive" } },
            ],
          },
          select: { id: true },
          take: 200,
        }),
      );
      if (!people.length) noMatch = true;
      and.push({ actorId: { in: people.map((p) => p.id) } });
    }
    const rows = noMatch
      ? []
      : await runAsSystem(() =>
          this.prisma.auditEvent.findMany({
            where: { AND: and },
            orderBy: { id: "desc" },
            take: q.limit + 1,
            select: {
              id: true,
              orgId: true,
              actorId: true,
              action: true,
              entityType: true,
              entityId: true,
              data: true,
              createdAt: true,
            },
          }),
        );
    const page = rows.slice(0, q.limit);
    const userIds = [
      ...new Set(page.map((r) => r.actorId).filter((x): x is string => !!x)),
    ];
    const orgIds = [
      ...new Set(page.map((r) => r.orgId).filter((x): x is string => !!x)),
    ];
    const [users, orgs] = await Promise.all([
      userIds.length
        ? runAsSystem(() =>
            this.prisma.user.findMany({
              where: { id: { in: userIds } },
              select: { id: true, name: true, email: true, platformRole: true },
            }),
          )
        : [],
      orgIds.length
        ? runAsSystem(() =>
            this.prisma.organization.findMany({
              where: { id: { in: orgIds } },
              select: { id: true, name: true },
            }),
          )
        : [],
    ]);
    const who = new Map(users.map((u) => [u.id, u]));
    const orgName = new Map(orgs.map((o) => [o.id, o.name]));
    return {
      events: page.map((r) => {
        const kind = kindOf(r.action)!;
        const raw =
          r.data && typeof r.data === "object" && !Array.isArray(r.data)
            ? (r.data as Record<string, unknown>)
            : {};
        const details =
          kind === "security"
            ? Object.fromEntries(
                Object.entries(raw).filter(([k]) =>
                  MEMBER_EVENT_DETAILS.includes(k),
                ),
              )
            : raw;
        const actor = r.actorId ? who.get(r.actorId) : undefined;
        return {
          id: r.id.toString(),
          at: r.createdAt.toISOString(),
          kind,
          action: r.action,
          title: SECURITY_EVENTS[r.action]?.title ?? null,
          severity: SECURITY_EVENTS[r.action]?.severity ?? null,
          actor: actor
            ? {
                name: actor.name,
                email: actor.email,
                staff: actor.platformRole !== null,
              }
            : null,
          organisation: r.orgId
            ? { id: r.orgId, name: orgName.get(r.orgId) ?? null }
            : null,
          entityType: r.entityType,
          entityId: r.entityId,
          details,
        };
      }),
      next: rows.length > q.limit ? page[page.length - 1]!.id.toString() : null,
    };
  }

  /** The actions that can be filtered on, for the search form. */
  async actions() {
    const rows = await runAsSystem(() =>
      this.prisma.auditEvent.findMany({
        where: whereFor(undefined),
        distinct: ["action"],
        select: { action: true },
      }),
    );
    return rows
      .map((r) => ({ action: r.action, kind: kindOf(r.action)! }))
      .sort((a, b) => a.action.localeCompare(b.action));
  }
}
