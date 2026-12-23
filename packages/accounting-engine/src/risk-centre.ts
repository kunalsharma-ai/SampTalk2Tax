import { D, dec, sum, type Dec } from "./money";

/**
 * Risk checks (RISK-006, 009, 010, 011): payroll anomalies, transaction patterns (first-digit law
 * and round amounts), payment approval anomalies and supplier concentration. Every finding is
 * something to check with its reason, never an accusation (RISK-019).
 */

/* ------------------------------------------------------------------ transaction patterns (RISK-009) */

/** Benford's law: expected share of each leading digit 1..9. */
export const BENFORD_EXPECTED = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) =>
  Math.log10(1 + 1 / d),
); // not money

export type BenfordConformity =
  "CLOSE" | "ACCEPTABLE" | "MARGINAL" | "NONCONFORMITY" | "TOO_FEW";

/** The first significant digit of a positive amount (null for zero). */
export function leadingDigit(amount: string): number | null {
  const m = amount.replace(/^[-+]/, "").match(/[1-9]/);
  return m ? Number(m[0]) : null; // not money
}

/**
 * First-digit test on transaction amounts: the share of amounts starting with each digit against
 * Benford's law, the mean absolute deviation and Nigrini's conformity bands (0.006, 0.012, 0.015).
 * Needs at least `minimum` amounts. Digits most over their expected share come first in `excess`.
 */
export function benfordTest(amounts: readonly string[], minimum = 100) {
  const digits = amounts
    .map(leadingDigit)
    .filter((d): d is number => d !== null);
  const n = digits.length;
  const counts = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(
    (d) => digits.filter((x) => x === d).length,
  );
  const rows = counts.map((c, i) => ({
    digit: i + 1,
    count: c,
    actual: n ? c / n : 0,
    expected: BENFORD_EXPECTED[i]!,
  })); // not money
  const mad = n
    ? rows.reduce((t, r) => t + Math.abs(r.actual - r.expected), 0) / 9
    : 0; // not money
  const conformity: BenfordConformity =
    n < minimum
      ? "TOO_FEW"
      : mad <= 0.006
        ? "CLOSE"
        : mad <= 0.012
          ? "ACCEPTABLE"
          : mad <= 0.015
            ? "MARGINAL"
            : "NONCONFORMITY";
  return {
    count: n,
    rows: rows.map((r) => ({
      digit: r.digit,
      count: r.count,
      actual: (r.actual * 100).toFixed(1),
      expected: (r.expected * 100).toFixed(1),
    })), // not money
    mad: mad.toFixed(4),
    conformity,
    excess: rows
      .filter((r) => r.actual - r.expected > 0.02) // not money
      .sort((a, b) => b.actual - b.expected - (a.actual - a.expected))
      .map((r) => r.digit),
  };
}

/** Share of amounts at or above `from` that are whole multiples of `unit` (round amounts). */
export function roundAmountShare(
  amounts: readonly string[],
  unit = "1000",
  from = "10000",
) {
  const big = amounts.map((a) => dec(a).abs()).filter((a) => a.gte(from));
  const round = big.filter((a) => a.mod(unit).isZero());
  return {
    considered: big.length,
    round: round.length,
    share: big.length
      ? new D(round.length)
          .dividedBy(big.length)
          .times(100)
          .toDecimalPlaces(1, D.ROUND_HALF_UP)
          .toFixed(1)
      : null,
  };
}

/* ------------------------------------------------------------------ payroll anomalies (RISK-006) */

export interface PayslipFact {
  employeeId: string;
  name: string;
  /** YYYY-MM. */
  period: string;
  gross: string;
}

export interface EmployeeFact {
  id: string;
  name: string;
  joined: string;
  left: string | null;
}

export type PayrollAnomalyKind =
  "PAID_AFTER_LEAVING" | "PAID_BEFORE_JOINING" | "PAY_JUMP" | "SAME_NAME";

export interface PayrollAnomaly {
  kind: PayrollAnomalyKind;
  employeeId: string;
  name: string;
  period: string;
  severity: "WARNING" | "CRITICAL";
  reason: string;
}

/**
 * Payslips to look at: paid for a month after the month someone left or before the month they
 * joined, gross pay more than `jumpPercent` above the average of their previous three paid months
 * (needs two), and two different employee records with the same name paid in the same month.
 */
