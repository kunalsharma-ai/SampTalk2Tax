import { defineMigration, ensureCollection } from "@talk2tax/document-db";
import { procurementPolicies } from "../collections/procurement";

/** Requisition approval hierarchy (PROC-008). */
export default defineMigration({
  id: "20270329100000_procurement_policies",
  async up(db) {
    await ensureCollection(db, procurementPolicies);
  },
});
