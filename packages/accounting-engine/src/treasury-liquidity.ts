/**
 * Treasury liquidity (TRS-003, TRS-005, TRS-006, TRS-020, TRS-021, TRS-025, TRS-026): how much cash
 * the business holds and where, how many months of costs it covers, the reserve it should keep,
 * when the forecast says cash runs short and what could close the gap, where idle or misplaced
 * cash could go, and how much cash faster collections, longer supplier terms and less stock would
 * release.
 *
 * Everything here is advice. Nothing moves money: a suggestion names the accounts and the amount,
 * and a person makes the transfer, the deposit or the call (TRS-028). No floating point.
 */
import type { MonthFigures } from "./kpis";
import { D, Dec, dec, sum } from "./money";

export interface TreasuryPolicy {
  /** Months of cash costs the reserve should cover. */
  reserveMonths: number;
  /** Target days sales outstanding, payables outstanding and inventory on hand. */
  targetDso: number;
  targetDpo: number;
  targetDio: number;
  /** A bank statement older than this many days makes the balance stale. */
  staleStatementDays: number;
  /** Surplus cash is suggested for deposit in whole multiples of this amount. */
  depositStep: string;
}

export const DEFAULT_TREASURY_POLICY: TreasuryPolicy = {
  reserveMonths: 3,
  targetDso: 45,
  targetDpo: 30,
  targetDio: 60,
  staleStatementDays: 7,
  depositStep: "100000",
};

export function treasuryPolicyIssues(p: TreasuryPolicy): string[] {
  const out: string[] = [];
  const whole = (n: number, lo: number, hi: number) =>
    Number.isInteger(n) && n >= lo && n <= hi; // not money
  if (!whole(p.reserveMonths, 1, 24))
    out.push("The reserve covers 1 to 24 months of costs.");
  if (!whole(p.targetDso, 0, 365))
    out.push("Target days sales outstanding is 0 to 365.");
  if (!whole(p.targetDpo, 0, 365))
    out.push("Target days payables outstanding is 0 to 365.");
  if (!whole(p.targetDio, 0, 365))
    out.push("Target days of stock is 0 to 365.");
  if (!whole(p.staleStatementDays, 1, 90))
    out.push("A statement goes stale after 1 to 90 days.");
  let step: Dec | null = null;
  try {
    step = dec(p.depositStep);
  } catch {
    step = null;
  }
  if (!step || !step.isFinite() || step.lessThanOrEqualTo(0))
    out.push("The deposit step must be more than zero.");
  return out;
}

const daysBetween = (from: string, to: string) =>
  Math.round(
    (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) /
      86_400_000,
  ); // not money
const money = (x: Dec, scale: number) => x.toFixed(scale);
const days1 = (x: Dec) => x.toDecimalPlaces(1, D.ROUND_HALF_UP).toFixed(1);

// ------------------------------------------------------------------ working capital

export interface WorkingCapital {
  /** Balances today. */
  cash: string;
  receivables: string;
  inventory: string;
  otherCurrentAssets: string;
  payables: string;
  otherCurrentLiabilities: string;
  workingCapital: string;
  currentRatio: string | null;
  quickRatio: string | null;
  cashRatio: string | null;
  /** Per day over the complete months used. */
  dailyRevenue: string;
  dailyCostOfSales: string;
  /** Cost of sales and operating expenses, without payroll and depreciation: what suppliers are paid for. */
  dailySupplierSpend: string;
  /** Cash costs: everything in the profit and loss but depreciation. */
  monthlyCashCosts: string;
  /** Average monthly change in cash and bank. */
  monthlyCashChange: string;
  dso: string | null;
  dpo: string | null;
  dio: string | null;
  cashConversionCycle: string | null;
  months: string[];
}

/**
 * Working capital from today's balances and the flows of the complete months before. Receivables
 * and payables include GST; revenue and spend do not, so the days read a little high.
 */
