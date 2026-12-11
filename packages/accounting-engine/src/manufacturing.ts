import { D, type Dec } from "./money";

/**
 * Manufacturing cost accounting (INV-014), work in progress (INV-015) and bills of materials
 * (INV-016). A bill of materials says what one batch of a finished item takes: components (stock
 * items, with an allowance for scrap) and conversion costs (labour and overhead charged per batch).
 * A production order makes a quantity of the finished item from a bill:
 *
 *   issue materials     Dr work in progress, Cr each component's inventory (at its own cost)
 *   apply conversion    Dr work in progress, Cr the labour or overhead account it is absorbed from
 *   finish goods        Dr finished goods inventory, Cr work in progress (at the cost built up)
 *   close               whatever is left in work in progress goes to a production variance account
 *
 * Finished goods carry the actual cost built up in work in progress: a partial completion takes a
 * share of the balance in proportion to the units still to make; the last completion takes all of
 * it. Usage variances compare what was issued with what the bill allows for the units made.
 */
export interface BomComponent {
  itemId: string;
  /** Per batch of the bill's output quantity. */
  quantity: string;
  /** Extra allowed for waste, as a percentage of quantity (0–100). */
  scrapPercent?: string | null;
}

export interface BomConversion {
  label: string;
  accountId: string;
  /** Charged per batch of the bill's output quantity. */
  amount: string;
}

export interface BillOfMaterialsInput {
  itemId: string;
  outputQuantity: string;
  components: BomComponent[];
  conversion: BomConversion[];
}

const QTY = /^\d{1,12}(\.\d{1,6})?$/;
const AMOUNT = /^\d{1,13}(\.\d{1,4})?$/;

/** Problems with a bill of materials, in plain words. */
export function bomIssues(bom: BillOfMaterialsInput): string[] {
  const out: string[] = [];
  const oq = bom.outputQuantity?.trim() ?? "";
  if (!QTY.test(oq) || new D(oq).isZero())
    out.push("Say how many units one batch makes, such as 100");
  if (!bom.components?.length) out.push("Add at least one component");
  const seen = new Set<string>();
  for (const [i, c] of (bom.components ?? []).entries()) {
    const n = i + 1;
    if (!c.itemId) out.push(`Component ${n}: choose the stock item`);
    else if (c.itemId === bom.itemId)
      out.push(`Component ${n}: an item cannot be made from itself`);
    else if (seen.has(c.itemId))
      out.push(
        `Component ${n}: this item is already listed; combine the quantities`,
      );
    seen.add(c.itemId);
    const q = c.quantity?.trim() ?? "";
    if (!QTY.test(q) || new D(q).isZero())
      out.push(`Component ${n}: give a quantity above zero`);
    const s = c.scrapPercent?.trim();
    if (s && (!/^\d{1,3}(\.\d{1,2})?$/.test(s) || new D(s).gt(100)))
      out.push(`Component ${n}: scrap is a percentage from 0 to 100`);
  }
  for (const [i, c] of (bom.conversion ?? []).entries()) {
    const n = i + 1;
    if (!c.label?.trim())
      out.push(`Conversion cost ${n}: name it, such as Labour`);
    if (!c.accountId)
      out.push(`Conversion cost ${n}: choose the account it is absorbed from`);
    const a = c.amount?.trim() ?? "";
    if (!AMOUNT.test(a) || new D(a).isZero())
      out.push(`Conversion cost ${n}: give an amount per batch above zero`);
  }
  return out;
}

/** The quantity of one component that `quantity` finished units need, scrap included. */
export function componentRequirement(
  bom: { outputQuantity: string },
  component: BomComponent,
  quantity: string,
): Dec {
  const scrap = new D(component.scrapPercent?.trim() || "0");
  return new D(component.quantity)
    .times(quantity)
    .dividedBy(bom.outputQuantity)
    .times(new D(100).plus(scrap))
    .dividedBy(100)
    .toDecimalPlaces(6);
}

export interface BomRollupLine {
  itemId: string;
  required: Dec;
  unitCost: Dec | null;
  cost: Dec | null;
}

export interface BomRollup {
  lines: BomRollupLine[];
  material: Dec;
  conversion: Dec;
  total: Dec;
  /** total ÷ quantity, to 4 places. */
  unitCost: Dec;
  /** Components with no cost yet (nothing on hand and no standard): the roll-up is incomplete. */
  unknown: string[];
}

/**
 * The expected cost of making `quantity` units from a bill, at the components' current unit
 * costs (null when a component has no cost yet).
 */
