import { HttpStatus, Injectable, NotFoundException } from "@nestjs/common";
import { hasPermission, type RoleName } from "@talk2tax/security";
import {
  applyStockMovement,
  averageUnitCost,
  batchNumberIssue,
  COSTING_METHODS,
  costingMethodChangeIssues,
  drawFromLayers,
  standardCostIssues,
  standardOutflow,
  standardReceipt,
  standardRevaluation,
  varianceSummary,
  type CostingMethod,
  type LayerDraw,
  D,
  inventoryValuation,
  minorUnits,
  QUANTITY_SCALE,
  stockItemCodeIssue,
  stockMovementIssues,
  type StockMovementKind,
} from "@talk2tax/accounting-engine";
import { isDuplicateKeyError } from "@talk2tax/document-db";
import { AuditService } from "../audit/audit.service";
import { fromDbDate, todayIso, toDbDate } from "../common/dates";
import { DocumentStoreService } from "../common/document-store.service";
import { DomainError } from "../common/errors";
import { PrismaService, type Tx } from "../common/prisma.service";
import { accounts } from "../db/collections/chart";
import { users } from "../db/collections/identity";
import {
  StockItemDoc,
  stockItems,
  StockMovementDoc,
  stockMovements,
  warehouses,
} from "../db/collections/inventory";
import { productionOrders } from "../db/collections/manufacturing";
import { nextCounter } from "../db/counters";
import { inventorySettings } from "../db/collections/inventory-settings";
import { lineSums, postedBetween } from "../db/ledger-queries";
import { holdLock } from "../db/locks";
import { WarehousesService } from "./warehouses.service";
import { CostLayersService } from "./cost-layers.service";
import { JournalsService } from "../journals/journals.service";

export interface InventoryOrg {
  id: string;
  role: RoleName;
  functionalCurrency: string;
}

export interface StockItemInput {
  code: string;
  name: string;
  unit: string;
  inventoryAccountId: string;
  cogsAccountId: string;
  reorderLevel?: string | null;
  /** INV-010/011/013: AVERAGE (default), FIFO, BATCH or STANDARD. */
  costingMethod?: CostingMethod;
  /** STANDARD: the cost of one unit, and the expense account variances go to. */
  standardCost?: string | null;
  varianceAccountId?: string | null;
}

export interface StockItemChange {
  name?: string;
  unit?: string;
  cogsAccountId?: string;
  reorderLevel?: string | null;
  status?: "ACTIVE" | "ARCHIVED";
  /** Only while nothing is on hand. */
  costingMethod?: CostingMethod;
  /** STANDARD: set here only while nothing is on hand; with stock, revise it (a revaluation). */
  standardCost?: string | null;
  varianceAccountId?: string | null;
}

export interface MovementInput {
  kind: StockMovementKind;
  date: string;
  quantity: string;
  unitCost?: string | null;
  /** RECEIPT: where the stock came from (payable, bank, opening equity). WRITE_OFF, ADJUSTMENT: the expense. ISSUE: defaults to the item's cost of sales. */
  counterAccountId?: string | null;
  reference?: string | null;
  note?: string | null;
  /** The warehouse the stock goes into or comes out of (INV-004); none = not in a warehouse. For a count, the quantity counted there. */
  warehouseId?: string | null;
  /** BATCH items: the batch a receipt or found stock comes in as, or the batch taken out. FIFO: an optional label on receipts. */
  batch?: string | null;
  /** INV-017/019: ISSUE and WRITE_OFF charged to a job or project; its cost line carries the project. */
  projectId?: string | null;
}

type Acc = {
  id: string;
  code: string;
  name: string;
  type: string;
  subtype: string | null;
  isPostable: boolean;
  isActive?: boolean;
};
const RULES = {
  inventory: (a: Acc) => a.type === "ASSET" && a.subtype === "INVENTORY",
  cogs: (a: Acc) => a.type === "EXPENSE" && a.subtype === "COST_OF_SALES",
  source: (a: Acc) =>
    (a.type === "ASSET" && ["BANK", "CASH"].includes(a.subtype ?? "")) ||
    a.type === "LIABILITY" ||
    a.type === "EQUITY",
  expense: (a: Acc) => a.type === "EXPENSE",
};
const KIND_LABEL: Record<StockMovementKind, string> = {
  RECEIPT: "Receipt",
  ISSUE: "Issue",
  WRITE_OFF: "Write-off",
  ADJUSTMENT: "Stock count",
};

/** STANDARD items (INV-011): the standard cost and a usable variance account, or the problems. */
type StandardSetup = { standardCost: string | null; varianceAccountId: string | null };

/**
 * Inventory finance (NAV-025, INV-001/002/003/005/008/012). Stock items are valued at weighted
 * average cost by the engine; each movement updates the item and posts its value to the ledger
 * (receipt: Dr inventory, Cr source; issue: Dr cost of sales, Cr inventory; write-off and count
 * differences: against the chosen expense). Movements on an item are kept in date order, because
 * the average depends on it, so a movement cannot be dated before the item's latest one. The
 * latest movement can be reversed. The valuation sets stock value against each inventory
 * account's ledger balance at a date. MongoDB only.
 */
@Injectable()
export class InventoryService {
  constructor(
    private readonly store: DocumentStoreService,
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly journals: JournalsService,
    private readonly warehouses: WarehousesService,
    private readonly costing: CostLayersService,
  ) {}

