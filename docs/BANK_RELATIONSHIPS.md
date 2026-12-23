# Bank relationships and treasury risk

Banking → **Bank relationships** (`/orgs/:orgId/treasury/banks`) covers three features:

- TRS-017: bank relationship management;
- TRS-027: treasury risk monitoring;
- TRS-028: treasury actions are never executed automatically.

Code:

- Engine: `packages/accounting-engine/src/bank-relationships.ts`.
- API: `apps/api/src/treasury-banks`.
- Data: `bank_relationships` (migration 20270420100000).

## Banks (TRS-017)

Each bank record keeps:

- the bank's name and branch;
- the relationship manager's name, email and phone;
- the ledger bank or cash accounts held there and the loans taken from it;
- its facilities;
- the fees it charges each year.

**No bank account numbers are stored.** Accounts are linked by their ledger account. Each account and each loan can belong to only one bank.

### Facilities

For each facility, the amount used comes from the books where possible:

| Facility | Used |
| --- | --- |
| Overdraft, cash credit | How far the linked accounts are overdrawn in the books, shared across these facilities in order |
| Term loan | The balance of the linked loans |
| Letter of credit, guarantee, card, other | Entered |

### What the page shows for each bank

- cash held, and its share of all cash;
- borrowing;
- each facility's limit, amount used, amount available and rate;
- facility renewals: due within 60 days, or overdue;
- fees;
- flags: renewal overdue or due, a facility over 85% used, more than 60% of cash at one bank, no accounts linked.

Every create, change and archive is audited (`bank_relationship.*`).

## Treasury risk (TRS-027)

`GET /treasury/risk` rates each risk low, medium or high. The overall rating is the worst of them.

| Risk | Medium | High |
| --- | --- | --- |
| Cash concentration (largest bank's share of cash, two or more banks) | > 60% | > 80% |
| Facility headroom (share of all facility limits used) | > 70% | > 85% |
| Facility renewals | due within 60 days | past the date |
| Loan covenants (from Debt and covenants) | at risk | breached |
| Debt falling due within 12 months | > 50% of debt, or more than cash | both |
| Currency position (10% move on net foreign monetary balances, against net worth) | > 2% | > 5% |

The thresholds are rules of thumb. They need review by a treasury professional before anyone relies on them.

## Never executed (TRS-028)

Every treasury page is analysis or a record only:

- Liquidity (allocation suggestions);
- Debt and covenants (financing and refinancing);
- Bank relationships.

Money moves only when a person acts through the usual screens and their approvals: payments, transfers, Fixed deposits and Loans.

The assistant cannot take these actions either. `NEVER_ASSISTANT_ACTIONS` in `apps/api/src/copilot/copilot.actions.ts` lists:

- transferring funds;
- placing or breaking deposits;
- taking or repaying loans;
- drawing on a facility;
- investing;
- buying currency.

The server refuses to start if any of these is ever added as an assistant action.
