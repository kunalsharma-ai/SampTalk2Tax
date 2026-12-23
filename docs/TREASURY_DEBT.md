# Debt and covenants

Banking → **Debt and covenants** (`/orgs/:orgId/treasury/debt`) covers TRS-019 (covenant tracking),
TRS-018 (financing scenarios) and TRS-024 (refinancing analysis). Engine:
`packages/accounting-engine/src/debt-analysis.ts`. API: `apps/api/src/treasury-debt`.

It is analysis only (TRS-028). Borrowing, repaying and prepaying go through **Loans** and their approvals.

## Covenants (TRS-019)

Each covenant is stored in `debt_covenants` (migration 20270419100000) with these fields:

- a kind;
- a limit;
- the loan it belongs to, or all borrowing;
- how often the lender tests it (quarterly, half-yearly or annually, counted from the fiscal year start);
- a warning band (default 10% of the limit).

The values are tested against the books:

| Kind | Requirement | Formula |
| --- | --- | --- |
| Debt to equity | at most | loan balances ÷ (assets − liabilities) |
| Debt to EBITDA | at most | loan balances ÷ EBITDA of the last 12 months |
| Debt service coverage | at least | EBITDA ÷ principal and interest due in the next 12 months |
| Interest cover | at least | operating profit ÷ interest, last 12 months |
| Current ratio | at least | current assets ÷ current liabilities |
| Minimum net worth / cash | at least | assets − liabilities / cash and bank |

EBITDA here means operating profit plus depreciation, over the 12 calendar months up to today. Loan balances and installments come from Loans.

Each result has one of these statuses:

- **met**;
- **at risk**: inside the limit but within the warning band;
- **breached**.

A debt cap counts as breached when EBITDA or net worth is negative and loans are outstanding.

**Record test** keeps that day's value and status on the covenant as the record for the lender. Recorded tests are never edited.

Covenants can be changed while active, or retired. Creating, changing, retiring and testing a covenant are all audited (`debt_covenant.*`).

Lenders define these ratios in different ways, and the facility letter's definition always wins. A finance professional should review the definitions before results go to a lender.

## Financing options (TRS-018)

`POST /treasury/debt/financing` compares up to five offers. Each offer has an amount, a rate, a term and a method, plus a processing fee (%) and fixed charges. For each offer it shows:

- the installment and the largest installment;
- interest and fees together;
- the **effective annual rate**: the internal rate at which the installments repay the money actually received (principal less fees), compounded monthly;
- first-year debt service;
- debt service coverage and debt to EBITDA once the loan is taken.

It also names the cheapest offer by total cost and the offer with the lowest effective rate.

## Refinancing (TRS-024)

`POST /treasury/debt/refinancing` takes an active loan and new terms: rate, months, method, a prepayment charge as a % of the balance, and fees. It compares the old loan's remaining interest with the new schedule's interest, less the charges.

It returns:

- the net saving;
- the change in the monthly installment;
- the break-even month, when the cumulative interest saved first covers the charges;
- **refinance** or **keep**.

## Permissions

- Reading, comparing and refinancing analysis need `journals.read`.
- Managing covenants needs `loans.manage`.
