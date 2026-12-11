import { defineMigration, ensureCollection } from "@talk2tax/document-db";
import { stockMovements } from "../collections/inventory";

/** Stock movements may be customer or vendor returns (INV-006/007). */
export default defineMigration({
  id: "20270402100000_stock_returns",
  async up(db) {
    await ensureCollection(db, stockMovements);
  },
});
