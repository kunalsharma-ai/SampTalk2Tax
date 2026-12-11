import { defineMigration, ensureCollection } from "@talk2tax/document-db";
import {
  purchaseRequisitions,
  requisitionQuotes,
} from "../collections/procurement";

/** Purchase requisitions and vendor quotes (PROC-001..005). */
export default defineMigration({
  id: "20270328100000_purchase_requisitions",
  async up(db) {
    await ensureCollection(db, purchaseRequisitions);
    await ensureCollection(db, requisitionQuotes);
  },
});
