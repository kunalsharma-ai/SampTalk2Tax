import { defineMigration, ensureCollection } from "@talk2tax/document-db";
import { cfoSettings } from "../collections/cfo-settings";

/** The organisation's own virtual CFO thresholds (VCFO-001). */
export default defineMigration({
  id: "20270808100000_cfo_settings",
  async up(db) {
    await ensureCollection(db, cfoSettings);
  },
});
