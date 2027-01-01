import { defineMigration, ensureCollection } from "@talk2tax/document-db";
import { dataMigrations } from "../collections/data-migrations";

/** Migration files may be Tally XML exports (INTG-015). */
export default defineMigration({
  id: "20270801100000_tally_xml_imports",
  async up(db) {
    await ensureCollection(db, dataMigrations);
  },
});