export function workingCapital(
  today: MonthFigures,
  months: readonly MonthFigures[],
  scale = 2,
): WorkingCapital {
  const flows = months.length ? months : [today];
  const days = new D(flows.reduce((a, m) => a + m.days, 0)); // not money
  const revenue = sum(flows.map((m) => m.operatingRevenue));
  const cos = sum(flows.map((m) => m.costOfSales));
  const supplier = sum(
    flows.map((m) =>
      m.costOfSales
        .plus(m.operatingExpenses)
        .minus(m.payroll)
        .minus(m.depreciation),
    ),
  );
  const cashCosts = sum(
    flows.map((m) =>
      m.costOfSales
        .plus(m.operatingExpenses)
        .minus(m.depreciation)
        .plus(m.interest)
        .plus(m.incomeTax)
        .plus(m.otherExpenses),
    ),
  );
  const n = new D(flows.length);
  const t = today;
  const ca = t.cash
    .plus(t.receivables)
    .plus(t.inventory)
    .plus(t.otherCurrentAssets);
  const cl = t.payables.plus(t.otherCurrentLiabilities);
  const ratio = (a: Dec) =>
    cl.greaterThan(0)
      ? a.dividedBy(cl).toDecimalPlaces(2, D.ROUND_HALF_UP).toFixed(2)
      : null;
  const dso = revenue.greaterThan(0)
    ? t.receivables.dividedBy(revenue).times(days)
    : null;
  const dpo = supplier.greaterThan(0)
    ? t.payables.dividedBy(supplier).times(days)
    : null;
  const dio = cos.greaterThan(0)
    ? t.inventory.dividedBy(cos).times(days)
    : t.inventory.isZero()
      ? new D(0)
      : null;
  const cycle = dso && dpo && dio ? dso.plus(dio).minus(dpo) : null;
  return {
    cash: money(t.cash, scale),
    receivables: money(t.receivables, scale),
    inventory: money(t.inventory, scale),
    otherCurrentAssets: money(t.otherCurrentAssets, scale),
    payables: money(t.payables, scale),
    otherCurrentLiabilities: money(t.otherCurrentLiabilities, scale),
    workingCapital: money(ca.minus(cl), scale),
    currentRatio: ratio(ca),
    quickRatio: ratio(t.cash.plus(t.receivables)),
    cashRatio: ratio(t.cash),
    dailyRevenue: money(revenue.dividedBy(days), scale),
    dailyCostOfSales: money(cos.dividedBy(days), scale),
    dailySupplierSpend: money(supplier.dividedBy(days), scale),
    monthlyCashCosts: money(cashCosts.dividedBy(n), scale),
    monthlyCashChange: money(
      sum(flows.map((m) => m.cashChange)).dividedBy(n),
      scale,
    ),
    dso: dso ? days1(dso) : null,
    dpo: dpo ? days1(dpo) : null,
    dio: dio ? days1(dio) : null,
    cashConversionCycle: cycle ? days1(cycle) : null,
    months: flows.map((m) => m.month),
  };
}

// ------------------------------------------------------------------ reserve and position

export interface ReserveComponent {
  label: string;
  amount: string;
}

/** The cash to keep (TRS-025): months of cash costs, plus loan installments due in the next 90 days. */
export function cashReserve(input: {
  monthlyCashCosts: string | Dec;
  reserveMonths: number;
  debtDue90: string | Dec;
  scale?: number;
}): { recommended: string; components: ReserveComponent[] } {
  const scale = input.scale ?? 2;
  const costs = D.max(dec(input.monthlyCashCosts), 0).times(
    input.reserveMonths,
  );
  const debt = D.max(dec(input.debtDue90), 0);
  return {
    recommended: money(costs.plus(debt), scale),
    components: [
      {
        label: `${input.reserveMonths} month${input.reserveMonths === 1 ? "" : "s"} of cash costs`,
        amount: money(costs, scale),
      },
      {
        label: "Loan installments due in the next 90 days",
        amount: money(debt, scale),
      },
    ],
  };
}

export type LiquidityStatus = "HEALTHY" | "WATCH" | "SHORTAGE";

