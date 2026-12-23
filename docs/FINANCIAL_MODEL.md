# Financial models (FPA)

Three-statement, driver-based financial models: a monthly income statement, balance sheet and
cash-flow statement projected from an opening balance sheet and a set of assumptions. Nothing is
posted to the books; every figure is a projection and is labelled hypothetical on screen.

> **Accountant review needed.** The projection rules below (depreciation, tax, working capital)
> are simplifications for planning. They have not been reviewed by a chartered accountant.

## Engine (`packages/accounting-engine/src/financial-model.ts`)

- `runFinancialModel(opening, assumptions)` projects 1 to 60 months (up to five years, FPA-034).
  For each month:
  - revenue = first-month revenue grown monthly by the growth percent (FPA-006);
  - cost of sales = revenue × (1 − gross margin);
  - operating costs = each named cost, raised yearly by its own percent (FPA-007, FPA-013);
  - payroll = headcount lines (role, count, cost per head, from/to month) (FPA-009);
  - depreciation = existing depreciation plus straight-line depreciation of each capital item from
    the month it is bought (FPA-012);
  - interest on the opening debt of the month; tax on positive profit at the tax rate, paid the
    following month;
  - receivables, inventory and payables from days of revenue / cost of sales (30-day months);
  - debt repaid monthly, never below zero.
  Cash is the balancing result of the cash-flow statement, and every month the balance sheet is
  checked (assets = liabilities + equity) so a change to any assumption flows through all three
  statements (FPA-025..028).
- `rollUpModel(months, 'QUARTER' | 'YEAR', fiscalYearStartMonth)` totals flows and takes closing
  balances (FPA-003 view, FPA-034).
- `modelSensitivity` moves each driver up and down by a step and ranks them by the swing in net
  income and ending cash (FPA-017).
- `modelBreakEven` gives the first profitable month, the month cumulative profit turns positive and
  the monthly revenue needed to break even at the current margin and fixed costs (FPA-018).
- `unitEconomics` gives contribution, payback months, lifetime and lifetime value to acquisition
  cost (FPA-020).
- `compareModelRuns` compares two versions on headline figures (FPA-022).
- `modelOpeningFromBalances` builds the opening balance sheet from trial-balance rows.

## Storage and API

Collection `financial_models` (migration `20270412100000_financial_models`). Each model keeps an
append-only `versions` array; a saved version is never changed (FPA-022). Routes under
`/v1/orgs/:orgId/financial-models`:

| Route | Permission | What |
| --- | --- | --- |
| `GET /` | reports.read | Models with their latest version |
| `GET /suggestion` | reports.read | Opening balances at the end of last month and a three-month run rate |
| `POST /unit-economics` | reports.read | Unit economics for the figures sent |
| `GET /:id?version=` | reports.read | Months, quarters, years, break-even |
| `GET /:id/compare?a&b` | reports.read | Two versions compared |
| `GET /:id/sensitivity?version&step` | reports.read | Drivers ranked by effect |
| `POST /` | budgets.manage | Create a model (version 1) |
| `POST /:id/versions` | budgets.manage | Save a new version, optionally refreshing the opening from the books |
| `POST /:id/roll-forward` | budgets.manage | New version starting this month from current balances (rolling forecast, FPA-005); 409 `ALREADY_CURRENT` |

Every change is written to the audit trail.

## Screens

- **Planning → Financial models** (`/planning/models`): your models, start a model from your books,
  unit economics.
- **Model** (`/planning/models/[id]`): projected statements by year, quarter or month, assumptions
  (saved as a new version), model versions with comparison, and sensitivity.

Related: department budgets (FPA-010, `docs` for EXP-014) and project budgets through job costing
(FPA-011).
