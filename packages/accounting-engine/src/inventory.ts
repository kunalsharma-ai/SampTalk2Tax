import { D, type Dec } from "./money";

/**
 * Inventory finance (NAV-025, INV-001/002/003/005/008/012): a perpetual stock ledger valued at
 * weighted average cost. Each item keeps the quantity on hand and the value of that stock; every
 * movement changes both and posts the same value to the ledger, so the stock value of an item's
 * inventory account equals that account's balance when nothing else is posted to it.
 *
 *   RECEIPT     stock bought or brought in, at the unit cost paid: Dr inventory, Cr the source
 *   ISSUE       stock sold or used, at average cost: Dr cost of sales, Cr inventory
 *   WRITE_OFF   stock lost, damaged or obsolete, at average cost: Dr write-off expense, Cr inventory
 *   ADJUSTMENT  a stock count: the difference to the counted quantity, at average cost (or at a
 *               given unit cost when there is no stock to take a cost from)
 *
 * Quantities allow three decimal places (kilograms, litres). Taking out all the stock takes out
 * all the value, so no rounding is left behind on an empty item.
 */
export const STOCK_MOVEMENT_KINDS = [
  "RECEIPT",
  "ISSUE",
  "WRITE_OFF",
  "ADJUSTMENT",
] as const;
export type StockMovementKind = (typeof STOCK_MOVEMENT_KINDS)[number];
export const QUANTITY_SCALE = 3;

export interface StockPosition {
  /** Quantity on hand. */
  onHand: string;
  /** Value of the stock on hand, in the functional currency. */
  value: string;
}

export interface StockMovementInput {
  kind: StockMovementKind;
  /** RECEIPT, ISSUE, WRITE_OFF: the quantity moved (more than zero). ADJUSTMENT: the quantity counted. */
  quantity: string;
  /** RECEIPT: the cost of one unit. ADJUSTMENT: the cost of one unit found when nothing is on hand. */
  unitCost?: string | null;
}

export interface StockMovementResult {
  /** Signed: more stock is positive. */
  quantity: Dec;
  /** Signed value posted: more stock is positive. */
  value: Dec;
  /** The unit cost the movement used. */
  unitCost: Dec;
  after: { onHand: Dec; value: Dec };
}

/** Weighted average cost of one unit; zero when nothing is on hand. */
export function averageUnitCost(p: StockPosition, scale: number): Dec {
  const q = new D(p.onHand);
  return q.gt(0)
    ? new D(p.value).dividedBy(q).toDecimalPlaces(Math.max(scale, 4))
    : new D(0);
}

function parse(
  v: string | null | undefined,
  label: string,
  issues: string[],
  decimals: number,
  allowZero: boolean,
): Dec | null {
  const t = (v ?? "").trim();
  if (!/^\d{1,12}(\.\d+)?$/.test(t)) {
    issues.push(`${label} must be a number like 12.5`);
    return null;
  }
  const d = new D(t);
  if (d.decimalPlaces() > decimals)
    issues.push(`${label} has more than ${decimals} decimal places`);
  if (!allowZero && d.isZero()) issues.push(`${label} must be more than zero`);
  return d;
}

/** Problems with a movement against the item's current position; empty when it can be posted. */
export function stockMovementIssues(
  p: StockPosition,
  m: StockMovementInput,
  scale: number,
): string[] {
  const issues: string[] = [];
  if (!STOCK_MOVEMENT_KINDS.includes(m.kind))
    return ["Choose receipt, issue, write-off or stock count"];
  const counted = m.kind === "ADJUSTMENT";
  const q = parse(
    m.quantity,
    counted ? "The counted quantity" : "The quantity",
    issues,
    QUANTITY_SCALE,
    counted,
  );
  const onHand = new D(p.onHand);
  if (m.kind === "RECEIPT")
    parse(m.unitCost, "The unit cost", issues, Math.max(scale, 4), true);
  if ((m.kind === "ISSUE" || m.kind === "WRITE_OFF") && q && q.gt(onHand))
    issues.push(
      `Only ${onHand.toFixed()} on hand; you cannot take out ${q.toFixed()}`,
    );
  if (counted && q) {
    if (q.eq(onHand))
      issues.push("The count matches the quantity on hand: nothing to adjust");
    else if (q.gt(onHand) && onHand.isZero()) {
      if (!m.unitCost?.trim())
        issues.push(
          "Nothing is on hand to take a cost from: give the unit cost of the stock found",
        );
      else parse(m.unitCost, "The unit cost", issues, Math.max(scale, 4), true);
    }
  }
  return issues;
}

