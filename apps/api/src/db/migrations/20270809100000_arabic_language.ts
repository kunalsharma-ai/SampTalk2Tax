import { defineMigration, ensureCollection } from "@talk2tax/document-db";
import { users } from "../collections/identity";

/** Arabic, the first right-to-left interface language (I18N-012): the users validator accepts it. */
export default defineMigration({
  id: "20270809100000_arabic_language",
  async up(db) {
    await ensureCollection(db, users);
  },
});
