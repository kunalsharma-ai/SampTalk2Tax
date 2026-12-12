/**
 * Payroll controls and insights (PAY-019 to PAY-032): cost allocation of each employee's pay to
 * departments and projects (PAY-020), departmental and project payroll analysis (PAY-021,
 * PAY-022), the fingerprint that ties an approval to the exact payslips approved (PAY-019),
 * checks on a pay run before it is posted (PAY-027 anomalies, PAY-031 duplicate payments) and
 * compliance checks on employee records and statutory remittances (PAY-032).
 *
 * Remittance due dates follow the usual Indian rules (PF and ESI by the 15th of the next month,
 * TDS on salary by the 7th, March's TDS by 30 April). They need review by a payroll professional;
 * professional tax varies by state and is not dated here. All money is decimal.
 */
import { D, type Dec } from "./money";

// ------------------------------------------------------------------ allocation (PAY-020)

export interface AllocationSplit {
  departmentId: string | null;
  projectId: string | null;
  /** Share of the employee's cost, percent, up to two decimals. */
  percent: string;
}

/** Why a set of splits cannot be saved; empty when it can. */
export function payrollAllocationIssues(
  splits: readonly AllocationSplit[],
): string[] {
  const issues: string[] = [];
  if (!splits.length)
    return ["Add at least one split, or remove the allocation"];
  if (splits.length > 10) issues.push("At most 10 splits");
  const seen = new Set<string>();
  let total = new D(0);
  splits.forEach((s, i) => {
    if (!s.departmentId && !s.projectId)
      issues.push(`Split ${i + 1}: choose a department, a project or both`);
    if (
      !/^\d+(\.\d{1,2})?$/.test(s.percent ?? "") ||
      new D(s.percent).lte(0) ||
      new D(s.percent).gt(100)
    )
      issues.push(
        `Split ${i + 1}: the share must be more than 0 and at most 100, with up to two decimals`,
      );
    else total = total.plus(s.percent);
    const k = `${s.departmentId ?? ""}|${s.projectId ?? ""}`;
    if (seen.has(k))
      issues.push(`Split ${i + 1}: the same department and project twice`);
    seen.add(k);
  });
  if (!issues.length && !total.eq(100))
    issues.push(`The shares add up to ${total.toFixed()}%, not 100%`);
  return issues;
}

/**
 * An amount split by the shares, rounded to `scale` decimals; the last split takes the rounding so
 * the parts add up to the amount exactly. No splits: the whole amount, unallocated.
 */
export function splitPayrollAmount(
  amount: string | Dec,
  splits: readonly AllocationSplit[],
  scale = 2,
): { departmentId: string | null; projectId: string | null; amount: Dec }[] {
  const total = new D(amount);
  if (!splits.length)
    return [{ departmentId: null, projectId: null, amount: total }];
  let used = new D(0);
  return splits.map((s, i) => {
    const part =
      i === splits.length - 1
        ? total.minus(used)
        : total.times(s.percent).div(100).toDecimalPlaces(scale);
    used = used.plus(part);
    return {
      departmentId: s.departmentId,
      projectId: s.projectId,
      amount: part,
    };
  });
}

/**
 * The cost lines of a pay run split by department and project: gross pay and the employer's
 * contributions, each summed over employees by the same department and project.
 */
export function allocatePayrollCost(
  slips: readonly {
    employeeId: string;
    gross: string;
    employerContribution: string;
  }[],
  allocations: ReadonlyMap<string, readonly AllocationSplit[]>,
): {
  gross: {
    departmentId: string | null;
    projectId: string | null;
    amount: Dec;
  }[];
  employer: {
    departmentId: string | null;
    projectId: string | null;
    amount: Dec;
  }[];
} {
  const add = (
    m: Map<
      string,
      { departmentId: string | null; projectId: string | null; amount: Dec }
    >,
    parts: ReturnType<typeof splitPayrollAmount>,
  ) => {
    for (const p of parts) {
      const k = `${p.departmentId ?? ""}|${p.projectId ?? ""}`;
      const cur = m.get(k);
      if (cur) cur.amount = cur.amount.plus(p.amount);
      else m.set(k, { ...p });
    }
  };
  const gross = new Map<
    string,
    { departmentId: string | null; projectId: string | null; amount: Dec }
  >();
  const employer = new Map<
    string,
    { departmentId: string | null; projectId: string | null; amount: Dec }
  >();
  for (const s of slips) {
    const splits = allocations.get(s.employeeId) ?? [];
    add(gross, splitPayrollAmount(s.gross, splits));
    add(employer, splitPayrollAmount(s.employerContribution, splits));
  }
  // Allocated lines first, by department then project; the unallocated part last.
  const key = (a: { departmentId: string | null; projectId: string | null }) =>
    `${a.departmentId ?? "\uffff"}|${a.projectId ?? "\uffff"}`;
  const order = (
    a: { departmentId: string | null; projectId: string | null },
    b: typeof a,
  ) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0);
  return {
    gross: [...gross.values()].sort(order),
    employer: [...employer.values()].sort(order),
  };
}

