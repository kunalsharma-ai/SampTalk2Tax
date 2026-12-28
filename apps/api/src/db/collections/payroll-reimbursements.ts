import { defineCollection, GuardViolation } from "@talk2tax/document-db";

/**
 * Expense claims paid through a pay run (PAY-009). A claim is INCLUDED in a draft run, POSTED with
 * it (the run's journal moves the claim from reimbursements payable to net salaries payable), PAID
 * when the run's net salaries are paid (the claim is then marked reimbursed), or RELEASED when it
 * is taken out of the run or the run is voided. Only one live entry per claim.
 */
export type PayrollReimbursementStatus =
  "INCLUDED" | "POSTED" | "PAID" | "RELEASED";

export interface PayrollReimbursementDoc {
  id: string;
  orgId: string;
  payRunId: string;
  claimId: string;
  claimNumber: string;
  employeeId: string;
  /** The claim total, in the functional currency. */
  amount: string;
  status: PayrollReimbursementStatus;
  /** The journal that moved the claim into net salaries payable when the run was posted. */
  journalEntryId: string | null;
  /** Its reversal, when the run was voided. */
  voidJournalEntryId: string | null;
  /** The NET_PAY payment that paid it. */
  remittanceId: string | null;
  createdById: string;
  createdAt: Date;
  updatedAt: Date;
}

const NEXT: Record<PayrollReimbursementStatus, PayrollReimbursementStatus[]> = {
  INCLUDED: ["POSTED", "RELEASED"],
  POSTED: ["PAID", "RELEASED"],
  PAID: [],
  RELEASED: [],
};

export const payrollReimbursements = defineCollection<PayrollReimbursementDoc>({
  name: "payroll_reimbursements",
  scope: "tenant",
  schema: {
    bsonType: "object",
    required: [
      "orgId",
      "payRunId",
      "claimId",
      "claimNumber",
      "employeeId",
      "amount",
      "status",
      "createdById",
      "createdAt",
      "updatedAt",
    ],
    properties: {
      status: { enum: ["INCLUDED", "POSTED", "PAID", "RELEASED"] },
      amount: { bsonType: "string" },
      claimNumber: { bsonType: "string", minLength: 1, maxLength: 40 },
    },
  },
  indexes: [
    { key: { orgId: 1, payRunId: 1 }, name: "org_run" },
    {
      key: { orgId: 1, claimId: 1 },
      name: "org_claim_live",
      unique: true,
      partialFilterExpression: {
        status: { $in: ["INCLUDED", "POSTED", "PAID"] },
      },
    },
  ],
  guards: {
    beforeInsert(d) {
      if (
        d.status !== "INCLUDED" ||
        d.journalEntryId !== null ||
        d.remittanceId !== null
      )
        throw new GuardViolation(
          "A claim joins a pay run as included, not yet posted",
        );
    },
    afterUpdate(before, after) {
      if (
        before.status !== after.status &&
        !NEXT[before.status].includes(after.status)
      )
        throw new GuardViolation(
          `A reimbursement cannot go from ${before.status.toLowerCase()} to ${after.status.toLowerCase()}`,
        );
      if (
        before.claimId !== after.claimId ||
        before.payRunId !== after.payRunId ||
        before.amount !== after.amount
      )
        throw new GuardViolation(
          "A reimbursement keeps its claim, run and amount",
        );
      if ((after.status === "PAID") !== (after.remittanceId !== null))
        throw new GuardViolation("A paid reimbursement names the payment");
      if (
        (after.status === "POSTED" || after.status === "PAID") &&
        after.journalEntryId === null
      )
        throw new GuardViolation("A posted reimbursement has its journal");
      if (
        before.journalEntryId !== null &&
        after.journalEntryId !== before.journalEntryId
      )
        throw new GuardViolation("A reimbursement keeps its journal");
    },
    beforeDelete() {
      throw new GuardViolation(
        "Reimbursements through payroll are kept; release one instead",
      );
    },
  },
});
