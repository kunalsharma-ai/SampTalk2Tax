import { defineMigration, ensureCollection } from "@talk2tax/document-db";
import { stockMovements, stockTransfers, warehouses } from "../collections/inventory";

/** Warehouses and stock transfers (INV-004); movements gain a warehouse index. */
export default defineMigration({
  id: "20270331100000_warehouses",
  async up(db) {
    await ensureCollection(db, warehouses);
    await ensureCollection(db, stockTransfers);
    await ensureCollection(db, stockMovements);
  },
});
