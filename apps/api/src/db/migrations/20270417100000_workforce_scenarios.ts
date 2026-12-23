import { defineMigration, ensureCollection } from "@talk2tax/document-db";
import { workforceScenarios } from "../collections/workforce-scenarios";

/** Saved workforce budget simulations (PAY-034). */
export default defineMigration({
  id: "20270417100000_workforce_scenarios",
  async up(db) {
    await ensureCollection(db, workforceScenarios);
  },
});
