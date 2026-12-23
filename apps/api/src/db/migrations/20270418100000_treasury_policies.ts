import { defineMigration, ensureCollection } from "@talk2tax/document-db";
import { treasuryPolicies } from "../collections/treasury";

/** Treasury settings: reserve months, working capital targets (TRS-025, TRS-026). */
export default defineMigration({
  id: "20270418100000_treasury_policies",
  async up(db) {
    await ensureCollection(db, treasuryPolicies);
  },
});
