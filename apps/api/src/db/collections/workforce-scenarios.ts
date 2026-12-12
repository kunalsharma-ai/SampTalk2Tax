import { defineCollection } from "@talk2tax/document-db";

/** A saved workforce budget simulation (PAY-034): hires, leavers and increments over a horizon, against a budget. */
export interface WorkforceScenarioDoc {
  id: string;
  orgId: string;
  name: string;
  from: string;
  months: number;
  budget: string | null;
  changes: (
    | {
        kind: "HIRE";
        label: string;
        departmentId: string | null;
        monthlyGross: string;
        month: string;
        count: number;
      }
    | { kind: "LEAVER"; employeeId: string; month: string }
    | {
        kind: "INCREMENT";
        percent: string;
        month: string;
        departmentId?: string | null;
      }
  )[];
  createdById: string;
  createdAt: Date;
  updatedAt: Date;
}

export const workforceScenarios = defineCollection<WorkforceScenarioDoc>({
  name: "workforce_scenarios",
  scope: "tenant",
  schema: {
    bsonType: "object",
    required: [
      "orgId",
      "name",
      "from",
      "months",
      "changes",
      "createdById",
      "createdAt",
      "updatedAt",
    ],
    properties: { changes: { bsonType: "array", maxItems: 200 } },
  },
  indexes: [{ key: { orgId: 1, createdAt: -1 }, name: "org_created" }],
});