  private can(org: InventoryOrg) {
    return {
      manageItems: hasPermission(org.role, "accounts.manage"),
      move: hasPermission(org.role, "journals.post"),
    };
  }

  private scale(org: InventoryOrg) {
    return minorUnits(org.functionalCurrency);
  }

  private invalid(issues: string[], code = "INVALID_STOCK"): never {
    throw new DomainError(
      code,
      issues.join("; "),
      HttpStatus.UNPROCESSABLE_ENTITY,
      { issues },
    );
  }

  private async chart(ids: (string | null | undefined)[]) {
    const list = [...new Set(ids.filter((x): x is string => !!x))];
    const rows = list.length
      ? await this.store.collection(accounts).find({ id: { $in: list } })
      : [];
    return new Map(rows.map((a) => [a.id, a as unknown as Acc]));
  }

  private check(
    chart: Map<string, Acc>,
    id: string | null | undefined,
    ok: (a: Acc) => boolean,
    message: string,
    errors: string[],
  ) {
    const a = id ? chart.get(id) : undefined;
    if (!a || !a.isPostable || !ok(a)) errors.push(message);
  }

  private reorder(v: string | null | undefined, errors: string[]) {
    const t = v?.trim();
    if (!t) return null;
    if (!/^\d{1,12}(\.\d{1,3})?$/.test(t)) {
      errors.push("The reorder level must be a quantity like 25");
      return null;
    }
    return new D(t).toFixed();
  }

  private async find(id: string) {
    const i = await this.store.collection(stockItems).findById(id);
    if (!i)
      throw new NotFoundException({
        error: "NOT_FOUND",
        message: "Stock item not found",
      });
    return i;
  }

  async createItem(org: InventoryOrg, actorId: string, input: StockItemInput) {
    const errors: string[] = [];
    const codeIssue = stockItemCodeIssue(input.code ?? "");
    if (codeIssue) errors.push(codeIssue);
    const name = input.name?.trim();
    const unit = input.unit?.trim();
    if (!name) errors.push("Give the item a name");
    if (!unit) errors.push("Give the unit it is counted in, such as pcs or kg");
    const reorderLevel = this.reorder(input.reorderLevel, errors);
    // Without a choice, the organisation's default (set by its industry configuration, INV-021).
    const defaults = input.costingMethod
      ? null
      : await this.store.collection(inventorySettings).findOne({});
    const costingMethod = input.costingMethod ?? defaults?.defaultCostingMethod ?? "AVERAGE";
    if (!(COSTING_METHODS as readonly string[]).includes(costingMethod))
      errors.push("Choose average, FIFO, batch or standard costing");
    const standard = await this.standardSetup(
      costingMethod,
      input.standardCost,
      input.varianceAccountId ?? defaults?.defaultVarianceAccountId,
      this.scale(org),
      errors,
    );
    const chart = await this.chart([
      input.inventoryAccountId,
      input.cogsAccountId,
    ]);
    this.check(
      chart,
      input.inventoryAccountId,
      RULES.inventory,
      "Hold the stock in an inventory asset account",
      errors,
    );
    this.check(
      chart,
      input.cogsAccountId,
      RULES.cogs,
      "Charge stock sold to a cost of sales account",
      errors,
    );
    if (errors.length) this.invalid(errors);
    const code = input.code.trim();
    const now = new Date();
    let id: string;
    try {
      id = (
        await this.store.collection(stockItems).insertOne({
          orgId: org.id,
          code,
          codeKey: code.toUpperCase(),
          name: name!,
          unit: unit!,
          inventoryAccountId: input.inventoryAccountId,
          cogsAccountId: input.cogsAccountId,
          onHand: "0",
          value: "0",
          reorderLevel,
          status: "ACTIVE",
          lastMovementDate: null,
          costingMethod,
          costingSince: null,
          ...standard,
          createdById: actorId,
          createdAt: now,
          updatedAt: now,
        })
      ).id;
    } catch (e) {
      if (isDuplicateKeyError(e))
        throw new DomainError(
          "DUPLICATE_CODE",
          `An item with code ${code} already exists`,
          HttpStatus.CONFLICT,
        );
      throw e;
    }
    await this.log(org.id, actorId, "stock_item.created", "stock_item", id, {
      code,
      name,
      unit,
      inventoryAccountId: input.inventoryAccountId,
      cogsAccountId: input.cogsAccountId,
      reorderLevel,
      costingMethod,
      ...standard,
    });
    return this.getItem(org, id);
  }

