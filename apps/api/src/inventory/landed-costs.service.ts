import { HttpStatus, Injectable } from "@nestjs/common";
import {
  allocateLandedCost,
  D,
  landedCostIssues,
  landedCostLayerSplit,
  landedCostSplit,
  minorUnits,
  type LandedCostBasis,
} from "@talk2tax/accounting-engine";
import { AuditService } from "../audit/audit.service";
import { fromDbDate, todayIso, toDbDate } from "../common/dates";
import { DocumentStoreService } from "../common/document-store.service";
import { DomainError } from "../common/errors";
import { PrismaService } from "../common/prisma.service";
import { accounts } from "../db/collections/chart";
import { stockItems, stockMovements } from "../db/collections/inventory";
import { nextCounter } from "../db/counters";
import { holdLock } from "../db/locks";
import { JournalsService } from "../journals/journals.service";
import type { InventoryOrg } from "./inventory.service";
import { CostLayersService } from "./cost-layers.service";

export interface LandedCostInput {
  date: string;
  description: string;
  amount: string;
  basis: LandedCostBasis;
  /** Where it was paid from or is owed: a payable, accrual, bank or cash account. */
  counterAccountId: string;
  reference?: string | null;
  receiptIds: string[];
}

type Acc = { id: string; code: string; name: string; type: string; subtype: string | null; isPostable: boolean };
const SOURCE = (a: Acc) => a.isPostable && ((a.type === "ASSET" && ["BANK", "CASH"].includes(a.subtype ?? "")) || a.type === "LIABILITY");

/**
 * Landed costs (INV-009): freight, duty, insurance or handling spread over the stock receipts it
 * relates to (engine landed-costs.ts). Each receipt's share is posted as a LANDED_COST movement on
 * its item: Dr inventory for the part still on hand (raising the average cost), Dr cost of sales
 * for the part already sold, Cr where it was paid or owed. The movements of one landed cost share
 * a batch number (LC-000001); each can be reversed like any latest movement.
 */
@Injectable()
export class LandedCostsService {
  constructor(
    private readonly store: DocumentStoreService,
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly journals: JournalsService,
    private readonly costing: CostLayersService,
  ) {}

  private invalid(issues: string[], code = "INVALID_LANDED_COST"): never {
    throw new DomainError(code, issues.join("; "), HttpStatus.UNPROCESSABLE_ENTITY, { issues });
  }

