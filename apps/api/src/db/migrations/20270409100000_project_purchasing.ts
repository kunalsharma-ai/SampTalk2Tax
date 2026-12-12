import { defineMigration, ensureCollection } from "@talk2tax/document-db";
import { jobCostSheets } from "../collections/job-costing";

/** Cost sheets gain linked purchase orders and closures (PROJ-005/019); index the order links. */
export default defineMigration({
  id: "20270409100000_project_purchasing",
  async up(db) {
    await ensureCollection(db, jobCostSheets);
  },
});
