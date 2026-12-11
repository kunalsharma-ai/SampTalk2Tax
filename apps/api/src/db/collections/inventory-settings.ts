import { defineCollection } from "@talk2tax/document-db";

/**
 * Inventory defaults of an organisation (INV-021): how new stock items are costed unless chosen
 * otherwise, and for standard costing the variance account. One per organisation; no record
 * means weighted average. Set by applying an industry configuration.
 */
export interface InventorySettingsDoc {
  id: string;
  orgId: string;
  defaultCostingMethod: "AVERAGE" | "FIFO" | "BATCH" | "STANDARD";
  defaultVarianceAccountId: string | null;
  /** The industry whose configuration set these, if any. */
  industry: string | null;
  updatedById: string;
  createdAt: Date;
  updatedAt: Date;
}

export const inventorySettings = defineCollection<InventorySettingsDoc>({
  name: "inventory_settings",
  scope: "tenant",
  schema: {
    bsonType: "object",
    required: [
      "orgId",
      "defaultCostingMethod",
      "updatedById",
      "createdAt",
      "updatedAt",
    ],
    properties: {
      defaultCostingMethod: { enum: ["AVERAGE", "FIFO", "BATCH", "STANDARD"] },
      updatedById: { bsonType: "string", maxLength: 64 },
      createdAt: { bsonType: "date" },
      updatedAt: { bsonType: "date" },
    },
  },
  indexes: [{ key: { orgId: 1 }, name: "one_per_org", unique: true }],
});
