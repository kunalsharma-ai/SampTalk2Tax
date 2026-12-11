import { D, type Dec } from "./money";

/**
 * Purchase commitments and budget availability (PROC-009, PROC-017, PROC-019, PROC-020).
 *
 * Money is committed before it is spent: an issued purchase order commits what is still to be
 * billed on it, and an approved requisition that is not yet ordered commits its estimate. For each
 * account with a budget, what is left to spend in a fiscal year is the approved budget less what is
 * already posted, less those commitments. A requisition is checked against that before it is
 * approved: approving one that takes an account over its budget needs a note saying why.
 */

/** Share of the budget used (posted plus committed) from which an account counts as nearly spent. */
export const NEAR_BUDGET_PERCENT = 90;

export type BudgetState = "NO_BUDGET" | "WITHIN" | "NEAR" | "OVER";

export interface AccountSpendInput {
  accountId: string;
  /** Approved budget for the whole fiscal year; null when the account has no budget line. */
  budget: string | null;
  /** Posted in the fiscal year so far, on the account's normal side. */
  actual: string;
  /** Still to bill on issued purchase orders. */
  ordered: string;
  /** Estimates of approved requisitions not yet ordered. */
  requisitioned: string;
}

export interface AccountAvailability {
  accountId: string;
  budget: string | null;
  actual: string;
  ordered: string;
  requisitioned: string;
  committed: string;
  /** Budget less actual and committed; null when there is no budget. Negative when over. */
  available: string | null;
  /** Actual plus committed as a percentage of the budget, one decimal; null without a budget. */
  usedPercent: string | null;
  state: BudgetState;
}

const money = (v: string | Dec, scale: number) =>
  new D(v).toDecimalPlaces(scale).toFixed(scale);

function stateOf(budget: Dec | null, used: Dec): BudgetState {
  if (budget === null) return "NO_BUDGET";
  if (used.gt(budget)) return "OVER";
  if (budget.isZero()) return used.isZero() ? "WITHIN" : "OVER";
  return used.times(100).div(budget).gte(NEAR_BUDGET_PERCENT)
    ? "NEAR"
    : "WITHIN";
}

/** What is left to spend on each account. */
export function budgetAvailability(
  rows: AccountSpendInput[],
  scale = 2,
): AccountAvailability[] {
  return rows.map((r) => {
    const budget = r.budget === null ? null : new D(r.budget);
    const committed = new D(r.ordered).plus(r.requisitioned);
    const used = new D(r.actual).plus(committed);
    return {
      accountId: r.accountId,
      budget: budget === null ? null : money(budget, scale),
      actual: money(r.actual, scale),
      ordered: money(r.ordered, scale),
      requisitioned: money(r.requisitioned, scale),
      committed: money(committed, scale),
      available: budget === null ? null : money(budget.minus(used), scale),
      usedPercent:
        budget === null || budget.isZero()
          ? null
          : used.times(100).div(budget).toDecimalPlaces(1).toFixed(1),
      state: stateOf(budget, used),
    };
  });
}

/**
 * Value still to bill on a purchase order line, net of tax: the line's net amount in proportion to
 * the quantity not yet on a posted bill. Never negative; zero when billed in full or more.
 */
export function openLineValue(line: {
  quantity: string;
  netAmount: string;
  billed: string;
}): Dec {
  const qty = new D(line.quantity);
  if (qty.lte(0)) return new D(0);
  const left = qty.minus(line.billed);
  if (left.lte(0)) return new D(0);
  return new D(line.netAmount).times(left).div(qty);
}

export interface RequisitionBudgetLine {
  accountId: string;
  /** This requisition's estimate charged to the account. */
  requested: string;
  /** Available before this requisition; null without a budget. */
  availableBefore: string | null;
  availableAfter: string | null;
  state: BudgetState;
  /** How far the account would go over its budget, when it would. */
  overBy: string | null;
}

export interface RequisitionBudgetCheck {
  fiscalYear: number;
  lines: RequisitionBudgetLine[];
  /** True when any account would go over its budget. */
  overBudget: boolean;
  /** Plain words for the approver. */
  summary: string;
}

/**
 * Checks a requisition's estimate, grouped by account, against what is available. `availability`
 * must not already include this requisition (it is waiting for approval, so it is not committed).
 */
export function requisitionBudgetCheck(
  fiscalYear: number,
  requested: { accountId: string; amount: string | Dec }[],
  availability: AccountAvailability[],
  scale = 2,
): RequisitionBudgetCheck {
  const byAccount = new Map<string, Dec>();
  for (const r of requested)
    byAccount.set(
      r.accountId,
      (byAccount.get(r.accountId) ?? new D(0)).plus(r.amount),
    );
  const avail = new Map(availability.map((a) => [a.accountId, a]));
  const lines: RequisitionBudgetLine[] = [...byAccount].map(
    ([accountId, amount]) => {
      const a = avail.get(accountId);
      if (!a || a.budget === null || a.available === null) {
        return {
          accountId,
          requested: money(amount, scale),
          availableBefore: null,
          availableAfter: null,
          state: "NO_BUDGET",
          overBy: null,
        };
      }
      const after = new D(a.available).minus(amount);
      const used = new D(a.budget).minus(after);
      const state = stateOf(new D(a.budget), used);
      return {
        accountId,
        requested: money(amount, scale),
        availableBefore: a.available,
        availableAfter: money(after, scale),
        state,
        overBy: after.lt(0) ? money(after.negated(), scale) : null,
      };
    },
  );
  const over = lines.filter((l) => l.state === "OVER");
  const unbudgeted = lines.filter((l) => l.state === "NO_BUDGET").length;
  const summary = over.length
    ? `Takes ${over.length === 1 ? "one account" : `${over.length} accounts`} over the FY${fiscalYear} budget; approving needs a note saying why.`
    : lines.length === unbudgeted
      ? `No approved FY${fiscalYear} budget covers these accounts.`
      : `Fits the FY${fiscalYear} budget${unbudgeted ? `; ${unbudgeted === 1 ? "one account has" : `${unbudgeted} accounts have`} no budget` : ""}.`;
  return { fiscalYear, lines, overBudget: over.length > 0, summary };
}
