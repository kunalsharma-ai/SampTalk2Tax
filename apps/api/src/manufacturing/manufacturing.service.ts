import { HttpStatus, Injectable, NotFoundException } from "@nestjs/common";
import { hasPermission } from "@talk2tax/security";
import {
  bomIssues,
  bomRollup,
  completionIssues,
  completionValue,
  componentRequirement,
  D,
  minorUnits,
  usageVariances,
  wipPosition,
  type BillOfMaterialsInput,
} from "@talk2tax/accounting-engine";
import { AuditService } from "../audit/audit.service";
import { fromDbDate, todayIso, toDbDate } from "../common/dates";
import { DocumentStoreService } from "../common/document-store.service";
import { DomainError } from "../common/errors";
import { PrismaService, type Tx } from "../common/prisma.service";
import { accounts } from "../db/collections/chart";
import { stockItems, type StockItemDoc } from "../db/collections/inventory";
import {
  billsOfMaterials,
  productionOrders,
  type BillOfMaterialsDoc,
  type ProductionOrderDoc,
} from "../db/collections/manufacturing";
import { nextCounter } from "../db/counters";
import { holdLock } from "../db/locks";
import { JournalsService } from "../journals/journals.service";
import {
  InventoryService,
  type InventoryOrg,
} from "../inventory/inventory.service";

type Acc = {
  id: string;
  code: string;
  name: string;
  type: string;
  subtype: string | null;
  isPostable: boolean;
};
const WIP = (a: Acc) =>
  a.isPostable && a.type === "ASSET" && a.subtype === "INVENTORY";
const ABSORBED = (a: Acc) =>
  a.isPostable && (a.type === "EXPENSE" || a.type === "LIABILITY");
const VARIANCE = (a: Acc) => a.isPostable && a.type === "EXPENSE";

export interface BomInput {
  itemId: string;
  outputQuantity: string;
  components: {
    itemId: string;
    quantity: string;
    scrapPercent?: string | null;
  }[];
  conversion?: { label: string; accountId: string; amount: string }[];
  note?: string | null;
}

export interface OrderInput {
  bomId: string;
  quantity: string;
  startDate: string;
  wipAccountId: string;
  varianceAccountId: string;
  note?: string | null;
}

/**
 * Manufacturing (INV-014/015/016): bills of materials and production orders. Materials issued to
 * an order leave stock through the inventory service (Dr work in progress, Cr the component's
 * inventory); labour and overhead are absorbed into work in progress (Dr work in progress, Cr the
 * account each is absorbed from); finished goods come into stock at the cost built up (Dr
 * finished goods, Cr work in progress), and closing an order sends whatever is left to a
 * production variance account. Every step posts in one transaction with the order's update.
 */
@Injectable()
export class ManufacturingService {
  constructor(
    private readonly store: DocumentStoreService,
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly journals: JournalsService,
    private readonly inventory: InventoryService,
  ) {}

  private scale(org: InventoryOrg) {
    return minorUnits(org.functionalCurrency);
  }

  private invalid(issues: string[], code = "INVALID_PRODUCTION"): never {
    throw new DomainError(
      code,
      issues.join("; "),
      HttpStatus.UNPROCESSABLE_ENTITY,
      { issues },
    );
  }

  private can(org: InventoryOrg) {
    return {
      manageBoms: hasPermission(org.role, "accounts.manage"),
      produce: hasPermission(org.role, "journals.post"),
    };
  }

  private async chart(ids: (string | null | undefined)[]) {
    const list = [...new Set(ids.filter((x): x is string => !!x))];
    const rows = list.length
      ? await this.store.collection(accounts).find({ id: { $in: list } })
      : [];
    return new Map(rows.map((a) => [a.id, a as unknown as Acc]));
  }

  private async items(ids: string[]) {
    const list = [...new Set(ids)];
    const rows = list.length
      ? await this.store.collection(stockItems).find({ id: { $in: list } })
      : [];
    return new Map(rows.map((i) => [i.id, i]));
  }

  /** What one unit of an item costs now: standard for standard items, else value ÷ on hand. */
  private unitCostOf(i: StockItemDoc | undefined): string | null {
    if (!i) return null;
    if (i.costingMethod === "STANDARD" && i.standardCost)
      return new D(i.standardCost).toFixed();
    const on = new D(i.onHand);
    return on.gt(0)
      ? new D(i.value).dividedBy(on).toDecimalPlaces(4).toFixed()
      : null;
  }

