# Workforce planning (PAY-028, PAY-030, PAY-034)

Salary cost forecasting, cost optimisation suggestions and workforce budget simulations. Nothing
here changes payroll; it reads salary structures, cost allocations and posted pay runs.

## Salary cost forecast (PAY-028)

`GET /payroll/workforce/forecast?from=YYYY-MM&months=1..36`: for each month, the people on the
payroll (joiners from their joining month, leavers up to the month they leave), gross pay from the
salary structure in force at the first month, employer contributions and the total, by
department. Employer contributions are each employee's ratio from their latest posted payslip
(employer cost less gross, over gross), or the organisation's average for anyone without one.
The department is the one with the largest share in the employee's payroll cost allocation.

## Cost optimisation (PAY-030)

`GET /payroll/workforce/optimisation` applies rules to the last six posted pay runs:

| Rule | When | Saving shown |
| --- | --- | --- |
| Routine overtime | Overtime (pay inputs) is 15% or more of gross over the last three months (25%: high) | The overtime premium over straight time (1 − 1/multiplier of the overtime rules) |
| Cost per head | A department's average gross is more than 1.5 × the middle department | None: review the mix |
| Pay outlier | Someone is paid more than 1.5 × their department's middle (departments of 3 or more) | None: review |
| Rising cost | The last three months cost more than 10% more than the three before, with no more people | None: review |

These are prompts for a person, not findings; savings are estimates.

## Workforce budget simulations (PAY-034)

A scenario is a horizon (first month and number of months), an optional budget for the whole
period, and changes:

- **Hire**: a role, department, monthly gross and number of people from a month (employer
  contributions at the average rate);
- **Leaver**: an employee leaving from a month (last paid the month before);
- **Increment**: a percentage for everyone or a department from a month (compounding).

`POST /payroll/workforce/simulate` runs one without saving; `/payroll/workforce/scenarios` saves,
lists, updates and deletes them (saving needs `payroll.manage`). The result compares the scenario
with the plan (no changes) month by month, spreads the budget evenly over the months, shows how
much each month is over its share, the total against the budget, the change in headcount and
cost by department.

## Screen

**Payroll → Workforce planning** (`/payroll/workforce`).

## Tests

- Engine: `packages/accounting-engine/test/workforce-planning.test.ts`.
- API: `apps/api/test/workforce-planning.e2e.test.ts`.
- Browser: `apps/web/e2e/workforce-planning-flow.test.mjs`.
