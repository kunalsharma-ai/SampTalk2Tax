# Industry configuration (INV-021)

Talk2Tax does not force every company into the same workflow. Each industry in the business
profile (organisation setup) has a starting configuration, shown under Governance → Industry
configuration (`/settings/industry`):

| Industry | New stock costed | Accounts added | Modules |
|---|---|---|---|
| Retail | Weighted average | 5050 Stock Shrinkage | Inventory, Purchases on |
| Wholesale and distribution | FIFO | 5050 Stock Shrinkage, 5070 Freight Inwards | Inventory, Purchases on |
| Manufacturing | Standard | 1310 Raw Materials, 1320 Work in Progress, 1330 Finished Goods, 5100 Purchase Price Variance | Inventory, Purchases, Planning on |
| Professional services | Weighted average | 1210 Unbilled Revenue | Expenses on; Inventory off |
| Software and IT services | Weighted average | 1210 Unbilled Revenue, 6450 Hosting and Cloud | Inventory off |
| Transport and logistics | FIFO | 6710 Fuel, 6720 Vehicle Maintenance | Expenses on |
| Construction and real estate | Weighted average | 1340 Contract Work in Progress, 2360 Retention Money Payable | Inventory, Purchases on |
| Hospitality and food | FIFO | 5060 Food Spoilage, 5050 Stock Shrinkage | Inventory, Purchases on |
| Healthcare | Batch (lot) | 5080 Expired Stock Written Off | Inventory, Purchases on |
| Education | Weighted average | 2370 Fees Received in Advance | Inventory off |
| Other | Weighted average | none | as the size suggests |

Modules suggested off by size (NAV-048: payroll and expense claims for 1 to 10 people, planning
for small service firms) are added unless the industry needs the module on. Each industry also
lists notes on the workflows that suit it.

How it works:

- `GET /v1/orgs/:orgId/industry-configuration[?industry=]` returns the configuration for the
  profile's industry (or the one given, to compare) and where the organisation stands: whether the
  default costing matches, each account as in the chart / not added / code in use by another
  account, and each module as applied or not.
- `POST /v1/orgs/:orgId/industry-configuration/apply` with `industry` and `parts` (any of
  `costing`, `accounts`, `modules`; needs `org.manage`) applies them. Accounts go through the
  chart service and are audited; an account whose code is used by a different account is skipped
  and reported. Costing sets the organisation's default for new stock items (collection
  `inventory_settings`, migration 20270405100000), with the variance account for standard costing.
  Modules are saved through the modules service. The whole apply is in the audit trail as
  `org.industry_configuration_applied`.
- New stock items without a costing method take the default; items already added keep theirs.
  The inventory screens preselect the default.

The account choices and costing suggestions are general accounting practice, not advice for a
particular business; Ind AS 2 and IFRS allow FIFO, weighted average and specific identification
(LIFO is not allowed), and standard cost where results approximate cost. Have them reviewed by your
accountant. Rules: `packages/accounting-engine/src/industry-configuration.ts`.
