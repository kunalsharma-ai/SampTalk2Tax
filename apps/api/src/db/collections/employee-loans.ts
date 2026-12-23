import { defineCollection } from "@talk2tax/document-db";

/**
 * Employee advances and loans (PAY-013, PAY-014). Paying one out posts Dr employee loans and
 * advances, Cr bank. Pay runs recover instalments from net pay (Cr employee loans and advances in
 * the pay run's journal); voiding a run marks its recoveries reversed. Direct repayments post
 * Dr bank, Cr employee loans and advances.
 */
export interface EmployeeLoanDoc {
  id: string;
  orgId: string;
  number: number;
  employeeId: string;
  kind: "ADVANCE" | "LOAN";
  principal: string;
  monthlyInstalment: string;
  firstRecoveryMonth: string;
  issuedOn: string;
  note: string;
  accountId: string;
  bankAccountId: string;
  issueJournalEntryId: string;
  status: "ACTIVE" | "CLOSED" | "VOID";
  recoveries: { payRunId: string; period: string; amount: string; at: Date; reversed: boolean }[];
  repayments: { date: string; amount: string; bankAccountId: string; reference: string; journalEntryId: string; at: Date; reversed: boolean }[];
  voidJournalEntryId: string | null;
  createdById: string;
  createdAt: Date;
  updatedAt: Date;
}

export const employeeLoans = defineCollection<EmployeeLoanDoc>({
  name: "employee_loans",
  scope: "tenant",
  schema: {
    bsonType: "object",
    required: ["orgId", "number", "employeeId", "kind", "principal", "monthlyInstalment", "firstRecoveryMonth", "issuedOn", "accountId", "bankAccountId", "issueJournalEntryId", "status", "recoveries", "repayments", "createdById", "createdAt", "updatedAt"],
    properties: {
      kind: { enum: ["ADVANCE", "LOAN"] },
      status: { enum: ["ACTIVE", "CLOSED", "VOID"] },
      recoveries: { bsonType: "array", maxItems: 600 },
      repayments: { bsonType: "array", maxItems: 600 },
    },
  },
  indexes: [
    { key: { orgId: 1, number: 1 }, name: "org_number", unique: true },
    { key: { orgId: 1, employeeId: 1, status: 1 }, name: "org_employee_status" },
  ],
});