export interface LiquidityPosition {
  status: LiquidityStatus;
  cash: string;
  reserve: string;
  /** Cash above (positive) or below the reserve. */
  headroom: string;
  /** Months of cash costs today's cash covers. */
  coverMonths: string | null;
  /** Months until cash runs out at the average change, when cash is falling. */
  runwayMonths: string | null;
  reasons: string[];
}

/** Liquidity monitoring (TRS-005): today's cash against the reserve and the forecast. */
export function liquidityPosition(input: {
  cash: string | Dec;
  reserve: string | Dec;
  monthlyCashCosts: string | Dec;
  monthlyCashChange: string | Dec;
  belowZero: string | null;
  belowReserve: string | null;
  scale?: number;
}): LiquidityPosition {
  const scale = input.scale ?? 2;
  const cash = dec(input.cash);
  const reserve = dec(input.reserve);
  const costs = dec(input.monthlyCashCosts);
  const change = dec(input.monthlyCashChange);
  const reasons: string[] = [];
  let status: LiquidityStatus = "HEALTHY";
  if (cash.lessThan(0)) {
    status = "SHORTAGE";
    reasons.push("Cash and bank are overdrawn today.");
  }
  if (input.belowZero) {
    status = "SHORTAGE";
    reasons.push(`The forecast runs out of cash on ${input.belowZero}.`);
  }
  if (status !== "SHORTAGE" && cash.lessThan(reserve)) {
    status = "WATCH";
    reasons.push("Cash is below the reserve.");
  }
  if (status === "HEALTHY" && input.belowReserve) {
    status = "WATCH";
    reasons.push(
      `The forecast falls below the reserve on ${input.belowReserve}.`,
    );
  }
  if (!reasons.length)
    reasons.push("Cash covers the reserve today and through the forecast.");
  return {
    status,
    cash: money(cash, scale),
    reserve: money(reserve, scale),
    headroom: money(cash.minus(reserve), scale),
    coverMonths: costs.greaterThan(0) ? days1(cash.dividedBy(costs)) : null,
    runwayMonths:
      change.lessThan(0) && cash.greaterThan(0)
        ? days1(cash.dividedBy(change.negated()))
        : null,
    reasons,
  };
}

// ------------------------------------------------------------------ shortage prediction

export interface ForecastPoint {
  date: string;
  base: string;
  low: string;
}

export interface ExtraOutflow {
  date: string;
  amount: string | Dec;
  label: string;
}

export interface ShortagePrediction {
  /** Daily balances with the extra outflows taken off. */
  days: ForecastPoint[];
  belowZero: { base: string | null; low: string | null };
  belowReserve: { base: string | null; low: string | null };
  lowest: { date: string; base: string; low: string } | null;
  /** How far the lowest base balance falls short of the reserve (0 when it does not). */
  shortfall: string;
  /** Days from today until the base case first falls below the reserve. */
  daysUntil: number | null;
  extraOutflows: string;
}

/**
 * Liquidity shortage prediction (TRS-020): the cash forecast, less the outflows it does not know
 * about (loan installments), against zero and the reserve, in the base and the low case.
 */
export function predictShortage(input: {
  today: string;
  days: readonly ForecastPoint[];
  reserve: string | Dec;
  extraOutflows?: readonly ExtraOutflow[];
  scale?: number;
}): ShortagePrediction {
  const scale = input.scale ?? 2;
  const reserve = dec(input.reserve);
  const extras = [...(input.extraOutflows ?? [])].sort((a, b) =>
    a.date.localeCompare(b.date),
  );
  let i = 0;
  let taken = new D(0);
  const days = input.days.map((d) => {
    while (i < extras.length && extras[i].date <= d.date)
      taken = taken.plus(dec(extras[i++].amount));
    return {
      date: d.date,
      base: money(dec(d.base).minus(taken), scale),
      low: money(dec(d.low).minus(taken), scale),
    };
  });
  const first = (k: "base" | "low", under: Dec) =>
    days.find((d) => dec(d[k]).lessThan(under))?.date ?? null;
  const lowest = days.reduce<ForecastPoint | null>(
    (w, d) => (!w || dec(d.base).lessThan(w.base) ? d : w),
    null,
  );
  const belowReserve = {
    base: first("base", reserve),
    low: first("low", reserve),
  };
  const extraTotal = sum(
    extras
      .filter((e) => days.length && e.date <= days[days.length - 1].date)
      .map((e) => dec(e.amount)),
  );
  return {
    days,
    belowZero: { base: first("base", new D(0)), low: first("low", new D(0)) },
    belowReserve,
    lowest: lowest
      ? {
          date: lowest.date,
          base: lowest.base,
          low: days.find((d) => d.date === lowest.date)!.low,
        }
      : null,
    shortfall: money(
      lowest ? D.max(reserve.minus(lowest.base), 0) : new D(0),
      scale,
    ),
    daysUntil: belowReserve.base
      ? daysBetween(input.today, belowReserve.base)
      : null,
    extraOutflows: money(extraTotal, scale),
  };
}