export function payrollAnomalies(
  slips: readonly PayslipFact[],
  employees: readonly EmployeeFact[],
  jumpPercent = "25",
): PayrollAnomaly[] {
  const out: PayrollAnomaly[] = [];
  const emp = new Map(employees.map((e) => [e.id, e]));
  const byEmployee = new Map<string, PayslipFact[]>();
  for (const s of slips)
    byEmployee.set(s.employeeId, [...(byEmployee.get(s.employeeId) ?? []), s]);
  for (const [id, list] of byEmployee) {
    const e = emp.get(id);
    const sorted = [...list].sort((a, b) => a.period.localeCompare(b.period));
    sorted.forEach((s, i) => {
      if (e?.left && s.period > e.left.slice(0, 7))
        out.push({
          kind: "PAID_AFTER_LEAVING",
          employeeId: id,
          name: s.name,
          period: s.period,
          severity: "CRITICAL",
          reason: `Paid for ${s.period}, after leaving in ${e.left.slice(0, 7)}.`,
        });
      if (e && s.period < e.joined.slice(0, 7))
        out.push({
          kind: "PAID_BEFORE_JOINING",
          employeeId: id,
          name: s.name,
          period: s.period,
          severity: "WARNING",
          reason: `Paid for ${s.period}, before joining in ${e.joined.slice(0, 7)}.`,
        });
      const prev = sorted.slice(Math.max(0, i - 3), i);
      if (prev.length >= 2) {
        const avg = sum(prev.map((p) => dec(p.gross))).dividedBy(prev.length);
        if (
          avg.gt(0) &&
          dec(s.gross).gt(
            avg.times(new D(100).plus(jumpPercent)).dividedBy(100),
          )
        ) {
          const pct = dec(s.gross)
            .minus(avg)
            .dividedBy(avg)
            .times(100)
            .toDecimalPlaces(0, D.ROUND_HALF_UP)
            .toFixed(0);
          out.push({
            kind: "PAY_JUMP",
            employeeId: id,
            name: s.name,
            period: s.period,
            severity: "WARNING",
            reason: `Gross pay ${pct}% above the average of the ${prev.length} months before.`,
          });
        }
      }
    });
  }
  const norm = (n: string) => n.trim().toLowerCase().replace(/\s+/g, " ");
  const byPeriodName = new Map<string, Set<string>>();
  for (const s of slips) {
    const k = `${s.period}|${norm(s.name)}`;
    byPeriodName.set(k, (byPeriodName.get(k) ?? new Set()).add(s.employeeId));
  }
  for (const [k, ids] of byPeriodName) {
    if (ids.size < 2) continue;
    const [period] = k.split("|");
    for (const id of ids) {
      const s = slips.find((x) => x.employeeId === id && x.period === period)!;
      out.push({
        kind: "SAME_NAME",
        employeeId: id,
        name: s.name,
        period: period!,
        severity: "WARNING",
        reason: `${ids.size} employee records with this name were paid for ${period}.`,
      });
    }
  }
  return out.sort(
    (a, b) =>
      b.period.localeCompare(a.period) ||
      norm(a.name).localeCompare(norm(b.name)) ||
      a.employeeId.localeCompare(b.employeeId) ||
      a.kind.localeCompare(b.kind),
  );
}

/* ------------------------------------------------------------------ approval anomalies (RISK-010) */

export interface ApprovalFact {
  id: string;
  label: string;
  total: string;
  requestedById: string;
  decidedById: string | null;
  approverIds: string[];
  /** ISO timestamps. */
  requestedAt: string;
  decidedAt: string | null;
  status: string;
  /** Approval thresholds that applied to this kind of document. */
  thresholds: string[];
}

export type ApprovalAnomalyKind =
  | "SELF_APPROVED"
  | "QUICK"
  | "OFF_HOURS"
  | "JUST_BELOW_THRESHOLD"
  | "SAME_PAIR";

export interface ApprovalAnomaly {
  kind: ApprovalAnomalyKind;
  requestId: string | null;
  label: string;
  severity: "WARNING" | "CRITICAL";
  reason: string;
  /** The people involved, by id, for the screen to name. */
  people: string[];
}

/**
 * Approval patterns to look at: the requester among the approvers, decided within
 * `quickSeconds`, decided outside 07:00–21:00 or at a weekend (in the offset given, IST by
 * default), a total within `belowPercent`% under an approval threshold, and one approver deciding
 * at least `pairShare`% of one requester's (five or more) requests.
 */
