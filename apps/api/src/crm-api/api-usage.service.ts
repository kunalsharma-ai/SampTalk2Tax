import { HttpException, HttpStatus, Injectable } from "@nestjs/common";
import {
  apiQuota,
  apiQuotaMessage,
  usageMonth,
  type ApiQuota,
} from "@talk2tax/accounting-engine";
import { isDuplicateKeyError } from "@talk2tax/document-db";
import { randomUUID } from "node:crypto";
import { planLimits } from "../billing/limits";
import { DocumentStoreService } from "../common/document-store.service";
import { PrismaService, withSystemAccess } from "../common/prisma.service";
import { runAsSystem } from "../common/tenant-context";
import {
  apiUsageMonths,
  type ApiUsageMonthDoc,
} from "../db/collections/api-usage";

/**
 * API usage plans (SUBS-022): counts each call to the public API with an API key against the
 * organisation's plan (or enterprise contract) for the month, and refuses calls past it with
 * 429 API_QUOTA_REACHED until the month turns. The count is one atomic update: a call is let
 * through only while the month's count is below the limit (read and written in one transaction, so
 * servers counting at the same moment conflict and retry), so many servers at once cannot pass it.
 */
@Injectable()
export class ApiUsageService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly store: DocumentStoreService,
  ) {}

  private limits(orgId: string) {
    return this.prisma.$transaction(async (tx) =>
      withSystemAccess(tx, () => planLimits(tx, orgId)),
    );
  }

  /** Counts one call, or refuses it when the month's limit is reached. */
  async take(orgId: string, now = new Date()): Promise<ApiQuota> {
    const p = await this.limits(orgId);
    const limit = p?.limits.apiRequestsPerMonth ?? null;
    const month = usageMonth(now);
    const col = () => this.store.collection(apiUsageMonths);
    const inc = (filter: Record<string, unknown>, field: "count" | "refused") =>
      runAsSystem(() =>
        col().findOneAndUpdate(
          { orgId, month, ...filter },
          { $inc: { [field]: 1 }, $set: { updatedAt: now } },
        ),
      );
    let row: ApiUsageMonthDoc | null = await inc(
      limit === null ? {} : { count: { $lt: limit } },
      "count",
    );
    if (!row && limit !== 0) {
      // The first call of the month: start the count. A server that starts it at the same moment
      // wins the unique index, and this one goes back to counting on its row.
      try {
        const first = {
          id: randomUUID(),
          orgId,
          month,
          count: 1,
          refused: 0,
          createdAt: now,
          updatedAt: now,
        } as ApiUsageMonthDoc;
        await runAsSystem(() => col().insertOne(first));
        row = first;
      } catch (e) {
        if (!isDuplicateKeyError(e)) throw e;
        row = await inc(
          limit === null ? {} : { count: { $lt: limit } },
          "count",
        );
      }
    }
    if (!row) {
      const at = await inc({}, "refused");
      const q = apiQuota(at?.count ?? 0, limit, now);
      throw new HttpException(
        {
          error: "API_QUOTA_REACHED",
          message: apiQuotaMessage(
            p?.plan ?? "current",
            limit ?? 0,
            q.resetsAt,
          ),
          limit,
          resetsAt: q.resetsAt.toISOString(),
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    return apiQuota(Math.min(row.count, limit ?? row.count), limit, now);
  }

  /** This month's calls and refusals for an organisation, against its limit. */
  async forOrg(orgId: string, now = new Date()) {
    const month = usageMonth(now);
    const [p, row] = [
      await this.limits(orgId),
      await runAsSystem(() =>
        this.store.collection(apiUsageMonths).findOne({ orgId, month }),
      ),
    ];
    const limit = p?.limits.apiRequestsPerMonth ?? null;
    return {
      ...apiQuota(
        Math.min(row?.count ?? 0, limit ?? Number.MAX_SAFE_INTEGER),
        limit,
        now,
      ),
      refused: row?.refused ?? 0,
    };
  }

  /** Every organisation's calls in a month (platform administration). */
  async month(month: string) {
    const rows = await runAsSystem(() =>
      this.store.collection(apiUsageMonths).find({ month }),
    );
    return new Map(
      rows.map((r) => [r.orgId, { count: r.count, refused: r.refused }]),
    );
  }
}
