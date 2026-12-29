import { defineMigration, ensureCollection } from "@talk2tax/document-db";
import { ptSchedules } from "../collections/pt-schedules";

/** Professional tax schedules entered by the organisation (PAY-025). */
export default defineMigration({
  id: "20270427100000_pt_schedules",
  async up(db) {
    await ensureCollection(db, ptSchedules);
  },
});
