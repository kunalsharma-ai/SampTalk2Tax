import { defineMigration, ensureCollection } from "@talk2tax/document-db";
import { stockItems } from "../collections/inventory";

/** Stock items carry a costing method: average, FIFO or batch (INV-010/013). */
export default defineMigration({
  id: "20270403100000_cost_layers",
  async up(db) {
    await ensureCollection(db, stockItems);
  },
});