// ------------------------------------------------------------------ analysis (PAY-021, PAY-022)

export interface PayrollAnalysisRun {
  period: string;
  slips: readonly { employeeId: string; gross: string; employerCost: string }[];
  /** The allocation used when the run was posted, by employee; missing = unallocated. */
  allocation: Readonly<Record<string, readonly AllocationSplit[]>>;
}

export interface PayrollAnalysisRow {
  /** Department or project id; null = not allocated. */
  key: string | null;
  byPeriod: Record<
    string,
    { gross: string; employerCost: string; people: string }
  >;
  gross: string;
  employerCost: string;
  /** Share of the total employer cost, percent. */
  sharePercent: string;
  /** People counted by their share (an employee split 50/50 counts 0.5 in each). */
  averagePeople: string;
}

/** Payroll cost by department or by project and month (PAY-021, PAY-022). */
export function payrollAnalysis(
  runs: readonly PayrollAnalysisRun[],
  by: "DEPARTMENT" | "PROJECT",
): {
  periods: string[];
  rows: PayrollAnalysisRow[];
  total: { gross: string; employerCost: string };
} {
  const periods = [...new Set(runs.map((r) => r.period))].sort();
  const acc = new Map<
    string | null,
    Map<string, { gross: Dec; cost: Dec; people: Dec }>
  >();
  let tGross = new D(0);
  let tCost = new D(0);
  for (const r of runs) {
    for (const s of r.slips) {
      const splits = r.allocation[s.employeeId] ?? [];
      // Shares by the chosen dimension: splits on the same department (different projects) add up.
      const shares = new Map<string | null, Dec>();
      if (!splits.length) shares.set(null, new D(100));
      for (const sp of splits) {
        const k = by === "DEPARTMENT" ? sp.departmentId : sp.projectId;
        shares.set(k, (shares.get(k) ?? new D(0)).plus(sp.percent));
      }
      const keys = [...shares.keys()];
      const grossParts = splitPayrollAmount(
        s.gross,
        keys.map((k) => ({
          departmentId: k,
          projectId: null,
          percent: shares.get(k)!.toFixed(),
        })),
      );
      const costParts = splitPayrollAmount(
        s.employerCost,
        keys.map((k) => ({
          departmentId: k,
          projectId: null,
          percent: shares.get(k)!.toFixed(),
        })),
      );
      keys.forEach((k, i) => {
        const row = acc.get(k) ?? new Map();
        acc.set(k, row);
        const cell = row.get(r.period) ?? {
          gross: new D(0),
          cost: new D(0),
          people: new D(0),
        };
        cell.gross = cell.gross.plus(grossParts[i]!.amount);
        cell.cost = cell.cost.plus(costParts[i]!.amount);
        cell.people = cell.people.plus(shares.get(k)!.div(100));
        row.set(r.period, cell);
      });
      tGross = tGross.plus(s.gross);
      tCost = tCost.plus(s.employerCost);
    }
  }
  const rows: PayrollAnalysisRow[] = [...acc.entries()].map(([key, m]) => {
    let g = new D(0);
    let c = new D(0);
    let p = new D(0);
    const byPeriod: PayrollAnalysisRow["byPeriod"] = {};
    for (const [period, v] of m) {
      g = g.plus(v.gross);
      c = c.plus(v.cost);
      p = p.plus(v.people);
      byPeriod[period] = {
        gross: v.gross.toFixed(2),
        employerCost: v.cost.toFixed(2),
        people: v.people.toDecimalPlaces(2).toFixed(),
      };
    }
    return {
      key,
      byPeriod,
      gross: g.toFixed(2),
      employerCost: c.toFixed(2),
      sharePercent: tCost.isZero() ? "0.0" : c.div(tCost).times(100).toFixed(1),
      averagePeople: periods.length ? p.div(periods.length).toFixed(2) : "0.00",
    };
  });
  rows.sort(
    (a, b) =>
      new D(b.employerCost).cmp(a.employerCost) ||
      String(a.key).localeCompare(String(b.key)),
  );
  return {
    periods,
    rows,
    total: { gross: tGross.toFixed(2), employerCost: tCost.toFixed(2) },
  };
}

