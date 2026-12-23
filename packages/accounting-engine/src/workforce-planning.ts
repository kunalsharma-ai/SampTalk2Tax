/**
 * Workforce planning (PAY-028 salary cost forecasting, PAY-030 cost optimisation, PAY-034
 * workforce budget simulations). Salaries come from each employee's salary structure; employer
 * contributions are each employee's ratio from their latest posted payslip (or the organisation's
 * average). Hires, leavers and increments change the months they apply from. Suggestions are
 * rules on posted payroll, for a person to weigh; nothing is changed automatically. Decimal money.
 */
import { D, type Dec } from "./money";

export interface WorkforceEmployee {
  id: string;
  name: string;
  departmentId: string | null;
  joined: string;
  left: string | null;
  monthlyGross: string;
  /** Employer contributions as a fraction of gross, e.g. 0.13. */
  employerRate: string;
}

export type WorkforceChange =
  | {
      kind: "HIRE";
      label: string;
      departmentId: string | null;
      monthlyGross: string;
      month: string;
      count: number;
    }
  | { kind: "LEAVER"; employeeId: string; month: string }
  | {
      kind: "INCREMENT";
      percent: string;
      month: string;
      departmentId?: string | null;
    };

const MONEY = /^\d{1,12}(\.\d{1,2})?$/;
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const PERCENT = /^-?\d{1,3}(\.\d{1,2})?$/;

export function workforceChangeIssues(
  c: WorkforceChange,
  employeeIds?: ReadonlySet<string>,
): string[] {
  const issues: string[] = [];
  if (!MONTH.test(c.month ?? ""))
    issues.push("Enter the month it starts, like 2027-04");
  if (c.kind === "HIRE") {
    if (!c.label?.trim()) issues.push("Name the role");
    if (!MONEY.test(c.monthlyGross ?? "") || new D(c.monthlyGross).lte(0))
      issues.push("Enter the monthly gross pay of the hire");
    if (!Number.isInteger(c.count) || c.count < 1 || c.count > 500)
      issues.push("Hire 1 to 500 people");
  } else if (c.kind === "LEAVER") {
    if (!c.employeeId || (employeeIds && !employeeIds.has(c.employeeId)))
      issues.push("Choose who leaves");
  } else if (c.kind === "INCREMENT") {
    if (
      !PERCENT.test(c.percent ?? "") ||
      new D(c.percent).lte(-50) ||
      new D(c.percent).gt(100)
    )
      issues.push("The increment must be between -50% and 100%");
  } else issues.push("Choose a hire, a leaver or an increment");
  return issues;
}

const idx = (ym: string) =>
  Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5, 7)) - 1; // not money
const ymOf = (i: number) =>
  `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}`; // not money

export interface WorkforceMonth {
  period: string;
  headcount: number;
  gross: string;
  employerCost: string;
  total: string;
  byDepartment: Record<string, string>;
}
export interface WorkforceForecast {
  months: WorkforceMonth[];
  gross: string;
  employerCost: string;
  total: string;
}

/** Salary cost month by month over a horizon, with planned changes applied. Department key '' = none. */
export function salaryForecast(
  employees: readonly WorkforceEmployee[],
  changes: readonly WorkforceChange[],
  from: string,
  months: number,
  defaultEmployerRate: string | Dec = "0",
): WorkforceForecast {
  type Person = {
    departmentId: string | null;
    joinedIdx: number;
    leftIdx: number | null;
    gross: Dec;
    rate: Dec;
    id: string | null;
  };
  const people: Person[] = employees.map((e) => ({
    id: e.id,
    departmentId: e.departmentId,
    joinedIdx: idx(e.joined.slice(0, 7)),
    // Paid in the month they leave; not after.
    leftIdx: e.left ? idx(e.left.slice(0, 7)) : null,
    gross: new D(e.monthlyGross),
    rate: new D(e.employerRate),
  }));
  for (const c of changes) {
    if (c.kind === "HIRE")
      for (let i = 0; i < c.count; i++)
        people.push({
          id: null,
          departmentId: c.departmentId,
          joinedIdx: idx(c.month),
          leftIdx: null,
          gross: new D(c.monthlyGross),
          rate: new D(defaultEmployerRate),
        });
    if (c.kind === "LEAVER") {
      const p = people.find((x) => x.id === c.employeeId);
      // Leaves at the start of the month: last paid the month before.
      if (p) p.leftIdx = Math.min(p.leftIdx ?? Infinity, idx(c.month) - 1); // not money
    }
  }
  const increments = changes
    .filter(
      (c): c is Extract<WorkforceChange, { kind: "INCREMENT" }> =>
        c.kind === "INCREMENT",
    )
    .sort((a, b) => a.month.localeCompare(b.month));
  const start = idx(from);
  const out: WorkforceMonth[] = [];
  let g = new D(0);
  let ec = new D(0);
  for (let m = start; m < start + months; m++) {
    const period = ymOf(m);
    let gross = new D(0);
    let employer = new D(0);
    let headcount = 0;
    const byDept = new Map<string, Dec>();
    for (const p of people) {
      if (p.joinedIdx > m || (p.leftIdx !== null && p.leftIdx < m)) continue;
      let pay = p.gross;
      for (const inc of increments)
        if (
          idx(inc.month) <= m &&
          (inc.departmentId === undefined ||
            inc.departmentId === p.departmentId)
        )
          pay = pay.times(new D(100).plus(inc.percent).div(100));
      pay = pay.toDecimalPlaces(2);
      const emp = pay.times(p.rate).toDecimalPlaces(2);
      gross = gross.plus(pay);
      employer = employer.plus(emp);
      headcount += 1;
      const k = p.departmentId ?? "";
      byDept.set(k, (byDept.get(k) ?? new D(0)).plus(pay).plus(emp));
    }
    g = g.plus(gross);
    ec = ec.plus(employer);
    out.push({
      period,
      headcount,
      gross: gross.toFixed(2),
      employerCost: employer.toFixed(2),
      total: gross.plus(employer).toFixed(2),
      byDepartment: Object.fromEntries(
        [...byDept].map(([k, v]) => [k, v.toFixed(2)]),
      ),
    });
  }
  return {
    months: out,
    gross: g.toFixed(2),
    employerCost: ec.toFixed(2),
    total: g.plus(ec).toFixed(2),
  };
}

