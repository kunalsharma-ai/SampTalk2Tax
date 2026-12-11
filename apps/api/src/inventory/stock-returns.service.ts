import { HttpStatus, Injectable, NotFoundException } from "@nestjs/common";
import {
  D,
  drawFromLayers,
  standardOutflow,
  minorUnits,
  stockReturnIssues,
  stockReturnValue,
  type StockReturnKind,
} from "@talk2tax/accounting-engine";
import { AuditService } from "../audit/audit.service";
import { fromDbDate, todayIso, toDbDate } from "../common/dates";
import { DocumentStoreService } from "../common/document-store.service";
import { DomainError } from "../common/errors";
import { PrismaService } from "../common/prisma.service";
import { stockItems, stockMovements } from "../db/collections/inventory";
import { nextCounter } from "../db/counters";
import { holdLock } from "../db/locks";
import { JournalsService } from "../journals/journals.service";
import type { InventoryOrg } from "./inventory.service";
import { WarehousesService } from "./warehouses.service";
import { CostLayersService } from "./cost-layers.service";

export interface StockReturnInput {
  kind: StockReturnKind;
  /** The issue (customer return) or receipt (vendor return) the goods are returned against. */
  movementId: string;
  quantity: string;
  date: string;
  reference?: string | null;
  note?: string | null;
  /** Where the goods come back to or leave from; the original movement's warehouse when left out. */
  warehouseId?: string | null;
}

/**
 * Stock returns (INV-006, INV-007; engine stock-returns.ts). A customer return brings goods back
 * at the cost they were issued at (Dr inventory, Cr that cost of sales); a vendor return sends
 * goods back at the cost they were received at (Dr the receipt's payable, Cr inventory). Each is a
 * movement on the item against the original, posted and reversible like any latest movement.
 */
@Injectable()
export class StockReturnsService {
  constructor(
    private readonly store: DocumentStoreService,
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly journals: JournalsService,
    private readonly warehouses: WarehousesService,
    private readonly costing: CostLayersService,
  ) {}

  private invalid(issues: string[], code = "INVALID_RETURN"): never {
    throw new DomainError(code, issues.join("; "), HttpStatus.UNPROCESSABLE_ENTITY, { issues });
  }