// ------------------------------------------------------------------ approval (PAY-019)

/**
 * What an approval approves: every payslip's employee, gross, net, TDS and employer cost, in a
 * stable order. If any of them changes after approval, the fingerprint changes and the approval
 * no longer counts. The caller hashes it.
 */
export function payRunFingerprint(
  slips: readonly {
    employeeId: string;
    gross: string;
    net: string;
    tds: string;
    employerCost: string;
  }[],
): string {
  const f = (v: string) => new D(v).toFixed(2);
  return [...slips]
    .sort((a, b) => a.employeeId.localeCompare(b.employeeId))
    .map(
      (s) =>
        `${s.employeeId}:${f(s.gross)}:${f(s.net)}:${f(s.tds)}:${f(s.employerCost)}`,
    )
    .join(";");
}

// ------------------------------------------------------------------ checks (PAY-027, PAY-031, PAY-032)

export type PayrollCheckCode =
  | "NET_PAY_CHANGE"
  | "NEW_IN_RUN"
  | "MISSING_FROM_RUN"
  | "PAID_AFTER_LEAVING"
  | "ZERO_NET_PAY"
  | "LARGE_ONE_OFF"
  | "TDS_STOPPED"
  | "SHARED_BANK_ACCOUNT"
  | "SHARED_PAN"
  | "SAME_EMPLOYEE_TWICE"
  | "MISSING_PAN"
  | "MISSING_UAN"
  | "MISSING_ESI_NUMBER"
  | "MISSING_BANK_ACCOUNT";

export const PAYROLL_CHECK_LABEL: Record<PayrollCheckCode, string> = {
  NET_PAY_CHANGE: "Net pay changed a lot",
  NEW_IN_RUN: "New in this run",
  MISSING_FROM_RUN: "Paid last month, not now",
  PAID_AFTER_LEAVING: "Paid after leaving",
  ZERO_NET_PAY: "No net pay",
  LARGE_ONE_OFF: "Large one-off payment",
  TDS_STOPPED: "TDS stopped",
  SHARED_BANK_ACCOUNT: "Bank account shared",
  SHARED_PAN: "PAN shared",
  SAME_EMPLOYEE_TWICE: "Paid twice for the month",
  MISSING_PAN: "No PAN",
  MISSING_UAN: "No UAN",
  MISSING_ESI_NUMBER: "No ESI number",
  MISSING_BANK_ACCOUNT: "No salary account",
};

export interface PayrollCheck {
  code: PayrollCheckCode;
  /** HIGH stops nothing on its own but should be looked at before posting. */
  severity: "HIGH" | "MEDIUM" | "LOW";
  employeeIds: string[];
  message: string;
}

export interface CheckSlip {
  employeeId: string;
  gross: string;
  net: string;
  tds: string;
  /** One-off earnings this month. */
  oneOffs: string;
  pfMember: boolean;
  esiCovered: boolean;
}

export interface CheckEmployee {
  id: string;
  name: string;
  pan: string | null;
  uan: string | null;
  esiNumber: string | null;
  bankAccountNumber: string | null;
  dateOfLeaving: string | null;
}

const last4 = (s: string) => `…${s.replace(/\s/g, "").slice(-4)}`;

/**
 * Checks on a pay run against the previous posted month (PAY-027 anomalies, PAY-031 duplicates)
 * and on the employees' records (PAY-032). Bank account numbers appear only as their last four
 * digits.
 */
