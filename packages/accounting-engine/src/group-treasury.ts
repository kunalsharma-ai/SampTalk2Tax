import type { IntercompanyTransaction } from "./consolidation";
import { addDays, daysBetween } from "./documents";
import { D, dec, sum, type Dec } from "./money";

/**
 * Group treasury for a consolidation group: intercompany funding (TRS-008), loans from one group
 * company to another posted in both companies' books, and cash pooling analysis (TRS-007), how
 * the group's cash would net and where surplus could cover another company's shortfall.
 * Talk2Tax records and analyses; it never moves money between bank accounts (TRS-028).
 */

export type IcLoanEventKind = "ADVANCE" | "INTEREST" | "REPAYMENT";

export interface IcLoanTerms {
  lenderOrgId: string;
  borrowerOrgId: string;
  principal: string;
  /** Simple annual interest, actual/365. */
  ratePercent: string;
  startDate: string;
  maturityDate: string;
}

export interface IcLoanEvent {
  id: string;
  kind: IcLoanEventKind;
  date: string;
  amount: string;
  reversedOn?: string | null;
}

const AMOUNT = /^\d{1,14}(\.\d{1,4})?$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Problems with a loan's terms before it is recorded. */
export function icLoanIssues(t: IcLoanTerms, scale = 2): string[] {
  const issues: string[] = [];
  if (t.lenderOrgId === t.borrowerOrgId)
    issues.push("The lender and the borrower must be different companies");
  if (!AMOUNT.test(t.principal) || new D(t.principal).lte(0))
    issues.push("Enter the loan amount as an amount above zero");
  else if (new D(t.principal).decimalPlaces() > scale)
    issues.push("The loan amount has more decimals than the currency allows");
  if (
    !/^\d{1,2}(\.\d{1,4})?$/.test(t.ratePercent) ||
    new D(t.ratePercent).gt(50)
  )
    issues.push("Enter an interest rate from 0 to 50%");
  if (!DATE.test(t.startDate)) issues.push("Enter the start date");
  if (!DATE.test(t.maturityDate))
    issues.push("Enter the date the loan is due back");
  else if (DATE.test(t.startDate) && t.maturityDate <= t.startDate)
    issues.push("The loan must be due back after it starts");
  return issues;
}

/** Events in force on a date: reversed events drop out from their reversal date. */
function live(events: readonly IcLoanEvent[], asOf: string) {
  return events.filter(
    (e) => e.date <= asOf && !(e.reversedOn && e.reversedOn <= asOf),
  );
}

export interface IcLoanBalance {
  advanced: string;
  interest: string;
  repaid: string;
  /** What the borrower owes: advanced plus interest charged less repaid. */
  outstanding: string;
}

export function icLoanBalance(
  events: readonly IcLoanEvent[],
  asOf: string,
  scale = 2,
): IcLoanBalance {
  const ev = live(events, asOf);
  const of = (k: IcLoanEventKind) =>
    sum(ev.filter((e) => e.kind === k).map((e) => dec(e.amount)));
  const advanced = of("ADVANCE");
  const interest = of("INTEREST");
  const repaid = of("REPAYMENT");
  return {
    advanced: advanced.toFixed(scale),
    interest: interest.toFixed(scale),
    repaid: repaid.toFixed(scale),
    outstanding: advanced.plus(interest).minus(repaid).toFixed(scale),
  };
}

/**
 * Interest to charge from the day after the last interest charge (or the first advance) up to and
 * including `upTo`, on the balance outstanding each day (advances and repayments change it; interest
 * already charged is part of the balance, so it compounds only when it is charged). Simple interest,
 * actual/365. Returns the period and the amount, rounded to the currency.
 */
