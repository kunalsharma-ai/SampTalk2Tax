import { D, type Dec } from "./money";
import { QUANTITY_SCALE } from "./inventory";

/**
 * Warehouse accounting (INV-004): where an item's stock is held. The item keeps one weighted
 * average cost across the organisation (inventory.ts); each warehouse holds a quantity, worked
 * out from the movements recorded in it and the transfers in and out, and its stock is valued at
 * the item's average cost. Values by warehouse add up to the item's value exactly: the rounding
 * difference goes to the warehouse holding the most.
 *
 * Stock recorded before warehouses were set up, or without one, is held "not in a warehouse"
 * (key ""), and can be transferred into one.
 */
export const NO_WAREHOUSE = "";

export interface WarehouseMovement {
  warehouseId: string | null;
  /** Signed: more stock is positive. */
  quantity: string;
  reversed: boolean;
}

export interface WarehouseTransfer {
  fromWarehouseId: string | null;
  toWarehouseId: string;
  quantity: string;
  cancelled: boolean;
}

/** Quantity held in each warehouse ("" = not in a warehouse); warehouses with nothing are left out. */
export function stockByWarehouse(
  movements: readonly WarehouseMovement[],
  transfers: readonly WarehouseTransfer[] = [],
): Map<string, Dec> {
  const out = new Map<string, Dec>();
  const add = (k: string | null, q: Dec) =>
    out.set(k ?? NO_WAREHOUSE, (out.get(k ?? NO_WAREHOUSE) ?? new D(0)).plus(q));
  for (const m of movements) if (!m.reversed) add(m.warehouseId, new D(m.quantity));
  for (const t of transfers) {
    if (t.cancelled) continue;
    add(t.fromWarehouseId, new D(t.quantity).negated());
    add(t.toWarehouseId, new D(t.quantity));
  }
  for (const [k, q] of out) if (q.isZero()) out.delete(k);
  return out;
}

/**
 * Splits an item's value across the warehouses holding it, in proportion to quantity. The last
 * share (the largest holding) takes what is left, so the shares add up to the item's value.
 */
export function warehouseValues(
  item: { onHand: string; value: string },
  held: Map<string, Dec>,
  scale: number,
): { warehouseId: string; quantity: Dec; value: Dec }[] {
  const total = new D(item.onHand);
  const value = new D(item.value);
  const rows = [...held.entries()]
    .filter(([, q]) => q.gt(0))
    .sort((a, b) => a[1].comparedTo(b[1]) || a[0].localeCompare(b[0]));
  if (!rows.length || total.lte(0)) return rows.map(([warehouseId, quantity]) => ({ warehouseId, quantity, value: new D(0) }));
  let left = value;
  return rows.map(([warehouseId, quantity], i) => {
    const v = i === rows.length - 1 ? left : value.times(quantity).dividedBy(total).toDecimalPlaces(scale);
    left = left.minus(v);
    return { warehouseId, quantity, value: v };
  });
}

/** Problems with moving `quantity` from one warehouse to another; empty when it can be recorded. */
export function warehouseTransferIssues(input: {
  fromWarehouseId: string | null;
  toWarehouseId: string;
  quantity: string;
  available: Dec;
}): string[] {
  const issues: string[] = [];
  if ((input.fromWarehouseId ?? NO_WAREHOUSE) === input.toWarehouseId)
    issues.push("Choose a different warehouse to move the stock to");
  const t = (input.quantity ?? "").trim();
  if (!/^\d{1,12}(\.\d+)?$/.test(t)) {
    issues.push("The quantity must be a number like 12.5");
    return issues;
  }
  const q = new D(t);
  if (q.decimalPlaces() > QUANTITY_SCALE)
    issues.push(`The quantity has more than ${QUANTITY_SCALE} decimal places`);
  if (q.isZero()) issues.push("The quantity must be more than zero");
  else if (q.gt(input.available))
    issues.push(
      `Only ${input.available.toFixed()} is held there; you cannot move ${q.toFixed()}`,
    );
  return issues;
}