  /** Receipts from the last `days` days that a landed cost can be added to. */
  async receipts(org: InventoryOrg, days = 120) {
    const scale = minorUnits(org.functionalCurrency);
    const since = toDbDate(new Date(Date.parse(`${todayIso()}T00:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10));
    const rows = await this.store
      .collection(stockMovements)
      .find({ kind: "RECEIPT", reversedAt: null, date: { $gte: since } }, { sort: { date: -1, createdAt: -1 }, limit: 300 });
    const items = new Map(
      (await this.store.collection(stockItems).find({ id: { $in: [...new Set(rows.map((r) => r.itemId))] } })).map((i) => [i.id, i]),
    );
    const added = await this.store.collection(stockMovements).find({ kind: "LANDED_COST", reversedAt: null, "landedCost.receiptId": { $in: rows.map((r) => r.id) } });
    const extra = new Map<string, InstanceType<typeof D>>();
    for (const a of added) extra.set(a.landedCost!.receiptId, (extra.get(a.landedCost!.receiptId) ?? new D(0)).plus(a.landedCost!.share));
    return {
      receipts: rows
        .filter((r) => items.get(r.itemId)?.status === "ACTIVE")
        .map((r) => {
          const i = items.get(r.itemId)!;
          return {
            id: r.id,
            number: r.number,
            date: fromDbDate(r.date),
            item: { id: i.id, code: i.code, name: i.name, unit: i.unit },
            quantity: new D(r.quantity).toFixed(),
            value: new D(r.value).toFixed(scale),
            reference: r.reference,
            landedSoFar: (extra.get(r.id) ?? new D(0)).toFixed(scale),
          };
        }),
    };
  }

  /** Landed costs posted, newest first, with how each was spread. */
  async list(org: InventoryOrg) {
    const scale = minorUnits(org.functionalCurrency);
    const rows = await this.store.collection(stockMovements).find({ kind: "LANDED_COST" }, { sort: { date: -1, createdAt: -1 }, limit: 500 });
    const items = new Map((await this.store.collection(stockItems).find({ id: { $in: [...new Set(rows.map((r) => r.itemId))] } })).map((i) => [i.id, i]));
    const batches = new Map<string, { batch: string; date: string; description: string; basis: string; reference: string | null; total: InstanceType<typeof D>; toStock: InstanceType<typeof D>; toCostOfSales: InstanceType<typeof D>; reversed: boolean; lines: unknown[] }>();
    for (const r of rows) {
      const lc = r.landedCost!;
      const b = batches.get(lc.batch) ?? {
        batch: lc.batch,
        date: fromDbDate(r.date),
        description: lc.description,
        basis: lc.basis,
        reference: r.reference,
        total: new D(0),
        toStock: new D(0),
        toCostOfSales: new D(0),
        reversed: true,
        lines: [],
      };
      const live = !r.reversedAt;
      if (live) {
        b.total = b.total.plus(lc.share);
        b.toStock = b.toStock.plus(r.value);
        b.toCostOfSales = b.toCostOfSales.plus(lc.toCostOfSales);
        b.reversed = false;
      }
      const i = items.get(r.itemId);
      b.lines.push({
        movementId: r.id,
        number: r.number,
        item: { id: r.itemId, code: i?.code ?? "", name: i?.name ?? "" },
        receiptNumber: lc.receiptNumber,
        share: new D(lc.share).toFixed(scale),
        toStock: new D(r.value).toFixed(scale),
        toCostOfSales: new D(lc.toCostOfSales).toFixed(scale),
        reversed: !live,
      });
      batches.set(lc.batch, b);
    }
    return {
      landedCosts: [...batches.values()].map((b) => ({
        ...b,
        total: b.total.toFixed(scale),
        toStock: b.toStock.toFixed(scale),
        toCostOfSales: b.toCostOfSales.toFixed(scale),
      })),
    };
  }

  async post(org: InventoryOrg, actorId: string, input: LandedCostInput) {
    const scale = minorUnits(org.functionalCurrency);
    const ids = [...new Set(input.receiptIds)];
    const errors = landedCostIssues({ amount: input.amount, basis: input.basis, receipts: ids.length, scale });
    const description = input.description?.trim();
    if (!description) errors.push("Say what the cost is, such as freight or customs duty");
    if (input.date > todayIso()) errors.push("A landed cost cannot be dated in the future");
    const counter = (await this.store.collection(accounts).findById(input.counterAccountId)) as unknown as Acc | null;
    if (!counter || !SOURCE(counter)) errors.push("Say where it was paid from or is owed: a payable, accrual, bank or cash account");
    if (errors.length) this.invalid(errors);

    const receipts = await this.store.collection(stockMovements).find({ id: { $in: ids } });
    if (receipts.length !== ids.length || receipts.some((r) => r.kind !== "RECEIPT")) this.invalid(["Choose stock receipts of this organisation"]);
    if (receipts.some((r) => r.reversedAt)) this.invalid(["A chosen receipt was reversed; leave it out"]);
    const itemIds = [...new Set(receipts.map((r) => r.itemId))].sort();

    return this.prisma.$transaction(async (tx) => {
      for (const id of itemIds) await holdLock(`stock:${id}`);
      const items = new Map((await this.store.collection(stockItems).find({ id: { $in: itemIds } })).map((i) => [i.id, i]));
      const late: string[] = [];
      for (const r of receipts) {
        const i = items.get(r.itemId)!;
        if (i.status !== "ACTIVE") late.push(`${i.code} is archived; restore it first`);
        if (input.date < fromDbDate(r.date)) late.push(`${r.number} was received on ${fromDbDate(r.date)}; date the landed cost on or after it`);
        const last = i.lastMovementDate ? fromDbDate(i.lastMovementDate) : null;
        if (last && input.date < last) late.push(`The latest movement on ${i.code} is dated ${last}; date the landed cost on or after it`);
      }
      if (late.length) this.invalid([...new Set(late)]);

      const shares = allocateLandedCost(
        new D(input.amount.trim()).toFixed(scale),
        receipts.map((r) => ({ key: r.id, quantity: r.quantity, value: r.value })),
        input.basis,
        scale,
      );
      const batch = `LC-${String(await nextCounter(tx, org.id, "doc:LANDED_COST")).padStart(6, "0")}`;
      const posted: { movementId: string; number: string }[] = [];
      for (const s of shares) {
        if (s.share.isZero()) continue;
        const r = receipts.find((x) => x.id === s.key)!;
        const i = items.get(r.itemId)!;
        // FIFO and batch items (INV-010/013): the share stays in stock in proportion to what is left
        // of the receipt's own layer; average items by what is on hand.
        // Standard items (INV-011): stock stays at standard, so all of it is a purchase price variance.
        const method = this.costing.methodOf(i);
        const standard = method === "STANDARD";
        const split = standard
          ? { toStock: new D(0), toCostOfSales: s.share }
          : method === "AVERAGE"
            ? landedCostSplit(s.share, r.quantity, i.onHand, scale)
            : landedCostLayerSplit(s.share, (await this.costing.layers(i)).find((l) => l.id === r.id) ?? null, scale);
        const n = `SM-${String(await nextCounter(tx, org.id, "doc:STOCK_MOVEMENT")).padStart(6, "0")}`;
        const label = `${n} landed cost ${batch} (${description}) on ${r.number}: ${i.code} ${i.name}`;
        const lines = [
          ...(split.toStock.gt(0) ? [{ accountId: i.inventoryAccountId, debit: split.toStock.toFixed(scale), description: `${description} on ${r.number}` }] : []),
          ...(split.toCostOfSales.gt(0) ? [{ accountId: standard ? i.varianceAccountId! : i.cogsAccountId, debit: split.toCostOfSales.toFixed(scale), description: standard ? `${description} on ${r.number}, above standard cost` : `${description} on ${r.number}, goods already sold` }] : []),
          { accountId: counter!.id, credit: s.share.toFixed(scale), description: input.reference?.trim() ? `${label} (${input.reference.trim()})` : label },
        ];
        const entry = await this.journals.postSystemEntry(tx, org, { id: actorId }, { date: input.date, source: "INVENTORY", memo: label, reference: n, lines });
        const after = { onHand: new D(i.onHand).toFixed(), value: new D(i.value).plus(split.toStock).toFixed(scale) };
        const updated = await this.store
          .collection(stockItems)
          .updateOne({ id: i.id, updatedAt: i.updatedAt }, { $set: { value: after.value, lastMovementDate: toDbDate(input.date), updatedAt: new Date() } });
        if (!updated.matched) throw new DomainError("STOCK_CHANGED", "An item changed while this was being recorded; try again", HttpStatus.CONFLICT);
        const fresh = await this.store.collection(stockItems).findById(i.id);
        items.set(i.id, fresh!);
        const m = await this.store.collection(stockMovements).insertOne({
          orgId: org.id,
          itemId: i.id,
          number: n,
          kind: "LANDED_COST",
          date: toDbDate(input.date),
          quantity: "0",
          unitCost: "0",
          value: split.toStock.toFixed(scale),
          counted: null,
          onHandAfter: after.onHand,
          valueAfter: after.value,
          counterAccountId: counter!.id,
          reference: input.reference?.trim() || null,
          note: description,
          entryId: entry.id,
          reversedAt: null,
          reversedOn: null,
          reversalEntryId: null,
          landedCost: {
            batch,
            receiptId: r.id,
            receiptNumber: r.number,
            basis: input.basis,
            share: s.share.toFixed(scale),
            toCostOfSales: split.toCostOfSales.toFixed(scale),
            description,
          },
          warehouseId: null,
          variance: standard ? s.share.toFixed(scale) : null,
          createdById: actorId,
          createdAt: new Date(),
        });
        posted.push({ movementId: m.id, number: n });
      }
      await this.audit.append(tx, {
        orgId: org.id,
        actorId,
        action: "landed_cost.posted",
        entityType: "stock_movement",
        entityId: posted[0]?.movementId ?? null,
        data: { batch, description, amount: new D(input.amount.trim()).toFixed(scale), basis: input.basis, receipts: receipts.map((r) => r.number), movements: posted.map((p) => p.number) },
      });
      return { batch, movements: posted };
    });
  }
}
