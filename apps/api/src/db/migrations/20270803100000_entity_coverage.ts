import { defineMigration, ensureCollection } from "@talk2tax/document-db";
import { entityCoverage, entityPricing } from "../collections/entity-coverage";

/** Multi-entity add-ons (SUBS-021): the price of an extra entity, and which organisations each subscription covers. */
export default defineMigration({
  id: "20270803100000_entity_coverage",
  async up(db) {
    await ensureCollection(db, entityPricing);
    await ensureCollection(db, entityCoverage);
  },
});