  private short(i: StockItemDoc | undefined, id: string) {
    return i
      ? { id: i.id, code: i.code, name: i.name, unit: i.unit }
      : { id, code: "", name: "", unit: "" };
  }

  // Bills of materials (INV-016)

  async listBoms(org: InventoryOrg, opts: { all?: boolean } = {}) {
    const scale = this.scale(org);
    const boms = await this.store
      .collection(billsOfMaterials)
      .find(opts.all ? {} : { status: "ACTIVE" }, { sort: { createdAt: -1 } });
    const items = await this.items(
      boms.flatMap((b) => [b.itemId, ...b.components.map((c) => c.itemId)]),
    );
    const costs = Object.fromEntries(
      [...items.values()].map((i) => [i.id, this.unitCostOf(i)]),
    );
    return {
      can: this.can(org),
      boms: boms.map((b) => {
        const r = bomRollup(this.engineBom(b), costs, b.outputQuantity, scale);
        return {
          id: b.id,
          version: b.version,
          status: b.status,
          item: this.short(items.get(b.itemId), b.itemId),
          outputQuantity: new D(b.outputQuantity).toFixed(),
          components: b.components.length,
          unitCost: r.unknown.length ? null : r.unitCost.toFixed(4),
          createdAt: b.createdAt,
        };
      }),
    };
  }

  private engineBom(b: BillOfMaterialsDoc): BillOfMaterialsInput {
    return {
      itemId: b.itemId,
      outputQuantity: new D(b.outputQuantity).toFixed(),
      components: b.components,
      conversion: b.conversion,
    };
  }

  private async findBom(id: string) {
    const b = await this.store.collection(billsOfMaterials).findById(id);
    if (!b)
      throw new NotFoundException({
        error: "NOT_FOUND",
        message: "Bill of materials not found",
      });
    return b;
  }

  async getBom(org: InventoryOrg, id: string, quantity?: string) {
    const scale = this.scale(org);
    const b = await this.findBom(id);
    const items = await this.items([
      b.itemId,
      ...b.components.map((c) => c.itemId),
    ]);
    const chart = await this.chart(b.conversion.map((c) => c.accountId));
    const costs = Object.fromEntries(
      [...items.values()].map((i) => [i.id, this.unitCostOf(i)]),
    );
    const q =
      quantity &&
      /^\d{1,12}(\.\d{1,6})?$/.test(quantity) &&
      !new D(quantity).isZero()
        ? quantity
        : new D(b.outputQuantity).toFixed();
    const r = bomRollup(this.engineBom(b), costs, q, scale);
    const versions = await this.store
      .collection(billsOfMaterials)
      .find({ itemId: b.itemId }, { sort: { version: -1 } });
    return {
      id: b.id,
      version: b.version,
      status: b.status,
      note: b.note,
      item: this.short(items.get(b.itemId), b.itemId),
      outputQuantity: new D(b.outputQuantity).toFixed(),
      quantity: q,
      components: b.components.map((c, i) => ({
        item: this.short(items.get(c.itemId), c.itemId),
        quantity: c.quantity,
        scrapPercent: c.scrapPercent,
        required: r.lines[i].required.toFixed(),
        unitCost: r.lines[i].unitCost?.toFixed(4) ?? null,
        cost: r.lines[i].cost?.toFixed(scale) ?? null,
      })),
      conversion: b.conversion.map((c) => {
        const a = chart.get(c.accountId);
        return {
          ...c,
          account: a
            ? { id: a.id, code: a.code, name: a.name }
            : { id: c.accountId, code: "", name: "" },
          forQuantity: new D(c.amount)
            .times(q)
            .dividedBy(b.outputQuantity)
            .toDecimalPlaces(scale)
            .toFixed(scale),
        };
      }),
      rollup: {
        material: r.material.toFixed(scale),
        conversion: r.conversion.toFixed(scale),
        total: r.total.toFixed(scale),
        unitCost: r.unitCost.toFixed(4),
        complete: r.unknown.length === 0,
        missingCosts: r.unknown.map((x) => this.short(items.get(x), x).code),
      },
      versions: versions.map((v) => ({
        id: v.id,
        version: v.version,
        status: v.status,
        createdAt: v.createdAt,
      })),
      can: this.can(org),
    };
  }

