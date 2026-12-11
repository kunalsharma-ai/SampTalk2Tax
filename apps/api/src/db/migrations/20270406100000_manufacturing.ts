import { defineMigration, ensureCollection } from "@talk2tax/document-db";
import {
  billsOfMaterials,
  productionOrders,
} from "../collections/manufacturing";

/** Bills of materials and production orders (INV-014/015/016). */
export default defineMigration({
  id: "20270406100000_manufacturing",
  async up(db) {
    await ensureCollection(db, billsOfMaterials);
    await ensureCollection(db, productionOrders);
  },
});
