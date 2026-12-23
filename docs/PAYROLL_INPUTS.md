# Pay inputs (PAY-008, PAY-010, PAY-012, PAY-029)

Variable pay for a month and attendance, added to that month's payslips.

> **Payroll professional review needed.** Which variable pay counts as wages for PF and ESI, and
> the overtime rules, vary by establishment and by interpretation. The defaults below are
> starting points, not advice.

## What it does

- **Variable pay** (`payroll_inputs`): commission (an amount, or sales or collections times a
  percentage), overtime (hours times a rate, or the rate from the overtime rules), incentives and
  arrears, per employee and month. Each line becomes a one-off earning on the month's payslip
  (`Overtime: Stock count`). By default only arrears count as wages for PF and ESI; any line can
  be marked otherwise.
- **Overtime rules** (on `payroll_policies.overtime`): the ordinary hourly rate is the month's
  wage components divided by working days × hours a day (default 26 × 8); overtime pays a multiple
  of it (default 2, as under the Factories Act).
- **Attendance** (`attendance_records`): a CSV export with a header row (employee code, days
  present, unpaid absence days, overtime hours; names matched loosely, half days allowed).
  Unpaid absence counts as loss of pay on the payslip (shown with unpaid leave); overtime hours
  become an overtime line at the overtime rate. Importing again replaces that employee's
  attendance and attendance overtime for the month.
- **Overtime prediction**: next month's hours per employee from overtime in posted months (months
  without overtime count as zero): the last three months' average moved by half the change on the
  three before, costed at the latest rate paid.

Adding, removing or importing works the month's draft payslip out again at once. A month whose
pay run is posted is closed (409 `PERIOD_POSTED`); posting also refuses if a line changed after
the payslips were worked out (`PAYSLIPS_CHANGED`).

## API (`/v1/orgs/:orgId/payroll`)

| Route | Permission |
| --- | --- |
| `GET inputs?period=YYYY-MM` | payroll.read |
| `POST inputs`, `DELETE inputs/:id` | payroll.manage |
| `POST attendance/import` `{ period, csv, fileName }` | payroll.manage |
| `GET overtime-forecast` | payroll.read |
| `PUT controls/policy` with `overtime` | org.manage |

Engine: `packages/accounting-engine/src/payroll-inputs.ts`. Screen: **Payroll → Pay inputs**.
