import { defineCollection } from "@talk2tax/document-db";

/**
 * API usage plans (SUBS-022): calls to the public API with an API key, counted per organisation
 * and month (India time). One row per organisation and month; `count` is the calls let through,
 * `refused` those turned away once the plan's limit was reached. A platform record: the count is
 * taken before the call enters the organisation.
 */
export interface ApiUsageMonthDoc {
  id: string;
  orgId: string;
  month: string;
  count: number;
  refused: number;
  createdAt: Date;
  updatedAt: Date;
}

export const apiUsageMonths = defineCollection<ApiUsageMonthDoc>({
  name: "api_usage_months",
  scope: "global",
  schema: {
    bsonType: "object",
    required: ["orgId", "month", "count", "refused", "createdAt", "updatedAt"],
    properties: {
      orgId: { bsonType: "string", maxLength: 64 },
      month: { bsonType: "string", pattern: "^[0-9]{4}-[0-9]{2}$" },
      count: { bsonType: ["int", "long"], minimum: 0 },
      refused: { bsonType: ["int", "long"], minimum: 0 },
      createdAt: { bsonType: "date" },
      updatedAt: { bsonType: "date" },
    },
  },
  indexes: [
    { key: { orgId: 1, month: 1 }, name: "one_per_month", unique: true },
    { key: { month: 1 }, name: "by_month" },
  ],
});
