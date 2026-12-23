import { defineMigration, ensureCollection } from "@talk2tax/document-db";
import {
  benefitPlans,
  benefitPostings,
} from "../collections/employee-benefits";

/** Employee benefits accounting: gratuity provision, insurance premiums, monthly benefits (PAY-015). */
export default defineMigration({
  id: "20270416100000_employee_benefits",
  async up(db) {
    await ensureCollection(db, benefitPlans);
    await ensureCollection(db, benefitPostings);
  },
});
