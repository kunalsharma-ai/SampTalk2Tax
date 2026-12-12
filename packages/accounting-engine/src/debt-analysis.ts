/**
 * Debt analysis (TRS-018, TRS-019, TRS-024): loan covenants tested against the books, financing
 * options compared on full cost and on what they do to the covenants, and the refinancing of an
 * existing loan worked out to its break-even month.
 *
 * Covenant definitions differ from lender to lender: these are the common forms, and a facility
 * letter's own definition wins. Results are for monitoring, not a compliance certificate. No
 * floating point.
 */
import { addMonth } from "./fixed-assets";
import { LoanMethod, LoanRow, loanSchedule } from "./loans";
import type { MonthFigures } from "./kpis";
import { D, Dec, dec, sum } from "./money";

export type CovenantKind =
  | "DEBT_TO_EQUITY"
  | "LEVERAGE"
  | "DSCR"
  | "INTEREST_COVER"
  | "CURRENT_RATIO"
  | "MIN_NET_WORTH"
  | "MIN_CASH";
export type CovenantComparator = "AT_MOST" | "AT_LEAST";

export const COVENANT_KINDS: Record<
  CovenantKind,
  {
    label: string;
    comparator: CovenantComparator;
    unit: "RATIO" | "MONEY";
    formula: string;
  }
> = {
  DEBT_TO_EQUITY: {
    label: "Debt to equity",
    comparator: "AT_MOST",
    unit: "RATIO",
    formula: "Loan balances ÷ net worth (assets less liabilities).",
  },
  LEVERAGE: {
    label: "Debt to EBITDA",
    comparator: "AT_MOST",
    unit: "RATIO",
    formula: "Loan balances ÷ EBITDA of the last 12 months.",
  },
  DSCR: {
    label: "Debt service coverage",
    comparator: "AT_LEAST",
    unit: "RATIO",
    formula:
      "EBITDA of the last 12 months ÷ principal and interest due in the next 12 months.",
  },
  INTEREST_COVER: {
    label: "Interest cover",
    comparator: "AT_LEAST",
    unit: "RATIO",
    formula:
      "Operating profit of the last 12 months ÷ interest of the last 12 months.",
  },
  CURRENT_RATIO: {
    label: "Current ratio",
    comparator: "AT_LEAST",
    unit: "RATIO",
    formula: "Current assets ÷ current liabilities.",
  },
  MIN_NET_WORTH: {
    label: "Minimum net worth",
    comparator: "AT_LEAST",
    unit: "MONEY",
    formula: "Assets less liabilities.",
  },
  MIN_CASH: {
    label: "Minimum cash",
    comparator: "AT_LEAST",
    unit: "MONEY",
    formula: "Cash and bank balances.",
  },
};

export const COVENANT_KIND_KEYS = Object.keys(COVENANT_KINDS) as CovenantKind[];

export interface CovenantFacts {
  /** The months the profit figures cover. */
  from: string;
  to: string;
  ebitda: string;
  operatingProfit: string;
  interest: string;
  /** Principal and interest due in the next 12 months. */
  debtService: string;
  totalDebt: string;
  netWorth: string;
  currentAssets: string;
  currentLiabilities: string;
  cash: string;
}

/**
 * The figures covenants are tested on: profit over the months given (the last one carries the
 * balances), the loans' balances and their next 12 months of installments.
 */
export function covenantFacts(
  months: readonly MonthFigures[],
  loans: { totalDebt: string | Dec; debtService: string | Dec },
  scale = 2,
): CovenantFacts {
  if (!months.length) throw new Error("No months");
  const m = months[months.length - 1];
  const operatingProfit = sum(
    months.map((x) =>
      x.operatingRevenue.minus(x.costOfSales).minus(x.operatingExpenses),
    ),
  );
  const depreciation = sum(months.map((x) => x.depreciation));
  const currentAssets = m.cash
    .plus(m.receivables)
    .plus(m.inventory)
    .plus(m.otherCurrentAssets);
  const currentLiabilities = m.payables.plus(m.otherCurrentLiabilities);
  const netWorth = currentAssets
    .plus(m.nonCurrentAssets)
    .minus(currentLiabilities)
    .minus(m.nonCurrentLiabilities);
  const f = (x: Dec) => x.toFixed(scale);
  return {
    from: months[0].from,
    to: m.to,
    ebitda: f(operatingProfit.plus(depreciation)),
    operatingProfit: f(operatingProfit),
    interest: f(sum(months.map((x) => x.interest))),
    debtService: f(dec(loans.debtService)),
    totalDebt: f(dec(loans.totalDebt)),
    netWorth: f(netWorth),
    currentAssets: f(currentAssets),
    currentLiabilities: f(currentLiabilities),
    cash: f(m.cash),
  };
}

