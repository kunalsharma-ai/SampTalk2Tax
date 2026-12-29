# Payroll: India (M3, slice 3)

Monthly payroll for organisations in India that keep their books in INR. The rules live in `packages/tax-engine/src/india/payroll.ts`. Every figure there carries its source and the date it applies from, and the web app shows them on **Payroll settings → Statutory rules in use**. The API (`apps/api/src/payroll`) stores employees, salaries, pay runs and payments, and posts them to the ledger.

> **Not yet reviewed by a payroll professional.** The rules are taken from the primary sources below. Before an organisation pays real salaries from these figures, a qualified person must check them (feature PAY-026), and Talk2Tax enforces it: see "Validation before posting" below.

## What it does

* **Settings.** The PF establishment code, ESI employer code and PT registration, plus seven accounts. By default these are created or reused as 6100 Salaries and Wages, 6110 Employer PF and ESI, and 2410–2414 for salaries, PF, ESI, PT and TDS payable. The accounts are frozen once a pay run has been posted.
* **Employees.**
  * Code, name, PAN (format-checked), UAN, ESI number, and dates of joining and leaving.
  * Work state, professional tax category (general, woman, exempt) and PF/EPS membership. Contributing to PF on full wages above the ceiling is optional.
  * Salary from a previous employer in the same tax year (taxable salary and TDS).
  * The code, joining date and previous-employer figures freeze once a payslip has been posted.
* **Salary structures.**
  * A structure applies from the 1st of a month and is kept as history.
  * Each component is marked as **wages** or an **excluded** allowance under the Code on Social Security 2020 s.2(88).
  * A structure that a posted payslip used cannot change. A new revision is added instead.
* **Pay runs.** One per month: draft → posted → void.
  * A draft holds a payslip for everyone employed in the month.
  * Pay is pro-rated for joining or leaving mid-month and for loss-of-pay days (whole or half).
  * A payslip can carry up to ten one-off earnings, such as a bonus.
  * Posting works out every payslip again and refuses with `PAYSLIPS_CHANGED` if salaries or earlier months changed after the draft was calculated.
* **Calculation per payslip** (`computePayslip`):
  * **Wages.** Wage components plus the part of excluded items above half of total pay (the 50% rule).
  * **PF.** Employee 12%. Employer 12%, split into EPS 8.33% of capped wages (at most ₹2,083 at the new ceiling) and the rest to EPF. EDLI 0.5% and admin 0.5%.
  * **PF wage ceiling.** ₹15,000, then ₹25,000 from 17 September 2026. September 2026 is split by days.
  * **ESI.** Employee 0.75% and employer 3.25%, rounded up to the rupee, while wages are at most ₹21,000. Coverage is decided in the first month of each contribution period (April–September, October–March) and holds for the whole period.
  * **Professional tax (Maharashtra).**
    * General: nil up to ₹7,500; ₹175 up to ₹10,000; ₹200 above that.
    * February: ₹300 instead of ₹200.
    * Women: nil up to ₹25,000.
    * The exempt category pays nothing.
  * **TDS on salary (new regime, tax year 2026-27).**
    * Projection: salary before this month (earlier posted runs plus the previous employer), plus this month, plus this month's regular pay for each remaining month until leaving or March.
    * Taxable income is the projection less the ₹75,000 standard deduction.
    * Slabs: 0–4L nil, then 5/10/15/20/25%, and 30% above ₹24L.
    * Rebate up to ₹60,000 for income up to ₹12L, with marginal relief.
    * Surcharge of 10/15/25% above ₹50L/1Cr/2Cr, with marginal relief, then 4% cess. The result is rounded to ₹10.
    * Monthly TDS is (tax for the year − TDS already deducted) / (months left including this one).
    * Without a PAN, TDS is at least 20% of the month's taxable salary once any tax is due for the year.
