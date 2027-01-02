# Scenario war room

The war room is where a team works on a digital-twin scenario together and takes it to a decision. It builds on the [digital twin](DIGITAL_TWIN.md). Every figure is hypothetical, and nothing is posted to the ledger.

Open **Planning → Digital twin** and pick a scenario. The page has three parts:

* **Left:** the scenario settings and its changes. Each change can be assigned to a department.
* **Centre:** the projection, recalculated as you type. It has the cash chart, key risks, inputs to confirm, what each change does, suggested next moves and the month-by-month table.
* **Below:** the approval bar (at the top), the team's notes and the version history.

## What each change does

Each change is measured by running the scenario once without it. For example, "Hiring: net profit −1,100,000" means the scenario's 12-month net profit is that much lower with the hiring than without it.

Changes can strengthen or offset each other. For example, a price rise on top of growth earns more than either one alone. That difference is shown on its own row, **Acting together**, so the rows always add up to **All changes**.

Totals are rounded separately, so an impact can be a paisa away from the exact cost.

When changes are assigned to departments ([Departments and projects](FINANCIAL_DIMENSIONS.md)), the page also shows the total effect for each department. A department from another organisation is refused.

## Suggested next moves

Each suggestion is tested by running the scenario again with the suggestion applied. Its effect on net profit, cash at the end, and whether cash still runs out is shown beside it.

**Try this** adds the suggestion to the changes, or for the three-months-later suggestion replaces the change. Nothing is saved until you save.

| Suggestion | When it appears | What it tries |
|---|---|---|
| Arrange funding before cash runs out | Cash runs out | A 3-year loan at 11%, received the month before cash runs out. It is sized at 1.1 times the shortfall, then raised (up to twenty times) while the repayments open a new gap. The text says plainly if cash still runs out. |
| Collect from customers sooner | Customers take 20 days or more to pay, and it would release cash | Collecting 10 days sooner from month 1 |
| Test a price rise | The scenario makes less profit than no change, or a loss, and the rise would add profit | Prices +5% from month 2, with 2% less volume |
| Start the costliest change three months later | Cash runs out or there is a loss, and the costliest hiring, expense, expansion, investment or supplier change can start three months later and that helps | The same change three months later, replacing it |
| Include income tax | No tax rate is known, the scenario is profitable and the organisation reports in INR | 25.17%, the rate for companies under section 115BAA. Use your own rate if it is different. |

The suggestions are rules, not advice written by AI, and they are hypothetical like the rest of the scenario.

## Against the budget

Budget simulations (WAR-007, `packages/accounting-engine/src/budget-simulation.ts`). The card **Against the budget** sets the saved scenario's projected months against a budget, month by month:

* **Revenue** is the scenario's revenue plus other income. **Expenses** are everything between that and net profit: cost of sales, payroll, running costs, depreciation, interest and tax. This lines up with a budget's revenue and expense accounts.
* For each month the budget covers, it shows the scenario's revenue, expenses and net income against the budget, with the variance and its share. Revenue above the budget, spending below it and higher net income are favourable. It also shows the no-change net income for the same month.
* The totals cover the months compared, with the **shortfall**: the net income the scenario gives up against the budget. The month with the largest shortfall is named.
* Projected months outside the budget's year are listed, not compared.
* The budget used is, for the first fiscal year the scenario reaches, its approved version, else its newest. Any budget for the years the scenario covers can be chosen instead.

It reads the saved scenario, re-run against the latest actuals, and the budget as saved. Nothing is written.

## Working together, live

Live collaboration (WAR-001, `packages/accounting-engine/src/war-room-live.ts`). An open scenario page says "I am here" every 5 seconds, and says whether it holds unsaved changes.