export interface WorkforceComparison {
  months: {
    period: string;
    baseline: string;
    scenario: string;
    difference: string;
    budget: string | null;
    overBudget: string | null;
  }[];
  baseline: string;
  scenario: string;
  difference: string;
  budget: string | null;
  /** Scenario total less budget: positive = over. */
  budgetVariance: string | null;
  fitsBudget: boolean | null;
  headcountChange: number;
}

/** A scenario against the baseline and, when given, a budget for the whole horizon (spread evenly). */
export function compareWorkforce(
  baseline: WorkforceForecast,
  scenario: WorkforceForecast,
  budget?: string | null,
): WorkforceComparison {
  const n = scenario.months.length;
  const per = budget ? new D(budget).div(n || 1).toDecimalPlaces(2) : null;
  const months = scenario.months.map((s, i) => {
    const b = baseline.months[i];
    const monthBudget = per
      ? i === n - 1
        ? new D(budget!).minus(per.times(n - 1))
        : per
      : null; // not money
    return {
      period: s.period,
      baseline: b?.total ?? "0.00",
      scenario: s.total,
      difference: new D(s.total).minus(b?.total ?? 0).toFixed(2),
      budget: monthBudget ? monthBudget.toFixed(2) : null,
      overBudget: monthBudget
        ? D.max(0, new D(s.total).minus(monthBudget)).toFixed(2)
        : null,
    };
  });
  const variance = budget ? new D(scenario.total).minus(budget) : null;
  return {
    months,
    baseline: baseline.total,
    scenario: scenario.total,
    difference: new D(scenario.total).minus(baseline.total).toFixed(2),
    budget: budget ? new D(budget).toFixed(2) : null,
    budgetVariance: variance ? variance.toFixed(2) : null,
    fitsBudget: variance ? variance.lte(0) : null,
    headcountChange:
      (scenario.months[n - 1]?.headcount ?? 0) -
      (baseline.months[n - 1]?.headcount ?? 0), // not money
  };
}

export type WorkforceSuggestionCode =
  | "OVERTIME_HEAVY"
  | "COST_PER_HEAD"
  | "SALARY_OUTLIER"
  | "RISING_COST";
export interface WorkforceSuggestion {
  code: WorkforceSuggestionCode;
  severity: "HIGH" | "MEDIUM" | "LOW";
  title: string;
  detail: string;
  employeeId: string | null;
  departmentId: string | null;
  /** A monthly saving that can be worked out, or null when it is a matter for review. */
  monthlySaving: string | null;
}

export interface WorkforceHistoryRow {
  period: string;
  employeeId: string;
  gross: string;
  employerCost: string;
  overtime: string;
}

const median = (xs: Dec[]) => {
  const s = [...xs].sort((a, b) => a.comparedTo(b));
  const n = s.length;
  if (!n) return new D(0);
  return n % 2 ? s[(n - 1) / 2]! : s[n / 2 - 1]!.plus(s[n / 2]!).div(2); // not money
};

/**
 * Cost optimisation suggestions from posted payroll: overtime that has become routine (the premium
 * over straight time is the saving if the work were planned), departments far above the others in
 * cost per head, pay far above the department's middle, and cost rising faster than headcount.
 */