export interface OpenItem {
  id: string;
  number: string;
  contactName: string;
  dueDate: string;
  /** When the forecast expects the money to move. */
  expected: string;
  open: string | Dec;
}

export interface ShortageLever {
  kind: "CHASE_RECEIVABLE" | "MOVE_PAYMENT";
  id: string;
  number: string;
  contactName: string;
  dueDate: string;
  expected: string;
  amount: string;
  reason: string;
}

/**
 * What could close a shortage: invoices already due that the forecast expects only after the
 * shortage date (chase them), and bills the forecast pays before it (agree a later date).
 * Largest first; stops once the levers cover the shortfall.
 */
export function shortageLevers(input: {
  shortageDate: string | null;
  today: string;
  shortfall: string | Dec;
  receivables: readonly OpenItem[];
  payables: readonly OpenItem[];
  scale?: number;
}): { levers: ShortageLever[]; covered: string; coversShortfall: boolean } {
  const scale = input.scale ?? 2;
  if (!input.shortageDate)
    return {
      levers: [],
      covered: money(new D(0), scale),
      coversShortfall: true,
    };
  const date = input.shortageDate;
  const chase = input.receivables
    .filter(
      (r) =>
        r.dueDate < date && r.expected >= date && dec(r.open).greaterThan(0),
    )
    .map<ShortageLever>((r) => ({
      kind: "CHASE_RECEIVABLE",
      id: r.id,
      number: r.number,
      contactName: r.contactName,
      dueDate: r.dueDate,
      expected: r.expected,
      amount: money(dec(r.open), scale),
      reason:
        r.dueDate < input.today
          ? `Overdue since ${r.dueDate}; expected only on ${r.expected}.`
          : `Due ${r.dueDate}; expected only on ${r.expected}.`,
    }));
  const move = input.payables
    .filter(
      (p) =>
        p.expected < date &&
        p.expected >= input.today &&
        dec(p.open).greaterThan(0),
    )
    .map<ShortageLever>((p) => ({
      kind: "MOVE_PAYMENT",
      id: p.id,
      number: p.number,
      contactName: p.contactName,
      dueDate: p.dueDate,
      expected: p.expected,
      amount: money(dec(p.open), scale),
      reason: `Paid on ${p.expected}, before the shortage; ask ${p.contactName} for a later date.`,
    }));
  const all = [...chase, ...move].sort(
    (a, b) =>
      dec(b.amount).comparedTo(dec(a.amount)) ||
      a.number.localeCompare(b.number),
  );
  const need = dec(input.shortfall);
  const levers: ShortageLever[] = [];
  let covered = new D(0);
  for (const l of all) {
    if (need.greaterThan(0) && covered.greaterThanOrEqualTo(need)) break;
    levers.push(l);
    covered = covered.plus(l.amount);
  }
  return {
    levers,
    covered: money(covered, scale),
    coversShortfall: covered.greaterThanOrEqualTo(need),
  };
}

// ------------------------------------------------------------------ bank account visibility

export interface BankAccountFacts {
  id: string;
  code: string;
  name: string;
  kind: "BANK" | "CASH";
  currency: string;
  /** In the account's own currency. */
  balance: string;
  /** What the books carry, in the functional currency. */
  functionalBalance: string;
  statementLines: number;
  unmatchedLines: number;
  lastStatementDate: string | null;
  lastReconciledDate: string | null;
  feed: { status: string; lastDeliveryAt: string | null } | null;
}

