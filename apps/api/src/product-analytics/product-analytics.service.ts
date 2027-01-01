import { Injectable } from "@nestjs/common";
import {
  type ActionCount,
  featureAdoption,
  unmappedActions,
} from "@talk2tax/accounting-engine";
import { Prisma } from "@talk2tax/database";
import { PrismaService } from "../common/prisma.service";
import { runAsSystem } from "../common/tenant-context";

const DAY = 86_400_000;
export const WINDOWS = [7, 30, 90] as const;

/**
 * Product analytics for platform staff (ADMIN-016): active organisations and people, sign-ups and
 * adoption per product area, from audit-trail action counts. Counts only: no organisation is named
 * and no record, amount or detail of an event is read.
 */
@Injectable()
export class ProductAnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Product use only: what members did in their organisations, not platform staff or support. */
  private use(from: Date, to: Date): Prisma.AuditEventWhereInput {
    return {
      orgId: { not: null },
      createdAt: { gte: from, lt: to },
      NOT: [
        { action: { startsWith: "platform." } },
        { action: { startsWith: "support." } },
      ],
    };
  }

  private async distinct(
    by: "orgId" | "actorId",
    from: Date,
    to: Date,
  ): Promise<number> {
    const where = {
      AND: [
        this.use(from, to),
        ...(by === "actorId" ? [{ actorId: { not: null } }] : []),
      ],
    };
    const rows = await runAsSystem(() =>
      this.prisma.auditEvent.groupBy({ by: [by], where, _count: true }),
    );
    return rows.length;
  }

  private async counts(from: Date, to: Date): Promise<ActionCount[]> {
    const rows = await runAsSystem(() =>
      this.prisma.auditEvent.groupBy({
        by: ["orgId", "action"],
        where: this.use(from, to),
        _count: true,
      }),
    );
    return rows.map((r) => ({
      orgId: r.orgId!,
      action: r.action,
      count:
        typeof r._count === "number"
          ? r._count
          : Number((r._count as { _all?: number })._all ?? 0),
    }));
  }

  async report(days: (typeof WINDOWS)[number], now = new Date()) {
    const start = new Date(now.getTime() - days * DAY);
    const before = new Date(start.getTime() - days * DAY);
    const [
      current,
      previous,
      activeOrgs,
      previousOrgs,
      peopleDay,
      peopleWeek,
      peopleMonth,
      organisations,
      newOrgs,
      newPeople,
    ] = await Promise.all([
      this.counts(start, now),
      this.counts(before, start),
      this.distinct("orgId", start, now),
      this.distinct("orgId", before, start),
      this.distinct("actorId", new Date(now.getTime() - DAY), now),
      this.distinct("actorId", new Date(now.getTime() - 7 * DAY), now),
      this.distinct("actorId", new Date(now.getTime() - 30 * DAY), now),
      runAsSystem(() => this.prisma.organization.count()),
      runAsSystem(() =>
        this.prisma.organization.count({
          where: { createdAt: { gte: start } },
        }),
      ),
      runAsSystem(() =>
        this.prisma.user.count({ where: { createdAt: { gte: start } } }),
      ),
    ]);
    return {
      days,
      from: start.toISOString(),
      to: now.toISOString(),
      organisations: {
        total: organisations,
        active: activeOrgs,
        activeBefore: previousOrgs,
        new: newOrgs,
      },
      people: {
        activeLastDay: peopleDay,
        activeLast7Days: peopleWeek,
        activeLast30Days: peopleMonth,
        newInWindow: newPeople,
      },
      areas: featureAdoption(current, previous, activeOrgs),
      unmapped: unmappedActions(current, 10),
    };
  }
}
