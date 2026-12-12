# CEO dashboard (executive command centre)

The CEO dashboard (`/orgs/:orgId/command-center`, Overview → CEO dashboard) puts the figures a
chief executive asks for on one screen, read from posted journals only. CMD-001..038.

## Figures

Engine: `packages/accounting-engine/src/command-center.ts`. API: `GET /v1/orgs/:orgId/command-center`
(reports read).

| Figure                      | How it is read                                                             |
| --------------------------- | -------------------------------------------------------------------------- |
| Revenue                     | Credits less debits on revenue accounts, excluding other income            |
| Gross profit                | Revenue less cost of sales                                                 |
| Operating expenses          | Operating expense and payroll accounts                                     |
| EBITDA                      | Net profit plus interest, income tax and depreciation                      |
| Net profit                  | All income less all expenses (closing journals excluded)                   |
| Cash                        | Balance of bank and cash accounts at the period end                        |
| Cash runway                 | Cash divided by the average monthly net cash outflow; none when cash grows |
| Receivables, payables       | Control account balances at the period end                                 |
| Tax liabilities             | Tax payable less tax receivable                                            |
| Working capital             | Current assets less current liabilities                                    |
| Forecast revenue and profit | Least-squares trend of the months in the period, three months ahead        |
| Financial health            | The virtual CFO's health score                                             |

Every figure is shown against the previous period of the same length (whole calendar months shift
back by the same number of months).

## Filters

Organisation (any the user belongs to), country, period (this month, quarter, financial year, last
12 months or custom), department, project, business unit (the `business_unit` financial tag),
customer segment (key customers that make up 80% of revenue, other, domestic, international) and
display currency. Filters live in the address, so a view can be shared, and every card on the page
reads the same filters. Another currency is converted at the latest exchange rate entered; with no
rate the request fails with `NO_RATE`.

## Why a figure moved

`GET /v1/orgs/:orgId/command-center/explain/:metric` for revenue, grossProfit, operatingExpenses,
ebitda and netProfit returns the variance against the previous period, the accounts that contributed
most, the largest transactions behind them, what to look into and possible corrective actions. The
suggestions are rules of thumb and should be reviewed by an accountant.

## Asking the assistant

"Ask about these figures" starts a copilot conversation with the figures and filters as context. The
assistant keeps its usual permissions and approval rules.
