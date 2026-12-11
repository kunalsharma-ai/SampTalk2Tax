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

# Purchase commitments and budget checks

PROC-009, PROC-017, PROC-019, PROC-020. Money is committed before it is spent. For each account and
fiscal year, Talk2Tax adds up:

| Figure | What counts |
|---|---|
| Budget | The approved budget version for the year (Planning, Budgets), all twelve months. |
| Posted | Posted revenue and expense movements in the year, as on Budget vs actual. |
| Ordered | Issued purchase orders: each line's net amount (before tax) in proportion to the quantity not yet on a posted bill. Draft orders, closed and cancelled orders commit nothing. An order counts in the year of its expected delivery date, or its order date. |
| Requisitioned | Approved requisitions not yet ordered, at their estimate, in the year they are needed. |
| Available | Budget less posted, ordered and requisitioned. Negative when over. |

States: within budget, nearly spent (90% or more used), over budget, or no budget for the account.
A posted bill against an order moves the amount from ordered to posted, so nothing is counted twice.

## Budget check on requisitions

A requisition waiting for approval shows a budget check for the fiscal year of its needed-by date:
for each account, available before and after this requisition. Approving one that takes any account
over its budget is refused (409 `OVER_BUDGET_NOTE_REQUIRED`) unless the approver writes a note.
With a note it is approved, marked "Approved over budget", and the check is kept with the
`requisition.approved` audit event. Rejecting never needs the budget. Accounts with no budget line
are shown but never block.

- Engine: `packages/accounting-engine/src/procurement-budget.ts` (`budgetAvailability`,
  `openLineValue`, `requisitionBudgetCheck`).
- API: `GET /v1/orgs/:orgId/procurement/commitments?fiscalYear=` (purchases.read); the requisition
  detail carries `budgetCheck` and `overBudgetApproved`.
- Web: Purchases, Purchase commitments (`/purchases/commitments`); the Budget check card on a requisition.
- Tests: `packages/accounting-engine/test/procurement-budget.test.ts`,
  `apps/api/test/commitments.e2e.test.ts`, `apps/web/e2e/commitments-flow.test.mjs`.

# Approval levels (PROC-008)

An organisation can set, on Purchase requisitions, Approval levels:

- **Second approver from** an estimated total: two different people with the approve permission must
  approve. The first approval keeps the requisition waiting (`requisition.first_approval` in the
  audit trail); the second approves it.
- **Owner or admin from** an estimated total: the final approval must come from an owner or admin.
  With two approvals, the first may come from any approver.

The levels a requisition needs are fixed when it is sent for approval, so a later change does not
move a requisition already waiting. The person who asked never approves; nobody approves twice. Any
approver can reject, also after a first approval. Only someone who manages the organisation
(`org.manage`) changes the levels; each change is audited (`procurement_policy.changed`).

- Engine: `packages/accounting-engine/src/procurement-approvals.ts` (`requisitionApprovalRule`,
  `requisitionApprovalStep`, `procurementPolicyIssues`).
- Data: `procurement_policies` (one per organisation, migration `20270329100000_procurement_policies`);
  requisitions carry `approvals`, `approvalsNeeded`, `seniorNeeded`.
- API: `GET/PUT /v1/orgs/:orgId/procurement/approval-policy`; the requisition detail carries `approval`.
- Tests: `packages/accounting-engine/test/procurement-approvals.test.ts`,
  `apps/api/test/procurement-approvals.e2e.test.ts`, `apps/web/e2e/approval-levels-flow.test.mjs`.

# Contract renewals and renewal alerts (PROC-015, PROC-030)

A vendor contract ([VENDOR_CONTRACTS.md](VENDOR_CONTRACTS.md)) is due for renewal from 60 days
before its last day. Purchases, Contract renewals lists contracts due, and those that ended in the
last 90 days with no renewal and no decision ("ended without renewal": bills from then on are no
longer checked against agreed prices).

- **Renew** (purchases.manage): a new contract from the day after the end to the date given, with
  every contract price changed by a percentage (rounded to 2 places), the same items-only setting,
  and payment terms, spend cap, title and vendor reference kept unless changed. The new contract
  records which one it renews; the old one shows "Renewed by". A contract is renewed once;
  terminated contracts cannot be renewed. Audit: `vendor_contract.renewed` with each price from and to.
