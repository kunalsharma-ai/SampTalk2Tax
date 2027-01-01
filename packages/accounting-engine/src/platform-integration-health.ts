/**
 * Integration health across the platform (ADMIN-014): each organisation's connections to outside
 * services reduced to one state, then counted per integration with a list of what needs attention.
 * Only connection metadata goes in: never records, amounts or account details.
 */
export type IntegrationState = "OK" | "FAILING" | "UNTESTED";

export interface IntegrationConnectionFact {
  integration: string;
  orgId: string;
  state: IntegrationState;
  /** What went wrong, as the provider or the check said it; null when nothing did. */
  problem: string | null;
  /** When the state was last known: the last check, sync or delivery. */
  at: Date | null;
}

export interface IntegrationHealthRow {
  integration: string;
  connections: number;
  organisations: number;
  ok: number;
  failing: number;
  untested: number;
  lastFailureAt: string | null;
  health: "HEALTHY" | "DEGRADED" | "DOWN" | "UNUSED";
}

export const MAX_PROBLEM_LENGTH = 200;
/** At or above this share of failing connections an integration counts as down, not degraded. */
export const DOWN_SHARE = 0.5;

export function integrationHealth(
  facts: readonly IntegrationConnectionFact[],
  integrations: readonly string[] = [],
) {
  const by = new Map<string, IntegrationConnectionFact[]>();
  for (const name of integrations) by.set(name, []);
  for (const f of facts)
    by.set(f.integration, [...(by.get(f.integration) ?? []), f]);
  const rows: IntegrationHealthRow[] = [...by.entries()].map(
    ([integration, list]) => {
      const failing = list.filter((f) => f.state === "FAILING");
      const ok = list.filter((f) => f.state === "OK").length;
      const last = failing.reduce<Date | null>(
        (m, f) => (f.at && (!m || f.at > m) ? f.at : m),
        null,
      );
      const tested = ok + failing.length;
      const health: IntegrationHealthRow["health"] = !list.length
        ? "UNUSED"
        : !failing.length
          ? "HEALTHY"
          : tested > 0 && failing.length / tested >= DOWN_SHARE
            ? "DOWN"
            : "DEGRADED";
      return {
        integration,
        connections: list.length,
        organisations: new Set(list.map((f) => f.orgId)).size,
        ok,
        failing: failing.length,
        untested: list.length - tested,
        lastFailureAt: last?.toISOString() ?? null,
        health,
      };
    },
  );
  const order = { DOWN: 0, DEGRADED: 1, HEALTHY: 2, UNUSED: 3 };
  rows.sort(
    (a, b) =>
      order[a.health] - order[b.health] ||
      b.failing - a.failing ||
      a.integration.localeCompare(b.integration),
  );
  const attention = facts
    .filter((f) => f.state === "FAILING")
    .sort((a, b) => (b.at?.getTime() ?? 0) - (a.at?.getTime() ?? 0))
    .map((f) => ({
      integration: f.integration,
      orgId: f.orgId,
      problem: cleanProblem(f.problem),
      at: f.at?.toISOString() ?? null,
    }));
  return {
    rows,
    attention,
    totals: {
      connections: facts.length,
      failing: attention.length,
      organisationsAffected: new Set(attention.map((a) => a.orgId)).size,
    },
  };
}

/** One line, at most 200 characters, with anything that looks like a key or long token masked. */
export function cleanProblem(p: string | null): string {
  if (!p) return "Failed";
  const line = p
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[A-Za-z0-9_-]{24,}/g, "…");
  return line.length > MAX_PROBLEM_LENGTH
    ? `${line.slice(0, MAX_PROBLEM_LENGTH - 1)}…`
    : line || "Failed";
}
