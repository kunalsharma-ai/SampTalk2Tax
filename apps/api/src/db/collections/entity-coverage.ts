import { defineCollection } from "@talk2tax/document-db";

/**
 * Multi-entity add-ons (SUBS-021). The price of an extra entity, set by Talk2Tax (one row), and
 * which organisations another organisation's subscription covers. Both are platform records:
 * the sign-in check reads the cover of whichever organisation a request is for.
 */
export interface EntityPricingDoc {
  id: string;
  key: "ENTITY";
  prices: Record<string, { monthly: string; annual: string }>;
  isActive: boolean;
  maxEntities: number;
  updatedById: string;
  createdAt: Date;
  updatedAt: Date;
}

export const entityPricing = defineCollection<EntityPricingDoc>({
  name: "entity_pricing",
  scope: "global",
  schema: {
    bsonType: "object",
    required: [
      "key",
      "prices",
      "isActive",
      "maxEntities",
      "updatedById",
      "createdAt",
      "updatedAt",
    ],
    properties: {
      key: { enum: ["ENTITY"] },
      prices: { bsonType: "object" },
      isActive: { bsonType: "bool" },
      maxEntities: { bsonType: "int", minimum: 1, maximum: 200 },
      updatedById: { bsonType: "string", maxLength: 64 },
      createdAt: { bsonType: "date" },
      updatedAt: { bsonType: "date" },
    },
  },
  indexes: [{ key: { key: 1 }, name: "one_price", unique: true }],
});

export interface EntityCoverageDoc {
  id: string;
  /** The organisation whose subscription pays. */
  parentOrgId: string;
  /** The organisation covered. */
  orgId: string;
  addedById: string;
  createdAt: Date;
}

export const entityCoverage = defineCollection<EntityCoverageDoc>({
  name: "entity_coverage",
  scope: "global",
  schema: {
    bsonType: "object",
    required: ["parentOrgId", "orgId", "addedById", "createdAt"],
    properties: {
      parentOrgId: { bsonType: "string", maxLength: 64 },
      orgId: { bsonType: "string", maxLength: 64 },
      addedById: { bsonType: "string", maxLength: 64 },
      createdAt: { bsonType: "date" },
    },
  },
  indexes: [
    { key: { orgId: 1 }, name: "covered_once", unique: true },
    { key: { parentOrgId: 1, createdAt: 1 }, name: "by_parent" },
  ],
});