export function payrollChecks(input: {
  period: string;
  slips: readonly CheckSlip[];
  previous: readonly CheckSlip[] | null;
  employees: readonly CheckEmployee[];
  /** Other live (not void) runs' employees for the same month. */
  otherRunsSameMonth?: readonly string[];
  /** Net pay moving by more than this percent is flagged. Default 25. */
  thresholdPercent?: string;
}): PayrollCheck[] {
  const out: PayrollCheck[] = [];
  const threshold = new D(input.thresholdPercent ?? "25");
  const emp = new Map(input.employees.map((e) => [e.id, e]));
  const name = (id: string) => emp.get(id)?.name ?? "Unknown employee";
  const prev = new Map((input.previous ?? []).map((s) => [s.employeeId, s]));
  const monthStart = `${input.period}-01`;

  for (const s of input.slips) {
    const p = prev.get(s.employeeId);
    const n = name(s.employeeId);
    if (input.previous && !p)
      out.push({
        code: "NEW_IN_RUN",
        severity: "LOW",
        employeeIds: [s.employeeId],
        message: `${n} was not paid last month. Check the joining date and salary.`,
      });
    if (p && !new D(p.net).isZero()) {
      const change = new D(s.net).minus(p.net).div(p.net).times(100);
      if (change.abs().gt(threshold))
        out.push({
          code: "NET_PAY_CHANGE",
          severity: change.abs().gt(threshold.times(2)) ? "HIGH" : "MEDIUM",
          employeeIds: [s.employeeId],
          message: `${n}: net pay ${change.gt(0) ? "up" : "down"} ${change.abs().toFixed(1)}% on last month (${new D(p.net).toFixed(2)} to ${new D(s.net).toFixed(2)}).`,
        });
    }
    if (
      p &&
      new D(p.tds).gt(0) &&
      new D(s.tds).isZero() &&
      new D(s.gross).gte(p.gross)
    )
      out.push({
        code: "TDS_STOPPED",
        severity: "MEDIUM",
        employeeIds: [s.employeeId],
        message: `${n}: TDS was deducted last month but not this month, though pay did not fall.`,
      });
    const left = emp.get(s.employeeId)?.dateOfLeaving;
    if (left && left < monthStart)
      out.push({
        code: "PAID_AFTER_LEAVING",
        severity: "HIGH",
        employeeIds: [s.employeeId],
        message: `${n} left on ${left} but is paid for ${input.period}.`,
      });
    if (new D(s.net).lte(0))
      out.push({
        code: "ZERO_NET_PAY",
        severity: "MEDIUM",
        employeeIds: [s.employeeId],
        message: `${n} has no net pay this month.`,
      });
    if (
      new D(s.oneOffs).gt(0) &&
      new D(s.oneOffs).gt(new D(s.gross).minus(s.oneOffs))
    )
      out.push({
        code: "LARGE_ONE_OFF",
        severity: "MEDIUM",
        employeeIds: [s.employeeId],
        message: `${n}: one-off payments (${new D(s.oneOffs).toFixed(2)}) are more than the regular pay this month.`,
      });
    const e = emp.get(s.employeeId);
    if (e) {
      if (!e.pan)
        out.push({
          code: "MISSING_PAN",
          severity: new D(s.tds).gt(0) ? "HIGH" : "MEDIUM",
          employeeIds: [e.id],
          message: `${n} has no PAN. Without one, TDS is due at the higher rate and Form 16 cannot be issued.`,
        });
      if (s.pfMember && !e.uan)
        out.push({
          code: "MISSING_UAN",
          severity: "MEDIUM",
          employeeIds: [e.id],
          message: `${n} is a PF member without a UAN; the PF return needs it.`,
        });
      if (s.esiCovered && !e.esiNumber)
        out.push({
          code: "MISSING_ESI_NUMBER",
          severity: "MEDIUM",
          employeeIds: [e.id],
          message: `${n} is covered by ESI without an ESI number.`,
        });
      if (!e.bankAccountNumber && new D(s.net).gt(0))
        out.push({
          code: "MISSING_BANK_ACCOUNT",
          severity: "LOW",
          employeeIds: [e.id],
          message: `${n} has no salary account, so they cannot be in the salary file.`,
        });
    }
  }
  if (input.previous) {
    const now = new Set(input.slips.map((s) => s.employeeId));
    for (const p of input.previous) {
      if (now.has(p.employeeId)) continue;
      const left = emp.get(p.employeeId)?.dateOfLeaving;
      if (left && left < monthStart) continue;
      out.push({
        code: "MISSING_FROM_RUN",
        severity: "MEDIUM",
        employeeIds: [p.employeeId],
        message: `${name(p.employeeId)} was paid last month but is not in this run.`,
      });
    }
  }
  // Duplicates (PAY-031): one bank account or PAN behind several people in the run, or a person in two runs.
  const inRun = input.slips
    .map((s) => emp.get(s.employeeId))
    .filter((e): e is CheckEmployee => !!e);
  const group = (key: (e: CheckEmployee) => string | null) => {
    const m = new Map<string, string[]>();
    for (const e of inRun) {
      const k = key(e);
      if (k) m.set(k, [...(m.get(k) ?? []), e.id]);
    }
    return [...m.entries()].filter(([, ids]) => ids.length > 1);
  };
  for (const [acct, ids] of group(
    (e) => e.bankAccountNumber?.replace(/\s/g, "") || null,
  ))
    out.push({
      code: "SHARED_BANK_ACCOUNT",
      severity: "HIGH",
      employeeIds: ids,
      message: `${ids.map(name).join(", ")} are paid into the same account (${last4(acct)}).`,
    });
  for (const [, ids] of group((e) => e.pan?.toUpperCase() || null))
    out.push({
      code: "SHARED_PAN",
      severity: "HIGH",
      employeeIds: ids,
      message: `${ids.map(name).join(", ")} have the same PAN: possibly one person entered twice.`,
    });
  const twice = new Set(input.otherRunsSameMonth ?? []);
  for (const s of input.slips)
    if (twice.has(s.employeeId))
      out.push({
        code: "SAME_EMPLOYEE_TWICE",
        severity: "HIGH",
        employeeIds: [s.employeeId],
        message: `${name(s.employeeId)} is also in another pay run for ${input.period}.`,
      });

  const rank = { HIGH: 0, MEDIUM: 1, LOW: 2 } as const;
  return out.sort(
    (a, b) =>
      rank[a.severity] - rank[b.severity] || a.code.localeCompare(b.code),
  );
}

