# Purchase orders, goods receipts and bill matching

Registry: **AP-015 Purchase order matching**, **AP-016 Goods receipt matching**, **AP-017 Three-way matching**.

A purchase order records what was ordered from a vendor and at what price. Goods receipts record
what arrived. A bill made from the order is checked against it before it posts, so the business
pays only for what it ordered (two-way) and what it actually received (three-way).

## Purchase orders

**Purchases → Purchase orders → New purchase order.** The lines and totals are worked out by the
same code as a bill: tax rates, and under India GST the vendor's state, the place of supply (your
state by default) and the CGST/SGST or IGST split, on the order date. An order also has:

* an **expected delivery** date (an issued order with goods still to come after that date shows as
  **Late**);
* the vendor's quotation or reference, terms for the vendor and an internal memo;
* how its bills are **matched**: **three-way** (bill against order and goods received; for goods)
  or **two-way** (bill against order only; for services, where nothing is received);
* a **price tolerance** (how far above the order price a bill may be) and a **quantity tolerance**
  (how much more than ordered may be received or billed), both in percent, 0 by default.

It is saved as a draft numbered **PO-0001**. **Issue to vendor** fixes it: its vendor, date, lines,
figures, matching and tolerances cannot change afterwards (a database trigger enforces this on the
order and its lines).

| State | Meaning |
| --- | --- |
| Draft | Can be edited or deleted. |
| Issued | Sent to the vendor; nothing received yet (or two-way, not fully billed). |
| Partly received | Some goods received (three-way). |
| Received | Every line received in full (three-way). |
| Billed | Every line billed in full. |
| Closed | Nothing more expected (short-closed with a reason). What was received and billed stays. |
| Cancelled | Withdrawn with a reason; only possible when nothing was received or billed. |

An order with a draft bill waiting cannot be closed until the draft is posted or deleted.

## Goods receipts

**Record goods received…** on an issued three-way order records a goods receipt (**GRN-0001**): the
date (not before the order date, not in the future), the vendor's delivery note or challan, and per
line the quantity accepted and any quantity rejected with a note. Receiving more than ordered is
refused beyond the order's quantity tolerance.

Receipts are never edited or deleted. One entered by mistake is **cancelled** with a reason; it is
kept, and its quantities no longer count as received. A receipt cannot be cancelled when bills
(other than void ones) already bill the quantity it received.

## Making the bill

**Make bill…** creates a **draft bill** for what is left to bill on each line: what was received
(three-way) or ordered (two-way), less what other bills (drafts included, void ones not) already
bill, at the order's prices and tax rates. It carries the vendor's invoice number, which is checked
for duplicates as on any bill. Each bill line remembers the order line it bills, also when the bill
is edited; a bill can also be entered by hand against an order through the API with
`purchaseOrderId` and `purchaseOrderLineId` on its lines.

## Matching (AP-017)

A bill matched to an order shows **Purchase order match** on its page, line by line: quantity
billed, ordered, received, billed on other bills, and the price against the order price. A line is
an exception when:

| Check | Exception |
| --- | --- |
| Price | The bill price is above the order price plus the price tolerance (a lower price is fine). |
| Quantity ordered | This bill and other bills together bill more than ordered plus the quantity tolerance. |
| Quantity received (three-way) | They bill more than received plus the quantity tolerance. |
| Not on the order | A bill line that is not for an order line (freight, for example). |
| Order not open | The order is closed or cancelled. |

Several bill lines for one order line add up, together with what other **posted** bills bill (for a posted bill, only those posted before it). Draft bills do not count against each other in the match: the first to post wins. They do count when **Make bill…** works out what is left, so the same quantity is not drafted twice; the order shows them as *in draft* next to what is billed. **A bill with exceptions does not post**: posting is
refused with the differences listed. The bill can be corrected to the vendor's invoice, the goods
received recorded, or someone who can **decide approvals** (owners, admins and approvers, not
accountants) can **Accept differences…** with a reason. The acceptance applies to exactly the
differences it was given for: if the bill or the receipts change and the differences with them, it
no longer applies and earlier acceptances are listed as such. Acceptances are kept with the bill
(they can never be changed) and in the audit trail, and are removed only with a deleted draft bill.

A bill that matches, or whose differences are accepted, posts like any bill (approval rules, TDS
and GST included). Voiding a posted bill frees what it billed.

## Not yet covered

* Orders in another currency (orders are in the functional currency).
* Stock: goods receipts record quantities against orders but do not move inventory; inventory is a
  separate module.
* Printing or emailing a purchase order to the vendor.

## Bill pipeline (WFLOW-020)

**Purchases → Bill pipeline** (`GET /v1/orgs/:orgId/purchases/bill-pipeline[?step=]`, `GET .../:documentId`, `purchases.read`) shows each draft or posted bill dated in the last 120 days on its way from arriving to being paid. It is read only: every step is an existing feature, and the pipeline gathers what each one already knows.

| Step | Done when | Needs someone when |
|---|---|---|
| Invoice received | Always (the bill exists) | — |
| Document read | The bill was saved from a bill reading | Not needed when entered by hand |
| Supplier checked | No medium or high supplier finding (GSTIN, PAN, portal check, duplicates) | A medium or high finding |
| Duplicate check | No earlier bill with the same vendor invoice number, or a person reviewed the finding | "Vendor invoice number used before", unreviewed |
| Purchase order match | The bill matches its order, or the differences were accepted | Differences not accepted. Not needed without an order |
| Tax check | No medium or high GST finding naming this bill (posted bills only) | A medium or high finding |
| Approval | Approved for the current total | Not asked for, pending or rejected. Not needed below the approval policy amount |
| Posted to the ledger | Posted | A draft with nothing else holding it up (otherwise waiting) |
| Payment scheduled | Paid in full, or on the payment schedule | Posted, unpaid and not scheduled |

A bill stands at the first step that needs someone; later steps that depend on it show as waiting. A posted bill that is scheduled but not yet paid stands at payment "on its way". The engine is `billPipeline` in `packages/accounting-engine/src/bill-pipeline.ts`.

Not covered: the pipeline does not run steps by itself (nothing is posted, approved or paid automatically), and GST findings about a particular bill appear only once it is posted, because the supplier checks read posted bills.
