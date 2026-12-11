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
  createdById: string;
  createdAt: Date;
  updatedAt: Date;
}

export const stockItems = defineCollection<StockItemDoc>({
  name: "stock_items",
  scope: "tenant",
  decimals: ["onHand", "value", "reorderLevel"],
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
  kind: "RECEIPT" | "ISSUE" | "WRITE_OFF" | "ADJUSTMENT";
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
      kind: { enum: ["RECEIPT", "ISSUE", "WRITE_OFF", "ADJUSTMENT"] },
    },
  },
  indexes: [
    { key: { orgId: 1, number: 1 }, name: "org_number", unique: true },
    {
      key: { orgId: 1, itemId: 1, date: 1, createdAt: 1 },
      name: "org_item_date",
    },
    { key: { orgId: 1, date: 1 }, name: "org_date" },
  ],
});
