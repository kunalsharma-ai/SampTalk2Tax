# Currency risk (TRS-014, TRS-022)

**Treasury → Currency risk** (`/treasury/currency-risk`, plans with multi-currency) shows what the
business holds and owes in other currencies and warns when that exposure needs attention.
Talk2Tax never buys, sells or hedges currency (TRS-028): it reads the books and warns.

## What it shows

* **Positions by currency.** Every foreign-currency balance in posted journals that revaluation
  would restate (bank, receivables, payables, loans), netted per currency: assets less
  liabilities. Each is valued at the latest recorded rate on or before today and compared with what
  the books carry; the difference is the unrealised gain or loss that a revaluation would post.
* **If rates move.** The change in value of each position, and all positions together, if its
  rate moved by −10%, −5%, +5% and +10%. Currencies are assumed to move together in the total.
* **Rate movements.** The latest rate, how old it is, its change against the rate 30 and 90 days
  before it, and the range of rates recorded in the 90 days to the latest one.
* **Currency warnings.** The same checks as the Foreign-currency exposure alert, with limits you
  can try on the page.

## Warnings (FX exposure alerts)

| Warning | When | Severity |
|---|---|---|
| Position over the limit | The net position's value is above the limit per currency (0 = no limit) | Critical when more than 50% over |
| Rate moved | The 30-day change is at least the set percentage | Critical when it is twice the percentage and against the position (a fall for a net asset, a rise for a net liability) |
| Unrealised loss | Revaluing now would post a loss above the set amount (0 = off) | Warning |
| Stale rate | The latest rate is more than 7 days old | Warning |
| No rate | Balances are held in a currency with no recorded rate | Warning |

The alert (`FX_EXPOSURE`, area Cash, on **Alerts**) has its own settings: rate moved by (default
3%), limit per currency and revaluation loss above (both 0 = off). It links to this page and to
Exchange rates.

## API

`GET /v1/orgs/:orgId/fx/risk?movePercent=&maxOpen=&lossAmount=` (reports.read, multi-currency
plans). Returns `positions`, `moves`, `sensitivity`, `findings`, `totals` and the foreign lines.

## Limits

* Positions are balances in the books only. Expected flows (orders, forecasts) and hedges or
  forward contracts held at the bank are not counted.
* Rates come from **Exchange rates**; record them often, or every figure is valued at an old rate.
* Non-monetary balances kept at historical rates (see MULTI_CURRENCY.md) are left out.
* The limits and severity rules are a starting point and have not been reviewed by a treasury
  professional.

## Code

* Engine: `packages/accounting-engine/src/fx-risk.ts` (`currencyPositions`, `rateMovement`,
  `fxSensitivity`, `fxRiskFindings`); alert rule in `alerts.ts`.
* API: `apps/api/src/fx/fx-risk.service.ts`, `fx-risk.controller.ts`; alert case in
  `alerts/alerts.service.ts`.
* Web: `apps/web/src/app/orgs/[orgId]/treasury/currency-risk/page.tsx`.
* Tests: `packages/accounting-engine/test/fx-risk.test.ts`, `apps/api/test/fx-risk.e2e.test.ts`,
  `apps/web/e2e/currency-risk-flow.test.mjs`.