export type BankVisibilityFlag =
  | "NO_STATEMENT"
  | "STALE_STATEMENT"
  | "NEVER_RECONCILED"
  | "RECONCILED_LONG_AGO"
  | "UNMATCHED_LINES"
  | "OVERDRAWN"
  | "FEED_PROBLEM";

export const BANK_VISIBILITY_FLAGS: Record<BankVisibilityFlag, string> = {
  NO_STATEMENT:
    "No bank statement has been imported, so the balance is only what the books say.",
  STALE_STATEMENT:
    "The latest statement line is old: the bank balance may have moved since.",
  NEVER_RECONCILED: "The account has never been reconciled.",
  RECONCILED_LONG_AGO: "The last reconciliation is more than 45 days old.",
  UNMATCHED_LINES: "Statement lines are waiting to be matched.",
  OVERDRAWN: "The books show the account overdrawn.",
  FEED_PROBLEM: "The bank feed is not delivering.",
};

/** Bank account visibility (TRS-003): each account's balance, and how far the books can be trusted for it. */
export function bankVisibility(
  accounts: readonly BankAccountFacts[],
  today: string,
  staleDays: number,
  scale = 2,
) {
  const rows = accounts.map((a) => {
    const flags: BankVisibilityFlag[] = [];
    if (a.kind === "BANK") {
      if (!a.lastStatementDate) flags.push("NO_STATEMENT");
      else if (daysBetween(a.lastStatementDate, today) > staleDays)
        flags.push("STALE_STATEMENT");
      if (!a.lastReconciledDate) flags.push("NEVER_RECONCILED");
      else if (daysBetween(a.lastReconciledDate, today) > 45)
        flags.push("RECONCILED_LONG_AGO");
      if (a.unmatchedLines > 0) flags.push("UNMATCHED_LINES");
      if (a.feed && a.feed.status !== "ACTIVE") flags.push("FEED_PROBLEM");
    }
    if (dec(a.functionalBalance).lessThan(0)) flags.push("OVERDRAWN");
    const current =
      a.kind === "CASH" ||
      (!!a.lastStatementDate &&
        daysBetween(a.lastStatementDate, today) <= staleDays);
    return {
      ...a,
      flags,
      current,
      statementAgeDays: a.lastStatementDate
        ? daysBetween(a.lastStatementDate, today)
        : null,
    };
  });
  const total = sum(rows.map((r) => dec(r.functionalBalance)));
  const fresh = sum(
    rows.filter((r) => r.current).map((r) => dec(r.functionalBalance)),
  );
  return {
    accounts: rows,
    total: money(total, scale),
    current: money(fresh, scale),
    /** Share of cash in accounts whose statement is current, when cash is positive. */
    currentShare: total.greaterThan(0)
      ? D.min(fresh.dividedBy(total).times(100), 100)
          .toDecimalPlaces(1, D.ROUND_HALF_UP)
          .toFixed(1)
      : null,
    flagged: rows.filter((r) => r.flags.length).length,
  };
}

// ------------------------------------------------------------------ cash allocation

export type AllocationKind =
  | "COVER_OVERDRAFT"
  | "PLACE_SURPLUS"
  | "SPREAD_BANKS"
  | "IDLE_ACCOUNT"
  | "BUILD_RESERVE";

export interface AllocationSuggestion {
  kind: AllocationKind;
  from: { id: string; name: string } | null;
  to: { id: string; name: string } | null;
  amount: string;
  reason: string;
}

export interface AllocationAccount {
  id: string;
  name: string;
  kind: "BANK" | "CASH";
  /** In the functional currency; only functional-currency accounts are moved between. */
  balance: string | Dec;
  functional: boolean;
  /** Date of the latest posted movement. */
  lastActivity: string | null;
}

/**
 * Cash allocation suggestions (TRS-021). Suggestions only: no money moves until a person makes the
 * transfer or places the deposit through the usual screens and approvals (TRS-028).
 */
