import { defineCollection } from "@talk2tax/document-db";

/** One trade, income receipt or price on an investment. Prices post nothing. */
export interface InvestmentEventDoc {
  id: string;
  kind: "BUY" | "SELL" | "INCOME" | "PRICE";
  date: Date;
  units: string | null;
  amount: string | null;
  price: string | null;
  /** SELL: cost of the units sold and the gain (negative = loss), as posted. */
  cost: string | null;
  gain: string | null;
  incomeKind: "DIVIDEND" | "INTEREST" | "OTHER" | null;
  entryId: string | null;
  reversedOn: Date | null;
  reversalEntryId: string | null;
  createdById: string;
  createdAt: Date;
}

/**
 * Investments (TRS-012): mutual funds, shares, bonds, treasury bills and the like, kept at cost
 * with weighted-average cost per unit. Buying posts Dr investment, Cr bank; selling posts the
 * proceeds, the cost of the units sold and the gain or loss; income posts Dr bank, Cr income.
 */
export interface InvestmentDoc {
  id: string;
  orgId: string;
  /** INV-000001, per organisation. */
  number: string;
  name: string;
  kind:
    | "MUTUAL_FUND"
    | "LISTED_SHARE"
    | "BOND"
    | "TREASURY_BILL"
    | "COMMERCIAL_PAPER"
    | "OTHER";
  issuer: string;
  /** ISIN, scheme code or ticker. */
  identifier: string | null;
  maturityDate: Date | null;
  /** Coupon or stated rate, % a year, for reference. */
  couponRate: string | null;
  investmentAccountId: string;
  bankAccountId: string;
  incomeAccountId: string;
  gainAccountId: string;
  events: InvestmentEventDoc[];
  createdById: string;
  createdAt: Date;
  updatedAt: Date;
}

export const investments = defineCollection<InvestmentDoc>({
  name: "investments",
  scope: "tenant",
  decimals: [
    "couponRate",
    "events[].units",
    "events[].amount",
    "events[].price",
    "events[].cost",
    "events[].gain",
  ],
  schema: {
    bsonType: "object",
    required: [
      "orgId",
      "number",
      "name",
      "kind",
      "issuer",
      "investmentAccountId",
      "bankAccountId",
      "incomeAccountId",
      "gainAccountId",
      "events",
      "createdById",
      "createdAt",
    ],
    properties: {
      name: { bsonType: "string", minLength: 1, maxLength: 120 },
      kind: {
        enum: [
          "MUTUAL_FUND",
          "LISTED_SHARE",
          "BOND",
          "TREASURY_BILL",
          "COMMERCIAL_PAPER",
          "OTHER",
        ],
      },
      issuer: { bsonType: "string", maxLength: 120 },
      identifier: { bsonType: ["string", "null"], maxLength: 40 },
      events: { bsonType: "array", maxItems: 5000 },
    },
  },
  indexes: [{ key: { orgId: 1, number: 1 }, name: "org_number", unique: true }],
});
