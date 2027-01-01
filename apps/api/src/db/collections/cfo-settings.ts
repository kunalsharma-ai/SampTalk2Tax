import { defineCollection } from "@talk2tax/document-db";

/**
 * The organisation's own virtual CFO limits (VCFO-001): one document per organisation. Only the
 * thresholds that were set are stored; the rest use the defaults in the accounting engine.
 */
export interface CfoSettingsDoc {
  id: string;
  orgId: string;
  thresholds: Record<string, number>;
  updatedById: string;
  createdAt: Date;
  updatedAt: Date;
}

export const cfoSettings = defineCollection<CfoSettingsDoc>({
  name: "cfo_settings",
  scope: "tenant",
  schema: {
    bsonType: "object",
    required: ["orgId", "thresholds", "updatedById", "createdAt", "updatedAt"],
    properties: {
      thresholds: { bsonType: "object" },
      updatedById: { bsonType: "string" },
      createdAt: { bsonType: "date" },
      updatedAt: { bsonType: "date" },
    },
  },
  indexes: [{ key: { orgId: 1 }, name: "org_unique", unique: true }],
});
