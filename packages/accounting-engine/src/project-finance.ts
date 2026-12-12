import { D, type Dec } from "./money";

/**
 * Project finance (PROJ-007 to PROJ-018), on top of the cost sheets of job costing: time
 * recorded against projects and what it costs (resource costs), billing milestones and invoicing
 * time and milestones, the estimated and forecast profitability of a project, revenue that is
 * slipping through (billable work not invoiced), and budget warnings.
 */

// Time tracking and resource costs (PROJ-009/010)

export interface TimeEntryInput {
  date: string;
  hours: string;
  costRate: string;
  billRate?: string | null;
  billable: boolean;
}

/** Problems with a time entry, in plain words. */
export function timeEntryIssues(e: TimeEntryInput, today: string): string[] {
  const out: string[] = [];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(e.date ?? ""))
    out.push("Use a date like 2026-04-01");
  else if (e.date > today)
    out.push("Time cannot be recorded for a future date");
  const h = e.hours?.trim() ?? "";
  if (!/^\d{1,2}(\.\d{1,2})?$/.test(h) || new D(h).isZero() || new D(h).gt(24))
    out.push("Give the hours worked, from 0.01 to 24");
  if (!/^\d{1,10}(\.\d{1,4})?$/.test(e.costRate?.trim() ?? ""))
    out.push("Give the cost of an hour, such as 800");
  if (e.billable) {
    const b = e.billRate?.trim() ?? "";
    if (!/^\d{1,10}(\.\d{1,4})?$/.test(b) || new D(b).isZero())
      out.push("Give the rate an hour is billed at");
  }
  return out;
}

export interface TimeEntryFact {
  date: string;
  hours: string;
  costRate: string;
  billRate: string | null;
  billable: boolean;
  /** Labour cost posted to the project for it. */
  costPosted: boolean;
  /** On an invoice (draft or posted) that still exists. */
  invoiced: boolean;
}

export interface TimeSummary {
  hours: Dec;
  billableHours: Dec;
  cost: Dec;
  costToPost: Dec;
  billableValue: Dec;
  /** Billable value not yet on an invoice. */
  unbilled: Dec;
  /** Billable value ÷ cost of billable hours (a realisation guide), or null. */
  billableShare: Dec | null;
}

export function timeSummary(
  entries: readonly TimeEntryFact[],
  scale: number,
): TimeSummary {
  const z = () => new D(0);
  let hours = z(),
    billableHours = z(),
    cost = z(),
    costToPost = z(),
    billableValue = z(),
    unbilled = z();
  for (const e of entries) {
    const h = new D(e.hours);
    const c = h.times(e.costRate).toDecimalPlaces(scale);
    hours = hours.plus(h);
    cost = cost.plus(c);
    if (!e.costPosted) costToPost = costToPost.plus(c);
    if (e.billable) {
      billableHours = billableHours.plus(h);
      const v = h.times(e.billRate ?? 0).toDecimalPlaces(scale);
      billableValue = billableValue.plus(v);
      if (!e.invoiced) unbilled = unbilled.plus(v);
    }
  }
  return {
    hours,
    billableHours,
    cost,
    costToPost,
    billableValue,
    unbilled,
    billableShare: hours.isZero()
      ? null
      : billableHours.dividedBy(hours).times(100).toDecimalPlaces(1),
  };
}

// Milestones (PROJ-008)

export type ProjectMilestoneStatus = "PLANNED" | "REACHED" | "INVOICED";

export function projectMilestoneIssues(m: {
  name: string;
  amount: string;
  dueDate?: string | null;
}): string[] {
  const out: string[] = [];
  if (!m.name?.trim()) out.push("Name the milestone, such as Design approved");
  const a = m.amount?.trim() ?? "";
  if (!/^\d{1,13}(\.\d{1,4})?$/.test(a) || new D(a).isZero())
    out.push("Give the amount billed at the milestone");
  if (m.dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(m.dueDate))
    out.push("Use a due date like 2026-04-01");
  return out;
}

// Estimated and forecast profitability (PROJ-013/018)

export interface ForecastInput {
  /** Revenue expected in all: the contract value, the agreed fee or the milestones in total. */
  expectedRevenue: string | null;
  budget: string;
  costToDate: string;
  revenueToDate: string;
  /** Budget left by category, never below zero, so overruns are not offset by savings elsewhere. */
  budgetLeft: readonly string[];
  startDate: string | null;
  endDate: string | null;
  asOf: string;
}

export interface ProjectForecast {
  /** Expected revenue − budget: the margin planned at the start. */
  estimatedMargin: Dec | null;
  /** Cost to date + budget still to spend. */
  costAtCompletion: Dec;
  /** Cost to date grown at the rate so far over the project's dates, when they are known. */
  trendCostAtCompletion: Dec | null;
  elapsedPercent: Dec | null;
  spentPercent: Dec | null;
  /** Expected revenue − the higher of the two forecasts of cost. */
  forecastMargin: Dec | null;
  /** costAtCompletion − budget, when above it. */
  overrun: Dec | null;
}