/** Applies one movement at weighted average cost. Call stockMovementIssues first. */
export function applyStockMovement(
  p: StockPosition,
  m: StockMovementInput,
  scale: number,
): StockMovementResult {
  const onHand = new D(p.onHand);
  const value = new D(p.value);
  const avg = averageUnitCost(p, scale);
  const out = (qty: Dec, val: Dec, unit: Dec): StockMovementResult => ({
    quantity: qty,
    value: val,
    unitCost: unit,
    after: { onHand: onHand.plus(qty), value: value.plus(val) },
  });
  /** The value of `qty` units leaving: all the value when all the stock leaves. */
  const leaving = (qty: Dec) =>
    qty.eq(onHand) ? value : avg.times(qty).toDecimalPlaces(scale);
  const q = new D(m.quantity);
  switch (m.kind) {
    case "RECEIPT": {
      const unit = new D(m.unitCost ?? "0");
      return out(q, unit.times(q).toDecimalPlaces(scale), unit);
    }
    case "ISSUE":
    case "WRITE_OFF":
      return out(q.negated(), leaving(q).negated(), avg);
    case "ADJUSTMENT": {
      const diff = q.minus(onHand);
      if (diff.lt(0)) return out(diff, leaving(diff.negated()).negated(), avg);
      const unit = onHand.isZero() ? new D(m.unitCost ?? "0") : avg;
      return out(diff, unit.times(diff).toDecimalPlaces(scale), unit);
    }
  }
}

/** Replays movements from nothing; used to check an item's stored position. */
export function replayStock(
  movements: readonly { quantity: string; value: string }[],
): { onHand: Dec; value: Dec } {
  return movements.reduce(
    (s, m) => ({
      onHand: s.onHand.plus(m.quantity),
      value: s.value.plus(m.value),
    }),
    { onHand: new D(0), value: new D(0) },
  );
}

export interface ValuationItem {
  id: string;
  code: string;
  name: string;
  inventoryAccountId: string;
  onHand: string;
  value: string;
  reorderLevel: string | null;
}

export interface InventoryValuation {
  items: (ValuationItem & { averageCost: string; belowReorder: boolean })[];
  total: string;
  /** Per inventory account: stock value against the ledger balance at the same date. */
  accounts: {
    accountId: string;
    /** Stock items plus any work in progress held in the account. */
    stockValue: string;
    workInProgress: string;
    ledgerBalance: string;
    difference: string;
    agrees: boolean;
  }[];
  agrees: boolean;
}

/**
 * Stock value by item and by inventory account, set against each account's ledger balance. A
 * difference means something other than stock movements was posted to the account (a manual
 * journal or a bill coded straight to inventory), or a movement was posted after the date.
 */
export function inventoryValuation(
  items: readonly ValuationItem[],
  ledger: ReadonlyMap<string, string>,
  scale: number,
  /** INV-015: work in progress by account (production orders' balances), held alongside stock. */
  workInProgress: ReadonlyMap<string, string> = new Map(),
): InventoryValuation {
  const rows = items.map((i) => ({
    ...i,
    onHand: new D(i.onHand).toFixed(),
    value: new D(i.value).toFixed(scale),
    averageCost: averageUnitCost(i, scale).toFixed(Math.max(scale, 4)),
    belowReorder: i.reorderLevel != null && new D(i.onHand).lte(i.reorderLevel),
  }));
  const byAccount = new Map<string, Dec>();
  for (const i of items)
    byAccount.set(
      i.inventoryAccountId,
      (byAccount.get(i.inventoryAccountId) ?? new D(0)).plus(i.value),
    );
  for (const [id, w] of workInProgress)
    byAccount.set(id, (byAccount.get(id) ?? new D(0)).plus(w));
  for (const id of ledger.keys())
    if (!byAccount.has(id)) byAccount.set(id, new D(0));
  const accounts = [...byAccount.entries()].map(([accountId, stock]) => {
    const bal = new D(ledger.get(accountId) ?? "0");
    const diff = bal.minus(stock);
    return {
      accountId,
      stockValue: stock.toFixed(scale),
      workInProgress: new D(workInProgress.get(accountId) ?? "0").toFixed(scale),
      ledgerBalance: bal.toFixed(scale),
      difference: diff.toFixed(scale),
      agrees: diff.isZero(),
    };
  });
  const total = items.reduce((s, i) => s.plus(i.value), new D(0));
  return {
    items: rows,
    total: total.toFixed(scale),
    accounts,
    agrees: accounts.every((a) => a.agrees),
  };
}

/** Item codes: letters, digits, dot, dash, slash and underscore, starting with a letter or digit. */
export function stockItemCodeIssue(code: string): string | null {
  const c = code.trim();
  if (!c) return "Give the item a code (SKU)";
  if (c.length > 40) return "Keep the code under 40 characters";
  if (!/^[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(c))
    return "Use letters, digits, dots, dashes, slashes or underscores in the code";
  return null;
}
