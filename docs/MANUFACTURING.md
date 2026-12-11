# Manufacturing cost accounting (INV-014, INV-015, INV-016)

Talk2Tax keeps the cost of what a business makes: bills of materials say what an item takes, and
production orders build up the cost of making it in a work-in-progress account until the goods come
into stock. Everything posts to the ledger as it happens. MongoDB only.

## Bills of materials (INV-016)

A bill belongs to the finished stock item and says what **one batch** (for example 10 tables)
takes:

- **Components**: stock items and the quantity per batch, with an optional **scrap allowance** as a
  percentage (20 planks with 5% scrap means 21 are needed).
- **Labour and overhead** (conversion costs): an amount per batch and the account each is
  **absorbed from**, an expense account such as wages or factory overhead, or a payable.

The page rolls the cost up from each component's current unit cost (its standard cost for
standard-costed items, otherwise value on hand ÷ quantity on hand) for any quantity. A component
with nothing on hand and no standard has no cost yet, and the roll-up says it is incomplete.

Saving a bill for an item that already has one adds a **new version**; the earlier one is marked
replaced. Orders keep the version they were started from. A bill is single-level: a sub-assembly
is made by its own production order and then used as a component.

## Production orders (INV-014, INV-015)

An order makes a planned quantity of the item from its current bill. It names a
**work-in-progress account** (an inventory asset account of its own, such as 1320 Work in
Progress, never the finished item's own account) and a **production variance** expense account.

| Step | Posting |
| --- | --- |
| Issue materials (everything still needed, or extra of one component) | Dr work in progress, Cr the component's inventory, at the component's own cost (average, FIFO layers, batch or standard) |
| Apply labour and overhead for a number of units | Dr work in progress, Cr each account the cost is absorbed from |
| Finish goods | Dr the finished item's inventory, Cr work in progress |
| Close the order | What is left in work in progress: Dr production variance, Cr work in progress (or the reverse) |

**Finished goods carry the actual cost built up.** A partial completion takes the work-in-progress
balance in proportion to the units still planned (4 of 10 takes 40%); ticking **Last goods** takes
everything left and completes the order. A standard-costed finished item comes into stock at its
standard, and the difference from the cost built up goes to the item's variance account.

Once goods are finished, each component shows how much more or less was used than the bill allows
for the units made, and its value at today's cost (a **usage variance**, for information; the
actual cost is already in the finished goods).

An order with nothing recorded can be cancelled. A stock movement made by an order cannot be
reversed from the item page; correct it on the order (issue more, or close the order).

## Work in progress in the valuation

The stock valuation counts each order's work in progress in its account, so the work-in-progress
account agrees with the ledger like any other inventory account.

## Where it lives

- Rules: `packages/accounting-engine/src/manufacturing.ts` (bomIssues, componentRequirement,
  bomRollup, wipPosition, completionValue, usageVariances, completionIssues).
- API: `apps/api/src/manufacturing` at `/v1/orgs/:orgId/manufacturing` (boms, orders and their
  issue, conversion, finish, close, cancel steps). Stock moves through `InventoryService.moveInTx`
  in the same transaction as the order.
- Collections `bills_of_materials` and `production_orders` (migration 20270406100000).
- Screens: Inventory > Bills of materials, Production orders.

Not yet built: multi-level bill explosion, routings and work centres, by-products, and returning
unused material from an order to stock.

The accounting treatment follows general cost accounting practice (Ind AS 2 / AS 2 cost of
conversion) written from general knowledge; it should be reviewed by an accountant before relying
on it for statutory accounts, in particular how normal and abnormal scrap and unabsorbed overhead
are treated.
