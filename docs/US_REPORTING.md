# US 1099s and state sales tax returns (TAX-029)

Tax → **US 1099s and state returns**, for organisations in the United States.

## Federal: Forms 1099-NEC and 1099-MISC

For a calendar year, every vendor paid from a bank or cash account gets a row saying whether a 1099 is due and why:

| Decision | When |
| --- | --- |
| File a 1099 | Paid at or above the threshold, with a W-9 on record. Services go on 1099-NEC box 1, rents on 1099-MISC box 1, prizes and awards on 1099-MISC box 3. |
| Get a W-9 | Paid at or above the threshold, with no W-9 (or no taxpayer number) on record. |
| Below the threshold | Paid less than the threshold in the year. |
| Corporation, not reported | C or S corporation, or an LLC taxed as one, unless the payments are for legal services. |
| Exempt payee | The W-9 certifies an exempt payee. |
| Goods, not reported | The vendor is paid for goods, merchandise, freight or storage. |
| Outside the US, 1042-S instead | The vendor's country is not the US. |

- Threshold: $600 for payments through 2025, $2,000 for payments made from 2026 (One Big Beautiful Bill Act, 2025; indexed for inflation after 2026). Due dates: 1099-NEC to vendors and the IRS by 31 January; 1099-MISC to vendors by 31 January and the IRS by 28 February on paper or 31 March electronically, moved to Monday when they fall on a weekend. Ten or more returns must be filed electronically.
- Voided payments are left out. Company card spending is not a vendor payment in Talk2Tax and is reported by the card company on Form 1099-K.
- W-9 details: classification, SSN or EIN, **only the last four digits** of the number (never the full number, and not even those in the audit trail), the date received, what the vendor is paid for, and whether it is for legal services.
- The CSV export (for filing software) is recorded in the audit trail.

## State: sales tax returns

For each state permit recorded on US sales tax (TAX-028), the returns its filing frequency calls for in the year (monthly, quarterly or annual), with the net sales, tax charged and invoices to customers in that state in each period. Periods before the permit took effect are left out or shortened.

## Federal: backup withholding and Form 945

When a vendor paid for reportable work has given no W-9, gave no taxpayer number, or the IRS has sent a notice that its number is missing or wrong (a "B notice", recorded as the IRS notice date on its W-9 details), 24% of each payment must be withheld (IRC section 3406). Corporations (except for legal services), exempt payees and vendors paid for goods are left out. Vendors with no W-9 details recorded cannot be judged, so record their W-9 (or that none came) first.

The "Backup withholding" card on this page lists the vendors that need it and why, and their posted bills in US dollars that still have money owed and no withholding yet. "Withhold" takes 24% of the bill total: a posted vendor credit moves it from the bill to **2340 Backup withholding payable** (added the first time), so the vendor is paid the rest. One withholding per bill; records are kept as written and audited (`us_backup_withholding.recorded`).

The card adds up Form 945 for the year: the total, each payee's 1099 box 4, the due date (31 January, or 10 February if every deposit was on time) and whether the tax can be paid with the return (under $2,500 for the year) or must be deposited through EFTPS.

## Not covered

Box 4 in the 1099 CSV export (shown on the card instead), deposit schedules and penalties for Form 945, reversing a withholding, Form 1042-S, Form 1096, state 1099 filing (Combined Federal/State Filing), state due dates, holidays moving a due date, and filing with the IRS or any state.

**The 1099 rules were written from IRS instructions as known on 24 November 2026 and the backup withholding rules as known on 1 January 2027; both need review by a US tax adviser before anyone relies on them.**

## Evidence

- Engine: `packages/tax-engine/src/us/information-returns.ts`, tests `packages/tax-engine/test/us-information-returns.test.ts`
- Data: `us_vendor_tax_profiles` (migration `20270312100000_us_vendor_tax_profiles`)
- API: `GET /v1/orgs/:orgId/tax/us-reporting?year`, `GET .../1099/export?year`, `PUT|DELETE .../vendors/:contactId`; tests `apps/api/test/us-reporting.e2e.test.ts`
- Web: `apps/web/src/app/orgs/[orgId]/tax/us-reporting/page.tsx`; browser test `apps/web/e2e/us-reporting-flow.test.mjs`
- Backup withholding: engine `packages/tax-engine/src/us/backup-withholding.ts` (tests `test/us-backup-withholding.test.ts`); data `us_backup_withholdings` (migration `20270807100000_us_backup_withholding`); API `GET .../tax/us-reporting/backup-withholding?year` (reports.read) and `POST .../backup-withholding/bills/:billId {date}` (purchases.manage), tests `apps/api/test/us-backup-withholding.e2e.test.ts`; web `apps/web/src/components/us-tax/backup-withholding.tsx`, browser test `apps/web/e2e/us-backup-withholding-flow.test.mjs`