export function icInterestDue(
  terms: Pick<IcLoanTerms, "ratePercent">,
  events: readonly IcLoanEvent[],
  upTo: string,
  scale = 2,
): { from: string | null; to: string; days: number; amount: string } {
  const ev = live(events, upTo).sort((a, b) => a.date.localeCompare(b.date));
  const firstAdvance = ev.find((e) => e.kind === "ADVANCE");
  if (!firstAdvance)
    return { from: null, to: upTo, days: 0, amount: new D(0).toFixed(scale) };
  const lastInterest = [...ev].reverse().find((e) => e.kind === "INTEREST");
  // Interest for a day accrues on the balance at the end of the day before.
  const start = lastInterest ? lastInterest.date : firstAdvance.date;
  if (upTo <= start)
    return { from: null, to: upTo, days: 0, amount: new D(0).toFixed(scale) };
  const changes = ev.filter((e) => e.kind !== "INTEREST" || e.date <= start);
  const balanceAfter = (date: string) =>
    sum(
      changes
        .filter((e) => e.date <= date)
        .map((e) =>
          e.kind === "REPAYMENT" ? dec(e.amount).negated() : dec(e.amount),
        ),
    );
  const points = [
    start,
    ...new Set(
      changes.filter((e) => e.date > start && e.date < upTo).map((e) => e.date),
    ),
  ].sort();
  let total = new D(0);
  for (let i = 0; i < points.length; i++) {
    const from = points[i]!;
    const to = points[i + 1] ?? upTo;
    const days = daysBetween(from, to);
    const bal = D.max(balanceAfter(from), 0);
    total = total.plus(
      bal.times(terms.ratePercent).dividedBy(100).times(days).dividedBy(365),
    );
  }
  return {
    from: addDays(start, 1),
    to: upTo,
    days: daysBetween(start, upTo),
    amount: total.toDecimalPlaces(scale, D.ROUND_HALF_UP).toFixed(scale),
  };
}

/** Problems with a new event on a loan. */
export function icLoanEventIssues(
  terms: IcLoanTerms,
  events: readonly IcLoanEvent[],
  next: { kind: IcLoanEventKind; date: string; amount: string },
  scale = 2,
): string[] {
  const issues: string[] = [];
  if (!DATE.test(next.date)) issues.push("Enter the date");
  else if (next.date < terms.startDate)
    issues.push("The date is before the loan starts");
  if (!AMOUNT.test(next.amount) || new D(next.amount).lte(0))
    issues.push("Enter an amount above zero");
  else if (new D(next.amount).decimalPlaces() > scale)
    issues.push("The amount has more decimals than the currency allows");
  if (issues.length) return issues;
  const later = live(events, "9999-12-31").some((e) => e.date > next.date);
  if (later)
    issues.push(
      "Record events in date order: a later event is already recorded",
    );
  const bal = icLoanBalance(events, next.date, scale);
  if (
    next.kind === "ADVANCE" &&
    new D(bal.advanced).plus(next.amount).gt(terms.principal)
  )
    issues.push("Advances would be more than the loan amount");
  if (next.kind !== "ADVANCE" && new D(bal.advanced).isZero())
    return [...issues, "Nothing has been advanced on this loan yet"];
  if (next.kind === "REPAYMENT" && new D(next.amount).gt(bal.outstanding))
    issues.push("The repayment is more than the borrower owes");
  return issues;
}

export type IcLoanFlagKind =
  | "OVERDUE"
  | "INTEREST_NOT_CHARGED"
  | "INTEREST_FREE"
  | "NOT_DRAWN";

export interface IcLoanFlag {
  kind: IcLoanFlagKind;
  severity: "INFO" | "WARNING" | "CRITICAL";
  detail: string;
}

/**
 * What needs attention on a loan today: past its due date and still owed, interest not charged
 * for more than `interestGapDays`, an interest-free loan (a transfer pricing and company-law
 * question for an adviser), or nothing drawn yet.
 */
export function icLoanFlags(
  terms: IcLoanTerms,
  events: readonly IcLoanEvent[],
  today: string,
  interestGapDays = 95,
  scale = 2,
): IcLoanFlag[] {
  const out: IcLoanFlag[] = [];
  const bal = icLoanBalance(events, today, scale);
  const owed = new D(bal.outstanding).gt(0);
  if (new D(bal.advanced).isZero())
    out.push({
      kind: "NOT_DRAWN",
      severity: "INFO",
      detail: "Nothing has been advanced yet.",
    });
  if (owed && today > terms.maturityDate)
    out.push({
      kind: "OVERDUE",
      severity: "CRITICAL",
      detail: `Due back ${daysBetween(terms.maturityDate, today)} days ago and still owed.`,
    });
  if (new D(terms.ratePercent).isZero())
    out.push({
      kind: "INTEREST_FREE",
      severity: "WARNING",
      detail:
        "Interest-free: check transfer pricing and company-law rules on loans to group companies with an adviser.",
    });
  else if (owed) {
    const due = icInterestDue(terms, events, today, scale);
    if (due.days > interestGapDays)
      out.push({
        kind: "INTEREST_NOT_CHARGED",
        severity: "WARNING",
        detail: `No interest charged for ${due.days} days.`,
      });
  }
  return out;
}

