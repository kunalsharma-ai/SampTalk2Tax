import {
  usageLevel,
  usageMonth,
  usageMonthRange,
  type UsageLevel,
} from "./usage";

/**
 * API usage plans (SUBS-022): each plan includes a number of calls to the public API with an API
 * key a month (PlanLimits.apiRequestsPerMonth), counted per organisation from the first of the
 * month, India time, like the other monthly limits. A call past the limit is refused until the
 * month turns; the plan, or an enterprise contract, can allow more.
 */
export interface ApiQuota extends UsageLevel {
  month: string;
  resetsAt: Date;
}

/** Where an organisation stands against its API limit this month. */
export function apiQuota(
  used: number,
  limit: number | null,
  now: Date,
): ApiQuota {
  const month = usageMonth(now);
  return {
    ...usageLevel(used, limit),
    month,
    resetsAt: usageMonthRange(month).end,
  };
}

/** The headers a public API answer carries, so an integration can slow down before it is refused. */
export function apiQuotaHeaders(
  q: Pick<ApiQuota, "limit" | "remaining" | "resetsAt">,
): Record<string, string> {
  if (q.limit === null) return {};
  return {
    "X-Api-Quota-Limit": String(q.limit),
    "X-Api-Quota-Remaining": String(q.remaining ?? 0),
    "X-Api-Quota-Reset": q.resetsAt.toISOString(),
  };
}

/** What a refused call is told. */
export function apiQuotaMessage(
  plan: string,
  limit: number,
  resetsAt: Date,
): string {
  const when = new Date(resetsAt.getTime() + 5.5 * 3_600_000)
    .toISOString()
    .slice(0, 10);
  return `The ${plan} plan includes ${limit.toLocaleString("en-IN")} API request${limit === 1 ? "" : "s"} a month, and this month's are used up. They start again on ${when}; a larger plan includes more.`;
}