export function approvalAnomalies(
  reqs: readonly ApprovalFact[],
  opts: {
    quickSeconds?: number;
    belowPercent?: string;
    pairShare?: number;
    offsetMinutes?: number;
  } = {},
): ApprovalAnomaly[] {
  const quick = opts.quickSeconds ?? 60;
  const below = dec(opts.belowPercent ?? "5");
  const pairShare = opts.pairShare ?? 80;
  const offset = opts.offsetMinutes ?? 330;
  const out: ApprovalAnomaly[] = [];
  const decided = reqs.filter((r) => r.decidedAt && r.status === "APPROVED");
  for (const r of decided) {
    if (r.approverIds.includes(r.requestedById))
      out.push({
        kind: "SELF_APPROVED",
        requestId: r.id,
        label: r.label,
        severity: "CRITICAL",
        reason: "Approved by the person who asked for approval.",
        people: [r.requestedById],
      });
    const secs = (Date.parse(r.decidedAt!) - Date.parse(r.requestedAt)) / 1000; // not money
    if (secs >= 0 && secs < quick)
      out.push({
        kind: "QUICK",
        requestId: r.id,
        label: r.label,
        severity: "WARNING",
        reason: `Approved ${Math.round(secs)} seconds after it was asked for.`,
        people: r.approverIds,
      }); // not money
    const local = new Date(Date.parse(r.decidedAt!) + offset * 60_000); // not money
    const hour = local.getUTCHours();
    const day = local.getUTCDay();
    if (hour < 7 || hour >= 21 || day === 0 || day === 6)
      out.push({
        kind: "OFF_HOURS",
        requestId: r.id,
        label: r.label,
        severity: "WARNING",
        reason: `Approved ${day === 0 || day === 6 ? "at a weekend" : `at ${String(hour).padStart(2, "0")}:${String(local.getUTCMinutes()).padStart(2, "0")}`}.`,
        people: r.approverIds,
      });
  }
  for (const r of reqs) {
    for (const t of r.thresholds) {
      const th = dec(t);
      if (th.lte(0)) continue;
      const tot = dec(r.total);
      if (
        tot.lt(th) &&
        tot.gte(th.times(new D(100).minus(below)).dividedBy(100))
      ) {
        out.push({
          kind: "JUST_BELOW_THRESHOLD",
          requestId: r.id,
          label: r.label,
          severity: "WARNING",
          reason: `The total is within ${below.toFixed()}% under an approval threshold.`,
          people: [r.requestedById],
        });
        break;
      }
    }
  }
  const pairs = new Map<string, Map<string, number>>();
  for (const r of decided) {
    const m = pairs.get(r.requestedById) ?? new Map<string, number>();
    for (const a of new Set(r.approverIds)) m.set(a, (m.get(a) ?? 0) + 1);
    pairs.set(r.requestedById, m);
  }
  for (const [requester, m] of pairs) {
    const total = decided.filter((r) => r.requestedById === requester).length;
    if (total < 5) continue;
    for (const [approver, n] of m) {
      if (approver === requester) continue;
      const share = Math.round((n / total) * 100); // not money
      if (share >= pairShare)
        out.push({
          kind: "SAME_PAIR",
          requestId: null,
          label: `${n} of ${total} requests`,
          severity: "WARNING",
          reason: `One approver decided ${share}% of one person's requests.`,
          people: [requester, approver],
        });
    }
  }
  return out;
}

/* ------------------------------------------------------------------ supplier concentration (RISK-011) */

/**
 * How dependent spending is on few suppliers: the largest supplier's share, the top three's, and
 * the Herfindahl–Hirschman index (sum of squared % shares, 0–10,000). HIGH when one supplier has
 * 40% or more or the index is 2,500 or more; MEDIUM from 25% or 1,500.
 */
export function supplierConcentration(
  spend: readonly { id: string; name: string; amount: string }[],
  scale = 2,
) {
  const pos = spend
    .filter((s) => dec(s.amount).gt(0))
    .sort((a, b) => dec(b.amount).comparedTo(dec(a.amount)));
  const total = sum(pos.map((s) => dec(s.amount)));
  const share = (v: Dec) =>
    total.isZero() ? new D(0) : v.dividedBy(total).times(100);
  const shares = pos.map((s) => share(dec(s.amount)));
  const hhi = sum(shares.map((s) => s.times(s))).toDecimalPlaces(
    0,
    D.ROUND_HALF_UP,
  );
  const top = shares[0] ?? new D(0);
  const top3 = sum(shares.slice(0, 3));
  const level =
    top.gte(40) || hhi.gte(2500)
      ? "HIGH"
      : top.gte(25) || hhi.gte(1500)
        ? "MEDIUM"
        : "LOW";
  return {
    total: total.toFixed(scale),
    suppliers: pos.length,
    top: pos
      .slice(0, 5)
      .map((s, i) => ({
        id: s.id,
        name: s.name,
        amount: dec(s.amount).toFixed(scale),
        share: shares[i]!.toDecimalPlaces(1, D.ROUND_HALF_UP).toFixed(1),
      })),
    topShare: top.toDecimalPlaces(1, D.ROUND_HALF_UP).toFixed(1),
    top3Share: top3.toDecimalPlaces(1, D.ROUND_HALF_UP).toFixed(1),
    hhi: hhi.toFixed(0),
    level: pos.length ? level : ("LOW" as const),
  };
}
