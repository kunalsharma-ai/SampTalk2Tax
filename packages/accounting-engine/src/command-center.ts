import { D, type Dec } from "./money";

/**
 * The CEO command centre (CMD-001 to CMD-038): one place where the chief executive sees revenue,
 * profit, cash and what owes and is owed, for any period and any slice of the business
 * (department, project, business unit, customer segment), with the trend, a forecast, the
 * financial health score, risk alerts and what to do next. Every figure can be explained: its
 * variance against the period before, the accounts and records that make it up, what to look into
 * and what could be done about it. Pure functions; the API reads the books.
 */

export interface LedgerMovement {
  type: string;
  subtype: string | null;
  /** Debits and credits on the accounts of this type and subtype in the period. */
  debit: string;
  credit: string;
}

export interface CommandFigures {
  revenue: Dec;
  otherIncome: Dec;
  costOfSales: Dec;
  grossProfit: Dec;
  /** Operating expenses and payroll, without depreciation. */
  operatingExpenses: Dec;
  payroll: Dec;
  depreciation: Dec;
  interest: Dec;
  incomeTax: Dec;
  otherExpenses: Dec;
  ebitda: Dec;
  netProfit: Dec;
}

/** Profit and loss figures from movements on revenue and expense accounts. */
export function commandFigures(
  rows: readonly LedgerMovement[],
): CommandFigures {
  const z = () => new D(0);
  const f = {
    revenue: z(),
    otherIncome: z(),
    costOfSales: z(),
    opex: z(),
    payroll: z(),
    depreciation: z(),
    interest: z(),
    incomeTax: z(),
    otherExpenses: z(),
  };
  for (const r of rows) {
    const cr = new D(r.credit).minus(r.debit);
    const dr = cr.negated();
    if (r.type === "REVENUE") {
      if (r.subtype === "OTHER_INCOME") f.otherIncome = f.otherIncome.plus(cr);
      else f.revenue = f.revenue.plus(cr);
    } else if (r.type === "EXPENSE") {
      switch (r.subtype) {
        case "COST_OF_SALES":
          f.costOfSales = f.costOfSales.plus(dr);
          break;
        case "PAYROLL_EXPENSE":
          f.payroll = f.payroll.plus(dr);
          break;
        case "OPERATING_EXPENSE":
          f.opex = f.opex.plus(dr);
          break;
        case "DEPRECIATION":
          f.depreciation = f.depreciation.plus(dr);
          break;
        case "INTEREST_EXPENSE":
          f.interest = f.interest.plus(dr);
          break;
        case "TAX_EXPENSE":
          f.incomeTax = f.incomeTax.plus(dr);
          break;
        default:
          f.otherExpenses = f.otherExpenses.plus(dr);
      }
    }
  }
  const grossProfit = f.revenue.minus(f.costOfSales);
  const operatingExpenses = f.opex.plus(f.payroll);
  const netProfit = grossProfit
    .plus(f.otherIncome)
    .minus(operatingExpenses)
    .minus(f.depreciation)
    .minus(f.interest)
    .minus(f.incomeTax)
    .minus(f.otherExpenses);
  return {
    revenue: f.revenue,
    otherIncome: f.otherIncome,
    costOfSales: f.costOfSales,
    grossProfit,
    operatingExpenses,
    payroll: f.payroll,
    depreciation: f.depreciation,
    interest: f.interest,
    incomeTax: f.incomeTax,
    otherExpenses: f.otherExpenses,
    ebitda: netProfit.plus(f.interest).plus(f.incomeTax).plus(f.depreciation),
    netProfit,
  };
}

const CURRENT_ASSETS = new Set([
  "CASH",
  "BANK",
  "ACCOUNTS_RECEIVABLE",
  "INVENTORY",
  "PREPAID",
  "TAX_RECEIVABLE",
]);