/** A covenant's value, or why there is none. */
export function covenantValue(
  kind: CovenantKind,
  f: CovenantFacts,
): { value: Dec | null; reason: string | null } {
  const ratio = (a: string, b: string, why: string) =>
    dec(b).greaterThan(0)
      ? { value: dec(a).dividedBy(b), reason: null }
      : { value: null, reason: why };
  switch (kind) {
    case "DEBT_TO_EQUITY":
      return ratio(f.totalDebt, f.netWorth, "Net worth is zero or negative");
    case "LEVERAGE":
      return ratio(f.totalDebt, f.ebitda, "EBITDA is zero or negative");
    case "DSCR":
      return ratio(
        f.ebitda,
        f.debtService,
        "Nothing due on loans in the next 12 months",
      );
    case "INTEREST_COVER":
      return ratio(
        f.operatingProfit,
        f.interest,
        "No interest in the last 12 months",
      );
    case "CURRENT_RATIO":
      return ratio(
        f.currentAssets,
        f.currentLiabilities,
        "No current liabilities",
      );
    case "MIN_NET_WORTH":
      return { value: dec(f.netWorth), reason: null };
    case "MIN_CASH":
      return { value: dec(f.cash), reason: null };
  }
}

export type CovenantStatus = "MET" | "AT_RISK" | "BREACHED" | "NO_VALUE";

export interface CovenantTest {
  kind: CovenantKind;
  comparator: CovenantComparator;
  threshold: string;
  value: string | null;
  status: CovenantStatus;
  /** How far the value is from the threshold, as a percentage of the threshold (positive = inside). */
  headroom: string | null;
  reason: string;
}

/**
 * Tests a covenant. A value inside the threshold but within `warnPercent` of it is AT_RISK. A
 * ratio with no value fails for a debt cap only when the cause is negative earnings or net worth.
 */
export function testCovenant(input: {
  kind: CovenantKind;
  threshold: string | Dec;
  facts: CovenantFacts;
  warnPercent?: number;
  scale?: number;
}): CovenantTest {
  const def = COVENANT_KINDS[input.kind];
  const scale = input.scale ?? 2;
  const threshold = dec(input.threshold);
  const warn = new D(input.warnPercent ?? 10);
  const { value, reason } = covenantValue(input.kind, input.facts);
  const shown = (v: Dec) =>
    def.unit === "MONEY"
      ? v.toFixed(scale)
      : v.toDecimalPlaces(2, D.ROUND_HALF_UP).toFixed(2);
  const base = {
    kind: input.kind,
    comparator: def.comparator,
    threshold: shown(threshold),
  };
  if (value === null) {
    // A debt cap with negative EBITDA or net worth and loans outstanding is breached in substance;
    // otherwise there is nothing to cover (no debt due, no interest, no current liabilities).
    const breached =
      (input.kind === "LEVERAGE" || input.kind === "DEBT_TO_EQUITY") &&
      dec(input.facts.totalDebt).greaterThan(0);
    return {
      ...base,
      value: null,
      status: breached ? "BREACHED" : "MET",
      headroom: null,
      reason: breached ? `${reason}, with loans outstanding.` : `${reason}.`,
    };
  }
  const inside =
    def.comparator === "AT_LEAST"
      ? value.minus(threshold)
      : threshold.minus(value);
  const headroom = threshold.isZero()
    ? null
    : inside.dividedBy(threshold.abs()).times(100);
  const status: CovenantStatus = inside.isNegative()
    ? "BREACHED"
    : headroom !== null && headroom.lessThan(warn)
      ? "AT_RISK"
      : "MET";
  const word = def.comparator === "AT_LEAST" ? "at least" : "at most";
  return {
    ...base,
    value: shown(value),
    status,
    headroom:
      headroom === null
        ? null
        : headroom.toDecimalPlaces(1, D.ROUND_HALF_UP).toFixed(1),
    reason:
      status === "BREACHED"
        ? `${def.label} is ${shown(value)}; the covenant requires ${word} ${shown(threshold)}.`
        : status === "AT_RISK"
          ? `${def.label} is within ${warn.toFixed(0)}% of the limit.`
          : `${def.label} is ${shown(value)} against ${word} ${shown(threshold)}.`,
  };
}

