import { defineCollection } from "@talk2tax/document-db";

/**
 * Variable pay for a month (PAY-008 commissions, PAY-010 overtime) and attendance (PAY-012).
 * - payroll_inputs: one line of variable pay for an employee and month; it is added to that
 *   month's payslip as a one-off earning. Lines from an attendance import carry its id.
 * - attendance_records: one per employee and month: days present, unpaid absence (counted as
 *   loss of pay) and overtime hours, as imported from an attendance system.
 */
export interface PayrollInputDoc {
  id: string;
  orgId: string;
  employeeId: string;
  period: string;
  kind: "COMMISSION" | "OVERTIME" | "INCENTIVE" | "ARREARS";
  description: string;
  hours: string | null;
  rate: string | null;
  base: string | null;
  amount: string;
  /** Counts as wages for PF and ESI (otherwise excluded, like HRA). */
  countsAsWages: boolean;
  source: "MANUAL" | "ATTENDANCE";
  createdById: string;
  createdAt: Date;
}

export interface AttendanceRecordDoc {
  id: string;
  orgId: string;
  employeeId: string;
  period: string;
  daysPresent: string;
  unpaidAbsenceDays: string;
  overtimeHours: string;
  fileName: string | null;
  importedById: string;
  importedAt: Date;
}

export const payrollInputs = defineCollection<PayrollInputDoc>({
  name: "payroll_inputs",
  scope: "tenant",
  schema: {
    bsonType: "object",
    required: [
      "orgId",
      "employeeId",
      "period",
      "kind",
      "description",
      "amount",
      "countsAsWages",
      "source",
      "createdById",
      "createdAt",
    ],
    properties: {
      kind: { enum: ["COMMISSION", "OVERTIME", "INCENTIVE", "ARREARS"] },
      source: { enum: ["MANUAL", "ATTENDANCE"] },
      period: { bsonType: "string", pattern: "^\\d{4}-(0[1-9]|1[0-2])$" },
      description: { bsonType: "string", maxLength: 140 },
    },
  },
  indexes: [
    {
      key: { orgId: 1, period: 1, employeeId: 1 },
      name: "org_period_employee",
    },
  ],
});

export const attendanceRecords = defineCollection<AttendanceRecordDoc>({
  name: "attendance_records",
  scope: "tenant",
  schema: {
    bsonType: "object",
    required: [
      "orgId",
      "employeeId",
      "period",
      "daysPresent",
      "unpaidAbsenceDays",
      "overtimeHours",
      "importedById",
      "importedAt",
    ],
    properties: {
      period: { bsonType: "string", pattern: "^\\d{4}-(0[1-9]|1[0-2])$" },
    },
  },
  indexes: [
    {
      key: { orgId: 1, employeeId: 1, period: 1 },
      name: "org_employee_period",
      unique: true,
    },
  ],
});
