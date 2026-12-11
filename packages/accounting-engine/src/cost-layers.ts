import { D, type Dec } from "./money";

/**
 * Cost layers for FIFO and batch costing (INV-013, INV-010). An item is costed one of four ways (STANDARD, INV-011, in standard-costing.ts):
 *
 *   AVERAGE  weighted average cost (INV-012): every unit on hand carries the same cost.
 *   FIFO     first in, first out: stock leaves from the oldest receipt still in stock.
 *   BATCH    specific identification: each receipt is a named batch (lot) and stock leaves from
 *            the batch chosen, at that batch's own cost.
 *
 * Under FIFO and BATCH every movement that brings stock in (a receipt, a count that finds more,
 * a customer return) opens a layer holding its quantity and value; landed costs add value to the
 * receipt's layer; every movement that takes stock out records the layers it drew on. The open
 * layers are rebuilt by replaying the item's live movements in order, so a reversal (always of the
 * latest movement) simply drops out of the replay. The item's stored value always equals the sum
 * of its open layers.
 */
export const COSTING_METHODS = ["AVERAGE", "FIFO", "BATCH", "STANDARD"] as const;
export type CostingMethod = (typeof COSTING_METHODS)[number];

export interface LayerDraw {
  /** The movement that opened the layer. */
  layerId: string;
  quantity: string;
  value: string;
}

/** A live movement as the replay needs it, in posting order. */
export interface LayerMovement {
  id: string;
  date: string;
  /** Signed: more stock is positive. */
  quantity: string;
  /** Signed value posted to stock. */
  value: string;
  batch?: string | null;
  /** LANDED_COST: the receipt (layer) the value is added to. */
  addsTo?: string | null;
  /** Movements that take stock out: the layers drawn on. */
  draws?: readonly LayerDraw[] | null;
}

export interface CostLayer {
  id: string;
  date: string;
  batch: string | null;
  /** Quantity first brought in. */
  received: Dec;
  quantity: Dec;
  value: Dec;
}

/** The layers still holding stock, oldest first. */
export function costLayers(movements: readonly LayerMovement[]): CostLayer[] {
  const layers = new Map<string, CostLayer>();
  for (const m of movements) {
    const q = new D(m.quantity);
    if (q.gt(0) && !m.draws?.length) {
      layers.set(m.id, {
        id: m.id,
        date: m.date,
        batch: m.batch?.trim() || null,
        received: q,
        quantity: q,
        value: new D(m.value),
      });
      continue;
    }
    if (m.addsTo) {
      const l = layers.get(m.addsTo);
      if (l) l.value = l.value.plus(m.value);
      continue;
    }
    for (const d of m.draws ?? []) {
      const l = layers.get(d.layerId);
      if (!l) continue;
      l.quantity = l.quantity.minus(d.quantity);
      l.value = l.value.minus(d.value);
    }
  }
  return [...layers.values()].filter(
    (l) => l.quantity.gt(0) || !l.value.isZero(),
  );
}

/** Open quantity and value by batch, for choosing what to issue. */
export function batchBalances(layers: readonly CostLayer[], scale: number) {
  const by = new Map<
    string,
    { batch: string; quantity: Dec; value: Dec; oldest: string }
  >();
  for (const l of layers) {
    if (!l.batch || !l.quantity.gt(0)) continue;
    const b = by.get(l.batch) ?? {
      batch: l.batch,
      quantity: new D(0),
      value: new D(0),
      oldest: l.date,
    };
    b.quantity = b.quantity.plus(l.quantity);
    b.value = b.value.plus(l.value);
    if (l.date < b.oldest) b.oldest = l.date;
    by.set(l.batch, b);
  }
  return [...by.values()]
    .sort((a, b) =>
      a.oldest === b.oldest
        ? a.batch.localeCompare(b.batch)
        : a.oldest.localeCompare(b.oldest),
    )
    .map((b) => ({
      batch: b.batch,
      quantity: b.quantity.toFixed(),
      value: b.value.toFixed(scale),
      unitCost: b.value
        .dividedBy(b.quantity)
        .toDecimalPlaces(Math.max(scale, 4))
        .toFixed(Math.max(scale, 4)),
    }));
}

