# Payroll calendar (PAY-004)

Each month's payroll dates and where the month stands.

> **Payroll review needed.** Holidays are not known (only weekends move); the Code on Wages rule
> below applies to monthly wage periods and needs checking for your establishment.

## Rules

Saved on the payroll policy (`PUT /payroll/calendar/settings`, needs `org.manage`):

- **Pay day**: the last working day of the month (default), a day (1st-28th) of the same month,
  or a day of the next month. A pay day on a weekend moves to the working day before.
- **Inputs due**: working days before pay day that overtime, commission and attendance are due
  (default 5).
- **Approve by**: working days before pay day the run must be approved (default 2; inputs must be
  due first).
- **Weekend days** (default Saturday and Sunday).

A pay day after the 7th of the next month is flagged: the Code on Wages, 2019 (s.17) requires
monthly wages to be paid before the end of the seventh day of the next month.

## Calendar

`GET /payroll/calendar?from=YYYY-MM&months=1..24` (needs `payroll.read`) lists, per month, the
inputs due date, approve-by date and pay day, the statutory due dates (TDS on the 7th, 30 April
for March; PF and ESI on the 15th; professional tax at the end of the next month, Maharashtra)
with the date each was paid, the month's pay run and what is next: create the run, review and
post it, pay salaries, or done, each marked late once its date has passed.

## Screen

**Payroll → Payroll calendar** (`/payroll/calendar`).

## Tests

- Engine: `packages/accounting-engine/test/payroll-calendar.test.ts`.
- API: `apps/api/test/payroll-calendar.e2e.test.ts`.
- Browser: `apps/web/e2e/payroll-calendar-flow.test.mjs`.
