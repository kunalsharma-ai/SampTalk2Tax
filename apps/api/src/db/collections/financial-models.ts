import { defineCollection } from "@talk2tax/document-db";

/**
 * Three-statement financial models (FPA-005 to FPA-034). A model is a list of versions; a version
 * (its assumptions, opening balance sheet, scenario and note) never changes once saved, so any two
 * versions can be compared and the history of a forecast is kept (FPA-022).
 */
export interface FinancialModelVersion {
  version: number;
  scenario: "BASE" | "UPSIDE" | "DOWNSIDE" | "OTHER";
  note: string;
  assumptions: Record<string, unknown>;
  opening: Record<string, string>;
  /** The date the opening balances were read at, or null when entered by hand. */
  openingAsOf: string | null;
  createdById: string;
  createdAt: Date;
}

export interface FinancialModelDoc {
  id: string;
  orgId: string;
  number: number;
  name: string;
  versions: FinancialModelVersion[];
  createdById: string;
  createdAt: Date;
  updatedAt: Date;
}

export const financialModels = defineCollection<FinancialModelDoc>({
  name: "financial_models",
  scope: "tenant",
  schema: {
    bsonType: "object",
    required: [
      "orgId",
      "number",
      "name",
      "versions",
      "createdById",
      "createdAt",
      "updatedAt",
    ],
    properties: {
      name: { bsonType: "string", maxLength: 120 },
      versions: { bsonType: "array", minItems: 1, maxItems: 200 },
    },
  },
  indexes: [{ key: { orgId: 1, number: 1 }, name: "org_number", unique: true }],
});
