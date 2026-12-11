import { defineMigration, ensureCollection } from "@talk2tax/document-db";
import { stockMovements } from "../collections/inventory";

/** Stock movements may be landed costs (INV-009). */
export default defineMigration({
  id: "20270401100000_landed_costs",
  async up(db) {
    await ensureCollection(db, stockMovements);
  },
});