* **Ledger.** A posted run is one journal dated the last day of the month, with source `PAYROLL` and number PAY-000001…:
  * Debits: gross pay to 6100, and employer PF and ESI to 6110.
  * Credits: net pay, PF (employee + employer + EDLI + admin), ESI (both shares), PT and TDS to their payables.
  * Voiding reverses it. A run cannot be voided while a later run is posted or while a payment stands against it.
* **Paying.** For each liability (net pay, PF, ESI, PT, TDS) the run shows the amount and its due date:
  * Net pay is due on the pay date.
  * PF and ESI are due on the 15th of the next month.
  * TDS is due on the 7th of the next month, or 30 April for March.
  * Maharashtra PT is due at the end of the next month.
  * Recording a payment posts Dr payable, Cr bank (PAYP-000001…). A payment can be voided.
* **Leave** (Payroll → Leave):
  * Leave types are paid, with days a year, or unpaid.
  * Leave is recorded one month at a time. The days default to the calendar days chosen and can be changed to whole or half days.
  * Paid leave needs enough balance for the April to March year.
  * Unpaid leave becomes loss-of-pay days on that month's payslip, shown apart from the loss-of-pay days entered on the payslip. A draft run's payslip updates at once, and cancelling the leave gives the days back.
  * Leave in a month whose pay run is posted cannot be added or cancelled.
  * Whether a type is paid cannot change once leave is recorded under it.
* **Statutory bonus** (Payroll → Statutory bonus) follows the Code on Wages 2019, Chapter IV, which replaced the Payment of Bonus Act from 21 November 2025.
  * The bonus for an April to March year is worked out from posted payslips.
  * Months where the full-month wages are above the eligibility amount count as nothing. Other months count their wages, up to the calculation ceiling.
  * The employee needs at least 30 days worked in the year. The bonus is the rate (8.33% to 20%, chosen by the employer) times those wages, with a minimum of ₹100.
  * The eligibility amount and the ceiling are inputs. They default to ₹21,000 and ₹7,000, the Payment of Bonus Act figures, until the government notifies its own. Enter the state minimum wage as the ceiling if it is higher.
  * "Add bonus to the run" puts the amount still due on each eligible employee's payslip in a draft run, as a one-off earning named "Statutory bonus 2025-26" and excluded from wages, so it is taxed in that month.
  * Paid during the year, it is an advance. Later runs add only the balance, and the amount added is never negative.
* **Salary bank transfers.** Each employee can have a salary account: the holder's name as the bank has it, the account number and the IFSC.
  * The three are checked when saved (account number 6 to 34 letters or digits, IFSC in the bank's 11-character form) and kept all together or not at all.
  * The employee list and the audit trail show only the last four digits.
  * A pay run lists who can be paid by transfer and who cannot. Once posted, "Download salary bank file" gives the bulk transfer file of net salaries (CSV, the same layout as the supplier payment batch file) from the chosen bank account, for upload to net banking. Employees without a salary account are left out and named.
  * Downloading posts nothing. Record the net pay payment on the run afterwards, with the bank's batch reference.
* **Payslip page.** A printable payslip with earnings, deductions, employer contributions, the income-tax working and year-to-date figures from posted runs.

## Validation before posting (PAY-026)

Pay runs can be worked out, adjusted and approved at any time, but **posting is refused** (409 `PAYROLL_RULES_NOT_VALIDATED`) until an owner or admin records, under Settings → Payroll → Validation of the payroll rules, who reviewed the current version of the rules (`INDIA_PAYROLL_RULES_VERSION` in `packages/tax-engine/src/india/payroll-validation.ts`), their qualification, the date and what they reviewed.

- `GET /v1/orgs/:orgId/payroll/rules-validation` (payroll.read): the status, what the review covers and what is not built.
- `POST /v1/orgs/:orgId/payroll/rules-validation` (org.manage): `{action: "VALIDATED", validatedBy, qualification?, validatedOn, note}` or `{action: "WITHDRAWN", note}`.
- Records go to `payroll_rule_validations`, kept as made, and are audited as `payroll.rules_validated` and `payroll.rules_validation_withdrawn`. The latest record decides.
- When the rules change, bump `INDIA_PAYROLL_RULES_VERSION`: every organisation then needs a new sign-off before posting again.
- Demo organisations (synthetic data) post without a sign-off.

Talk2Tax never records this sign-off on an organisation's behalf. Switching to a warning instead of a block is a one-line change in `PayrollService.postRun`.

## Professional tax for other states (PAY-025)

Maharashtra's professional tax is built in. For any other state, the organisation enters the slabs itself under Settings → Payroll → Professional tax for other states, with the source (the state's Act and schedule entry). Talk2Tax does not ship other states' rates, because it has not checked them.

