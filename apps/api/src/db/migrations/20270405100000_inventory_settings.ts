import { defineMigration, ensureCollection } from "@talk2tax/document-db";
import { inventorySettings } from "../collections/inventory-settings";

/** Inventory defaults set by an industry configuration (INV-021). */
export default defineMigration({
  id: "20270405100000_inventory_settings",
  async up(db) {
    await ensureCollection(db, inventorySettings);
  },
});