/**
 * The loan's events as intercompany ledger transactions, so the consolidation eliminates the loan
 * balances and the interest exactly (an advance or interest charge raises what the borrower owes,
 * interest is also income and expense; a repayment settles).
 */
export function icLoanLedger(
  loan: {
    id: string;
    lenderOrgId: string;
    borrowerOrgId: string;
    accounts: {
      lenderLoan: string;
      borrowerLoan: string;
      lenderIncome: string;
      borrowerExpense: string;
    };
  },
  events: readonly IcLoanEvent[],
): IntercompanyTransaction[] {
  return events.map((e) => ({
    id: `${loan.id}:${e.id}`,
    kind: e.kind === "REPAYMENT" ? "SETTLEMENT" : "CHARGE",
    fromEntityId: loan.lenderOrgId,
    toEntityId: loan.borrowerOrgId,
    date: e.date,
    reversedOn: e.reversedOn ?? null,
    amount: e.amount,
    toAmount: e.amount,
    fromReceivableCode: loan.accounts.lenderLoan,
    toPayableCode: loan.accounts.borrowerLoan,
    fromRevenueCode: e.kind === "INTEREST" ? loan.accounts.lenderIncome : null,
    toExpenseCode: e.kind === "INTEREST" ? loan.accounts.borrowerExpense : null,
  }));
}

/* ------------------------------------------------------------------ cash pooling (TRS-007) */

export interface PoolMember {
  entityId: string;
  name: string;
  currency: string;
  /** Bank and cash accounts with their balance in the company's currency (negative = overdrawn). */
  accounts: { code: string; name: string; balance: string }[];
  /** The balance the company wants to keep; surplus is cash above it. */
  target: string;
  /** Group currency per one unit of the company's currency; null when no rate is set (and not needed when the currencies are the same). */
  rate: string | null;
}

export interface PoolPolicy {
  /** Interest earned on surplus left in the bank, % a year. */
  creditRate: string;
  /** Interest paid on overdrafts and shortfalls, % a year. */
  debitRate: string;
}

export interface PoolSweep {
  fromEntityId: string;
  toEntityId: string;
  currency: string;
  amount: string;
}

export interface PoolResult {
  currency: string;
  members: {
    entityId: string;
    name: string;
    currency: string;
    cash: string;
    overdrawn: string;
    target: string;
    surplus: string;
    shortfall: string;
    inGroupCurrency: string | null;
  }[];
  /** All cash netted in the group currency (members without a rate left out). */
  net: string;
  surplus: string;
  shortfall: string;
  /** Members left out of the group totals because no rate is set. */
  unconverted: string[];
  sweeps: PoolSweep[];
  /** Shortfall that no surplus in the same currency can cover. */
  uncovered: { entityId: string; currency: string; amount: string }[];
  /** Overdrawn accounts that are offset by credit balances in the same company. */
  offsetInCompany: string;
  /** Interest a year if the sweeps were made: the borrowing avoided costs debitRate, the surplus used stops earning creditRate. */
  interestSaving: string;
}

/**
 * Cash pooling analysis: each company's bank and cash against the balance it wants to keep, the
 * group's net cash, and the transfers (same currency only, largest surplus first) that would cover
 * shortfalls from surplus, with the interest that would save. A notional view only.
 */
