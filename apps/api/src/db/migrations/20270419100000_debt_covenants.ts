import { defineMigration, ensureCollection } from "@talk2tax/document-db";
import { debtCovenants } from "../collections/debt-covenants";

/** Loan covenants and their recorded tests (TRS-019). */
export default defineMigration({
  id: "20270419100000_debt_covenants",
  async up(db) {
    await ensureCollection(db, debtCovenants);
  },
});