export function cashAllocation(input: {
  accounts: readonly AllocationAccount[];
  reserve: string | Dec;
  needs30: string | Dec;
  depositStep: string | Dec;
  today: string;
  scale?: number;
}): { suggestions: AllocationSuggestion[]; surplus: string } {
  const scale = input.scale ?? 2;
  const out: AllocationSuggestion[] = [];
  const movable = input.accounts.filter((a) => a.functional);
  const bal = (a: AllocationAccount) => dec(a.balance);
  const cash = sum(input.accounts.map(bal));
  const ref = (a: AllocationAccount) => ({ id: a.id, name: a.name });
  const richest = () =>
    [...movable]
      .filter((a) => a.kind === "BANK")
      .sort(
        (a, b) => bal(b).comparedTo(bal(a)) || a.name.localeCompare(b.name),
      )[0] ?? null;
  const top = richest();
  for (const a of movable.filter((x) => bal(x).lessThan(0))) {
    const from = top && top.id !== a.id && bal(top).greaterThan(0) ? top : null;
    out.push({
      kind: "COVER_OVERDRAFT",
      from: from ? ref(from) : null,
      to: ref(a),
      amount: money(bal(a).negated(), scale),
      reason: from
        ? `${a.name} is overdrawn; ${from.name} holds the most cash.`
        : `${a.name} is overdrawn and no other account has the cash to cover it.`,
    });
  }
  const reserve = dec(input.reserve);
  const needs = D.max(dec(input.needs30), 0);
  const surplus = cash.minus(reserve).minus(needs);
  const step = dec(input.depositStep);
  if (surplus.greaterThanOrEqualTo(step) && top && step.greaterThan(0)) {
    const amount = D.min(surplus, bal(top))
      .dividedToIntegerBy(step)
      .times(step);
    if (amount.greaterThan(0))
      out.push({
        kind: "PLACE_SURPLUS",
        from: ref(top),
        to: null,
        amount: money(amount, scale),
        reason:
          "Cash above the reserve and the next 30 days of net payments. A fixed deposit or sweep would earn on it; keep the term inside the period the forecast does not need it.",
      });
  } else if (cash.lessThan(reserve)) {
    out.push({
      kind: "BUILD_RESERVE",
      from: null,
      to: top ? ref(top) : null,
      amount: money(reserve.minus(cash), scale),
      reason:
        "Cash is below the reserve. Hold back discretionary payments and deposits until it is rebuilt.",
    });
  }
  const banks = input.accounts.filter(
    (a) => a.kind === "BANK" && bal(a).greaterThan(0),
  );
  if (banks.length > 1 && cash.greaterThan(0)) {
    const big = banks.reduce((w, a) => (bal(a).greaterThan(bal(w)) ? a : w));
    const share = bal(big).dividedBy(cash);
    if (share.greaterThan(0.8) && bal(big).greaterThan(reserve))
      out.push({
        kind: "SPREAD_BANKS",
        from: ref(big),
        to: null,
        amount: money(bal(big).minus(cash.times(0.8)), scale),
        reason: `${big.name} holds ${share.times(100).toDecimalPlaces(0, D.ROUND_HALF_UP).toFixed(0)}% of cash. Spreading it keeps payments running if one bank has a problem.`,
      });
  }
  for (const a of movable.filter(
    (x) =>
      x.kind === "BANK" &&
      bal(x).greaterThan(0) &&
      x.lastActivity &&
      daysBetween(x.lastActivity, input.today) >= 90,
  )) {
    const to = top && top.id !== a.id ? top : null;
    out.push({
      kind: "IDLE_ACCOUNT",
      from: ref(a),
      to: to ? ref(to) : null,
      amount: money(bal(a), scale),
      reason: `No movement since ${a.lastActivity}. Move the balance where it works, or close the account.`,
    });
  }
  return { suggestions: out, surplus: money(D.max(surplus, 0), scale) };
}

// ------------------------------------------------------------------ working capital plan

