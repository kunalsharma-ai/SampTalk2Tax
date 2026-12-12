import { defineMigration, ensureCollection } from "@talk2tax/document-db";
import { dataMigrations } from "../collections/data-migrations";

/** Data migrations from other accounting systems (MIGR-001..020). */
export default defineMigration({
  id: "20270423100000_data_migrations",
  async up(db) {
    await ensureCollection(db, dataMigrations);
  },
});
