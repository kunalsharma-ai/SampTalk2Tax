import { defineCollection } from "@talk2tax/document-db";

/** The organisation's treasury settings (TRS-025, TRS-026): one document per organisation. */
export interface TreasuryPolicyDoc {
  id: string;
  orgId: string;
  reserveMonths: number;
  targetDso: number;
  targetDpo: number;
  targetDio: number;
  staleStatementDays: number;
  depositStep: string;
  updatedById: string;
  createdAt: Date;
  updatedAt: Date;
}

export const treasuryPolicies = defineCollection<TreasuryPolicyDoc>({
  name: "treasury_policies",
  scope: "tenant",
  schema: {
    bsonType: "object",
    required: [
      "orgId",
      "reserveMonths",
      "targetDso",
      "targetDpo",
      "targetDio",
      "staleStatementDays",
      "depositStep",
      "updatedById",
      "createdAt",
      "updatedAt",
    ],
    properties: {
      reserveMonths: { bsonType: ["int", "long"], minimum: 1, maximum: 24 },
      targetDso: { bsonType: ["int", "long"], minimum: 0, maximum: 365 },
      targetDpo: { bsonType: ["int", "long"], minimum: 0, maximum: 365 },
      targetDio: { bsonType: ["int", "long"], minimum: 0, maximum: 365 },
      staleStatementDays: {
        bsonType: ["int", "long"],
        minimum: 1,
        maximum: 90,
      },
      depositStep: {
        bsonType: "string",
        pattern: "^[0-9]{1,15}(\\.[0-9]{1,2})?$",
      },
    },
  },
  indexes: [{ key: { orgId: 1 }, name: "org_unique", unique: true }],
});