* **Here now** lists everyone with the scenario open. People with unsaved changes come first, marked **editing**. Someone drops off the list 40 seconds after their last word, or at once when they leave the page.
* When someone else is editing, the page says so. If you both save, the second save is still refused and told to reload, as before.
* Each page compares the scenario's version, status and notes with what it loaded, and says in words what others changed, for example "Asha saved version 4", "Chen added 2 notes" or "The scenario is now waiting for approval". Your own saves and notes are not announced to you.
  * Notes and status changes load at once, and so does a new version when the page has no unsaved changes. The page shows **Updated:** with what changed.
  * A new version or status change while you have unsaved changes is not loaded over them. The page explains what changed and offers **Load their changes**, which replaces your unsaved edits.
  * A note added by someone else loads without touching the changes you are making.
* Presence rows live in `twin_presence`, one per person and scenario. The database removes a row an hour after it was last refreshed.

## Written briefs

Written briefs (WAR-016). The card **Written brief** holds a summary, recommendations and risks that the AI writes from the saved scenario:

* The AI is given only the scenario's figures: totals with and without the changes, what each change does, risks, inputs to confirm, the suggested next moves with their tested effect, and the assumptions. It is told to quote figures exactly and never calculate new ones.
* Every part is checked. A summary, recommendation or risk that quotes a number not in those facts is left out, and the card lists what was left out and why. If nothing can be used, no brief is saved and the person is asked to try again.
* A recommendation that is one of the suggested next moves shows **Tested:** with the suggestion's name. Any other recommendation says it was not tested on the model.
* A brief is kept for the version it was written on, and the card says when the scenario has changed since. Briefs are kept as written (`twin_ai_briefs`); asking again adds a new one.
* People who manage or approve scenarios can ask for a brief, and anyone who can read reports can read it. It needs AI to be set up and turned on for the organisation, and it counts against AI use like any other AI call. Each brief, and each failed attempt, is in the audit trail as `twin_scenario.brief_written` or `.brief_failed`.
* The brief is hypothetical like the scenario, and is not tax, legal or investment advice. The rule-based suggestions above stay as they are.

## Versions

Every save that changes the inputs creates a new version (1, 2, 3…). A version records the name, description, baseline, horizon and changes, who saved it, when, and why: created, edited, or restored from version n. Versions can never be changed or deleted; the database refuses it.

**Restore** makes an earlier version the newest one. Nothing is lost.

Saving the same inputs again does not create a version. Two people saving at the same time cannot overwrite each other: the second is told to reload.

## Notes

Anyone who can read reports can add a note. A note can be pinned to a projected month, to one of the changes, or both. It records the version it was written on.

The author, or anyone who manages scenarios, can resolve a note or open it again. Only the author can delete it. The board shows how many notes are open on each scenario.

## Approval

| Status | Meaning | Who can move it |
|---|---|---|
| Draft | Being worked on | People who manage scenarios submit it |
| Waiting for approval | Frozen: it cannot be edited, restored or deleted | The submitter's team can withdraw it. Someone with `scenarios.approve` (owners, admins, approvers) approves or rejects it. |
| Approved | Frozen | People who manage scenarios can reopen it as a draft |
| Rejected | Has a reason from the approver. Editing it returns it to draft. | Submit again |

* The person who submitted a scenario cannot approve or reject it, even as owner.
* A rejection needs a reason.
* Every step is audited as `twin_scenario.submitted`, `.withdrawn`, `.approved`, `.rejected` and `.reopened`.
* Approving a scenario records a decision only. It does not post anything or change any budget.

## Planning board and risk map

The **Planning board** on the Digital twin page groups scenarios by status. Each card shows its changes, version, open notes, and who submitted or decided it. Pick up to five scenarios to compare.

The comparison shows each scenario's approval status and a **Risk map**. Each row is one kind of risk the twin finds, for example cash running out, a loss, a thin margin, growing receivables or loan payments barely covered. Each column is one scenario, with the level of that risk. Hover a level for the details.

## API

All routes are under `v1/orgs/:orgId/twin/scenarios/:id`:

| Method and path | Permission | Purpose |
|---|---|---|
| `GET` | reports.read | The scenario, with its run (including `insights`), versions, notes and the names of the people involved |
| `POST versions/:version/restore` | scenarios.manage | Restore a version as the newest |
| `POST submit`, `POST withdraw`, `POST reopen` | scenarios.manage | Approval steps |
| `POST approve`, `POST reject` `{ note }` | scenarios.approve | Decide (not on your own submission; a rejection needs a note) |
| `POST notes` `{ body, month?, changeNumber? }` | reports.read | Add a note |
| `PUT notes/:noteId` `{ resolved }` | reports.read (author) or scenarios.manage | Resolve or reopen |
| `DELETE notes/:noteId` | reports.read (author only) | Delete |
| `POST presence` `{ editing }` | reports.read | Say "I am here". Returns `people` (who is here, editing first, `self` marking you), `state` (version, status, notes and a `fingerprint`), `names` and `pollSeconds` |
| `GET presence`, `DELETE presence` | reports.read | Who is here, without saying so; leave |
| `GET ai-brief` | reports.read | The latest brief (`current` says whether it is for the current version) and whether AI is available |
| `POST ai-brief` | reports.read, plus scenarios.manage or scenarios.approve | Ask the AI for a brief. 422 `BRIEF_UNUSABLE` when no part could be used |
| `GET budget-simulation?budgetId=` | reports.read | The scenario against a budget (WAR-007): `budgets` (those covering the projected years), `budget` (the one used), and `simulation` with `months`, `totals`, `outsideBudget`, `notProjected`, `shortfalls` and `netShortfall`. It is `null` when no budget covers the months. |

`POST …/twin/simulate` also returns `insights`: `impacts`, `interaction`, `departments`, `suggestions` and `total`.

## Tests

* `packages/accounting-engine/test/twin-insights.test.ts` covers impacts and interaction, departments, funding that keeps cash positive, and when each suggestion appears.
* `apps/api/test/war-room.e2e.test.ts` covers:
  * impacts by department and the suggested loan clearing the gap;
  * a department from another organisation;
  * versions with restore;
  * notes with pins and who may resolve or delete;
  * the full approval flow with self-approval, frozen states and rejection reasons;
  * the audit trail;
  * tenant isolation.
* `apps/web/e2e/war-room-flow.test.mjs` runs the whole flow in two browsers: an owner and an approver.
* `packages/accounting-engine/test/budget-simulation.test.ts` covers budget simulations: months compared and left out, revenue including other income, variances and which way is favourable, no-change figures, shortfalls by size, no overlap, and a budget that does not line up.
* `apps/api/test/budget-simulation.e2e.test.ts` covers no budget, the default budget, choosing another version, an unknown budget, tenant isolation and nothing posted.
* `packages/accounting-engine/test/war-room-live.test.ts` covers presence, fingerprints, changes in words (not your own), when to refresh and when to ask, and the checks on a brief.
* `apps/api/test/war-room-live.e2e.test.ts` covers presence with editors first, the state changing as others save and add notes, leaving and going quiet, tenant isolation, and briefs: AI turned off, who can ask, parts left out, out of date after a change, an unusable brief refused, and the audit trail.
* `apps/web/e2e/war-room-live-flow.test.mjs` runs two people on one scenario: each sees the other, a note reaches the other page, a saved version loads by itself or is announced with a choice, then a brief is written and goes out of date.
* `apps/web/e2e/budget-simulation-flow.test.mjs` shows the card with no budget, then against a budget with the hire's shortfall, then with another version chosen.

## Not built yet

* Live cursors and editing the same change together. Pages check every 5 seconds rather than streaming, and there are no notifications for notes outside the page.
* Briefs are written on request, not after every save.
* Budget simulations compare whole-organisation totals, not account by account or by department, and cannot yet turn a scenario into a budget.
* Approval of a scenario does not feed into budgets or the cash-flow forecast.
