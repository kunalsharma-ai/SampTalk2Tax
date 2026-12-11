import { defineCollection } from "@talk2tax/document-db";

/**
 * Inventory finance (NAV-025, INV-001/002/003/005/008/012): stock items valued at weighted
 * average cost. The item holds the running position (quantity on hand and its value); each
 * movement records the change and the journal entry that posted it, so the item can be replayed
 * from its movements and set against its inventory account.
 */
export interface StockItemDoc {
  id: string;
  orgId: string;
  /** The SKU, unique per organisation (case-insensitive through codeKey). */
  code: string;
  codeKey: string;
  name: string;
  /** Unit of measure, such as pcs, kg or litre. */
  unit: string;
  inventoryAccountId: string;
  cogsAccountId: string;
  onHand: string;
  value: string;
  /** Warn when on hand falls to this quantity. */
  reorderLevel: string | null;
  status: "ACTIVE" | "ARCHIVED";
  /** Date of the latest movement: a new one may not be dated before it (the average depends on order). */
  lastMovementDate: Date | null;
  /** INV-010/013: AVERAGE (weighted average, the default when missing), FIFO or BATCH. */
  costingMethod?: "AVERAGE" | "FIFO" | "BATCH" | "STANDARD";
  /** STANDARD (INV-011): the cost of one unit the stock is carried at. */
  standardCost?: string | null;
  /** STANDARD: the expense account purchase price variances go to. */
  varianceAccountId?: string | null;
  /** When the costing method last changed (nothing was on hand then): cost layers start after it. */
  costingSince?: Date | null;
  createdById: string;
  createdAt: Date;
  updatedAt: Date;
}

export const stockItems = defineCollection<StockItemDoc>({
  name: "stock_items",
  scope: "tenant",
  decimals: ["onHand", "value", "reorderLevel", "standardCost"],
  schema: {
    bsonType: "object",
    required: [
      "orgId",
      "code",
      "codeKey",
      "name",
      "unit",
      "inventoryAccountId",
      "cogsAccountId",
      "onHand",
      "value",
      "status",
      "createdById",
      "createdAt",
      "updatedAt",
    ],
    properties: {
      code: { bsonType: "string", minLength: 1, maxLength: 40 },
      name: { bsonType: "string", minLength: 1, maxLength: 200 },
      unit: { bsonType: "string", minLength: 1, maxLength: 20 },
      status: { enum: ["ACTIVE", "ARCHIVED"] },
      costingMethod: { enum: ["AVERAGE", "FIFO", "BATCH", "STANDARD"] },
    },
  },
  indexes: [
    { key: { orgId: 1, codeKey: 1 }, name: "org_code", unique: true },
    { key: { orgId: 1, status: 1, name: 1 }, name: "org_status_name" },
  ],
});

/** One change to an item's stock, posted to the ledger. Reversing marks it reversed. */
export interface StockMovementDoc {
  id: string;
  orgId: string;
  itemId: string;
  /** SM-000001, per organisation. */
  number: string;
  /** LANDED_COST (INV-009): freight, duty and the like added to a receipt's stock; no quantity. */
  /** REVALUATION (INV-011): a new standard cost applied to the stock on hand; no quantity. */
  kind: "RECEIPT" | "ISSUE" | "WRITE_OFF" | "ADJUSTMENT" | "LANDED_COST" | "CUSTOMER_RETURN" | "VENDOR_RETURN" | "REVALUATION";
  /** CUSTOMER_RETURN, VENDOR_RETURN (INV-006/007): the issue or receipt the goods are returned against. */
  returnOf?: string | null;
  date: Date;
  /** Signed: more stock is positive. */
  quantity: string;
  unitCost: string;
  /** Signed value posted. */
  value: string;
  /** ADJUSTMENT: the quantity counted. */
  counted: string | null;
  onHandAfter: string;
  valueAfter: string;
  /** LANDED_COST: the batch (LC-000001), the receipt it adds to and how its share was split. */
  landedCost?: {
    batch: string;
    receiptId: string;
    receiptNumber: string;
    basis: "VALUE" | "QUANTITY";
    share: string;
    toCostOfSales: string;
    description: string;
  } | null;
  /** The warehouse the stock went into or came out of (INV-004); null = not in a warehouse. */
  warehouseId?: string | null;
  /** FIFO and BATCH items (INV-010/013): the batch (lot) stock came in as, or was taken from. */
  batch?: string | null;
  /** FIFO and BATCH items: the cost layers (receipts) a movement taking stock out drew on. */
  draws?: { layerId: string; quantity: string; value: string }[] | null;
  /** STANDARD items (INV-011): purchase price variance posted with the movement; positive = Dr (adverse). */
  variance?: string | null;
  /** STANDARD receipts: the unit cost actually paid (unitCost is the standard). */
  paidUnitCost?: string | null;
  /** REVALUATION: the standard cost before and after, and why it changed. */
  revaluation?: { from: string; to: string; reason: string } | null;
  /** INV-014/015: the production order this issue (materials) or receipt (finished goods) belongs to. */
  productionOrderId?: string | null;
  /** INV-017/019: the job or project (PROJECT dimension value) an issue or write-off was charged to. */
  projectId?: string | null;
  /** The other side of the entry: source of a receipt, cost of sales, write-off or count difference. */
  counterAccountId: string;
  reference: string | null;
  note: string | null;
  /** Null when the movement has no value to post (a tiny issue that rounds to nothing). */
  entryId: string | null;
  reversedAt: Date | null;
  /** The date of the reversal entry. */
  reversedOn: Date | null;
  reversalEntryId: string | null;
  createdById: string;
  createdAt: Date;
}