export type CovenantFrequency = "QUARTERLY" | "HALF_YEARLY" | "ANNUAL";

export function covenantIssues(c: {
  kind: string;
  threshold: string;
  warnPercent: number;
  frequency: string;
}): string[] {
  const out: string[] = [];
  if (!(COVENANT_KIND_KEYS as string[]).includes(c.kind))
    out.push("Choose a covenant.");
  if (!/^\d{1,15}(\.\d{1,4})?$/.test(c.threshold))
    out.push("The limit must be a number with at most 4 decimals.");
  else if (
    COVENANT_KINDS[c.kind as CovenantKind]?.unit === "RATIO" &&
    new D(c.threshold).isZero()
  )
    out.push("A ratio limit must be more than zero.");
  if (
    !Number.isInteger(c.warnPercent) ||
    c.warnPercent < 0 ||
    c.warnPercent > 50
  )
    out.push("Warn within 0 to 50% of the limit."); // not money
  if (!["QUARTERLY", "HALF_YEARLY", "ANNUAL"].includes(c.frequency))
    out.push("Choose how often the lender tests it.");
  return out;
}

const monthEnd = (month: string) =>
  new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0))
    .toISOString()
    .slice(0, 10); // not money

/** The next test date: the first period end after `after`, periods counted from the fiscal year start. */
export function nextCovenantTest(
  frequency: CovenantFrequency,
  after: string,
  fiscalYearStartMonth: number,
): string {
  const step =
    frequency === "QUARTERLY" ? 3 : frequency === "HALF_YEARLY" ? 6 : 12;
  const y = Number(after.slice(0, 4));
  const startYear =
    Number(after.slice(5, 7)) >= fiscalYearStartMonth ? y : y - 1;
  let month = `${startYear}-${String(fiscalYearStartMonth).padStart(2, "0")}`;
  for (;;) {
    month = addMonth(month, step);
    const end = monthEnd(addMonth(month, -1));
    if (end > after) return end;
  }
}

// ------------------------------------------------------------------ financing options

export interface FinancingOptionInput {
  name: string;
  principal: string;
  annualRate: string;
  months: number;
  method: LoanMethod;
  /** Processing fee as a percentage of the principal, and fixed charges, both paid up front. */
  feePercent: string;
  fixedFees: string;
}

export interface FinancingOptionResult {
  name: string;
  principal: string;
  installment: string;
  maxInstallment: string;
  totalInterest: string;
  fees: string;
  totalCost: string;
  /** Annual cost including fees: the rate at which the payments repay the money actually received. */
  effectiveRate: string;
  /** Principal and interest due in the first 12 months. */
  firstYearService: string;
  dscrAfter: string | null;
  leverageAfter: string | null;
  issues: string[];
}

/** Monthly internal rate of return of `received` repaid by `payments`, by bisection. */
function monthlyIrr(received: Dec, payments: readonly Dec[]): Dec | null {
  if (received.lessThanOrEqualTo(0)) return null;
  const npv = (r: Dec) => {
    let t = received.negated();
    let f = new D(1);
    for (const p of payments) {
      f = f.times(r.plus(1));
      t = t.plus(p.dividedBy(f));
    }
    return t;
  };
  let lo = new D(0);
  let hi = new D(1);
  if (npv(lo).lessThan(0)) return new D(0);
  for (let i = 0; i < 80; i++) {
    // not money
    const mid = lo.plus(hi).dividedBy(2);
    if (npv(mid).greaterThan(0)) lo = mid;
    else hi = mid;
  }
  return lo.plus(hi).dividedBy(2);
}