export function cashPool(
  groupCurrency: string,
  members: readonly PoolMember[],
  policy: PoolPolicy,
  scale = 2,
): PoolResult {
  const rows = members.map((m) => {
    const bals = m.accounts.map((a) => dec(a.balance));
    const cash = sum(bals);
    const overdrawn = sum(bals.filter((b) => b.isNegative())).negated();
    const target = dec(m.target);
    const surplus = D.max(cash.minus(target), 0);
    const shortfall = D.max(target.minus(cash), 0);
    const rate =
      m.currency === groupCurrency ? new D(1) : m.rate ? dec(m.rate) : null;
    return { m, cash, overdrawn, target, surplus, shortfall, rate };
  });
  const conv = rows.filter((r) => r.rate);
  const g = (v: Dec, r: Dec) => v.times(r);
  const sweeps: PoolSweep[] = [];
  const uncovered: PoolResult["uncovered"] = [];
  let covered = new D(0);
  for (const cur of [...new Set(rows.map((r) => r.m.currency))].sort()) {
    const givers = rows
      .filter((r) => r.m.currency === cur && r.surplus.gt(0))
      .map((r) => ({ r, left: r.surplus }))
      .sort((a, b) => b.left.comparedTo(a.left));
    const takers = rows
      .filter((r) => r.m.currency === cur && r.shortfall.gt(0))
      .sort((a, b) => b.shortfall.comparedTo(a.shortfall));
    for (const t of takers) {
      let need = t.shortfall;
      for (const gv of givers) {
        if (need.isZero()) break;
        if (gv.left.isZero()) continue;
        const amt = D.min(need, gv.left);
        sweeps.push({
          fromEntityId: gv.r.m.entityId,
          toEntityId: t.m.entityId,
          currency: cur,
          amount: amt.toFixed(scale),
        });
        gv.left = gv.left.minus(amt);
        need = need.minus(amt);
        covered = covered.plus(t.rate ? g(amt, t.rate) : new D(0));
      }
      if (need.gt(0))
        uncovered.push({
          entityId: t.m.entityId,
          currency: cur,
          amount: need.toFixed(scale),
        });
    }
  }
  // An overdrawn account next to a credit balance in the same company is a pool inside the company.
  const offset = sum(
    conv.map((r) =>
      g(
        D.min(
          r.overdrawn,
          sum(r.m.accounts.map((a) => dec(a.balance)).filter((b) => b.gt(0))),
        ),
        r.rate!,
      ),
    ),
  );
  const saving = covered
    .plus(offset)
    .times(dec(policy.debitRate).minus(policy.creditRate))
    .dividedBy(100);
  return {
    currency: groupCurrency,
    members: rows.map((r) => ({
      entityId: r.m.entityId,
      name: r.m.name,
      currency: r.m.currency,
      cash: r.cash.toFixed(scale),
      overdrawn: r.overdrawn.toFixed(scale),
      target: r.target.toFixed(scale),
      surplus: r.surplus.toFixed(scale),
      shortfall: r.shortfall.toFixed(scale),
      inGroupCurrency: r.rate ? g(r.cash, r.rate).toFixed(scale) : null,
    })),
    net: sum(conv.map((r) => g(r.cash, r.rate!))).toFixed(scale),
    surplus: sum(conv.map((r) => g(r.surplus, r.rate!))).toFixed(scale),
    shortfall: sum(conv.map((r) => g(r.shortfall, r.rate!))).toFixed(scale),
    unconverted: rows.filter((r) => !r.rate).map((r) => r.m.entityId),
    sweeps,
    uncovered,
    offsetInCompany: offset.toFixed(scale),
    interestSaving: D.max(saving, 0)
      .toDecimalPlaces(scale, D.ROUND_HALF_UP)
      .toFixed(scale),
  };
}

/** Problems with the pool settings. */
export function poolPolicyIssues(p: {
  creditRate: string;
  debitRate: string;
  targets: Record<string, string>;
}): string[] {
  const issues: string[] = [];
  const rate = /^\d{1,2}(\.\d{1,4})?$/;
  if (!rate.test(p.creditRate))
    issues.push("Enter the interest earned on surplus as a rate from 0 to 99%");
  if (!rate.test(p.debitRate))
    issues.push(
      "Enter the interest paid on overdrafts as a rate from 0 to 99%",
    );
  if (Object.values(p.targets).some((v) => !AMOUNT.test(v)))
    issues.push("Enter each balance to keep as an amount of zero or more");
  return issues;
}