/** Batch numbers: letters, digits, dot, dash, slash and underscore, up to 40 characters. */
export function batchNumberIssue(
  batch: string | null | undefined,
): string | null {
  const b = (batch ?? "").trim();
  if (!b) return "Give the batch (lot) number";
  if (b.length > 40) return "Keep the batch number under 40 characters";
  if (!/^[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(b))
    return "Use letters, digits, dots, dashes, slashes or underscores in the batch number";
  return null;
}

/**
 * Takes `quantity` out of the layers: FIFO from the oldest, BATCH from the named batch (oldest
 * layer of it first), or from one given layer. A layer emptied gives up all its value, so nothing
 * is left behind; part of a layer leaves at the layer's unit cost.
 */
export function drawFromLayers(
  layers: readonly CostLayer[],
  quantity: string,
  scale: number,
  from:
    | { method: "FIFO" }
    | { method: "BATCH"; batch: string }
    | { method: "LAYER"; layerId: string },
): { draws: LayerDraw[]; value: Dec; issues: string[] } {
  const want = new D(quantity);
  const pool = layers.filter(
    (l) =>
      l.quantity.gt(0) &&
      (from.method === "FIFO"
        ? true
        : from.method === "BATCH"
          ? l.batch === from.batch.trim()
          : l.id === from.layerId),
  );
  const available = pool.reduce((s, l) => s.plus(l.quantity), new D(0));
  if (want.gt(available)) {
    const where =
      from.method === "BATCH"
        ? ` in batch ${from.batch.trim()}`
        : from.method === "LAYER"
          ? " of that receipt"
          : "";
    return {
      draws: [],
      value: new D(0),
      issues: [
        `Only ${available.toFixed()} left${where}; you cannot take out ${want.toFixed()}`,
      ],
    };
  }
  const draws: LayerDraw[] = [];
  let left = want;
  let value = new D(0);
  for (const l of pool) {
    if (left.isZero()) break;
    const take = left.lt(l.quantity) ? left : l.quantity;
    const v = take.eq(l.quantity)
      ? l.value
      : l.value.dividedBy(l.quantity).times(take).toDecimalPlaces(scale);
    draws.push({
      layerId: l.id,
      quantity: take.toFixed(),
      value: v.toFixed(scale),
    });
    value = value.plus(v);
    left = left.minus(take);
  }
  return { draws, value, issues: [] };
}

/** Share of a landed cost that stays in stock: the part of the receipt's layer still on hand. */
export function landedCostLayerSplit(
  share: Dec,
  layer: { received: Dec; quantity: Dec } | null,
  scale: number,
): { toStock: Dec; toCostOfSales: Dec } {
  if (!layer || layer.received.isZero() || !layer.quantity.gt(0))
    return { toStock: new D(0), toCostOfSales: share };
  const toStock = layer.quantity.gte(layer.received)
    ? share
    : share
        .times(layer.quantity)
        .dividedBy(layer.received)
        .toDecimalPlaces(scale);
  return { toStock, toCostOfSales: share.minus(toStock) };
}

/** Problems with changing the costing method: only possible while nothing is on hand. */
export function costingMethodChangeIssues(
  from: string,
  to: string,
  onHand: string,
): string[] {
  if (!(COSTING_METHODS as readonly string[]).includes(to))
    return ["Choose average, FIFO, batch or standard costing"];
  if (from === to) return [];
  if (!new D(onHand).isZero())
    return [
      "Change the costing method only while nothing is on hand: issue or count out the stock first",
    ];
  return [];
}

/** Checks the open layers against the item's stored position; a difference means the replay is off. */
export function layersAgree(
  layers: readonly CostLayer[],
  position: { onHand: string; value: string },
): boolean {
  const q = layers.reduce((s, l) => s.plus(l.quantity), new D(0));
  const v = layers.reduce((s, l) => s.plus(l.value), new D(0));
  return q.eq(position.onHand) && v.eq(position.value);
}
