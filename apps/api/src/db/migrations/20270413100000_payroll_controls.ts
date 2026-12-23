import { defineMigration, ensureCollection } from "@talk2tax/document-db";
import {
  payrollAllocations,
  payrollPolicies,
  payrollRunRecords,
} from "../collections/payroll-controls";

/** Payroll approvals, cost allocation and the per-run record (PAY-019 to PAY-022). */
export default defineMigration({
  id: "20270413100000_payroll_controls",
  async up(db) {
    await ensureCollection(db, payrollPolicies);
    await ensureCollection(db, payrollAllocations);
    await ensureCollection(db, payrollRunRecords);
  },
});
