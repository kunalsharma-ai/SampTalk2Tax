import { defineCollection } from "@talk2tax/document-db";

/** A facility the bank has granted (TRS-017). */
export interface BankFacilityDoc {
  id: string;
  kind:
    | "OVERDRAFT"
    | "CASH_CREDIT"
    | "TERM_LOAN"
    | "LETTER_OF_CREDIT"
    | "BANK_GUARANTEE"
    | "CARD"
    | "OTHER";
  limit: string;
  drawn: string;
  annualRate: string | null;
  renewalDate: string | null;
}

/**
 * A bank the business works with (TRS-017): its relationship manager, the accounts and loans held
 * there, its facilities and yearly fees. No bank account numbers are kept here: accounts are linked
 * by their ledger account.
 */
export interface BankRelationshipDoc {
  id: string;
  orgId: string;
  name: string;
  branch: string | null;
  managerName: string | null;
  managerEmail: string | null;
  managerPhone: string | null;
  accountIds: string[];
  loanIds: string[];
  facilities: BankFacilityDoc[];
  annualFees: string;
  notes: string | null;
  active: boolean;
  createdById: string;
  createdAt: Date;
  updatedAt: Date;
}

const AMOUNT = "^[0-9]{1,15}(\\.[0-9]{1,2})?$";

export const bankRelationships = defineCollection<BankRelationshipDoc>({
  name: "bank_relationships",
  scope: "tenant",
  schema: {
    bsonType: "object",
    required: [
      "orgId",
      "name",
      "accountIds",
      "loanIds",
      "facilities",
      "annualFees",
      "active",
      "createdById",
      "createdAt",
      "updatedAt",
    ],
    properties: {
      name: { bsonType: "string", minLength: 1, maxLength: 120 },
      branch: { bsonType: ["string", "null"], maxLength: 120 },
      managerName: { bsonType: ["string", "null"], maxLength: 120 },
      managerEmail: { bsonType: ["string", "null"], maxLength: 200 },
      managerPhone: { bsonType: ["string", "null"], maxLength: 40 },
      accountIds: { bsonType: "array", items: { bsonType: "string" } },
      loanIds: { bsonType: "array", items: { bsonType: "string" } },
      facilities: {
        bsonType: "array",
        maxItems: 20,
        items: {
          bsonType: "object",
          required: ["id", "kind", "limit", "drawn"],
          properties: {
            kind: {
              enum: [
                "OVERDRAFT",
                "CASH_CREDIT",
                "TERM_LOAN",
                "LETTER_OF_CREDIT",
                "BANK_GUARANTEE",
                "CARD",
                "OTHER",
              ],
            },
            limit: { bsonType: "string", pattern: AMOUNT },
            drawn: { bsonType: "string", pattern: AMOUNT },
          },
        },
      },
      annualFees: { bsonType: "string", pattern: AMOUNT },
      notes: { bsonType: ["string", "null"], maxLength: 1000 },
      active: { bsonType: "bool" },
    },
  },
  indexes: [
    {
      key: { orgId: 1, name: 1 },
      name: "org_name_unique",
      unique: true,
      collation: { locale: "en", strength: 2 },
    },
  ],
});
