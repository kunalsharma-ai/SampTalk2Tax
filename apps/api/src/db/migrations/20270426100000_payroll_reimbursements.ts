import { defineMigration, ensureCollection } from "@talk2tax/document-db";
import { payrollReimbursements } from "../collections/payroll-reimbursements";

/** Expense claims paid through a pay run (PAY-009). */
export default defineMigration({
  id: "20270426100000_payroll_reimbursements",
  async up(db) {
    await ensureCollection(db, payrollReimbursements);
  },
});