const days = (a: string, b: string) =>
  (Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000; // not money

export function projectForecast(
  f: ForecastInput,
  scale: number,
): ProjectForecast {
  const budget = new D(f.budget);
  const cost = new D(f.costToDate);
  const left = f.budgetLeft.reduce(
    (s, x) => s.plus(D.max(new D(x), 0)),
    new D(0),
  );
  const atCompletion = cost.plus(left);
  let trend: Dec | null = null;
  let elapsed: Dec | null = null;
  if (f.startDate && f.endDate && f.endDate > f.startDate) {
    const total = days(f.startDate, f.endDate);
    const gone = Math.min(Math.max(days(f.startDate, f.asOf), 0), total); // not money
    elapsed = new D(gone).dividedBy(total).times(100).toDecimalPlaces(1);
    if (gone > 0 && gone < total)
      trend = cost.times(total).dividedBy(gone).toDecimalPlaces(scale);
    else if (gone >= total) trend = cost;
  }
  const worst = trend && trend.gt(atCompletion) ? trend : atCompletion;
  const rev = f.expectedRevenue ? new D(f.expectedRevenue) : null;
  return {
    estimatedMargin: rev ? rev.minus(budget) : null,
    costAtCompletion: atCompletion,
    trendCostAtCompletion: trend,
    elapsedPercent: elapsed,
    spentPercent: budget.isZero()
      ? null
      : cost.dividedBy(budget).times(100).toDecimalPlaces(1),
    forecastMargin: rev ? rev.minus(worst) : null,
    overrun: atCompletion.gt(budget) ? atCompletion.minus(budget) : null,
  };
}

// Revenue leakage (PROJ-016)

export type LeakageKind =
  | "UNBILLED_TIME"
  | "MILESTONE_NOT_INVOICED"
  | "MILESTONE_OVERDUE"
  | "DRAFT_NOT_POSTED"
  | "COST_NOT_RECOVERED";

export interface LeakageFinding {
  kind: LeakageKind;
  amount: Dec;
  detail: string;
}

export interface LeakageInput {
  asOf: string;
  /** Billable time not invoiced, with its dates. */
  unbilledTime: readonly { date: string; value: string }[];
  milestones: readonly {
    name: string;
    amount: string;
    dueDate: string | null;
    status: ProjectMilestoneStatus;
    invoicePosted: boolean | null;
  }[];
  /** Costs above budget on a project billed by time or at cost. */
  overBudget: string | null;
  /** Billable time older than this many days counts as leaking. */
  graceDays: number;
}

export function revenueLeakage(i: LeakageInput): LeakageFinding[] {
  const out: LeakageFinding[] = [];
  const old = i.unbilledTime.filter((t) => days(t.date, i.asOf) > i.graceDays);
  if (old.length) {
    const amount = old.reduce((s, t) => s.plus(t.value), new D(0));
    const first = old.map((t) => t.date).sort()[0];
    out.push({
      kind: "UNBILLED_TIME",
      amount,
      detail: `Billable time since ${first} has not been invoiced`,
    });
  }
  for (const m of i.milestones) {
    if (m.status === "REACHED")
      out.push({
        kind: "MILESTONE_NOT_INVOICED",
        amount: new D(m.amount),
        detail: `${m.name} has been reached but not invoiced`,
      });
    else if (m.status === "PLANNED" && m.dueDate && m.dueDate < i.asOf)
      out.push({
        kind: "MILESTONE_OVERDUE",
        amount: new D(m.amount),
        detail: `${m.name} was due on ${m.dueDate} and is not marked reached`,
      });
    else if (m.status === "INVOICED" && m.invoicePosted === false)
      out.push({
        kind: "DRAFT_NOT_POSTED",
        amount: new D(m.amount),
        detail: `The invoice for ${m.name} is still a draft`,
      });
  }
  if (i.overBudget && new D(i.overBudget).gt(0))
    out.push({
      kind: "COST_NOT_RECOVERED",
      amount: new D(i.overBudget),
      detail: "Costs above the budget may not be recovered from the customer",
    });
  return out;
}

// Budget warnings (PROJ-017)

export interface BudgetWarning {
  category: string;
  usedPercent: Dec;
  over: boolean;
}

/** Categories at or above `threshold` percent of their budget. */
export function projectBudgetWarnings(
  categories: readonly { category: string; budget: string; actual: string }[],
  threshold: number,
): BudgetWarning[] {
  return categories
    .filter((c) => new D(c.budget).gt(0))
    .map((c) => {
      const used = new D(c.actual)
        .dividedBy(c.budget)
        .times(100)
        .toDecimalPlaces(1);
      return {
        category: c.category,
        usedPercent: used,
        over: new D(c.actual).gt(c.budget),
      };
    })
    .filter((w) => w.usedPercent.gte(threshold));
}
