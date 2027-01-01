import { defineMigration, ensureCollection } from "@talk2tax/document-db";
import { apiUsageMonths } from "../collections/api-usage";

/**
 * API usage plans (SUBS-022): the monthly count of API calls, and an API limit on every plan.
 * The four launch plans get Talk2Tax's starting limits; a plan platform administrators added
 * gets Growth's, which they can change in Platform admin → Plans.
 */
const LIMITS: Record<string, number> = {
  STARTER: 1000,
  GROWTH: 10000,
  PROFESSIONAL: 50000,
  ENTERPRISE: 250000,
};

export default defineMigration({
  id: "20270804100000_api_usage_plans",
  async up(db) {
    await ensureCollection(db, apiUsageMonths);
    const plans = db.collection("plans");
    for (const p of await plans
      .find({ "limits.apiRequestsPerMonth": { $exists: false } })
      .toArray()) {
      await plans.updateOne(
        { _id: p._id },
        {
          $set: {
            "limits.apiRequestsPerMonth": LIMITS[p.code as string] ?? 10000,
          },
        },
      );
    }
  },
});
