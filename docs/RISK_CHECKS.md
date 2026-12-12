# Risk checks (RISK-006, RISK-009, RISK-010, RISK-011)

**Governance → Risk checks** (`/orgs/:orgId/risk-checks`, API `GET /v1/orgs/:orgId/risk-checks`, needs `audit.read`)
looks over the last 12 months for patterns worth a second look. It is read-only, and every
finding is worded as something to check, not a finding of wrongdoing.

| Check | What it looks at | Thresholds |
| --- | --- | --- |
| First-digit test (RISK-009) | Leading digits of posted bill totals and vendor payments against Benford's law | Mean absolute deviation, Nigrini bands: close ≤ 0.006, acceptable ≤ 0.012, marginal ≤ 0.015, else nonconformity. Under 100 amounts: "too few". Digits more than 2 points above expectation are marked. |
| Round amounts (RISK-009) | Share of amounts of 10,000 or more that are whole thousands | Shown as a share; no level |
| Approval patterns (RISK-010) | Document approval requests, payment batches, and posted bills that needed no approval | Self-approved (critical); decided within 60 seconds; decided outside 07:00–21:00 or at a weekend, India time; one approver deciding ≥ 80% of one requester's ≥ 5 requests; total within 5% under an approval level |
| Supplier concentration (RISK-011) | Posted bills by vendor (the vendor spend report) | High: one supplier ≥ 40% or HHI ≥ 2,500. Medium: ≥ 25% or HHI ≥ 1,500 |
| Payroll anomalies (RISK-006) | Posted payslips | Paid after the month of leaving (critical) or before the month of joining; gross more than 25% above the average of the previous three paid months (needs two); two employee records with the same name paid in the same month. Only for roles with `payroll.read`. |

The engine functions are in `packages/accounting-engine/src/risk-centre.ts`
(`benfordTest`, `roundAmountShare`, `approvalAnomalies`, `payrollAnomalies`,
`supplierConcentration`); the service is `apps/api/src/risk-checks`.

People are named on screen, never shown by id; someone no longer a member shows as "A former member".
No amounts appear in the reasons.

Related checks with their own pages: payment fraud checks (RISK-002/003), expense risk (RISK-005),
the security monitor and access rules (RISK-007), segregation of duties and internal controls
(RISK-008), customer credit risk (RISK-015) and the risk monitor (RISK-016/017).

**Professional review needed:** the thresholds are reasonable starting points from audit and
fraud-examination practice, not standards. An auditor or fraud examiner should review them before
they are relied on.