// ------------------------------------------------------------------ remittances (PAY-032)

export type StatutoryLiability = "PF" | "ESI" | "TDS";

/** The usual due date for paying a month's statutory deductions (India). Needs payroll review. */
export function remittanceDueDate(
  liability: StatutoryLiability,
  period: string,
): string {
  const [y, m] = period.split("-").map(Number) as [number, number];
  const next = new Date(Date.UTC(y, m, 1)); // month after the period
  const ny = next.getUTCFullYear();
  const nm = String(next.getUTCMonth() + 1).padStart(2, "0");
  if (liability === "TDS") return m === 3 ? `${y}-04-30` : `${ny}-${nm}-07`;
  return `${ny}-${nm}-15`;
}

export interface RemittanceDue {
  runId: string;
  period: string;
  liability: StatutoryLiability;
  amount: string;
  dueDate: string;
  daysLate: number;
  state: "OVERDUE" | "DUE_SOON" | "UPCOMING";
}

/** Statutory amounts from posted pay runs not yet paid, with their due dates (PAY-032). */
export function unpaidRemittances(
  runs: readonly {
    runId: string;
    period: string;
    amounts: Partial<Record<StatutoryLiability, string>>;
    paid: readonly string[];
  }[],
  today: string,
  soonDays = 7,
): RemittanceDue[] {
  const out: RemittanceDue[] = [];
  const day = (s: string) => Date.parse(`${s}T00:00:00Z`) / 86_400_000; // not money
  for (const r of runs) {
    for (const l of ["TDS", "PF", "ESI"] as const) {
      const amt = r.amounts[l];
      if (!amt || new D(amt).lte(0) || r.paid.includes(l)) continue;
      const dueDate = remittanceDueDate(l, r.period);
      const late = Math.round(day(today) - day(dueDate)); // not money
      out.push({
        runId: r.runId,
        period: r.period,
        liability: l,
        amount: new D(amt).toFixed(2),
        dueDate,
        daysLate: Math.max(0, late),
        state:
          late > 0 ? "OVERDUE" : -late <= soonDays ? "DUE_SOON" : "UPCOMING",
      });
    }
  }
  return out.sort(
    (a, b) =>
      a.dueDate.localeCompare(b.dueDate) ||
      a.liability.localeCompare(b.liability),
  );
}
