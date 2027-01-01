/**
 * Regulatory validation of the India payroll rules (PAY-026). The calculations in payroll.ts are
 * cited to their sources but have not been reviewed by a payroll professional, so an organisation
 * may post pay runs only after someone it trusts has reviewed this rule set and an owner or admin
 * records that sign-off. A sign-off covers one version of the rules: when the rules change, the
 * version changes and the rules need validating again.
 */

/** Bump whenever a rate, slab, ceiling or method in payroll.ts, bonus.ts or the payroll due dates changes. */
export const INDIA_PAYROLL_RULES_VERSION = "IN-2026.12";

/** What a validation covers, so the reviewer knows what to check. */
export const INDIA_PAYROLL_RULE_COMPONENTS = [
  "Wages under the Code on Social Security 2020 s.2(88), including the 50% excluded-items proviso",
  "EPF, EPS and EDLI contributions and the wage ceiling (Rs 25,000 from 17 September 2026)",
  "ESI contributions and the wage limit",
  "Maharashtra professional tax slabs, including the slab for women and February's higher deduction",
  "TDS on salary under the new regime (Income-tax Act 2025 s.392): slabs, standard deduction, rebate and cess",
  "Statutory bonus under the Code on Wages",
  "Due dates for PF, ESI, professional tax and TDS remittances",
] as const;

/** What is not modelled at all, and so not covered by a validation. */
export const INDIA_PAYROLL_NOT_MODELLED = [
  "The old tax regime and employee declarations",
  "Professional tax outside Maharashtra",
  "Labour welfare fund",
  "Gratuity and perquisites",
] as const;

export type PayrollValidationAction = "VALIDATED" | "WITHDRAWN";

export interface PayrollValidationRecord {
  action: PayrollValidationAction;
  rulesVersion: string;
  validatedBy: string | null;
  validatedOn: string | null;
  createdAt: string;
}

export type PayrollValidationState =
  | { status: "VALIDATED"; record: PayrollValidationRecord }
  | { status: "NOT_VALIDATED" }
  | { status: "WITHDRAWN"; record: PayrollValidationRecord }
  | { status: "OUTDATED"; record: PayrollValidationRecord };

/** Where the organisation stands: the latest record decides, and only for the current rules. */
export function payrollValidationState(
  records: readonly PayrollValidationRecord[],
  version = INDIA_PAYROLL_RULES_VERSION,
): PayrollValidationState {
  const latest = [...records].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  )[0];
  if (!latest) return { status: "NOT_VALIDATED" };
  if (latest.action === "WITHDRAWN")
    return { status: "WITHDRAWN", record: latest };
  if (latest.rulesVersion !== version)
    return { status: "OUTDATED", record: latest };
  return { status: "VALIDATED", record: latest };
}

/** Why posting is refused, or null when it may go ahead. */
export function payrollPostingBlock(
  state: PayrollValidationState,
): string | null {
  switch (state.status) {
    case "VALIDATED":
      return null;
    case "NOT_VALIDATED":
      return "The India payroll rules have not been validated for this organisation. An owner or admin records the sign-off of a payroll professional under Payroll settings before pay runs can post.";
    case "WITHDRAWN":
      return "The validation of the India payroll rules was withdrawn. Record a new sign-off under Payroll settings before posting.";
    case "OUTDATED":
      return `The India payroll rules changed (now ${INDIA_PAYROLL_RULES_VERSION}) since they were validated for ${state.record.rulesVersion}. Record a new sign-off under Payroll settings before posting.`;
  }
}
