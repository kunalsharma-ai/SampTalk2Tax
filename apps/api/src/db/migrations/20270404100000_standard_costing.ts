import { defineMigration, ensureCollection } from "@talk2tax/document-db";
import { stockItems, stockMovements } from "../collections/inventory";

/** Standard costing (INV-011): items may be costed at standard; movements may be revaluations. */
export default defineMigration({
  id: "20270404100000_standard_costing",
  async up(db) {
    await ensureCollection(db, stockItems);
    await ensureCollection(db, stockMovements);
  },
});
