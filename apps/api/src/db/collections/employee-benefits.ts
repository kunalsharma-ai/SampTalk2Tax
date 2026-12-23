import { defineCollection } from "@talk2tax/document-db";

/**
 * Employee benefits accounting (PAY-015). A plan is a gratuity provision, an insurance premium
 * spread over its cover (paid up front: Dr prepaid employee benefits, Cr bank) or a fixed
 * monthly benefit per employee. A month's posting accrues all of them in one journal.
 */
export interface BenefitPlanDoc {
  id: string;
  orgId: string;
  number: number;
  name: string;
  kind: "GRATUITY" | "INSURANCE" | "MONTHLY";
  amount: string | null;
  startMonth: string | null;
  coverMonths: number | null;
  ceiling: string | null;
  employeeIds: string[] | null;
  /** INSURANCE: the premium's payment. */
  paidOn: string | null;
  bankAccountId: string | null;
  paymentJournalEntryId: string | null;
  status: "ACTIVE" | "ENDED";
  endMonth: string | null;
  createdById: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface BenefitPostingDoc {
  id: string;
  orgId: string;
  period: string;
  status: "POSTED" | "VOID";
  lines: {
    planId: string;
    kind: "GRATUITY" | "INSURANCE" | "MONTHLY";
    employeeId: string | null;
    amount: string;
  }[];
  total: string;
  journalEntryId: string;
  voidJournalEntryId: string | null;
  createdById: string;
  createdAt: Date;
  updatedAt: Date;
}

export const benefitPlans = defineCollection<BenefitPlanDoc>({
  name: "benefit_plans",
  scope: "tenant",
  schema: {
    bsonType: "object",
    required: [
      "orgId",
      "number",
      "name",
      "kind",
      "status",
      "createdById",
      "createdAt",
      "updatedAt",
    ],
    properties: {
      kind: { enum: ["GRATUITY", "INSURANCE", "MONTHLY"] },
      status: { enum: ["ACTIVE", "ENDED"] },
    },
  },
  indexes: [{ key: { orgId: 1, number: 1 }, name: "org_number", unique: true }],
});

export const benefitPostings = defineCollection<BenefitPostingDoc>({
  name: "benefit_postings",
  scope: "tenant",
  schema: {
    bsonType: "object",
    required: [
      "orgId",
      "period",
      "status",
      "lines",
      "total",
      "journalEntryId",
      "createdById",
      "createdAt",
      "updatedAt",
    ],
    properties: {
      status: { enum: ["POSTED", "VOID"] },
      lines: { bsonType: "array", maxItems: 20000 },
    },
  },
  indexes: [
    {
      key: { orgId: 1, period: 1 },
      name: "org_period_posted",
      unique: true,
      partialFilterExpression: { status: "POSTED" },
    },
  ],
});
