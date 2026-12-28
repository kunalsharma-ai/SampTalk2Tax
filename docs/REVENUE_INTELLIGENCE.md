# Revenue intelligence (LEAK-001..015)

Sales → **Revenue leakage** (`/sales/revenue-leakage`) shows money the business earned but did not bill, billed too low, gave away twice or did not collect. One engine (`packages/accounting-engine/src/revenue-intelligence.ts`) turns records into findings; the API (`apps/api/src/revenue-intelligence`, `GET /v1/orgs/:orgId/revenue-intelligence`) reads the records and the existing checks.

## Checks

| Feature | Category | What is counted | Recoverable |
| --- | --- | --- | --- |
| LEAK-002 | Unbilled work | Unbilled revenue findings (orders, contract periods, drafts, pro formas, regular customers) and project time older than the grace days on no invoice | The amount; nothing for a pattern-only (possible) finding |
| LEAK-003 | Missed billing milestones | Milestones reached and not invoiced (orders and projects), overdue project milestones, project drafts not posted | The amount; nothing for an overdue milestone not yet confirmed |
| LEAK-004 | Underpriced contracts | A contract line priced more than 10% below the median price charged to other customers (at least 3 invoices) | The gap over a year of billing at the contract quantity |
| LEAK-005 | Duplicate discounts | Two discount lines with the same name or amount on one invoice; a discount credit note applied to an invoice that already carried a discount | The repeated discount; the smaller of the two for a credit |
| LEAK-006 | Uncollected charges | A part-paid invoice with the rest open 60 days after the last payment (tax withheld at source is not counted) | The open balance |
| LEAK-007 | Expired pricing agreements | A contract that ended or is past its end date, still billed at its old prices that are more than 10% below market | The gap on invoices since it ended |
| LEAK-008 | Incorrect invoice rates | An item billed more than 5% below the same customer's last price | The difference times the quantity |
| LEAK-009 | Unrecovered project expenses | Bills tagged to a time-and-materials or cost-plus project not followed by an invoice to that project within 30 days | The cost |
| LEAK-010 | Supplier cost overruns | Vendor contract compliance: billed above the contract price or over its cap | The excess |
| LEAK-011 | Low-margin customers | Customers below the target margin (20% unless changed on the page) | The margin short of target on trailing revenue |
| LEAK-012 | Unprofitable projects | Open projects whose costs exceed revenue | The loss, except fixed-price contracts (nothing) |
| LEAK-013 | Revenue recognition inconsistencies | A voided invoice whose schedule is still open; deferred revenue balance differing from open schedules; period-sounding lines (annual, subscription, retainer) taken to revenue at once | The difference where it can be measured |

LEAK-014: every finding carries `affected` and an estimated `recoverable`, never more than affected; totals are per currency and by category.

LEAK-015: every finding names the records it rests on (`sources`, each linked in the app) and the `assumptions` behind it. A finding without either is a bug: the report fails rather than show it (`leakFindingIssues`).

## Reviews

`POST /revenue-intelligence/reviews {key, action: DISMISS|RECOVERED|REOPEN, reason}` (needs `sales.manage`). Reviews go to `revenue_leak_reviews` and are kept as recorded (no update or delete). A dismissed or recovered finding comes back by itself when its amount grows. Each review is audited as `revenue_leak.<action>`.

## Permissions

The report needs `reports.read`. Each part also needs the permission of the page that shows the same figures (unbilled revenue `sales.read`, projects `journals.read`, vendor contracts and project costs `purchases.read`, revenue recognition `sales.read`). A part the reader may not see is listed as **not checked** with the reason, never silently left out.

## Limits

Thresholds (5% rate tolerance, 10% price gap, 3 market invoices, 60 quiet days, 30 grace days, 20% margin) are starting points. Prices are compared by HSN/SAC code, or by description where there is none. Amounts are before tax and in the record's currency; project and recognition figures are in the functional currency. Nothing here posts or changes the books.