export interface CommandBalances {
  cash: Dec;
  receivables: Dec;
  payables: Dec;
  /** Tax payable less tax receivable (input tax, advance tax): what is owed to the tax authorities. */
  taxLiabilities: Dec;
  taxPayable: Dec;
  taxReceivable: Dec;
  currentAssets: Dec;
  currentLiabilities: Dec;
  workingCapital: Dec;
}

/** Balance sheet positions at a date from movements on asset and liability accounts up to it. */
export function commandBalances(
  rows: readonly LedgerMovement[],
): CommandBalances {
  const z = () => new D(0);
  const b = {
    cash: z(),
    receivables: z(),
    payables: z(),
    taxPayable: z(),
    taxReceivable: z(),
    currentAssets: z(),
    currentLiabilities: z(),
  };
  for (const r of rows) {
    const dr = new D(r.debit).minus(r.credit);
    if (r.type === "ASSET") {
      if (r.subtype === "CASH" || r.subtype === "BANK")
        b.cash = b.cash.plus(dr);
      if (r.subtype === "ACCOUNTS_RECEIVABLE")
        b.receivables = b.receivables.plus(dr);
      if (r.subtype === "TAX_RECEIVABLE")
        b.taxReceivable = b.taxReceivable.plus(dr);
      if (r.subtype && CURRENT_ASSETS.has(r.subtype))
        b.currentAssets = b.currentAssets.plus(dr);
    } else if (r.type === "LIABILITY") {
      const cr = dr.negated();
      if (r.subtype === "ACCOUNTS_PAYABLE") b.payables = b.payables.plus(cr);
      if (r.subtype === "TAX_PAYABLE") b.taxPayable = b.taxPayable.plus(cr);
      if (r.subtype !== "LONG_TERM_DEBT")
        b.currentLiabilities = b.currentLiabilities.plus(cr);
    }
  }
  return {
    ...b,
    taxLiabilities: b.taxPayable.minus(b.taxReceivable),
    workingCapital: b.currentAssets.minus(b.currentLiabilities),
  };
}

/** Months of cash left at the average monthly outflow of the months given; null when cash is not falling. */
export function cashRunway(
  cash: Dec | string,
  monthlyCashChange: readonly (Dec | string)[],
): { months: Dec | null; averageChange: Dec | null } {
  if (!monthlyCashChange.length) return { months: null, averageChange: null };
  const avg = monthlyCashChange
    .reduce<Dec>((x, c) => x.plus(c), new D(0))
    .div(monthlyCashChange.length);
  if (avg.gte(0) || new D(cash).lte(0))
    return { months: null, averageChange: avg };
  return {
    months: new D(cash).div(avg.negated()).toDecimalPlaces(1),
    averageChange: avg,
  };
}

/** Change against the previous period, and as a percent of it (null when the previous was zero). */
export function periodChange(
  current: Dec | string,
  previous: Dec | string,
): { change: Dec; percent: Dec | null } {
  const c = new D(current);
  const p = new D(previous);
  return {
    change: c.minus(p),
    percent: p.isZero()
      ? null
      : c.minus(p).div(p.abs()).times(100).toDecimalPlaces(1),
  };
}

/**
 * The period of the same length just before [from, to]: whole calendar months move back by as
 * many months (April to June gives January to March); any other range by as many days.
 */
export function previousPeriodOf(
  from: string,
  to: string,
): { from: string; to: string } {
  const day = 86_400_000;
  const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
  const a = Date.parse(`${from}T00:00:00Z`);
  const b = Date.parse(`${to}T00:00:00Z`);
  const monthStart = from.endsWith("-01");
  const monthEndDay = iso(b + day).endsWith("-01");
  if (monthStart && monthEndDay) {
    const [fy, fm] = from.split("-").map(Number) as [number, number];
    const [ty, tm] = to.split("-").map(Number) as [number, number];
    const months = (ty - fy) * 12 + (tm - fm) + 1; // not money
    const start = new Date(Date.UTC(fy, fm - 1 - months, 1));
    return { from: iso(start.getTime()), to: iso(a - day) };
  }
  const len = Math.round((b - a) / day) + 1; // not money
  return { from: iso(a - len * day), to: iso(a - day) };
}