export function workforceOptimisation(
  employees: readonly WorkforceEmployee[],
  history: readonly WorkforceHistoryRow[],
  opts: {
    overtimeMultiplier?: string;
    departmentName?: (id: string | null) => string;
  } = {},
): WorkforceSuggestion[] {
  const out: WorkforceSuggestion[] = [];
  const name = opts.departmentName ?? ((id) => id ?? "No department");
  const periods = [...new Set(history.map((h) => h.period))].sort();
  const recent = new Set(periods.slice(-3));
  const before = new Set(periods.slice(-6, -3));
  const mult = new D(opts.overtimeMultiplier ?? "2");
  const premiumShare = new D(1).minus(new D(1).div(mult));

  for (const e of employees) {
    const rows = history.filter(
      (h) => h.employeeId === e.id && recent.has(h.period),
    );
    if (rows.length < 2) continue;
    const gross = rows.reduce((a, r) => a.plus(r.gross), new D(0));
    const ot = rows.reduce((a, r) => a.plus(r.overtime), new D(0));
    if (gross.gt(0) && ot.div(gross).gte("0.15")) {
      const monthly = ot.div(rows.length);
      out.push({
        code: "OVERTIME_HEAVY",
        severity: ot.div(gross).gte("0.25") ? "HIGH" : "MEDIUM",
        title: `${e.name} works routine overtime`,
        detail: `Overtime was ${ot.div(gross).times(100).toFixed(0)}% of gross over the last ${rows.length} posted months (about ${monthly.toFixed(2)} a month). Planning the work or another hire would save the overtime premium.`,
        employeeId: e.id,
        departmentId: e.departmentId,
        monthlySaving: monthly.times(premiumShare).toFixed(2),
      });
    }
  }

  const depts = new Map<string, WorkforceEmployee[]>();
  for (const e of employees)
    depts.set(e.departmentId ?? "", [
      ...(depts.get(e.departmentId ?? "") ?? []),
      e,
    ]);
  const perHead = [...depts]
    .filter(([k]) => k !== "")
    .map(([k, es]) => ({
      id: k,
      avg: es.reduce((a, e) => a.plus(e.monthlyGross), new D(0)).div(es.length),
      count: es.length,
    }));
  if (perHead.length >= 2) {
    const mid = median(perHead.map((d) => d.avg));
    for (const d of perHead)
      if (mid.gt(0) && d.avg.gt(mid.times("1.5")))
        out.push({
          code: "COST_PER_HEAD",
          severity: "MEDIUM",
          title: `${name(d.id)} costs more per head`,
          detail: `Average gross ${d.avg.toFixed(2)} a month across ${d.count} people, ${d.avg.div(mid).toFixed(1)} times the middle department (${mid.toFixed(2)}). Check the mix of roles and grades.`,
          employeeId: null,
          departmentId: d.id,
          monthlySaving: null,
        });
  }
  for (const [k, es] of depts) {
    if (es.length < 3) continue;
    const mid = median(es.map((e) => new D(e.monthlyGross)));
    for (const e of es)
      if (mid.gt(0) && new D(e.monthlyGross).gt(mid.times("1.5")))
        out.push({
          code: "SALARY_OUTLIER",
          severity: "LOW",
          title: `${e.name} is paid well above ${name(k || null)}`,
          detail: `Gross ${new D(e.monthlyGross).toFixed(2)} a month against a department middle of ${mid.toFixed(2)}. Fine for a senior role; worth a look otherwise.`,
          employeeId: e.id,
          departmentId: k || null,
          monthlySaving: null,
        });
  }

  if (recent.size === 3 && before.size === 3) {
    const sum = (set: Set<string>) =>
      history
        .filter((h) => set.has(h.period))
        .reduce((a, h) => a.plus(h.gross).plus(h.employerCost), new D(0))
        .div(3);
    const heads = (set: Set<string>) =>
      new Set(
        history
          .filter((h) => set.has(h.period))
          .map((h) => `${h.period}:${h.employeeId}`),
      ).size / 3; // not money
    const now = sum(recent);
    const then = sum(before);
    if (
      then.gt(0) &&
      now.div(then).gt("1.10") &&
      heads(recent) <= heads(before)
    )
      out.push({
        code: "RISING_COST",
        severity: "HIGH",
        title: "Payroll cost is rising faster than headcount",
        detail: `The last three months cost ${now.toFixed(2)} a month, ${now.div(then).minus(1).times(100).toFixed(0)}% more than the three before, with no more people. Look at overtime, one-off pay and increments.`,
        employeeId: null,
        departmentId: null,
        monthlySaving: null,
      });
  }
  const rank = { HIGH: 0, MEDIUM: 1, LOW: 2 };
  return out.sort(
    (a, b) =>
      rank[a.severity] - rank[b.severity] ||
      new D(b.monthlySaving ?? 0).comparedTo(a.monthlySaving ?? 0),
  );
}
