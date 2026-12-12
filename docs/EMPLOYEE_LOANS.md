# Employee loans and advances (PAY-013, PAY-014)

Salary advances and loans paid to employees, recovered from net pay by pay runs.

> **Tax and payroll review needed.** An interest-free or concessional loan can be a taxable
> perquisite for the employee (Income-tax rules on loans to employees); this is not worked out
> here. Recovery limits under the Code on Wages (total deductions, including advances, capped at
> a share of wages) are not enforced either; check them with a payroll adviser.

## What it does

- **Paying one out** (`employee_loans`, `POST /payroll/loans`): a salary advance or a loan, with
  the amount, the monthly recovery, the first month to recover and the bank or cash account it is
  paid from. Posts Dr **1470 Employee Loans and Advances** (created on first use), Cr the bank.
  Reference `EL-0001` and up.
- **Recovery by pay runs**: each pay run takes the month's instalment of every loan due by then,
  oldest first, never more than the employee's net pay or what is still owed. The payslip itself
  is unchanged (net pay after statutory deductions); the recovery comes out of what is paid to
  the bank:
  - the run's journal credits net salaries payable with net pay less recoveries and credits 1470
    with the recoveries (`Loan and advance recoveries`);
  - the net salaries liability, the payment (`NET_PAY`) and the salary bank file use the amount
    after recoveries;
  - the run page and each payslip show the recovery and the amount paid to the bank. A draft
    shows what it would recover; a posted run shows what it did.
  - Voiding the run reverses its recoveries (the reversal journal undoes the 1470 credit) and
    reopens loans it had paid off. It is refused (`LOAN_REPAID_SINCE`) if the employee has since
    repaid the rest directly.
- **Direct repayment** (`POST /payroll/loans/:id/repay`): Dr bank, Cr 1470; at most what is still
  owed. A loan paid off is closed.
- **Voiding** (`POST /payroll/loans/:id/void`): only before anything was recovered or repaid; the
  payment journal is reversed.

Paying out and repayments need `payroll.manage` and `journals.post`; voiding also needs
`journals.reverse`. Reading needs `payroll.read`. Every change is in the audit trail
(`payroll.loan_issued`, `payroll.loan_repaid`, `payroll.loan_voided`).

## Screens

**Payroll → Loans and advances** (`/payroll/loans`): what is still owed, the form to pay one out,
every loan with its status, and for a chosen loan its recovery schedule, recoveries and
repayments so far, a repayment form and voiding.

## Tests

- Engine: `packages/accounting-engine/test/employee-loans.test.ts` (validation, schedule,
  recovery planning within net pay, oldest first).
- API: `apps/api/test/employee-loans.e2e.test.ts` (pay out, recovery in the run journal and net
  salaries, payslip, payment, voiding the run, repayment, voiding a loan, permissions, audit).
- Browser: `apps/web/e2e/employee-loans-flow.test.mjs`.
