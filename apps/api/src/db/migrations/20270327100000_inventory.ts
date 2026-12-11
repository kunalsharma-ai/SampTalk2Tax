import { defineMigration, ensureCollection } from "@talk2tax/document-db";
import { stockItems, stockMovements } from "../collections/inventory";

/** Stock items and their movements (NAV-025, INV-001/002/003/005/008/012). */
export default defineMigration({
  id: "20270327100000_inventory",
  async up(db) {
    await ensureCollection(db, stockItems);
    await ensureCollection(db, stockMovements);
  },
});
