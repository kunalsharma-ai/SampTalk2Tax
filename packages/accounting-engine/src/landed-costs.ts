import { D, type Dec } from "./money";

/**
 * Landed costs (INV-009): freight, duty, insurance and handling paid to bring stock in are part of
 * its cost. A landed cost is spread over the receipts it relates to, by quantity or by value, and
 * each receipt's share raises the value of that item's stock (so its weighted average cost rises).
 *
 * When some of a receipt's goods have already been sold or used, the part of its share that
 * belongs to them goes to cost of sales instead: under weighted average cost the units cannot be
 * told apart, so the share is split by how much of the receipt's quantity is still on hand
 * (all of it when the item holds at least the receipt's quantity).
 */
export const LANDED_COST_BASES = ["VALUE", "QUANTITY"] as const;
export type LandedCostBasis = (typeof LANDED_COST_BASES)[number];

export interface LandedCostReceipt {
  key: string;
  quantity: string;
  value: string;
}

/**
 * Spreads `amount` over the receipts in proportion to value or quantity; the shares add up to
 * the amount exactly (the rounding difference goes to the largest receipt).
 */
export function allocateLandedCost(
  amount: string,
  receipts: readonly LandedCostReceipt[],
  basis: LandedCostBasis,
  scale: number,
): { key: string; share: Dec }[] {
  const total = new D(amount);
  const weight = (r: LandedCostReceipt) => new D(basis === "VALUE" ? r.value : r.quantity);
  const sum = receipts.reduce((s, r) => s.plus(weight(r)), new D(0));
  if (!receipts.length || sum.lte(0)) return receipts.map((r) => ({ key: r.key, share: new D(0) }));
  const order = receipts
    .map((r, i) => ({ r, i }))
    .sort((a, b) => weight(a.r).comparedTo(weight(b.r)) || a.i - b.i);
  const out = new Map<string, Dec>();
  let left = total;
  order.forEach(({ r }, n) => {
    const s = n === order.length - 1 ? left : total.times(weight(r)).dividedBy(sum).toDecimalPlaces(scale);
    left = left.minus(s);
    out.set(r.key, s);
  });
  return receipts.map((r) => ({ key: r.key, share: out.get(r.key)! }));
}

/** How much of a receipt's share stays in stock and how much goes to cost of sales. */
export function landedCostSplit(
  share: Dec,
  receiptQuantity: string,
  onHand: string,
  scale: number,
): { toStock: Dec; toCostOfSales: Dec } {
  const q = new D(receiptQuantity);
  const held = new D(onHand);
  if (held.lte(0)) return { toStock: new D(0), toCostOfSales: share };
  if (q.lte(0) || held.gte(q)) return { toStock: share, toCostOfSales: new D(0) };
  const toStock = share.times(held).dividedBy(q).toDecimalPlaces(scale);
  return { toStock, toCostOfSales: share.minus(toStock) };
}

/** Problems with a landed cost before it is spread; empty when it can be posted. */
export function landedCostIssues(input: {
  amount: string;
  basis: string;
  receipts: number;
  scale: number;
}): string[] {
  const issues: string[] = [];
  const t = (input.amount ?? "").trim();
  if (!/^\d{1,12}(\.\d+)?$/.test(t)) issues.push("The amount must be a number like 1500 or 1500.50");
  else {
    const a = new D(t);
    if (a.isZero()) issues.push("The amount must be more than zero");
    if (a.decimalPlaces() > input.scale) issues.push(`The amount has more than ${input.scale} decimal places`);
  }
  if (!(LANDED_COST_BASES as readonly string[]).includes(input.basis))
    issues.push("Spread it by value or by quantity");
  if (!input.receipts) issues.push("Choose the receipts the cost relates to");
  return issues;
}