- **Not renewing** (purchases.manage): a reason is recorded on the contract; it stops showing as due
  or lapsed. Audit: `vendor_contract.not_renewing`.
- **Alert** `CONTRACT_RENEWAL` (Alerts, area Leakage, setting "Warn from" 7 to 180 days, default 60):
  a warning for a contract ending within the window, critical once it has ended without a decision;
  clears when it is renewed or not renewing is recorded.

- Engine: `packages/accounting-engine/src/contract-renewals.ts` (`vendorRenewalState`,
  `onVendorRenewalList`, `renewedPrices`, `vendorRenewalIssues`, `renewalStart`).
- API: `GET /purchases/vendor-contracts/renewals`, `POST /purchases/vendor-contracts/:id/renew`,
  `POST /purchases/vendor-contracts/:id/not-renewing`; contract detail carries `renewal`.
- Tests: `packages/accounting-engine/test/contract-renewals.test.ts`,
  `apps/api/test/contract-renewals.e2e.test.ts`, `apps/web/e2e/contract-renewals-flow.test.mjs`.

# Possible duplicates and suggested vendors (PROC-028, PROC-021)

While a requisition is a draft, waiting or approved, its page shows two checks worked out from the
organisation's own records (no AI, nothing changes):

- **Possible duplicates**: other open requisitions, draft or issued purchase orders and posted bills
  from the last 90 days with the same kind of item charged to the same account as one of its lines.
  Items match when at least half of their describing words are the same (case, filler words such as
  "pcs" or "set of", and plurals ignored).
- **Suggested vendors**: vendors who billed similar items in the last 365 days, ranked by how many of
  the requisition's items they supplied, then by having the lowest last price, then by how recently;
  with their last unit price for each item (in the organisation's currency).

- Engine: `packages/accounting-engine/src/procurement-insights.ts` (`itemWords`, `itemSimilarity`,
  `possibleDuplicates`, `suggestVendors`).
- API: the requisition detail carries `insights` (`ProcurementInsightsService`).
- Tests: `packages/accounting-engine/test/procurement-insights.test.ts`,
  `apps/api/test/procurement-insights.e2e.test.ts`, `apps/web/e2e/requisition-insights-flow.test.mjs`.

# Procurement savings and repeat purchases (PROC-026, PROC-027)

Purchases, Procurement savings reads posted bills of the last 365 days (before tax, converted at each
bill's rate) and groups their lines into items: the same account and the same kind of item by
description (as for possible duplicates).

- **Price differences between vendors**: each item bought from more than one vendor, every vendor's
  average and last unit price, and the saving: what was paid above the lowest unit price any vendor
  charged for it. A guide for the next quote, not a promise: quality and terms can differ.
- **Expected repeat purchases**: items bought on three or more different days; the median gap between
  purchases, the median quantity, and the next expected date (overdue when it has passed).

- Engine: `packages/accounting-engine/src/procurement-savings.ts` (`procurementSavings`).
- API: `GET /v1/orgs/:orgId/procurement/savings` (purchases.read).
- Tests: `packages/accounting-engine/test/procurement-savings.test.ts`,
  `apps/api/test/procurement-savings.e2e.test.ts`, `apps/web/e2e/procurement-savings-flow.test.mjs`.

## Purchase returns (PROC-012)

Goods sent back to a vendor are recorded on the purchase order they came on (Return goods on the
order page; `POST /v1/orgs/:orgId/purchases/orders/:id/returns`). Only what is kept on a line
(received on goods receipts, less earlier returns) can go back, and the reason is one of damaged,
wrong item, quality, more than needed or other (with a note).

- What is kept falls, so what is left to bill falls with it, a draft bill for the returned goods no
  longer matches (three-way), and the line can receive replacements up to the ordered quantity.
- A bill already posted keeps the match it was posted with: a return settles billed goods with a
  vendor credit, not by reopening the bill.
- For the part already billed on posted bills, the return prepares a draft vendor credit at the
  order's price and tax rate (`raiseCredit: false` leaves it out). Post it once the vendor agrees.
- Cancelling a return (entered by mistake) deletes its draft credit; once the credit is posted it
  must be voided first. A goods receipt whose goods were returned cannot be cancelled while the
  return stands.
- `GET /purchases/returns` lists every return with its vendor credit, and counts credits still to
  post and returns billed without a credit. Rules: `packages/accounting-engine/src/purchase-returns.ts`;
  records: `purchase_returns` (migration 20270330100000).
