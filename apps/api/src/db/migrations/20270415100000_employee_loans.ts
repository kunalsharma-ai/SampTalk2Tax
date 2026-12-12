import { defineMigration, ensureCollection } from "@talk2tax/document-db";
import { employeeLoans } from "../collections/employee-loans";

/** Employee advances and loans recovered through payroll (PAY-013, PAY-014). */
export default defineMigration({
  id: "20270415100000_employee_loans",
  async up(db) {
    await ensureCollection(db, employeeLoans);
  },
});
