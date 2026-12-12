# Group treasury: cash pooling and intercompany funding (TRS-007, TRS-008)

**Group consolidation → a group → Group treasury** (`/consolidation/:groupId/treasury`) works on a
consolidation group owned by this organisation. Talk2Tax records money that moved and suggests
transfers; it never moves money between bank accounts (TRS-028).

## Intercompany loans (TRS-008)

A loan from one group company to another, in the same functional currency (loans across
currencies are not supported yet and are refused). Recording the loan posts nothing. Each event is
posted in **both** companies in one database transaction, with the reference `ICL-NNNN`:

| Event | Lender | Borrower |
|---|---|---|
| Advance | Dr loan receivable, Cr bank | Dr bank, Cr loan payable |
| Interest charge | Dr loan receivable, Cr interest income | Dr interest expense, Cr loan payable |
| Repayment | Dr bank, Cr loan receivable | Dr loan payable, Cr bank |

* Interest is simple, actual/365, on the balance outstanding each day from the last interest
  charge (or the first advance). Interest charged is added to the balance, so it earns interest
  only once charged. Leave the amount empty to have it worked out to the date.
* Advances cannot exceed the loan amount, repayments cannot exceed what is owed, events are
  recorded in date order and never in the future. Only the latest event can be reversed; the
  reversal reverses both companies' entries.
* Flags: overdue (past the due date and still owed), no interest charged for more than 95 days,
  interest-free (a transfer pricing and company-law question for an adviser), nothing drawn.
* Each loan account is checked against its company's chart (receivable: asset, not bank; bank:
  bank or cash; income: revenue; payable: liability; expense: expense). Accounts used by an
  elimination rule are refused, and an elimination rule can no longer use a loan account.
* **Consolidation:** loan events are eliminated by their exact amounts, like intercompany
  transactions: the balance owed at the end date and the interest in the period.
* Rights: journals.post in both companies to record a loan or post an event, journals.reverse in
  both to reverse, journals.read in both to see it. Group members with loans cannot be removed.

## Cash pooling analysis (TRS-007)

For each company: bank and cash balances (accounts of subtype Bank or Cash) from posted journals,
overdrawn accounts, the balance it keeps (Pool settings), its surplus or shortfall, and its cash
in the group currency at the latest closing rate set on the consolidation (companies without a
rate are left out of the group totals). Suggested sweeps cover shortfalls from surplus in the same
currency, largest surplus first; shortfalls no surplus can cover are listed. The interest saved a
year is (swept amount + overdrafts offset by credit balances in the same company) × (borrowing
rate − deposit rate). Needs report access in every company; settings need budgets.manage and are
audited (`cash_pool.settings_changed`).

## API

Under `/v1/orgs/:orgId/consolidation/groups/:groupId` (plans with consolidation):
`GET|POST loans`, `POST loans/:loanId/events`, `POST loans/:loanId/events/:eventId/reverse`,
`GET|PUT cash-pool`. Collections `intercompany_loans` and `cash_pool_settings` (migration
20270421100000).

## Limits

* Same-currency loans only; no withholding tax on interest, no loan schedules, no notional pooling
  bank products. Interest rules, arm's-length rates and the deposit/borrowing rates have not been
  reviewed by a treasury or tax professional.

## Code

Engine `packages/accounting-engine/src/group-treasury.ts`; API `apps/api/src/group-treasury`;
web `apps/web/src/app/orgs/[orgId]/consolidation/[groupId]/treasury/page.tsx`; tests
`packages/accounting-engine/test/group-treasury.test.ts`, `apps/api/test/group-treasury.e2e.test.ts`,
`apps/web/e2e/group-treasury-flow.test.mjs`.