  async post(org: InventoryOrg, actorId: string, itemId: string, input: StockReturnInput) {
    const scale = minorUnits(org.functionalCurrency);
    return this.prisma.$transaction(async (tx) => {
      await holdLock(`stock:${itemId}`);
      const item = await this.store.collection(stockItems).findById(itemId);
      if (!item) throw new NotFoundException({ error: "NOT_FOUND", message: "Stock item not found" });
      if (item.status !== "ACTIVE") this.invalid(["This item is archived; restore it first"], "ITEM_ARCHIVED");
      const src = await this.store.collection(stockMovements).findOne({ id: input.movementId, itemId });
      if (!src) this.invalid([input.kind === "CUSTOMER" ? "Choose the issue the goods were sold on" : "Choose the receipt the goods came in on"]);
      const errors: string[] = [];
      if (input.date > todayIso()) errors.push("A return cannot be dated in the future");
      if (input.date < fromDbDate(src.date)) errors.push(`${src.number} is dated ${fromDbDate(src.date)}; date the return on or after it`);
      const last = item.lastMovementDate ? fromDbDate(item.lastMovementDate) : null;
      if (last && input.date < last) errors.push(`The latest movement on this item is dated ${last}; date this one on or after it, because the average cost depends on the order`);
      const earlier = await this.store.collection(stockMovements).find({ returnOf: src.id, reversedAt: null });
      const returnedSoFar = earlier.reduce((s, m) => s.plus(new D(m.quantity).abs()), new D(0)).toFixed();
      const warehouse = input.warehouseId !== undefined ? await this.warehouses.usable(input.warehouseId) : src.warehouseId ? await this.warehouses.usable(src.warehouseId) : null;
      const held = input.kind === "VENDOR" ? await this.warehouses.quantityIn(itemId, warehouse?.id ?? null) : new D(item.onHand);
      errors.push(
        ...stockReturnIssues({
          kind: input.kind,
          source: { kind: src.kind, quantity: src.quantity, unitCost: src.unitCost, reversed: !!src.reversedAt },
          returnedSoFar,
          quantity: input.quantity,
          onHand: input.kind === "VENDOR" ? (held.lt(item.onHand) ? held.toFixed() : item.onHand) : item.onHand,
        }),
      );
      if (errors.length) this.invalid(errors);

      const v = stockReturnValue({ kind: input.kind, quantity: input.quantity.trim(), unitCost: src.unitCost, position: item, scale });
      // FIFO and batch items (INV-010/013): a vendor return takes the goods out of the receipt's own
      // layer at that layer's cost (any difference from the received cost goes to cost of sales); a
      // customer return comes back as a new layer in the batch it was issued from.
      const method = this.costing.methodOf(item);
      let draws: { layerId: string; quantity: string; value: string }[] | null = null;
      let batch: string | null = null;
      const layered = method === "FIFO" || method === "BATCH";
      // Standard items (INV-011): stock moves at standard; the difference from what was paid (vendor
      // return) or what was charged to cost of sales (customer return) goes to the variance account.
      let variance: InstanceType<typeof D> | null = null;
      if (method === "STANDARD") {
        const std = new D(item.standardCost ?? "0");
        const q = v.quantity.abs();
        if (input.kind === "VENDOR") {
          const out = standardOutflow(item, q.toFixed(), std.toFixed(), scale);
          v.counter = new D(src.paidUnitCost ?? src.unitCost).times(q).toDecimalPlaces(scale);
          v.stock = out.negated();
          v.costOfSales = out.minus(v.counter);
          variance = v.costOfSales;
        } else {
          v.stock = std.times(q).toDecimalPlaces(scale);
          variance = v.counter.minus(v.stock);
        }
      }
      const diffAccount = method === "STANDARD" ? item.varianceAccountId! : item.cogsAccountId;
      if (layered && input.kind === "VENDOR") {
        const d = drawFromLayers(await this.costing.layers(item), v.quantity.abs().toFixed(), scale, { method: "LAYER", layerId: src.id });
        if (d.issues.length) this.invalid(d.issues);
        draws = d.draws;
        v.stock = d.value.negated();
        v.costOfSales = d.value.minus(v.counter);
        batch = src.batch ?? null;
      }
      if (layered && input.kind === "CUSTOMER") {
        const first = src.draws?.[0];
        const from = first ? await this.store.collection(stockMovements).findById(first.layerId) : null;
        batch = from?.batch ?? src.batch ?? null;
      }
      const n = `SM-${String(await nextCounter(tx, org.id, "doc:STOCK_MOVEMENT")).padStart(6, "0")}`;
      const kind = input.kind === "CUSTOMER" ? "CUSTOMER_RETURN" : "VENDOR_RETURN";
      const label = `${n} ${input.kind === "CUSTOMER" ? "customer return" : "return to vendor"} of ${src.number}: ${item.code} ${item.name}`;
      const desc = input.reference?.trim() ? `${label} (${input.reference.trim()})` : label;
      const abs = (d: InstanceType<typeof D>) => d.abs().toFixed(scale);
      const lines =
        input.kind === "CUSTOMER"
          ? [
              { accountId: item.inventoryAccountId, debit: abs(v.stock), description: `${v.quantity.toFixed()} ${item.unit} ${item.code} back` },
              ...(variance?.gt(0) ? [{ accountId: diffAccount, debit: abs(variance), description: `${label}: issued above standard` }] : []),
              ...(variance?.lt(0) ? [{ accountId: diffAccount, credit: abs(variance), description: `${label}: issued below standard` }] : []),
              { accountId: src.counterAccountId, credit: abs(v.counter), description: desc },
            ]
          : [
              { accountId: src.counterAccountId, debit: abs(v.counter), description: desc },
              ...(v.costOfSales.gt(0) ? [{ accountId: diffAccount, debit: abs(v.costOfSales), description: `${label}: rest of the stock value` }] : []),
              ...(v.costOfSales.lt(0) ? [{ accountId: diffAccount, credit: abs(v.costOfSales), description: `${label}: received cost above the stock value` }] : []),
              { accountId: item.inventoryAccountId, credit: abs(v.stock), description: `${v.quantity.abs().toFixed()} ${item.unit} ${item.code} out` },
            ];
      const nonZero = lines.filter((l) => new D("debit" in l ? (l.debit as string) : (l as { credit: string }).credit).gt(0));
      const entry = nonZero.length >= 2 ? await this.journals.postSystemEntry(tx, org, { id: actorId }, { date: input.date, source: "INVENTORY", memo: label, reference: n, lines: nonZero }) : null;
      const after = { onHand: new D(item.onHand).plus(v.quantity).toFixed(), value: new D(item.value).plus(v.stock).toFixed(scale) };
      const updated = await this.store
        .collection(stockItems)
        .updateOne({ id: itemId, updatedAt: item.updatedAt }, { $set: { ...after, lastMovementDate: toDbDate(input.date), updatedAt: new Date() } });
      if (!updated.matched) throw new DomainError("STOCK_CHANGED", "The item changed while this was being recorded; try again", HttpStatus.CONFLICT);
      const m = await this.store.collection(stockMovements).insertOne({
        orgId: org.id,
        itemId,
        number: n,
        kind,
        date: toDbDate(input.date),
        quantity: v.quantity.toFixed(),
        unitCost: new D(src.unitCost).toFixed(Math.max(scale, 4)),
        value: v.stock.toFixed(scale),
        counted: null,
        onHandAfter: after.onHand,
        valueAfter: after.value,
        counterAccountId: src.counterAccountId,
        reference: input.reference?.trim() || null,
        note: input.note?.trim() || null,
        entryId: entry?.id ?? null,
        reversedAt: null,
        reversedOn: null,
        reversalEntryId: null,
        returnOf: src.id,
        warehouseId: warehouse?.id ?? null,
        batch,
        draws,
        variance: variance ? variance.toFixed(scale) : null,
        createdById: actorId,
        createdAt: new Date(),
      });
      await this.audit.append(tx, {
        orgId: org.id,
        actorId,
        action: input.kind === "CUSTOMER" ? "stock.customer_return" : "stock.vendor_return",
        entityType: "stock_item",
        entityId: itemId,
        data: { number: n, movementId: m.id, returnOf: src.number, quantity: v.quantity.toFixed(), value: v.stock.toFixed(scale), date: input.date, entryNumber: entry?.entryNumber ?? null },
      });
      return { movementId: m.id, number: n };
    });
  }
}
