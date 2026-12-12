import { defineMigration, ensureCollection } from "@talk2tax/document-db";
import { timeEntries } from "../collections/time-entries";

/** Time entries for project finance (PROJ-009/010). Cost sheets gain milestones in place. */
export default defineMigration({
  id: "20270408100000_project_finance",
  async up(db) {
    await ensureCollection(db, timeEntries);
  },
});
