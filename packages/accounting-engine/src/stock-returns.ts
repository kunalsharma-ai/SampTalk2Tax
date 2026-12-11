import { D, type Dec } from "./money";
import { QUANTITY_SCALE } from "./inventory";

/**
 * Stock returns (INV-006, INV-007). Goods a customer sends back come into stock at the cost they
 * went out at (the unit cost of the issue they were sold on), reversing that cost of sales: Dr
 * inventory, Cr the issue's cost of sales account. Goods sent back to a vendor leave stock at the
 * cost they came in at (the receipt's unit cost), reducing what is owed: Dr the receipt's payable,
 * Cr inventory. When a vendor return takes out the last of the stock, all the remaining value
 * leaves with it and any difference from the receipt cost goes to cost of sales, so no value is
 * left on an empty item.
 */
export type StockReturnKind = "CUSTOMER" | "VENDOR";

export interface ReturnSource {
  /** ISSUE for a customer return, RECEIPT for a vendor return. */
  kind: string;
  /** Signed quantity of the original movement. */
  quantity: string;
  unitCost: string;
  reversed: boolean;
}

/** Problems with a return before it is posted; empty when it can be posted. */
export function stockReturnIssues(input: {
  kind: StockReturnKind;
  source: ReturnSource;
  /** Already returned against the same movement. */
  returnedSoFar: string;
  quantity: string;
  onHand: string;
}): string[] {
  const issues: string[] = [];
  const want = input.kind === "CUSTOMER" ? "ISSUE" : "RECEIPT";
  if (input.source.kind !== want)
    return [input.kind === "CUSTOMER" ? "A customer return is made against an issue of the stock" : "A return to the vendor is made against a receipt of the stock"];
  if (input.source.reversed) return ["That movement was reversed; nothing can be returned against it"];
  const t = (input.quantity ?? "").trim();
  if (!/^\d{1,12}(\.\d+)?$/.test(t)) return ["The quantity must be a number like 12.5"];
  const q = new D(t);
  if (q.decimalPlaces() > QUANTITY_SCALE) issues.push(`The quantity has more than ${QUANTITY_SCALE} decimal places`);
  if (q.isZero()) issues.push("The quantity must be more than zero");
  const left = new D(input.source.quantity).abs().minus(input.returnedSoFar);
  if (q.gt(left)) issues.push(`Only ${(left.gt(0) ? left : new D(0)).toFixed()} of that movement is left to return`);
  if (input.kind === "VENDOR" && q.gt(input.onHand))
    issues.push(`Only ${new D(input.onHand).toFixed()} on hand; you cannot send back ${q.toFixed()}`);
  return issues;
}

/**
 * The value a return posts. `stock` is the signed change to the stock value; `counter` the amount
 * against the original movement's account (credit for a customer return, debit for a vendor
 * return); `costOfSales` any difference (debit when positive) when the last stock leaves.
 */
export function stockReturnValue(input: {
  kind: StockReturnKind;
  quantity: string;
  unitCost: string;
  position: { onHand: string; value: string };
  scale: number;
}): { quantity: Dec; stock: Dec; counter: Dec; costOfSales: Dec } {
  const q = new D(input.quantity);
  const at = new D(input.unitCost).times(q).toDecimalPlaces(input.scale);
  if (input.kind === "CUSTOMER") return { quantity: q, stock: at, counter: at, costOfSales: new D(0) };
  const value = new D(input.position.value);
  const all = q.eq(input.position.onHand);
  const out = all ? value : at.gt(value) ? value : at;
  return { quantity: q.negated(), stock: out.negated(), counter: at, costOfSales: at.minus(out).negated() };
}
