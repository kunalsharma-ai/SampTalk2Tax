/**
 * Budget simulations (WAR-007): a war-room scenario's projected months set against a budget,
 * month by month. The scenario's revenue is its revenue plus other income, and its expenses are
 * everything between that and net profit (cost of sales, payroll, running costs, depreciation,
 * interest and tax), so the comparison lines up with a budget's revenue and expense accounts.
 * Nothing is saved: the result is worked out on every read.
 */
import { D, Dec, sum } from "./money";
import { variance, type Variance } from "./budgets";

export interface SimulationMonthFigures {
  /** YYYY-MM */
  month: string;
  revenue: string;
  otherIncome: string;
  netProfit: string;
}

export interface SimulationBudget {
  /** The budget's twelve months, YYYY-MM, in order. */
  months: readonly string[];
  /** Twelve revenue totals. */
  revenue: readonly string[];
  /** Twelve expense totals. */
  expenses: readonly string[];
}

export interface SimulationFigures {
  revenue: string;
  expenses: string;
  net: string;
}

export interface BudgetSimulationMonth {
  month: string;
  budget: SimulationFigures;
  scenario: SimulationFigures;
  /** The same month with no changes, when given. */
  noChange: SimulationFigures | null;
  /** Scenario against budget: revenue above it, spending below it and more net income are favourable. */
  revenue: Variance;
  expenses: Variance;
  net: Variance;
}

export interface BudgetSimulation {
  months: BudgetSimulationMonth[];
  totals: {
    budget: SimulationFigures;
    scenario: SimulationFigures;
    noChange: SimulationFigures | null;
    revenue: Variance;
    expenses: Variance;
    net: Variance;
  };
  /** Projected months the budget does not cover. */
  outsideBudget: string[];
  /** Budget months the scenario does not reach. */
  notProjected: string[];
  /** Months where the scenario's net income falls short of the budget, largest shortfall first. */
  shortfalls: { month: string; amount: string }[];
  /** Net income the scenario gives up against the budget over the months compared (0 when it beats it). */
  netShortfall: string;
}

function figures(m: SimulationMonthFigures): {
  revenue: Dec;
  expenses: Dec;
  net: Dec;
} {
  const revenue = new D(m.revenue).plus(m.otherIncome);
  const net = new D(m.netProfit);
  return { revenue, expenses: revenue.minus(net), net };
}
const fmt = (
  f: { revenue: Dec; expenses: Dec; net: Dec },
  scale: number,
): SimulationFigures => ({
  revenue: f.revenue.toFixed(scale),
  expenses: f.expenses.toFixed(scale),
  net: f.net.toFixed(scale),
});

/** The scenario against the budget for every month both cover. */
export function budgetSimulation(input: {
  scenario: readonly SimulationMonthFigures[];
  noChange?: readonly SimulationMonthFigures[] | null;
  budget: SimulationBudget;
  scale?: number;
}): BudgetSimulation {
  const scale = input.scale ?? 2;
  const b = input.budget;
  if (
    b.months.length !== b.revenue.length ||
    b.months.length !== b.expenses.length
  )
    throw new Error(
      "budget months, revenue and expenses must have the same length",
    );
  const budgetAt = new Map(
    b.months.map((m, i) => [
      m,
      {
        revenue: new D(b.revenue[i]),
        expenses: new D(b.expenses[i]),
        net: new D(b.revenue[i]).minus(b.expenses[i]),
      },
    ]),
  );
  const noChangeAt = new Map(
    (input.noChange ?? []).map((m) => [m.month, figures(m)]),
  );
  const projected = new Set(input.scenario.map((m) => m.month));

  const months: BudgetSimulationMonth[] = [];
  const tot = {
    budget: [] as { revenue: Dec; expenses: Dec; net: Dec }[],
    scenario: [] as { revenue: Dec; expenses: Dec; net: Dec }[],
    noChange: [] as { revenue: Dec; expenses: Dec; net: Dec }[],
  };
  for (const m of input.scenario) {
    const bud = budgetAt.get(m.month);
    if (!bud) continue;
    const sc = figures(m);
    const nc = noChangeAt.get(m.month) ?? null;
    tot.budget.push(bud);
    tot.scenario.push(sc);
    if (nc) tot.noChange.push(nc);
    months.push({
      month: m.month,
      budget: fmt(bud, scale),
      scenario: fmt(sc, scale),
      noChange: nc ? fmt(nc, scale) : null,
      revenue: variance("REVENUE", bud.revenue, sc.revenue, scale),
      expenses: variance("EXPENSE", bud.expenses, sc.expenses, scale),
      net: variance("NET", bud.net, sc.net, scale),
    });
  }
  const add = (xs: { revenue: Dec; expenses: Dec; net: Dec }[]) => ({
    revenue: sum(xs.map((x) => x.revenue)),
    expenses: sum(xs.map((x) => x.expenses)),
    net: sum(xs.map((x) => x.net)),
  });
  const tb = add(tot.budget);
  const ts = add(tot.scenario);
  const tn =
    tot.noChange.length === months.length && months.length
      ? add(tot.noChange)
      : null;
  const shortfalls = months
    .filter((m) => new D(m.net.variance!).lessThan(0))
    .map((m) => ({
      month: m.month,
      amount: new D(m.net.variance!).negated().toFixed(scale),
    }))
    .sort(
      (x, y) =>
        new D(y.amount).comparedTo(x.amount) || x.month.localeCompare(y.month),
    );
  const gap = ts.net.minus(tb.net);
  return {
    months,
    totals: {
      budget: fmt(tb, scale),
      scenario: fmt(ts, scale),
      noChange: tn ? fmt(tn, scale) : null,
      revenue: variance("REVENUE", tb.revenue, ts.revenue, scale),
      expenses: variance("EXPENSE", tb.expenses, ts.expenses, scale),
      net: variance("NET", tb.net, ts.net, scale),
    },
    outsideBudget: input.scenario
      .map((m) => m.month)
      .filter((m) => !budgetAt.has(m)),
    notProjected: b.months.filter((m) => !projected.has(m)),
    shortfalls,
    netShortfall: (gap.lessThan(0) ? gap.negated() : new D(0)).toFixed(scale),
  };
}
