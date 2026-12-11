# UK Construction Industry Scheme (TAX-037)

Tax → **Construction Industry Scheme** (`/orgs/:orgId/tax/cis`), for organisations in the United Kingdom keeping books in GBP. It is the second withholding jurisdiction after India's TDS/TCS.

> The rules below were written from HMRC's guide CIS 340 and need checking by a tax adviser before relying on them.

## Rules used

| | |
| --- | --- |
| Rates | Gross payment status 0%, registered (net) 20%, unmatched or not verified 30% |
| On what | The bill without VAT, less the materials the subcontractor bought for the job; pence rounded down |
| Tax month | 6th of one month to the 5th of the next; its key is the month it ends in (6 Nov to 5 Dec 2026 is `2026-12`) |
| Due | Monthly return (CIS300) and subcontractor statements by the 19th; payment to HMRC by the 22nd (electronic) |
| UTR | 10 digits; only the last 4 are kept |
| Verification number | V and 10 digits; an unmatched subcontractor's ends in 2 letters |

Engine: `packages/tax-engine/src/uk/cis.ts` (`cisDeduction`, `cisMonth`, `cisMonthOf`, `cisTaxYear`, `cisReturn`, `utrIssue`, `verificationIssue`).

## How it works

1. **Set up** with the employer PAYE reference and Accounts Office reference. The first save creates the liability account **2330 CIS deductions payable**.
2. **Subcontractors**: mark vendors with their verification status, UTR (stored as last 4 digits only, never in the audit trail) and verification number. A registered (net) subcontractor needs a verification number.
3. **Deductions**: posted bills from subcontractors with something owed are listed. Taking the deduction with the materials and payment date posts a **vendor credit** to 2330 for the deduction and applies it to the bill, all in one transaction, so the subcontractor is paid the rest. One deduction per bill; the payment date sets the tax month; a filed month takes no more.
4. **Monthly return**: one line per subcontractor (paid without VAT, materials, deducted) with anything missing (UTR, verification number). It cannot be recorded as filed while something is missing or before the month ends. Filing is done in HMRC's CIS online service and recorded here with the date and reference.
5. **Statements**: each subcontractor's statement for the month (payments, materials, deductions), to print and send.

Paying HMRC is an ordinary payment from 2330.

## Records and permissions

- Collections: `cis_settings`, `cis_subcontractors`, `cis_deductions` (never changed or deleted), `cis_returns` (never changed). Migration `20270324100000_cis`.
- Viewing needs `accounts.read`; taking deductions `journals.post`; settings, subcontractors and filing `accounts.manage`.
- Audit: `cis.configured`, `cis.settings_updated`, `cis.subcontractor_added`, `cis.subcontractor_updated`, `cis.deduction_recorded`, `cis.return_filed`.

## API

| Method | Path |
| --- | --- |
| GET, PUT | `/v1/orgs/:orgId/tax/cis/settings` |
| GET | `/v1/orgs/:orgId/tax/cis/subcontractors` |
| PUT | `/v1/orgs/:orgId/tax/cis/subcontractors/:contactId` `{ status, utr, verification, verifiedOn }` |
| GET | `/v1/orgs/:orgId/tax/cis/month?month=YYYY-MM` |
| POST | `/v1/orgs/:orgId/tax/cis/bills/:billId/deduction` `{ materials, date }` |
| POST | `/v1/orgs/:orgId/tax/cis/returns/:month/file` `{ filedOn, reference }` |
| GET | `/v1/orgs/:orgId/tax/cis/statements/:month/:contactId` |

## Not covered

Nothing is sent to HMRC (no CIS300 submission or online verification). No VAT domestic reverse charge for construction services, deemed contractors, CITB levy, or corrections of a filed return. A deduction cannot be undone here once taken.

Tests: `packages/tax-engine/test/uk-cis.test.ts`, `apps/api/test/cis.e2e.test.ts`, `apps/web/e2e/cis-flow.test.mjs`.