export type WorkingCapitalActionKind =
  | "COLLECT_FASTER"
  | "CHASE_OLD_RECEIVABLES"
  | "LENGTHEN_SUPPLIER_TERMS"
  | "REDUCE_STOCK";

export interface WorkingCapitalAction {
  kind: WorkingCapitalActionKind;
  current: string | null;
  target: string | null;
  /** One-off cash released when the target is reached. */
  cashReleased: string;
  steps: string[];
}

/**
 * Working capital improvement plan (TRS-026): the cash each lever releases once at target. Days
 * levers use today's daily revenue, supplier spend and cost of sales.
 */
export function workingCapitalPlan(input: {
  wc: WorkingCapital;
  policy: Pick<TreasuryPolicy, "targetDso" | "targetDpo" | "targetDio">;
  receivablesOver60: string | Dec;
  over60Count: number;
  scale?: number;
}): { actions: WorkingCapitalAction[]; total: string } {
  const scale = input.scale ?? 2;
  const { wc, policy } = input;
  const actions: WorkingCapitalAction[] = [];
  const gap = (
    current: string | null,
    target: number,
    higherIsBetter: boolean,
  ) => {
    if (current === null) return null;
    const g = higherIsBetter
      ? new D(target).minus(current)
      : dec(current).minus(target);
    return g.greaterThan(0) ? g : null;
  };
  const dso = gap(wc.dso, policy.targetDso, false);
  if (dso)
    actions.push({
      kind: "COLLECT_FASTER",
      current: wc.dso,
      target: String(policy.targetDso),
      cashReleased: money(dso.times(wc.dailyRevenue), scale),
      steps: [
        "Send invoices the day work is delivered.",
        "Use reminder sequences before and after the due date.",
        "Offer payment links and a small discount for early payment where margins allow.",
      ],
    });
  const old = dec(input.receivablesOver60);
  if (old.greaterThan(0))
    actions.push({
      kind: "CHASE_OLD_RECEIVABLES",
      current: null,
      target: null,
      cashReleased: money(old, scale),
      steps: [
        `Call the ${input.over60Count} customer${input.over60Count === 1 ? "" : "s"} with invoices more than 60 days overdue.`,
        "Agree a payment plan where a customer cannot pay in full.",
        "Stop new credit until old invoices are settled.",
      ],
    });
  // With nothing owed to suppliers the books show bills paid as they arrive (or none at all): no terms to lengthen.
  const dpo = dec(wc.payables).greaterThan(0)
    ? gap(wc.dpo, policy.targetDpo, true)
    : null;
  if (dpo)
    actions.push({
      kind: "LENGTHEN_SUPPLIER_TERMS",
      current: wc.dpo,
      target: String(policy.targetDpo),
      cashReleased: money(dpo.times(wc.dailySupplierSpend), scale),
      steps: [
        "Pay on the due date, not before, unless an early-payment discount beats the cost of cash.",
        "Ask the largest suppliers for longer terms at renewal.",
        "Keep small-business (MSME) suppliers within their legal payment limit.",
      ],
    });
  const dio = gap(wc.dio, policy.targetDio, false);
  if (dio)
    actions.push({
      kind: "REDUCE_STOCK",
      current: wc.dio,
      target: String(policy.targetDio),
      cashReleased: money(dio.times(wc.dailyCostOfSales), scale),
      steps: [
        "Reorder slow-moving items in smaller quantities.",
        "Clear or return stock that has not moved in a quarter.",
        "Set reorder levels from actual usage.",
      ],
    });
  // Faster collection and chasing old invoices release the same receivables: count the larger once.
  const receivable = actions
    .filter(
      (a) => a.kind === "COLLECT_FASTER" || a.kind === "CHASE_OLD_RECEIVABLES",
    )
    .map((a) => dec(a.cashReleased));
  const others = actions
    .filter(
      (a) => a.kind !== "COLLECT_FASTER" && a.kind !== "CHASE_OLD_RECEIVABLES",
    )
    .map((a) => dec(a.cashReleased));
  return {
    actions,
    total: money(
      sum(others).plus(receivable.length ? D.max(...receivable) : 0),
      scale,
    ),
  };
}
