# Inventory finance (NAV-025, INV-001/002/003/005/008/012)

The **Inventory** section of the menu keeps a perpetual stock ledger valued at **weighted average cost**, and posts every change in stock value to the general ledger. It is a module of its own (Settings → Modules), suggested off for services, software and education businesses.

## Items

`stock_items` (migration `20270327100000_inventory`): a code (SKU, unique per organisation, case-insensitive), name, unit, the **inventory account** (asset, subtype INVENTORY) the stock is held in, the **cost of sales account** (expense, subtype COST_OF_SALES) it is charged to when sold, an optional reorder level, and the running position: quantity on hand and value. An item can be archived only when nothing is on hand.

## Movements

`stock_movements`, numbered `SM-000001`. Each is posted with `source: INVENTORY`:

| Movement | Quantity | Value | Journal |
| --- | --- | --- | --- |
| Receipt | in | quantity × unit cost paid | Dr inventory, Cr source (payable, accrual, bank, cash or equity) |
| Issue | out | at average cost | Dr cost of sales (or another expense), Cr inventory |
| Write-off | out | at average cost | Dr the expense chosen, Cr inventory |
| Stock count | difference to the counted quantity | at average cost (or the cost given when nothing is on hand) | shortfall Dr expense, Cr inventory; surplus the other way |

Rules (engine `packages/accounting-engine/src/inventory.ts`):

* Quantities have up to three decimals. Taking out everything takes out all the value, so no rounding is left on an empty item.
* Nothing can be taken out beyond what is on hand.
* The average depends on the order of movements, so a movement cannot be dated before the item's latest one, or in the future. Movements on one item are serialised with a lock.
* The latest movement can be reversed with a reason: its journal is reversed on the date given and the item goes back to its position before it.
* A movement whose value rounds to nothing posts no journal.

## Valuation

`GET /v1/orgs/:orgId/inventory/valuation?asOf=` gives quantity, average cost and value per item at the date (a movement counts if dated on or before it and not reversed by then), and for each inventory account the stock value against the ledger balance. A difference means something other than stock movements was posted to the account (a manual journal, a bill coded straight to inventory); the page says so.

## API

| Route | Permission |
| --- | --- |
| `GET inventory/items[?archived=true]`, `GET inventory/items/:id`, `GET inventory/accounts`, `GET inventory/valuation` | journals.read |
| `POST inventory/items`, `PUT inventory/items/:id` | accounts.manage |
| `POST inventory/items/:id/movements`, `POST inventory/items/:id/reverse` | journals.post |

Audit actions: `stock_item.created`, `stock_item.updated`, `stock_movement.posted`, `stock_movement.reversed`.

## Tests

* `packages/accounting-engine/test/inventory.test.ts`: averaging, last-unit rounding, counts, stock found on an empty item, refusals, replay, valuation against the ledger.
* `apps/api/test/inventory.e2e.test.ts`: postings for every movement, date order, valuation agreeing and then differing after a journal, reversal, archiving, audit, permissions, tenant isolation.
* `apps/web/e2e/inventory-flow.test.mjs`: the menu, adding an item, receipts, an issue, a count, its reversal and the valuation.

## Not yet

Bills and invoices do not move stock yet (receipts and issues are recorded on the item). Manufacturing (INV-014/015/016) is described in docs/MANUFACTURING.md; job, service, project and contract costing (INV-017 to INV-020) in docs/JOB_COSTING.md. An issue or write-off can be charged to a job or project.

## Warehouses (INV-004)

Stock can be held in warehouses (Inventory, Warehouses: a godown, shop or depot, each with a code
and name). The item keeps one weighted average cost across the organisation; each warehouse holds
a quantity, and its stock is valued at that average. Values by warehouse add up to the item's
value exactly (the rounding difference goes to the largest holding).

- Receipts, issues, write-offs and stock counts can name a warehouse (`warehouseId` on
  `POST /inventory/items/:id/movements`). Issues and write-offs cannot take out more than that
  warehouse holds; a count is the quantity counted there, and the difference posts as before.
- Stock recorded without a warehouse (including everything recorded before warehouses were set
  up) is held "not in a warehouse" and can be moved into one.
- `POST /inventory/items/:id/transfers` moves stock between warehouses (ST-000001 series). No
  value changes, so nothing posts to the ledger. A transfer can be cancelled while the receiving
  warehouse still holds the stock.
- A warehouse can be archived only when it holds nothing; an archived warehouse takes no new stock.
- Reversing the latest movement is refused if it would leave its warehouse with less than nothing.
- `GET /inventory/warehouses` lists warehouses with items held and value; `GET
  /inventory/warehouses/:id` lists its items; the item page shows stock by warehouse and transfers.
Records: `warehouses`, `stock_transfers` (migration 20270331100000); rules:
`packages/accounting-engine/src/warehouse-stock.ts`.

## Landed costs (INV-009)

Freight, customs duty, insurance and handling paid to bring stock in are part of its cost
(Inventory, Landed costs; `POST /inventory/landed-costs`). A landed cost names what it is, the
amount, where it was paid from or is owed (a payable, accrual, bank or cash account), and the
stock receipts it relates to, spread over them by value or by quantity. The shares add up to the
amount exactly.

- Each receipt's share is a LANDED_COST movement on its item (no quantity), posting Dr inventory
  for the part still on hand and Cr the account paid from, so the item's value and average cost
  rise.