  async updateItem(
    org: InventoryOrg,
    actorId: string,
    id: string,
    input: StockItemChange,
  ) {
    const item = await this.find(id);
    const errors: string[] = [];
    const set: Partial<StockItemDoc> = {};
    if (input.name !== undefined) {
      if (!input.name.trim()) errors.push("Give the item a name");
      else set.name = input.name.trim();
    }
    if (input.unit !== undefined) {
      if (!input.unit.trim())
        errors.push("Give the unit it is counted in, such as pcs or kg");
      else set.unit = input.unit.trim();
    }
    if (input.reorderLevel !== undefined)
      set.reorderLevel = this.reorder(input.reorderLevel, errors);
    if (input.cogsAccountId !== undefined) {
      this.check(
        await this.chart([input.cogsAccountId]),
        input.cogsAccountId,
        RULES.cogs,
        "Charge stock sold to a cost of sales account",
        errors,
      );
      set.cogsAccountId = input.cogsAccountId;
    }
    if (
      input.costingMethod !== undefined &&
      input.costingMethod !== this.costing.methodOf(item)
    ) {
      const issues = costingMethodChangeIssues(
        this.costing.methodOf(item),
        input.costingMethod,
        item.onHand,
      );
      if (issues.length) errors.push(...issues);
      else {
        set.costingMethod = input.costingMethod;
        set.costingSince = new Date();
      }
    }
    const method = set.costingMethod ?? this.costing.methodOf(item);
    if (
      method === "STANDARD" &&
      (set.costingMethod === "STANDARD" ||
        input.standardCost !== undefined ||
        input.varianceAccountId !== undefined)
    ) {
      if (
        input.standardCost !== undefined &&
        !new D(item.onHand).isZero() &&
        (input.standardCost ?? "") !== (item.standardCost ?? "")
      )
        errors.push(
          "Stock is on hand: revise the standard cost instead, which revalues it",
        );
      else
        Object.assign(
          set,
          await this.standardSetup(
            method,
            input.standardCost !== undefined ? input.standardCost : item.standardCost,
            input.varianceAccountId !== undefined
              ? input.varianceAccountId
              : item.varianceAccountId,
            this.scale(org),
            errors,
          ),
        );
    }
    if (input.status !== undefined) {
      if (input.status === "ARCHIVED" && !new D(item.onHand).isZero())
        errors.push(
          "Issue, write off or count out the stock on hand before archiving the item",
        );
      set.status = input.status;
    }
    if (errors.length) this.invalid(errors);
    if (!Object.keys(set).length) return this.getItem(org, id);
    await this.store
      .collection(stockItems)
      .updateOne({ id }, { $set: { ...set, updatedAt: new Date() } });
    const before = Object.fromEntries(
      Object.keys(set).map((k) => [k, item[k as keyof StockItemDoc] ?? null]),
    );
    await this.log(org.id, actorId, "stock_item.updated", "stock_item", id, {
      code: item.code,
      before,
      after: set,
    });
    return this.getItem(org, id);
  }

  /** Records one movement and posts its value. */
  async move(
    org: InventoryOrg,
    actorId: string,
    id: string,
    input: MovementInput,
  ) {
    const result = await this.prisma.$transaction((tx) =>
      this.moveInTx(tx, org, actorId, id, input),
    );
    return { ...result, item: await this.getItem(org, id) };
  }

