import { defineMigration, ensureCollection } from "@talk2tax/document-db";
import {
  attendanceRecords,
  payrollInputs,
} from "../collections/payroll-inputs";

/** Commissions, overtime and other variable pay, and imported attendance (PAY-008, PAY-010, PAY-012). */
export default defineMigration({
  id: "20270414100000_payroll_inputs",
  async up(db) {
    await ensureCollection(db, payrollInputs);
    await ensureCollection(db, attendanceRecords);
  },
});
