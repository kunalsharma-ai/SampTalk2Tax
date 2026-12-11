import { HttpStatus, Injectable, NotFoundException } from "@nestjs/common";
import {
  D,
  minorUnits,
  NO_WAREHOUSE,
  stockByWarehouse,
  stockItemCodeIssue,
  warehouseTransferIssues,
  warehouseValues,
  type Dec,
} from "@talk2tax/accounting-engine";
import { isDuplicateKeyError } from "@talk2tax/document-db";
import { hasPermission } from "@talk2tax/security";
import { AuditService } from "../audit/audit.service";
import { fromDbDate, todayIso, toDbDate } from "../common/dates";
import { DocumentStoreService } from "../common/document-store.service";
import { DomainError } from "../common/errors";
import { PrismaService } from "../common/prisma.service";
import { users } from "../db/collections/identity";
import {
  StockItemDoc,
  stockItems,
  stockMovements,
  stockTransfers,
  type StockTransferDoc,
  type WarehouseDoc,
  warehouses,
} from "../db/collections/inventory";
import { nextCounter } from "../db/counters";
import { holdLock } from "../db/locks";
import type { InventoryOrg } from "./inventory.service";

export interface WarehouseInput {
  code: string;
  name: string;
  address?: string | null;
}

export interface TransferInput {
  /** Null: stock not in a warehouse. */
  fromWarehouseId: string | null;
  toWarehouseId: string;
  quantity: string;
  date: string;
  note?: string | null;
}

const NOT_IN_WAREHOUSE = "Not in a warehouse";

/**
 * Warehouse accounting (INV-004): warehouses, the stock each holds (from the movements recorded
 * in it and transfers in and out) valued at the item's weighted average cost, and transfers
 * between warehouses. A transfer changes no value, so it posts nothing to the ledger; receipts,
 * issues, write-offs and counts name their warehouse and post as before (InventoryService).
 */