/**
 * A straight-line forecast: the least-squares trend of the months given, carried `ahead` months.
 * Two or more months are needed; with fewer it is null. The method is stated so it is never
 * mistaken for a plan.
 */
export function trendForecast(
  values: readonly (Dec | string)[],
  ahead: number,
  scale = 2,
): Dec[] | null {
  const n = values.length;
  if (n < 2) return null;
  const ys = values.map((v) => new D(v));
  const xMean = new D(n - 1).div(2);
  const yMean = ys.reduce((x, y) => x.plus(y), new D(0)).div(n);
  let num = new D(0);
  let den = new D(0);
  ys.forEach((y, i) => {
    const dx = new D(i).minus(xMean);
    num = num.plus(dx.times(y.minus(yMean)));
    den = den.plus(dx.times(dx));
  });
  const slope = den.isZero() ? new D(0) : num.div(den);
  const out: Dec[] = [];
  for (let k = 0; k < ahead; k++)
    out.push(
      yMean.plus(slope.times(new D(n + k).minus(xMean))).toDecimalPlaces(scale),
    );
  return out;
}

// Customer segments (CMD-030)

export type CustomerSegment = "KEY" | "OTHER" | "DOMESTIC" | "INTERNATIONAL";

/**
 * Customer segments from the period's revenue: key accounts are the largest customers that
 * together make the first 80% of revenue; the rest are other customers. Domestic and
 * international follow the customer's country against the organisation's.
 */
export function customerSegments(
  customers: readonly {
    id: string;
    revenue: string | Dec;
    countryCode: string | null;
  }[],
  orgCountry: string,
): Map<string, CustomerSegment[]> {
  const sorted = [...customers]
    .filter((c) => new D(c.revenue).gt(0))
    .sort((a, b) => new D(b.revenue).comparedTo(a.revenue));
  const total = sorted.reduce((x, c) => x.plus(c.revenue), new D(0));
  const out = new Map<string, CustomerSegment[]>();
  let running = new D(0);
  for (const c of sorted) {
    const key = total.gt(0) && running.div(total).lt("0.8");
    running = running.plus(c.revenue);
    out.set(c.id, [key ? "KEY" : "OTHER"]);
  }
  for (const c of customers) {
    const list = out.get(c.id) ?? ["OTHER"];
    list.push(
      !c.countryCode || c.countryCode === orgCountry
        ? "DOMESTIC"
        : "INTERNATIONAL",
    );
    out.set(c.id, list);
  }
  return out;
}

// Explaining a figure (CMD-033 to CMD-038)

export type CommandMetric =
  | "revenue"
  | "grossProfit"
  | "operatingExpenses"
  | "ebitda"
  | "netProfit";

export interface MetricAccountMovement {
  accountId: string;
  code: string;
  name: string;
  type: string;
  subtype: string | null;
  current: string;
  previous: string;
}

export interface Contributor {
  accountId: string;
  code: string;
  name: string;
  current: Dec;
  previous: Dec;
  change: Dec;
  /** Share of the metric's change, percent; positive moves the metric up. */
  share: Dec | null;
}

export interface MetricExplanation {
  metric: CommandMetric;
  current: Dec;
  previous: Dec;
  change: Dec;
  percent: Dec | null;
  contributors: Contributor[];
  investigate: string[];
  actions: string[];
}

const IN_METRIC: Record<
  CommandMetric,
  (type: string, subtype: string | null) => boolean
> = {
  revenue: (t, s) => t === "REVENUE" && s !== "OTHER_INCOME",
  grossProfit: (t, s) =>
    (t === "REVENUE" && s !== "OTHER_INCOME") ||
    (t === "EXPENSE" && s === "COST_OF_SALES"),
  operatingExpenses: (t, s) =>
    t === "EXPENSE" && (s === "OPERATING_EXPENSE" || s === "PAYROLL_EXPENSE"),
  ebitda: (t, s) =>
    t === "REVENUE" ||
    (t === "EXPENSE" &&
      s !== "DEPRECIATION" &&
      s !== "INTEREST_EXPENSE" &&
      s !== "TAX_EXPENSE"),
  netProfit: (t) => t === "REVENUE" || t === "EXPENSE",
};