  /**
   * Records a movement inside the caller's transaction. Production orders (INV-014/015) pass
   * `production`: materials are issued to, and finished goods received from, the order's
   * work-in-progress account, and the movement carries the order.
   */
  async moveInTx(
    tx: Tx,
    org: InventoryOrg,
    actorId: string,
    id: string,
    input: MovementInput,
    production?: {
      orderId: string;
      number: string;
      wipAccountId: string;
      /** RECEIPT of finished goods: the exact cost taken out of work in progress. */
      value?: string;
    },
  ) {
    const scale = this.scale(org);
    {
      await holdLock(`stock:${id}`);
      const item = await this.find(id);
      const errors: string[] = [];
      if (item.status !== "ACTIVE")
        this.invalid(
          ["This item is archived; restore it first"],
          "ITEM_ARCHIVED",
        );
      if (input.date > todayIso())
        errors.push("A movement cannot be dated in the future");
      const last = item.lastMovementDate
        ? fromDbDate(item.lastMovementDate)
        : null;
      if (last && input.date < last)
        errors.push(
          `The latest movement on this item is dated ${last}; date this one on or after it, because the average cost depends on the order`,
        );
      // Stock is held in warehouses (INV-004): issues and write-offs take out what the chosen
      // warehouse holds, and a count counts that warehouse; the item's totals follow.
      const wh = await this.warehouses.usable(input.warehouseId);
      const held = await this.warehouses.quantityIn(id, wh?.id ?? null);
      const where = wh ? ` in ${wh.name}` : new D(item.onHand).eq(held) ? "" : " outside any warehouse";
      if ((input.kind === "ISSUE" || input.kind === "WRITE_OFF") && /^\d{1,12}(\.\d+)?$/.test(input.quantity?.trim() ?? "") && new D(input.quantity.trim()).gt(held) && new D(input.quantity.trim()).lte(item.onHand))
        errors.push(`Only ${held.toFixed()} on hand${where}; you cannot take out ${new D(input.quantity.trim()).toFixed()}`);
      const counted = input.kind === "ADJUSTMENT" && /^\d{1,12}(\.\d+)?$/.test(input.quantity?.trim() ?? "") ? new D(input.quantity.trim()) : null;
      if (counted && counted.eq(held) && !new D(item.onHand).eq(held))
        errors.push(`The count matches the quantity on hand${where}: nothing to adjust`);
      const applied = counted ? { ...input, quantity: new D(item.onHand).minus(held).plus(counted).toFixed() } : input;
      errors.push(
        ...stockMovementIssues(item, applied, scale).filter(
          (e) => !(errors.some((x) => x.startsWith("The count matches")) && e.startsWith("The count matches")),
        ),
      );
      if (
        input.kind === "RECEIPT" &&
        input.unitCost?.trim() &&
        new D(input.unitCost.trim()).isZero()
      )
        errors.push("A receipt needs a unit cost above zero");
      const counterId = production
        ? production.wipAccountId
        : input.kind === "ISSUE"
          ? input.counterAccountId || item.cogsAccountId
          : input.counterAccountId;
      const chart = await this.chart([counterId, item.inventoryAccountId]);
      if (production) {
        if (production.wipAccountId === item.inventoryAccountId)
          errors.push(`${item.code} is kept in the work-in-progress account itself; give it its own inventory account`);
        this.check(chart, counterId, RULES.inventory, "The work-in-progress account must be an inventory asset account", errors);
      } else if (input.kind === "RECEIPT")
        this.check(
          chart,
          counterId,
          RULES.source,
          "Say where the stock came from: a payable, accrual, bank or equity account",
          errors,
        );
      else
        this.check(
          chart,
          counterId,
          RULES.expense,
          input.kind === "ISSUE"
            ? "Charge the stock to a cost of sales or other expense account"
            : "Choose the expense account for the difference",
          errors,
        );
      // FIFO and batch items (INV-010/013): stock comes in as a layer and leaves from layers.
      const method = this.costing.methodOf(item);
      const batch = input.batch?.trim() || null;
      const inbound =
        input.kind === "RECEIPT" ||
        (input.kind === "ADJUSTMENT" && !!counted && counted.gt(held));
      if (method === "BATCH" || (batch && method === "FIFO" && inbound)) {
        const bi = batchNumberIssue(batch);
        if (bi) errors.push(bi);
      }
      if (input.projectId) {
        if (production || !(input.kind === "ISSUE" || input.kind === "WRITE_OFF"))
          errors.push("Only issues and write-offs can be charged to a job or project");
        else {
          const p = await this.prisma.dimensionValue.findFirst({ where: { id: input.projectId, orgId: org.id } });
          if (!p || p.type !== "PROJECT") errors.push("Choose a job or project from Departments and projects");
          else if (!p.isActive) errors.push(`${p.code} is no longer active`);
        }
      }
      if (batch && method === "AVERAGE")
        errors.push("This item is costed at average cost; batches are kept only for batch-costed items");
      if (batch && method === "STANDARD")
        errors.push("This item is costed at standard cost; batches are kept only for batch-costed items");
      if (errors.length) this.invalid(errors);

      // Standard items (INV-011): stock moves at the standard cost; a receipt's price difference
      // is a purchase price variance.
      const std = method === "STANDARD" ? new D(item.standardCost ?? "0") : null;
      const r = applyStockMovement(
        item,
        std && input.kind === "ADJUSTMENT" ? { ...applied, unitCost: std.toFixed() } : applied,
        scale,
      );
      let variance: InstanceType<typeof D> | null = null;
      let paidUnitCost: string | null = null;
      if (std) {
        if (input.kind === "RECEIPT") {
          const sr = standardReceipt(r.quantity.toFixed(), input.unitCost!.trim(), std.toFixed(), scale);
          paidUnitCost = new D(input.unitCost!.trim()).toFixed();
          r.value = sr.stock;
          variance = production?.value ? new D(production.value).minus(sr.stock) : sr.variance;
        } else if (r.quantity.lt(0)) {
          r.value = standardOutflow(item, r.quantity.negated().toFixed(), std.toFixed(), scale).negated();
        } else {
          r.value = std.times(r.quantity).toDecimalPlaces(scale);
        }
        r.unitCost = std;
        r.after = {
          onHand: new D(item.onHand).plus(r.quantity),
          value: new D(item.value).plus(r.value),
        };
      }
      if (production?.value && input.kind === "RECEIPT" && !std) {
        // Finished goods carry exactly what left work in progress, not unit cost × quantity.
        r.value = new D(production.value);
        r.after = {
          onHand: new D(item.onHand).plus(r.quantity),
          value: new D(item.value).plus(r.value),
        };
      }
      let draws: LayerDraw[] | null = null;
      if ((method === "FIFO" || method === "BATCH") && r.quantity.lt(0)) {
        const d = drawFromLayers(
          await this.costing.layers(item),
          r.quantity.negated().toFixed(),
          scale,
          method === "BATCH" ? { method: "BATCH", batch: batch! } : { method: "FIFO" },
        );
        if (d.issues.length) this.invalid(d.issues);
        draws = d.draws;
        r.value = d.value.negated();
        r.unitCost = d.value
          .dividedBy(r.quantity.negated())
          .toDecimalPlaces(Math.max(scale, 4));
        r.after = {
          onHand: new D(item.onHand).plus(r.quantity),
          value: new D(item.value).plus(r.value),
        };
      }
      const n = `SM-${String(await nextCounter(tx, org.id, "doc:STOCK_MOVEMENT")).padStart(6, "0")}`;
      const abs = r.value.abs().toFixed(scale);
      const label = production
        ? `${n} ${input.kind === "ISSUE" ? "issued to" : "finished on"} ${production.number}: ${item.code} ${item.name}`
        : `${n} ${KIND_LABEL[input.kind].toLowerCase()}: ${item.code} ${item.name}`;
      let entry: { id: string; entryNumber: number } | null = null;
      if (!r.value.isZero()) {
        const inventorySide = {
          accountId: item.inventoryAccountId,
          description: `${r.quantity.toFixed()} ${item.unit} ${item.code}`,
        };
        const counterSide = {
          accountId: counterId!,
          ...(input.projectId && !production ? { projectId: input.projectId } : {}),
          description: input.reference?.trim()
            ? `${label} (${input.reference.trim()})`
            : label,
        };
        const up = r.value.gt(0);
        const paid = variance ? r.value.plus(variance).toFixed(scale) : abs;
        const varianceLines =
          variance && !variance.isZero()
            ? [
                variance.gt(0)
                  ? { accountId: item.varianceAccountId!, debit: variance.toFixed(scale), description: `${label}: paid above standard` }
                  : { accountId: item.varianceAccountId!, credit: variance.negated().toFixed(scale), description: `${label}: paid below standard` },
              ]
            : [];
        entry = await this.journals.postSystemEntry(
          tx,
          org,
          { id: actorId },
          {
            date: input.date,
            source: "INVENTORY",
            memo: label,
            reference: n,
            lines: up
              ? [
                  { ...inventorySide, debit: abs },
                  ...varianceLines,
                  { ...counterSide, credit: paid },
                ]
              : [
                  { ...counterSide, debit: abs },
                  { ...inventorySide, credit: abs },
                ],
          },
        );
      }
      const after = {
        onHand: r.after.onHand.toFixed(),
        value: r.after.value.toFixed(scale),
      };
      const updated = await this.store
        .collection(stockItems)
        .updateOne(
          { id, updatedAt: item.updatedAt },
          {
            $set: {
              ...after,
              lastMovementDate: toDbDate(input.date),
              updatedAt: new Date(),
            },
          },
        );
      if (!updated.matched)
        throw new DomainError(
          "STOCK_CHANGED",
          "The item changed while this was being recorded; try again",
          HttpStatus.CONFLICT,
        );
      const movementId = (
        await this.store.collection(stockMovements).insertOne({
          orgId: org.id,
          itemId: id,
          number: n,
          kind: input.kind,
          date: toDbDate(input.date),
          quantity: r.quantity.toFixed(),
          unitCost: r.unitCost.toFixed(Math.max(scale, 4)),
          value: r.value.toFixed(scale),
          counted:
            input.kind === "ADJUSTMENT"
              ? new D(input.quantity).toFixed()
              : null,
          onHandAfter: after.onHand,
          valueAfter: after.value,
          counterAccountId: counterId!,
          warehouseId: wh?.id ?? null,
          batch: method === "FIFO" || method === "BATCH" ? batch : null,
          draws,
          variance: variance ? variance.toFixed(scale) : null,
          paidUnitCost,
          reference: input.reference?.trim() || null,
          note: input.note?.trim() || null,
          productionOrderId: production?.orderId ?? null,
          projectId: input.projectId ?? null,
          entryId: entry?.id ?? null,
          reversedAt: null,
          reversedOn: null,
          reversalEntryId: null,
          createdById: actorId,
          createdAt: new Date(),
        })
      ).id;
      await this.audit.append(tx, {
        orgId: org.id,
        actorId,
        action: "stock_movement.posted",
        entityType: "stock_item",
        entityId: id,
        data: {
          number: n,
          movementId,
          kind: input.kind,
          date: input.date,
          quantity: r.quantity.toFixed(),
          value: r.value.toFixed(scale),
          onHandAfter: after.onHand,
          valueAfter: after.value,
          entryNumber: entry?.entryNumber ?? null,
          warehouse: wh?.code ?? null,
          batch: method === "FIFO" || method === "BATCH" ? batch : null,
          draws,
          variance: variance ? variance.toFixed(scale) : null,
        },
      });
      return { movementId, number: n, value: r.value.toFixed(scale), unitCost: r.unitCost.toFixed(Math.max(scale, 4)), variance: variance ? variance.toFixed(scale) : null };
    }
  }

