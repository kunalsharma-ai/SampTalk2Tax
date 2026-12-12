/**
 * Variable pay for a month (PAY-008 commissions, PAY-010 overtime, PAY-012 attendance) and
 * overtime prediction (PAY-029).
 *
 * Overtime is paid at a multiple of the ordinary hourly rate, the ordinary rate being the month's
 * wages (basic and other wage components) over working days × hours a day. The defaults (twice
 * the ordinary rate, 26 days of 8 hours) follow the Factories Act practice and need review by a
 * payroll professional for each establishment. All money is decimal.
 */
import { D, type Dec } from "./money";

export type PayInputKind = "COMMISSION" | "OVERTIME" | "INCENTIVE" | "ARREARS";
export const PAY_INPUT_KINDS: readonly PayInputKind[] = [
  "COMMISSION",
  "OVERTIME",
  "INCENTIVE",
  "ARREARS",
];
export const PAY_INPUT_LABEL: Record<PayInputKind, string> = {
  COMMISSION: "Commission",
  OVERTIME: "Overtime",
  INCENTIVE: "Incentive",
  ARREARS: "Arrears",
};

export interface OvertimeRules {
  /** Overtime pay as a multiple of the ordinary hourly rate. */
  multiplier: string;
  hoursPerDay: string;
  daysPerMonth: string;
}
export const DEFAULT_OVERTIME_RULES: OvertimeRules = {
  multiplier: "2",
  hoursPerDay: "8",
  daysPerMonth: "26",
};

export function overtimeRulesIssues(r: OvertimeRules): string[] {
  const issues: string[] = [];
  const num = (v: string) => /^\d{1,3}(\.\d{1,2})?$/.test(v ?? "");
  if (
    !num(r.multiplier) ||
    new D(r.multiplier).lt(1) ||
    new D(r.multiplier).gt(5)
  )
    issues.push("The overtime multiple must be between 1 and 5");
  if (
    !num(r.hoursPerDay) ||
    new D(r.hoursPerDay).lte(0) ||
    new D(r.hoursPerDay).gt(24)
  )
    issues.push("Hours a day must be more than 0 and at most 24");
  if (
    !num(r.daysPerMonth) ||
    new D(r.daysPerMonth).lt(1) ||
    new D(r.daysPerMonth).gt(31)
  )
    issues.push("Working days a month must be between 1 and 31");
  return issues;
}

/** Overtime pay an hour: monthly wages / (days × hours) × multiple, to the paisa. */
export function overtimeHourlyRate(
  monthlyWages: string | Dec,
  r: OvertimeRules = DEFAULT_OVERTIME_RULES,
): Dec {
  return new D(monthlyWages)
    .div(new D(r.daysPerMonth).times(r.hoursPerDay))
    .times(r.multiplier)
    .toDecimalPlaces(2);
}

/** Commission on an amount (sales, collections) at a rate, to the paisa. */
export function commissionOn(
  base: string | Dec,
  ratePercent: string | Dec,
): Dec {
  return new D(base).times(ratePercent).div(100).toDecimalPlaces(2);
}

export interface PayInputDraft {
  kind: PayInputKind;
  description: string;
  hours?: string | null;
  rate?: string | null;
  /** Commission base (sales or collections) when the amount is worked out from a rate. */
  base?: string | null;
  amount?: string | null;
}

/**
 * The amount of a pay input and why it cannot be saved. Overtime takes hours and a rate (or the
 * rate worked out from wages); commission takes an amount, or a base and a rate percent.
 */
