import { defineCollection } from "@talk2tax/document-db";

/**
 * Payroll controls (PAY-019 to PAY-032).
 * - payroll_policies: one per organisation: whether pay runs need approval before posting and how
 *   big a change in net pay is flagged.
 * - payroll_allocations: how each employee's pay is split across departments and projects
 *   (PAY-020). Posting a run splits the salary and employer-contribution debits the same way.
 * - payroll_run_records: one per pay run: approvals (each tied to a fingerprint of the payslips
 *   approved, PAY-019) and the allocation used when it was posted, kept for analysis (PAY-021/022).
 */
export interface PayrollPolicyDoc {
  id: string;
  orgId: string;
  requireApproval: boolean;
  netChangeThresholdPercent: string;
  /** Overtime rules (PAY-010); defaults: twice the ordinary rate, 26 days of 8 hours. */
  overtime?: { multiplier: string; hoursPerDay: string; daysPerMonth: string };
  /** Payroll calendar (PAY-004). */
  calendar?: {
    payDay: { kind: "LAST_WORKING_DAY" } | { kind: "DAY_OF_MONTH" | "DAY_OF_NEXT_MONTH"; day: number };
    inputsCutoffDays: number;
    approvalDays: number;
    weekend: number[];
  };
  updatedById: string;
  updatedAt: Date;
}

export interface PayrollSplit {
  departmentId: string | null;
  projectId: string | null;
  percent: string;
}

export interface PayrollAllocationDoc {
  id: string;
  orgId: string;
  employeeId: string;
  splits: PayrollSplit[];
  updatedById: string;
  updatedAt: Date;
}

export interface PayRunApproval {
  approvedById: string;
  /** sha256 of the payslips approved; an approval counts only while the payslips still match. */
  fingerprint: string;
  note: string;
  at: Date;
}

export interface PayrollRunRecordDoc {
  id: string;
  orgId: string;
  payRunId: string;
  approvals: PayRunApproval[];
  /** Employee id -> splits, as used for the posted journal. Null until posted. */
  postedAllocation: Record<string, PayrollSplit[]> | null;
  createdAt: Date;
  updatedAt: Date;
}

export const payrollPolicies = defineCollection<PayrollPolicyDoc>({
  name: "payroll_policies",
  scope: "tenant",
  schema: {
    bsonType: "object",
    required: [
      "orgId",
      "requireApproval",
      "netChangeThresholdPercent",
      "updatedById",
      "updatedAt",
    ],
    properties: {
      requireApproval: { bsonType: "bool" },
      netChangeThresholdPercent: { bsonType: "string" },
    },
  },
  indexes: [{ key: { orgId: 1 }, name: "org", unique: true }],
});

export const payrollAllocations = defineCollection<PayrollAllocationDoc>({
  name: "payroll_allocations",
  scope: "tenant",
  schema: {
    bsonType: "object",
    required: ["orgId", "employeeId", "splits", "updatedById", "updatedAt"],
    properties: { splits: { bsonType: "array", minItems: 1, maxItems: 10 } },
  },
  indexes: [
    { key: { orgId: 1, employeeId: 1 }, name: "org_employee", unique: true },
  ],
});

export const payrollRunRecords = defineCollection<PayrollRunRecordDoc>({
  name: "payroll_run_records",
  scope: "tenant",
  schema: {
    bsonType: "object",
    required: ["orgId", "payRunId", "approvals", "createdAt", "updatedAt"],
    properties: { approvals: { bsonType: "array", maxItems: 100 } },
  },
  indexes: [{ key: { orgId: 1, payRunId: 1 }, name: "org_run", unique: true }],
});