  /** Checks the standard cost and variance account of a standard-costed item (INV-011). */
  private async standardSetup(
    method: string,
    standardCost: string | null | undefined,
    varianceAccountId: string | null | undefined,
    scale: number,
    errors: string[],
  ): Promise<StandardSetup> {
    if (method !== "STANDARD") return { standardCost: null, varianceAccountId: null };
    const issues = standardCostIssues(standardCost, scale);
    errors.push(...issues);
    if (!varianceAccountId)
      errors.push("Choose the expense account purchase price variances go to");
    else
      this.check(
        await this.chart([varianceAccountId]),
        varianceAccountId,
        RULES.expense,
        "Post variances to an expense account",
        errors,
      );
    return {
      standardCost: issues.length ? null : new D(standardCost!.trim()).toFixed(),
      varianceAccountId: varianceAccountId ?? null,
    };
  }

  /**
   * Revises the standard cost of a standard-costed item (INV-011). Stock on hand is revalued to
   * the new standard: a revaluation movement posts the change against the variance account.
   */
  async reviseStandard(
    org: InventoryOrg,
    actorId: string,
    id: string,
    input: { standardCost: string; date: string; reason: string },
  ) {
    const scale = this.scale(org);
    const reason = input.reason?.trim();
    await this.prisma.$transaction(async (tx) => {
      await holdLock(`stock:${id}`);
      const item = await this.find(id);
      if (this.costing.methodOf(item) !== "STANDARD")
        this.invalid(["This item is not costed at standard"], "NOT_STANDARD");
      const errors = standardCostIssues(input.standardCost, scale);
      if (!reason) errors.push("Say why the standard cost is changing");
      if (input.date > todayIso()) errors.push("A revision cannot be dated in the future");
      const last = item.lastMovementDate ? fromDbDate(item.lastMovementDate) : null;
      if (last && input.date < last)
        errors.push(`The latest movement on this item is dated ${last}; date the revision on or after it`);
      if (!errors.length && new D(input.standardCost.trim()).eq(item.standardCost ?? "0"))
        errors.push("That is already the standard cost");
      if (errors.length) this.invalid(errors);
      const to = new D(input.standardCost.trim()).toFixed();
      const from = new D(item.standardCost ?? "0").toFixed();
      const rv = standardRevaluation(item, to, scale);
      let movement: { id: string; number: string } | null = null;
      if (!new D(item.onHand).isZero()) {
        const n = `SM-${String(await nextCounter(tx, org.id, "doc:STOCK_MOVEMENT")).padStart(6, "0")}`;
        const label = `${n} standard cost ${from} to ${to}: ${item.code} ${item.name}`;
        const amt = rv.change.abs().toFixed(scale);
        const entry = rv.change.isZero()
          ? null
          : await this.journals.postSystemEntry(tx, org, { id: actorId }, {
              date: input.date,
              source: "INVENTORY",
              memo: `${label} (${reason})`,
              reference: n,
              lines: rv.change.gt(0)
                ? [
                    { accountId: item.inventoryAccountId, debit: amt, description: `${item.onHand} ${item.unit} ${item.code} revalued` },
                    { accountId: item.varianceAccountId!, credit: amt, description: label },
                  ]
                : [
                    { accountId: item.varianceAccountId!, debit: amt, description: label },
                    { accountId: item.inventoryAccountId, credit: amt, description: `${item.onHand} ${item.unit} ${item.code} revalued` },
                  ],
            });
        const m = await this.store.collection(stockMovements).insertOne({
          orgId: org.id,
          itemId: id,
          number: n,
          kind: "REVALUATION",
          date: toDbDate(input.date),
          quantity: "0",
          unitCost: new D(to).toFixed(Math.max(scale, 4)),
          value: rv.change.toFixed(scale),
          counted: null,
          onHandAfter: new D(item.onHand).toFixed(),
          valueAfter: rv.value.toFixed(scale),
          counterAccountId: item.varianceAccountId!,
          variance: rv.change.negated().toFixed(scale),
          revaluation: { from, to, reason: reason! },
          warehouseId: null,
          reference: null,
          note: reason!,
          entryId: entry?.id ?? null,
          reversedAt: null,
          reversedOn: null,
          reversalEntryId: null,
          createdById: actorId,
          createdAt: new Date(),
        });
        movement = { id: m.id, number: n };
      }
      const updated = await this.store.collection(stockItems).updateOne(
        { id, updatedAt: item.updatedAt },
        {
          $set: {
            standardCost: to,
            value: rv.value.toFixed(scale),
            ...(movement ? { lastMovementDate: toDbDate(input.date) } : {}),
            updatedAt: new Date(),
          },
        },
      );
      if (!updated.matched)
        throw new DomainError("STOCK_CHANGED", "The item changed while this was being recorded; try again", HttpStatus.CONFLICT);
      await this.audit.append(tx, {
        orgId: org.id,
        actorId,
        action: "stock_item.standard_revised",
        entityType: "stock_item",
        entityId: id,
        data: { from, to, reason, date: input.date, change: rv.change.toFixed(scale), movement: movement?.number ?? null },
      });
    });
    return this.getItem(org, id);
  }