/**
 * Why a figure moved: each account's effect on it (revenue raises it, an expense lowers it,
 * except for operating expenses, which are the cost itself), the largest effects first, then
 * what to look into and what could be done, worded from the contributors.
 */
export function explainMetric(
  metric: CommandMetric,
  accounts: readonly MetricAccountMovement[],
  scale = 2,
): MetricExplanation {
  // The metric names a function in IN_METRIC; refuse anything that is not one of its own keys.
  if (!Object.prototype.hasOwnProperty.call(IN_METRIC, metric)) throw new Error(`Unknown metric ${String(metric)}`);
  const sign = (type: string) =>
    metric === "operatingExpenses" ? 1 : type === "REVENUE" ? 1 : -1;
  const rows = accounts
    .filter((a) => IN_METRIC[metric](a.type, a.subtype))
    .map((a) => {
      const s = sign(a.type);
      const current = new D(a.current).times(s);
      const previous = new D(a.previous).times(s);
      return {
        accountId: a.accountId,
        code: a.code,
        name: a.name,
        type: a.type,
        current,
        previous,
        change: current.minus(previous),
      };
    });
  const current = rows.reduce((x, r) => x.plus(r.current), new D(0));
  const previous = rows.reduce((x, r) => x.plus(r.previous), new D(0));
  const change = current.minus(previous);
  const contributors: (Contributor & { type: string })[] = rows
    .filter((r) => !r.change.isZero())
    .sort(
      (a, b) =>
        b.change.abs().comparedTo(a.change.abs()) ||
        a.code.localeCompare(b.code),
    )
    .map((r) => ({
      ...r,
      current: r.current.toDecimalPlaces(scale),
      previous: r.previous.toDecimalPlaces(scale),
      change: r.change.toDecimalPlaces(scale),
      share: change.isZero()
        ? null
        : r.change.div(change.abs()).times(100).toDecimalPlaces(1),
    }));
  const costUp = (c: Contributor & { type: string }) =>
    metric === "operatingExpenses"
      ? c.change.gt(0)
      : c.type === "EXPENSE" && c.change.lt(0);
  const revenueDown = (c: Contributor & { type: string }) =>
    c.type === "REVENUE" && c.change.lt(0);
  const investigate: string[] = [];
  const actions: string[] = [];
  for (const c of contributors.slice(0, 3)) {
    const amt = c.change.abs().toFixed(scale);
    if (revenueDown(c)) {
      investigate.push(
        `${c.code} ${c.name} fell by ${amt}: check which customers bought less and whether invoices are missing for work done.`,
      );
      actions.push(
        `Review the pipeline and unbilled work behind ${c.name}, and follow up with customers who bought less.`,
      );
    } else if (costUp(c)) {
      investigate.push(
        `${c.code} ${c.name} rose by ${amt}: look at the largest bills and journals posted to it, and whether any is a one-off or misposted.`,
      );
      actions.push(
        `Check ${c.name} against its budget and contracts; renegotiate, defer or stop spend that is not needed.`,
      );
    } else if (c.type === "REVENUE") {
      investigate.push(
        `${c.code} ${c.name} grew by ${amt}: confirm it is recurring and not a timing difference.`,
      );
    }
  }
  if (!contributors.length)
    investigate.push("Nothing changed against the period before.");
  return {
    metric,
    current: current.toDecimalPlaces(scale),
    previous: previous.toDecimalPlaces(scale),
    change: change.toDecimalPlaces(scale),
    percent: previous.isZero()
      ? null
      : change.div(previous.abs()).times(100).toDecimalPlaces(1),
    contributors: contributors.map(({ type: _t, ...c }) => c),
    investigate,
    actions: [...new Set(actions)],
  };
}