/** Compares financing options (TRS-018) on cost and on debt service coverage and leverage once taken. */
export function compareFinancing(input: {
  options: readonly FinancingOptionInput[];
  start: string;
  facts: CovenantFacts | null;
  scale?: number;
}): {
  options: FinancingOptionResult[];
  cheapest: string | null;
  lowestRate: string | null;
} {
  const scale = input.scale ?? 2;
  const disbursement = input.start;
  const firstDue = `${addMonth(input.start.slice(0, 7), 1)}-01`;
  const results: FinancingOptionResult[] = input.options.map((o) => {
    const issues: string[] = [];
    if (!o.name.trim()) issues.push("Name the option.");
    if (
      !/^\d{1,15}(\.\d{1,2})?$/.test(o.feePercent) ||
      new D(o.feePercent).greaterThan(20)
    )
      issues.push("The fee is 0 to 20% of the principal.");
    if (!/^\d{1,15}(\.\d{1,2})?$/.test(o.fixedFees))
      issues.push("Fixed charges must be an amount.");
    let rows: LoanRow[] = [];
    try {
      rows = loanSchedule(
        {
          principal: o.principal,
          annualRate: o.annualRate,
          months: o.months,
          method: o.method,
          disbursementDate: disbursement,
          firstDueDate: firstDue,
        },
        scale,
      );
    } catch (e) {
      issues.push((e as Error).message);
    }
    const zero = (0).toFixed(scale);
    if (issues.length || !rows.length)
      return {
        name: o.name,
        principal: o.principal,
        installment: zero,
        maxInstallment: zero,
        totalInterest: zero,
        fees: zero,
        totalCost: zero,
        effectiveRate: "0.00",
        firstYearService: zero,
        dscrAfter: null,
        leverageAfter: null,
        issues,
      };
    const principal = new D(o.principal);
    const fees = principal
      .times(o.feePercent)
      .dividedBy(100)
      .plus(o.fixedFees)
      .toDecimalPlaces(scale, D.ROUND_HALF_UP);
    const interest = sum(rows.map((r) => new D(r.interest)));
    const payments = rows.map((r) => new D(r.payment));
    const r = monthlyIrr(principal.minus(fees), payments);
    const effective = r === null ? null : r.plus(1).pow(12).minus(1).times(100);
    const firstYear = sum(payments.slice(0, 12));
    const f = input.facts;
    const ebitda = f ? dec(f.ebitda) : null;
    return {
      name: o.name,
      principal: principal.toFixed(scale),
      installment: payments[0].toFixed(scale),
      maxInstallment: payments
        .reduce((m, p) => D.max(m, p), new D(0))
        .toFixed(scale),
      totalInterest: interest.toFixed(scale),
      fees: fees.toFixed(scale),
      totalCost: interest.plus(fees).toFixed(scale),
      effectiveRate: effective
        ? effective.toDecimalPlaces(2, D.ROUND_HALF_UP).toFixed(2)
        : "0.00",
      firstYearService: firstYear.toFixed(scale),
      dscrAfter:
        f && ebitda && ebitda.greaterThan(0)
          ? ebitda
              .dividedBy(dec(f.debtService).plus(firstYear))
              .toDecimalPlaces(2, D.ROUND_HALF_UP)
              .toFixed(2)
          : null,
      leverageAfter:
        f && ebitda && ebitda.greaterThan(0)
          ? dec(f.totalDebt)
              .plus(principal)
              .dividedBy(ebitda)
              .toDecimalPlaces(2, D.ROUND_HALF_UP)
              .toFixed(2)
          : null,
      issues,
    };
  });
  const ok = results.filter((x) => !x.issues.length);
  const best = (k: "totalCost" | "effectiveRate") =>
    ok.length
      ? ok.reduce((w, x) => (new D(x[k]).lessThan(w[k]) ? x : w)).name
      : null;
  return {
    options: results,
    cheapest: best("totalCost"),
    lowestRate: best("effectiveRate"),
  };
}

