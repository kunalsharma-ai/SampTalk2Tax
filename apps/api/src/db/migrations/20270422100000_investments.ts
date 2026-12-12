import { defineMigration, ensureCollection } from "@talk2tax/document-db";
import { investments } from "../collections/investments";

/** Investment holdings and their trades (TRS-012). */
export default defineMigration({
  id: "20270422100000_investments",
  async up(db) {
    await ensureCollection(db, investments);
  },
});