  /** Reverses the item's latest movement: the journal is reversed and the item goes back to where it was. */
  async reverseLatest(
    org: InventoryOrg,
    actorId: string,
    id: string,
    input: { date: string; reason: string },
  ) {
    const reason = input.reason?.trim();
    if (!reason) this.invalid(["Say why it is being reversed"]);
    if (input.date > todayIso())
      this.invalid(["A reversal cannot be dated in the future"]);
    await this.prisma.$transaction(async (tx) => {
      await holdLock(`stock:${id}`);
      const item = await this.find(id);
      const live = await this.store
        .collection(stockMovements)
        .find(
          { itemId: id, reversedAt: null },
          { sort: { date: -1, createdAt: -1 }, limit: 2 },
        );
      const m = live[0];
      if (!m)
        this.invalid(["There is no movement to reverse"], "NOTHING_TO_REVERSE");
      if (m.productionOrderId)
        this.invalid(
          ["This movement belongs to a production order; record a return or correction on the order instead"],
          "PRODUCTION_MOVEMENT",
        );
      if (input.date < fromDbDate(m.date))
        this.invalid([`Date the reversal on or after ${fromDbDate(m.date)}`]);
      const back = {
        onHand: new D(item.onHand).minus(m.quantity),
        value: new D(item.value).minus(m.value),
      };
      if (
        back.onHand.lt(0) ||
        (new D(m.quantity).gt(0) &&
          (await this.warehouses.quantityIn(id, m.warehouseId ?? null)).lt(m.quantity))
      )
        this.invalid(
          ["Reversing this would leave less than nothing on hand where it was recorded; move the stock back first"],
          "CANNOT_REVERSE",
        );
      const rev = m.entryId
        ? await this.journals.reverseSystemEntry(
            tx,
            org,
            { id: actorId },
            m.entryId,
            { date: input.date, memo: `Reversal: ${m.number} (${reason})` },
          )
        : null;
      await this.store
        .collection(stockMovements)
        .updateOne(
          { id: m.id },
          {
            $set: {
              reversedAt: new Date(),
              reversedOn: toDbDate(input.date),
              reversalEntryId: rev?.id ?? null,
            },
          },
        );
      const prev = live[1];
      await this.store
        .collection(stockItems)
        .updateOne(
          { id },
          {
            $set: {
              onHand: back.onHand.toFixed(),
              value: back.value.toFixed(this.scale(org)),
              ...(m.kind === "REVALUATION" && m.revaluation
                ? { standardCost: m.revaluation.from }
                : {}),
              lastMovementDate: prev ? prev.date : null,
              updatedAt: new Date(),
            },
          },
        );
      await this.audit.append(tx, {
        orgId: org.id,
        actorId,
        action: "stock_movement.reversed",
        entityType: "stock_item",
        entityId: id,
        data: {
          number: m.number,
          kind: m.kind,
          reason,
          date: input.date,
          reversalEntryId: rev?.id ?? null,
        },
      });
    });
    return this.getItem(org, id);
  }

