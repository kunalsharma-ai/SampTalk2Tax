import { defineMigration, ensureCollection } from "@talk2tax/document-db";
import { bankRelationships } from "../collections/bank-relationships";

/** Bank relationships and their facilities (TRS-017). */
export default defineMigration({
  id: "20270420100000_bank_relationships",
  async up(db) {
    await ensureCollection(db, bankRelationships);
  },
});
