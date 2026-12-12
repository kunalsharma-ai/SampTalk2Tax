# Treasury liquidity

Banking → **Liquidity** (`/orgs/:orgId/treasury/liquidity`) answers: is there enough cash, will
there be, and where could it work harder? Features TRS-003, TRS-005, TRS-006, TRS-020, TRS-021,
TRS-025 and TRS-026. Engine: `packages/accounting-engine/src/treasury-liquidity.ts`. API:
`apps/api/src/treasury-liquidity`.

**Suggestions only (TRS-028).** Nothing here moves money, places a deposit or borrows. A person acts
on a suggestion through the usual screens (bank transfers, fixed deposits, loans) and their approvals.

## What it shows

| Part | How it is worked out |
| --- | --- |
| Recommended reserve (TRS-025) | Reserve months × average monthly cash costs (every P&L expense but depreciation, over the last three complete months) + loan installments due in the next 90 days. |
| Liquidity status (TRS-005) | **Shortage** if cash is overdrawn or the forecast goes below zero; **Watch** if cash is below the reserve or the forecast goes below it; else **Healthy**. Also months of costs covered and runway (only when cash is falling). |
| Shortage forecast (TRS-020) | The 90-day cash forecast (open invoices and bills with each contact's payment habits, planned items) with loan installments taken off on their due dates (overdue ones today), against zero and the reserve, in the expected and cautious case. |
| What could close the gap | Invoices already due that the forecast expects only after the shortage date (chase them) and bills it pays before it (ask for a later date), largest first until they cover the shortfall. |
| Bank account visibility (TRS-003) | Each bank and cash account's book balance, last statement line, last reconciliation, and checks: no statement, statement older than the stale setting, never or long ago (45 days) reconciled, unmatched lines, overdrawn, feed not delivering; and the share of cash in accounts with a current statement. |
| Cash allocation (TRS-021) | Cover an overdraft from the account with most cash; place the surplus (cash − reserve − net payments of the next 30 days) in whole deposit steps; spread when one bank holds over 80% of cash; idle accounts with no posting for 90 days; rebuild the reserve when cash is below it. Only functional-currency accounts are moved between. |
| Working capital (TRS-006) | Working capital, current/quick/cash ratios, DSO, DPO, days of stock and the cash conversion cycle, from today's balances and the last three complete months' flows. Receivables and payables include GST, so the days read a little high. |
| Working capital plan (TRS-026) | Cash released once each target is reached: (DSO − target) × daily revenue; invoices over 60 days late; (target DPO − DPO) × daily supplier spend (only when something is owed to suppliers); (stock days − target) × daily cost of sales. The total counts faster collection and chasing old invoices once (the larger). |

## Settings

`GET/PUT /v1/orgs/:orgId/treasury/liquidity/policy` (`budgets.manage` to change; audited as
`treasury_policy.changed`), stored in `treasury_policies` (one per organisation): reserve months
(1–24, default 3), target DSO (45), DPO (30), stock days (60), statement stale after (7 days),
deposit step (1,00,000).

`GET /v1/orgs/:orgId/treasury/liquidity` needs `reports.read`.

## Limits

- The cash forecast does not know payroll, rent or tax unless they are planned items; add them there.
- Cash costs come from the books, so a month not yet posted lowers the reserve.
- The MSME payment limit is mentioned as a step, not checked. These rules of thumb need review by a
  treasury or finance professional before relying on them.
