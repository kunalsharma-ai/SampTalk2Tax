import { defineMigration, ensureCollection } from "@talk2tax/document-db";
import { payrollRuleValidations } from "../collections/payroll-validation";

/** Sign-offs of the India payroll rules (PAY-026). */
export default defineMigration({
  id: "20270425100000_payroll_rule_validations",
  async up(db) {
    await ensureCollection(db, payrollRuleValidations);
  },
});
