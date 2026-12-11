import { D, type Dec } from "./money";

/**
 * Standard costing (INV-011). Stock of a standard-costed item is always carried at its standard
 * cost per unit, set in advance. What is actually paid differs, and the difference is a purchase
 * price variance posted to the variance account chosen for the item:
 *
 *   receipt     Dr inventory (standard × quantity), Cr the source (paid), and the difference
 *               Dr variance (paid more than standard) or Cr variance (paid less)
 *   issue       at standard: Dr cost of sales, Cr inventory
 *   revision    a new standard revalues the stock on hand: Dr inventory, Cr variance when it rises,
 *               the other way when it falls
 *
 * Landed costs and returns to vendors at a cost other than standard also go to the variance
 * account, so the stock always stays at standard × quantity.
 */
export interface StandardReceipt {
  /** Value taken into stock: standard × quantity. */
  stock: Dec;
  /** Amount owed or paid: actual unit cost × quantity. */
  paid: Dec;
  /** paid − stock: positive is an adverse variance (Dr), negative favourable (Cr). */
  variance: Dec;
}

export function standardReceipt(
  quantity: string,
  actualUnitCost: string,
  standardCost: string,
  scale: number,
): StandardReceipt {
  const q = new D(quantity);
  const stock = new D(standardCost).times(q).toDecimalPlaces(scale);
  const paid = new D(actualUnitCost).times(q).toDecimalPlaces(scale);
  return { stock, paid, variance: paid.minus(stock) };
}

/** The value of `quantity` units leaving at standard; all the value when all the stock leaves. */
export function standardOutflow(
  position: { onHand: string; value: string },
  quantity: string,
  standardCost: string,
  scale: number,
): Dec {
  const q = new D(quantity);
  return q.eq(position.onHand)
    ? new D(position.value)
    : new D(standardCost).times(q).toDecimalPlaces(scale);
}

/** Revaluing the stock on hand to a new standard: the change in value (positive raises the stock). */
export function standardRevaluation(
  position: { onHand: string; value: string },
  newStandard: string,
  scale: number,
): { value: Dec; change: Dec } {
  const value = new D(newStandard)
    .times(position.onHand)
    .toDecimalPlaces(scale);
  return { value, change: value.minus(position.value) };
}

/** Problems with a standard cost; empty when it can be used. */
export function standardCostIssues(
  standardCost: string | null | undefined,
  scale: number,
): string[] {
  const t = (standardCost ?? "").trim();
  if (!t) return ["Give the standard cost of one unit"];
  if (!/^\d{1,12}(\.\d+)?$/.test(t))
    return ["The standard cost must be a number like 125.50"];
  const d = new D(t);
  if (d.decimalPlaces() > Math.max(scale, 4))
    return [
      `The standard cost has more than ${Math.max(scale, 4)} decimal places`,
    ];
  if (d.isZero()) return ["The standard cost must be more than zero"];
  return [];
}

export interface VarianceRow {
  date: string;
  /** RECEIPT, LANDED_COST, VENDOR_RETURN, REVALUATION. */
  kind: string;
  /** Signed: positive is adverse (Dr variance). */
  amount: string;
}

/** Variance totals: adverse (paid more than standard), favourable, and net; for the item page. */
export function varianceSummary(rows: readonly VarianceRow[], scale: number) {
  let adverse = new D(0);
  let favourable = new D(0);
  for (const r of rows) {
    const a = new D(r.amount);
    if (a.gt(0)) adverse = adverse.plus(a);
    else favourable = favourable.plus(a.negated());
  }
  return {
    adverse: adverse.toFixed(scale),
    favourable: favourable.toFixed(scale),
    net: adverse.minus(favourable).toFixed(scale),
  };
}