  async list(org: InventoryOrg, opts: { includeArchived?: boolean } = {}) {
    const scale = this.scale(org);
    const rows = await this.store
      .collection(stockItems)
      .find(opts.includeArchived ? {} : { status: "ACTIVE" }, {
        sort: { name: 1 },
      });
    const items = rows.map((i) => this.summary(i, scale));
    return {
      items,
      totals: {
        value: items.reduce((s, i) => s.plus(i.value), new D(0)).toFixed(scale),
        count: items.length,
        belowReorder: items.filter((i) => i.belowReorder).length,
      },
      can: this.can(org),
    };
  }

  private summary(i: StockItemDoc, scale: number) {
    return {
      id: i.id,
      code: i.code,
      name: i.name,
      unit: i.unit,
      onHand: new D(i.onHand).toFixed(),
      value: new D(i.value).toFixed(scale),
      averageCost: averageUnitCost(i, scale).toFixed(Math.max(scale, 4)),
      reorderLevel: i.reorderLevel,
      belowReorder:
        i.reorderLevel != null && new D(i.onHand).lte(i.reorderLevel),
      status: i.status,
      costingMethod: this.costing.methodOf(i),
      standardCost: i.standardCost ?? null,
      varianceAccountId: i.varianceAccountId ?? null,
      inventoryAccountId: i.inventoryAccountId,
      cogsAccountId: i.cogsAccountId,
      lastMovementDate: i.lastMovementDate
        ? fromDbDate(i.lastMovementDate)
        : null,
    };
  }

  async getItem(org: InventoryOrg, id: string) {
    const scale = this.scale(org);
    const i = await this.find(id);
    const moves = await this.store
      .collection(stockMovements)
      .find({ itemId: id }, { sort: { date: 1, createdAt: 1 } });
    const chart = await this.chart([
      i.inventoryAccountId,
      i.cogsAccountId,
      i.varianceAccountId,
      ...moves.map((m) => m.counterAccountId),
    ]);
    const names = await this.names(moves.map((m) => m.createdById));
    const acc = (aid: string) => {
      const a = chart.get(aid);
      return a
        ? { id: a.id, code: a.code, name: a.name }
        : { id: aid, code: "", name: "" };
    };
    const latest = moves.filter((m) => !m.reversedAt).at(-1);
    const byWarehouse = await this.warehouses.forItem(org, i);
    const whNames = new Map(
      (await this.store.collection(warehouses).find({})).map((w) => [w.id, w.name]),
    );
    const costing = await this.costing.describe(i, scale);
    const numbers = new Map(moves.map((m) => [m.id, m.number]));
    return {
      warehouses: byWarehouse.stock,
      transfers: byWarehouse.transfers,
      ...this.summary(i, scale),
      ...costing,
      can: this.can(org),
      accounts: {
        inventory: acc(i.inventoryAccountId),
        cogs: acc(i.cogsAccountId),
        variance: i.varianceAccountId ? acc(i.varianceAccountId) : null,
      },
      /** STANDARD items (INV-011): purchase price variances posted, adverse and favourable. */
      variances: varianceSummary(
        moves
          .filter((m) => !m.reversedAt && m.variance != null)
          .map((m) => ({ date: fromDbDate(m.date), kind: m.kind, amount: m.variance! })),
        scale,
      ),
      movements: moves.map((m) => ({
        ...this.movement(m, scale, acc, names, latest?.id === m.id),
        warehouse: m.warehouseId ? (whNames.get(m.warehouseId) ?? null) : null,
        drawnFrom: (m.draws ?? []).map((d) => ({
          ...d,
          number: numbers.get(d.layerId) ?? "",
        })),
      })),
    };
  }

  private movement(
    m: StockMovementDoc,
    scale: number,
    acc: (id: string) => { id: string; code: string; name: string },
    names: Map<string, string>,
    isLatest: boolean,
  ) {
    return {
      id: m.id,
      number: m.number,
      kind: m.kind,
      date: fromDbDate(m.date),
      quantity: new D(m.quantity).toFixed(),
      unitCost: m.unitCost,
      value: new D(m.value).toFixed(scale),
      counted: m.counted,
      onHandAfter: new D(m.onHandAfter).toFixed(),
      valueAfter: new D(m.valueAfter).toFixed(scale),
      counterAccount: acc(m.counterAccountId),
      reference: m.reference,
      note: m.note,
      entryId: m.entryId,
      reversed: !!m.reversedAt,
      reversedOn: m.reversedOn ? fromDbDate(m.reversedOn) : null,
      reversalEntryId: m.reversalEntryId,
      by: names.get(m.createdById) ?? null,
      /** The issue or receipt a return is made against (INV-006/007). */
      returnOf: m.returnOf ?? null,
      /** FIFO and batch items (INV-010/013). */
      batch: m.batch ?? null,
      draws: m.draws ?? null,
      /** STANDARD items (INV-011). */
      variance: m.variance ?? null,
      paidUnitCost: m.paidUnitCost ?? null,
      revaluation: m.revaluation ?? null,
      /** INV-014..019: the production order or job/project the movement belongs to. */
      productionOrderId: m.productionOrderId ?? null,
      projectId: m.projectId ?? null,
      canReverse: isLatest && !m.reversedAt && !m.productionOrderId,
    };
  }