@Injectable()
export class WarehousesService {
  constructor(
    private readonly store: DocumentStoreService,
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private invalid(issues: string[], code = "INVALID_WAREHOUSE"): never {
    throw new DomainError(code, issues.join("; "), HttpStatus.UNPROCESSABLE_ENTITY, { issues });
  }

  private can(org: InventoryOrg) {
    return {
      manage: hasPermission(org.role, "accounts.manage"),
      move: hasPermission(org.role, "journals.post"),
    };
  }

  private log(orgId: string, actorId: string, action: string, entityType: string, entityId: string, data: Record<string, unknown>) {
    return this.prisma.$transaction((tx) => this.audit.append(tx, { orgId, actorId, action, entityType, entityId, data }));
  }

  async find(id: string): Promise<WarehouseDoc> {
    const w = await this.store.collection(warehouses).findById(id);
    if (!w) throw new NotFoundException({ error: "NOT_FOUND", message: "Warehouse not found" });
    return w;
  }

  /** An active warehouse to record stock in, or a 422 naming the problem. */
  async usable(id: string | null | undefined): Promise<WarehouseDoc | null> {
    if (!id) return null;
    const w = await this.store.collection(warehouses).findById(id);
    if (!w) this.invalid(["Choose a warehouse of this organisation"]);
    if (w.status !== "ACTIVE") this.invalid([`${w.name} is archived; restore it first`], "WAREHOUSE_ARCHIVED");
    return w;
  }

  /** Quantity of each item held in each warehouse ("" = not in a warehouse). */
  async held(itemIds?: string[]): Promise<Map<string, Map<string, Dec>>> {
    const filter = itemIds ? { itemId: { $in: itemIds } } : {};
    const [moves, transfers] = await Promise.all([
      this.store.collection(stockMovements).find(filter, { projection: { itemId: 1, warehouseId: 1, quantity: 1, reversedAt: 1 } }),
      this.store.collection(stockTransfers).find(filter),
    ]);
    const ids = new Set([...moves.map((m) => m.itemId), ...transfers.map((t) => t.itemId)]);
    const out = new Map<string, Map<string, Dec>>();
    for (const id of ids)
      out.set(
        id,
        stockByWarehouse(
          moves.filter((m) => m.itemId === id).map((m) => ({ warehouseId: m.warehouseId ?? null, quantity: m.quantity, reversed: !!m.reversedAt })),
          transfers.filter((t) => t.itemId === id).map((t) => ({ fromWarehouseId: t.fromWarehouseId, toWarehouseId: t.toWarehouseId, quantity: t.quantity, cancelled: !!t.cancelledAt })),
        ),
      );
    return out;
  }

  /** What one item holds in one warehouse (null = not in a warehouse). */
  async quantityIn(itemId: string, warehouseId: string | null): Promise<Dec> {
    return (await this.held([itemId])).get(itemId)?.get(warehouseId ?? NO_WAREHOUSE) ?? new D(0);
  }

  private async names() {
    const rows = await this.store.collection(warehouses).find({}, { sort: { code: 1 } });
    return { rows, name: new Map(rows.map((w) => [w.id, w])) };
  }

  /** An item's stock by warehouse, valued at its average cost. */
  async forItem(org: InventoryOrg, item: StockItemDoc) {
    const scale = minorUnits(org.functionalCurrency);
    const [held, { name }, transfers] = await Promise.all([
      this.held([item.id]),
      this.names(),
      this.store.collection(stockTransfers).find({ itemId: item.id }, { sort: { date: -1, createdAt: -1 } }),
    ]);
    const label = (id: string | null) => (id ? (name.get(id)?.name ?? "Unknown warehouse") : NOT_IN_WAREHOUSE);
    const by = await this.userNames(transfers.map((t) => t.createdById));
    return {
      stock: warehouseValues(item, held.get(item.id) ?? new Map(), scale)
        .map((r) => ({
          warehouseId: r.warehouseId || null,
          warehouse: label(r.warehouseId || null),
          code: r.warehouseId ? (name.get(r.warehouseId)?.code ?? "") : "",
          quantity: r.quantity.toFixed(),
          value: r.value.toFixed(scale),
        }))
        .sort((a, b) => (a.warehouseId ? 1 : 0) - (b.warehouseId ? 1 : 0) || a.code.localeCompare(b.code)),
      transfers: transfers.map((t) => this.transferOut(t, label, by)),
    };
  }

  private transferOut(t: StockTransferDoc, label: (id: string | null) => string, by: Map<string, string>) {
    return {
      id: t.id,
      number: t.number,
      date: fromDbDate(t.date),
      from: { id: t.fromWarehouseId, name: label(t.fromWarehouseId) },
      to: { id: t.toWarehouseId, name: label(t.toWarehouseId) },
      quantity: new D(t.quantity).toFixed(),
      note: t.note,
      cancelled: !!t.cancelledAt,
      cancelReason: t.cancelReason,
      by: by.get(t.createdById) ?? null,
    };
  }

  private async userNames(ids: string[]) {
    const unique = [...new Set(ids)];
    const rows = unique.length ? await this.store.collection(users).find({ id: { $in: unique } }) : [];
    return new Map(rows.map((u) => [u.id, u.name]));
  }

  /** Every warehouse with what it holds; stock not in a warehouse is shown separately. */
  async list(org: InventoryOrg) {
    const scale = minorUnits(org.functionalCurrency);
    const [{ rows }, items, held] = await Promise.all([this.names(), this.store.collection(stockItems).find({}), this.held()]);
    const totals = new Map<string, { items: number; value: Dec }>();
    for (const i of items) {
      for (const r of warehouseValues(i, held.get(i.id) ?? new Map(), scale)) {
        const t = totals.get(r.warehouseId) ?? { items: 0, value: new D(0) };
        totals.set(r.warehouseId, { items: t.items + 1, value: t.value.plus(r.value) });
      }
    }
    const loose = totals.get(NO_WAREHOUSE);
    return {
      warehouses: rows.map((w) => ({
        id: w.id,
        code: w.code,
        name: w.name,
        address: w.address,
        status: w.status,
        items: totals.get(w.id)?.items ?? 0,
        value: (totals.get(w.id)?.value ?? new D(0)).toFixed(scale),
      })),
      notInWarehouse: { items: loose?.items ?? 0, value: (loose?.value ?? new D(0)).toFixed(scale) },
      totalValue: [...totals.values()].reduce((s, t) => s.plus(t.value), new D(0)).toFixed(scale),
      can: this.can(org),
    };
  }

  /** One warehouse with the items it holds. */
  async get(org: InventoryOrg, id: string) {
    const scale = minorUnits(org.functionalCurrency);
    const w = await this.find(id);
    const [items, held] = await Promise.all([this.store.collection(stockItems).find({}, { sort: { name: 1 } }), this.held()]);
    const lines = items.flatMap((i) => {
      const r = warehouseValues(i, held.get(i.id) ?? new Map(), scale).find((x) => x.warehouseId === id);
      return r ? [{ itemId: i.id, code: i.code, name: i.name, unit: i.unit, quantity: r.quantity.toFixed(), value: r.value.toFixed(scale) }] : [];
    });
    return {
      id: w.id,
      code: w.code,
      name: w.name,
      address: w.address,
      status: w.status,
      items: lines,
      value: lines.reduce((s, l) => s.plus(l.value), new D(0)).toFixed(scale),
      can: this.can(org),
    };
  }

  private fields(input: Partial<WarehouseInput>, errors: string[], creating: boolean) {
    const out: Partial<WarehouseDoc> = {};
    if (creating || input.code !== undefined) {
      const code = (input.code ?? "").trim();
      const issue = stockItemCodeIssue(code);
      if (issue) errors.push(issue === "Give the item a code (SKU)" ? "Give the warehouse a code" : issue);
      out.code = code;
      out.codeKey = code.toLowerCase();
    }
    if (creating || input.name !== undefined) {
      const name = (input.name ?? "").trim();
      if (!name) errors.push("Give the warehouse a name");
      else if (name.length > 200) errors.push("Keep the name under 200 characters");
      out.name = name;
    }
    if (input.address !== undefined) {
      const a = input.address?.trim() || null;
      if (a && a.length > 500) errors.push("Keep the address under 500 characters");
      out.address = a;
    }
    return out;
  }

  async create(org: InventoryOrg, actorId: string, input: WarehouseInput) {
    const errors: string[] = [];
    const f = this.fields(input, errors, true);
    if (errors.length) this.invalid(errors);
    const now = new Date();
    try {
      const w = await this.store.collection(warehouses).insertOne({
        orgId: org.id,
        code: f.code!,
        codeKey: f.codeKey!,
        name: f.name!,
        address: f.address ?? null,
        status: "ACTIVE",
        createdById: actorId,
        createdAt: now,
        updatedAt: now,
      });
      await this.log(org.id, actorId, "warehouse.created", "warehouse", w.id, { code: w.code, name: w.name });
      return this.get(org, w.id);
    } catch (e) {
      if (isDuplicateKeyError(e)) throw new DomainError("DUPLICATE_CODE", `Another warehouse already uses the code ${f.code}`, HttpStatus.CONFLICT);
      throw e;
    }
  }

  /** Rename, change the address, archive or restore. A warehouse holding stock cannot be archived. */
  async update(org: InventoryOrg, actorId: string, id: string, input: { name?: string; address?: string | null; status?: "ACTIVE" | "ARCHIVED" }) {
    const w = await this.find(id);
    const errors: string[] = [];
    const f = this.fields({ name: input.name, address: input.address }, errors, false);
    if (input.status === "ARCHIVED" && w.status === "ACTIVE") {
      const held = await this.held();
      if ([...held.values()].some((m) => (m.get(id) ?? new D(0)).gt(0)))
        errors.push(`${w.name} still holds stock; move it to another warehouse first`);
    }
    if (errors.length) this.invalid(errors);
    const set = { ...f, ...(input.status ? { status: input.status } : {}), updatedAt: new Date() };
    await this.store.collection(warehouses).updateOne({ id }, { $set: set });
    await this.log(org.id, actorId, input.status && input.status !== w.status ? (input.status === "ARCHIVED" ? "warehouse.archived" : "warehouse.restored") : "warehouse.updated", "warehouse", id, {
      code: w.code,
      ...(f.name && f.name !== w.name ? { name: { from: w.name, to: f.name } } : {}),
    });
    return this.get(org, id);
  }

  /** Moves stock of one item between warehouses (or into one, from stock not in a warehouse). */
  async transfer(org: InventoryOrg, actorId: string, itemId: string, input: TransferInput) {
    const result = await this.prisma.$transaction(async (tx) => {
      await holdLock(`stock:${itemId}`);
      const item = await this.store.collection(stockItems).findById(itemId);
      if (!item) throw new NotFoundException({ error: "NOT_FOUND", message: "Stock item not found" });
      if (item.status !== "ACTIVE") this.invalid(["This item is archived; restore it first"], "ITEM_ARCHIVED");
      const errors: string[] = [];
      if (input.date > todayIso()) errors.push("A transfer cannot be dated in the future");
      const from = input.fromWarehouseId ? await this.usable(input.fromWarehouseId) : null;
      const to = await this.usable(input.toWarehouseId);
      if (!to) errors.push("Choose the warehouse to move the stock to");
      errors.push(
        ...warehouseTransferIssues({
          fromWarehouseId: input.fromWarehouseId,
          toWarehouseId: input.toWarehouseId,
          quantity: input.quantity,
          available: await this.quantityIn(itemId, input.fromWarehouseId),
        }),
      );
      if (errors.length) this.invalid(errors, "INVALID_TRANSFER");
      const number = `ST-${String(await nextCounter(tx, org.id, "doc:STOCK_TRANSFER")).padStart(6, "0")}`;
      const quantity = new D(input.quantity.trim()).toFixed();
      const t = await this.store.collection(stockTransfers).insertOne({
        orgId: org.id,
        number,
        itemId,
        fromWarehouseId: from?.id ?? null,
        toWarehouseId: to!.id,
        quantity,
        date: toDbDate(input.date),
        note: input.note?.trim() || null,
        cancelledAt: null,
        cancelReason: null,
        createdById: actorId,
        createdAt: new Date(),
      });
      await this.audit.append(tx, {
        orgId: org.id,
        actorId,
        action: "stock_transfer.recorded",
        entityType: "stock_item",
        entityId: itemId,
        data: { number, transferId: t.id, from: from?.code ?? null, to: to!.code, quantity, date: input.date },
      });
      return { transferId: t.id, number };
    });
    return result;
  }

  /** Cancels a transfer entered by mistake, while the receiving warehouse still holds the stock. */
  async cancelTransfer(org: InventoryOrg, actorId: string, itemId: string, transferId: string, reason: string) {
    const why = reason?.trim();
    if (!why) this.invalid(["Say why the transfer is being cancelled"]);
    await this.prisma.$transaction(async (tx) => {
      await holdLock(`stock:${itemId}`);
      const t = await this.store.collection(stockTransfers).findOne({ id: transferId, itemId });
      if (!t) throw new NotFoundException({ error: "NOT_FOUND", message: "Transfer not found" });
      if (t.cancelledAt) this.invalid(["This transfer is already cancelled"], "TRANSFER_CANCELLED");
      const there = await this.quantityIn(itemId, t.toWarehouseId);
      if (there.lt(t.quantity)) this.invalid([`Only ${there.toFixed()} is still held where it went; the rest has moved on`], "TRANSFER_USED");
      await this.store.collection(stockTransfers).updateOne({ id: transferId, cancelledAt: null }, { $set: { cancelledAt: new Date(), cancelReason: why } });
      await this.audit.append(tx, { orgId: org.id, actorId, action: "stock_transfer.cancelled", entityType: "stock_item", entityId: itemId, data: { number: t.number, reason: why } });
    });
  }
}
