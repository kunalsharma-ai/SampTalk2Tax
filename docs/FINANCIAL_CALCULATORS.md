# Financial calculators (DS-010)

Planning → Financial calculators (`/orgs/:orgId/planning/calculators`) offers four quick calculators. They work in exact decimals (decimal.js through the accounting engine) and round to the organisation's currency, so the answers match what an invoice or a bank shows. Nothing on the page writes to the books.

| Calculator | Engine function | What it answers |
| --- | --- | --- |
| Loan instalments (EMI) | `emiCalculator` | Equal monthly instalment, total interest, total paid, and the month-by-month schedule. Uses the same instalment formula as recorded loans (`loanInstallment`); the last instalment takes the rounding so the balance ends at exactly zero. Links to Loans to record a real loan. |
| Tax on a price | `taxSplit` | Splits a tax-inclusive amount into before-tax and tax, or adds tax to a before-tax amount. |
| Margin and markup | `marginMarkup` | From a cost and a price: profit, margin and markup. From a cost and a margin wanted: the selling price. |
| Break-even | `breakEven` | Units needed to cover fixed costs (rounded up to whole units), sales value at break-even, and contribution per unit and as a share of price. |

Impossible figures (a zero term, a margin of 100% or more, a variable cost at or above the price, text that is not a plain number) raise `CalculatorError`, and the page shows "Check the figures" with the reason instead of a result.

Tests: `packages/accounting-engine/test/calculators.test.ts` (sums, rounding and refusals) and `apps/web/e2e/financial-calculators-flow.test.mjs` (an owner opens the page from the sidebar and uses every calculator).
