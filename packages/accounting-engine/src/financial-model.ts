/**
 * The three-statement financial model (FPA-005 to FPA-034): driver-based monthly projections of
 * the income statement, balance sheet and cash-flow statement from an opening balance sheet and a
 * set of assumptions (revenue and growth, margin, operating costs, headcount, capital spending,
 * working-capital days, tax and debt). Every figure flows from the drivers through all three
 * statements, so the balance sheet balances in every month (FPA-028). Also sensitivity of the
 * result to each driver, break-even, unit economics and the comparison of two versions.
 * All money is decimal.
 */
import { D, type Dec } from "./money";

export interface ModelOpening {
  cash: string;
  receivables: string;
  inventory: string;
  /** Net of accumulated depreciation. */
  fixedAssets: string;
  otherAssets: string;
  payables: string;
  taxPayable: string;
  debt: string;
  otherLiabilities: string;
}

export interface ModelAssumptions {
  /** The first projected month, YYYY-MM. */
  startMonth: string;
  /** 1 to 60: up to five years (FPA-034). */
  months: number;
  /** Revenue in the first month. */
  monthlyRevenue: string;
  /** Growth per month, percent (may be negative). */
  revenueGrowthPercent: string;
  grossMarginPercent: string;
  opex: { name: string; monthly: string; yearlyIncreasePercent: string }[];
  headcount: {
    role: string;
    count: number;
    monthlyCostPerHead: string;
    fromMonth: string;
    toMonth: string | null;
  }[];
  capex: {
    name: string;
    amount: string;
    month: string;
    usefulLifeMonths: number;
  }[];
  /** Depreciation a month on the assets held at the start. */
  existingDepreciation: string;
  receivableDays: number;
  inventoryDays: number;
  payableDays: number;
  taxRatePercent: string;
  /** Yearly interest on debt, percent. */
  interestRatePercent: string;
  debtRepaymentMonthly: string;
}