// ------------------------------------------------------------------ refinancing

export interface RefinanceInput {
  /** The existing loan's unpaid schedule. */
  remaining: readonly LoanRow[];
  balance: string;
  newRate: string;
  newMonths: number;
  method: LoanMethod;
  /** Prepayment charge on the old loan, as a percentage of the balance. */
  prepaymentPercent: string;
  /** Fees on the new loan. */
  fees: string;
  start: string;
}

/**
 * Refinancing analysis (TRS-024): the old loan's remaining interest against the new loan's, less
 * the prepayment charge and fees, and the month cumulative savings first cover those costs.
 */
export function refinanceAnalysis(input: RefinanceInput, scale = 2) {
  const issues: string[] = [];
  if (
    !/^\d{1,3}(\.\d{1,2})?$/.test(input.prepaymentPercent) ||
    new D(input.prepaymentPercent).greaterThan(10)
  )
    issues.push("The prepayment charge is 0 to 10% of the balance.");
  if (!/^\d{1,15}(\.\d{1,2})?$/.test(input.fees))
    issues.push("Fees must be an amount.");
  const balance = new D(input.balance);
  if (balance.lessThanOrEqualTo(0) || !input.remaining.length)
    issues.push("The loan has nothing left to refinance.");
  let rows: LoanRow[] = [];
  if (!issues.length) {
    try {
      rows = loanSchedule(
        {
          principal: balance.toFixed(scale),
          annualRate: input.newRate,
          months: input.newMonths,
          method: input.method,
          disbursementDate: input.start,
          firstDueDate: `${addMonth(input.start.slice(0, 7), 1)}-01`,
        },
        scale,
      );
    } catch (e) {
      issues.push((e as Error).message);
    }
  }
  if (issues.length) return { issues, recommendation: null };
  const oldInterest = sum(input.remaining.map((r) => new D(r.interest)));
  const newInterest = sum(rows.map((r) => new D(r.interest)));
  const costs = balance
    .times(input.prepaymentPercent)
    .dividedBy(100)
    .toDecimalPlaces(scale, D.ROUND_HALF_UP)
    .plus(input.fees);
  const saving = oldInterest.minus(newInterest);
  const net = saving.minus(costs);
  let cumulative = new D(0);
  let breakEven: number | null = null;
  const n = Math.max(input.remaining.length, rows.length); // not money
  for (let i = 0; i < n; i++) {
    // not money
    cumulative = cumulative
      .plus(input.remaining[i]?.interest ?? 0)
      .minus(rows[i]?.interest ?? 0);
    if (breakEven === null && cumulative.greaterThanOrEqualTo(costs))
      breakEven = i + 1; // not money
  }
  const f = (x: Dec) => x.toFixed(scale);
  const recommendation: "REFINANCE" | "KEEP" = net.greaterThan(0)
    ? "REFINANCE"
    : "KEEP";
  return {
    issues,
    current: {
      installment: input.remaining[0].payment,
      months: input.remaining.length,
      interest: f(oldInterest),
      endsOn: input.remaining[input.remaining.length - 1].dueDate,
    },
    proposed: {
      installment: rows[0].payment,
      months: rows.length,
      interest: f(newInterest),
      endsOn: rows[rows.length - 1].dueDate,
    },
    costs: f(costs),
    interestSaved: f(saving),
    netSaving: f(net),
    monthlyChange: f(new D(rows[0].payment).minus(input.remaining[0].payment)),
    breakEvenMonth: breakEven,
    recommendation,
    reason:
      recommendation === "REFINANCE"
        ? `Interest saved covers the charges by month ${breakEven}, and keeps saving after.`
        : net.isZero()
          ? "The interest saved only covers the charges."
          : `Costs more than keeping the loan${input.newMonths > input.remaining.length ? ": the longer term adds interest" : ""}.`,
  };
}
