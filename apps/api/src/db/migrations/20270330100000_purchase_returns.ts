import { defineMigration, ensureCollection } from "@talk2tax/document-db";
import { purchaseReturns } from "../collections/procurement";

/** Goods sent back to vendors (PROC-012). */
export default defineMigration({
  id: "20270330100000_purchase_returns",
  async up(db) {
    await ensureCollection(db, purchaseReturns);
  },
});
