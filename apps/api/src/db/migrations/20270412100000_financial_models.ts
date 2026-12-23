import { defineMigration, ensureCollection } from "@talk2tax/document-db";
import { financialModels } from "../collections/financial-models";

/** Three-statement financial models with immutable versions (FPA-005 to FPA-034). */
export default defineMigration({
  id: "20270412100000_financial_models",
  async up(db) {
    await ensureCollection(db, financialModels);
  },
});
