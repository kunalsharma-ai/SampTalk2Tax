import { defineMigration, ensureCollection } from "@talk2tax/document-db";
import { revenueLeakReviews } from "../collections/revenue-intelligence";

/** Reviews of revenue leakage findings (LEAK-001). */
export default defineMigration({
  id: "20270424100000_revenue_leak_reviews",
  async up(db) {
    await ensureCollection(db, revenueLeakReviews);
  },
});