export const stockMovements = defineCollection<StockMovementDoc>({
  name: "stock_movements",
  scope: "tenant",
  decimals: [
    "quantity",
    "unitCost",
    "value",
    "counted",
    "onHandAfter",
    "valueAfter",
    "variance",
  ],
  schema: {
    bsonType: "object",
    required: [
      "orgId",
      "itemId",
      "number",
      "kind",
      "date",
      "quantity",
      "unitCost",
      "value",
      "onHandAfter",
      "valueAfter",
      "counterAccountId",
      "createdById",
      "createdAt",
    ],
    properties: {
      number: { bsonType: "string", pattern: "^SM-[0-9]{6}$" },
      kind: { enum: ["RECEIPT", "ISSUE", "WRITE_OFF", "ADJUSTMENT", "LANDED_COST", "CUSTOMER_RETURN", "VENDOR_RETURN", "REVALUATION"] },
    },
  },
  indexes: [
    { key: { orgId: 1, number: 1 }, name: "org_number", unique: true },
    {
      key: { orgId: 1, itemId: 1, date: 1, createdAt: 1 },
      name: "org_item_date",
    },
    { key: { orgId: 1, date: 1 }, name: "org_date" },
    { key: { orgId: 1, warehouseId: 1, itemId: 1 }, name: "org_warehouse_item" },
  ],
});

/** A place stock is held (INV-004). */
export interface WarehouseDoc {
  id: string;
  orgId: string;
  code: string;
  codeKey: string;
  name: string;
  address: string | null;
  status: "ACTIVE" | "ARCHIVED";
  createdById: string;
  createdAt: Date;
  updatedAt: Date;
}

export const warehouses = defineCollection<WarehouseDoc>({
  name: "warehouses",
  scope: "tenant",
  schema: {
    bsonType: "object",
    required: ["orgId", "code", "codeKey", "name", "status", "createdById", "createdAt", "updatedAt"],
    properties: {
      code: { bsonType: "string", minLength: 1, maxLength: 40 },
      name: { bsonType: "string", minLength: 1, maxLength: 200 },
      status: { enum: ["ACTIVE", "ARCHIVED"] },
    },
  },
  indexes: [{ key: { orgId: 1, codeKey: 1 }, name: "org_code", unique: true }],
});

/** Stock moved between warehouses: no value changes, so nothing posts to the ledger. */
export interface StockTransferDoc {
  id: string;
  orgId: string;
  /** ST-000001, per organisation. */
  number: string;
  itemId: string;
  /** Null: stock that was not in a warehouse. */
  fromWarehouseId: string | null;
  toWarehouseId: string;
  quantity: string;
  date: Date;
  note: string | null;
  cancelledAt: Date | null;
  cancelReason: string | null;
  createdById: string;
  createdAt: Date;
}

export const stockTransfers = defineCollection<StockTransferDoc>({
  name: "stock_transfers",
  scope: "tenant",
  decimals: ["quantity"],
  schema: {
    bsonType: "object",
    required: ["orgId", "number", "itemId", "toWarehouseId", "quantity", "date", "createdById", "createdAt"],
    properties: { number: { bsonType: "string", pattern: "^ST-[0-9]{6}$" } },
  },
  indexes: [
    { key: { orgId: 1, number: 1 }, name: "org_number", unique: true },
    { key: { orgId: 1, itemId: 1, date: 1 }, name: "org_item_date" },
  ],
});