  /** Adds a bill, or a new version of the item's bill (the previous one is superseded). */
  async createBom(org: InventoryOrg, actorId: string, input: BomInput) {
    const bom: BillOfMaterialsInput = {
      itemId: input.itemId,
      outputQuantity: input.outputQuantity?.trim() ?? "",
      components: input.components.map((c) => ({
        itemId: c.itemId,
        quantity: c.quantity?.trim() ?? "",
        scrapPercent: c.scrapPercent?.trim() || null,
      })),
      conversion: (input.conversion ?? []).map((c) => ({
        label: c.label?.trim() ?? "",
        accountId: c.accountId,
        amount: c.amount?.trim() ?? "",
      })),
    };
    const errors = bomIssues(bom);
    const items = await this.items([
      bom.itemId,
      ...bom.components.map((c) => c.itemId),
    ]);
    const made = items.get(bom.itemId);
    if (!made || made.status !== "ACTIVE")
      errors.push("Choose an active stock item to make");
    for (const [i, c] of bom.components.entries())
      if (
        c.itemId &&
        c.itemId !== bom.itemId &&
        items.get(c.itemId)?.status !== "ACTIVE"
      )
        errors.push(`Component ${i + 1}: choose an active stock item`);
    const chart = await this.chart(bom.conversion.map((c) => c.accountId));
    for (const [i, c] of bom.conversion.entries()) {
      const a = chart.get(c.accountId);
      if (c.accountId && (!a || !ABSORBED(a)))
        errors.push(
          `Conversion cost ${i + 1}: absorb it from an expense account (such as wages or factory overhead) or a payable`,
        );
    }
    if (errors.length) this.invalid(errors, "INVALID_BOM");
    return this.prisma.$transaction(async (tx) => {
      await holdLock(`bom:${bom.itemId}`);
      const previous = await this.store
        .collection(billsOfMaterials)
        .find({ itemId: bom.itemId }, { sort: { version: -1 }, limit: 1 });
      const version = (previous[0]?.version ?? 0) + 1;
      await this.store
        .collection(billsOfMaterials)
        .updateMany(
          { itemId: bom.itemId, status: "ACTIVE" },
          { $set: { status: "SUPERSEDED", updatedAt: new Date() } },
        );
      const now = new Date();
      const id = (
        await this.store.collection(billsOfMaterials).insertOne({
          orgId: org.id,
          itemId: bom.itemId,
          version,
          outputQuantity: new D(bom.outputQuantity).toFixed(),
          components: bom.components.map((c) => ({
            itemId: c.itemId,
            quantity: new D(c.quantity).toFixed(),
            scrapPercent: c.scrapPercent
              ? new D(c.scrapPercent).toFixed()
              : null,
          })),
          conversion: bom.conversion.map((c) => ({
            label: c.label,
            accountId: c.accountId,
            amount: new D(c.amount).toFixed(),
          })),
          note: input.note?.trim() || null,
          status: "ACTIVE",
          createdById: actorId,
          createdAt: now,
          updatedAt: now,
        })
      ).id;
      await this.audit.append(tx, {
        orgId: org.id,
        actorId,
        action: "bom.created",
        entityType: "bill_of_materials",
        entityId: id,
        data: {
          item: made!.code,
          version,
          components: bom.components.length,
          conversion: bom.conversion.length,
        },
      });
      return { id, version };
    });
  }

  async archiveBom(org: InventoryOrg, actorId: string, id: string) {
    const b = await this.findBom(id);
    if (b.status !== "ACTIVE")
      this.invalid(["Only the active bill can be archived"], "BOM_NOT_ACTIVE");
    await this.prisma.$transaction(async (tx) => {
      await this.store
        .collection(billsOfMaterials)
        .updateOne(
          { id },
          { $set: { status: "ARCHIVED", updatedAt: new Date() } },
        );
      await this.audit.append(tx, {
        orgId: org.id,
        actorId,
        action: "bom.archived",
        entityType: "bill_of_materials",
        entityId: id,
        data: { version: b.version },
      });
    });
    return { id, status: "ARCHIVED" as const };
  }

