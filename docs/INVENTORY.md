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

Bills and invoices do not move stock yet (receipts and issues are recorded on the item); purchase and sales returns (INV-006/007), warehouses (INV-004), landed costs (INV-009), batch, standard and FIFO costing (INV-010/011/013) and manufacturing (INV-014 onward) are not built.
