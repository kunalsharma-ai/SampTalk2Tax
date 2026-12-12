# Job, service, project and contract costing (INV-017 to INV-020)

A **cost sheet** belongs to a project (a PROJECT value under Accounting > Departments and
projects) and says how its costs are judged. Actual costs and revenue are never typed in: they are
the posted journal lines tagged with the project, whatever posted them (bills, expense claims,
payroll, manual journals, stock issued to the job, contract revenue recognition). MongoDB only.

## Cost categories

Each expense account posted to the project counts in one category: **materials** (cost of sales
accounts), **labour** (payroll expense accounts) or **overhead** (any other expense), unless the
sheet puts the account in another category (for example professional fees as **subcontractors**).
A fifth category, **other**, is for anything you put there yourself.

## The four kinds of costing

| Kind | What it adds |
| --- | --- |
| Job (INV-017) | Budget against actual by category, what is left, overruns, revenue and margin |
| Service (INV-018) | Units delivered (hours, visits, interviews) and the cost per unit, against the budgeted cost per planned unit |
| Project (INV-019) | As a job, for longer pieces of work |
| Contract (INV-020) | Revenue earned by stage of completion, posted against billing |

## Stock issued to a job

On a stock item, an **issue** or **write-off** can be charged to a job or project. Its cost line
(Dr cost of sales or the chosen expense) carries the project, so it appears on the sheet under the
account's category, and the sheet lists every movement issued to it.

## Contract costing

- **Stage of completion** = cost incurred to date ÷ estimated total cost (the budget, unless a
  revised estimate is entered), capped at 100%.
- **Revenue earned** = contract value × stage of completion.
- **Recognise revenue** posts the difference between revenue earned and the revenue already posted
  to the project (bills to the customer and earlier recognitions):
  - revenue earned but not yet billed is a **contract asset** (Dr contract asset, Cr revenue);
  - amounts billed before they are earned are a **contract liability** (Dr revenue, Cr contract
    liability).
  Each recognition moves the net position between the two accounts, so only one of them carries a
  balance; every line is tagged with the project.
- If the estimated total cost is more than the contract value, the sheet shows the **expected
  loss**, which should be provided for at once. It is not posted automatically.

## Where it lives

- Rules: `packages/accounting-engine/src/job-costing.ts` (jobCostSheet, jobSheetIssues,
  contractRecognition, defaultCostCategory).
- API: `apps/api/src/job-costing` at `/v1/orgs/:orgId/job-costing` (sheets, units, recognise).
  Stock issues take `projectId` on `POST /inventory/items/:id/movements`.
- Collection `job_cost_sheets` (migration 20270407100000), one per project.
- Screens: Accounting > Job and project costing; the Job or project field on a stock issue.

The contract treatment follows the input (cost-to-cost) method of Ind AS 115 / IFRS 15 and the
onerous-contract rule of Ind AS 37, written from general knowledge. An accountant should confirm it
fits each contract (for example whether uninstalled materials should be left out of cost to date)
before it is relied on for statutory accounts.

## Time and billing (project finance)

Each cost sheet has a **Time and billing** page (`/job-costing/:id/finance`):

- **Time recorded** (PROJ-009, PROJ-010): hours per person and date with a cost rate and, when billable, a bill rate (`time_entries`). *Post labour cost* posts Dr the labour account tagged with the project, Cr the account the cost moves from (labour recharged or accrued wages), so recorded time reaches the cost sheet as labour.
- **Project invoicing** (PROJ-007): billable time not yet invoiced becomes a draft sales invoice to the project's customer, lines tagged with the project. Voiding or deleting the draft frees the time to bill again.
- **Milestone billing** (PROJ-008): milestones (name, amount, due date) move Planned, Reached, Invoiced; a reached milestone is invoiced as a draft sales invoice.
- **Forecast at completion** (PROJ-013, PROJ-018): expected revenue (the agreed fee, or the milestones in total) against cost to date plus budget still to spend; with project dates, cost at the pace so far too.
- **Revenue slipping through** (PROJ-016): billable time not invoiced, milestones reached but not billed, milestones past due.
- **Budget alerts** (PROJ-017): alert rule `PROJECT_BUDGET` warns when a cost category reaches a share of its budget (default 90%), critical once over.

Engine: `packages/accounting-engine/src/project-finance.ts`. API: `apps/api/src/job-costing/project-finance.*`.

## Purchasing, cash and closure

Each cost sheet also has a **Purchasing and cash** page (`/job-costing/:id/purchasing`):

- **Project purchase orders** (PROJ-005): link the purchase orders placed for the project. What they still have to bill is the project's commitment. A bill raised from a linked order without the project on any line is flagged. An order can be on one project only.
- **Vendor bills and payments** (PROJ-006): bills with lines tagged with the project count for those lines and their tax; payments against a bill are split by the same share.
- **Contractor costs** (PROJ-011): the project's bill lines on accounts the cost sheet puts in the subcontractors category, by vendor, billed, paid and outstanding.
- **Project cash flow** (PROJ-012): cash received and paid by month, then expected cash from unpaid invoices and bills (by due date), milestones and billable time not invoiced, and orders still to bill. Late amounts fall in the current month. The lowest running position is the funding the project needs.
- **Project closure** (PROJ-019): checks before closing. Unbilled time, unposted labour, milestones not invoiced, draft invoices, orders still to bill and contract revenue not recognised must be settled, or the close needs a note saying why. Unpaid invoices and bills are shown for information. The close keeps the budget, cost, revenue, margin and cash position at closing; the project can be reopened. The cost sheet no longer closes on its own.

Engine: `packages/accounting-engine/src/project-cash.ts`. API: `apps/api/src/job-costing/project-cash.*`.