  // Production orders (INV-014/015)

  private async findOrder(id: string) {
    const o = await this.store.collection(productionOrders).findById(id);
    if (!o)
      throw new NotFoundException({
        error: "NOT_FOUND",
        message: "Production order not found",
      });
    return o;
  }

  private position(o: ProductionOrderDoc) {
    return wipPosition(
      o.events.map((e) => ({
        kind: e.kind,
        itemId: e.itemId,
        quantity: e.quantity,
        value: e.value,
      })),
    );
  }

  async listOrders(org: InventoryOrg, status?: ProductionOrderDoc["status"]) {
    const scale = this.scale(org);
    const orders = await this.store
      .collection(productionOrders)
      .find(status ? { status } : {}, {
        sort: { startDate: -1, createdAt: -1 },
        limit: 500,
      });
    const items = await this.items(orders.map((o) => o.itemId));
    const wip = orders.reduce(
      (s, o) => s.plus(this.position(o).balance),
      new D(0),
    );
    return {
      can: this.can(org),
      inProgress: wip.toFixed(scale),
      orders: orders.map((o) => {
        const p = this.position(o);
        return {
          id: o.id,
          number: o.number,
          status: o.status,
          item: this.short(items.get(o.itemId), o.itemId),
          plannedQuantity: new D(o.plannedQuantity).toFixed(),
          completedQuantity: p.completedQuantity.toFixed(),
          startDate: fromDbDate(o.startDate),
          wip: p.balance.toFixed(scale),
        };
      }),
    };
  }

  async getOrder(org: InventoryOrg, id: string) {
    const scale = this.scale(org);
    const o = await this.findOrder(id);
    const b = await this.findBom(o.bomId);
    const p = this.position(o);
    const items = await this.items([
      o.itemId,
      ...b.components.map((c) => c.itemId),
    ]);
    const chart = await this.chart([
      o.wipAccountId,
      o.varianceAccountId,
      ...b.conversion.map((c) => c.accountId),
    ]);
    const acc = (aid: string) => {
      const a = chart.get(aid);
      return a
        ? { id: a.id, code: a.code, name: a.name }
        : { id: aid, code: "", name: "" };
    };
    const costs = Object.fromEntries(
      [...items.values()].map((i) => [i.id, this.unitCostOf(i)]),
    );
    const eb = this.engineBom(b);
    const planned = new D(o.plannedQuantity).toFixed();
    const expected = bomRollup(eb, costs, planned, scale);
    const conversionApplied = o.events
      .filter((e) => e.kind === "CONVERSION")
      .reduce((s, e) => s.plus(e.quantity ?? 0), new D(0));
    const usage = usageVariances(eb, p, costs, scale);
    return {
      id: o.id,
      number: o.number,
      status: o.status,
      note: o.note,
      startDate: fromDbDate(o.startDate),
      item: this.short(items.get(o.itemId), o.itemId),
      bom: {
        id: b.id,
        version: b.version,
        outputQuantity: new D(b.outputQuantity).toFixed(),
        status: b.status,
      },
      plannedQuantity: planned,
      accounts: {
        wip: acc(o.wipAccountId),
        variance: acc(o.varianceAccountId),
      },
      position: {
        material: p.material.toFixed(scale),
        conversion: p.conversion.toFixed(scale),
        completedQuantity: p.completedQuantity.toFixed(),
        completedValue: p.completedValue.toFixed(scale),
        closedVariance: p.closedVariance.toFixed(scale),
        balance: p.balance.toFixed(scale),
        unitCost: p.completedQuantity.gt(0)
          ? p.completedValue
              .dividedBy(p.completedQuantity)
              .toDecimalPlaces(4)
              .toFixed(4)
          : null,
      },
      expected: {
        material: expected.material.toFixed(scale),
        conversion: expected.conversion.toFixed(scale),
        total: expected.total.toFixed(scale),
        unitCost: expected.unitCost.toFixed(4),
        complete: expected.unknown.length === 0,
      },
      conversionAppliedFor: conversionApplied.toFixed(),
      materials: b.components.map((c, i) => {
        const required = componentRequirement(eb, c, planned);
        const issued = p.issued[c.itemId] ?? new D(0);
        const it = items.get(c.itemId);
        return {
          item: this.short(it, c.itemId),
          required: required.toFixed(),
          issued: issued.toFixed(),
          toIssue: D.max(required.minus(issued), 0).toFixed(),
          onHand: it ? new D(it.onHand).toFixed() : "0",
          usage: {
            allowed: usage[i].allowed.toFixed(),
            quantity: usage[i].quantity.toFixed(),
            value: usage[i].value?.toFixed(scale) ?? null,
          },
        };
      }),
      events: o.events.map((e) => ({
        kind: e.kind,
        date: fromDbDate(e.date),
        item: e.itemId ? this.short(items.get(e.itemId), e.itemId) : null,
        quantity: e.quantity,
        value: new D(e.value).toFixed(scale),
        label: e.label,
        movementId: e.movementId,
      })),
      can: {
        ...this.can(org),
        act: this.can(org).produce && o.status === "OPEN",
      },
    };
  }

