# Procurement: purchase requisitions, quotes and comparison

PROC-001 to PROC-005. Before anyone orders, a person asks to buy something; someone else approves
it; a buyer asks vendors for quotes, records them, compares them and awards one. The award creates
a draft purchase order, which then follows the normal purchase order, goods receipt and bill matching
flow ([PURCHASE_ORDERS_AND_MATCHING.md](PURCHASE_ORDERS_AND_MATCHING.md)).

## Flow

| Step | Who | Permission | What happens |
|---|---|---|---|
| Ask to buy | Anyone who can buy | `purchases.manage` | A requisition `PR-000001` with lines (item, quantity, unit, estimated unit price, account to charge), a needed-by date and a reason. Saved as a draft, or sent for approval straight away from the form. |
| Approve or reject | An approver | `approvals.decide` | The person who asked can never decide their own requisition, whatever their role. Rejecting needs a note. |
| Ask vendors for quotes | Buyer | `purchases.manage` | Pick vendors and a reply-by date (not after the needed-by date). Vendors with an email address get the request by email through the organisation's mail settings and communication policy; the rest are recorded as asked, with the reason shown. |
| Record a quote | Buyer | `purchases.manage` | One quote per vendor: unit price per line, delivery days, received date, valid-until date, reference. A line left out makes the quote incomplete. |
| Compare and award | Buyer | `purchases.manage` | The comparison ranks quotes and recommends one. Awarding a quote other than the recommended one needs a reason. Awarding creates a draft purchase order at the quoted prices and marks the requisition Ordered. |

A requisition can be cancelled with a reason until it is ordered. Every step is in the audit trail
(`requisition.created`, `.submitted`, `.approved`, `.rejected`, `.quotes_requested`, `.quote_recorded`,
`.awarded`, `.cancelled`).

## Comparison rules

`compareQuotations` in `packages/accounting-engine/src/procurement.ts` ranks quotes by, in order:

1. Complete (prices every line) and still valid on the comparison date.
2. Arrives in time: received date plus delivery days is on or before the needed-by date.
3. Lowest total (decimal arithmetic).
4. Shortest delivery.

It also gives the difference from the estimate in percent, the best price for each line and plain
reasons for the recommendation, including a note when fewer than three quotes were collected. There
is no recommendation when no quote is complete and valid. No AI is involved.

## Data

- `purchase_requisitions` (migration `20270328100000_purchase_requisitions`): lines, status, decision,
  quote requests, awarded quote and the purchase order id.
- `requisition_quotes`: one per requisition and vendor (unique index).

The award claims the requisition (APPROVED to ORDERED) before creating the purchase order and puts it
back if the order cannot be created, so two buyers cannot order the same requisition twice.

## Where

- Web: Purchases, Purchase requisitions (`/purchases/requisitions`, `/purchases/requisitions/[id]`).
- API: `/v1/orgs/:orgId/procurement/requisitions` (list, create, get, update, submit, decide, cancel,
  quote-requests, quotes, award, accounts).
- Tests: `packages/accounting-engine/test/procurement.test.ts`, `apps/api/test/requisitions.e2e.test.ts`,
  `apps/web/e2e/requisitions-flow.test.mjs`.

## Not yet

Approval hierarchies by amount (PROC-008), procurement budgets and budget availability checks
(PROC-009, PROC-020) and a vendor-facing quote form are separate features.