- A schedule is one state, a first month, slabs (monthly salary it starts above, monthly tax, February tax if different), optional separate slabs for women, and the source.
- Talk2Tax checks the shape (known state code, slabs going up) and the Rs 2,500 yearly limit of Article 276(2) of the Constitution, not the rates. Maharashtra cannot be replaced.
- Pay runs use the latest schedule that starts on or before the month for each employee's work state. The payslip's professional tax note names the state, the month the schedule applies from and its source. Without a schedule, nothing is deducted and the note says so; the settings card lists the states employees work in that have no schedule.
- Schedules are kept as entered (`pt_schedules`, migration `20270427100000`). A rate change is a new schedule from a later month; a mistake is withdrawn with a reason. Both are audited (`payroll.pt_schedule_added`, `payroll.pt_schedule_withdrawn`).
- `GET /v1/orgs/:orgId/payroll/pt-schedules` (payroll.read), `POST .../pt-schedules` and `POST .../pt-schedules/:id/withdraw` (payroll.manage).
- Not built: due dates and returns for other states' professional tax (the compliance calendar still uses Maharashtra's), labour welfare fund.

## Expense claims paid with salaries (PAY-009)

An approved expense claim of an employee can be repaid with their salary instead of on its own. The claimant is matched to an employee by email.