export function shiftModelMonth(ym: string, n: number): string {
  const [y, m] = ym.split("-").map(Number) as [number, number];
  const t = y * 12 + (m - 1) + n; // not money
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`; // not money
}

const YM = /^\d{4}-(0[1-9]|1[0-2])$/;
const isNum = (s: string, opts: { min?: number; max?: number } = {}) => {
  if (!/^-?\d+(\.\d+)?$/.test(s?.trim?.() ?? "")) return false;
  const v = new D(s);
  return (
    (opts.min === undefined || v.gte(opts.min)) &&
    (opts.max === undefined || v.lte(opts.max))
  );
};

/** Why a set of assumptions cannot be run. */
export function modelIssues(a: ModelAssumptions, o?: ModelOpening): string[] {
  const out: string[] = [];
  if (!YM.test(a.startMonth)) out.push("Start month must look like 2027-04");
  if (!Number.isInteger(a.months) || a.months < 1 || a.months > 60)
    out.push("Project 1 to 60 months");
  if (!isNum(a.monthlyRevenue, { min: 0 }))
    out.push("Monthly revenue must be zero or more");
  if (!isNum(a.revenueGrowthPercent, { min: -50, max: 100 }))
    out.push("Monthly growth must be between -50% and 100%");
  if (!isNum(a.grossMarginPercent, { min: -100, max: 100 }))
    out.push("Gross margin must be between -100% and 100%");
  if (!isNum(a.taxRatePercent, { min: 0, max: 60 }))
    out.push("Tax rate must be between 0% and 60%");
  if (!isNum(a.interestRatePercent, { min: 0, max: 60 }))
    out.push("Interest rate must be between 0% and 60%");
  if (!isNum(a.debtRepaymentMonthly, { min: 0 }))
    out.push("Debt repayment must be zero or more");
  if (!isNum(a.existingDepreciation, { min: 0 }))
    out.push("Depreciation must be zero or more");
  for (const [k, v] of [
    ["Receivable", a.receivableDays],
    ["Inventory", a.inventoryDays],
    ["Payable", a.payableDays],
  ] as const)
    if (!Number.isInteger(v) || v < 0 || v > 365)
      out.push(`${k} days must be a whole number from 0 to 365`);
  a.opex.forEach((x, i) => {
    if (!x.name.trim()) out.push(`Name operating cost ${i + 1}`);
    if (!isNum(x.monthly, { min: 0 }))
      out.push(
        `${x.name || `Cost ${i + 1}`}: the monthly amount must be zero or more`,
      );
    if (!isNum(x.yearlyIncreasePercent, { min: -50, max: 100 }))
      out.push(
        `${x.name || `Cost ${i + 1}`}: the yearly increase must be between -50% and 100%`,
      );
  });
  a.headcount.forEach((h, i) => {
    const n = h.role || `Role ${i + 1}`;
    if (!h.role.trim()) out.push(`Name role ${i + 1}`);
    if (!Number.isInteger(h.count) || h.count < 0 || h.count > 10000)
      out.push(`${n}: the head count must be a whole number`);
    if (!isNum(h.monthlyCostPerHead, { min: 0 }))
      out.push(`${n}: the monthly cost per person must be zero or more`);
    if (
      !YM.test(h.fromMonth) ||
      (h.toMonth && (!YM.test(h.toMonth) || h.toMonth < h.fromMonth))
    )
      out.push(`${n}: check the months it starts and ends`);
  });
  a.capex.forEach((c, i) => {
    const n = c.name || `Purchase ${i + 1}`;
    if (!c.name.trim()) out.push(`Name purchase ${i + 1}`);
    if (!isNum(c.amount, { min: 0 }))
      out.push(`${n}: the amount must be zero or more`);
    if (!YM.test(c.month)) out.push(`${n}: the month must look like 2027-04`);
    if (
      !Number.isInteger(c.usefulLifeMonths) ||
      c.usefulLifeMonths < 1 ||
      c.usefulLifeMonths > 600
    )
      out.push(`${n}: useful life must be 1 to 600 months`);
  });
  if (o)
    for (const [k, v] of Object.entries(o))
      if (!isNum(v)) out.push(`Opening ${k} must be a number`);
  return out;
}

export interface ModelMonth {
  month: string;
  income: {
    revenue: Dec;
    costOfSales: Dec;
    grossProfit: Dec;
    operatingCosts: Dec;
    payroll: Dec;
    ebitda: Dec;
    depreciation: Dec;
    interest: Dec;
    profitBeforeTax: Dec;
    tax: Dec;
    netIncome: Dec;
  };
  balance: {
    cash: Dec;
    receivables: Dec;
    inventory: Dec;
    fixedAssets: Dec;
    otherAssets: Dec;
    totalAssets: Dec;
    payables: Dec;
    taxPayable: Dec;
    debt: Dec;
    otherLiabilities: Dec;
    totalLiabilities: Dec;
    equity: Dec;
    liabilitiesAndEquity: Dec;
    difference: Dec;
  };
  cashFlow: {
    netIncome: Dec;
    depreciation: Dec;
    receivables: Dec;
    inventory: Dec;
    payables: Dec;
    taxPayable: Dec;
    operating: Dec;
    capex: Dec;
    investing: Dec;
    debtRepaid: Dec;
    financing: Dec;
    netChange: Dec;
    openingCash: Dec;
    closingCash: Dec;
  };
  headcount: number;
}

const growth = (pct: string, n: number) =>
  new D(1).plus(new D(pct).div(100)).pow(n);

/** Runs the model month by month. The opening equity is whatever balances the opening sheet. */
export function runFinancialModel(
  opening: ModelOpening,
  a: ModelAssumptions,
): { months: ModelMonth[]; openingEquity: Dec; balanced: boolean } {
  const o = Object.fromEntries(
    Object.entries(opening).map(([k, v]) => [k, new D(v)]),
  ) as Record<keyof ModelOpening, Dec>;
  const openingEquity = o.cash
    .plus(o.receivables)
    .plus(o.inventory)
    .plus(o.fixedAssets)
    .plus(o.otherAssets)
    .minus(o.payables)
    .minus(o.taxPayable)
    .minus(o.debt)
    .minus(o.otherLiabilities);
  const gm = new D(a.grossMarginPercent).div(100);
  const tax = new D(a.taxRatePercent).div(100);
  const monthlyInterest = new D(a.interestRatePercent).div(100).div(12);
  let prev = {
    cash: o.cash,
    receivables: o.receivables,
    inventory: o.inventory,
    payables: o.payables,
    taxPayable: o.taxPayable,
    debt: o.debt,
    equity: openingEquity,
  };
  let existingNet = o.fixedAssets;
  let newNet = new D(0);
  const months: ModelMonth[] = [];
  for (let i = 0; i < a.months; i++) {
    const month = shiftModelMonth(a.startMonth, i);
    const revenue = new D(a.monthlyRevenue).times(
      growth(a.revenueGrowthPercent, i),
    );
    const costOfSales = revenue.times(new D(1).minus(gm));
    const grossProfit = revenue.minus(costOfSales);
    const year = Math.floor(i / 12); // not money
    const operatingCosts = a.opex.reduce(
      (s, x) =>
        s.plus(new D(x.monthly).times(growth(x.yearlyIncreasePercent, year))),
      new D(0),
    );
    const active = a.headcount.filter(
      (h) => h.fromMonth <= month && (!h.toMonth || h.toMonth >= month),
    );
    const payroll = active.reduce(
      (s, h) => s.plus(new D(h.monthlyCostPerHead).times(h.count)),
      new D(0),
    );
    const headcount = active.reduce((n, h) => n + h.count, 0); // not money
    // Depreciation: what was held at the start, then each purchase straight line from the month after it.
    const depExisting = D.min(new D(a.existingDepreciation), existingNet);
    let depNew = new D(0);
    for (const c of a.capex) {
      const age = monthsBetween(c.month, month);
      if (age >= 1 && age <= c.usefulLifeMonths)
        depNew = depNew.plus(new D(c.amount).div(c.usefulLifeMonths));
    }
    const capexNow = a.capex
      .filter((c) => c.month === month)
      .reduce((s, c) => s.plus(c.amount), new D(0));
    existingNet = existingNet.minus(depExisting);
    newNet = newNet.plus(capexNow).minus(depNew);
    const depreciation = depExisting.plus(depNew);
    const ebitda = grossProfit.minus(operatingCosts).minus(payroll);
    const interest = prev.debt.times(monthlyInterest);
    const profitBeforeTax = ebitda.minus(depreciation).minus(interest);
    const taxCharge = D.max(profitBeforeTax, 0).times(tax);
    const netIncome = profitBeforeTax.minus(taxCharge);
    // Working capital from days of the month's flows (30-day months).
    const receivables = revenue.times(a.receivableDays).div(30);
    const inventory = costOfSales.times(a.inventoryDays).div(30);
    const payables = costOfSales.times(a.payableDays).div(30);
    const taxPayable = taxCharge; // paid the month after it is charged
    const debt = D.max(prev.debt.minus(a.debtRepaymentMonthly), 0);
    const debtRepaid = prev.debt.minus(debt);
    const cf = {
      netIncome,
      depreciation,
      receivables: prev.receivables.minus(receivables),
      inventory: prev.inventory.minus(inventory),
      payables: payables.minus(prev.payables),
      taxPayable: taxPayable.minus(prev.taxPayable),
    };
    const operating = cf.netIncome
      .plus(cf.depreciation)
      .plus(cf.receivables)
      .plus(cf.inventory)
      .plus(cf.payables)
      .plus(cf.taxPayable);
    const investing = capexNow.negated();
    const financing = debtRepaid.negated();
    const netChange = operating.plus(investing).plus(financing);
    const cash = prev.cash.plus(netChange);
    const equity = prev.equity.plus(netIncome);
    const fixedAssets = existingNet.plus(newNet);
    const totalAssets = cash
      .plus(receivables)
      .plus(inventory)
      .plus(fixedAssets)
      .plus(o.otherAssets);
    const totalLiabilities = payables
      .plus(taxPayable)
      .plus(debt)
      .plus(o.otherLiabilities);
    const liabilitiesAndEquity = totalLiabilities.plus(equity);
    months.push({
      month,
      headcount,
      income: {
        revenue,
        costOfSales,
        grossProfit,
        operatingCosts,
        payroll,
        ebitda,
        depreciation,
        interest,
        profitBeforeTax,
        tax: taxCharge,
        netIncome,
      },
      balance: {
        cash,
        receivables,
        inventory,
        fixedAssets,
        otherAssets: o.otherAssets,
        totalAssets,
        payables,
        taxPayable,
        debt,
        otherLiabilities: o.otherLiabilities,
        totalLiabilities,
        equity,
        liabilitiesAndEquity,
        difference: totalAssets.minus(liabilitiesAndEquity),
      },
      cashFlow: {
        ...cf,
        operating,
        capex: capexNow,
        investing,
        debtRepaid,
        financing,
        netChange,
        openingCash: prev.cash,
        closingCash: cash,
      },
    });
    prev = { cash, receivables, inventory, payables, taxPayable, debt, equity };
  }
  return {
    months,
    openingEquity,
    balanced: months.every((m) => m.balance.difference.abs().lt("0.000001")),
  };
}

function monthsBetween(from: string, to: string): number {
  const [a, b] = [from, to].map(
    (s) => s.split("-").map(Number) as [number, number],
  );
  return (b![0] - a![0]) * 12 + (b![1] - a![1]); // not money
}

type Flow = "income" | "cashFlow";
/** Months rolled up into quarters or years: flows are summed, balances are taken at the period end. */
export function rollUpModel(
  months: readonly ModelMonth[],
  by: "QUARTER" | "YEAR",
  fiscalYearStartMonth = 1,
) {
  const label = (ym: string) => {
    const [y, m] = ym.split("-").map(Number) as [number, number];
    const shifted = (m - fiscalYearStartMonth + 12) % 12; // not money
    const fy =
      m >= fiscalYearStartMonth && fiscalYearStartMonth !== 1 ? y + 1 : y; // not money
    return by === "YEAR"
      ? `FY${fy}`
      : `FY${fy}-Q${Math.floor(shifted / 3) + 1}`; // not money
  };
  const groups = new Map<string, ModelMonth[]>();
  for (const m of months)
    groups.set(label(m.month), [...(groups.get(label(m.month)) ?? []), m]);
  return [...groups.entries()].map(([period, ms]) => {
    const sum = (k: Flow) =>
      Object.fromEntries(
        Object.keys(ms[0]![k]).map((f) => [
          f,
          ms.reduce(
            (s, m) => s.plus((m[k] as Record<string, Dec>)[f]!),
            new D(0),
          ),
        ]),
      ) as Record<string, Dec>;
    const cashFlow = sum("cashFlow");
    cashFlow.openingCash = ms[0]!.cashFlow.openingCash;
    cashFlow.closingCash = ms[ms.length - 1]!.cashFlow.closingCash;
    return {
      period,
      months: ms.length,
      income: sum("income"),
      cashFlow,
      balance: ms[ms.length - 1]!.balance,
    };
  });
}

export const SENSITIVITY_DRIVERS = [
  "monthlyRevenue",
  "revenueGrowthPercent",
  "grossMarginPercent",
  "opex",
  "payroll",
  "receivableDays",
  "payableDays",
] as const;
export type SensitivityDriver = (typeof SENSITIVITY_DRIVERS)[number];

function flex(
  a: ModelAssumptions,
  d: SensitivityDriver,
  f: Dec,
): ModelAssumptions {
  const b: ModelAssumptions = JSON.parse(JSON.stringify(a));
  const s = (v: string) => new D(v).times(f).toString();
  if (d === "monthlyRevenue") b.monthlyRevenue = s(a.monthlyRevenue);
  if (d === "revenueGrowthPercent")
    b.revenueGrowthPercent = s(a.revenueGrowthPercent);
  if (d === "grossMarginPercent")
    b.grossMarginPercent = D.min(s(a.grossMarginPercent), 100).toString();
  if (d === "opex")
    b.opex = a.opex.map((x) => ({ ...x, monthly: s(x.monthly) }));
  if (d === "payroll")
    b.headcount = a.headcount.map((h) => ({
      ...h,
      monthlyCostPerHead: s(h.monthlyCostPerHead),
    }));
  if (d === "receivableDays")
    b.receivableDays = Math.round(a.receivableDays * f.toNumber()); // not money
  if (d === "payableDays")
    b.payableDays = Math.round(a.payableDays * f.toNumber()); // not money
  return b;
}

const totals = (r: ReturnType<typeof runFinancialModel>) => ({
  netIncome: r.months.reduce((s, m) => s.plus(m.income.netIncome), new D(0)),
  endingCash: r.months[r.months.length - 1]?.balance.cash ?? new D(0),
  lowestCash: r.months.reduce(
    (low, m) => D.min(low, m.balance.cash),
    r.months[0]?.balance.cash ?? new D(0),
  ),
});

/** How net income and ending cash move when each driver is a step lower and higher (FPA-017). */
export function modelSensitivity(
  opening: ModelOpening,
  a: ModelAssumptions,
  stepPercent = 10,
) {
  const base = totals(runFinancialModel(opening, a));
  const step = new D(stepPercent).div(100);
  const rows = SENSITIVITY_DRIVERS.map((driver) => {
    const low = totals(
      runFinancialModel(opening, flex(a, driver, new D(1).minus(step))),
    );
    const high = totals(
      runFinancialModel(opening, flex(a, driver, new D(1).plus(step))),
    );
    return {
      driver,
      low,
      high,
      netIncomeSwing: high.netIncome.minus(low.netIncome).abs(),
      endingCashSwing: high.endingCash.minus(low.endingCash).abs(),
    };
  });
  return {
    base,
    stepPercent,
    rows: rows.sort(
      (x, y) =>
        y.netIncomeSwing.comparedTo(x.netIncomeSwing) ||
        x.driver.localeCompare(y.driver),
    ),
  };
}

/** When the projection first makes a profit, and the monthly revenue that covers fixed costs (FPA-018). */
export function modelBreakEven(
  r: ReturnType<typeof runFinancialModel>,
  a: ModelAssumptions,
) {
  const first = r.months.find((m) => m.income.netIncome.gte(0));
  let cumulative = new D(0);
  const cumulativeMonth = r.months.find((m) =>
    (cumulative = cumulative.plus(m.income.netIncome)).gte(0),
  );
  const m0 = r.months[0];
  const gm = new D(a.grossMarginPercent).div(100);
  const fixed = m0
    ? m0.income.operatingCosts
        .plus(m0.income.payroll)
        .plus(m0.income.depreciation)
        .plus(m0.income.interest)
    : new D(0);
  return {
    firstProfitableMonth: first?.month ?? null,
    cumulativeBreakEvenMonth: cumulativeMonth?.month ?? null,
    breakEvenMonthlyRevenue: gm.gt(0) ? fixed.div(gm) : null,
  };
}

/** Customer unit economics (FPA-020): lifetime value, its ratio to acquisition cost, and payback. */
export function unitEconomics(input: {
  revenuePerCustomerMonthly: string;
  grossMarginPercent: string;
  monthlyChurnPercent: string;
  acquisitionCost: string;
}) {
  const margin = new D(input.revenuePerCustomerMonthly).times(
    new D(input.grossMarginPercent).div(100),
  );
  const churn = new D(input.monthlyChurnPercent).div(100);
  const lifetimeMonths = churn.gt(0) ? new D(1).div(churn) : null;
  const ltv = lifetimeMonths ? margin.times(lifetimeMonths) : null;
  const cac = new D(input.acquisitionCost);
  return {
    contributionPerMonth: margin,
    lifetimeMonths,
    lifetimeValue: ltv,
    ltvToCac: ltv && cac.gt(0) ? ltv.div(cac) : null,
    paybackMonths: margin.gt(0) ? cac.div(margin) : null,
    healthy: !!(ltv && cac.gt(0) && ltv.div(cac).gte(3)),
  };
}

/** Totals of two runs side by side (FPA-022 version control, FPA-015 scenarios). */
export function compareModelRuns(
  a: ReturnType<typeof runFinancialModel>,
  b: ReturnType<typeof runFinancialModel>,
) {
  const t = (r: ReturnType<typeof runFinancialModel>) => ({
    revenue: r.months.reduce((s, m) => s.plus(m.income.revenue), new D(0)),
    ebitda: r.months.reduce((s, m) => s.plus(m.income.ebitda), new D(0)),
    netIncome: r.months.reduce((s, m) => s.plus(m.income.netIncome), new D(0)),
    endingCash: r.months[r.months.length - 1]?.balance.cash ?? new D(0),
    endingHeadcount: r.months[r.months.length - 1]?.headcount ?? 0,
  });
  const x = t(a);
  const y = t(b);
  const rows: { metric: string; a: Dec; b: Dec; change: Dec }[] = (
    ["revenue", "ebitda", "netIncome", "endingCash"] as const
  ).map((k) => ({ metric: k, a: x[k], b: y[k], change: y[k].minus(x[k]) }));
  rows.push({
    metric: "endingHeadcount",
    a: new D(x.endingHeadcount),
    b: new D(y.endingHeadcount),
    change: new D(y.endingHeadcount).minus(x.endingHeadcount),
  });
  return rows;
}

/** The opening balance sheet from posted balances by account type and subtype. */
export function modelOpeningFromBalances(
  rows: readonly {
    type: string;
    subtype: string | null;
    debit: string;
    credit: string;
  }[],
): ModelOpening {
  const z = () => new D(0);
  const b = {
    cash: z(),
    receivables: z(),
    inventory: z(),
    fixedAssets: z(),
    otherAssets: z(),
    payables: z(),
    taxPayable: z(),
    debt: z(),
    otherLiabilities: z(),
  };
  for (const r of rows) {
    const dr = new D(r.debit).minus(r.credit);
    if (r.type === "ASSET") {
      if (r.subtype === "CASH" || r.subtype === "BANK")
        b.cash = b.cash.plus(dr);
      else if (r.subtype === "ACCOUNTS_RECEIVABLE")
        b.receivables = b.receivables.plus(dr);
      else if (r.subtype === "INVENTORY") b.inventory = b.inventory.plus(dr);
      else if (
        r.subtype === "FIXED_ASSET" ||
        r.subtype === "ACCUMULATED_DEPRECIATION"
      )
        b.fixedAssets = b.fixedAssets.plus(dr);
      else b.otherAssets = b.otherAssets.plus(dr);
    } else if (r.type === "LIABILITY") {
      const cr = dr.negated();
      if (r.subtype === "ACCOUNTS_PAYABLE") b.payables = b.payables.plus(cr);
      else if (r.subtype === "TAX_PAYABLE")
        b.taxPayable = b.taxPayable.plus(cr);
      else if (r.subtype === "LONG_TERM_DEBT") b.debt = b.debt.plus(cr);
      else b.otherLiabilities = b.otherLiabilities.plus(cr);
    }
  }
  return Object.fromEntries(
    Object.entries(b).map(([k, v]) => [k, v.toFixed(2)]),
  ) as unknown as ModelOpening;
}
