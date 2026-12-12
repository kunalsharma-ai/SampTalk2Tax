# Employee benefits accounting (PAY-015)

Employer benefits accrued to the ledger month by month, rather than when cash goes out.

> **Accounting review needed.** The gratuity figure is the simple statutory estimate (what would be
> payable if everyone left at the month end, without the five-year condition), not an actuarial
> valuation. Employers covered by AS 15 / Ind AS 19 need an actuary's valuation; use this as a
> monthly accrual to be trued up to it. "Wages" here are the WAGES components of the salary
> structure (basic and DA, plus anything else marked as wages).

## Benefits

- **Gratuity provision** (one per organisation): for each employee, 15/26 × monthly wages × years
  of service (whole months ÷ 12), capped at the ceiling (₹20,00,000 by default). Each month
  accrues the change in each employee's provision against what is already provided, so pay rises
  and service add to it and leavers release theirs.
- **Insurance premium** (group health, term, accident): the premium is posted as paid when the
  plan is added (Dr **1410 Prepaid Employee Benefits**, Cr the bank or cash account) and spread
  evenly over the months it covers, the last month taking the rounding.
- **Monthly benefit** (meal cards, employer NPS, other perks paid outside payroll): a fixed amount
  per covered employee on the payroll that month, owed in **2421 Employee Benefits Payable**.

A plan can cover everyone or chosen employees, and can be ended after a month.

## Posting a month

`POST /payroll/benefits/postings {period}` posts one journal dated the month end:
Dr **6120 Employee Benefits**; Cr **2420 Gratuity Provision**, **1410 Prepaid Employee Benefits** and
**2421 Employee Benefits Payable** (a net release of gratuity reverses the sides). Months are
posted in order (409 `LATER_MONTH_POSTED`), once each (409 `ALREADY_POSTED`); only the latest
can be voided, which reverses its journal. Accounts are created on first use.

The gratuity register shows, for each employee on the payroll at the month end, wages, the
provision, what the ledger has provided so far and what the law would pay on leaving now (after
five years' service; a final part year over six months counts as a year).

Reading needs `payroll.read`; changes need `payroll.manage`, and posting `journals.post`
(voiding `journals.reverse`). Audit actions: `payroll.benefit_plan_created`,
`payroll.benefit_plan_ended`, `payroll.benefits_posted`, `payroll.benefits_voided`.

## Screens

**Payroll → Employee benefits** (`/payroll/benefits`).

## Tests

- Engine: `packages/accounting-engine/test/employee-benefits.test.ts`.
- API: `apps/api/test/employee-benefits.e2e.test.ts`.
- Browser: `apps/web/e2e/employee-benefits-flow.test.mjs`.