export function resolvePayInput(
  d: PayInputDraft,
  ctx: { monthlyWages: string; rules?: OvertimeRules },
): { amount: Dec | null; rate: Dec | null; issues: string[] } {
  const issues: string[] = [];
  const money = (v: string | null | undefined) =>
    v != null && v !== "" && /^\d{1,13}(\.\d{1,2})?$/.test(v);
  if (!PAY_INPUT_KINDS.includes(d.kind))
    return { amount: null, rate: null, issues: ["Unknown kind of pay"] };
  if (!d.description?.trim()) issues.push("Describe what it is for");
  if (d.kind === "OVERTIME") {
    if (!/^\d{1,3}(\.\d{1,2})?$/.test(d.hours ?? "") || new D(d.hours!).lte(0))
      issues.push("Enter the overtime hours, more than 0");
    if (d.rate != null && d.rate !== "" && !money(d.rate))
      issues.push("The hourly rate must be an amount");
    if (issues.length) return { amount: null, rate: null, issues };
    const rate = d.rate
      ? new D(d.rate)
      : overtimeHourlyRate(ctx.monthlyWages, ctx.rules);
    return { amount: rate.times(d.hours!).toDecimalPlaces(2), rate, issues };
  }
  if (d.kind === "COMMISSION" && d.base != null && d.base !== "") {
    if (!money(d.base)) issues.push("The commission base must be an amount");
    if (!/^\d{1,3}(\.\d{1,2})?$/.test(d.rate ?? "") || new D(d.rate!).gt(100))
      issues.push("The commission rate must be a percentage up to 100");
    if (issues.length) return { amount: null, rate: null, issues };
    return {
      amount: commissionOn(d.base, d.rate!),
      rate: new D(d.rate!),
      issues,
    };
  }
  if (!money(d.amount) || new D(d.amount!).lte(0))
    issues.push("Enter an amount more than 0");
  return issues.length
    ? { amount: null, rate: null, issues }
    : { amount: new D(d.amount!), rate: null, issues };
}

// ------------------------------------------------------------------ attendance (PAY-012)

export interface AttendanceRow {
  line: number;
  code: string;
  daysPresent: string;
  unpaidAbsenceDays: string;
  overtimeHours: string;
}

/**
 * Attendance exported by a time-and-attendance system, as CSV with a header row naming the
 * columns: employee code, days present, unpaid absence days, overtime hours (names matched
 * loosely; absence and overtime may be left out). Half days allowed.
 */
export function parseAttendanceCsv(text: string): {
  rows: AttendanceRow[];
  issues: string[];
} {
  const lines = text
    .replace(/^﻿/, "")
    .split(/\r?\n/)
    .filter((l) => l.trim());
  if (!lines.length) return { rows: [], issues: ["The file is empty"] };
  const split = (l: string) =>
    l.split(",").map((c) =>
      c
        .trim()
        .replace(/^"(.*)"$/, "$1")
        .trim(),
    );
  const head = split(lines[0]!).map((h) => h.toLowerCase());
  const col = (...names: RegExp[]) =>
    head.findIndex((h) => names.some((n) => n.test(h)));
  const iCode = col(/code/, /employee/, /emp/);
  const iPresent = col(/present/, /worked/);
  const iAbsent = col(/absen/, /lop/, /unpaid/);
  const iOt = col(/overtime/, /\bot\b/);
  const issues: string[] = [];
  if (iCode < 0) issues.push("No employee code column");
  if (iPresent < 0) issues.push("No days present column");
  if (issues.length) return { rows: [], issues };
  const days = /^\d{1,2}(\.[05])?$/;
  const rows: AttendanceRow[] = [];
  const seen = new Set<string>();
  lines.slice(1).forEach((l, i) => {
    const c = split(l);
    const line = i + 2;
    const code = (c[iCode] ?? "").toUpperCase();
    const present = c[iPresent] ?? "";
    const absent = iAbsent >= 0 ? c[iAbsent] || "0" : "0";
    const ot = iOt >= 0 ? c[iOt] || "0" : "0";
    if (!code) return void issues.push(`Line ${line}: no employee code`);
    if (seen.has(code))
      return void issues.push(`Line ${line}: ${code} appears twice`);
    if (!days.test(present) || new D(present).gt(31))
      return void issues.push(
        `Line ${line}: days present must be whole or half days up to 31`,
      );
    if (!days.test(absent) || new D(absent).gt(31))
      return void issues.push(
        `Line ${line}: unpaid absence must be whole or half days up to 31`,
      );
    if (!/^\d{1,3}(\.\d{1,2})?$/.test(ot))
      return void issues.push(`Line ${line}: overtime hours must be a number`);
    if (new D(present).plus(absent).gt(31))
      return void issues.push(
        `Line ${line}: present and absent days add up to more than 31`,
      );
    seen.add(code);
    rows.push({
      line,
      code,
      daysPresent: new D(present).toFixed(),
      unpaidAbsenceDays: new D(absent).toFixed(),
      overtimeHours: new D(ot).toFixed(),
    });
  });
  return { rows, issues };
}

