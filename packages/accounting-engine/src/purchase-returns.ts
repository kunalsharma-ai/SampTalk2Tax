import { D, type Dec } from "./money";

/**
 * Purchase returns (PROC-012): goods sent back to the vendor from what was received on a purchase
 * order. A return lowers the quantity kept on each line, so what is left to bill falls with it.
 * When the returned goods were already billed on posted bills, the return also needs a vendor
 * credit for the billed part, at the order's price.
 */

export const purchaseReturnRef = (n: number) =>
  `RTN-${String(n).padStart(4, "0")}`;

export const RETURN_REASONS = [
  "DAMAGED",
  "WRONG_ITEM",
  "QUALITY",
  "EXCESS",
  "OTHER",
] as const;
export type ReturnReason = (typeof RETURN_REASONS)[number];

export interface ReturnableLine {
  id: string;
  lineNo: number;
  /** Accepted on goods receipts that are not cancelled. */
  received: string;
  /** On returns already recorded (not cancelled). */
  returned: string;
  /** On posted bills. */
  billed: string;
}

export interface ReturnRequestLine {
  orderLineId: string;
  quantity: string;
}

/** Problems with a return request; an empty list means it can be recorded. */
export function purchaseReturnIssues(
  lines: ReturnableLine[],
  request: ReturnRequestLine[],
  reason: string,
  note: string | null | undefined,
): string[] {
  const issues: string[] = [];
  if (!(RETURN_REASONS as readonly string[]).includes(reason))
    issues.push("Choose why the goods are going back");
  if (reason === "OTHER" && !note?.trim())
    issues.push("Say why the goods are going back");
  if (!request.length) issues.push("Enter the quantity returned on at least one line");
  const seen = new Set<string>();
  for (const r of request) {
    const l = lines.find((x) => x.id === r.orderLineId);
    if (!l) {
      issues.push("A returned line is not on this purchase order");
      continue;
    }
    if (seen.has(l.id)) issues.push(`Line ${l.lineNo} is entered twice`);
    seen.add(l.id);
    let q: Dec;
    try {
      q = new D(r.quantity);
    } catch {
      issues.push(`Line ${l.lineNo}: enter a number`);
      continue;
    }
    if (q.lte(0)) {
      issues.push(`Line ${l.lineNo}: the quantity returned must be more than zero`);
      continue;
    }
    if (q.decimalPlaces() > 6)
      issues.push(`Line ${l.lineNo}: use at most 6 decimal places`);
    const left = returnableQuantity(l);
    if (q.gt(left))
      issues.push(
        `Line ${l.lineNo}: only ${left.toFixed()} can be returned (received ${new D(l.received).toFixed()}, returned already ${new D(l.returned).toFixed()})`,
      );
  }
  return issues;
}

/** What is still kept on a line and so can be sent back. */
export function returnableQuantity(l: Pick<ReturnableLine, "received" | "returned">): Dec {
  const left = new D(l.received).minus(l.returned);
  return left.gt(0) ? left : new D(0);
}

/**
 * The part of a return that was already billed on posted bills and so needs a vendor credit:
 * what the posted bills charge beyond the quantity kept after the return, less what was already
 * beyond it before (returned earlier, so credited then).
 */
export function quantityToCredit(
  l: Pick<ReturnableLine, "received" | "returned" | "billed">,
  quantity: string,
): Dec {
  const billed = new D(l.billed);
  const keptBefore = new D(l.received).minus(l.returned);
  const keptAfter = keptBefore.minus(quantity);
  const over = (kept: Dec) => {
    const x = billed.minus(kept);
    return x.gt(0) ? x : new D(0);
  };
  const q = over(keptAfter).minus(over(keptBefore));
  return q.gt(0) ? q : new D(0);
}

export interface ReturnValueLine {
  quantity: string;
  /** The order line's quantity, net amount and tax amount, for its price per unit. */
  orderQuantity: string;
  netAmount: string;
  taxAmount: string;
}

/** The value of returned goods at the order's prices, tax included, rounded to the currency. */
export function returnValue(lines: ReturnValueLine[], scale: number): string {
  return lines
    .reduce(
      (t, l) =>
        t.plus(
          new D(l.netAmount)
            .plus(l.taxAmount)
            .times(l.quantity)
            .div(l.orderQuantity),
        ),
      new D(0),
    )
    .toDecimalPlaces(scale)
    .toFixed(scale);
}
