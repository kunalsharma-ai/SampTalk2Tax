import { defineMigration, ensureCollection } from "@talk2tax/document-db";
import { jobCostSheets } from "../collections/job-costing";

/** Cost sheets for jobs, services, projects and contracts (INV-017 to INV-020). */
export default defineMigration({
  id: "20270407100000_job_costing",
  async up(db) {
    await ensureCollection(db, jobCostSheets);
  },
});
