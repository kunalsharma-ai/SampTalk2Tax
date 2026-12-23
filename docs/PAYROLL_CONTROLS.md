# Payroll controls (PAY-019 to PAY-032)

Controls around pay runs: approval before posting, cost allocation to departments and projects,
payroll cost analysis, checks before posting and statutory compliance.

> **Payroll professional review needed.** Due dates and the meaning of the checks follow common
> Indian practice (PF and ESI by the 15th of the next month, TDS on salary by the 7th, March's TDS
> by 30 April). They have not been reviewed by a payroll professional.

## Engine (`packages/accounting-engine/src/payroll-controls.ts`)

- `payrollAllocationIssues`, `splitPayrollAmount`, `allocatePayrollCost`: splits must add up to
  100%; amounts are split to the paisa and the last split takes the rounding, so the parts always
  add up to the whole (PAY-020).
- `payrollAnalysis(runs, 'DEPARTMENT' | 'PROJECT')`: gross and cost to employer per department or
  project and month, share of the total and people counted by share (PAY-021, PAY-022).
- `payRunFingerprint`: employee, gross, net, TDS and employer cost of every payslip in a stable
  order; the API stores its SHA-256 with each approval (PAY-019).
- `payrollChecks`: against the last posted month: net pay moving by more than the threshold,
  people new or missing, TDS stopping, pay after leaving, no net pay, one-off payments larger than
  regular pay (PAY-027); one bank account or PAN behind several people, or a person in two runs
  for the month (PAY-031); missing PAN, UAN, ESI number or salary account (PAY-032). Bank account
  numbers only ever appear as their last four digits.
- `remittanceDueDate`, `unpaidRemittances`: PF, ESI and TDS of posted runs not yet paid, with due
  date and state (overdue, due within 7 days, upcoming).

## Storage

Migration `20270413100000_payroll_controls`:

- `payroll_policies`: one per organisation: `requireApproval`, `netChangeThresholdPercent`.
- `payroll_allocations`: one per employee: up to 10 splits `{ departmentId, projectId, percent }`.
- `payroll_run_records`: one per pay run: approvals `{ approvedById, fingerprint, note, at }` and
  the allocation used when the run was posted.

## Posting

`PayrollService.postRun` now:

1. refuses with 409 `APPROVAL_REQUIRED` when the policy requires approval and no approval matches
   the payslips as they are now (any change after approval needs a new one);
2. splits the salary and employer-contribution debits by each employee's allocation, carrying
   `departmentId` and `projectId` on the journal lines (unallocated pay stays on one line);
3. stores the allocation used on the run record, so later changes to allocations do not change
   the analysis of posted runs.

The approver must have `approvals.decide` and `payroll.read` (owners and admins), and must not have
created, recalculated or adjusted the run (403 `OWN_PAY_RUN`).

## API (`/v1/orgs/:orgId/payroll`)

| Route | Permission |
| --- | --- |
| `GET/PUT controls/policy` | payroll.read / org.manage |
| `GET allocations`, `PUT/DELETE allocations/:employeeId` | payroll.read / payroll.manage |
| `GET runs/:runId/controls` | payroll.read |
| `POST runs/:runId/approve` | approvals.decide (+ payroll.read) |
| `GET analysis?from&to&by` | payroll.read |
| `GET compliance` | payroll.read |

## Screens

- Pay run page: **Checks and approval** card.
- **Payroll → Payroll cost allocation** (`/payroll/allocation`).
- **Payroll → Payroll by department** (`/payroll/analysis`).
- **Payroll → Payroll compliance** (`/payroll/compliance`), with the approval rule.

Related, already built: payroll reports (PAY-024, see `docs/PAYROLL_REPORTS.md`), contractor
payments with TDS through bills and withholding (PAY-023), and expense reimbursement fraud
indicators (PAY-033, see `docs/EXPENSE_RISK.md`).
