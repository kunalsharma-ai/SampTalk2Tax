import { D, type Dec } from "./money";

/**
 * Paying approved expense claims through a pay run (PAY-009). The claim is added to the employee's
 * net pay: the run moves it from reimbursements payable to net salaries payable, and the claim is
 * reimbursed when the run's net salaries are paid.
 */

export interface PayrollClaimFact {
  id: string;
  number: string;
  status: string;
  currency: string;
  total: string;
  approvedOn: string | null;
  /** The employee the claimant is, matched by email; null when there is none. */
  employeeId: string | null;
  /** The pay run the claim is already in, if any (another run, or this one). */
  inRun: { id: string; number: string } | null;
}

export interface PayrollClaimContext {
  runId: string;
  currency: string;
  /** Employees with a payslip in the run. */
  employeeIds: ReadonlySet<string>;
}

/** Why a claim cannot be paid through this run; empty when it can. */
export function payrollClaimIssues(
  c: PayrollClaimFact,
  ctx: PayrollClaimContext,
): string[] {
  const issues: string[] = [];
  if (c.status !== "APPROVED")
    issues.push(
      c.status === "REIMBURSED"
        ? "It has already been reimbursed"
        : "Only approved claims can be paid",
    );
  if (c.currency !== ctx.currency)
    issues.push(`It is in ${c.currency}; pay runs pay in ${ctx.currency}`);
  if (!c.employeeId)
    issues.push(
      "The claimant is not an employee (no employee has their email)",
    );
  else if (!ctx.employeeIds.has(c.employeeId))
    issues.push("The claimant has no payslip in this pay run");
  if (c.inRun)
    issues.push(
      c.inRun.id === ctx.runId
        ? "It is already in this pay run"
        : `It is already in ${c.inRun.number}`,
    );
  if (!new D(c.total).gt(0)) issues.push("Its total is not above zero");
  return issues;
}

/** What the run pays back, in all and by employee. */
export function payrollReimbursementTotals(
  rows: readonly { employeeId: string; amount: string }[],
): { total: Dec; byEmployee: Map<string, Dec> } {
  const byEmployee = new Map<string, Dec>();
  for (const r of rows)
    byEmployee.set(
      r.employeeId,
      (byEmployee.get(r.employeeId) ?? new D(0)).plus(r.amount),
    );
  return {
    total: [...byEmployee.values()].reduce((a, x) => a.plus(x), new D(0)),
    byEmployee,
  };
}

/** The date the claim moves into net salaries payable: the run's month end, or the approval if later. */
export function payrollTransferDate(
  periodEnd: string,
  approvedOn: string,
): string {
  return approvedOn > periodEnd ? approvedOn : periodEnd;
}
