import { defineMigration, ensureCollection } from "@talk2tax/document-db";
import { filingRuns } from "../collections/filing-runs";

/** Filing runs (WFLOW-022). */
export default defineMigration({
  id: "20270429100000_filing_runs",
  async up(db) {
    await ensureCollection(db, filingRuns);
  },
});