export function bomRollup(
  bom: BillOfMaterialsInput,
  unitCosts: Record<string, string | null>,
  quantity: string,
  scale: number,
): BomRollup {
  const lines = bom.components.map((c) => {
    const required = componentRequirement(bom, c, quantity);
    const u = unitCosts[c.itemId];
    const unitCost = u == null ? null : new D(u);
    return {
      itemId: c.itemId,
      required,
      unitCost,
      cost: unitCost ? unitCost.times(required).toDecimalPlaces(scale) : null,
    };
  });
  const material = lines.reduce((s, l) => s.plus(l.cost ?? 0), new D(0));
  const conversion = bom.conversion
    .reduce((s, c) => s.plus(c.amount), new D(0))
    .times(quantity)
    .dividedBy(bom.outputQuantity)
    .toDecimalPlaces(scale);
  const total = material.plus(conversion);
  return {
    lines,
    material,
    conversion,
    total,
    unitCost: new D(quantity).isZero()
      ? new D(0)
      : total.dividedBy(quantity).toDecimalPlaces(4),
    unknown: lines.filter((l) => !l.unitCost).map((l) => l.itemId),
  };
}

export type ProductionEventKind =
  | "ISSUE"
  | "CONVERSION"
  | "COMPLETION"
  | "CLOSE";

export interface ProductionEvent {
  kind: ProductionEventKind;
  /** ISSUE: the component; COMPLETION: the finished item. */
  itemId?: string | null;
  /** ISSUE and COMPLETION: units. */
  quantity?: string | null;
  /** Value moved into (ISSUE, CONVERSION) or out of (COMPLETION, CLOSE) work in progress; positive. */
  value: string;
}

export interface WipPosition {
  material: Dec;
  conversion: Dec;
  completedQuantity: Dec;
  completedValue: Dec;
  closedVariance: Dec;
  /** What is still in work in progress. */
  balance: Dec;
  /** Quantity of each component issued, by item. */
  issued: Record<string, Dec>;
}

/** The work-in-progress position of an order from its events. */
export function wipPosition(events: ProductionEvent[]): WipPosition {
  const p: WipPosition = {
    material: new D(0),
    conversion: new D(0),
    completedQuantity: new D(0),
    completedValue: new D(0),
    closedVariance: new D(0),
    balance: new D(0),
    issued: {},
  };
  for (const e of events) {
    const v = new D(e.value);
    if (e.kind === "ISSUE") {
      p.material = p.material.plus(v);
      if (e.itemId)
        p.issued[e.itemId] = (p.issued[e.itemId] ?? new D(0)).plus(
          e.quantity ?? 0,
        );
    } else if (e.kind === "CONVERSION") p.conversion = p.conversion.plus(v);
    else if (e.kind === "COMPLETION") {
      p.completedQuantity = p.completedQuantity.plus(e.quantity ?? 0);
      p.completedValue = p.completedValue.plus(v);
    } else p.closedVariance = p.closedVariance.plus(v);
  }
  p.balance = p.material
    .plus(p.conversion)
    .minus(p.completedValue)
    .minus(p.closedVariance);
  return p;
}

/**
 * The cost taken out of work in progress for `quantity` finished units. A partial completion
 * takes the balance in proportion to the units still planned; the final one takes all of it.
 */
export function completionValue(
  position: WipPosition,
  plannedQuantity: string,
  quantity: string,
  final: boolean,
  scale: number,
): Dec {
  if (final || position.balance.lte(0))
    return position.balance.gt(0) ? position.balance : new D(0);
  const remaining = new D(plannedQuantity).minus(position.completedQuantity);
  if (remaining.lte(quantity)) return position.balance;
  return position.balance
    .times(quantity)
    .dividedBy(remaining)
    .toDecimalPlaces(scale);
}

export interface UsageVariance {
  itemId: string;
  allowed: Dec;
  issued: Dec;
  /** issued − allowed: positive means more was used than the bill allows. */
  quantity: Dec;
  /** quantity × unit cost: positive is adverse. */
  value: Dec | null;
}

/** Materials used against what the bill allows for the units made (with scrap). */
export function usageVariances(
  bom: BillOfMaterialsInput,
  position: WipPosition,
  unitCosts: Record<string, string | null>,
  scale: number,
): UsageVariance[] {
  return bom.components.map((c) => {
    const allowed = componentRequirement(
      bom,
      c,
      position.completedQuantity.toFixed(),
    );
    const issued = position.issued[c.itemId] ?? new D(0);
    const quantity = issued.minus(allowed);
    const u = unitCosts[c.itemId];
    return {
      itemId: c.itemId,
      allowed,
      issued,
      quantity,
      value: u == null ? null : quantity.times(u).toDecimalPlaces(scale),
    };
  });
}

/** Problems with a request to finish goods on an order. */
export function completionIssues(
  position: WipPosition,
  plannedQuantity: string,
  quantity: string,
  final: boolean,
): string[] {
  const out: string[] = [];
  const q = quantity?.trim() ?? "";
  if (!QTY.test(q) || new D(q).isZero())
    out.push("Give the quantity finished, above zero");
  else if (!final && position.completedQuantity.plus(q).gt(plannedQuantity))
    out.push(
      `Only ${new D(plannedQuantity).minus(position.completedQuantity).toFixed()} more are planned; finish them as the final completion to make more`,
    );
  if (position.material.isZero())
    out.push("Issue materials to the order before finishing goods");
  return out;
}
