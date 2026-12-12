import { defineMigration, ensureCollection } from "@talk2tax/document-db";
import {
  cashPoolSettings,
  intercompanyLoans,
} from "../collections/group-treasury";

/** Intercompany loans (TRS-008) and cash pooling settings (TRS-007) for consolidation groups. */
export default defineMigration({
  id: "20270421100000_group_treasury",
  async up(db) {
    await ensureCollection(db, intercompanyLoans);
    await ensureCollection(db, cashPoolSettings);
  },
});