  /**
   * Stock value at a date by item and by inventory account, against the ledger. A movement counts
   * when it is dated on or before the date and was not reversed by then, the same rule the ledger
   * follows for the movement's entry and its reversal.
   */
  async valuation(org: InventoryOrg, asOf = todayIso()) {
    const scale = this.scale(org);
    const items = await this.store
      .collection(stockItems)
      .find({}, { sort: { name: 1 } });
    const at = toDbDate(asOf);
    const moves = await this.store
      .collection(stockMovements)
      .find({ date: { $lte: at } });
    const pos = new Map<
      string,
      { onHand: InstanceType<typeof D>; value: InstanceType<typeof D> }
    >();
    for (const m of moves) {
      if (m.reversedOn && m.reversedOn <= at) continue;
      const p = pos.get(m.itemId) ?? { onHand: new D(0), value: new D(0) };
      pos.set(m.itemId, {
        onHand: p.onHand.plus(m.quantity),
        value: p.value.plus(m.value),
      });
    }
    // Work in progress on production orders (INV-015) sits in inventory accounts too.
    const wip = new Map<string, string>();
    for (const o of await this.store.collection(productionOrders).find({})) {
      let bal = new D(wip.get(o.wipAccountId) ?? "0");
      for (const e of o.events) {
        if (e.date > at) continue;
        bal = e.kind === "ISSUE" || e.kind === "CONVERSION" ? bal.plus(e.value) : bal.minus(e.value);
      }
      if (!bal.isZero() || wip.has(o.wipAccountId)) wip.set(o.wipAccountId, bal.toFixed(scale));
    }
    const chartRows = (await this.store
      .collection(accounts)
      .find(
        { type: "ASSET", subtype: "INVENTORY" },
        { sort: { code: 1 } },
      )) as unknown as Acc[];
    const accountIds = [
      ...new Set([
        ...chartRows.map((a) => a.id),
        ...items.map((i) => i.inventoryAccountId),
      ]),
    ];
    const sums = accountIds.length
      ? await lineSums(this.store, org.id, {
          entry: postedBetween(null, at),
          line: { accountId: { $in: accountIds } },
          by: { accountId: "lines.accountId" },
        })
      : [];
    const ledger = new Map<string, string>(accountIds.map((aid) => [aid, "0"]));
    for (const s of sums)
      if (ledger.has(s.key.accountId as string))
        ledger.set(
          s.key.accountId as string,
          new D(s.debit).minus(s.credit).toFixed(scale),
        );
    const v = inventoryValuation(
      items
        .map((i) => ({
          id: i.id,
          code: i.code,
          name: i.name,
          inventoryAccountId: i.inventoryAccountId,
          onHand: (pos.get(i.id)?.onHand ?? new D(0)).toFixed(),
          value: (pos.get(i.id)?.value ?? new D(0)).toFixed(scale),
          reorderLevel: i.reorderLevel,
          status: i.status,
        }))
        .filter(
          (i) =>
            i.status === "ACTIVE" ||
            !new D(i.onHand).isZero() ||
            !new D(i.value).isZero(),
        ),
      ledger,
      scale,
      wip,
    );
    const chart = await this.chart(accountIds);
    return {
      asOf,
      ...v,
      accounts: v.accounts.map((a) => {
        const c = chart.get(a.accountId);
        return { ...a, code: c?.code ?? "", name: c?.name ?? "" };
      }),
      workInProgress: [...wip.values()].reduce((t, x) => t.plus(x), new D(0)).toFixed(scale),
      quantityScale: QUANTITY_SCALE,
    };
  }

  /** Accounts that fit each role, for the forms. */
  async accountChoices() {
    const rows = (await this.store
      .collection(accounts)
      .find(
        { isPostable: true, isActive: true },
        { sort: { code: 1 } },
      )) as unknown as Acc[];
    const pick = (ok: (a: Acc) => boolean) =>
      rows
        .filter(ok)
        .map((a) => ({
          id: a.id,
          code: a.code,
          name: a.name,
          type: a.type,
          subtype: a.subtype,
        }));
    const settings = await this.store.collection(inventorySettings).findOne({});
    return {
      /** New items' defaults (INV-021). */
      defaults: {
        costingMethod: settings?.defaultCostingMethod ?? "AVERAGE",
        varianceAccountId: settings?.defaultVarianceAccountId ?? null,
      },
      inventory: pick(RULES.inventory),
      cogs: pick(RULES.cogs),
      source: pick(RULES.source),
      expense: pick(RULES.expense),
    };
  }

  private async names(ids: string[]) {
    const unique = [...new Set(ids)];
    const rows = unique.length
      ? await this.store.collection(users).find({ id: { $in: unique } })
      : [];
    return new Map(rows.map((u) => [u.id, u.name]));
  }

  private log(
    orgId: string,
    actorId: string,
    action: string,
    entityType: string,
    entityId: string,
    data: Record<string, unknown>,
  ) {
    return this.prisma.$transaction((tx) =>
      this.audit.append(tx, {
        orgId,
        actorId,
        action,
        entityType,
        entityId,
        data,
      }),
    );
  }
}