- On a draft run, the card **Expense claims paid with salaries** lists the approved claims of employees in the run, and why other approved claims cannot be added (not an employee, no payslip in the run, another currency, already in a run). `GET /v1/orgs/:orgId/payroll/runs/:runId/reimbursements` (payroll.read); `POST .../reimbursements {claimIds}` and `DELETE .../reimbursements/:claimId` (payroll.manage and expenses.reimburse; drafts only).
- The claim is added to the employee's net pay: the run's net pay due, the salary bank file and the payslip ("paid to bank") include it. The payslip itself is unchanged; the claim is not pay and is not taxed.
- **Posting** checks each claim is still approved with the same total and its employee is in the run, then posts one journal per claim: Dr employee reimbursements payable, Cr net salaries payable, dated the run's month end (or the approval, if later).
- **Paying net salaries** marks each claim reimbursed with that payment's date, bank and number. A net pay payment that reimbursed claims cannot be voided, because a reimbursed claim is settled for good.
- While a claim is in a run it cannot be reimbursed or voided on its own (409 `CLAIM_IN_PAY_RUN`). Taking it out of the draft, deleting the draft or voiding the posted run (which reverses the claim's journal) gives it back.
- Records are in `payroll_reimbursements` (INCLUDED → POSTED → PAID, or RELEASED). The expense reconciliation treats a claim as settled from the run's posting, and leaves bank matching of payroll-paid claims to the salary payment.

## Not supported yet (do not rely on these)

* The old tax regime, and declarations or proofs (HRA exemption, 80C, and so on). Every employee is taxed under the new regime.
* Perquisites, arrears and relief under s.157 (formerly s.89).
* Professional tax rates for states other than Maharashtra are not shipped: the organisation enters them (see above). Their due dates and returns are not built.
* Labour welfare fund, gratuity provision, allocable surplus and set-on or set-off for bonus, disqualification from bonus (leave the employee out), the ₹60 minimum bonus for employees under 15, leave carry-forward, monthly leave accrual, leave encashment, a holiday calendar, leave requests by employees, overtime, loans and advances.
* Daily-wage ESI exemption (employees earning up to ₹176 a day), and the employer PF admin minimum.
* ECR, ESIC, Form 24Q or Form 16 files. Nothing is filed or uploaded. The salary bank file uses one generic CSV layout; bank-specific formats (fixed width, H2H) are not built, and nothing is sent to the bank directly.
* Payroll approvals, cost allocation to departments or projects, payroll reports beyond the run and the payslip.
* Payslip PDF or email delivery.

## Sources (checked 2026-11-01)

* Code on Social Security 2020 s.2(88) (wages and the 50% proviso), in force from 21 November 2025.
* EPF Scheme 1952 para 2(f) and para 29; EPS 1995 para 3; EDLI Scheme 1976 para 8; EPFO administrative charges from 1 June 2018.
* Notification S.O. 5109(E) of 17 September 2026: PF wage ceiling ₹25,000 (also reported by KPMG and Keka).
* ESI (Central) Rules 1950 rules 50 and 51; contribution rates from 1 July 2019.
* Maharashtra State Tax on Professions, Trades, Callings and Employments Act 1975, Schedule I entry 1. **These slabs were taken from secondary sources (ClearTax, August 2025) and still need checking against the official schedule.**
* Code on Wages 2019 ss.26 and 27 (bonus), in force from 21 November 2025. The bonus amounts are as in the Payment of Bonus Act 1965 ss.2(13), 10, 12 and 31A until notified.
* Income-tax Act 2025 s.202 (new regime) and s.392 (TDS on salary). Rates are as in the Finance Act 2025 and unchanged for 2026-27.

## Tests

* `packages/tax-engine/test/payroll.test.ts` (25 tests) covers:
  * Tax slabs, rebate and marginal relief, surcharge relief and rounding.
  * The 50% rule.
  * The PF ceiling change and the September split; full-wage PF.
  * ESI coverage and rounding; Maharashtra PT; due dates.
  * Whole payslips with loss of pay, one-offs, the last month and no PAN.
* `apps/api/test/payroll.e2e.test.ts` (10 tests) covers:
  * Settings and default accounts; employees, the PAN check and salary history.
  * Pay runs across two months, with a raise, a mid-month joiner and loss of pay.
  * Posting and the journal; refusal when payslips changed.
  * Payments and voids in the right order.
  * Database guards; viewer 403; other organisation 404.
* `packages/tax-engine/test/bonus.test.ts` (6 tests): the year's months, the ceiling, months above the eligibility amount (including unpaid leave), the 30 days and the ₹100 minimum, and the rate range.
* `apps/api/test/payroll-leave.e2e.test.ts` (6 tests): leave types, balances, date and day checks, unpaid leave on the draft payslip, cancelling, the posted-month lock, permissions and tenants.
* `apps/web/e2e/payroll-leave-flow.test.mjs`: leave types, leave and balances in the browser, the run's payslip with unpaid leave, and cancelling.
* `apps/api/test/payroll-bonus.e2e.test.ts` (5 tests): the report, adding an advance, then the balance, never a negative amount, the posted-run and permission checks.
* `apps/web/e2e/payroll-bonus-flow.test.mjs`: the bonus page in the browser, through adding the bonus to a draft run.
* `apps/api/test/payroll-salary-file.e2e.test.ts` (4 tests): salary account checks and masking, the transfer list, the posted-run, bank-account and permission checks, and the file's rows.
* `apps/web/e2e/salary-bank-file-flow.test.mjs`: adding a salary account in the browser, a refused IFSC, the transfer list and downloading the file.
* `apps/web/e2e/payroll-flow.test.mjs` (5 tests): in the browser, from setting up payroll through adding an employee, a draft with loss of pay, posting and the payslip to paying net salaries, plus the refused void.

## Maintenance

When a rate or ceiling changes:

1. Add a new dated entry with its source next to the old one (as `PF_WAGE_CEILINGS` does).
2. Add a test for the boundary month.
3. Bump `INDIA_PAYROLL_RULES_VERSION`, so organisations have the new rules reviewed before posting.
4. Update this file.

Posted payslips keep the figures they were posted with.
