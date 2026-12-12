# Investments (TRS-012)

**Banking → Investments** (`/investments`) tracks mutual funds, listed shares, bonds and
debentures, treasury bills, commercial paper and other investments. Fixed deposits stay on their
own page (see LOANS_AND_TREASURY.md) and are counted in the portfolio. Talk2Tax records trades
that happened; it never buys or sells (TRS-028).

## Holdings and postings

Each investment has four accounts: the investment (an other current or non-current asset), the
bank, income (other income) and gain or loss on sale (other income).

| Event | Posting |
|---|---|
| Purchase (units, total cost including charges) | Dr investment, Cr bank |
| Sale (units, net proceeds) | Dr bank (proceeds), Cr investment (cost of the units sold), Cr gain or Dr loss |
| Income (dividend, interest or other) | Dr bank, Cr income |
| Price per unit | Not posted |

* Cost is the **weighted average**: each sale takes the average cost of the units held at the time
  (rounded to the currency); selling every unit clears the cost.
* Trades are recorded in date order, never in the future, and a sale cannot exceed the units held.
  Only the latest trade can be reversed (its journal is reversed on the date chosen); a price can be
  withdrawn.
* The market value (units × latest price) and the gain not yet realised are shown, **not posted**:
  investments are kept at cost. Fair value or impairment entries, if your accounting framework
  needs them, are made as journals.
* Flags: no price, price older than 30 days, worth 10% or more below cost, maturing within 30 days,
  past maturity and still held.

## Portfolio

Value (market value, or cost without a price; fixed deposits at principal plus interest earned),
cost, gain not yet realised, income in the last 12 months and its yield on cost (deposit interest
not counted), gains on sale in 12 months, and the split by kind, by issuer (marked above 25% of
the value) and by maturity: within 30 days, 31–90 days, 91 days to a year, over a year, none.

## API

`/v1/orgs/:orgId/investments`: `GET` (journals.read), `GET accounts`, `GET :id`, `POST`
(loans.manage), `POST :id/events` (`kind` BUY, SELL, INCOME, PRICE), `POST
:id/events/:eventId/reverse`. Collection `investments` (migration 20270422100000). Audit actions
`investment.created`, `investment.trade_posted`, `investment.price_recorded`,
`investment.event_reversed`.

## Limits

No price feeds, corporate actions (splits, bonuses), accrued bond interest, amortisation of bond
premium or discount, capital gains tax computation, or foreign-currency investments. The method
and the flags have not been reviewed by an accounting professional.

## Code

Engine `packages/accounting-engine/src/investments.ts`; API `apps/api/src/investments`; web
`apps/web/src/app/orgs/[orgId]/investments`; tests `packages/accounting-engine/test/investments.test.ts`,
`apps/api/test/investments.e2e.test.ts`, `apps/web/e2e/investments-flow.test.mjs`.
