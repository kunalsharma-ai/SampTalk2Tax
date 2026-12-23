import { defineCollection, GuardViolation } from "@talk2tax/document-db";

/**
 * Reviews of revenue leakage findings (LEAK-001): a person dismissed a finding or marked it
 * recovered, with why, or reopened it. Append-only: the latest review of a key wins, and a finding
 * whose amount grew past the reviewed amount comes back.
 */
export interface RevenueLeakReviewDoc {
  id: string;
  orgId: string;
  key: string;
  category: string;
  action: "DISMISS" | "RECOVERED" | "REOPEN";
  reason: string;
  /** The amount affected when reviewed. */
  affected: string;
  byId: string;
  createdAt: Date;
}

export const revenueLeakReviews = defineCollection<RevenueLeakReviewDoc>({
  name: "revenue_leak_reviews",
  scope: "tenant",
  schema: {
    bsonType: "object",
    required: [
      "orgId",
      "key",
      "category",
      "action",
      "reason",
      "affected",
      "byId",
      "createdAt",
    ],
    properties: {
      key: { bsonType: "string", minLength: 3, maxLength: 300 },
      action: { enum: ["DISMISS", "RECOVERED", "REOPEN"] },
      reason: { bsonType: "string", minLength: 3, maxLength: 500 },
      affected: { bsonType: "string" },
      createdAt: { bsonType: "date" },
    },
  },
  indexes: [
    { key: { orgId: 1, key: 1, createdAt: -1 }, name: "org_key_created" },
  ],
  guards: {
    afterUpdate() {
      throw new GuardViolation("Revenue leakage reviews are kept as recorded");
    },
    beforeDelete() {
      throw new GuardViolation("Revenue leakage reviews are kept as recorded");
    },
  },
});
