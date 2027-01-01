import { Injectable } from "@nestjs/common";
import {
  CONNECTORS,
  type IntegrationConnectionFact,
  integrationHealth,
} from "@talk2tax/accounting-engine";
import { DocumentStoreService } from "../common/document-store.service";
import { PrismaService } from "../common/prisma.service";
import { runAsSystem } from "../common/tenant-context";
import {
  bankConnections,
  bankProviderSettings,
} from "../db/collections/bank-providers";
import { integrationConnections } from "../db/collections/integration-platform";

/** How far back automation deliveries count: the latest one per organisation in this window decides. */
const DELIVERY_DAYS = 7;
const INTEGRATIONS = [
  "AI provider",
  "Email",
  "Bank data provider keys",
  "Bank connections",
  "Automation webhooks",
  "Automation API calls",
];
const CONSENT_PROBLEM: Record<string, string> = {
  EXPIRED: "Bank consent expired",
  SUSPENDED: "Bank connection suspended",
  REJECTED: "Bank consent refused",
};

/**
 * Integration health for platform staff (ADMIN-014): the state of every organisation's connections
 * to outside services, from what the app already records when it tests, syncs or delivers. Reads
 * connection metadata only: no records, amounts, account names or secrets.
 */
@Injectable()
export class PlatformIntegrationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly store: DocumentStoreService,
  ) {}

  async health(now = new Date()) {
    const facts: IntegrationConnectionFact[] = [];
    const settings = await runAsSystem(() =>
      this.prisma.orgIntegration.findMany({
        where: { enabled: true },
        select: {
          orgId: true,
          kind: true,
          testStatus: true,
          testMessage: true,
          testedAt: true,
        },
      }),
    );
    for (const s of settings)
      facts.push({
        integration: s.kind === "AI_ANTHROPIC" ? "AI provider" : "Email",
        orgId: s.orgId,
        state:
          s.testStatus === "OK"
            ? "OK"
            : s.testStatus === "FAILED"
              ? "FAILING"
              : "UNTESTED",
        problem: s.testStatus === "FAILED" ? s.testMessage : null,
        at: s.testedAt,
      });

    const names = new Map(CONNECTORS.map((c) => [c.key, c.name]));
    const connections = await runAsSystem(() =>
      this.store
        .collection(integrationConnections)
        .find(
          { enabled: true },
          {
            projection: {
              orgId: 1,
              connector: 1,
              status: 1,
              lastError: 1,
              lastSyncAt: 1,
            },
          },
        ),
    );
    for (const c of connections)
      facts.push({
        integration: names.get(c.connector) ?? c.connector,
        orgId: c.orgId,
        state:
          c.status === "NEEDS_ATTENTION"
            ? "FAILING"
            : c.lastSyncAt
              ? "OK"
              : "UNTESTED",
        problem:
          c.status === "NEEDS_ATTENTION"
            ? (c.lastError?.message ?? null)
            : null,
        at: c.lastError?.at ?? c.lastSyncAt,
      });

    const providers = await runAsSystem(() =>
      this.store
        .collection(bankProviderSettings)
        .find(
          { enabled: true },
          { projection: { orgId: 1, lastCheckedAt: 1, lastCheckError: 1 } },
        ),
    );
    for (const p of providers)
      facts.push({
        integration: "Bank data provider keys",
        orgId: p.orgId,
        state: p.lastCheckError
          ? "FAILING"
          : p.lastCheckedAt
            ? "OK"
            : "UNTESTED",
        problem: p.lastCheckError,
        at: p.lastCheckedAt,
      });

    const banks = await runAsSystem(() =>
      this.store
        .collection(bankConnections)
        .find(
          {},
          {
            projection: {
              orgId: 1,
              state: 1,
              lastSyncAt: 1,
              lastSyncResult: 1,
              updatedAt: 1,
            },
          },
        ),
    );
    for (const b of banks) {
      const consent = CONSENT_PROBLEM[b.state];
      const syncError =
        b.state === "LINKED" ? (b.lastSyncResult?.error ?? null) : null;
      facts.push({
        integration: "Bank connections",
        orgId: b.orgId,
        state:
          consent || syncError
            ? "FAILING"
            : b.state === "LINKED" && b.lastSyncAt
              ? "OK"
              : "UNTESTED",
        problem: consent ?? syncError,
        at: syncError ? b.lastSyncAt : consent ? b.updatedAt : b.lastSyncAt,
      });
    }

    // Automation deliveries: the latest finished webhook and API call per organisation decides.
    const since = new Date(now.getTime() - DELIVERY_DAYS * 86_400_000);
    const runs = await runAsSystem(() =>
      this.prisma.workflowActionRun.findMany({
        where: {
          type: { in: ["WEBHOOK", "CALL_API"] },
          status: { in: ["SUCCEEDED", "FAILED"] },
          finishedAt: { gte: since },
        },
        orderBy: { finishedAt: "desc" },
        select: {
          orgId: true,
          type: true,
          status: true,
          error: true,
          finishedAt: true,
        },
      }),
    );
    const seen = new Set<string>();
    for (const r of runs) {
      const key = `${r.orgId}:${r.type}`;
      if (seen.has(key)) continue;
      seen.add(key);
      facts.push({
        integration:
          r.type === "WEBHOOK" ? "Automation webhooks" : "Automation API calls",
        orgId: r.orgId,
        state: r.status === "FAILED" ? "FAILING" : "OK",
        problem: r.status === "FAILED" ? r.error : null,
        at: r.finishedAt,
      });
    }

    const result = integrationHealth(facts, INTEGRATIONS);
    const orgIds = [...new Set(result.attention.map((a) => a.orgId))];
    const orgs = orgIds.length
      ? await runAsSystem(() =>
          this.prisma.organization.findMany({
            where: { id: { in: orgIds } },
            select: { id: true, name: true },
          }),
        )
      : [];
    const orgName = new Map(orgs.map((o) => [o.id, o.name]));
    return {
      generatedAt: now.toISOString(),
      deliveryWindowDays: DELIVERY_DAYS,
      totals: result.totals,
      integrations: result.rows,
      attention: result.attention
        .slice(0, 200)
        .map((a) => ({ ...a, organisation: orgName.get(a.orgId) ?? null })),
    };
  }
}
