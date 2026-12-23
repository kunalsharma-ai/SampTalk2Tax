import { defineCollection } from "@talk2tax/document-db";

/** One event on an intercompany loan, posted in both companies' books. */
export interface IcLoanEventDoc {
  id: string;
  kind: "ADVANCE" | "INTEREST" | "REPAYMENT";
  date: Date;
  amount: string;
  lenderEntryId: string;
  borrowerEntryId: string;
  reversedOn: Date | null;
  lenderReversalId: string | null;
  borrowerReversalId: string | null;
  createdById: string;
  createdAt: Date;
}

/**
 * Intercompany funding (TRS-008): a loan from one company of a consolidation group to another.
 * Kept by the organisation that owns the group. Advances, interest charges and repayments are
 * posted in both companies at once and eliminated exactly in the consolidation.
 */
export interface IntercompanyLoanDoc {
  id: string;
  orgId: string;
  groupId: string;
  number: number;
  lenderOrgId: string;
  borrowerOrgId: string;
  currency: string;
  principal: string;
  ratePercent: string;
  startDate: Date;
  maturityDate: Date;
  description: string;
  accounts: {
    lenderLoan: string;
    lenderBank: string;
    lenderIncome: string;
    borrowerLoan: string;
    borrowerBank: string;
    borrowerExpense: string;
  };
  events: IcLoanEventDoc[];
  createdById: string;
  createdAt: Date;
  updatedAt: Date;
}

export const intercompanyLoans = defineCollection<IntercompanyLoanDoc>({
  name: "intercompany_loans",
  scope: "tenant",
  decimals: ["principal", "ratePercent", "events[].amount"],
  schema: {
    bsonType: "object",
    required: [
      "orgId",
      "groupId",
      "number",
      "lenderOrgId",
      "borrowerOrgId",
      "currency",
      "principal",
      "ratePercent",
      "startDate",
      "maturityDate",
      "accounts",
      "events",
      "createdById",
      "createdAt",
    ],
    properties: {
      currency: { bsonType: "string", pattern: "^[A-Z]{3}$" },
      description: { bsonType: "string", maxLength: 200 },
      events: { bsonType: "array", maxItems: 2000 },
    },
  },
  indexes: [
    {
      key: { orgId: 1, groupId: 1, number: 1 },
      name: "org_group_number",
      unique: true,
    },
    { key: { orgId: 1, lenderOrgId: 1 }, name: "org_lender" },
    { key: { orgId: 1, borrowerOrgId: 1 }, name: "org_borrower" },
  ],
});

/** Cash pooling settings for a group (TRS-007): the balance each company keeps and the interest rates. */
export interface CashPoolSettingsDoc {
  id: string;
  orgId: string;
  groupId: string;
  creditRate: string;
  debitRate: string;
  /** Balance to keep, by member organisation id, in that company's currency. */
  targets: Record<string, string>;
  updatedById: string;
  updatedAt: Date;
}

export const cashPoolSettings = defineCollection<CashPoolSettingsDoc>({
  name: "cash_pool_settings",
  scope: "tenant",
  decimals: ["creditRate", "debitRate"],
  schema: {
    bsonType: "object",
    required: [
      "orgId",
      "groupId",
      "creditRate",
      "debitRate",
      "targets",
      "updatedById",
      "updatedAt",
    ],
    properties: { targets: { bsonType: "object" } },
  },
  indexes: [{ key: { orgId: 1, groupId: 1 }, name: "org_group", unique: true }],
});