- Under weighted average cost the units of a receipt cannot be told apart, so when the item holds
  less than the receipt's quantity, the share is split by how much is still on hand; the rest is
  posted Dr cost of sales. When nothing is on hand, all of it goes to cost of sales.
- A landed cost cannot be dated before its receipts or before an item's latest movement; reversed
  receipts and other movements are refused.
- The movements of one landed cost share a batch number (LC-000001); each can be reversed like any
  latest movement. `GET /inventory/landed-costs` lists batches; `GET /inventory/landed-costs/receipts`
  lists receipts of the last 120 days with what was already added to each.
Rules: `packages/accounting-engine/src/landed-costs.ts`; migration 20270401100000 lets stock
movements be landed costs.

## Stock returns (INV-006, INV-007)

Returns are recorded on the item's page against the movement they belong to
(`POST /inventory/items/:id/returns`, `kind` CUSTOMER or VENDOR, `movementId`).

- **Customer return** (INV-007), against an issue: the goods come back at the unit cost they were
  issued at, reversing that cost of sales (Dr inventory, Cr the issue's cost of sales account).
- **Return to the vendor** (INV-006), against a receipt: the goods leave at the unit cost they came
  in at, reducing what is owed (Dr the receipt's payable, Cr inventory). When the return takes out
  the last of the stock, all its remaining value leaves with it and the difference from the
  receipt cost goes to cost of sales, so no value is left on an empty item.
- No more can be returned than the original movement less earlier returns; a vendor return cannot
  take out more than is on hand (in the warehouse it leaves from). Returns take the original
  movement's warehouse unless another is given.
- A return is a movement like any other: it posts its journal and can be reversed while it is the
  latest; a reversed return no longer counts against the original.
Purchase-order returns with vendor credits are PROC-012 (docs/PROCUREMENT.md); this records the
stock side. Rules: `packages/accounting-engine/src/stock-returns.ts`; migration 20270402100000.

## FIFO and batch costing (INV-013, INV-010)

Each item has a costing method, chosen when it is added and changeable only while nothing is on
hand (`costingMethod` on `POST /inventory/items` and `PUT /inventory/items/:id`):

- **Weighted average** (INV-012, the default): every unit on hand carries the same cost.
- **FIFO** (INV-013): stock leaves from the oldest receipt still in stock, at that receipt's cost,
  crossing into the next receipt when one runs out.
- **By batch** (INV-010, specific identification): every receipt (and every count that finds
  more) names a batch (lot) number; issues, write-offs and counts that find less name the batch they
  take from and leave at that batch's own cost.

How it works:

- Under FIFO and batch costing each movement that brings stock in opens a **cost layer**; each
  movement that takes stock out records the layers it drew on (`draws`, shown on the movement as
  "From SM-000001 (10), SM-000002 (2)"). A layer emptied gives up all its value, so no rounding is
  left behind; part of a layer leaves at the layer's unit cost.
- The open layers are rebuilt by replaying the item's live movements since the method was set, so
  reversing the latest movement simply drops it out. The item page shows the layers, the batches on
  hand and whether the layers add up to the item's quantity and value.
- **Landed costs** (INV-009) add to the receipt's own layer; the part of the receipt already gone
  goes to cost of sales (by what is left of that layer rather than of the whole item).
- **Returns** (INV-006/007): a return to the vendor leaves from the receipt's own layer at that
  layer's cost (the difference from the received cost goes to cost of sales); a customer return
  comes back as a new layer at the issued cost, in the batch it was issued from.
- Layers are kept per item, not per warehouse: a FIFO issue in one warehouse takes the oldest
  receipt of the item wherever it is held.

Not built: LIFO (not allowed under Ind AS 2 or IFRS), expiry dates on batches, and batch tracking
on items costed at weighted average. Rules: `packages/accounting-engine/src/cost-layers.ts`;
migration 20270403100000 adds the costing method to stock items.

## Standard costing (INV-011)

An item can be costed at **standard** (`costingMethod: "STANDARD"` with `standardCost` and a
`varianceAccountId`, an expense account such as "Purchase Price Variance"). Its stock is always
carried at standard cost × quantity:

- **Receipts** go into stock at standard; the source is credited with what was paid; the
  difference is a purchase price variance (Dr the variance account when paid above standard, Cr when
  below). The movement keeps the unit cost paid (`paidUnitCost`) and the variance.
- **Issues, write-offs and counts** move stock at standard; a count that finds more needs no unit
  cost. When the last stock leaves, all its value leaves with it.
- **Revising the standard** (`POST /inventory/items/:id/standard-cost` with the new cost, date and
  reason) revalues the stock on hand: a REVALUATION movement (no quantity) posts Dr inventory, Cr
  variance when the standard rises and the reverse when it falls. It can be reversed while it is the
  latest movement, which puts the old standard back. With nothing on hand the standard simply
  changes; with stock on hand it cannot be changed through the item settings.
- **Landed costs** on a standard item go wholly to the variance account (the stock stays at
  standard). A **return to the vendor** credits the payable at the price paid and takes stock out at
  standard; a **customer return** comes back at standard, and any difference from the cost it was
  issued at goes to the variance account.
- The item page shows the standard, adverse, favourable and net variances posted.

Production orders (docs/MANUFACTURING.md) report material usage against the bill; a standard-costed finished item comes in at standard with the difference from the cost built up posted to its variance account.
Rules: `packages/accounting-engine/src/standard-costing.ts`; migration 20270404100000 lets items be
standard-costed and movements be revaluations.