  async createOrder(org: InventoryOrg, actorId: string, input: OrderInput) {
    const errors: string[] = [];
    const b = await this.findBom(input.bomId);
    if (b.status !== "ACTIVE")
      errors.push(
        "This bill of materials has been replaced or archived; use the item's current bill",
      );
    const q = input.quantity?.trim() ?? "";
    if (!/^\d{1,12}(\.\d{1,6})?$/.test(q) || new D(q).isZero())
      errors.push("Give the quantity to make, above zero");
    if (input.startDate > todayIso())
      errors.push(
        "Start the order today or earlier; plan later orders when they start",
      );
    const item = (await this.items([b.itemId])).get(b.itemId);
    if (!item || item.status !== "ACTIVE")
      errors.push("The item this bill makes is archived");
    const chart = await this.chart([
      input.wipAccountId,
      input.varianceAccountId,
    ]);
    const wip = chart.get(input.wipAccountId);
    if (!wip || !WIP(wip))
      errors.push(
        "Choose a work-in-progress account: an inventory asset account",
      );
    else if (item && wip.id === item.inventoryAccountId)
      errors.push(
        "Work in progress needs its own account, not the finished item's inventory account",
      );
    const v = chart.get(input.varianceAccountId);
    if (!v || !VARIANCE(v))
      errors.push("Choose the expense account production variances go to");
    if (errors.length) this.invalid(errors);
    return this.prisma.$transaction(async (tx) => {
      const number = `MO-${String(await nextCounter(tx, org.id, "doc:PRODUCTION_ORDER")).padStart(6, "0")}`;
      const now = new Date();
      const id = (
        await this.store.collection(productionOrders).insertOne({
          orgId: org.id,
          number,
          bomId: b.id,
          bomVersion: b.version,
          itemId: b.itemId,
          plannedQuantity: new D(q).toFixed(),
          wipAccountId: input.wipAccountId,
          varianceAccountId: input.varianceAccountId,
          status: "OPEN",
          startDate: toDbDate(input.startDate),
          events: [],
          material: "0",
          conversion: "0",
          completedQuantity: "0",
          completedValue: "0",
          closedVariance: "0",
          note: input.note?.trim() || null,
          createdById: actorId,
          createdAt: now,
          updatedAt: now,
        })
      ).id;
      await this.audit.append(tx, {
        orgId: org.id,
        actorId,
        action: "production_order.created",
        entityType: "production_order",
        entityId: id,
        data: {
          number,
          item: item!.code,
          quantity: new D(q).toFixed(),
          bomVersion: b.version,
        },
      });
      return { id, number };
    });
  }