// ------------------------------------------------------------------ overtime prediction (PAY-029)

export interface OvertimePrediction {
  employeeId: string;
  months: number;
  /** Average hours a month over the history used. */
  averageHours: string;
  /** Predicted hours next month: the recent average moved by the trend, never below 0. */
  predictedHours: string;
  predictedCost: string;
  trend: "RISING" | "FALLING" | "STEADY";
}

/**
 * Overtime next month per employee from the months before: the average of the last three months
 * moved by half the change between the latest three and the three before. Cost at the latest
 * hourly rate paid.
 */
export function predictOvertime(
  history: readonly {
    employeeId: string;
    period: string;
    hours: string;
    amount: string;
  }[],
): { rows: OvertimePrediction[]; totalHours: string; totalCost: string } {
  const by = new Map<string, Map<string, { hours: Dec; amount: Dec }>>();
  for (const h of history) {
    const m = by.get(h.employeeId) ?? new Map();
    by.set(h.employeeId, m);
    const cur = m.get(h.period) ?? { hours: new D(0), amount: new D(0) };
    m.set(h.period, {
      hours: cur.hours.plus(h.hours),
      amount: cur.amount.plus(h.amount),
    });
  }
  const rows: OvertimePrediction[] = [];
  let th = new D(0);
  let tc = new D(0);
  for (const [employeeId, m] of by) {
    const periods = [...m.keys()].sort();
    const series = periods.map((p) => m.get(p)!);
    const recent = series.slice(-3);
    const before = series.slice(-6, -3);
    const avg = (xs: { hours: Dec }[]) =>
      xs.length
        ? xs.reduce((a, x) => a.plus(x.hours), new D(0)).div(xs.length)
        : new D(0);
    const r = avg(recent);
    const change = before.length ? r.minus(avg(before)) : new D(0);
    const predicted = D.max(0, r.plus(change.div(2))).toDecimalPlaces(1);
    const last = [...series].reverse().find((x) => x.hours.gt(0));
    const rate = last ? last.amount.div(last.hours) : new D(0);
    const cost = predicted.times(rate).toDecimalPlaces(2);
    const scale = D.max(r, avg(before));
    const band = scale.isZero() ? new D(0) : change.div(scale).abs();
    rows.push({
      employeeId,
      months: series.length,
      averageHours: series
        .reduce((a, x) => a.plus(x.hours), new D(0))
        .div(series.length)
        .toDecimalPlaces(1)
        .toFixed(1),
      predictedHours: predicted.toFixed(1),
      predictedCost: cost.toFixed(2),
      trend:
        band.lt("0.1") || !before.length
          ? "STEADY"
          : change.gt(0)
            ? "RISING"
            : "FALLING",
    });
    th = th.plus(predicted);
    tc = tc.plus(cost);
  }
  rows.sort(
    (a, b) =>
      new D(b.predictedCost).cmp(a.predictedCost) ||
      a.employeeId.localeCompare(b.employeeId),
  );
  return { rows, totalHours: th.toFixed(1), totalCost: tc.toFixed(2) };
}
