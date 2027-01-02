import { defineCollection, GuardViolation } from "@talk2tax/document-db";

/**
 * Sign-offs of the India payroll rules (PAY-026): who reviewed which version of the rules and when,
 * recorded by an owner or admin, or a withdrawal of that sign-off. Append-only: the latest record
 * decides whether pay runs may post.
 */
export interface PayrollRuleValidationDoc {
  id: string;
  orgId: string;
  country: "IN";
  action: "VALIDATED" | "WITHDRAWN";
  rulesVersion: string;
  /** The person or firm who reviewed the rules (VALIDATED only). */
  validatedBy: string | null;
  qualification: string | null;
  validatedOn: string | null;
  /** What was reviewed, or why the sign-off was withdrawn. */
  note: string;
  recordedById: string;
  createdAt: Date;
}

export const payrollRuleValidations =
  defineCollection<PayrollRuleValidationDoc>({
    name: "payroll_rule_validations",
    scope: "tenant",
    schema: {
      bsonType: "object",
      required: [
        "orgId",
        "country",
        "action",
        "rulesVersion",
        "note",
        "recordedById",
        "createdAt",
      ],
      properties: {
        country: { enum: ["IN"] },
        action: { enum: ["VALIDATED", "WITHDRAWN"] },
        rulesVersion: { bsonType: "string", minLength: 1, maxLength: 40 },
        validatedBy: { bsonType: ["string", "null"], maxLength: 120 },
        qualification: { bsonType: ["string", "null"], maxLength: 120 },
        validatedOn: {
          bsonType: ["string", "null"],
          pattern: "^\\d{4}-\\d{2}-\\d{2}$",
        },
        note: { bsonType: "string", minLength: 3, maxLength: 1000 },
        createdAt: { bsonType: "date" },
      },
    },
    indexes: [
      {
        key: { orgId: 1, country: 1, createdAt: -1 },
        name: "org_country_created",
      },
    ],
    guards: {
      beforeInsert(d) {
        if ((d.action === "VALIDATED") !== (!!d.validatedBy && !!d.validatedOn))
          throw new GuardViolation(
            "A sign-off names who validated the rules and when; a withdrawal does not",
          );
      },
      afterUpdate() {
        throw new GuardViolation("Payroll rule sign-offs are kept as recorded");
      },
      beforeDelete() {
        throw new GuardViolation("Payroll rule sign-offs are kept as recorded");
      },
    },
  });