  /** Runs one step on an open order inside a transaction, then saves its events and totals. */
  private async step(
    org: InventoryOrg,
    actorId: string,
    id: string,
    date: string,
    action: string,
    fn: (
      tx: Tx,
      o: ProductionOrderDoc,
      b: BillOfMaterialsDoc,
    ) => Promise<{
      events: ProductionOrderDoc["events"];
      status?: ProductionOrderDoc["status"];
      data: Record<string, unknown>;
    }>,
  ) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? ""))
      this.invalid(["Use a date like 2026-04-01"]);
    if (date > todayIso())
      this.invalid(["Production cannot be dated in the future"]);
    const scale = this.scale(org);
    await this.prisma.$transaction(async (tx) => {
      await holdLock(`production:${id}`);
      const o = await this.findOrder(id);
      if (o.status !== "OPEN")
        this.invalid(
          [
            `${o.number} is ${o.status.toLowerCase()}; nothing more can be recorded on it`,
          ],
          "ORDER_NOT_OPEN",
        );
      if (date < fromDbDate(o.startDate))
        this.invalid([
          `Date it on or after the order's start, ${fromDbDate(o.startDate)}`,
        ]);
      const b = await this.findBom(o.bomId);
      const r = await fn(tx, o, b);
      const events = [...o.events, ...r.events];
      const p = wipPosition(
        events.map((e) => ({
          kind: e.kind,
          itemId: e.itemId,
          quantity: e.quantity,
          value: e.value,
        })),
      );
      const saved = await this.store.collection(productionOrders).updateOne(
        { id, updatedAt: o.updatedAt },
        {
          $set: {
            events,
            status: r.status ?? o.status,
            material: p.material.toFixed(scale),
            conversion: p.conversion.toFixed(scale),
            completedQuantity: p.completedQuantity.toFixed(),
            completedValue: p.completedValue.toFixed(scale),
            closedVariance: p.closedVariance.toFixed(scale),
            updatedAt: new Date(),
          },
        },
      );
      if (!saved.matched)
        throw new DomainError(
          "ORDER_CHANGED",
          "The order changed while this was being recorded; try again",
          HttpStatus.CONFLICT,
        );
      await this.audit.append(tx, {
        orgId: org.id,
        actorId,
        action,
        entityType: "production_order",
        entityId: id,
        data: {
          number: o.number,
          date,
          ...r.data,
          wipAfter: p.balance.toFixed(scale),
        },
      });
    });
    return this.getOrder(org, id);
  }

  private event(
    actorId: string,
    e: Omit<ProductionOrderDoc["events"][number], "createdById" | "createdAt">,
  ) {
    return { ...e, createdById: actorId, createdAt: new Date() };
  }

  /** Issue materials to work in progress; with no lines, whatever the plan still needs. */
  async issueMaterials(
    org: InventoryOrg,
    actorId: string,
    id: string,
    input: {
      date: string;
      lines?: { itemId: string; quantity: string }[];
      warehouseId?: string | null;
    },
  ) {
    return this.step(
      org,
      actorId,
      id,
      input.date,
      "production_order.materials_issued",
      async (tx, o, b) => {
        const eb = this.engineBom(b);
        const p = this.position(o);
        const lines = input.lines?.length
          ? input.lines.map((l) => ({
              itemId: l.itemId,
              quantity: l.quantity?.trim() ?? "",
            }))
          : b.components
              .map((c) => ({
                itemId: c.itemId,
                quantity: D.max(
                  componentRequirement(eb, c, o.plannedQuantity).minus(
                    p.issued[c.itemId] ?? 0,
                  ),
                  0,
                ).toFixed(),
              }))
              .filter((l) => new D(l.quantity).gt(0));
        if (!lines.length)
          this.invalid(
            [
              "Everything the order needs has been issued; list the extra materials to issue more",
            ],
            "NOTHING_TO_ISSUE",
          );
        const inBom = new Set(b.components.map((c) => c.itemId));
        const errors: string[] = [];
        for (const [i, l] of lines.entries()) {
          if (!inBom.has(l.itemId))
            errors.push(
              `Line ${i + 1}: that item is not in the bill of materials`,
            );
          if (
            !/^\d{1,12}(\.\d{1,6})?$/.test(l.quantity) ||
            new D(l.quantity).isZero()
          )
            errors.push(`Line ${i + 1}: give a quantity above zero`);
        }
        if (errors.length) this.invalid(errors);
        const events: ProductionOrderDoc["events"] = [];
        for (const l of lines) {
          const m = await this.inventory.moveInTx(
            tx,
            org,
            actorId,
            l.itemId,
            {
              kind: "ISSUE",
              date: input.date,
              quantity: l.quantity,
              reference: o.number,
              warehouseId: input.warehouseId ?? null,
            },
            { orderId: o.id, number: o.number, wipAccountId: o.wipAccountId },
          );
          events.push(
            this.event(actorId, {
              kind: "ISSUE",
              date: toDbDate(input.date),
              itemId: l.itemId,
              quantity: new D(l.quantity).toFixed(),
              value: new D(m.value).negated().toFixed(),
              label: `${m.number} issued`,
              movementId: m.movementId,
              entryId: null,
            }),
          );
        }
        return {
          events,
          data: {
            lines: lines.map((l) => ({
              itemId: l.itemId,
              quantity: l.quantity,
            })),
          },
        };
      },
    );
  }

  /** Absorb labour and overhead into work in progress for a quantity (default: the rest of the plan). */
  async applyConversion(
    org: InventoryOrg,
    actorId: string,
    id: string,
    input: { date: string; quantity?: string | null },
  ) {
    const scale = this.scale(org);
    return this.step(
      org,
      actorId,
      id,
      input.date,
      "production_order.conversion_applied",
      async (tx, o, b) => {
        if (!b.conversion.length)
          this.invalid(
            ["The bill of materials has no labour or overhead to apply"],
            "NO_CONVERSION",
          );
        const applied = o.events
          .filter((e) => e.kind === "CONVERSION")
          .reduce((s, e) => s.plus(e.quantity ?? 0), new D(0));
        const q =
          input.quantity?.trim() ||
          D.max(new D(o.plannedQuantity).minus(applied), 0).toFixed();
        if (!/^\d{1,12}(\.\d{1,6})?$/.test(q) || new D(q).isZero())
          this.invalid(
            [
              "Labour and overhead have been applied for the whole plan; give a quantity to apply more",
            ],
            "NOTHING_TO_APPLY",
          );
        const parts = b.conversion
          .map((c) => ({
            ...c,
            value: new D(c.amount)
              .times(q)
              .dividedBy(b.outputQuantity)
              .toDecimalPlaces(scale),
          }))
          .filter((c) => c.value.gt(0));
        const total = parts.reduce((s, c) => s.plus(c.value), new D(0));
        if (total.isZero())
          this.invalid(
            ["That quantity is too small to absorb any cost"],
            "NOTHING_TO_APPLY",
          );
        const label = `${o.number} labour and overhead for ${new D(q).toFixed()}`;
        const entry = await this.journals.postSystemEntry(
          tx,
          org,
          { id: actorId },
          {
            date: input.date,
            source: "INVENTORY",
            memo: label,
            reference: o.number,
            lines: [
              {
                accountId: o.wipAccountId,
                debit: total.toFixed(scale),
                description: label,
              },
              ...parts.map((c) => ({
                accountId: c.accountId,
                credit: c.value.toFixed(scale),
                description: `${o.number} ${c.label} absorbed`,
              })),
            ],
          },
        );
        return {
          events: [
            this.event(actorId, {
              kind: "CONVERSION",
              date: toDbDate(input.date),
              itemId: null,
              quantity: new D(q).toFixed(),
              value: total.toFixed(scale),
              label,
              movementId: null,
              entryId: entry.id,
            }),
          ],
          data: {
            quantity: new D(q).toFixed(),
            value: total.toFixed(scale),
            entryNumber: entry.entryNumber,
          },
        };
      },
    );
  }

  /** Bring finished goods into stock at the cost built up; `final` takes all that is left. */
  async finish(
    org: InventoryOrg,
    actorId: string,
    id: string,
    input: {
      date: string;
      quantity: string;
      final?: boolean;
      warehouseId?: string | null;
      batch?: string | null;
    },
  ) {
    const scale = this.scale(org);
    return this.step(
      org,
      actorId,
      id,
      input.date,
      "production_order.goods_finished",
      async (tx, o) => {
        const p = this.position(o);
        const final = !!input.final;
        const issues = completionIssues(
          p,
          o.plannedQuantity,
          input.quantity,
          final,
        );
        if (issues.length) this.invalid(issues);
        const q = new D(input.quantity.trim());
        const value = completionValue(
          p,
          o.plannedQuantity,
          q.toFixed(),
          final,
          scale,
        );
        if (value.lte(0))
          this.invalid(
            ["Nothing is left in work in progress to finish goods with"],
            "NOTHING_IN_WIP",
          );
        const m = await this.inventory.moveInTx(
          tx,
          org,
          actorId,
          o.itemId,
          {
            kind: "RECEIPT",
            date: input.date,
            quantity: q.toFixed(),
            unitCost: value.dividedBy(q).toDecimalPlaces(4).toFixed(),
            reference: o.number,
            warehouseId: input.warehouseId ?? null,
            batch: input.batch ?? null,
          },
          {
            orderId: o.id,
            number: o.number,
            wipAccountId: o.wipAccountId,
            value: value.toFixed(scale),
          },
        );
        const done =
          final || p.completedQuantity.plus(q).gte(o.plannedQuantity);
        return {
          events: [
            this.event(actorId, {
              kind: "COMPLETION",
              date: toDbDate(input.date),
              itemId: o.itemId,
              quantity: q.toFixed(),
              value: value.toFixed(scale),
              label: `${m.number} finished`,
              movementId: m.movementId,
              entryId: null,
            }),
          ],
          status: done ? "COMPLETED" : undefined,
          data: {
            quantity: q.toFixed(),
            value: value.toFixed(scale),
            final,
            variance: m.variance,
          },
        };
      },
    );
  }

  /** Close an order: what is left in work in progress goes to the production variance account. */
  async close(
    org: InventoryOrg,
    actorId: string,
    id: string,
    input: { date: string; reason: string },
  ) {
    const scale = this.scale(org);
    const reason = input.reason?.trim();
    if (!reason) this.invalid(["Say why the order is being closed"]);
    return this.step(
      org,
      actorId,
      id,
      input.date,
      "production_order.closed",
      async (tx, o) => {
        const p = this.position(o);
        const left = p.balance;
        let entry: { id: string; entryNumber: number } | null = null;
        if (!left.isZero()) {
          const label = `${o.number} closed: ${reason}`;
          const a = left.abs().toFixed(scale);
          entry = await this.journals.postSystemEntry(
            tx,
            org,
            { id: actorId },
            {
              date: input.date,
              source: "INVENTORY",
              memo: label,
              reference: o.number,
              lines: left.gt(0)
                ? [
                    {
                      accountId: o.varianceAccountId,
                      debit: a,
                      description: label,
                    },
                    {
                      accountId: o.wipAccountId,
                      credit: a,
                      description: label,
                    },
                  ]
                : [
                    { accountId: o.wipAccountId, debit: a, description: label },
                    {
                      accountId: o.varianceAccountId,
                      credit: a,
                      description: label,
                    },
                  ],
            },
          );
        }
        return {
          events: [
            this.event(actorId, {
              kind: "CLOSE",
              date: toDbDate(input.date),
              itemId: null,
              quantity: null,
              value: left.toFixed(scale),
              label: `Closed: ${reason}`,
              movementId: null,
              entryId: entry?.id ?? null,
            }),
          ],
          status: "CLOSED",
          data: {
            reason,
            variance: left.toFixed(scale),
            entryNumber: entry?.entryNumber ?? null,
          },
        };
      },
    );
  }

  /** Cancel an order nothing has been recorded on. */
  async cancel(org: InventoryOrg, actorId: string, id: string) {
    await this.prisma.$transaction(async (tx) => {
      await holdLock(`production:${id}`);
      const o = await this.findOrder(id);
      if (o.status !== "OPEN" || o.events.length)
        this.invalid(
          [
            "Only an open order with nothing recorded can be cancelled; close it instead",
          ],
          "CANNOT_CANCEL",
        );
      await this.store
        .collection(productionOrders)
        .updateOne(
          { id },
          { $set: { status: "CANCELLED", updatedAt: new Date() } },
        );
      await this.audit.append(tx, {
        orgId: org.id,
        actorId,
        action: "production_order.cancelled",
        entityType: "production_order",
        entityId: id,
        data: { number: o.number },
      });
    });
    return this.getOrder(org, id);
  }

  /** Accounts the forms offer. */
  async accountChoices() {
    const all = (await this.store
      .collection(accounts)
      .find({ isActive: true }, { sort: { code: 1 } })) as unknown as Acc[];
    const pick = (ok: (a: Acc) => boolean) =>
      all.filter(ok).map((a) => ({ id: a.id, code: a.code, name: a.name }));
    return {
      wip: pick(WIP),
      absorbed: pick(ABSORBED),
      variance: pick(VARIANCE),
    };
  }
}
