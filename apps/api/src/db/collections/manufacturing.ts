import { defineCollection } from "@talk2tax/document-db";

/**
 * Bills of materials (INV-016): what one batch of a finished stock item takes. Editing a bill
 * makes a new version; production orders keep the version they were made from.
 */
export interface BillOfMaterialsDoc {
  id: string;
  orgId: string;
  /** The finished item. */
  itemId: string;
  /** 1, 2, 3 … per item; the latest active one is used for new orders. */
  version: number;
  outputQuantity: string;
  components: {
    itemId: string;
    quantity: string;
    scrapPercent: string | null;
  }[];
  /** Labour and overhead per batch, and the account each is absorbed from. */
  conversion: { label: string; accountId: string; amount: string }[];
  note: string | null;
  status: "ACTIVE" | "SUPERSEDED" | "ARCHIVED";
  createdById: string;
  createdAt: Date;
  updatedAt: Date;
}

export const billsOfMaterials = defineCollection<BillOfMaterialsDoc>({
  name: "bills_of_materials",
  scope: "tenant",
  decimals: ["outputQuantity"],
  schema: {
    bsonType: "object",
    required: [
      "orgId",
      "itemId",
      "version",
      "outputQuantity",
      "components",
      "conversion",
      "status",
      "createdById",
      "createdAt",
      "updatedAt",
    ],
    properties: {
      version: { bsonType: "int", minimum: 1 },
      components: { bsonType: "array", minItems: 1, maxItems: 100 },
      conversion: { bsonType: "array", maxItems: 20 },
      status: { enum: ["ACTIVE", "SUPERSEDED", "ARCHIVED"] },
    },
  },
  indexes: [
    {
      key: { orgId: 1, itemId: 1, version: 1 },
      name: "org_item_version",
      unique: true,
    },
    { key: { orgId: 1, status: 1 }, name: "org_status" },
  ],
});

/**
 * A production order (INV-014/015): making a quantity of a finished item from a bill of
 * materials, with its costs built up in a work-in-progress account. Events are kept in order;
 * the totals are the work-in-progress position after the latest one.
 */
export interface ProductionOrderDoc {
  id: string;
  orgId: string;
  /** MO-000001, per organisation. */
  number: string;
  bomId: string;
  bomVersion: number;
  itemId: string;
  plannedQuantity: string;
  wipAccountId: string;
  /** Where whatever is left in work in progress goes when the order is closed. */
  varianceAccountId: string;
  status: "OPEN" | "COMPLETED" | "CLOSED" | "CANCELLED";
  startDate: Date;
  events: {
    kind: "ISSUE" | "CONVERSION" | "COMPLETION" | "CLOSE";
    date: Date;
    itemId: string | null;
    quantity: string | null;
    value: string;
    label: string;
    movementId: string | null;
    entryId: string | null;
    createdById: string;
    createdAt: Date;
  }[];
  material: string;
  conversion: string;
  completedQuantity: string;
  completedValue: string;
  closedVariance: string;
  note: string | null;
  createdById: string;
  createdAt: Date;
  updatedAt: Date;
}

export const productionOrders = defineCollection<ProductionOrderDoc>({
  name: "production_orders",
  scope: "tenant",
  decimals: [
    "plannedQuantity",
    "material",
    "conversion",
    "completedQuantity",
    "completedValue",
    "closedVariance",
  ],
  schema: {
    bsonType: "object",
    required: [
      "orgId",
      "number",
      "bomId",
      "itemId",
      "plannedQuantity",
      "wipAccountId",
      "varianceAccountId",
      "status",
      "startDate",
      "events",
      "createdById",
      "createdAt",
      "updatedAt",
    ],
    properties: {
      number: { bsonType: "string", pattern: "^MO-[0-9]{6}$" },
      status: { enum: ["OPEN", "COMPLETED", "CLOSED", "CANCELLED"] },
      events: { bsonType: "array" },
    },
  },
  indexes: [
    { key: { orgId: 1, number: 1 }, name: "org_number", unique: true },
    { key: { orgId: 1, status: 1, startDate: -1 }, name: "org_status_start" },
    { key: { orgId: 1, itemId: 1 }, name: "org_item" },
  ],
});
