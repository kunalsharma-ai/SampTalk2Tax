# Feature status

_Generated. Source of truth: `features/status.json` (status + evidence) merged into `features/registry.json`._

A feature counts as **Implemented** only when its business logic, persistence, API **and UI** work. Backend-complete features without UI are reported as **Implementing** with evidence, never as Implemented.

## Summary

| Status | Count |
|---|---|
| Not started | 32 |
| Designed | 0 |
| Implementing | 22 |
| Implemented | 24 |
| Tested | 1222 |
| Integration pending | 43 |
| External approval required | 0 |
| Blocked | 0 |
| Production ready | 0 |
| **Total** | **1343** |

## By module

| Module | Milestone | Entries | Not started | In progress or later |
|---|---|---|---|---|
| Competitive benchmarking | M0 | 49 | 0 | 49 |
| General ledger and accounting engine | M1 | 44 | 0 | 44 |
| Accounts receivable | M2 | 43 | 0 | 43 |
| Accounts payable | M2 | 36 | 0 | 36 |
| Banking and reconciliation | M2 | 24 | 0 | 24 |
| Global taxation engine | M3 | 54 | 0 | 54 |
| Payroll and workforce finance | M3 | 34 | 0 | 34 |
| Procurement and spend management | M2 | 30 | 0 | 30 |
| Expense management | M2 | 27 | 0 | 27 |
| Treasury management | M6 | 28 | 0 | 28 |
| Financial planning and analysis | M4 | 35 | 0 | 35 |
| Financial digital twin | M7 | 28 | 0 | 28 |
| AI Virtual CFO | M7 | 35 | 0 | 35 |
| Multi-agent AI finance workforce | M5 | 60 | 0 | 60 |
| Autonomous financial workflows | M5 | 22 | 2 | 20 |
| Enterprise financial management | M6 | 29 | 14 | 15 |
| Inventory, manufacturing and service finance | M6 | 21 | 0 | 21 |
| Project financial management | M6 | 33 | 0 | 33 |
| CRM and finance integration | M6 | 13 | 0 | 13 |
| Financial fraud and risk intelligence | M4 | 19 | 0 | 19 |
| Continuous audit and governance | M6 | 30 | 0 | 30 |
| Document intelligence | M2 | 27 | 0 | 27 |
| Advanced financial reporting | M6 | 41 | 0 | 41 |
| Dashboard design | M1 | 68 | 0 | 68 |
| Executive financial command center | M4 | 38 | 0 | 38 |
| AI financial war room | M7 | 17 | 0 | 17 |
| Revenue leakage and profit optimization | M4 | 15 | 0 | 15 |
| Financial recovery planner | M7 | 11 | 0 | 11 |
| Privacy-preserving financial benchmarking | M7 | 21 | 0 | 21 |
| Internationalization | M8 | 16 | 0 | 16 |
| Integration marketplace | M6 | 50 | 1 | 49 |
| Security and enterprise governance | M1 | 38 | 0 | 38 |
| User experience and onboarding | M1 | 22 | 0 | 22 |
| Accounting data migration | M6 | 20 | 0 | 20 |
| Subscription and monetization engine | M9 | 32 | 1 | 31 |
| Platform super admin | M9 | 22 | 0 | 22 |
| Mobile experience | M8 | 16 | 14 | 2 |
| Performance and scalability | M9 | 21 | 0 | 21 |
| Testing and quality assurance | M1 | 31 | 0 | 31 |
| Demonstration data | M1 | 21 | 0 | 21 |
| Additional differentiating innovations | M7 | 18 | 0 | 18 |
| Navigation structure | M1 | 48 | 0 | 48 |
| Design system | M1 | 36 | 0 | 36 |
| Absolute quality rules | All | 20 | 0 | 20 |

## Features with progress and evidence

### COMP-001 — QuickBooks Online

- Module: Competitive benchmarking
- Status: **Tested**
- Notes: Researched from the vendor's own pages, verified 2026-11-21; each cell names its source.
- Evidence:
  - docs/COMPETITIVE_FEATURE_MATRIX.md
  - scripts/check-competitive-matrix.mjs
  - scripts/check-competitive-matrix.test.mjs

### COMP-002 — Xero

- Module: Competitive benchmarking
- Status: **Tested**
- Notes: Researched from the vendor's own pages, verified 2026-11-21; each cell names its source.
- Evidence:
  - docs/COMPETITIVE_FEATURE_MATRIX.md
  - scripts/check-competitive-matrix.mjs
  - scripts/check-competitive-matrix.test.mjs

### COMP-003 — Zoho Books

- Module: Competitive benchmarking
- Status: **Tested**
- Notes: Researched from the vendor's own pages, verified 2026-11-21; each cell names its source.
- Evidence:
  - docs/COMPETITIVE_FEATURE_MATRIX.md
  - scripts/check-competitive-matrix.mjs
  - scripts/check-competitive-matrix.test.mjs

### COMP-004 — Oracle NetSuite

- Module: Competitive benchmarking
- Status: **Tested**
- Notes: Researched from the vendor's own pages, verified 2026-11-21; each cell names its source.
- Evidence:
  - docs/COMPETITIVE_FEATURE_MATRIX.md
  - scripts/check-competitive-matrix.mjs
  - scripts/check-competitive-matrix.test.mjs

### COMP-005 — SAP Cloud ERP

- Module: Competitive benchmarking
- Status: **Implementing**
- Notes: Only SAP AI release notes could be read on 2026-11-21 (SAP finance pages refused automated reading); most cells NC. Next pass reads SAP finance pages.
- Evidence:
  - docs/COMPETITIVE_FEATURE_MATRIX.md
  - scripts/check-competitive-matrix.mjs
  - scripts/check-competitive-matrix.test.mjs

### COMP-006 — Microsoft Dynamics 365 Business Central

- Module: Competitive benchmarking
- Status: **Tested**
- Notes: Researched from the vendor's own pages, verified 2026-11-21; each cell names its source.
- Evidence:
  - docs/COMPETITIVE_FEATURE_MATRIX.md
  - scripts/check-competitive-matrix.mjs
  - scripts/check-competitive-matrix.test.mjs

### COMP-007 — Sage Intacct

- Module: Competitive benchmarking
- Status: **Tested**
- Notes: Researched from the vendor's own pages, verified 2026-11-21; each cell names its source.
- Evidence:
  - docs/COMPETITIVE_FEATURE_MATRIX.md
  - scripts/check-competitive-matrix.mjs
  - scripts/check-competitive-matrix.test.mjs

### COMP-008 — FreshBooks

- Module: Competitive benchmarking
- Status: **Tested**
- Notes: Researched from the vendor's own pages, verified 2026-11-21; each cell names its source.
- Evidence:
  - docs/COMPETITIVE_FEATURE_MATRIX.md
  - scripts/check-competitive-matrix.mjs
  - scripts/check-competitive-matrix.test.mjs

### COMP-009 — Odoo

- Module: Competitive benchmarking
- Status: **Tested**
- Notes: Researched from the vendor's own pages, verified 2026-11-21; each cell names its source.
- Evidence:
  - docs/COMPETITIVE_FEATURE_MATRIX.md
  - scripts/check-competitive-matrix.mjs
  - scripts/check-competitive-matrix.test.mjs

### COMP-010 — Wave

- Module: Competitive benchmarking
- Status: **Tested**
- Notes: Researched from the vendor's own pages, verified 2026-11-21; each cell names its source.
- Evidence:
  - docs/COMPETITIVE_FEATURE_MATRIX.md
  - scripts/check-competitive-matrix.mjs
  - scripts/check-competitive-matrix.test.mjs

### COMP-011 — Acumatica

- Module: Competitive benchmarking
- Status: **Tested**
- Notes: Researched from the vendor's own pages, verified 2026-11-21; each cell names its source.
- Evidence:
  - docs/COMPETITIVE_FEATURE_MATRIX.md
  - scripts/check-competitive-matrix.mjs
  - scripts/check-competitive-matrix.test.mjs

### COMP-012 — Workday Financial Management

- Module: Competitive benchmarking
- Status: **Tested**
- Notes: Researched from the vendor's own pages, verified 2026-11-21; each cell names its source.
- Evidence:
  - docs/COMPETITIVE_FEATURE_MATRIX.md
  - scripts/check-competitive-matrix.mjs
  - scripts/check-competitive-matrix.test.mjs

### COMP-013 — Ramp

- Module: Competitive benchmarking
- Status: **Tested**
- Notes: Researched from the vendor's own pages, verified 2026-11-21; each cell names its source.
- Evidence:
  - docs/COMPETITIVE_FEATURE_MATRIX.md
  - scripts/check-competitive-matrix.mjs
  - scripts/check-competitive-matrix.test.mjs

### COMP-014 — BILL

- Module: Competitive benchmarking
- Status: **Tested**
- Notes: Researched from the vendor's own pages, verified 2026-11-21; each cell names its source.
- Evidence:
  - docs/COMPETITIVE_FEATURE_MATRIX.md
  - scripts/check-competitive-matrix.mjs
  - scripts/check-competitive-matrix.test.mjs

### COMP-015 — TallyPrime

- Module: Competitive benchmarking
- Status: **Tested**
- Notes: Researched from the vendor's own pages, verified 2026-11-21; each cell names its source.
- Evidence:
  - docs/COMPETITIVE_FEATURE_MATRIX.md
  - scripts/check-competitive-matrix.mjs
  - scripts/check-competitive-matrix.test.mjs

### COMP-016 — Oracle Fusion Cloud Financials

- Module: Competitive benchmarking
- Status: **Tested**
- Notes: Researched from the vendor's own pages, verified 2026-11-21; each cell names its source.
- Evidence:
  - docs/COMPETITIVE_FEATURE_MATRIX.md
  - scripts/check-competitive-matrix.mjs
  - scripts/check-competitive-matrix.test.mjs

### COMP-017 — SAP finance and treasury products

- Module: Competitive benchmarking
- Status: **Tested**
- Notes: Researched from the vendor's own pages, verified 2026-11-21; each cell names its source.
- Evidence:
  - docs/COMPETITIVE_FEATURE_MATRIX.md
  - scripts/check-competitive-matrix.mjs
  - scripts/check-competitive-matrix.test.mjs

### COMP-018 — Microsoft Dynamics 365 Finance

- Module: Competitive benchmarking
- Status: **Tested**
- Notes: Researched from the vendor's own pages, verified 2026-11-21; each cell names its source.
- Evidence:
  - docs/COMPETITIVE_FEATURE_MATRIX.md
  - scripts/check-competitive-matrix.mjs
  - scripts/check-competitive-matrix.test.mjs

### COMP-019 — Workday Adaptive Planning

- Module: Competitive benchmarking
- Status: **Tested**
- Notes: Researched from the vendor's own pages, verified 2026-11-21; each cell names its source.
- Evidence:
  - docs/COMPETITIVE_FEATURE_MATRIX.md
  - scripts/check-competitive-matrix.mjs
  - scripts/check-competitive-matrix.test.mjs

### COMP-020 — Sage AI capabilities

- Module: Competitive benchmarking
- Status: **Tested**
- Notes: Researched from the vendor's own pages, verified 2026-11-21; each cell names its source.
- Evidence:
  - docs/COMPETITIVE_FEATURE_MATRIX.md
  - scripts/check-competitive-matrix.mjs
  - scripts/check-competitive-matrix.test.mjs

### COMP-021 — Enterprise FP&A platforms

- Module: Competitive benchmarking
- Status: **Tested**
- Notes: Researched from the vendor's own pages, verified 2026-11-21; each cell names its source.
- Evidence:
  - docs/COMPETITIVE_FEATURE_MATRIX.md
  - scripts/check-competitive-matrix.mjs
  - scripts/check-competitive-matrix.test.mjs

### COMP-022 — Modern treasury management systems

- Module: Competitive benchmarking
- Status: **Tested**
- Notes: Researched from the vendor's own pages, verified 2026-11-21; each cell names its source.
- Evidence:
  - docs/COMPETITIVE_FEATURE_MATRIX.md
  - scripts/check-competitive-matrix.mjs
  - scripts/check-competitive-matrix.test.mjs

### COMP-023 — Global payroll systems

- Module: Competitive benchmarking
- Status: **Implementing**
- Notes: Covered only through the accounting vendors' own payroll; named global payroll vendors not yet researched.
- Evidence:
  - docs/COMPETITIVE_FEATURE_MATRIX.md
  - scripts/check-competitive-matrix.mjs
  - scripts/check-competitive-matrix.test.mjs

### COMP-024 — Modern procurement systems

- Module: Competitive benchmarking
- Status: **Tested**
- Notes: Researched from the vendor's own pages, verified 2026-11-21; each cell names its source.
- Evidence:
  - docs/COMPETITIVE_FEATURE_MATRIX.md
  - scripts/check-competitive-matrix.mjs
  - scripts/check-competitive-matrix.test.mjs

### COMP-025 — Core accounting features

- Module: Competitive benchmarking
- Status: **Tested**
- Notes: A row of the matrix for every competitor, each cell with code, finding and official source, verified 2026-11-21.
- Evidence:
  - docs/COMPETITIVE_FEATURE_MATRIX.md
  - scripts/check-competitive-matrix.mjs
  - scripts/check-competitive-matrix.test.mjs

### COMP-026 — Advanced finance capabilities

- Module: Competitive benchmarking
- Status: **Tested**
- Notes: A row of the matrix for every competitor, each cell with code, finding and official source, verified 2026-11-21.
- Evidence:
  - docs/COMPETITIVE_FEATURE_MATRIX.md
  - scripts/check-competitive-matrix.mjs
  - scripts/check-competitive-matrix.test.mjs

### COMP-027 — AI features

- Module: Competitive benchmarking
- Status: **Tested**
- Notes: A row of the matrix for every competitor, each cell with code, finding and official source, verified 2026-11-21.
- Evidence:
  - docs/COMPETITIVE_FEATURE_MATRIX.md
  - scripts/check-competitive-matrix.mjs
  - scripts/check-competitive-matrix.test.mjs

### COMP-028 — Automation capabilities

- Module: Competitive benchmarking
- Status: **Tested**
- Notes: A row of the matrix for every competitor, each cell with code, finding and official source, verified 2026-11-21.
- Evidence:
  - docs/COMPETITIVE_FEATURE_MATRIX.md
  - scripts/check-competitive-matrix.mjs
  - scripts/check-competitive-matrix.test.mjs

### COMP-029 — Enterprise functionality

- Module: Competitive benchmarking
- Status: **Tested**
- Notes: A row of the matrix for every competitor, each cell with code, finding and official source, verified 2026-11-21.
- Evidence:
  - docs/COMPETITIVE_FEATURE_MATRIX.md
  - scripts/check-competitive-matrix.mjs
  - scripts/check-competitive-matrix.test.mjs

### COMP-030 — Payroll

- Module: Competitive benchmarking
- Status: **Tested**
- Notes: A row of the matrix for every competitor, each cell with code, finding and official source, verified 2026-11-21.
- Evidence:
  - docs/COMPETITIVE_FEATURE_MATRIX.md
  - scripts/check-competitive-matrix.mjs
  - scripts/check-competitive-matrix.test.mjs

### COMP-031 — Tax

- Module: Competitive benchmarking
- Status: **Tested**
- Notes: A row of the matrix for every competitor, each cell with code, finding and official source, verified 2026-11-21.
- Evidence:
  - docs/COMPETITIVE_FEATURE_MATRIX.md
  - scripts/check-competitive-matrix.mjs
  - scripts/check-competitive-matrix.test.mjs

### COMP-032 — Treasury

- Module: Competitive benchmarking
- Status: **Tested**
- Notes: A row of the matrix for every competitor, each cell with code, finding and official source, verified 2026-11-21.
- Evidence:
  - docs/COMPETITIVE_FEATURE_MATRIX.md
  - scripts/check-competitive-matrix.mjs
  - scripts/check-competitive-matrix.test.mjs

### COMP-033 — Procurement

- Module: Competitive benchmarking
- Status: **Tested**
- Notes: A row of the matrix for every competitor, each cell with code, finding and official source, verified 2026-11-21.
- Evidence:
  - docs/COMPETITIVE_FEATURE_MATRIX.md
  - scripts/check-competitive-matrix.mjs
  - scripts/check-competitive-matrix.test.mjs

### COMP-034 — Reporting

- Module: Competitive benchmarking
- Status: **Tested**
- Notes: A row of the matrix for every competitor, each cell with code, finding and official source, verified 2026-11-21.
- Evidence:
  - docs/COMPETITIVE_FEATURE_MATRIX.md
  - scripts/check-competitive-matrix.mjs
  - scripts/check-competitive-matrix.test.mjs

### COMP-035 — Integrations

- Module: Competitive benchmarking
- Status: **Tested**
- Notes: A row of the matrix for every competitor, each cell with code, finding and official source, verified 2026-11-21.
- Evidence:
  - docs/COMPETITIVE_FEATURE_MATRIX.md
  - scripts/check-competitive-matrix.mjs
  - scripts/check-competitive-matrix.test.mjs

### COMP-036 — Security

- Module: Competitive benchmarking
- Status: **Tested**
- Notes: A row of the matrix for every competitor, each cell with code, finding and official source, verified 2026-11-21.
- Evidence:
  - docs/COMPETITIVE_FEATURE_MATRIX.md
  - scripts/check-competitive-matrix.mjs
  - scripts/check-competitive-matrix.test.mjs

### COMP-037 — Subscription model

- Module: Competitive benchmarking
- Status: **Tested**
- Notes: A row of the matrix for every competitor, each cell with code, finding and official source, verified 2026-11-21.
- Evidence:
  - docs/COMPETITIVE_FEATURE_MATRIX.md
  - scripts/check-competitive-matrix.mjs
  - scripts/check-competitive-matrix.test.mjs

### COMP-038 — Limitations

- Module: Competitive benchmarking
- Status: **Tested**
- Notes: A row of the matrix for every competitor, each cell with code, finding and official source, verified 2026-11-21.
- Evidence:
  - docs/COMPETITIVE_FEATURE_MATRIX.md
  - scripts/check-competitive-matrix.mjs
  - scripts/check-competitive-matrix.test.mjs

### COMP-039 — Differentiation opportunities

- Module: Competitive benchmarking
- Status: **Tested**
- Notes: A row of the matrix for every competitor, each cell with code, finding and official source, verified 2026-11-21.
- Evidence:
  - docs/COMPETITIVE_FEATURE_MATRIX.md
  - scripts/check-competitive-matrix.mjs
  - scripts/check-competitive-matrix.test.mjs

### COMP-040 — Existing and mature

- Module: Competitive benchmarking
- Status: **Tested**
- Notes: A code on the matrix scale; the check refuses any code off the scale or without a source.
- Evidence:
  - docs/COMPETITIVE_FEATURE_MATRIX.md
  - scripts/check-competitive-matrix.mjs
  - scripts/check-competitive-matrix.test.mjs

### COMP-041 — Existing but limited

- Module: Competitive benchmarking
- Status: **Tested**
- Notes: A code on the matrix scale; the check refuses any code off the scale or without a source.
- Evidence:
  - docs/COMPETITIVE_FEATURE_MATRIX.md
  - scripts/check-competitive-matrix.mjs
  - scripts/check-competitive-matrix.test.mjs

### COMP-042 — Available through add-ons

- Module: Competitive benchmarking
- Status: **Tested**
- Notes: A code on the matrix scale; the check refuses any code off the scale or without a source.
- Evidence:
  - docs/COMPETITIVE_FEATURE_MATRIX.md
  - scripts/check-competitive-matrix.mjs
  - scripts/check-competitive-matrix.test.mjs

### COMP-043 — Available through integrations

- Module: Competitive benchmarking
- Status: **Tested**
- Notes: A code on the matrix scale; the check refuses any code off the scale or without a source.
- Evidence:
  - docs/COMPETITIVE_FEATURE_MATRIX.md
  - scripts/check-competitive-matrix.mjs
  - scripts/check-competitive-matrix.test.mjs

### COMP-044 — Not confirmed

- Module: Competitive benchmarking
- Status: **Tested**
- Notes: A code on the matrix scale; the check refuses any code off the scale or without a source.
- Evidence:
  - docs/COMPETITIVE_FEATURE_MATRIX.md
  - scripts/check-competitive-matrix.mjs
  - scripts/check-competitive-matrix.test.mjs

### COMP-045 — Potentially differentiated

- Module: Competitive benchmarking
- Status: **Tested**
- Notes: A code on the matrix scale; the check refuses any code off the scale or without a source.
- Evidence:
  - docs/COMPETITIVE_FEATURE_MATRIX.md
  - scripts/check-competitive-matrix.mjs
  - scripts/check-competitive-matrix.test.mjs

### COMP-046 — Do not incorrectly claim that a competitor lacks functionality

- Module: Competitive benchmarking
- Status: **Tested**
- Notes: CI refuses customer-facing text saying a competitor lacks something, or that Talk2Tax is better than one, unless the sentence cites a verified source or says it is not confirmed.
- Evidence:
  - scripts/check-claims.mjs
  - scripts/check-claims.test.mjs

### COMP-047 — Include official sources and verification dates wherever available

- Module: Competitive benchmarking
- Status: **Tested**
- Notes: Every confirmed finding names an official https source and every vendor table its verification date; review and comparison sites are refused by the check.
- Evidence:
  - docs/COMPETITIVE_FEATURE_MATRIX.md
  - scripts/check-competitive-matrix.mjs
  - scripts/check-competitive-matrix.test.mjs

### COMP-048 — Do not copy proprietary source code, designs, branding or copyrighted materials

- Module: Competitive benchmarking
- Status: **Tested**
- Notes: Same check as RULE-017. Designs and branding are original (docs/BRANDING.md).
- Evidence:
  - scripts/check-licences.mjs
  - scripts/check-licences.test.mjs
  - docs/SECURITY.md

### COMP-049 — Build original implementations

- Module: Competitive benchmarking
- Status: **Tested**
- Notes: All features are implemented in this repository; no competitor code, and packages only under licences listed in scripts/check-licences.mjs.
- Evidence:
  - scripts/check-licences.mjs
  - scripts/check-licences.test.mjs
  - docs/SECURITY.md

### GL-001 — Create a full enterprise-grade accounting foundation

- Module: General ledger and accounting engine
- Status: **Implementing**
- Notes: Foundation in place (ledger, journals, periods, reports). Most GL capabilities below are still to do.
- Evidence:
  - apps/api/test/ledger.e2e.test.ts

### GL-002 — Double-entry bookkeeping

- Module: General ledger and accounting engine
- Status: **Tested**
- Evidence:
  - packages/accounting-engine/test/journal.test.ts
  - apps/api/test/ledger.e2e.test.ts › journal posting
  - apps/web/src/app/orgs/[orgId]/journals
  - apps/web/e2e/ledger-flow.test.mjs

### GL-003 — Configurable chart of accounts

- Module: General ledger and accounting engine
- Status: **Tested**
- Evidence:
  - apps/api/test/ledger.e2e.test.ts › chart of accounts rules
  - POST/PATCH /v1/orgs/:orgId/accounts
  - apps/web/src/app/orgs/[orgId]/accounts
  - apps/web/e2e/ledger-flow.test.mjs

### GL-004 — Hierarchical account structures

- Module: General ledger and accounting engine
- Status: **Tested**
- Evidence:
  - apps/api/test/ledger.e2e.test.ts › validates hierarchy, subtype and uniqueness
  - apps/web/src/app/orgs/[orgId]/accounts
  - apps/web/e2e/ledger-flow.test.mjs

### GL-005 — Account types and subtypes

- Module: General ledger and accounting engine
- Status: **Tested**
- Evidence:
  - apps/api/test/ledger.e2e.test.ts › validates hierarchy, subtype and uniqueness
  - apps/web/src/app/orgs/[orgId]/accounts
  - apps/web/e2e/ledger-flow.test.mjs

### GL-006 — Journal entries

- Module: General ledger and accounting engine
- Status: **Tested**
- Evidence:
  - apps/api/test/ledger.e2e.test.ts › journal posting
  - POST /v1/orgs/:orgId/journals (draft, edit, delete, post)
  - apps/web/src/app/orgs/[orgId]/journals
  - apps/web/e2e/ledger-flow.test.mjs

### GL-007 — Recurring journals

- Module: General ledger and accounting engine
- Status: **Tested**
- Notes: Template schedules monthly, quarterly, half-yearly or yearly, on the start day or the month's last day, to an end date or until ended; each run a draft or a posted Recurring journal, made once (numbered, in one transaction), by the hourly runner or Run due now; failures kept and retried; pause, resume (catch up or skip), end. Not yet: weekly or custom calendars, auto-reversing templates.
- Evidence:
  - packages/accounting-engine/src/recurring-journals.ts
  - packages/accounting-engine/test/recurring-journals.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/journal-templates/journal-templates.service.ts
  - apps/api/test/journal-templates.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/journal-templates
  - apps/web/e2e/journal-templates-flow.test.mjs
  - docs/JOURNAL_TEMPLATES.md
  - apps/api/src/journal-templates/journal-templates-runner.service.ts

### GL-008 — Adjusting journals

- Module: General ledger and accounting engine
- Status: **Tested**
- Notes: Adjusting is its own journal type, listed with ?type=ADJUSTING and included in every report; the month-end close agent proposes adjusting entries for a person to post. No separate adjusted-versus-unadjusted trial balance yet.
- Evidence:
  - apps/api/test/gl-foundation.e2e.test.ts › adjusting journals
  - apps/api/test/opening-balances.e2e.test.ts
  - apps/web/src/components/journal-form.tsx

### GL-009 — Reversing journals

- Module: General ledger and accounting engine
- Status: **Tested**
- Evidence:
  - apps/api/test/ledger.e2e.test.ts › reverses a posted entry exactly once and nets it to zero
  - packages/accounting-engine/test/journal.test.ts › builds a reversal that nets the original to zero
  - apps/web/src/app/orgs/[orgId]/journals
  - apps/web/e2e/ledger-flow.test.mjs

### GL-010 — Opening balances

- Module: General ledger and accounting engine
- Status: **Tested**
- Notes: Accounting → Opening balances: balances posted as one OPENING journal, difference to 3250 Opening Balance Equity, replacing reverses the previous journal in the same transaction. Receivables and payables are brought in as unpaid invoices and bills, not here. No spreadsheet import yet.
- Evidence:
  - packages/accounting-engine/test/opening-balances.test.ts
  - apps/api/test/opening-balances.e2e.test.ts
  - apps/web/e2e/opening-balances-flow.test.mjs

### GL-011 — Closing balances

- Module: General ledger and accounting engine
- Status: **Tested**
- Notes: Year-end close: revenue and expense accounts closed to a chosen retained earnings account by a CLOSING journal (YE-) on the year's last day, previewed line by line; closing again posts only what changed; reopening reverses the closes. Profit-and-loss reports, KPIs, budgets, dimensions, CFO, recovery and month-end checks leave CLOSING journals out; balance sheet and trial balance include them. Not yet: closing by department or project, automatic lock after closing.
- Evidence:
  - packages/accounting-engine/src/year-end.ts
  - packages/accounting-engine/test/year-end.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/year-end/year-end.service.ts
  - apps/api/test/year-end.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/year-end/page.tsx
  - apps/web/e2e/year-end-flow.test.mjs
  - docs/YEAR_END_CLOSE.md

### GL-012 — Journal templates

- Module: General ledger and accounting engine
- Status: **Tested**
- Notes: Templates with lines (any currency, departments, projects), memo, reference and placeholders such as {month}; used by hand as a draft or posted, saved from any manual journal, archived once used.
- Evidence:
  - packages/accounting-engine/src/recurring-journals.ts
  - packages/accounting-engine/test/recurring-journals.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/journal-templates/journal-templates.service.ts
  - apps/api/test/journal-templates.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/journal-templates
  - apps/web/e2e/journal-templates-flow.test.mjs
  - docs/JOURNAL_TEMPLATES.md

### GL-013 — Accrual accounting

- Module: General ledger and accounting engine
- Status: **Tested**
- Notes: The books are kept on an accrual basis: invoices and bills post when issued, accruals and deferrals post to the period they belong to, and reports are accrual by default. The profit and loss can be switched to a cash basis from the same entries (GL-014).
- Evidence:
  - packages/accounting-engine/test/reports.test.ts
  - apps/api/test/deferrals.e2e.test.ts
  - apps/api/test/cash-basis.e2e.test.ts
  - docs/CASH_BASIS_REPORTS.md

### GL-014 — Cash accounting

- Module: General ledger and accounting engine
- Status: **Tested**
- Notes: Cash-basis profit and loss derived from the accrual ledger (payments, credits applied, claims paid back, payroll payments, bank entries). Balance sheet stays accrual.
- Evidence:
  - packages/accounting-engine/src/cash-basis.ts + test/cash-basis.test.ts
  - apps/api/src/reports/reports.service.ts cashMovements; GET reports/income-statement?basis=CASH; export basis=CASH
  - apps/api/test/cash-basis.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/reports/income-statement (Basis select)
  - apps/web/e2e/cash-basis-flow.test.mjs
  - docs/CASH_BASIS_REPORTS.md

### GL-015 — Multi-period accounting

- Module: General ledger and accounting engine
- Status: **Tested**
- Evidence:
  - apps/api/test/gl-foundation.e2e.test.ts › multi-period posting
  - apps/api/test/ledger.e2e.test.ts › period locks
  - packages/accounting-engine/test/periods.test.ts

### GL-016 — Financial periods

- Module: General ledger and accounting engine
- Status: **Tested**
- Evidence:
  - packages/accounting-engine/test/periods.test.ts
  - apps/api/test/ledger.e2e.test.ts › period locks
  - apps/web/src/app/orgs/[orgId]/periods
  - apps/web/e2e/ledger-flow.test.mjs

### GL-017 — Fiscal calendars

- Module: General ledger and accounting engine
- Status: **Tested**
- Notes: Monthly periods for a year starting in any month. 4-4-5 and 13-period calendars are not supported.
- Evidence:
  - apps/api/test/gl-foundation.e2e.test.ts › fiscal calendars
  - packages/accounting-engine/test/periods.test.ts

### GL-018 — Period locks

- Module: General ledger and accounting engine
- Status: **Tested**
- Evidence:
  - apps/api/test/ledger.e2e.test.ts › blocks posting into a locked period and allows it again after unlock
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/web/src/app/orgs/[orgId]/periods
  - apps/web/e2e/ledger-flow.test.mjs

### GL-019 — Posting controls

- Module: General ledger and accounting engine
- Status: **Tested**
- Notes: Balance, postable and active accounts, control accounts, open periods, role permissions, approval policy for large manual journals, and immutable posted entries.
- Evidence:
  - apps/api/test/ledger.e2e.test.ts › journal posting
  - apps/api/test/ledger.e2e.test.ts › immutability and reversal
  - apps/api/test/ledger.e2e.test.ts › period locks
  - apps/api/test/auth-tenancy.e2e.test.ts › roles and permissions
  - apps/api/test/journal-approvals.e2e.test.ts
  - apps/api/test/gl-foundation.e2e.test.ts › adjusting journals

### GL-020 — Audit history

- Module: General ledger and accounting engine
- Status: **Tested**
- Evidence:
  - apps/api/test/ledger.e2e.test.ts › audit trail
  - apps/web/src/app/orgs/[orgId]/audit
  - apps/web/e2e/ledger-flow.test.mjs

### GL-021 — Trial balance

- Module: General ledger and accounting engine
- Status: **Tested**
- Evidence:
  - apps/api/test/ledger.e2e.test.ts › financial reports
  - packages/accounting-engine/test/reports.test.ts
  - apps/web/src/app/orgs/[orgId]/reports/trial-balance
  - apps/web/e2e/ledger-flow.test.mjs

### GL-022 — General ledger reports

- Module: General ledger and accounting engine
- Status: **Tested**
- Evidence:
  - apps/api/test/gl-foundation.e2e.test.ts › general ledger report
  - apps/api/test/ledger.e2e.test.ts › builds an account ledger with opening and running balances
  - apps/web/src/app/orgs/[orgId]/reports/general-ledger/page.tsx

### GL-023 — Subsidiary ledgers

- Module: General ledger and accounting engine
- Status: **Tested**
- Notes: Receivables and payables subsidiary ledgers (open items per customer and vendor, ageing, statements) with the control account compared to them at any date on Account reconciliations; the open items can be added as the supporting balance.
- Evidence:
  - apps/api/src/ledgers/subledger.service.ts
  - apps/api/test/fx-documents.e2e.test.ts
  - packages/accounting-engine/src/account-reconciliation.ts
  - packages/accounting-engine/test/account-reconciliation.test.ts
  - apps/api/src/db/collections/account-reconciliations.ts
  - apps/api/src/account-reconciliations/account-reconciliations.service.ts
  - apps/api/test/account-reconciliations.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/account-reconciliations/page.tsx
  - apps/web/src/app/orgs/[orgId]/account-reconciliations/[accountId]/page.tsx
  - apps/web/e2e/account-reconciliations-flow.test.mjs
  - docs/ACCOUNT_RECONCILIATIONS.md

### GL-024 — Cost centers

- Module: General ledger and accounting engine
- Status: **Tested**
- Notes: Departments are the cost centres: costs tagged to a department are its costs and Profit by department shows them. Cost allocation rules spread shared costs (from a department or from untagged costs) to departments by fixed percentages, posted once per period and reversible. Not built: a cost centre hierarchy, budgets per cost centre, allocation by changing drivers.
- Evidence:
  - packages/accounting-engine/src/dimensions.ts
  - packages/accounting-engine/test/dimensions.test.ts
  - apps/api/src/dimensions/dimensions.service.ts
  - apps/api/src/dimensions/check.ts
  - apps/api/test/dimensions.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/dimensions/page.tsx
  - apps/web/src/components/dimensions/line-dimensions.tsx
  - apps/web/e2e/dimensions-flow.test.mjs
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - docs/FINANCIAL_DIMENSIONS.md
  - packages/accounting-engine/src/cost-allocation.ts
  - packages/accounting-engine/test/cost-allocation.test.ts
  - apps/api/src/cost-allocations/cost-allocations.service.ts
  - apps/api/test/cost-allocations.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/cost-allocations/page.tsx
  - apps/web/e2e/cost-allocations-flow.test.mjs
  - docs/COST_ALLOCATION.md

### GL-025 — Profit centers

- Module: General ledger and accounting engine
- Status: **Tested**
- Notes: Profit centres are a financial tag (preset Profit centre, key profit_center): values are defined per organisation, journal lines are checked against them, and Profit by tag gives the profit for each centre. Not built: a hierarchy of profit centres.
- Evidence:
  - packages/accounting-engine/src/financial-tags.ts
  - apps/api/src/financial-tags/financial-tags.service.ts
  - apps/api/test/financial-tags.e2e.test.ts
  - apps/web/e2e/financial-tags-flow.test.mjs
  - docs/FINANCIAL_TAGS.md

### GL-026 — Departments

- Module: General ledger and accounting engine
- Status: **Tested**
- Notes: Departments: code, name, description, active; tag any journal or document line; profit and loss by department.
- Evidence:
  - packages/accounting-engine/src/dimensions.ts
  - packages/accounting-engine/test/dimensions.test.ts
  - apps/api/src/dimensions/dimensions.service.ts
  - apps/api/src/dimensions/check.ts
  - apps/api/test/dimensions.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/dimensions/page.tsx
  - apps/web/src/components/dimensions/line-dimensions.tsx
  - apps/web/e2e/dimensions-flow.test.mjs
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - docs/FINANCIAL_DIMENSIONS.md

### GL-027 — Business units

- Module: General ledger and accounting engine
- Status: **Tested**
- Notes: Business units are a financial tag (preset Business unit, key business_unit) with values per organisation, checked on journal lines and reported by in Profit by tag. Not built: separate ledgers or balance sheets per business unit.
- Evidence:
  - packages/accounting-engine/src/financial-tags.ts
  - apps/api/src/financial-tags/financial-tags.service.ts
  - apps/api/test/financial-tags.e2e.test.ts
  - apps/web/e2e/financial-tags-flow.test.mjs
  - docs/FINANCIAL_TAGS.md

### GL-028 — Locations

- Module: General ledger and accounting engine
- Status: **Tested**
- Notes: Locations as the Location preset of financial tags: values per office, store or branch, picked on journal lines, profit by location. Not yet on invoice and bill lines.
- Evidence:
  - packages/accounting-engine/src/financial-tags.ts + test/financial-tags.test.ts
  - apps/api/src/financial-tags; MongoDB collection financial_tags
  - /v1/orgs/:orgId/financial-tags, /v1/orgs/:orgId/reports/profit-by-tag; journal lines checked (INVALID_TAG)
  - apps/api/test/financial-tags.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/financial-tags, journal form tag pickers, profit-by-dimension tag tabs
  - apps/web/e2e/financial-tags-flow.test.mjs
  - docs/FINANCIAL_TAGS.md

### GL-029 — Projects

- Module: General ledger and accounting engine
- Status: **Tested**
- Notes: Projects: code, name, customer, start and end dates, active; tag any journal or document line; profit and loss by project. Not built: project budgets, time or billing by project.
- Evidence:
  - packages/accounting-engine/src/dimensions.ts
  - packages/accounting-engine/test/dimensions.test.ts
  - apps/api/src/dimensions/dimensions.service.ts
  - apps/api/src/dimensions/check.ts
  - apps/api/test/dimensions.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/dimensions/page.tsx
  - apps/web/src/components/dimensions/line-dimensions.tsx
  - apps/web/e2e/dimensions-flow.test.mjs
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - docs/FINANCIAL_DIMENSIONS.md

### GL-030 — Financial dimensions

- Module: General ledger and accounting engine
- Status: **Tested**
- Notes: Departments and projects as masters (code unique per kind, never deleted, made inactive instead) tagging journal, invoice, credit note, bill and vendor credit lines; tags checked by organisation, kind and active state in the API and by the database, carried from document lines to the journal and kept on reversals. The older free-form JSON dimensions on journal lines remain but are not reported. Not built: location or custom dimensions, required tags per account.
- Evidence:
  - packages/accounting-engine/src/dimensions.ts
  - packages/accounting-engine/test/dimensions.test.ts
  - apps/api/src/dimensions/dimensions.service.ts
  - apps/api/src/dimensions/check.ts
  - apps/api/test/dimensions.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/dimensions/page.tsx
  - apps/web/src/components/dimensions/line-dimensions.tsx
  - apps/web/e2e/dimensions-flow.test.mjs
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - docs/FINANCIAL_DIMENSIONS.md

### GL-031 — Custom financial tags

- Module: General ledger and accounting engine
- Status: **Tested**
- Notes: Organisation-defined tags with values on journal lines and profit by tag. Not yet on invoice and bill lines, budgets or report export.
- Evidence:
  - packages/accounting-engine/src/financial-tags.ts + test/financial-tags.test.ts
  - apps/api/src/financial-tags; MongoDB collection financial_tags
  - /v1/orgs/:orgId/financial-tags, /v1/orgs/:orgId/reports/profit-by-tag; journal lines checked (INVALID_TAG)
  - apps/api/test/financial-tags.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/financial-tags, journal form tag pickers, profit-by-dimension tag tabs
  - apps/web/e2e/financial-tags-flow.test.mjs
  - docs/FINANCIAL_TAGS.md

### GL-032 — Account reconciliation

- Module: General ledger and accounting engine
- Status: **Tested**
- Notes: Bank and cash accounts are matched to statements; every other asset and liability account is reconciled at a date with supporting balances and reconciling items, signed off by the preparer only with a nil difference, reviewed by someone else, locked once reviewed, and flagged when the ledger moves after sign-off. Not built: evidence files on a reconciliation, schedules and thresholds.
- Evidence:
  - apps/api/test/banking.e2e.test.ts
  - packages/accounting-engine/src/account-reconciliation.ts
  - packages/accounting-engine/test/account-reconciliation.test.ts
  - apps/api/src/db/collections/account-reconciliations.ts
  - apps/api/src/account-reconciliations/account-reconciliations.service.ts
  - apps/api/test/account-reconciliations.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/account-reconciliations/page.tsx
  - apps/web/src/app/orgs/[orgId]/account-reconciliations/[accountId]/page.tsx
  - apps/web/e2e/account-reconciliations-flow.test.mjs
  - docs/ACCOUNT_RECONCILIATIONS.md

### GL-033 — Intercompany accounting

- Module: General ledger and accounting engine
- Status: **Tested**
- Notes: Same as ENT-008 and ENT-009: intercompany charges and settlements posted in both companies together, reversed together and eliminated on consolidation.
- Evidence:
  - packages/accounting-engine/src/consolidation.ts (intercompanyEliminations, ledger eliminations)
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/consolidation/intercompany.service.ts
  - apps/web/src/components/consolidation/intercompany.tsx
  - packages/accounting-engine/test/consolidation.test.ts
  - apps/api/test/intercompany.e2e.test.ts
  - apps/web/e2e/intercompany-flow.test.mjs
  - docs/CONSOLIDATION.md

### GL-034 — Consolidation adjustments

- Module: General ledger and accounting engine
- Status: **Tested**
- Notes: Consolidation adjustments in the group's currency, in the consolidation only: goodwill, fair value or unrealised profit entered by hand, shown in the worksheet's Adjustments column, voided once with a reason.
- Evidence:
  - packages/accounting-engine/src/consolidation.ts (adjustmentProblems, adjustmentsForPeriod, consolidate adjustments)
  - apps/api/src/db/migrations/20270113100000_consolidation_adjustments.ts
  - apps/api/src/consolidation/consolidation.service.ts
  - apps/web/src/components/consolidation/adjustments.tsx
  - packages/accounting-engine/test/consolidation-adjustments.test.ts
  - apps/api/test/consolidation-adjustments.e2e.test.ts
  - apps/web/e2e/consolidation-flow.test.mjs
  - docs/CONSOLIDATION.md

### GL-035 — Foreign currency revaluation

- Module: General ledger and accounting engine
- Status: **Tested**
- Notes: Period-end revaluation of monetary foreign-currency balances (cash, receivables, payables, loans, accruals) at recorded or entered closing rates; unrealised gain or loss posted to the FX_GAIN_LOSS account and reversed the next day; immutable records. Inventory, prepayments and fixed assets stay at historical rates.
- Evidence:
  - packages/accounting-engine/src/fx.ts
  - packages/accounting-engine/test/fx.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/fx/fx.service.ts
  - apps/api/test/fx-revaluation.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/fx/page.tsx
  - apps/web/e2e/fx-revaluation-flow.test.mjs
  - docs/MULTI_CURRENCY.md

### GL-036 — Automated journal suggestions

- Module: General ledger and accounting engine
- Status: **Tested**
- Notes: Rule-based suggestions for a month: manual journals repeated in each of the last three months but missing, and expense accruals at the three-month average. Accepted as draft journals or dismissed with a reason; decisions recorded once and audited.
- Evidence:
  - packages/accounting-engine/src/journal-suggestions.ts
  - apps/api/src/journal-suggestions/journal-suggestions.service.ts
  - apps/api/src/db/migrations/20270114100000_journal_suggestions.ts
  - apps/web/src/app/orgs/[orgId]/journal-suggestions/page.tsx
  - packages/accounting-engine/test/journal-suggestions.test.ts
  - apps/api/test/journal-suggestions.e2e.test.ts
  - apps/web/e2e/journal-suggestions-flow.test.mjs
  - docs/JOURNAL_SUGGESTIONS.md

### GL-037 — Every posted journal must balance

- Module: General ledger and accounting engine
- Status: **Tested**
- Evidence:
  - packages/accounting-engine/test/journal.test.ts › rejects an unbalanced entry
  - apps/api/test/ledger.e2e.test.ts › refuses an unbalanced posted entry even if inserted directly in SQL
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json

### GL-038 — Use fixed-precision decimal arithmetic

- Module: General ledger and accounting engine
- Status: **Tested**
- Evidence:
  - packages/accounting-engine/test/money.test.ts
  - decimal.js with 40-digit precision; NUMERIC(24,6) columns

### GL-039 — Never use binary floating-point arithmetic for monetary calculations

- Module: General ledger and accounting engine
- Status: **Tested**
- Evidence:
  - packages/accounting-engine/test/money.test.ts › refuses JS numbers
  - apps/api/test/ledger.e2e.test.ts › JSON numbers are refused

### GL-040 — Store transaction currency, functional currency and applicable exchange rates

- Module: General ledger and accounting engine
- Status: **Tested**
- Evidence:
  - apps/api/test/ledger.e2e.test.ts › converts foreign-currency lines to the functional currency
  - packages/accounting-engine/test/journal.test.ts › converts foreign-currency lines

### GL-041 — Prevent unauthorized changes to posted entries

- Module: General ledger and accounting engine
- Status: **Tested**
- Evidence:
  - apps/api/test/ledger.e2e.test.ts › blocks any direct change to posted entries at the database level
  - apps/api/test/auth-tenancy.e2e.test.ts › roles and permissions

### GL-042 — Corrections must use auditable reversal or adjustment entries

- Module: General ledger and accounting engine
- Status: **Tested**
- Evidence:
  - apps/api/test/ledger.e2e.test.ts › reverses a posted entry exactly once

### GL-043 — Implement idempotent posting and transaction-level concurrency controls

- Module: General ledger and accounting engine
- Status: **Tested**
- Evidence:
  - apps/api/test/ledger.e2e.test.ts › idempotency and concurrency (retries, concurrent retries, 25 concurrent posts)

### GL-044 — Maintain immutable financial posting history

- Module: General ledger and accounting engine
- Status: **Tested**
- Evidence:
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/test/ledger.e2e.test.ts › immutability and reversal

### AR-001 — Build a comprehensive AR module

- Module: Accounts receivable
- Status: **Implementing**
- Notes: Umbrella for receivables. Customers, invoices, credit notes, receipts, allocation, statements, ageing, quotes, orders, recurring and contract billing, payment links, disputes, write-offs, payment plans, predictions, collection priorities and staged payment reminders with reply tracking (AR-024) are built. Left: AR-011 automatic card or mandate collection needs a payment gateway account; AR-024/AR-035 wait on a live mail and AI check.
- Evidence:
  - apps/api/test/sales-purchases.e2e.test.ts
  - apps/web/e2e/sales-flow.test.mjs

### AR-002 — Customer management

- Module: Accounts receivable
- Status: **Tested**
- Evidence:
  - apps/api/test/sales-purchases.e2e.test.ts › roles and tenants
  - apps/web/e2e/sales-flow.test.mjs
  - /v1/orgs/:orgId/contacts
  - apps/web/src/app/orgs/[orgId]/sales/customers

### AR-003 — Customer onboarding

- Module: Accounts receivable
- Status: **Tested**
- Notes: One onboarding per customer: details read from the customer (email, address with PIN, GSTIN or PAN, proposed credit terms) plus the organisation's own checklist (files where needed, attachments type CUSTOMER_ONBOARDING); submit, second-person approval (self-approved only when nobody else can) sets credit limit and terms, reject with reason, reopen. Optional setting starts onboarding for every new customer (contacts trigger). Invoices to a customer with an unapproved onboarding do not post. Not built: customer self-service portal.
- Evidence:
  - packages/accounting-engine/src/customer-onboarding.ts
  - packages/accounting-engine/test/customer-onboarding.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/customer-onboarding/customer-onboarding.service.ts
  - apps/api/test/customer-onboarding.e2e.test.ts
  - apps/web/src/components/onboarding/onboarding-panel.tsx
  - apps/web/src/app/orgs/[orgId]/sales/onboarding/page.tsx
  - apps/web/e2e/customer-onboarding-flow.test.mjs
  - docs/CUSTOMER_ONBOARDING.md

### AR-004 — Customer credit limits

- Module: Accounts receivable
- Status: **Tested**
- Notes: Override is audited.
- Evidence:
  - apps/api/test/sales-purchases.e2e.test.ts › credit limits
  - apps/web/src/components/ledger/document-form.tsx

### AR-005 — Quotations

- Module: Accounts receivable
- Status: **Tested**
- Notes: Same feature as CRM-005: Quotations QT-0001 with the invoice tax rules (tax rates, GST place of supply, HSN/SAC); draft (editable, deletable) -> sent (frozen by a trigger) -> accepted or declined (reason); expired past valid-until; revisions QT-0001-R2 supersede the previous one when sent; linked to a deal, which is won on acceptance; acceptance rate on the list. No PDF or e-mail of a quotation yet.
- Evidence:
  - packages/accounting-engine/src/sales-orders.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/sales-orders/sales-orders.service.ts
  - apps/api/test/sales-orders.e2e.test.ts
  - apps/web/e2e/quotes-orders-flow.test.mjs
  - docs/QUOTES_AND_ORDERS.md
  - apps/web/src/app/orgs/[orgId]/sales/quotes/page.tsx

### AR-006 — Estimates

- Module: Accounts receivable
- Status: **Tested**
- Notes: Estimates are the quotations of CRM slice 2 (QT-0001, revisions -R2): worked out by the invoice rules, sent, revised, declined, expired, accepted into sales orders; pro forma invoices made from them (AR-008).
- Evidence:
  - packages/accounting-engine/src/sales-orders.ts
  - packages/accounting-engine/test/sales-orders.test.ts
  - apps/api/src/sales-orders/sales-orders.service.ts
  - apps/api/test/sales-orders.e2e.test.ts
  - apps/web/e2e/quotes-orders-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/sales/quotes/[quoteId]/page.tsx
  - docs/QUOTES_AND_ORDERS.md

### AR-007 — Sales orders

- Module: Accounts receivable
- Status: **Tested**
- Notes: Same feature as CRM-007: Sales orders SO-0001 from an accepted quotation or entered directly with the customer's PO; lines and prices never change (trigger); open/partly billed/billed; cancel with a reason only while nothing is billed; entering one for a deal wins the deal.
- Evidence:
  - packages/accounting-engine/src/sales-orders.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/sales-orders/sales-orders.service.ts
  - apps/api/test/sales-orders.e2e.test.ts
  - apps/web/e2e/quotes-orders-flow.test.mjs
  - docs/QUOTES_AND_ORDERS.md
  - apps/web/src/app/orgs/[orgId]/sales/orders/[orderId]/page.tsx

### AR-008 — Pro forma invoices

- Module: Accounts receivable
- Status: **Tested**
- Notes: Pro forma invoices PF-0001: drafted directly or from a sent/accepted quotation, lines worked out by the invoice rules (GST place of supply); issued then fixed (DB trigger on header and lines); printed with the invoice template as PRO_FORMA (heading Pro forma invoice, Not a tax invoice, Valid until); Make tax invoice creates a draft invoice with the same lines referenced PF-0001, deleting/voiding it frees the pro forma; cancel with reason; posts nothing. Functional currency only; advance via an ordinary receipt applied to the tax invoice.
- Evidence:
  - packages/accounting-engine/src/pro-forma.ts
  - packages/accounting-engine/test/pro-forma.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/sales-orders/pro-forma.service.ts
  - apps/api/test/pro-forma.e2e.test.ts
  - apps/web/e2e/pro-forma-flow.test.mjs
  - docs/PRO_FORMA_INVOICES.md
  - apps/web/src/app/orgs/[orgId]/sales/pro-formas/[proFormaId]/page.tsx

### AR-009 — Tax invoices

- Module: Accounts receivable
- Status: **Tested**
- Notes: Invoices with tenant-configured tax rates. Not a statutory e-invoice format; no PDF or emailing yet. Printed with invoice templates (country presets, themes, HTML) and e-signed with a SHA-256 of the signed content.
- Evidence:
  - apps/api/test/sales-purchases.e2e.test.ts › invoices
  - packages/accounting-engine/test/documents.test.ts
  - apps/web/e2e/sales-flow.test.mjs
  - apps/api/src/invoice-templates/invoice-templates.service.ts
  - apps/web/e2e/invoice-templates-flow.test.mjs

### AR-010 — Recurring invoices

- Module: Accounts receivable
- Status: **Tested**
- Notes: Each due contract period becomes a draft invoice (invoice rules incl. GST), by the background runner (CONTRACT_RUNNER_INTERVAL_SECONDS), on activation, Bill now, or Bill due periods now; each period recorded once (no double billing); deleted/voided invoice can be billed again; failures kept on the contract and retried. Invoices are drafts to check and post; no auto-posting or auto-email yet.
- Evidence:
  - packages/accounting-engine/src/contracts.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/sales-orders/contracts.service.ts
  - apps/api/src/sales-orders/contracts-runner.service.ts
  - apps/api/test/contracts.e2e.test.ts
  - apps/web/e2e/contracts-flow.test.mjs
  - docs/CONTRACTS.md
  - apps/web/src/app/orgs/[orgId]/sales/contracts/[contractId]/page.tsx

### AR-011 — Subscription billing

- Module: Accounts receivable
- Status: **Implementing**
- Notes: Fixed-fee recurring billing works through contracts (CRM-006/AR-010), usage charges through meters (AR-012), and part periods are billed by days when a contract is billed on a fixed day of the month. Cancelling part-way through a period billed in advance credits the unused days on a draft credit note per invoice (preview in the cancel dialog). Not built: card or mandate auto-collection (needs a payment gateway).
- Evidence:
  - packages/accounting-engine/src/contracts.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/sales-orders/contracts.service.ts
  - apps/api/src/sales-orders/contracts-runner.service.ts
  - apps/api/test/contracts.e2e.test.ts
  - apps/web/e2e/contracts-flow.test.mjs
  - docs/CONTRACTS.md
  - apps/web/src/app/orgs/[orgId]/sales/contracts/[contractId]/page.tsx
  - packages/accounting-engine/test/contracts.test.ts
  - apps/web/e2e/contract-part-periods-flow.test.mjs
  - apps/api/test/contract-cancel-credit.e2e.test.ts
  - apps/web/e2e/contract-cancel-credit-flow.test.mjs

### AR-012 — Usage-based billing

- Module: Accounts receivable
- Status: **Tested**
- Notes: Usage charges (meters) on contracts billed in arrears: per unit, graduated or volume tiers, included units, minimum charge. Usage recorded by hand, CSV import (all or nothing) or API, idempotent by reference, voided not deleted, negative corrections. Each period's invoice gets usage lines next to the fixed lines; billed readings frozen by triggers; bill again re-uses them. Not built: advance+usage mix, API keys for usage feeds, part-period proration.
- Evidence:
  - packages/accounting-engine/src/usage-billing.ts
  - packages/accounting-engine/test/usage-billing.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/sales-orders/usage-billing.service.ts
  - apps/api/src/sales-orders/contracts.service.ts
  - apps/api/test/usage-billing.e2e.test.ts
  - apps/web/src/components/contracts/usage-card.tsx
  - apps/web/e2e/usage-billing-flow.test.mjs
  - docs/USAGE_BILLING.md

### AR-013 — Milestone billing

- Module: Accounts receivable
- Status: **Tested**
- Notes: Sales orders billed by milestones: plan named shares (<=100%), mark reached, make a draft invoice for the share of every line (cumulative target; the last takes what is left). Invoiced milestones locked (API + trigger); void frees. Method fixed once anything is billed. Invoices round per line, so totals can differ from the order by a paisa per line and invoice.
- Evidence:
  - packages/accounting-engine/src/project-billing.ts
  - packages/accounting-engine/test/project-billing.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/sales-orders/sales-orders.service.ts
  - apps/api/test/project-billing.e2e.test.ts
  - apps/web/src/components/sales-orders/project-billing.tsx
  - apps/web/e2e/project-billing-flow.test.mjs
  - docs/MILESTONE_AND_PROGRESS_BILLING.md

### AR-014 — Progress billing

- Module: Accounts receivable
- Status: **Tested**
- Notes: Sales orders billed by progress: each claim (percent complete above the previous live claim, <=100) makes a draft invoice billing every line up to that share less earlier claims; 100% bills the rest. Claims immutable (trigger); voided claims no longer count, deleting the draft removes the claim. Retentions not built.
- Evidence:
  - packages/accounting-engine/src/project-billing.ts
  - packages/accounting-engine/test/project-billing.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/sales-orders/sales-orders.service.ts
  - apps/api/test/project-billing.e2e.test.ts
  - apps/web/src/components/sales-orders/project-billing.tsx
  - apps/web/e2e/project-billing-flow.test.mjs
  - docs/MILESTONE_AND_PROGRESS_BILLING.md

### AR-015 — Retainer billing

- Module: Accounts receivable
- Status: **Tested**
- Notes: Retainers RT-0001: agreed amount and minimum per customer; held as ordinary unapplied receipts linked to the retainer (recorded into it or added); drawn down onto invoices with ordinary allocations, oldest receipt first, oldest due invoice first by default; top-up due below the minimum; close only when empty; triggers keep links permanent. Functional currency only; no GST on advances; top-up requests not emailed.
- Evidence:
  - packages/accounting-engine/src/retainers.ts
  - packages/accounting-engine/test/retainers.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/sales-orders/retainers.service.ts
  - apps/api/test/retainers.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/sales/retainers/[retainerId]/page.tsx
  - apps/web/e2e/retainers-flow.test.mjs
  - docs/RETAINERS.md

### AR-016 — Credit notes

- Module: Accounts receivable
- Status: **Tested**
- Evidence:
  - apps/api/test/sales-purchases.e2e.test.ts › applies a credit note and settles the invoice
  - packages/accounting-engine/test/documents.test.ts

### AR-017 — Debit notes

- Module: Accounts receivable
- Status: **Tested**
- Notes: Debit notes DN-000001: an INVOICE linked to an earlier posted invoice (same customer, currency, place of supply, not before it); owed, aged and paid like an invoice; GSTR-1 9B type D with the original number, table 13 own series, GSTR-3B outward tax, e-invoice DBN, print titled Debit note with Against invoice. Invoice cannot be voided while a debit note stands (trigger). Sales side only.
- Evidence:
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/ledgers/documents.service.ts
  - apps/api/test/debit-notes.e2e.test.ts
  - packages/tax-engine/src/india/returns.ts
  - packages/tax-engine/test/returns.test.ts
  - apps/web/src/components/ledger/new-document.tsx
  - apps/web/e2e/debit-notes-flow.test.mjs
  - docs/DEBIT_NOTES.md

### AR-018 — Payment links

- Module: Accounts receivable
- Status: **Tested**
- Notes: Payment links PL-0001 on posted INR/USD invoices through the organisation's own Razorpay or Stripe account (keys sealed, set up and tested in Settings → Payment gateways, deposit account, one gateway per currency). Settled by the signed webhook or by checking: an ordinary receipt into the deposit account applied to the invoice up to what is owed. One open link per invoice; trigger keeps links permanent and final. Not built: emailing the link from Talk2Tax, refunds, other currencies.
- Evidence:
  - packages/accounting-engine/src/payment-links.ts
  - packages/accounting-engine/test/payment-links.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/payment-links/payment-links.service.ts
  - apps/api/test/payment-links.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/settings/payment-gateways/page.tsx
  - apps/web/src/components/payment-links/payment-links-panel.tsx
  - apps/web/e2e/payment-links-flow.test.mjs
  - docs/PAYMENT_LINKS.md

### AR-019 — Payment allocation

- Module: Accounts receivable
- Status: **Tested**
- Evidence:
  - apps/api/test/sales-purchases.e2e.test.ts › receipts, credits and ageing
  - apps/web/e2e/sales-flow.test.mjs

### AR-020 — Partial payments

- Module: Accounts receivable
- Status: **Tested**
- Evidence:
  - apps/api/test/sales-purchases.e2e.test.ts › records a partial receipt against an invoice
  - apps/web/e2e/sales-flow.test.mjs

### AR-021 — Advance payments

- Module: Accounts receivable
- Status: **Tested**
- Evidence:
  - apps/api/test/sales-purchases.e2e.test.ts › keeps an unallocated receipt as a customer credit

### AR-022 — Customer statements

- Module: Accounts receivable
- Status: **Tested**
- Evidence:
  - apps/api/test/sales-purchases.e2e.test.ts › produces a customer statement
  - apps/web/src/components/ledger/contact-detail.tsx

### AR-023 — Receivable aging

- Module: Accounts receivable
- Status: **Tested**
- Evidence:
  - apps/api/test/sales-purchases.e2e.test.ts › ageing ties to the receivables control account
  - apps/web/e2e/sales-flow.test.mjs

### AR-024 — Collection reminders

- Module: Accounts receivable
- Status: **Integration pending**
- Notes: Collection reminders as an automation: "An invoice is overdue" can email the customer and give a task, once per invoice. Reminder sequences (Sales → Payment reminders): up to 5 stages by days overdue (friendly 3, firm 15, final 30 by default) with editable subject and email and placeholders; one email per customer at the highest stage reached listing every overdue invoice not in dispute; each stage once per invoice; sent hourly in the background when turned on (REMINDER_SEQUENCE_RUNNER_INTERVAL_SECONDS, lease per organisation) or with Send now; opted-out customers and customers without email are skipped; customer replies recorded (promise to pay, dispute, already paid, other), a promise holds reminders until its date and is shown kept or broken. Tested end to end against a local SMTP stand-in; waiting on a real SMTP server for a live check. AI-drafted reminders with human approval are on the Collections page (AR-035).
- Evidence:
  - apps/api/test/workflow-schedules.e2e.test.ts
  - apps/web/e2e/automations-schedule-email.test.mjs
  - docs/WORKFLOW_AUTOMATIONS.md
  - apps/api/test/collections.e2e.test.ts
  - apps/web/e2e/collections-flow.test.mjs
  - apps/api/test/reminder-sequences.e2e.test.ts
  - apps/web/e2e/payment-reminders-flow.test.mjs
  - packages/accounting-engine/test/reminder-sequence.test.ts
  - docs/REMINDER_SEQUENCES.md

### AR-025 — Dispute management

- Module: Accounts receivable
- Status: **Tested**
- Notes: Invoice disputes DS-0001: raised from a posted invoice with something due, for part or all of what is due (checked), with reason, description, owner (a member) and target date; one open per invoice (partial unique index); changes and notes kept in an append-only history; resolved by a posted credit note of the same customer and currency, customer pays, written off or withdrawn, then final (trigger). An open dispute keeps the invoice out of AI payment reminders and the INVOICE_OVERDUE workflow trigger; it still counts in receivables. Summary: open count and amount, past target, oldest, average days to settle, outcomes.
- Evidence:
  - packages/accounting-engine/src/disputes.ts
  - packages/accounting-engine/test/disputes.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/disputes/disputes.service.ts
  - apps/api/test/disputes.e2e.test.ts
  - apps/web/e2e/disputes-flow.test.mjs
  - docs/INVOICE_DISPUTES.md
  - apps/web/src/app/orgs/[orgId]/sales/disputes/page.tsx

### AR-026 — Bad debt provisions

- Module: Accounts receivable
- Status: **Tested**
- Notes: Provision matrix from the receivables ageing (rate per bucket, editable), specific provisions for invoices marked doubtful at their own percentage, foreign invoices at their own rate; each provision posts only the difference from the allowance in the books (increase or release) as a BAD_DEBT journal, kept append-only with the matrix it used. Not yet: provision rates learnt from history (expected-credit-loss model), provisions per customer group.
- Evidence:
  - packages/accounting-engine/src/bad-debts.ts
  - packages/accounting-engine/test/bad-debts.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/bad-debts/bad-debts.service.ts
  - apps/api/test/bad-debts.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/sales/bad-debts/page.tsx
  - apps/web/e2e/bad-debts-flow.test.mjs
  - docs/BAD_DEBTS.md

### AR-027 — Write-offs

- Module: Accounts receivable
- Status: **Tested**
- Notes: Write off all or part of a posted invoice against the allowance (refused beyond what it holds) or straight to bad-debt expense, at the invoice's own exchange rate; settles the invoice like a receipt, so ageing, statement and control account agree, without changing GST returns or e-invoices; reversible once (journal and settlement reversed). Not yet: GST bad-debt relief, write-offs of payables or small balances in bulk.
- Evidence:
  - packages/accounting-engine/src/bad-debts.ts
  - packages/accounting-engine/test/bad-debts.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/bad-debts/bad-debts.service.ts
  - apps/api/test/bad-debts.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/sales/bad-debts/page.tsx
  - apps/web/e2e/bad-debts-flow.test.mjs
  - docs/BAD_DEBTS.md

### AR-028 — Revenue recognition support

- Module: Accounts receivable
- Status: **Tested**
- Notes: Invoice lines for services delivered over time: service start, months (1-120), spread by days or evenly, set on the draft. Posting credits them to the deferred revenue account (2350 by default, configurable) and opens a DEFERRED_REVENUE schedule per line; the monthly release run recognises them. Revenue waterfall (12 months) over all deferred revenue schedules. Voiding takes back what was recognised and ends the schedules. Not built: standalone selling price allocation across bundled lines, credit notes adjusting schedules, milestone or usage-based recognition. Not reviewed against Ind AS 115 / ASC 606 by an accountant.
- Evidence:
  - packages/accounting-engine/src/revenue-recognition.ts
  - packages/accounting-engine/test/revenue-recognition.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/revenue-recognition/revenue-recognition.service.ts
  - apps/api/src/ledgers/documents.service.ts
  - apps/api/test/revenue-recognition.e2e.test.ts
  - apps/web/src/components/revenue-recognition/recognition-card.tsx
  - apps/web/src/app/orgs/[orgId]/sales/revenue-recognition/page.tsx
  - apps/web/e2e/revenue-recognition-flow.test.mjs
  - docs/REVENUE_RECOGNITION.md

### AR-029 — Contract billing

- Module: Accounts receivable
- Status: **Tested**
- Notes: Contract billing from the contract's lines in force on the billing day; price changes and renewals apply to later periods only; reference CT-0001 <period> / customer reference.
- Evidence:
  - packages/accounting-engine/src/contracts.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/sales-orders/contracts.service.ts
  - apps/api/src/sales-orders/contracts-runner.service.ts
  - apps/api/test/contracts.e2e.test.ts
  - apps/web/e2e/contracts-flow.test.mjs
  - docs/CONTRACTS.md
  - apps/web/src/app/orgs/[orgId]/sales/contracts/[contractId]/page.tsx

### AR-030 — Customer portals

- Module: Accounts receivable
- Status: **Tested**
- Notes: Private link per customer (t2tp_ token, SHA-256 stored, shown once; 30/90/180/365 days or until revoked; revoke; view count and last opened). Portal without sign-in: balance, overdue and unused credits by currency, posted invoices and credit notes with state, payment-link Pay button, receipts, statement with running balance, invoice opened with the business's print template. Per-IP rate limited, no-referrer, noindex, RLS-scoped after the link lookup. Not built: customer sign-in accounts, emailing the link from the app, uploading remittances or raising disputes from the portal, branding/custom domain.
- Evidence:
  - packages/accounting-engine/src/customer-portal.ts
  - packages/accounting-engine/test/customer-portal.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/customer-portal/customer-portal.service.ts
  - apps/api/src/customer-portal/customer-portal.controller.ts
  - apps/api/test/customer-portal.e2e.test.ts
  - apps/web/src/app/portal/[token]/page.tsx
  - apps/web/src/app/api/portal/[...path]/route.ts
  - apps/web/src/components/customer-portal/portal-links-card.tsx
  - apps/web/e2e/customer-portal-flow.test.mjs
  - docs/CUSTOMER_PORTAL.md

### AR-031 — Multi-currency invoices

- Module: Accounts receivable
- Status: **Tested**
- Notes: Invoices, credit notes, bills, vendor credits, receipts and payments in any supported currency, at the recorded rate on the date or one entered and kept with the record. Settling at another rate posts a realised exchange gain or loss (reversed if the allocation is removed). Receivables and payables, ageing, balances, credit limits and approvals are in the functional currency at each record's rate; customer statements are per currency. Not yet: TDS/TCS, reverse charge or GST charged on foreign-currency documents, e-invoices for them, quotations/orders/contracts in other currencies, rate feeds.
- Evidence:
  - packages/accounting-engine/src/fx-documents.ts
  - packages/accounting-engine/test/fx-documents.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/ledgers/documents.service.ts
  - apps/api/src/ledgers/subledger.service.ts
  - apps/api/test/fx-documents.e2e.test.ts
  - apps/web/src/components/ledger/currency-rate.tsx
  - apps/web/e2e/fx-documents-flow.test.mjs
  - docs/MULTI_CURRENCY.md

### AR-032 — Revenue leakage detection

- Module: Accounts receivable
- Status: **Tested**
- Notes: Regular customer not billed: a customer invoiced in each of the previous N months (default 3) with no invoice in the last complete month. Rule-based; no contract or subscription data yet.
- Evidence:
  - packages/accounting-engine/src/alerts.ts
  - packages/accounting-engine/test/alerts.test.ts
  - apps/api/src/alerts
  - apps/api/test/alerts.e2e.test.ts
  - apps/web/e2e/alerts-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/alerts

### AR-033 — Predictive payment-delay scoring

- Module: Accounts receivable
- Status: **Tested**
- Notes: Every open invoice gets a likely payment date, days after due, chance of being late, confidence and reasons, from the customer's recency-weighted payment record blended with the organisation's average (counts as three invoices), a recent slowdown or speed-up, and overdue status. Deterministic, no AI model. Accuracy is checked on invoices paid in the last year, each predicted from what was known on its issue date.
- Evidence:
  - packages/accounting-engine/src/payment-predictions.ts
  - packages/accounting-engine/test/payment-predictions.test.ts
  - apps/api/src/payment-predictions/payment-predictions.service.ts
  - apps/api/test/payment-predictions.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/sales/payment-predictions/page.tsx
  - apps/web/e2e/payment-predictions-flow.test.mjs
  - docs/PAYMENT_PREDICTIONS.md

### AR-034 — Intelligent collection prioritization

- Module: Accounts receivable
- Status: **Tested**
- Notes: Customers ranked by a 0-100 score with its points: money overdue and not disputed (40), age of the oldest overdue invoice (25), chance of paying late from the payment predictions (20), an invoice due this week likely late (5) and no recent reminder (10); with a suggested action (settle the dispute, wait after a recent reminder, call and consider a credit hold, call, remind, friendly note). Deterministic, no AI model.
- Evidence:
  - packages/accounting-engine/src/collection-priorities.ts
  - packages/accounting-engine/test/collection-priorities.test.ts
  - apps/api/src/payment-predictions/collection-priorities.service.ts
  - apps/api/test/collection-priorities.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/sales/collection-priorities/page.tsx
  - apps/web/e2e/collection-priorities-flow.test.mjs
  - docs/COLLECTION_PRIORITIES.md

### AR-035 — Automated reminder drafting

- Module: Accounts receivable
- Status: **Integration pending**
- Notes: The AI model (Anthropic Claude through the copilot model) drafts one plain-text reminder per customer with overdue invoices, from facts worked out from posted invoices, allocations, receipts and earlier reminders. Every amount and invoice number in a draft (or an edit) is checked against those facts, and every overdue invoice must be mentioned; a person must approve and send each one, after the balances are checked again. Tested with a scripted model and a local Messages API stand-in; waiting on ANTHROPIC_API_KEY and a real SMTP server for a live check.
- Evidence:
  - packages/accounting-engine/src/collections.ts
  - packages/accounting-engine/test/collections.test.ts
  - apps/api/src/collections/collections.service.ts
  - apps/api/test/collections.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/sales/collections/page.tsx
  - apps/web/src/app/orgs/[orgId]/sales/collections/[reminderId]/page.tsx
  - apps/web/e2e/collections-flow.test.mjs
  - docs/AI_COLLECTIONS.md

### AR-036 — Customer risk analysis

- Module: Accounts receivable
- Status: **Tested**
- Notes: Customer risk analysis is the credit risk in Customer 360 (CRM-012): a 0-100 score from five explained factors (overdue share, oldest overdue, days late, credit limit use, slowing down), a rating, a suggested credit limit and credit hold, with every customer filterable by rating on Customer insights; plus each open invoice's chance of being paid late with reasons (AR-033). Deterministic; an AI-written narrative is not built.
- Evidence:
  - packages/accounting-engine/src/customer-insights.ts
  - apps/api/src/crm/customer-insights.service.ts
  - apps/api/test/customer-insights.e2e.test.ts
  - apps/web/e2e/customer-360-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/sales/customer-insights/page.tsx
  - packages/accounting-engine/src/payment-predictions.ts
  - apps/web/src/app/orgs/[orgId]/sales/payment-predictions/page.tsx
  - docs/CUSTOMER_360.md

### AR-037 — Invoice dispute classification

- Module: Accounts receivable
- Status: **Tested**
- Notes: The likely reason for an invoice dispute (price, quantity, quality, not received, billed twice, tax, other) from the customer's words (scored phrases and words) and the invoice (another invoice for the same total within 45 days; disputed amount equal to the tax), with confidence and what it is based on. Suggested live while raising or changing a dispute, one click to apply; recorded disputes whose reason looks wrong are flagged. Rule-based and explained; no AI model.
- Evidence:
  - packages/accounting-engine/src/dispute-classification.ts
  - packages/accounting-engine/test/dispute-classification.test.ts
  - apps/api/src/disputes/disputes.service.ts
  - apps/api/test/dispute-classification.e2e.test.ts
  - apps/web/src/components/disputes/dispute-form.tsx
  - apps/web/e2e/dispute-classification-flow.test.mjs
  - docs/DISPUTE_CLASSIFICATION.md

### AR-038 — Customer financial behavior analysis

- Module: Accounts receivable
- Status: **Tested**
- Notes: Per customer invoiced in the last two years: amount-weighted days late (12 months, last 6, 6 before) and its trend, spread, share paid in parts, usual pay day; buying in the last 12 months against the 12 before and a stop in buying; a profile (on time, late steadily, unpredictable, new, too little history) and explained signals (paying slower/faster, stopped buying, buying less/more, pays in parts, usual pay day). Deterministic; read-only; complements CRM-012 Customer 360.
- Evidence:
  - packages/accounting-engine/src/customer-behaviour.ts
  - packages/accounting-engine/test/customer-behaviour.test.ts
  - apps/api/src/customer-behaviour/customer-behaviour.service.ts
  - apps/api/test/customer-behaviour.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/sales/customer-behaviour/page.tsx
  - apps/web/e2e/customer-behaviour-flow.test.mjs
  - docs/CUSTOMER_BEHAVIOUR.md

### AR-039 — Cash collection forecasting

- Module: Accounts receivable
- Status: **Tested**
- Notes: Expected collections week by week (1-26 weeks) from each open invoice's predicted payment date (AR-033), beside the same amounts by due date, with later and doubtful (over 90 days past due) shown apart and the predictions' backtested accuracy. Decimal totals; deterministic.
- Evidence:
  - packages/accounting-engine/src/collection-forecast.ts
  - packages/accounting-engine/test/collection-forecast.test.ts
  - apps/api/src/payment-predictions/payment-predictions.service.ts
  - apps/api/test/payment-predictions.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/sales/collection-forecast/page.tsx
  - apps/web/e2e/collection-forecast-flow.test.mjs
  - docs/COLLECTION_FORECAST.md

### AR-040 — Suggested payment plans

- Module: Accounts receivable
- Status: **Tested**
- Notes: Suggested instalment plans for overdue, undisputed invoices: count = overdue amount over the customer's average monthly receipts in the last 6 months, 2-12 (3 with no receipts, at most 6 with debt over 90 days), monthly from a first date within 60 days, equal decimal instalments with the rounding last, with reasons. Plans agreed from the server-side suggestion, one running per customer, tracked from receipts since (on track, behind, broken after 7 days, completed), cancel with reason; append-only record and audit events.
- Evidence:
  - packages/accounting-engine/src/payment-plans.ts
  - packages/accounting-engine/test/payment-plans.test.ts
  - apps/api/src/db/collections/payment-plans.ts
  - apps/api/src/payment-plans/payment-plans.service.ts
  - apps/api/test/payment-plans.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/sales/payment-plans/page.tsx
  - apps/web/e2e/payment-plans-flow.test.mjs
  - docs/PAYMENT_PLANS.md

### AR-041 — AI-assisted contract-to-invoice matching

- Module: Accounts receivable
- Status: **Tested**
- Notes: Hand-made invoices to customers with contracts matched to the contract they most likely bill (lines by account and description, prices, period total, date in term; score 0-100, strong at 80). Shows the period, billing twice, earlier periods unbilled, voided or skipped periods and line-by-line price differences. Count as period N records the invoice as the contract's next period so the runner does not bill it again (locked, re-checked, contract history + audit); dismiss with reason (append-only, audited). Not built: reading terms from contract PDFs, language-model explanations.
- Evidence:
  - packages/accounting-engine/src/contract-invoice-matching.ts
  - packages/accounting-engine/test/contract-invoice-matching.test.ts
  - apps/api/src/contract-matching/contract-matching.service.ts
  - apps/api/src/db/collections/contract-matching.ts
  - apps/api/test/contract-matching.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/sales/contract-matching/page.tsx
  - apps/web/e2e/contract-matching-flow.test.mjs
  - docs/CONTRACT_MATCHING.md

### AR-042 — Automated detection of unbilled revenue

- Module: Accounts receivable
- Status: **Tested**
- Notes: Finds revenue not invoiced from real records: completed milestones without invoice, contract periods due but unbilled (with the runner error), drafts 7+ days old, delivery orders 30+ days with quantity left, expired pro formas without invoice, regular customers missed last month; confidence due now/likely/possible; totals by currency and source. Dismiss/restore with reason (append-only, audited), returns when the amount grows. Not built: an alert check, AI estimation.
- Evidence:
  - packages/accounting-engine/src/unbilled-revenue.ts
  - packages/accounting-engine/test/unbilled-revenue.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/unbilled-revenue/unbilled-revenue.service.ts
  - apps/api/test/unbilled-revenue.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/sales/unbilled-revenue/page.tsx
  - apps/web/e2e/unbilled-revenue-flow.test.mjs
  - docs/UNBILLED_REVENUE.md

### AR-043 — All external communication must respect tenant-configured approval and consent policies

- Module: Accounts receivable
- Status: **Tested**
- Notes: Every email passes the policy in MailerService.send: never to a contact who opted out (append-only consent history with reason, audited), AI-drafted messages only after a person approves, and an owner can stop automations emailing customers and vendors. Collections skip opted-out customers and re-check at send (409 OPTED_OUT, audited communication.blocked); automation emails to contacts fail with the reason. Positive and negative tests against real SMTP. Not built: self-service unsubscribe links, SMS/WhatsApp consent, quiet hours.
- Evidence:
  - packages/accounting-engine/src/communication-policy.ts
  - packages/accounting-engine/test/communication-policy.test.ts
  - apps/api/src/db/collections/communication.ts
  - apps/api/src/communication-policy/communication-policy.service.ts
  - apps/api/src/workflows/email.ts
  - apps/api/test/communication-policy.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/settings/communication/page.tsx
  - apps/web/src/components/communication/email-consent-card.tsx
  - apps/web/e2e/communication-policy-flow.test.mjs
  - docs/COMMUNICATION_POLICY.md

### AP-001 — Supplier management

- Module: Accounts payable
- Status: **Tested**
- Evidence:
  - apps/api/test/sales-purchases.e2e.test.ts › bills and payments
  - apps/web/src/app/orgs/[orgId]/purchases/vendors

### AP-002 — Vendor onboarding

- Module: Accounts payable
- Status: **Tested**
- Notes: One onboarding per vendor (separate from customer onboarding, own setting and checklist): email, address with PIN, GSTIN or PAN, verified bank details and payment terms read from the vendor, plus the checklist with files; submit, second-person approval sets payment terms (no credit limit), reject, reopen. Optional setting starts one for every new vendor. Bills from and payments to a vendor with an unapproved onboarding are refused. Not built: vendor self-service portal.
- Evidence:
  - packages/accounting-engine/src/customer-onboarding.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/customer-onboarding/customer-onboarding.service.ts
  - apps/api/src/customer-onboarding/customer-onboarding.controller.ts
  - apps/api/test/vendor-onboarding.e2e.test.ts
  - apps/web/src/components/onboarding/onboarding-panel.tsx
  - apps/web/src/components/onboarding/onboarding-list.tsx
  - apps/web/src/app/orgs/[orgId]/purchases/onboarding/page.tsx
  - apps/web/e2e/vendor-onboarding-flow.test.mjs
  - docs/VENDOR_ONBOARDING.md

### AP-003 — Purchase invoices

- Module: Accounts payable
- Status: **Tested**
- Notes: Same document model as supplier bills.
- Evidence:
  - apps/api/test/sales-purchases.e2e.test.ts › bills and payments
  - apps/web/e2e/sales-flow.test.mjs

### AP-004 — Supplier bills

- Module: Accounts payable
- Status: **Tested**
- Evidence:
  - apps/api/test/sales-purchases.e2e.test.ts › posts a bill to payables with recoverable input tax and pays it
  - apps/web/e2e/sales-flow.test.mjs

### AP-005 — Recurring bills

- Module: Accounts payable
- Status: **Tested**
- Notes: Recurring bills RB-0001: vendor, lines (GST rate, SAC, dimensions), place of supply, reverse charge, TDS section, due days; monthly/quarterly/half-yearly/yearly schedule (month end, end date) that makes each due run as a draft or posted bill through the normal bill code (GST, TDS, approval rules, periods, duplicate vendor reference). The vendor reference must carry a placeholder that changes each run. The first bill is checked on save inside a rolled-back savepoint. Runs recorded once in the same transaction (append-only); failures kept on the schedule; pause/resume (skip missed)/end; Make recurring from a bill. Hourly runner (RECURRING_BILL_RUNNER_INTERVAL_SECONDS). Functional currency only.
- Evidence:
  - packages/accounting-engine/src/recurring-bills.ts
  - packages/accounting-engine/test/recurring-bills.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/recurring-bills/recurring-bills.service.ts
  - apps/api/test/recurring-bills.e2e.test.ts
  - apps/web/e2e/recurring-bills-flow.test.mjs
  - docs/RECURRING_BILLS.md
  - apps/web/src/app/orgs/[orgId]/purchases/recurring-bills/[billId]/page.tsx

### AP-006 — Bill approval workflows

- Module: Accounts payable
- Status: **Tested**
- Notes: Bills (and invoices, credit notes, vendor credits) can require an approval above an amount; enforced by a database trigger.
- Evidence:
  - apps/api/test/attachments-approvals.e2e.test.ts › approvals
  - apps/web/e2e/approvals-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/approvals

### AP-007 — Payment scheduling

- Module: Accounts payable
- Status: **Tested**
- Notes: Payment schedule: each open bill gets a planned pay date and optional part amount (bill_payment_plans, bills only by trigger); suggested date = due date or the last chosen pay weekday before it, never the past; plans checked (not past, not before bill date, not more than left); weekly planned outflows against ledger bank balances with short weeks flagged (receipts not included); Plan the rest auto-plans unplanned bills; Prepare batch takes bills planned up to a date into a new payment batch with their amounts; Plan payment… from a bill. Functional currency only; planning moves no money.
- Evidence:
  - packages/accounting-engine/src/payment-schedule.ts
  - packages/accounting-engine/test/payment-schedule.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/payment-batches/payment-schedule.service.ts
  - apps/api/test/payment-schedule.e2e.test.ts
  - apps/web/e2e/payment-schedule-flow.test.mjs
  - docs/PAYMENT_SCHEDULE.md
  - apps/web/src/app/orgs/[orgId]/purchases/payment-schedule/page.tsx

### AP-008 — Partial payments

- Module: Accounts payable
- Status: **Tested**
- Notes: Bills paid in parts; still due, ageing, control account and vendor statement checked after each part.
- Evidence:
  - apps/api/test/purchase-settlement.e2e.test.ts
  - apps/web/e2e/purchase-settlement-flow.test.mjs
  - apps/web/src/components/ledger/unapplied-payments.tsx
  - apps/api/src/ledgers/documents.service.ts

### AP-009 — Advance payments

- Module: Accounts payable
- Status: **Tested**
- Notes: An overpayment or advance stays unapplied as a vendor credit and is applied to a later bill from the bill page.
- Evidence:
  - apps/api/test/purchase-settlement.e2e.test.ts
  - apps/web/e2e/purchase-settlement-flow.test.mjs
  - apps/web/src/components/ledger/unapplied-payments.tsx
  - apps/api/src/ledgers/documents.service.ts

### AP-010 — Credit notes

- Module: Accounts payable
- Status: **Tested**
- Notes: Vendor credits applied to bills with apply-credit; allocations can be removed; over-allocation refused.
- Evidence:
  - apps/api/test/purchase-settlement.e2e.test.ts
  - apps/web/e2e/purchase-settlement-flow.test.mjs
  - apps/web/src/components/ledger/unapplied-payments.tsx
  - apps/api/src/ledgers/documents.service.ts

### AP-011 — Supplier statements

- Module: Accounts payable
- Status: **Tested**
- Notes: Vendor statement in the purchases ledger (GET /contacts/:id/statement?ledger=PURCHASES) plus supplier statement reconciliation: a supplier's statement (period, their balances, lines pasted as CSV) is matched to bills, vendor credits and payments by normalised reference, then amount and date (payments 10 days, documents 7); the difference is split into opening, lines only on theirs, items only in the books, amount differences and statement arithmetic, which always add up. Reconciled with a note (only when the statement adds up), then fixed. supplier_statements collection, audited. Not built: PDF/email import, multi-currency statements, creating missing items from a line.
- Evidence:
  - packages/accounting-engine/src/supplier-statements.ts
  - packages/accounting-engine/test/supplier-statements.test.ts
  - apps/api/src/supplier-statements/supplier-statements.service.ts
  - apps/api/test/supplier-statements.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/purchases/supplier-statements/[statementId]/page.tsx
  - apps/web/e2e/supplier-statements-flow.test.mjs
  - docs/SUPPLIER_STATEMENTS.md

### AP-012 — Payables aging

- Module: Accounts payable
- Status: **Tested**
- Notes: Same ageing service as receivables; purchases ageing reconciliation is checked by the demo seed.
- Evidence:
  - apps/api/src/ledgers/subledger.service.ts
  - apps/api/test/sales-purchases.e2e.test.ts
  - apps/api/src/seed/seed-demo.ts

### AP-013 — Vendor portals

- Module: Accounts payable
- Status: **Tested**
- Notes: Private link per vendor (t2tv_ token, SHA-256 stored, shown once; expiry or until revoked). Portal without sign-in: owed/due now by currency, posted bills and credits with due dates, TDS and status, payments with bank reference, issued purchase orders with amount still to invoice, statement. Vendor sends an invoice (number, date, total, PO, note) plus a PDF/image file (sniffed, 5 MB, once within an hour); duplicates by normalised number refused against waiting, recorded and existing bills. Purchases > Vendor invoices: record against a bill of the same vendor (file attached to the bill) or turn down with a reason the vendor sees. Append-only, audited. Not built: sign-in accounts, emailing links, auto-creating bills/reading PDFs (needs AI keys), bank detail changes via portal (deliberately).
- Evidence:
  - packages/accounting-engine/src/vendor-portal.ts
  - packages/accounting-engine/test/vendor-portal.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/vendor-portal/vendor-portal.service.ts
  - apps/api/src/vendor-portal/vendor-portal.controller.ts
  - apps/api/test/vendor-portal.e2e.test.ts
  - apps/web/src/app/vendor-portal/[token]/page.tsx
  - apps/web/src/app/api/vendor-portal/[...path]/route.ts
  - apps/web/src/components/vendor-portal/vendor-portal-card.tsx
  - apps/web/src/app/orgs/[orgId]/purchases/vendor-invoices/page.tsx
  - apps/web/e2e/vendor-portal-flow.test.mjs
  - docs/VENDOR_PORTAL.md

### AP-014 — Payment batches

- Module: Accounts payable
- Status: **Tested**
- Notes: Payment batches PB-0001: draft (bills, part payments) -> approved by someone other than the preparer (self-approval only when no one else can approve, flagged) -> bank file CSV (beneficiary, account, IFSC, amount, reference) -> payments recorded, one per vendor, settling the bills; cancel with a reason. A bill is in one open batch at most; approved batches are frozen by a trigger. Functional currency only; no direct bank API (H2H) upload yet.
- Evidence:
  - packages/accounting-engine/src/payment-batches.ts
  - packages/accounting-engine/test/payment-batches.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/payment-batches/payment-batches.service.ts
  - apps/api/test/payment-batches.e2e.test.ts
  - apps/web/e2e/payment-batches-flow.test.mjs
  - docs/PAYMENT_BATCHES.md
  - apps/web/src/app/orgs/[orgId]/purchases/payment-batches/[batchId]/page.tsx

### AP-015 — Purchase order matching

- Module: Accounts payable
- Status: **Tested**
- Notes: Purchase orders PO-0001: drafted with lines worked out by the bill rules (GST vendor state/place of supply), expected date (late flag), match mode two-way/three-way and price/quantity tolerances; issued then fixed (DB trigger on header and lines); close with reason (short close) or cancel when nothing received/billed; Make bill drafts a bill for what is left to bill; bill lines keep purchase_order_line_id through edits; two-way matching checks price and quantity ordered. Functional currency only.
- Evidence:
  - packages/accounting-engine/src/purchase-orders.ts
  - packages/accounting-engine/test/purchase-orders.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/purchase-orders/purchase-orders.service.ts
  - apps/api/src/purchase-orders/matching.ts
  - apps/api/test/purchase-orders.e2e.test.ts
  - apps/web/e2e/purchase-orders-flow.test.mjs
  - docs/PURCHASE_ORDERS_AND_MATCHING.md
  - apps/web/src/app/orgs/[orgId]/purchases/orders/[orderId]/page.tsx

### AP-016 — Goods receipt matching

- Module: Accounts payable
- Status: **Tested**
- Notes: Goods receipts GRN-0001 against issued three-way orders: date, delivery note, accepted and rejected quantity per line with note; over-receipt refused beyond the quantity tolerance; never edited or deleted (DB triggers), cancelled with a reason unless bills rely on the quantity. Does not move stock.
- Evidence:
  - packages/accounting-engine/src/purchase-orders.ts
  - packages/accounting-engine/test/purchase-orders.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/purchase-orders/purchase-orders.service.ts
  - apps/api/src/purchase-orders/matching.ts
  - apps/api/test/purchase-orders.e2e.test.ts
  - apps/web/e2e/purchase-orders-flow.test.mjs
  - docs/PURCHASE_ORDERS_AND_MATCHING.md
  - apps/web/src/app/orgs/[orgId]/purchases/orders/[orderId]/page.tsx

### AP-017 — Three-way matching

- Module: Accounts payable
- Status: **Tested**
- Notes: Three-way matching of bills against order and goods received: exceptions for price above order (+tolerance), more than ordered, more than received (+tolerance), lines not on the order, order closed/cancelled; several bill lines per order line add up with other non-void bills; posting refused (409 BILL_MATCH_EXCEPTION) until approvals.decide accepts the exact differences with a reason (fingerprinted, append-only, audit); Purchase order match panel on the bill page.
- Evidence:
  - packages/accounting-engine/src/purchase-orders.ts
  - packages/accounting-engine/test/purchase-orders.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/purchase-orders/purchase-orders.service.ts
  - apps/api/src/purchase-orders/matching.ts
  - apps/api/test/purchase-orders.e2e.test.ts
  - apps/web/e2e/purchase-orders-flow.test.mjs
  - docs/PURCHASE_ORDERS_AND_MATCHING.md
  - apps/web/src/app/orgs/[orgId]/purchases/orders/[orderId]/page.tsx

### AP-018 — Duplicate invoice detection

- Module: Accounts payable
- Status: **Tested**
- Notes: Per vendor, case-insensitive; enforced by a partial unique index as well as the service.
- Evidence:
  - apps/api/test/sales-purchases.e2e.test.ts › detects a vendor's invoice number entered twice
  - apps/web/e2e/sales-flow.test.mjs

### AP-019 — Supplier tax validation

- Module: Accounts payable
- Status: **Tested**
- Notes: Per active vendor: GSTIN and PAN validity and agreement, state, TDS without PAN, duplicate GSTIN/PAN across vendors, GST bills without GSTIN or under an older GSTIN, wrong tax head, plus GST portal checks recorded by people (append-only, audited) flagging cancelled/suspended/composition suppliers and the bills affected, stale checks and name differences. Not built: automatic GSP lookup (needs keys).
- Evidence:
  - packages/tax-engine/src/india/supplier-checks.ts
  - packages/tax-engine/test/supplier-checks.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/supplier-tax/supplier-tax.service.ts
  - apps/api/test/supplier-tax.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/purchases/supplier-tax/page.tsx
  - apps/web/src/components/supplier-tax/gstin-checks-card.tsx
  - apps/web/e2e/supplier-tax-flow.test.mjs
  - docs/SUPPLIER_TAX_CHECKS.md

### AP-020 — Expense classification

- Module: Accounts payable
- Status: **Tested**
- Notes: Bill lines suggest the expense account from the vendor's posted bills of the last two years, the kind of spending named in the description and words seen on earlier bill lines, with confidence and reasons; the person presses Use. Same rules as EXP-020. Only expense accounts are suggested (not inventory or asset lines).
- Evidence:
  - packages/accounting-engine/src/expense-categorization.ts
  - packages/accounting-engine/test/expense-categorization.test.ts
  - apps/api/src/expense-categorization/expense-categorization.service.ts
  - apps/api/test/expense-categorization.e2e.test.ts
  - apps/web/src/components/ledger/document-form.tsx
  - apps/web/e2e/expense-categorization-flow.test.mjs
  - docs/EXPENSE_CATEGORIZATION.md

### AP-021 — Vendor performance tracking

- Module: Accounts payable
- Status: **Tested**
- Notes: Scorecard per vendor and period from purchase orders, goods receipts, posted bills and vendor credits: on-time delivery (40), rejected goods by value (30), bills matched without accepted differences (20), team reviews (10), reweighted over what can be measured, grades A-D; overcharge above order price, spend and credits shown. Reviews 1-5 by aspect, optional PO, note needed at 1-2, append-only, withdrawn only by their author. Not built: external risk data.
- Evidence:
  - packages/accounting-engine/src/vendor-performance.ts
  - packages/accounting-engine/test/vendor-performance.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/vendor-performance/vendor-performance.service.ts
  - apps/api/test/vendor-performance.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/purchases/vendor-performance/page.tsx
  - apps/web/src/components/vendor-performance/performance-card.tsx
  - apps/web/e2e/vendor-performance-flow.test.mjs
  - docs/VENDOR_PERFORMANCE.md

### AP-022 — Payment reconciliation

- Module: Accounts payable
- Status: **Tested**
- Evidence:
  - apps/api/test/banking.e2e.test.ts › records a customer receipt from money in
  - apps/api/test/banking.e2e.test.ts › matching

### AP-023 — International payment preparation

- Module: Accounts payable
- Status: **Tested**
- Notes: Vendor bank abroad (IBAN mod-97, SWIFT country, ABA checksum, second-person verification); remittance per vendor and currency against posted foreign-currency bills with RBI purpose code, charges OUR/SHA/BEN and Form 15CA part A/B/C/D plus 15CB above Rs 5 lakh per vendor per financial year; approval by another person; CSV remittance instruction marks it sent; recorded at the bank's rate settling the bills. Purpose codes and 15CA rules not reviewed by a banker or CA. Not built: bank API/MT103, section 195 TDS, forwards.
- Evidence:
  - packages/accounting-engine/src/international-payments.ts
  - packages/accounting-engine/test/international-payments.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/international-payments/international-payments.service.ts
  - apps/api/test/international-payments.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/purchases/international-payments/page.tsx
  - apps/web/src/app/orgs/[orgId]/purchases/international-payments/[paymentId]/page.tsx
  - apps/web/src/components/purchases/vendor-bank-card.tsx
  - apps/web/e2e/international-payments-flow.test.mjs
  - docs/INTERNATIONAL_PAYMENTS.md

### AP-024 — Vendor risk monitoring

- Module: Accounts payable
- Status: **Tested**
- Notes: Risk per active vendor from bank details (shared account, changed/unverified), supplier tax problems, performance grade, share of purchases, new vendor growing fast, onboarding not approved and late payment; level = worst factor. Reviews (decision, note, next review date) append-only and audited; new factor, higher level or due date asks again. VENDOR_RISK alert check. Not built: outside credit/sanctions data, blocking orders on a stop decision.
- Evidence:
  - packages/accounting-engine/src/vendor-risk.ts
  - packages/accounting-engine/test/vendor-risk.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/vendor-risk/vendor-risk.service.ts
  - apps/api/test/vendor-risk.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/purchases/vendor-risk/page.tsx
  - apps/web/src/components/vendor-risk/risk-card.tsx
  - apps/web/e2e/vendor-risk-flow.test.mjs
  - docs/VENDOR_RISK.md

### AP-025 — Invoice document extraction

- Module: Accounts payable
- Status: **Tested**
- Notes: Bill reader: text read from the supplier's PDF (Flate, object streams, ToUnicode fonts, positioned text) or pasted text; deterministic parser finds supplier (by GSTIN or name), bill number, dates, currency, items (qty x rate = amount, HSN), taxes, rounding and total, with field sources and checks in words; suggests accounts and tax rate; reviewed in the bill form, saved with the PDF attached and the person's corrections audited. Scans and photos are refused in words (OCR / AI image reading not built).
- Evidence:
  - packages/accounting-engine/src/pdf-text.ts
  - packages/accounting-engine/src/bill-extraction.ts
  - packages/accounting-engine/test/bill-extraction.test.ts
  - apps/api/src/bill-reader/bill-reader.service.ts
  - apps/api/test/bill-reader.e2e.test.ts
  - apps/web/e2e/bill-reader-flow.test.mjs
  - docs/BILL_READER.md

### AP-026 — AI invoice coding

- Module: Accounts payable
- Status: **Tested**
- Notes: Code lines from history on a new bill: each line's expense account (same rules as AP-020), then the tax rate, department and project that more than half of the vendor's earlier posted lines on that account had (active ones only), with reasons. Fills blank fields only; the person reviews and saves. Deterministic, no AI model call; document extraction (AP-025) is separate.
- Evidence:
  - packages/accounting-engine/src/expense-categorization.ts
  - packages/accounting-engine/test/expense-categorization.test.ts
  - apps/api/src/expense-categorization/expense-categorization.service.ts
  - apps/api/test/expense-categorization.e2e.test.ts
  - apps/web/src/components/purchases/bill-coding.tsx
  - apps/web/e2e/expense-categorization-flow.test.mjs
  - docs/EXPENSE_CATEGORIZATION.md

### AP-027 — Supplier bank-detail change detection

- Module: Accounts payable
- Status: **Tested**
- Notes: Vendor bank details (account holder, number, IFSC) with an append-only masked change history; any change clears verification in the database; verification needs approvals.decide and someone other than the person who changed them (unless no one else can); batches with unverified or changed details cannot be approved, sent to the bank or paid.
- Evidence:
  - packages/accounting-engine/src/payment-batches.ts
  - packages/accounting-engine/test/payment-batches.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/payment-batches/payment-batches.service.ts
  - apps/api/test/payment-batches.e2e.test.ts
  - apps/web/e2e/payment-batches-flow.test.mjs
  - docs/PAYMENT_BATCHES.md
  - apps/web/src/components/purchases/vendor-bank-card.tsx

### AP-028 — Payment fraud indicators

- Module: Accounts payable
- Status: **Tested**
- Notes: Vendor payments in open batches and recorded in the last 90 days checked for warning signs: bank account shared with an employee or another vendor, bank details changed in the 30 days before (unverified is high), same amount paid within 7 days or the same bill in two open batches, new vendor, amount over 3x the usual, payment against no bill, the same person changing bank details and paying, near-identical vendor names, large round amounts. Deterministic, no outside data or AI model; account numbers never shown.
- Evidence:
  - packages/accounting-engine/src/payment-fraud.ts
  - packages/accounting-engine/test/payment-fraud.test.ts
  - apps/api/src/payment-fraud/payment-fraud.service.ts
  - apps/api/test/payment-fraud.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/purchases/payment-fraud/page.tsx
  - apps/web/e2e/payment-fraud-flow.test.mjs
  - docs/PAYMENT_FRAUD.md

### AP-029 — Dynamic discount recommendations

- Module: Accounts payable
- Status: **Tested**
- Notes: Dynamic early-payment discount suggestions: when the cash covers every bill, each bill due 10 or more days away gets a discount to ask for, worth the organisation's target annual return (default 12%, changeable) over the days paid early, rounded down; listed largest first with the amount to pay now. The vendor's agreement and the discount itself are recorded outside this page (vendor credit).
- Evidence:
  - packages/accounting-engine/src/payment-priorities.ts
  - packages/accounting-engine/test/payment-priorities.test.ts
  - apps/api/src/payment-priorities/payment-priorities.service.ts
  - apps/api/test/payment-priorities.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/purchases/payment-priorities/page.tsx
  - apps/web/e2e/payment-priorities-flow.test.mjs
  - docs/PAYMENT_PRIORITIES.md

### AP-030 — Intelligent payment prioritization

- Module: Accounts payable
- Status: **Tested**
- Notes: Open bills ranked against bank balances less a chosen buffer and less bills in open batches: score from urgency (50), vendor share of purchases (30) and bill age (20); past due or due within 7 days paid now by score while cash lasts, later bills set aside for their due date, the rest marked short; bills of vendors without verified bank details blocked; batched bills left alone. Deterministic; nothing paid or planned.
- Evidence:
  - packages/accounting-engine/src/payment-priorities.ts
  - packages/accounting-engine/test/payment-priorities.test.ts
  - apps/api/src/payment-priorities/payment-priorities.service.ts
  - apps/api/test/payment-priorities.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/purchases/payment-priorities/page.tsx
  - apps/web/e2e/payment-priorities-flow.test.mjs
  - docs/PAYMENT_PRIORITIES.md

### AP-031 — Invoice anomaly detection

- Module: Accounts payable
- Status: **Tested**
- Notes: Rule-based checks against the vendor's earlier bills and bank details, with reviews. Fixed thresholds; no AI explanation yet.
- Evidence:
  - packages/accounting-engine/src/bill-checks.ts + test/bill-checks.test.ts
  - apps/api/src/bill-checks; MongoDB collection bill_check_reviews
  - /v1/orgs/:orgId/purchases/bill-checks (+ /:documentId, /:documentId/review)
  - apps/api/test/bill-checks.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/purchases/bill-checks, bill page Unusual bill checks card
  - apps/web/e2e/bill-checks-flow.test.mjs
  - docs/BILL_CHECKS.md

### AP-032 — Contract compliance checks

- Module: Accounts payable
- Status: **Tested**
- Notes: Vendor contracts (vendor_contracts collection: term, payment terms, spend cap, items-only, price list by HSN/description; fixed terms, terminate with reason, audited). Posted bills checked against the contract covering their date: price above contract (excess x qty), over the spend cap, shorter payment terms, after the term with no other contract, item not on the list. Read-only checks. Not built: contract PDF extraction, blocking bills at entry.
- Evidence:
  - packages/accounting-engine/src/contract-compliance.ts
  - packages/accounting-engine/test/contract-compliance.test.ts
  - apps/api/src/vendor-contracts/vendor-contracts.service.ts
  - apps/api/test/vendor-contracts.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/purchases/vendor-contracts/page.tsx
  - apps/web/src/app/orgs/[orgId]/purchases/vendor-contracts/new/page.tsx
  - apps/web/src/app/orgs/[orgId]/purchases/vendor-contracts/[contractId]/page.tsx
  - apps/web/e2e/vendor-contracts-flow.test.mjs
  - docs/VENDOR_CONTRACTS.md

### AP-033 — Supplier negotiation assistance

- Module: Accounts payable
- Status: **Tested**
- Notes: Deterministic negotiation brief per vendor billed in the last 12 months: price rises (>=5%, saving = paid above first price), same HSN/description cheaper from another vendor (>=3%, saving on quantity bought), volume (+20% or 25% share), good payment record (ask +15 days or early-payment discount), C/D scorecard grade, caution when paying late or overdue. Read-only. Not built: AI-drafted negotiation emails, outside market prices.
- Evidence:
  - packages/accounting-engine/src/supplier-negotiation.ts
  - packages/accounting-engine/test/supplier-negotiation.test.ts
  - apps/api/src/supplier-negotiation/supplier-negotiation.service.ts
  - apps/api/test/supplier-negotiation.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/purchases/negotiation/page.tsx
  - apps/web/src/app/orgs/[orgId]/purchases/negotiation/[vendorId]/page.tsx
  - apps/web/e2e/supplier-negotiation-flow.test.mjs
  - docs/SUPPLIER_NEGOTIATION.md

### AP-034 — Predictive payment scheduling

- Module: Accounts payable
- Status: **Tested**
- Notes: A suggested payment date for each open bill over 30/60/90 days from the bank balances and the predicted customer receipts (AR-033), keeping a chosen balance every day: overdue first, then by due date and priority score (AP-030); a bill waits for receipts when paying it on time would breach the balance, or is shown as not covered. Unverified vendors and bills in batches are listed, not dated. Dates can be applied as AP-007 payment plans (audited). Deterministic; open invoices are the only receipts forecast.
- Evidence:
  - packages/accounting-engine/src/predictive-payments.ts
  - packages/accounting-engine/test/predictive-payments.test.ts
  - apps/api/src/payment-priorities/predictive-payments.service.ts
  - apps/api/test/predictive-payments.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/purchases/payment-schedule/predicted/page.tsx
  - apps/web/e2e/predicted-payments-flow.test.mjs
  - docs/PREDICTIVE_PAYMENTS.md

### AP-035 — Automated exception investigation

- Module: Accounts payable
- Status: **Tested**
- Notes: Draft bills held by purchase-order match exceptions (AP-017), each difference investigated against the order, goods received and the vendor's bills of the last year: goods not received yet vs billed beyond delivery, likely duplicate (same order line, quantity and price, or same vendor invoice number) vs over-billing, vendor price rise seen on posted bills since the order vs price error, unlinked line, extra charge, closed order. Next step, amount at stake, and accepting confirmed differences from the page. Rule-based and explained; no AI model.
- Evidence:
  - packages/accounting-engine/src/bill-exceptions.ts
  - packages/accounting-engine/test/bill-exceptions.test.ts
  - apps/api/src/purchase-orders/bill-exceptions.service.ts
  - apps/api/test/bill-exceptions.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/purchases/bill-exceptions/page.tsx
  - apps/web/e2e/bill-exceptions-flow.test.mjs
  - docs/BILL_EXCEPTIONS.md

### AP-036 — AI may prepare payments but must never execute unauthorized fund transfers

- Module: Accounts payable
- Status: **Tested**
- Notes: The copilot can list bills to pay and propose a draft supplier payment batch (sensitive, confirmed twice by the member). Confirming only prepares a draft as that member; it is always approved by someone other than the member who accepted it, even where self-approval is otherwise allowed. Approving, the bank file, recording payments, transfers and bank-detail changes can never be assistant actions (startup check and database kind check). Positive and negative cases tested in API and browser.
- Evidence:
  - apps/api/src/copilot/copilot.actions.ts
  - apps/api/src/copilot/copilot.tools.ts
  - apps/api/src/payment-batches/payment-batches.service.ts
  - apps/api/test/ai-payment-guard.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/purchases/payment-batches/[batchId]/page.tsx
  - apps/web/e2e/ai-payment-guard-flow.test.mjs
  - docs/AI_PAYMENT_GUARD.md

### BANK-001 — Multiple bank account management

- Module: Banking and reconciliation
- Status: **Tested**
- Notes: Bank and cash accounts are ledger accounts (subtype BANK/CASH).
- Evidence:
  - apps/api/test/banking.e2e.test.ts › lists bank and cash accounts
  - apps/web/src/components/banking/accounts-page.tsx

### BANK-002 — Bank statement import

- Module: Banking and reconciliation
- Status: **Tested**
- Evidence:
  - apps/api/test/banking.e2e.test.ts › statement import
  - packages/accounting-engine/test/bank.test.ts
  - apps/web/e2e/banking-flow.test.mjs

### BANK-003 — CSV, OFX, QIF and applicable banking formats

- Module: Banking and reconciliation
- Status: **Tested**
- Notes: CSV (mapped columns, five date formats, comma/semicolon/tab, optional running balance), OFX/QFX 1.x and 2.x, QIF and MT940, recognised from the content; MT940 opening + lines checked against the closing balance. Not covered: PDF, CAMT.053, Excel.
- Evidence:
  - packages/accounting-engine/src/bank-formats.ts
  - packages/accounting-engine/test/bank-formats.test.ts
  - packages/accounting-engine/test/bank.test.ts
  - apps/api/test/bank-file-formats.e2e.test.ts
  - apps/web/e2e/bank-formats-flow.test.mjs
  - apps/web/src/components/banking/import-page.tsx
  - docs/STATEMENT_FORMATS.md

### BANK-004 — Bank feed integration framework

- Module: Banking and reconciliation
- Status: **Tested**
- Notes: Token-authenticated feed per bank account: a sender posts JSON transactions (deduplicated by its own id) or OFX/QIF/MT940 files (deduplicated like uploads). Deliveries are recorded with reasons for refusals; lines on or before the last reconciliation are refused; health shows late or failing feeds. No built-in connection to a particular bank or aggregator.
- Evidence:
  - packages/accounting-engine/src/bank-feeds.ts
  - packages/accounting-engine/test/bank-feeds.test.ts
  - apps/api/src/bank-feeds/bank-feeds.service.ts
  - apps/api/test/bank-feeds.e2e.test.ts
  - apps/web/e2e/bank-feeds-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/banking/feeds/page.tsx
  - docs/BANK_FEEDS.md

### BANK-005 — Bank reconciliation

- Module: Banking and reconciliation
- Status: **Tested**
- Evidence:
  - apps/api/test/banking.e2e.test.ts › reconciliation
  - apps/web/e2e/banking-flow.test.mjs

### BANK-006 — Transaction matching

- Module: Banking and reconciliation
- Status: **Tested**
- Evidence:
  - apps/api/test/banking.e2e.test.ts › matching
  - packages/accounting-engine/test/bank.test.ts
  - apps/web/e2e/banking-flow.test.mjs

### BANK-007 — Transfer detection

- Module: Banking and reconciliation
- Status: **Tested**
- Notes: Same amount out/in across own accounts within 3 days; recorded as one entry matched to both statement lines. Same-currency accounts.
- Evidence:
  - packages/accounting-engine/src/bank-transfers.ts + test/bank-transfers.test.ts
  - apps/api/src/banking/banking.service.ts transferSuggestions/recordTransfer; GET banking/transfers/suggestions, POST banking/transfers
  - apps/api/test/bank-transfers.e2e.test.ts
  - apps/web/src/components/banking/accounts-page.tsx Transfers between your accounts
  - apps/web/e2e/bank-transfers-flow.test.mjs
  - docs/BANK_TRANSFERS.md

### BANK-008 — Deposit matching

- Module: Banking and reconciliation
- Status: **Tested**
- Evidence:
  - apps/api/test/banking.e2e.test.ts › suggests and auto-matches only unambiguous pairs
  - apps/api/test/banking.e2e.test.ts › records a customer receipt from money in

### BANK-009 — Payment matching

- Module: Banking and reconciliation
- Status: **Tested**
- Notes: Vendor payments from money-out lines share the tested receipt path.
- Evidence:
  - apps/api/test/banking.e2e.test.ts › matches a ledger line to only one statement line
  - apps/api/test/banking.e2e.test.ts › records a customer receipt from money in

### BANK-010 — Bank charges

- Module: Banking and reconciliation
- Status: **Tested**
- Evidence:
  - apps/api/test/banking.e2e.test.ts › books bank charges
  - apps/web/e2e/banking-flow.test.mjs

### BANK-011 — Interest accounting

- Module: Banking and reconciliation
- Status: **Tested**
- Notes: Interest on loans is worked out per installment and posted to the interest expense account. Interest earned on fixed deposits is worked out from the rate and compounding, accrued to dates the user chooses (one deposit or all at once), and settled on closing with tax deducted at source. Not built: interest on savings or current account balances (recorded from the bank statement).
- Evidence:
  - packages/accounting-engine/src/loans.ts
  - packages/accounting-engine/test/loans.test.ts
  - apps/api/src/loans/loans.service.ts
  - apps/api/test/loans.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/loans
  - apps/web/e2e/loans-flow.test.mjs
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - docs/LOANS_AND_TREASURY.md
  - packages/accounting-engine/src/deposits.ts
  - packages/accounting-engine/test/deposits.test.ts
  - apps/api/src/deposits/deposits.service.ts
  - apps/api/test/deposits.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/deposits
  - apps/web/e2e/deposits-flow.test.mjs

### BANK-012 — Foreign exchange accounting

- Module: Banking and reconciliation
- Status: **Tested**
- Notes: Receipts and payments in a foreign currency into any bank account, realised gains and losses on settlement, period-end revaluation of foreign balances, and bank accounts kept in another currency: statements imported, matched, booked and reconciled in that currency while the books carry the functional amount. Not built: one-entry currency exchange between two accounts, AI suggestions on foreign accounts.
- Evidence:
  - packages/accounting-engine/src/fx-documents.ts
  - packages/accounting-engine/test/fx-documents.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/ledgers/documents.service.ts
  - apps/api/src/ledgers/subledger.service.ts
  - apps/api/test/fx-documents.e2e.test.ts
  - apps/web/src/components/ledger/currency-rate.tsx
  - apps/web/e2e/fx-documents-flow.test.mjs
  - docs/MULTI_CURRENCY.md
  - apps/api/src/fx/fx.service.ts
  - apps/api/src/banking/banking.service.ts
  - apps/api/test/fx-bank-statements.e2e.test.ts
  - apps/web/e2e/fx-bank-statement-flow.test.mjs

### BANK-013 — Unreconciled transaction reporting

- Module: Banking and reconciliation
- Status: **Tested**
- Notes: Uncleared ledger items and unmatched statement lines are listed on the reconciliation screen.
- Evidence:
  - apps/api/test/banking.e2e.test.ts › previews the figures and explains why it does not reconcile yet
  - apps/web/src/components/banking/reconcile-page.tsx

### BANK-014 — Bank balance monitoring

- Module: Banking and reconciliation
- Status: **Tested**
- Notes: Alert rule BANK_ACCOUNT_WATCH: overdrawn (critical), below a set minimum, or not reconciled for more than N days; thresholds in Alerts settings. Balances are ledger balances: no live bank feed.
- Evidence:
  - packages/accounting-engine/src/bank-watch.ts
  - packages/accounting-engine/test/bank-watch.test.ts
  - apps/api/test/bank-watch.e2e.test.ts › flags an overdrawn account and one never reconciled
  - apps/api/test/bank-watch.e2e.test.ts › warns below the minimum, and clears when fixed or the limit is raised
  - apps/web/src/components/banking/accounts-page.tsx
  - docs/ALERTS_AND_LEAKAGE.md

### BANK-015 — Reconciliation audit history

- Module: Banking and reconciliation
- Status: **Tested**
- Notes: Reconciliations are never deleted; undo keeps the record and reason; every step is in the audit trail.
- Evidence:
  - apps/api/test/banking.e2e.test.ts › only owners and admins undo a reconciliation, which keeps its record

### BANK-016 — Intelligent transaction classification

- Module: Banking and reconciliation
- Status: **Integration pending**
- Notes: Bank lines are classified by the AI model into a match, a receipt or payment for a contact, or an entry to an account from the chart, using how a person booked the last 15 bank lines as examples. Suggestions only; a person accepts each. Waiting on ANTHROPIC_API_KEY for a live check.
- Evidence:
  - packages/accounting-engine/src/bank-ai.ts
  - packages/accounting-engine/test/bank-ai.test.ts
  - apps/api/src/bank-ai/bank-ai.service.ts
  - apps/api/test/bank-ai.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/banking/[accountId]/ai/page.tsx
  - apps/web/e2e/bank-ai-flow.test.mjs
  - docs/AI_RECONCILIATION.md

### BANK-017 — Adaptive matching suggestions

- Module: Banking and reconciliation
- Status: **Tested**
- Notes: Suggestions learn from past matches on the account: a statement line that shares name words with lines matched before ranks the same contact (payment) or account (other side of the entry) first and says so; an undone match counts against it. Shown under What matching learned. No AI; same amount and the 14-day window still apply.
- Evidence:
  - packages/accounting-engine/test/bank.test.ts
  - apps/api/test/banking.e2e.test.ts › prefers the account similar lines were matched to, and says why
  - apps/api/test/banking.e2e.test.ts › counts an undone match against the account, so the date decides again
  - apps/web/e2e/bank-match-learning-flow.test.mjs

### BANK-018 — Duplicate transaction detection

- Module: Banking and reconciliation
- Status: **Tested**
- Notes: Detects lines imported before (fingerprint per account). Does not yet flag duplicate transactions inside the books.
- Evidence:
  - apps/api/test/banking.e2e.test.ts › previews without storing, then imports, and skips lines already imported
  - packages/accounting-engine/test/bank.test.ts
  - apps/web/e2e/banking-flow.test.mjs

### BANK-019 — Suspicious transaction monitoring

- Module: Banking and reconciliation
- Status: **Tested**
- Notes: Warning signs on imported statement lines against the year before on the account: possible duplicates (same amount and narration within 3 days), 3+ movements within 7 days just under a threshold, money out within 2 days of a large credit of almost the same amount (high); over 3x the largest 90-day movement, 1 lakh+ to a narration unseen for 180 days, money out over 14 days unmatched (medium); large round amounts (low). Deterministic; statements only (no live bank feed).
- Evidence:
  - packages/accounting-engine/src/bank-activity.ts
  - packages/accounting-engine/test/bank-activity.test.ts
  - apps/api/src/bank-activity/bank-activity.service.ts
  - apps/api/test/bank-activity.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/banking/unusual-activity/page.tsx
  - apps/web/e2e/unusual-bank-activity-flow.test.mjs
  - docs/BANK_ACTIVITY.md

### BANK-020 — Reconciliation exception analysis

- Module: Banking and reconciliation
- Status: **Tested**
- Notes: Per active bank account, unmatched statement lines and entries grouped into explained exceptions with a suggested action: amounts that differ by up to 2% within 7 days, splits (one item = 2-3 on the other side), reversals (in and out within 7 days), bank charges or interest by narration, not in the books, in transit (within 7 days of the latest statement line), stale (over 30 days before it) and outstanding; ageing buckets. Deterministic; read-only; statements only (no live bank feed).
- Evidence:
  - packages/accounting-engine/src/reconciliation-exceptions.ts
  - packages/accounting-engine/test/reconciliation-exceptions.test.ts
  - apps/api/src/bank-activity/reconciliation-exceptions.service.ts
  - apps/api/test/reconciliation-exceptions.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/banking/reconciliation-exceptions/page.tsx
  - apps/web/e2e/reconciliation-exceptions-flow.test.mjs
  - docs/RECONCILIATION_EXCEPTIONS.md

### BANK-021 — Missing transaction identification

- Module: Banking and reconciliation
- Status: **Tested**
- Notes: Line-level: with a running balance column, each imported line is checked against the balance before it; breaks show the rows, dates and missing amount on preview and are kept with the import. Reconciliation also flags lines that do not add up to the statement balance. Gaps between separate files are not chained.
- Evidence:
  - packages/accounting-engine/src/bank.ts › balanceBreaks
  - packages/accounting-engine/test/balance-breaks.test.ts
  - apps/api/test/statement-gaps.e2e.test.ts
  - apps/web/e2e/banking-flow.test.mjs
  - docs/STATEMENT_GAPS.md

### BANK-022 — Cash movement forecasting

- Module: Banking and reconciliation
- Status: **Tested**
- Notes: Each bank account's balance week by week for 30/60/90 days from its imported statements: movements that repeat (same narration and direction, 3+, weekly/monthly/quarterly, within 25% of the median) projected from when last seen, the average week of the other movements of the last 13 weeks with a 25th-75th percentile range, starting from the book balance; lowest week-end balance. Deterministic; statements only (no live bank feed).
- Evidence:
  - packages/accounting-engine/src/cash-movements.ts
  - packages/accounting-engine/test/cash-movements.test.ts
  - apps/api/src/bank-activity/cash-movements.service.ts
  - apps/api/test/cash-movements.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/banking/cash-movements/page.tsx
  - apps/web/e2e/cash-movements-flow.test.mjs
  - docs/BANK_CASH_FORECAST.md

### BANK-023 — Unusual bank activity alerts

- Module: Banking and reconciliation
- Status: **Tested**
- Notes: Alert check UNUSUAL_BANK_ACTIVITY (look-back 7-90 days, threshold setting): a critical alert per statement line with a high sign, a warning for a medium sign, with the line's facts and links; clears by itself once the line is matched or excluded.
- Evidence:
  - packages/accounting-engine/src/bank-activity.ts
  - packages/accounting-engine/test/bank-activity.test.ts
  - apps/api/src/bank-activity/bank-activity.service.ts
  - apps/api/test/bank-activity.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/banking/unusual-activity/page.tsx
  - apps/web/e2e/unusual-bank-activity-flow.test.mjs
  - docs/BANK_ACTIVITY.md
  - packages/accounting-engine/src/alerts.ts
  - apps/api/src/alerts/alerts.service.ts

### BANK-024 — Provide a dedicated banking reconciliation workspace

- Module: Banking and reconciliation
- Status: **Tested**
- Evidence:
  - apps/web/src/components/banking
  - apps/web/e2e/banking-flow.test.mjs

### TAX-001 — Create a modular, jurisdiction-aware taxation architecture

- Module: Global taxation engine
- Status: **Implementing**
- Notes: India GST is the first jurisdiction module; VAT/GST returns for the UK, Singapore, Australia, Canada, the UAE and Germany sit behind a common return layer (TAX-041), US sales tax and information returns (TAX-028/029) have their own modules, and withholding covers India TDS/TCS and the UK Construction Industry Scheme (TAX-037). Each country's capabilities are listed in the country module.
- Evidence:
  - packages/tax-engine (pure rules, no framework)
  - TaxRate.kind SIMPLE | GST; TaxSplitter hook in packages/accounting-engine computeDocument

### TAX-002 — Do not hard-code global tax rates

- Module: Global taxation engine
- Status: **Tested**
- Notes: Rates are tenant-configured; no statutory rates are hard-coded.
- Evidence:
  - apps/api/src/tax-rates
  - apps/web/e2e/sales-flow.test.mjs

### TAX-003 — Use effective-dated, version-controlled rules

- Module: Global taxation engine
- Status: **Tested**
- Notes: Tax rates are effective-dated and version-controlled: original rate = version 1, later versions with effective date, reason and who (tax_rate_versions, append-only). Documents use the rate in force on their issue date (incl. GST split), expense claim lines on the line date; list shows rate today and next change. Versions only in date order, never behind posted documents/approved claims; scheduled versions withdrawable with reason before they take effect. Audited. Not built: central rate publishing, dated withholding section versions beyond validFrom, date-aware line-editor previews.
- Evidence:
  - packages/accounting-engine/src/tax-rate-versions.ts
  - packages/accounting-engine/test/tax-rate-versions.test.ts
  - apps/api/src/tax-rates/tax-rate-versions.service.ts
  - apps/api/test/tax-rate-versions.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/settings/tax-rates/[taxRateId]/page.tsx
  - apps/web/e2e/tax-rate-versions-flow.test.mjs
  - docs/TAX_RATE_VERSIONS.md

### TAX-004 — Each country module must include its supported rules, limitations, sources, test cases and maintenance requirements

- Module: Global taxation engine
- Status: **Tested**
- Notes: Every country module lists nine areas with status and notes, its limitations, sources (tax authority pages), review date and maintenance steps; tests check each module has them. India GST documents its rules and tests in depth.
- Evidence:
  - packages/accounting-engine/src/countries.ts
  - packages/accounting-engine/test/countries.test.ts
  - apps/api/src/country-modules/country-modules.service.ts
  - apps/api/test/country-modules.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/settings/country-module/page.tsx
  - apps/web/e2e/country-modules-flow.test.mjs
  - docs/COUNTRY_MODULES.md
  - docs/TAX_ENGINE_INDIA_GST.md

### TAX-005 — GST

- Module: Global taxation engine
- Status: **Tested**
- Notes: Registration (GSTIN format + check character), GST rates with categories (taxable, nil-rated, exempt, non-GST), place of supply on every GST document. GSTINs are not verified against the GST portal.
- Evidence:
  - packages/tax-engine/test
  - apps/api/test/gst.e2e.test.ts
  - apps/web/e2e/tax-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/settings/gst

### TAX-006 — CGST

- Module: Global taxation engine
- Status: **Tested**
- Notes: Intra-state supplies: half the rate, rounded on its own, posted to Output/Input CGST.
- Evidence:
  - packages/tax-engine/test/gst.test.ts
  - apps/api/test/gst.e2e.test.ts
  - packages/tax-engine/src/india

### TAX-007 — SGST

- Module: Global taxation engine
- Status: **Tested**
- Notes: Intra-state supplies in states: posted to Output/Input SGST/UTGST.
- Evidence:
  - packages/tax-engine/test/gst.test.ts
  - apps/api/test/gst.e2e.test.ts
  - packages/tax-engine/src/india

### TAX-008 — IGST

- Module: Global taxation engine
- Status: **Tested**
- Notes: Inter-state supplies and exports (with payment of IGST): full rate to Output/Input IGST.
- Evidence:
  - packages/tax-engine/test/gst.test.ts
  - apps/api/test/gst.e2e.test.ts
  - packages/tax-engine/src/india

### TAX-009 — UTGST

- Module: Global taxation engine
- Status: **Tested**
- Notes: Charged instead of SGST in union territories without a legislature (04, 26, 31, 35, 38, 97); shares the SGST/UTGST account.
- Evidence:
  - packages/tax-engine/test/gst.test.ts
  - apps/api/test/gst.e2e.test.ts
  - packages/tax-engine/src/india

### TAX-010 — GST invoicing

- Module: Global taxation engine
- Status: **Tested**
- Notes: Invoices, credit notes, bills and vendor credits carry place of supply, supplier state, buyer/supplier GSTIN and tax by head; posted GST facts are immutable (DB trigger). Bills and vendor credits can be under reverse charge (the vendor is owed the amount without GST; the tax posts as output liability and input credit), including import of services from a vendor outside India (IGST). No PDF tax invoice layout or e-invoice IRN yet.
- Evidence:
  - apps/api/test/gst.e2e.test.ts
  - apps/web/e2e/tax-flow.test.mjs
  - apps/web/src/components/ledger/document-form.tsx
  - apps/web/e2e/withholding-flow.test.mjs

### TAX-011 — HSN/SAC

- Module: Global taxation engine
- Status: **Tested**
- Notes: 4, 6 or 8 digits, required on every GST line except non-GST. No HSN master or rate lookup; units of measure (UQC) are not tracked.
- Evidence:
  - apps/api/test/gst.e2e.test.ts
  - apps/web/e2e/tax-flow.test.mjs

### TAX-012 — Input tax credit

- Module: Global taxation engine
- Status: **Tested**
- Notes: ITC from bills less vendor credits, including reverse-charge tax and import of services (GSTR-3B 4(A)(2), 4(A)(3), 4(A)(5)), set off per CGST Act s.49/49A and rule 88A; reverse-charge tax is paid in cash (s.49(4)). Blocked credits (s.17(5)), reversals, ITC brought forward and GSTR-2B matching are not modelled.
- Evidence:
  - packages/tax-engine/test/returns.test.ts
  - apps/api/test/gst.e2e.test.ts

### TAX-013 — GST reconciliation

- Module: Global taxation engine
- Status: **Tested**
- Notes: GSTR-3B compares document totals with the movement on the six GST ledger accounts. Reconciliation with GSTR-2B is not built.
- Evidence:
  - apps/api/test/gst.e2e.test.ts › flags a manual journal on a GST account as a ledger difference
  - apps/web/src/app/orgs/[orgId]/tax/gst-returns

### TAX-014 — GSTR-related reporting

- Module: Global taxation engine
- Status: **Tested**
- Notes: GSTR-1 (B2B, B2CL, exports, B2CS, CDNR/CDNUR, nil/exempt, HSN B2B/B2C, documents issued) and GSTR-3B (3.1, 3.2, 4, 5, 6.1) working papers. Not the GSTN JSON format; nothing is filed.
- Evidence:
  - packages/tax-engine/test/returns.test.ts
  - apps/api/test/gst.e2e.test.ts
  - apps/web/e2e/tax-flow.test.mjs

### TAX-015 — E-invoicing

- Module: Global taxation engine
- Status: **Tested**
- Notes: India e-invoicing for B2B invoices and credit notes: INV-01 (schema 1.1) JSON for the IRP, single and bulk; import of the IRP response checked against the document (IRN, seller, buyer, number, type, date, total) with optional RS256 signature check against a user-supplied IRP key; signed QR code drawn; 30-day reporting limit for AATO of Rs 10 crore and above; IRN cancellation recorded within 24 hours; a document with a live IRN cannot be voided (API and trigger). No direct IRP/GSP connection, exports, SEZ, debit notes, B2C QR or e-way bills; see docs/E_INVOICING_INDIA.md.
- Evidence:
  - packages/tax-engine/src/india/einvoice.ts
  - packages/tax-engine/test/einvoice.test.ts
  - apps/api/src/e-invoicing
  - apps/api/test/e-invoicing.e2e.test.ts
  - apps/web/e2e/e-invoicing-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/tax/e-invoices
  - apps/web/src/components/e-invoice.tsx

### TAX-016 — E-way bill workflows

- Module: Global taxation engine
- Status: **Tested**
- Notes: India e-way bills for outward supplies on tax invoices: which invoices need one (goods value with GST over Rs 50,000 or a state's own intra-state threshold; services and exempt goods left out; 180-day document limit), the portal's bulk JSON with Part B, validity under Rule 138(10), recording the number, vehicle changes kept in order, cancellation within 24 hours, and no void with a live e-way bill (API and trigger). No portal/GSP connection, exports, inward or job-work movements, extensions or consolidated bills; see docs/E_WAY_BILLS_INDIA.md.
- Evidence:
  - packages/tax-engine/src/india/ewaybill.ts
  - packages/tax-engine/test/ewaybill.test.ts
  - apps/api/src/e-way-bills
  - apps/api/test/e-way-bills.e2e.test.ts
  - apps/web/e2e/e-way-bills-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/tax/e-way-bills
  - apps/web/src/components/e-way-bill.tsx

### TAX-017 — TDS

- Module: Global taxation engine
- Status: **Tested**
- Notes: Income-tax Act 2025 s.393(1) templates (contractors, technical and professional fees, commission, rent, purchase of goods) or tenant-defined sections; single-document and aggregate thresholds per tax year or month, whole-amount catch-up or excess-only; PAN-based rates (individual/HUF, no-PAN). TDS on bills is worked out on the amount before GST, previewed in the form, posted to TDS payable and cuts what the vendor is owed. Register by quarter, challans (Dr TDS payable, Cr bank, optional interest) with void, and a ledger check. No lower-deduction certificates, no TDS on vendor credits or advances, no Form 26Q/140 file and nothing is filed.
- Evidence:
  - packages/tax-engine/src/india/withholding.ts
  - packages/tax-engine/test/withholding.test.ts
  - apps/api/test/withholding.e2e.test.ts
  - apps/web/e2e/withholding-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/tax/tds-tcs
  - apps/web/src/app/orgs/[orgId]/settings/tds-tcs

### TAX-018 — TCS

- Module: Global taxation engine
- Status: **Tested**
- Notes: Tenant-defined TCS sections on invoices, worked out on the invoice value including GST and added to what the customer pays (TCS payable). Same register, challans and ledger check as TDS. No built-in TCS templates, no TCS on receipts, no Form 27EQ file.
- Evidence:
  - packages/tax-engine/test/withholding.test.ts
  - apps/api/test/withholding.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/tax/tds-tcs

### TAX-019 — Income tax preparation support

- Module: Global taxation engine
- Status: **Tested**
- Notes: Computation of total income for a financial year (India): book profit before tax excluding income tax expense, add back book depreciation, deduct section 32 depreciation entered by the preparer, 40A(3) cash payments from the tax audit working, preparer adjustments with sections, brought forward business loss set-off and carry forward; tax on income rounded under 288A, credits from the advance tax plan's TDS and advance tax accounts; saved per year, finalised (immutable) with later-posting note. Not built: MAT, other heads, Chapter VI-A, 234A-C interest, ITR filing.
- Evidence:
  - packages/tax-engine/src/india/income-computation.ts
  - packages/tax-engine/test/income-computation.test.ts
  - apps/api/src/income-tax/income-tax.service.ts
  - apps/api/test/income-tax.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/tax/income-computation/page.tsx
  - apps/web/e2e/income-tax-computation-flow.test.mjs
  - docs/INCOME_TAX_COMPUTATION.md

### TAX-020 — Corporate tax support

- Module: Global taxation engine
- Status: **Tested**
- Notes: Corporate tax on the computation: 22% (115BAA), 25% (turnover up to 400 crore), 30% companies and firms with surcharge, marginal relief and 4% cess, less TDS, advance tax and other tax paid, giving self-assessment tax or refund. Not built: MAT (115JB), dividend/buyback tax, 234A-C interest.
- Evidence:
  - packages/tax-engine/src/india/income-computation.ts
  - packages/tax-engine/test/income-computation.test.ts
  - apps/api/src/income-tax/income-tax.service.ts
  - apps/api/test/income-tax.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/tax/income-computation/page.tsx
  - apps/web/e2e/income-tax-computation-flow.test.mjs
  - docs/INCOME_TAX_COMPUTATION.md

### TAX-021 — Advance tax calculations

- Module: Global taxation engine
- Status: **Tested**
- Notes: Year's tax for companies, firms and LLPs from book profit (annualised) or an estimate plus adjustments, with surcharge, marginal relief and cess; TDS credits and payments from chosen accounts; four instalments with what was due and paid. Not individuals, presumptive income, MAT or interest on short instalments. Rates not yet reviewed by a tax professional.
- Evidence:
  - packages/tax-engine/src/india/advance-tax.ts
  - packages/tax-engine/test/advance-tax.test.ts
  - apps/api/test/advance-tax.e2e.test.ts › works out the tax, credits and instalments from a saved plan
  - apps/web/e2e/advance-tax-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/tax/advance-tax/page.tsx
  - docs/ADVANCE_TAX.md

### TAX-022 — Tax payment tracking

- Module: Global taxation engine
- Status: **Tested**
- Notes: TDS and TCS challans are recorded with due dates (7th of the next month, 30 April for March) and overdue amounts. GST payments settle a month from the books: input tax credit set off in the CGST Act's order (s.49, 49A, rule 88A), reverse-charge tax in cash, and the rest paid by PMT-06 challan (CPIN, CIN) posted as one journal and shown on the month's GSTR-3B in the compliance calendar. Advance tax payments are the debits to the advance tax account on the advance tax page (TAX-021). Not covered: cess, and the electronic cash and credit ledgers as separate balances.
- Evidence:
  - apps/api/src/withholding/withholding.service.ts
  - apps/api/src/gst/gst-payments.service.ts
  - packages/tax-engine/src/india/gst-setoff.ts
  - packages/tax-engine/test/gst-setoff.test.ts
  - apps/api/test/gst-payments.e2e.test.ts
  - apps/api/test/compliance.e2e.test.ts
  - apps/api/test/withholding.e2e.test.ts
  - apps/web/e2e/gst-payments-flow.test.mjs
  - apps/web/e2e/withholding-flow.test.mjs

### TAX-023 — Statutory deadline calendars

- Module: Global taxation engine
- Status: **Tested**
- Notes: India compliance calendar: GST (monthly or QRMP, GSTR-9), TDS/TCS deposits and quarterly statements (Forms 138/140/143), PF, ESI, Maharashtra PT and advance tax, from the organisation set-up. Payments are settled by records in the books; returns are marked filed with the acknowledgement (void-only records). No holiday shifts or notified extensions; see docs/COMPLIANCE_CALENDAR_INDIA.md.
- Evidence:
  - packages/tax-engine/src/india/calendar.ts
  - packages/tax-engine/test/calendar.test.ts
  - apps/api/test/compliance.e2e.test.ts
  - apps/web/e2e/compliance-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/tax/compliance

### TAX-024 — Tax notices

- Module: Global taxation engine
- Status: **Tested**
- Notes: Notice register with deadlines, files, history and outcomes. Not yet in the compliance calendar; no reminders.
- Evidence:
  - packages/accounting-engine/src/tax-notices.ts + test/tax-notices.test.ts
  - apps/api/src/tax-notices; MongoDB collections tax_notices, tax_notice_files
  - /v1/orgs/:orgId/tax-notices (+ respond, close, reopen, notes, files)
  - apps/api/test/tax-notices.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/tax/notices
  - apps/web/e2e/tax-notices-flow.test.mjs
  - docs/TAX_NOTICES.md

### TAX-025 — Compliance document management

- Module: Global taxation engine
- Status: **Tested**
- Notes: Compliance document records (acknowledgement, challan, return copy, working, registration, notice, other) linked to compliance-calendar obligations from the last year/next 30 days, files as COMPLIANCE_DOCUMENT attachments, keep-until date (end of 8th FY after the period; registrations while registered), void with reason (never deleted), and a missing-documents list: filed returns without acknowledgement and made payments without challan (with a file). India only. Not built: portal download, older periods, retention reminders.
- Evidence:
  - packages/tax-engine/src/india/compliance-documents.ts
  - packages/tax-engine/test/compliance-documents.test.ts
  - apps/api/src/compliance-documents/compliance-documents.service.ts
  - apps/api/test/compliance-documents.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/tax/compliance-documents/page.tsx
  - apps/web/e2e/compliance-documents-flow.test.mjs
  - docs/COMPLIANCE_DOCUMENTS.md

### TAX-026 — Tax audit support

- Module: Global taxation engine
- Status: **Tested**
- Notes: Form 3CD working papers for a financial year (India): 44AB(a) applicability with the 5% cash test, 40A(3) cash payments over 10,000 per person per day, 269ST cash receipts of 2 lakh or more, TDS late deposits with 201(1A) interest from the TDS register, clause 44 spending by supplier GST registration. Read-only, no AI. Not built: transporter limit/rule 6DD, 43B, 269SS/T, composition split, filing.
- Evidence:
  - packages/tax-engine/src/india/tax-audit.ts
  - packages/tax-engine/test/tax-audit.test.ts
  - apps/api/src/tax-audit/tax-audit.service.ts
  - apps/api/test/tax-audit.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/tax/tax-audit/page.tsx
  - apps/web/e2e/tax-audit-flow.test.mjs
  - docs/TAX_AUDIT.md

### TAX-027 — External government submission must be implemented only through approved and authorized integrations

- Module: Global taxation engine
- Status: **Implementing**
- Notes: Followed by design: Talk2Tax submits nothing to a government system. E-invoice JSON is uploaded by the user to the IRP and the IRP's response is imported; GST returns and TDS statements are marked filed by hand. An approved GSP/ASP integration is not built.
- Evidence:
  - docs/E_INVOICING_INDIA.md
  - docs/COMPLIANCE_CALENDAR_INDIA.md
  - apps/api/src/e-invoicing/e-invoicing.service.ts

### TAX-028 — US sales tax

- Module: Global taxation engine
- Status: **Tested**
- Notes: State permits with the rate charged, economic nexus by state against each state's threshold (this year and last), sales tax by state for a filing period and sales to check (untaxed in a registered state, taxed in an unregistered one, rate differs, no state). Customers carry their state. Local rates, use tax, exemption certificates and filing are not modelled; thresholds need adviser review.
- Evidence:
  - packages/tax-engine/src/us/sales-tax.ts
  - packages/tax-engine/test/us-sales-tax.test.ts
  - apps/api/src/us-sales-tax/us-sales-tax.service.ts
  - apps/api/test/us-sales-tax.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/tax/us-sales-tax/page.tsx
  - apps/web/e2e/us-sales-tax-flow.test.mjs
  - docs/US_SALES_TAX.md

### TAX-029 — US federal and state tax-related reporting

- Module: Global taxation engine
- Status: **Tested**
- Notes: Federal: 1099-NEC and 1099-MISC due for a calendar year's vendor payments from W-9 details (last four TIN digits only), with a reason for every vendor, due dates and CSV export. State: the sales tax returns each permit calls for in the year with tax charged per period. Rules written from memory need US tax adviser review; nothing is filed.
- Evidence:
  - packages/tax-engine/src/us/information-returns.ts
  - packages/tax-engine/test/us-information-returns.test.ts
  - apps/api/src/us-sales-tax/us-reporting.service.ts
  - apps/api/test/us-reporting.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/tax/us-reporting/page.tsx
  - apps/web/e2e/us-reporting-flow.test.mjs
  - docs/US_REPORTING.md

### TAX-030 — UK VAT

- Module: Global taxation engine
- Status: **Tested**
- Notes: UK nine-box VAT return on the invoice basis from posted invoices, credit notes, bills, vendor credits and approved expense claims; voids taken off in the void period; VRN modulus 97 check; monthly or quarterly staggers with due dates; per-rate VAT treatments (standard/reduced/zero/exempt/outside scope); other entries on the VAT accounts listed; submissions recorded (vat_returns, immutable); later changes to submitted periods carried as corrections within HMRC's £10,000 / 1% of box 6 up to £50,000 limit. Not submitted to HMRC (no MTD connection); no cash/flat-rate/margin schemes, domestic reverse charge, PIVA, partial exemption or NI EU trade.
- Evidence:
  - packages/tax-engine/src/uk/vat-return.ts
  - packages/tax-engine/test/uk-vat-return.test.ts
  - apps/api/src/vat-return/vat-return.service.ts
  - apps/api/test/vat-return.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/tax/vat-return/page.tsx
  - apps/web/e2e/vat-return-flow.test.mjs
  - docs/UK_VAT_RETURN.md

### TAX-031 — EU VAT

- Module: Global taxation engine
- Status: **Tested**
- Notes: EU VAT starting with Germany: the Umsatzsteuer-Voranmeldung Kennzahlen 81 and 86 (whole-euro bases with the tax worked out at 19% and 7%), 43, 48, 66 and 83 from posted invoices, credit notes, bills, vendor credits and approved expense claims on the accruals basis; standard/reduced/tax-free with and without input tax deduction/not taxable treatments, USt-IdNr. check digit, monthly or quarterly periods due on the 10th, submissions recorded, changes to filed periods flagged for a corrected return (never carried). Not sent through ELSTER; intra-EU trade, reverse charge, § 19, cash accounting, permanent extension, annual return, OSS and ZM not modelled. Other member states not prepared yet.
- Evidence:
  - packages/tax-engine/src/de/ust-voranmeldung.ts
  - packages/tax-engine/src/vat/jurisdictions.ts
  - packages/tax-engine/test/de-ust-voranmeldung.test.ts
  - apps/api/src/vat-return/vat-return.service.ts
  - apps/api/test/de-ust-voranmeldung.e2e.test.ts
  - apps/web/e2e/de-ust-voranmeldung-flow.test.mjs
  - docs/DE_UST_VORANMELDUNG.md

### TAX-032 — Reverse-charge mechanisms

- Module: Global taxation engine
- Status: **Tested**
- Notes: Builds on reverse-charge bills: Tax -> Reverse charge shows the month's register of RCM bills and vendor credits with tax by head (to pay in cash), notified categories matched by HSN/SAC with source (Notifications 13/2017 and 4/2017-CT(Rate)), posted bills that may have missed reverse charge, and self-invoices for unregistered/foreign suppliers (s.31(3)(f), due in 30 days under rule 47A) numbered RCM/FY/seq, one per bill, immutable, audited. Not built: payment voucher (s.31(3)(g)), foreign-currency RCM, s.9(4) promoters, suggestion while entering a bill.
- Evidence:
  - packages/tax-engine/src/india/reverse-charge.ts
  - packages/tax-engine/test/reverse-charge.test.ts
  - apps/api/src/gst/reverse-charge.service.ts
  - apps/api/test/reverse-charge.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/tax/reverse-charge/page.tsx
  - apps/web/e2e/reverse-charge-flow.test.mjs
  - docs/REVERSE_CHARGE.md

### TAX-033 — GCC VAT

- Module: Global taxation engine
- Status: **Tested**
- Notes: UAE VAT 201 (first GCC country): boxes 1a-1g by emirate (all supplies in the business's own emirate, chosen at registration), 4, 5, 8, 9, 11-14 from posted invoices, credit notes, bills, vendor credits and approved expense claims; standard 5%/zero/exempt/out-of-scope treatments, TRN format check, monthly or quarterly periods due 28 days after, submissions recorded, errors up to AED 10,000 carried to the next return (above: voluntary disclosure, Form 211). Not submitted to the FTA; tourist refunds, reverse charge, imports, profit margin scheme, partial exemption and blocked input VAT not modelled. Saudi Arabia, Bahrain and Oman returns not prepared yet.
- Evidence:
  - packages/tax-engine/src/ae/vat-201.ts
  - packages/tax-engine/src/vat/jurisdictions.ts
  - packages/tax-engine/test/ae-vat-201.test.ts
  - apps/api/src/vat-return/vat-return.service.ts
  - apps/api/test/ae-vat-201.e2e.test.ts
  - apps/web/e2e/ae-vat-201-flow.test.mjs
  - docs/AE_VAT_201.md

### TAX-034 — Canadian GST/HST

- Module: Global taxation engine
- Status: **Tested**
- Notes: Canadian GST/HST return (regular method) lines 101 and 103-109 from posted invoices, credit notes, bills, vendor credits and approved expense claims, line 101 from ledger revenue in whole dollars; GST 5% and HST 13/14/15% taxable, zero-rated, exempt, out of scope; business number Luhn + RT account check; monthly or quarterly periods due one month after; filings recorded; input tax credits missed earlier claimed on the next return within four years, other changes sent back to the earlier return. Starter HST rates added. Not filed with the CRA; PST/QST, place of supply, Quick Method, line 104/107 adjustments, instalments and the annual period not modelled.
- Evidence:
  - packages/tax-engine/src/ca/gst-hst.ts
  - packages/tax-engine/src/vat/jurisdictions.ts
  - packages/tax-engine/test/ca-gst-hst.test.ts
  - apps/api/src/vat-return/vat-return.service.ts
  - apps/api/test/ca-gst-hst.e2e.test.ts
  - apps/web/e2e/ca-gst-hst-flow.test.mjs
  - docs/CA_GST_HST_RETURN.md

### TAX-035 — Australian GST

- Module: Global taxation engine
- Status: **Tested**
- Notes: Australian BAS GST items (Simpler BAS) G1, 1A and 1B in whole dollars on the accruals basis from posted invoices, credit notes, bills, vendor credits and approved expense claims; taxable/GST-free/input-taxed/out-of-scope treatments (no reduced rate), ABN check digits, monthly or quarterly BAS with ATO due dates (21st; 28th, December quarter 28 February), lodgments recorded, back-dated errors up to A$10,000 within 18 months carried to the next BAS (above: revise the earlier BAS). Not lodged with the ATO; G2-G20, cash basis, PAYG, fuel tax credits, WET/LCT and tax-invoice checks not modelled.
- Evidence:
  - packages/tax-engine/src/au/gst-bas.ts
  - packages/tax-engine/src/vat/jurisdictions.ts
  - packages/tax-engine/test/au-gst-bas.test.ts
  - apps/api/src/vat-return/vat-return.service.ts
  - apps/api/test/au-gst-bas.e2e.test.ts
  - apps/web/e2e/au-gst-bas-flow.test.mjs
  - docs/AU_GST_BAS.md

### TAX-036 — Singapore GST

- Module: Global taxation engine
- Status: **Tested**
- Notes: Singapore GST F5 boxes 1-8 and 13 (revenue from the ledger) from posted invoices, credit notes, bills, vendor credits and approved expense claims; standard/zero/exempt/out-of-scope treatments (no reduced rate; 7/8/9% standard), UEN/M-number format check, monthly or quarterly periods due one month after the end, submissions recorded, back-dated errors up to S$1,500 net GST carried to the next return (above: GST F7). Not filed with IRAS; boxes 9-12 and 14+ (import schemes, tourist refunds, bad debt relief, pre-registration claims, reverse charge), blocked input tax and partial exemption not modelled.
- Evidence:
  - packages/tax-engine/src/sg/gst-f5.ts
  - packages/tax-engine/src/vat/jurisdictions.ts
  - packages/tax-engine/test/sg-gst-f5.test.ts
  - apps/api/src/vat-return/vat-return.service.ts
  - apps/api/test/sg-gst-return.e2e.test.ts
  - apps/web/e2e/sg-gst-return-flow.test.mjs
  - docs/SG_GST_RETURN.md

### TAX-037 — Withholding taxes

- Module: Global taxation engine
- Status: **Tested**
- Notes: The engine supports one withholding (deduct or collect) per document with its own payable account. Jurisdictions: India TDS/TCS (sections, thresholds, PAN rules, deposits, certificates data) and the UK Construction Industry Scheme (subcontractor verification status 0/20/30%, deductions on bills without VAT less materials posted as a vendor credit to CIS deductions payable, tax months 6th to 5th, the monthly return and subcontractor statements; nothing sent to HMRC; rules need adviser review). US backup withholding (24% for payees with no W-9, no TIN or an IRS notice; vendor credit to Backup withholding payable; Form 945 and 1099 box 4; nothing sent to the IRS; rules need adviser review). Other countries' contractor schemes are added one jurisdiction at a time.
- Evidence:
  - packages/tax-engine/src/india/withholding.ts
  - packages/accounting-engine/src/documents.ts
  - packages/tax-engine/src/uk/cis.ts
  - packages/tax-engine/test/uk-cis.test.ts
  - apps/api/test/cis.e2e.test.ts
  - apps/web/e2e/cis-flow.test.mjs
  - docs/UK_CIS.md
  - packages/tax-engine/src/us/backup-withholding.ts
  - packages/tax-engine/test/us-backup-withholding.test.ts
  - apps/api/src/us-sales-tax/backup-withholding.service.ts
  - apps/api/test/us-backup-withholding.e2e.test.ts
  - apps/web/src/components/us-tax/backup-withholding.tsx
  - apps/web/e2e/us-backup-withholding-flow.test.mjs
  - docs/US_REPORTING.md

### TAX-038 — Cross-border tax reporting

- Module: Global taxation engine
- Status: **Tested**
- Notes: Contacts carry an ISO country; the cross-border report groups posted sales and purchases with contacts abroad by country, lists intra-EU supplies by customer VAT ID for the recapitulative statement, flags taxed exports, untaxed imports, missing VAT IDs and foreign documents without a country, and exports CSV with an audit record.
- Evidence:
  - packages/tax-engine/src/cross-border.ts
  - packages/tax-engine/test/cross-border.test.ts
  - apps/api/src/cross-border/cross-border.service.ts
  - apps/api/test/cross-border.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/tax/cross-border/page.tsx
  - apps/web/e2e/cross-border-flow.test.mjs
  - docs/CROSS_BORDER_REPORTING.md

### TAX-039 — Country-specific invoice formats

- Module: Global taxation engine
- Status: **Tested**
- Notes: Invoice content rules for India, the UK, Germany, the UAE, Singapore, Australia and Canada with simplified and stepped tiers, each sourced and dated; every sales invoice and credit note is checked for missing details with the fix; invoices print the seller's VAT number and the tax in the books' currency for foreign-currency invoices. Other countries are reported as not covered.
- Evidence:
  - packages/tax-engine/src/invoice-rules.ts
  - packages/tax-engine/test/invoice-rules.test.ts
  - apps/api/src/invoice-requirements/invoice-requirements.service.ts
  - apps/api/test/invoice-requirements.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/tax/invoice-requirements/page.tsx
  - apps/web/e2e/invoice-requirements-flow.test.mjs
  - docs/INVOICE_REQUIREMENTS.md
  - packages/accounting-engine/src/invoice-templates.ts

### TAX-040 — Electronic invoicing requirements

- Module: Global taxation engine
- Status: **Tested**
- Notes: E-invoicing requirements for India (IRN), Germany (receive 2025, issue 2027/2028), the UAE (2026 pilot, 2027 phases), Singapore (InvoiceNow), the UK (announced April 2029), Australia and Canada (not required), with turnover thresholds tested against completed years in the books or a typed figure. Nothing is sent to any network.
- Evidence:
  - packages/tax-engine/src/invoice-rules.ts
  - packages/tax-engine/test/invoice-rules.test.ts
  - apps/api/src/invoice-requirements/invoice-requirements.service.ts
  - apps/api/test/invoice-requirements.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/tax/invoice-requirements/page.tsx
  - apps/web/e2e/invoice-requirements-flow.test.mjs
  - docs/INVOICE_REQUIREMENTS.md

### TAX-041 — Implement supported jurisdictions incrementally

- Module: Global taxation engine
- Status: **Implementing**
- Notes: Jurisdictions are added one at a time behind a common VAT/GST return layer (registration number, treatments, periods, due dates, boxes, correction limits): United Kingdom (TAX-030), Singapore (TAX-036), Australia (TAX-035), Canada (TAX-034), the UAE (TAX-033) and Germany (TAX-031) so far, each with its own return cycles, card titles and correction window, India with its own GST engine. Other countries stay at starter or accounting-only level until their module is built and tested.
- Evidence:
  - docs/AE_VAT_201.md
  - docs/AU_GST_BAS.md
  - docs/CA_GST_HST_RETURN.md
  - docs/DE_UST_VORANMELDUNG.md
  - docs/SG_GST_RETURN.md
  - packages/tax-engine/src/vat/jurisdictions.ts

### TAX-042 — Do not claim worldwide compliance without verified, maintained country modules

- Module: Global taxation engine
- Status: **Tested**
- Notes: Each country shows its level (full, starter, accounting only) at onboarding and on the Country module page; India-only pages are hidden elsewhere and the API refuses that work. Nothing claims compliance outside India.
- Evidence:
  - packages/accounting-engine/src/countries.ts
  - packages/accounting-engine/test/countries.test.ts
  - apps/api/src/country-modules/country-modules.service.ts
  - apps/api/test/country-modules.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/settings/country-module/page.tsx
  - apps/web/e2e/country-modules-flow.test.mjs
  - docs/COUNTRY_MODULES.md

### TAX-043 — Tax document interpretation

- Module: Global taxation engine
- Status: **Tested**
- Notes: TDS certificates (16A), annual tax statements (26AS/AIS), GST challans (PMT-06) and US 1099s read from PDF or text: recognised, explained, every field with its source line, checked against own PAN/GSTIN and the TDS receivable account; reviewed with a note. Deterministic, no AI; explanations need adviser review.
- Evidence:
  - packages/tax-engine/src/tax-document-reading.ts
  - packages/tax-engine/test/tax-document-reading.test.ts
  - apps/api/src/tax-documents/tax-documents.service.ts
  - apps/api/test/tax-documents.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/tax/documents/page.tsx
  - apps/web/e2e/tax-documents-flow.test.mjs
  - docs/TAX_DOCUMENTS.md

### TAX-044 — Tax discrepancy detection

- Module: Global taxation engine
- Status: **Tested**
- Notes: Discrepancy checks on the month's posted GST documents: wrong tax heads (IGST vs CGST/SGST), unequal CGST/SGST, tax on exempt lines, tax not at the rate (>1.00), invalid GSTIN, supplier GSTIN state mismatch, ITC without supplier GSTIN, missing HSN, one HSN at different rates; severity High/Medium/Low. Deterministic, no AI.
- Evidence:
  - packages/tax-engine/src/india/gst-reconciliation.ts
  - packages/tax-engine/test/gst-reconciliation.test.ts
  - apps/api/src/gst/gst-reconciliation.service.ts
  - apps/api/test/gst-reconciliation.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/tax/gst-reconciliation/page.tsx
  - apps/web/e2e/gst-reconciliation-flow.test.mjs
  - docs/GST_RECONCILIATION.md

### TAX-045 — Tax reconciliation

- Module: Global taxation engine
- Status: **Tested**
- Notes: Monthly GST reconciliation: movement on the six GST accounts vs the month's documents (GSTR-3B basis), GST payments shown apart, every difference explained per journal entry (manual journal, document from/posted in another period, voids, posting differs). Read-only. Not built: GSTR-2A/2B portal matching, quarter/year view.
- Evidence:
  - packages/tax-engine/src/india/gst-reconciliation.ts
  - packages/tax-engine/test/gst-reconciliation.test.ts
  - apps/api/src/gst/gst-reconciliation.service.ts
  - apps/api/test/gst-reconciliation.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/tax/gst-reconciliation/page.tsx
  - apps/web/e2e/gst-reconciliation-flow.test.mjs
  - docs/GST_RECONCILIATION.md

### TAX-046 — Regulatory change monitoring

- Module: Global taxation engine
- Status: **Tested**
- Notes: Known law changes per country with effective dates, impact, what Talk2Tax does and the source; open until recorded as dealt with (audited, final). Built-in rule sets with last-checked dates, stale after 180 days. Scheduled tax rate changes. No live monitoring of government sites; list hand-written and needs adviser review.
- Evidence:
  - packages/tax-engine/src/regulatory-changes.ts
  - packages/tax-engine/test/regulatory-changes.test.ts
  - apps/api/src/regulatory-changes/regulatory-changes.service.ts
  - apps/api/test/regulatory-changes.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/tax/regulatory-changes/page.tsx
  - apps/web/e2e/regulatory-changes-flow.test.mjs
  - docs/REGULATORY_CHANGES.md

### TAX-047 — Compliance deadline predictions

- Module: Global taxation engine
- Status: **Tested**
- Notes: Open compliance-calendar deadlines (GSTR-1/3B, TDS/TCS, PF, ESI, PT) in the next 7-120 days scored HIGH/MEDIUM/LOW from the last 365 days' record (filing dates, deposit/payment dates; missed = late), median lead, days left, and book readiness (GST reconciliation discrepancies/differences for ended months, missing pay runs). Rule-based, read-only, no AI. Not built: advance tax, annual returns.
- Evidence:
  - packages/tax-engine/src/india/deadline-predictions.ts
  - packages/tax-engine/test/deadline-predictions.test.ts
  - apps/api/src/compliance/compliance-predictions.service.ts
  - apps/api/test/compliance-predictions.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/tax/compliance-predictions/page.tsx
  - apps/web/e2e/compliance-predictions-flow.test.mjs
  - docs/COMPLIANCE_PREDICTIONS.md

### TAX-048 — Tax liability forecasting

- Module: Global taxation engine
- Status: **Tested**
- Notes: Tax payments due in 1-6 months from the compliance calendar (GSTR-3B/PMT-06, TDS/TCS, PF, ESI, PT, advance tax) incl. overdue: known from the books when the period is over (GST payment preview after set-off as one running balance; undeposited TDS/TCS; unpaid pay-run dues), advance tax from the plan, otherwise 3-period average with 6-period std-dev range; totals by due month. India only, read-only. Not built: interest/late fees, unissued sales, self-assessment tax.
- Evidence:
  - packages/tax-engine/src/india/tax-liability-forecast.ts
  - packages/tax-engine/test/tax-liability-forecast.test.ts
  - apps/api/src/tax-forecast/tax-forecast.service.ts
  - apps/api/test/tax-forecast.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/tax/forecast/page.tsx
  - apps/web/e2e/tax-forecast-flow.test.mjs
  - docs/TAX_FORECAST.md

### TAX-049 — Tax scenario simulations

- Module: Global taxation engine
- Status: **Tested**
- Notes: What-if scenarios against the advance tax estimate: change in sales and deductible expenses (with GST rates), extra depreciation, non-deductible add-backs and regime switch; gives taxable income, corporate tax with surcharge/marginal relief/cess, change vs estimate, net payable after credits, profit after tax, effective rate, net GST on the change and cash effect. Regimes compared on the estimate. Saved scenarios (tax_scenarios) recomputed on every read, audited. Not modelled: loss carry-forward, MAT, instalment timing; India only.
- Evidence:
  - packages/tax-engine/src/india/tax-scenarios.ts
  - packages/tax-engine/test/tax-scenarios.test.ts
  - apps/api/src/tax-scenarios/tax-scenarios.service.ts
  - apps/api/test/tax-scenarios.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/tax/scenarios/page.tsx
  - apps/web/e2e/tax-scenarios-flow.test.mjs
  - docs/TAX_SCENARIOS.md

### TAX-050 — Tax notice analysis

- Module: Global taxation engine
- Status: **Tested**
- Notes: Each tax notice is analysed from its authority and section/form against a source-cited table (GST s.46/61/73/74/74A, IT 139(9)/143(1)(a)/142(1)/143(2)/148A/148/156/245, TDS 200A): type, what it asks, usual reply period, deadline (entered date wins, else from receipt with a warning), how to reply, checklist with saved ticks, interest at 1% per month or part under s.220(2) on an unpaid IT demand, related notices for the same period. Unknown sections are not guessed; the user can choose the type. Audited. Not built: reading notice PDFs, GST s.50 interest and penalties, Income-tax Act 2025 section numbers.
- Evidence:
  - packages/accounting-engine/src/tax-notice-analysis.ts
  - packages/accounting-engine/test/tax-notice-analysis.test.ts
  - apps/api/src/tax-notices/tax-notice-analysis.service.ts
  - apps/api/test/tax-notice-analysis.e2e.test.ts
  - apps/web/src/components/tax-notices/notice-analysis.tsx
  - apps/web/e2e/tax-notice-analysis-flow.test.mjs
  - docs/TAX_NOTICE_ANALYSIS.md

### TAX-051 — Audit preparation assistance

- Module: Global taxation engine
- Status: **Tested**
- Notes: Tax audit readiness for a financial year (India), from the books: months locked, year closed, no drafts, banks reconciled to year end, returns/payments for the year done and on time, acknowledgements/challans on file, 40A(3) cash payments, 269ST cash receipts, TDS late, depreciation posted, income tax computation final. Notes to the auditor per check; mark ready only when nothing missing and attention points explained (snapshot, frozen notes, changed-since list); reopen with reason; CSV checklist export. No AI. Not built: auditor portal sharing, auditor sign-off, filing.
- Evidence:
  - packages/tax-engine/src/india/audit-preparation.ts
  - packages/tax-engine/test/audit-preparation.test.ts
  - apps/api/src/tax-audit-preparation/tax-audit-preparation.service.ts
  - apps/api/test/tax-audit-preparation.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/tax/audit-preparation/page.tsx
  - apps/web/e2e/tax-audit-preparation-flow.test.mjs
  - docs/TAX_AUDIT_PREPARATION.md

### TAX-052 — Source-backed tax explanations

- Module: Global taxation engine
- Status: **Tested**
- Notes: Each invoice, credit note, bill and vendor credit with tax explains how its tax was worked out (place of supply, intra/inter-state, export, reverse charge, input tax credit, notes, foreign currency, each line's tax and rate version, TDS/TCS) with every point citing its source: a record in the books or the provision of law (IGST/CGST Acts, CGST Rules, rate notifications, Income-tax Act 2025 s.393). Things to check are flagged. Built from the posted figures and fixed rules; no AI model. Not built: Hindi text, journals/claims/payroll, links to provision text.
- Evidence:
  - packages/tax-engine/src/india/tax-explanations.ts
  - packages/tax-engine/test/tax-explanations.test.ts
  - apps/api/src/gst/tax-explanation.service.ts
  - apps/api/test/tax-explanation.e2e.test.ts
  - apps/web/src/components/ledger/tax-explanation.tsx
  - apps/web/e2e/tax-explanation-flow.test.mjs
  - docs/TAX_EXPLANATIONS.md

### TAX-053 — Tax calculations must be performed by deterministic, tested rules

- Module: Global taxation engine
- Status: **Tested**
- Notes: Decimal-only arithmetic; the web form runs the same engine as the API.
- Evidence:
  - packages/tax-engine/test
  - packages/accounting-engine/test

### TAX-054 — AI should explain and assist, not invent tax rates or legal requirements

- Module: Global taxation engine
- Status: **Tested**
- Notes: Copilot instructions forbid rates, thresholds, sections and legal requirements from memory. Every answer is checked: percentages in tax sentences and section/rule/article references must appear in the tool results or question sent to the model, or the organisation's own tax rates; others are stored on the answer, counted in the audit event, and listed under the answer with their sentence. Deterministic text check that errs towards flagging; it cannot judge whether a rate applies.
- Evidence:
  - packages/tax-engine/src/ai-tax-claims.ts
  - packages/tax-engine/test/ai-tax-claims.test.ts
  - apps/api/src/copilot/copilot.service.ts
  - apps/api/test/ai-data-safety.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/copilot/page.tsx
  - apps/web/e2e/ai-tax-claims-flow.test.mjs
  - docs/AI_TAX_CLAIMS.md

### PAY-001 — Build a complete payroll financial management domain

- Module: Payroll and workforce finance
- Status: **Implementing**
- Notes: India payroll slice: employees, salary structures, monthly pay runs, payslips, ledger posting and statutory payments. Approvals, cost allocation, reporting and other countries are not built.
- Evidence:
  - apps/api/test/payroll.e2e.test.ts
  - apps/web/e2e/payroll-flow.test.mjs

### PAY-002 — Employee master records

- Module: Payroll and workforce finance
- Status: **Tested**
- Notes: Code, PAN (validated), UAN/ESI numbers, joining and leaving dates, work state, PT category, PF/EPS membership and previous-employer salary for the tax year. Identity fields freeze once a payslip is posted.
- Evidence:
  - apps/api/test/payroll.e2e.test.ts
  - apps/web/e2e/payroll-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/payroll/employees

### PAY-003 — Salary structures

- Module: Payroll and workforce finance
- Status: **Tested**
- Notes: Dated monthly structures (from the 1st of a month) with components marked as wages or excluded allowances under the Code on Social Security 2020; revisions are kept as history and a used structure cannot change.
- Evidence:
  - apps/api/test/payroll.e2e.test.ts
  - apps/web/e2e/payroll-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/payroll/employees/[employeeId]

### PAY-004 — Payroll calendars

- Module: Payroll and workforce finance
- Status: **Tested**
- Notes: Monthly pay calendar: pay day rule with weekend shift, inputs cut-off, approve-by, statutory due dates and each month's run status; flags pay days after the 7th (Code on Wages s.17). Monthly frequency only; holidays not known.
- Evidence:
  - packages/accounting-engine/src/payroll-calendar.ts
  - packages/accounting-engine/test/payroll-calendar.test.ts
  - apps/api/src/payroll/payroll-calendar.service.ts
  - apps/api/test/payroll-calendar.e2e.test.ts
  - apps/web/e2e/payroll-calendar-flow.test.mjs
  - docs/PAYROLL_CALENDAR.md

### PAY-005 — Earnings

- Module: Payroll and workforce finance
- Status: **Tested**
- Notes: Components pro-rated by paid days; the 50% excluded-allowance add-back decides PF and ESI wages.
- Evidence:
  - packages/tax-engine/test/payroll.test.ts
  - apps/api/test/payroll.e2e.test.ts
  - apps/web/e2e/payroll-flow.test.mjs

### PAY-006 — Deductions

- Module: Payroll and workforce finance
- Status: **Tested**
- Notes: Employee PF, ESI, Maharashtra professional tax and TDS on salary (new regime). No voluntary deductions, loans or advances.
- Evidence:
  - packages/tax-engine/test/payroll.test.ts
  - apps/api/test/payroll.e2e.test.ts
  - apps/web/e2e/payroll-flow.test.mjs

### PAY-007 — Bonuses

- Module: Payroll and workforce finance
- Status: **Tested**
- Notes: One-off bonuses on a payslip, taxed in the month. Statutory bonus (Code on Wages 2019 Ch. IV) worked out from posted payslips per April-March year (rate 8.33-20%, eligibility amount and calculation ceiling as inputs, 30-day and Rs 100 minimums) and added to a draft run as an advance or the balance. Allocable surplus and set-on/set-off not modelled. Not reviewed by a payroll professional.
- Evidence:
  - packages/tax-engine/src/india/bonus.ts
  - packages/tax-engine/test/bonus.test.ts
  - apps/api/test/payroll-bonus.e2e.test.ts
  - apps/web/e2e/payroll-bonus-flow.test.mjs
  - apps/web/e2e/payroll-flow.test.mjs

### PAY-008 — Commissions

- Module: Payroll and workforce finance
- Status: **Tested**
- Notes: Commissions per employee and month (amount, or base x rate) added to the payslip as one-off earnings.
- Evidence:
  - packages/accounting-engine/src/payroll-inputs.ts
  - packages/accounting-engine/test/payroll-inputs.test.ts
  - apps/api/src/payroll/payroll-inputs.service.ts
  - apps/api/test/payroll-inputs.e2e.test.ts
  - apps/web/e2e/payroll-inputs-flow.test.mjs
  - docs/PAYROLL_INPUTS.md

### PAY-009 — Reimbursements

- Module: Payroll and workforce finance
- Status: **Implementing**
- Notes: Expense reimbursements only; no payroll.
- Evidence:
  - apps/api/test/expenses.e2e.test.ts

### PAY-010 — Overtime

- Module: Payroll and workforce finance
- Status: **Tested**
- Notes: Overtime hours at a configurable multiple of the ordinary hourly rate (wages / days x hours), added to the payslip.
- Evidence:
  - packages/accounting-engine/src/payroll-inputs.ts
  - packages/accounting-engine/test/payroll-inputs.test.ts
  - apps/api/src/payroll/payroll-inputs.service.ts
  - apps/api/test/payroll-inputs.e2e.test.ts
  - apps/web/e2e/payroll-inputs-flow.test.mjs
  - docs/PAYROLL_INPUTS.md

### PAY-011 — Leave-related adjustments

- Module: Payroll and workforce finance
- Status: **Tested**
- Notes: Loss-of-pay days per payslip and pro-rating for joiners and leavers. Leave module: paid and unpaid leave types with a yearly allowance (April-March), leave recorded per month with balance checks, unpaid leave carried to the month's payslip as loss of pay (drafts update at once), posted months closed. Not yet: carry-forward, accrual by month, encashment, holiday calendar, employee self-service requests.
- Evidence:
  - apps/api/src/payroll/leave.service.ts
  - apps/api/test/payroll-leave.e2e.test.ts
  - apps/web/e2e/payroll-leave-flow.test.mjs
  - packages/tax-engine/test/payroll.test.ts
  - apps/web/e2e/payroll-flow.test.mjs

### PAY-012 — Attendance integration

- Module: Payroll and workforce finance
- Status: **Tested**
- Notes: Attendance CSV import: unpaid absence counts as loss of pay; overtime hours become overtime pay; draft payslips recalculated.
- Evidence:
  - packages/accounting-engine/src/payroll-inputs.ts
  - packages/accounting-engine/test/payroll-inputs.test.ts
  - apps/api/src/payroll/payroll-inputs.service.ts
  - apps/api/test/payroll-inputs.e2e.test.ts
  - apps/web/e2e/payroll-inputs-flow.test.mjs
  - docs/PAYROLL_INPUTS.md

### PAY-013 — Employee advances

- Module: Payroll and workforce finance
- Status: **Tested**
- Notes: Salary advances paid from the bank and recovered from net pay by pay runs (oldest first, within net pay), or repaid directly. Perquisite tax on cheap loans not worked out: needs tax review.
- Evidence:
  - packages/accounting-engine/src/employee-loans.ts
  - packages/accounting-engine/test/employee-loans.test.ts
  - apps/api/src/payroll/employee-loans.service.ts
  - apps/api/test/employee-loans.e2e.test.ts
  - apps/web/e2e/employee-loans-flow.test.mjs
  - docs/EMPLOYEE_LOANS.md

### PAY-014 — Loans

- Module: Payroll and workforce finance
- Status: **Tested**
- Notes: Employee loans with a monthly recovery schedule, recovered through payroll; voiding a run reverses its recoveries.
- Evidence:
  - packages/accounting-engine/src/employee-loans.ts
  - packages/accounting-engine/test/employee-loans.test.ts
  - apps/api/src/payroll/employee-loans.service.ts
  - apps/api/test/employee-loans.e2e.test.ts
  - apps/web/e2e/employee-loans-flow.test.mjs
  - docs/EMPLOYEE_LOANS.md

### PAY-015 — Benefits accounting

- Module: Payroll and workforce finance
- Status: **Tested**
- Notes: Gratuity provision (statutory estimate, not actuarial), insurance premiums spread over cover, monthly benefits; one journal per month. Needs accountant review for AS 15 / Ind AS 19.
- Evidence:
  - packages/accounting-engine/src/employee-benefits.ts
  - packages/accounting-engine/test/employee-benefits.test.ts
  - apps/api/src/payroll/employee-benefits.service.ts
  - apps/api/test/employee-benefits.e2e.test.ts
  - apps/web/e2e/employee-benefits-flow.test.mjs
  - docs/EMPLOYEE_BENEFITS.md

### PAY-016 — Payroll journals

- Module: Payroll and workforce finance
- Status: **Tested**
- Notes: Posting a pay run journals gross salary and employer PF/ESI against net pay, PF, ESI, PT and TDS payables; voiding reverses it. Source PAYROLL.
- Evidence:
  - apps/api/test/payroll.e2e.test.ts
  - apps/web/e2e/payroll-flow.test.mjs

### PAY-017 — Salary payment preparation

- Module: Payroll and workforce finance
- Status: **Tested**
- Notes: Employees' salary accounts (checked, masked in lists and the audit trail); a pay run's transfer list; the bank bulk transfer file (CSV) of net salaries for a posted run, from a chosen bank account, leaving out and naming employees without an account; and net-pay and statutory payments with due dates (Dr liability, Cr bank). Not built: bank-specific file layouts, direct bank upload, ECR or challan files.
- Evidence:
  - apps/api/src/payroll/payroll.service.ts
  - apps/api/test/payroll-salary-file.e2e.test.ts
  - apps/api/test/payroll.e2e.test.ts
  - apps/web/e2e/salary-bank-file-flow.test.mjs
  - apps/web/e2e/payroll-flow.test.mjs
  - docs/PAYROLL_INDIA.md

### PAY-018 — Payslips

- Module: Payroll and workforce finance
- Status: **Tested**
- Notes: Printable payslip with earnings, deductions, employer contributions, income-tax working and year-to-date figures. No PDF or email delivery.
- Evidence:
  - apps/api/test/payroll.e2e.test.ts
  - apps/web/e2e/payroll-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/payroll/runs/[runId]/payslips/[employeeId]

### PAY-019 — Payroll approvals

- Module: Payroll and workforce finance
- Status: **Tested**
- Notes: Pay run approval before posting when the policy requires it; approver must not have prepared or changed the run; approval tied to a fingerprint of the payslips.
- Evidence:
  - packages/accounting-engine/src/payroll-controls.ts
  - packages/accounting-engine/test/payroll-controls.test.ts
  - apps/api/src/payroll/payroll-controls.service.ts
  - apps/api/test/payroll-controls.e2e.test.ts
  - apps/web/e2e/payroll-controls-flow.test.mjs
  - docs/PAYROLL_CONTROLS.md

### PAY-020 — Payroll cost allocation

- Module: Payroll and workforce finance
- Status: **Tested**
- Notes: Employee cost split across departments and projects; posting splits the salary and employer-contribution debits with departmentId/projectId on journal lines.
- Evidence:
  - packages/accounting-engine/src/payroll-controls.ts
  - packages/accounting-engine/test/payroll-controls.test.ts
  - apps/api/src/payroll/payroll-controls.service.ts
  - apps/api/test/payroll-controls.e2e.test.ts
  - apps/web/e2e/payroll-controls-flow.test.mjs
  - docs/PAYROLL_CONTROLS.md

### PAY-021 — Departmental payroll analysis

- Module: Payroll and workforce finance
- Status: **Tested**
- Notes: Payroll cost by department and month from posted runs, using the allocation each run was posted with.
- Evidence:
  - packages/accounting-engine/src/payroll-controls.ts
  - packages/accounting-engine/test/payroll-controls.test.ts
  - apps/api/src/payroll/payroll-controls.service.ts
  - apps/api/test/payroll-controls.e2e.test.ts
  - apps/web/e2e/payroll-controls-flow.test.mjs
  - docs/PAYROLL_CONTROLS.md

### PAY-022 — Project-level labor costs

- Module: Payroll and workforce finance
- Status: **Tested**
- Notes: Payroll cost by project and month (labour on projects); job costing time entries cover project time.
- Evidence:
  - packages/accounting-engine/src/payroll-controls.ts
  - packages/accounting-engine/test/payroll-controls.test.ts
  - apps/api/src/payroll/payroll-controls.service.ts
  - apps/api/test/payroll-controls.e2e.test.ts
  - apps/web/e2e/payroll-controls-flow.test.mjs
  - docs/PAYROLL_CONTROLS.md

### PAY-023 — Contractor payments

- Module: Payroll and workforce finance
- Status: **Tested**
- Notes: Contractors are paid through bills with TDS for contractors (393(1)-6(i)) and the withholding register; not through payroll.
- Evidence:
  - packages/tax-engine/src/india/withholding.ts
  - packages/tax-engine/test/withholding.test.ts
  - apps/api/test/withholding.e2e.test.ts
  - apps/web/e2e/withholding-flow.test.mjs

### PAY-024 — Payroll reporting

- Module: Payroll and workforce finance
- Status: **Tested**
- Notes: Payroll reporting is the payroll report (RPT-010), plus department and project analysis (PAY-021/022).
- Evidence:
  - packages/accounting-engine/src/payroll-report.ts
  - packages/accounting-engine/test/payroll-report.test.ts
  - apps/api/test/payroll-report.e2e.test.ts
  - apps/web/e2e/payroll-report-flow.test.mjs
  - docs/PAYROLL_REPORTS.md

### PAY-025 — For India, design configurable statutory components covering applicable PF, ESI, professional tax, TDS and other payroll obligations

- Module: Payroll and workforce finance
- Status: **Implementing**
- Notes: PF/EPS/EDLI (with the Rs 25,000 ceiling from 17 Sep 2026), ESI, Maharashtra PT and new-regime TDS on salary. Not built: old regime, other states' PT, LWF, gratuity, perquisites. See docs/PAYROLL_INDIA.md.
- Evidence:
  - packages/tax-engine/test/payroll.test.ts
  - apps/api/test/payroll.e2e.test.ts

### PAY-026 — Country-specific payroll calculations must be activated only after appropriate regulatory validation

- Module: Payroll and workforce finance
- Status: **Tested**
- Notes: Every rate is cited to its source. Posting a pay run is refused until an owner or admin records who reviewed the current version of the India rules (INDIA_PAYROLL_RULES_VERSION), when and what they covered; a withdrawal or a change of rules blocks posting again. Runs can still be worked out and approved before sign-off. Demo organisations are exempt. Talk2Tax never records the sign-off itself.
- Evidence:
  - apps/api/src/payroll/payroll-validation.controller.ts
  - apps/api/src/payroll/payroll-validation.service.ts
  - apps/api/test/payroll-validation.e2e.test.ts
  - apps/web/e2e/payroll-flow.test.mjs
  - apps/web/src/components/payroll/rules-validation.tsx
  - docs/PAYROLL_INDIA.md
  - packages/tax-engine/src/india/payroll-validation.ts
  - packages/tax-engine/test/payroll-validation.test.ts

### PAY-027 — Payroll anomaly detection

- Module: Payroll and workforce finance
- Status: **Tested**
- Notes: Checks before posting against the last posted month: net pay changes over a threshold, new/missing people, TDS stopped, pay after leaving, large one-offs.
- Evidence:
  - packages/accounting-engine/src/payroll-controls.ts
  - packages/accounting-engine/test/payroll-controls.test.ts
  - apps/api/src/payroll/payroll-controls.service.ts
  - apps/api/test/payroll-controls.e2e.test.ts
  - apps/web/e2e/payroll-controls-flow.test.mjs
  - docs/PAYROLL_CONTROLS.md

### PAY-028 — Salary cost forecasting

- Module: Payroll and workforce finance
- Status: **Tested**
- Notes: Salary cost forecast by month and department from salary structures, with employer contributions from posted payslips.
- Evidence:
  - packages/accounting-engine/src/workforce-planning.ts
  - packages/accounting-engine/test/workforce-planning.test.ts
  - apps/api/src/payroll/workforce-planning.service.ts
  - apps/api/test/workforce-planning.e2e.test.ts
  - apps/web/e2e/workforce-planning-flow.test.mjs
  - docs/WORKFORCE_PLANNING.md

### PAY-029 — Overtime prediction

- Module: Payroll and workforce finance
- Status: **Tested**
- Notes: Overtime prediction per employee from posted months (recent average moved by half the trend), costed at the latest rate.
- Evidence:
  - packages/accounting-engine/src/payroll-inputs.ts
  - packages/accounting-engine/test/payroll-inputs.test.ts
  - apps/api/src/payroll/payroll-inputs.service.ts
  - apps/api/test/payroll-inputs.e2e.test.ts
  - apps/web/e2e/payroll-inputs-flow.test.mjs
  - docs/PAYROLL_INPUTS.md

### PAY-030 — Workforce cost optimization

- Module: Payroll and workforce finance
- Status: **Tested**
- Notes: Rule-based suggestions on the last six posted pay runs: routine overtime (premium saving), cost per head, pay outliers, cost rising faster than headcount.
- Evidence:
  - packages/accounting-engine/src/workforce-planning.ts
  - packages/accounting-engine/test/workforce-planning.test.ts
  - apps/api/src/payroll/workforce-planning.service.ts
  - apps/api/test/workforce-planning.e2e.test.ts
  - apps/web/e2e/workforce-planning-flow.test.mjs
  - docs/WORKFORCE_PLANNING.md

### PAY-031 — Duplicate payment detection

- Module: Payroll and workforce finance
- Status: **Tested**
- Notes: Duplicate payment checks: shared bank account or PAN, an employee in two runs for the same month.
- Evidence:
  - packages/accounting-engine/src/payroll-controls.ts
  - packages/accounting-engine/test/payroll-controls.test.ts
  - apps/api/src/payroll/payroll-controls.service.ts
  - apps/api/test/payroll-controls.e2e.test.ts
  - apps/web/e2e/payroll-controls-flow.test.mjs
  - docs/PAYROLL_CONTROLS.md

### PAY-032 — Payroll compliance alerts

- Module: Payroll and workforce finance
- Status: **Tested**
- Notes: Payroll compliance: PF/ESI/TDS from posted runs not yet paid with due dates and overdue state; employee records missing PAN/UAN/ESI/salary account.
- Evidence:
  - packages/accounting-engine/src/payroll-controls.ts
  - packages/accounting-engine/test/payroll-controls.test.ts
  - apps/api/src/payroll/payroll-controls.service.ts
  - apps/api/test/payroll-controls.e2e.test.ts
  - apps/web/e2e/payroll-controls-flow.test.mjs
  - docs/PAYROLL_CONTROLS.md

### PAY-033 — Employee reimbursement fraud indicators

- Module: Payroll and workforce finance
- Status: **Tested**
- Notes: Employee reimbursement fraud indicators are the expense risk checks (EXP-024) and same-receipt detection (EXP-018).
- Evidence:
  - packages/accounting-engine/src/expense-risk.ts
  - packages/accounting-engine/test/expense-risk.test.ts
  - apps/api/test/expense-risk.e2e.test.ts
  - apps/web/e2e/expense-risk-flow.test.mjs
  - docs/EXPENSE_RISK.md

### PAY-034 — Workforce budget simulations

- Module: Payroll and workforce finance
- Status: **Tested**
- Notes: Saved scenarios of hires, leavers and increments compared with the plan and a budget month by month.
- Evidence:
  - packages/accounting-engine/src/workforce-planning.ts
  - packages/accounting-engine/test/workforce-planning.test.ts
  - apps/api/src/payroll/workforce-planning.service.ts
  - apps/api/test/workforce-planning.e2e.test.ts
  - apps/web/e2e/workforce-planning-flow.test.mjs
  - docs/WORKFORCE_PLANNING.md

### PROC-001 — Purchase requisitions

- Module: Procurement and spend management
- Status: **Tested**
- Notes: Purchase requisitions: ask to buy with lines, estimate, account and needed-by date; approved by someone other than the requester; ordered through an awarded quote.
- Evidence:
  - packages/accounting-engine/src/procurement.ts
  - apps/api/src/procurement/requisitions.service.ts
  - apps/api/test/requisitions.e2e.test.ts
  - apps/web/e2e/requisitions-flow.test.mjs
  - docs/PROCUREMENT.md
  - apps/web/src/app/orgs/[orgId]/purchases/requisitions/page.tsx

### PROC-002 — Purchase requests

- Module: Procurement and spend management
- Status: **Tested**
- Notes: Purchase requests are the same record as requisitions (PROC-001): draft, submit, approve or reject with a note, cancel with a reason.
- Evidence:
  - packages/accounting-engine/src/procurement.ts
  - apps/api/src/procurement/requisitions.service.ts
  - apps/api/test/requisitions.e2e.test.ts
  - apps/web/e2e/requisitions-flow.test.mjs
  - docs/PROCUREMENT.md

### PROC-003 — RFQs

- Module: Procurement and spend management
- Status: **Tested**
- Notes: Requests for quotation: vendors picked per requisition with a reply-by date; emailed through the mailer and communication policy where the vendor has an address, recorded with the reason otherwise.
- Evidence:
  - packages/accounting-engine/src/procurement.ts
  - apps/api/src/procurement/requisitions.service.ts
  - apps/api/test/requisitions.e2e.test.ts
  - apps/web/e2e/requisitions-flow.test.mjs
  - docs/PROCUREMENT.md
  - apps/web/src/app/orgs/[orgId]/purchases/requisitions/[requisitionId]/page.tsx

### PROC-004 — Supplier quotations

- Module: Procurement and spend management
- Status: **Tested**
- Notes: Supplier quotations recorded per vendor: unit price per line, delivery days, received and valid-until dates, reference; one per vendor; removable before the award.
- Evidence:
  - packages/accounting-engine/src/procurement.ts
  - packages/accounting-engine/test/procurement.test.ts
  - apps/api/src/procurement/requisitions.service.ts
  - apps/api/test/requisitions.e2e.test.ts
  - apps/web/e2e/requisitions-flow.test.mjs
  - docs/PROCUREMENT.md

### PROC-005 — Quotation comparison

- Module: Procurement and spend management
- Status: **Tested**
- Notes: Quotation comparison: complete and valid first, then arrives in time, then lowest total, then shortest delivery; reasons, best price per line, difference from estimate; awarding another quote needs a reason and creates a draft purchase order.
- Evidence:
  - packages/accounting-engine/src/procurement.ts
  - packages/accounting-engine/test/procurement.test.ts
  - apps/api/test/requisitions.e2e.test.ts
  - apps/web/e2e/requisitions-flow.test.mjs
  - docs/PROCUREMENT.md

### PROC-006 — Purchase orders

- Module: Procurement and spend management
- Status: **Tested**
- Notes: Purchase orders are AP-015 (issue, receive, bill, match); requisition awards create draft orders.
- Evidence:
  - apps/api/test/purchase-orders.e2e.test.ts
  - apps/web/e2e/purchase-orders-flow.test.mjs
  - docs/PURCHASE_ORDERS_AND_MATCHING.md

### PROC-007 — Purchase contracts

- Module: Procurement and spend management
- Status: **Tested**
- Notes: Purchase contracts are vendor contracts (AP-032): prices, terms, spend cap, findings on bills.
- Evidence:
  - apps/api/test/vendor-contracts.e2e.test.ts
  - apps/web/e2e/vendor-contracts-flow.test.mjs
  - docs/VENDOR_CONTRACTS.md

### PROC-008 — Approval hierarchies

- Module: Procurement and spend management
- Status: **Tested**
- Notes: Approval hierarchy for requisitions: a second, different approver from one estimated total and an owner or admin for the final approval from another; fixed when sent; set by org.manage, audited.
- Evidence:
  - packages/accounting-engine/src/procurement-approvals.ts
  - packages/accounting-engine/test/procurement-approvals.test.ts
  - apps/api/src/procurement/requisitions.service.ts
  - apps/api/test/procurement-approvals.e2e.test.ts
  - apps/web/e2e/approval-levels-flow.test.mjs
  - docs/PROCUREMENT.md

### PROC-009 — Procurement budgets

- Module: Procurement and spend management
- Status: **Tested**
- Notes: Procurement budgets: the approved budget per account and fiscal year, less posted spend and purchase commitments, on Purchase commitments.
- Evidence:
  - packages/accounting-engine/src/procurement-budget.ts
  - packages/accounting-engine/test/procurement-budget.test.ts
  - apps/api/src/procurement/procurement-budget.service.ts
  - apps/api/test/commitments.e2e.test.ts
  - apps/web/e2e/commitments-flow.test.mjs
  - docs/PROCUREMENT.md

### PROC-010 — Goods receipts

- Module: Procurement and spend management
- Status: **Tested**
- Notes: Goods receipts against purchase orders (AP-016), over-receipt refused, three-way match.
- Evidence:
  - apps/api/test/purchase-orders.e2e.test.ts
  - apps/web/e2e/purchase-orders-flow.test.mjs
  - docs/PURCHASE_ORDERS_AND_MATCHING.md

### PROC-011 — Service receipts

- Module: Procurement and spend management
- Status: **Tested**
- Notes: Service receipts use goods receipts (AP-016): a service line on a purchase order is confirmed delivered by recording the units delivered (hours, visits, months) on a receipt, and three-way matching bills only what was confirmed.
- Evidence:
  - packages/accounting-engine/src/purchase-orders.ts
  - packages/accounting-engine/test/purchase-orders.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/purchase-orders/purchase-orders.service.ts
  - apps/api/src/purchase-orders/matching.ts
  - apps/api/test/purchase-orders.e2e.test.ts
  - apps/web/e2e/purchase-orders-flow.test.mjs
  - docs/PURCHASE_ORDERS_AND_MATCHING.md
  - apps/web/src/app/orgs/[orgId]/purchases/orders/[orderId]/page.tsx

### PROC-012 — Purchase returns

- Module: Procurement and spend management
- Status: **Tested**
- Notes: Purchase returns: goods sent back from a purchase order's receipts lower what is kept and left to bill; billed goods get a draft vendor credit at the order price.
- Evidence:
  - packages/accounting-engine/src/purchase-returns.ts
  - apps/api/src/purchase-orders/purchase-returns.service.ts
  - apps/api/test/purchase-returns.e2e.test.ts
  - apps/web/e2e/purchase-returns-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/purchases/returns/page.tsx
  - docs/PROCUREMENT.md

### PROC-013 — Supplier scorecards

- Module: Procurement and spend management
- Status: **Tested**
- Notes: Supplier scorecards are vendor performance grades.
- Evidence:
  - apps/api/test/vendor-performance.e2e.test.ts
  - apps/web/e2e/vendor-performance-flow.test.mjs
  - docs/VENDOR_PERFORMANCE.md

### PROC-014 — Vendor onboarding

- Module: Procurement and spend management
- Status: **Tested**
- Notes: Vendor onboarding with approval.
- Evidence:
  - apps/api/test/vendor-onboarding.e2e.test.ts
  - apps/web/e2e/vendor-onboarding-flow.test.mjs
  - docs/VENDOR_ONBOARDING.md

### PROC-015 — Contract renewals

- Module: Procurement and spend management
- Status: **Tested**
- Notes: Vendor contract renewals: due from 60 days before the end; renew into a new contract from the day after with a price change, or record not renewing; lapsed contracts listed for 90 days.
- Evidence:
  - packages/accounting-engine/src/contract-renewals.ts
  - packages/accounting-engine/test/contract-renewals.test.ts
  - apps/api/src/vendor-contracts/vendor-contracts.service.ts
  - apps/api/test/contract-renewals.e2e.test.ts
  - apps/web/e2e/contract-renewals-flow.test.mjs
  - docs/PROCUREMENT.md

### PROC-016 — Procurement analytics

- Module: Procurement and spend management
- Status: **Tested**
- Notes: Procurement analytics are the vendor spend report (RPT-016).
- Evidence:
  - apps/api/test/vendor-spend.e2e.test.ts
  - apps/web/e2e/vendor-spend-flow.test.mjs
  - docs/VENDOR_SPEND.md

### PROC-017 — Purchase commitments

- Module: Procurement and spend management
- Status: **Tested**
- Notes: Purchase commitments: issued orders still to bill (net, by quantity not on posted bills) and approved requisitions not yet ordered, by account and fiscal year.
- Evidence:
  - packages/accounting-engine/src/procurement-budget.ts
  - packages/accounting-engine/test/procurement-budget.test.ts
  - apps/api/src/procurement/procurement-budget.service.ts
  - apps/api/test/commitments.e2e.test.ts
  - apps/web/e2e/commitments-flow.test.mjs
  - docs/PROCUREMENT.md

### PROC-018 — Spend categorization

- Module: Procurement and spend management
- Status: **Tested**
- Notes: Spend is categorised by account: bill lines are coded from the vendor's history (AP-026, AP-020) and spend is reported by vendor and account (RPT-016). Rule-based, no AI.
- Evidence:
  - packages/accounting-engine/src/expense-categorization.ts
  - packages/accounting-engine/test/expense-categorization.test.ts
  - apps/api/src/expense-categorization/expense-categorization.service.ts
  - apps/api/test/expense-categorization.e2e.test.ts
  - apps/web/src/components/purchases/bill-coding.tsx
  - apps/web/e2e/expense-categorization-flow.test.mjs
  - docs/EXPENSE_CATEGORIZATION.md
  - apps/web/src/components/ledger/document-form.tsx
  - packages/accounting-engine/src/vendor-spend.ts
  - packages/accounting-engine/test/vendor-spend.test.ts
  - apps/api/src/reports/reports.service.ts
  - apps/api/test/vendor-spend.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/reports/vendor-spend/page.tsx
  - apps/web/e2e/vendor-spend-flow.test.mjs
  - docs/VENDOR_SPEND.md

### PROC-019 — Procurement policy enforcement

- Module: Procurement and spend management
- Status: **Tested**
- Notes: Procurement policy enforcement: approving a requisition over budget needs a note, recorded with the budget check in the audit trail; requesters never approve their own (PROC-001).
- Evidence:
  - packages/accounting-engine/src/procurement-budget.ts
  - packages/accounting-engine/test/procurement-budget.test.ts
  - apps/api/src/procurement/procurement-budget.service.ts
  - apps/api/test/commitments.e2e.test.ts
  - apps/web/e2e/commitments-flow.test.mjs
  - docs/PROCUREMENT.md

### PROC-020 — Budget availability checks

- Module: Procurement and spend management
- Status: **Tested**
- Notes: Budget availability checks on each requisition before approval: available before and after per account, over / nearly spent / no budget.
- Evidence:
  - packages/accounting-engine/src/procurement-budget.ts
  - packages/accounting-engine/test/procurement-budget.test.ts
  - apps/api/src/procurement/procurement-budget.service.ts
  - apps/api/test/commitments.e2e.test.ts
  - apps/web/e2e/commitments-flow.test.mjs
  - docs/PROCUREMENT.md

### PROC-021 — Supplier recommendations

- Module: Procurement and spend management
- Status: **Tested**
- Notes: Supplier recommendations on a requisition: vendors who billed similar items in the last year, by items supplied, lowest last price, recency, with reasons. From the books, no AI.
- Evidence:
  - packages/accounting-engine/src/procurement-insights.ts
  - packages/accounting-engine/test/procurement-insights.test.ts
  - apps/api/src/procurement/procurement-insights.service.ts
  - apps/api/test/procurement-insights.e2e.test.ts
  - apps/web/e2e/requisition-insights-flow.test.mjs
  - docs/PROCUREMENT.md

### PROC-022 — Quote comparison intelligence

- Module: Procurement and spend management
- Status: **Tested**
- Notes: Quote comparison (compareQuotations in procurement.ts): lines covered, total, lead time and validity, with a recommended quote; awarding another needs a reason. Rule-based, no AI.
- Evidence:
  - packages/accounting-engine/src/procurement.ts
  - packages/accounting-engine/test/procurement.test.ts
  - apps/api/test/requisitions.e2e.test.ts
  - apps/web/e2e/requisitions-flow.test.mjs
  - docs/PROCUREMENT.md

### PROC-023 — Spend anomaly detection

- Module: Procurement and spend management
- Status: **Tested**
- Notes: Spend anomalies are the unusual-bill checks (AP-031: amounts and lines against the vendor's earlier bills, bank detail changes) with reviews; bill exceptions against purchase orders are AP-035. Rule-based, no AI.
- Evidence:
  - packages/accounting-engine/src/bill-checks.ts + test/bill-checks.test.ts
  - apps/api/src/bill-checks; MongoDB collection bill_check_reviews
  - /v1/orgs/:orgId/purchases/bill-checks (+ /:documentId, /:documentId/review)
  - apps/api/test/bill-checks.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/purchases/bill-checks, bill page Unusual bill checks card
  - apps/web/e2e/bill-checks-flow.test.mjs
  - docs/BILL_CHECKS.md

### PROC-024 — Contract risk analysis

- Module: Procurement and spend management
- Status: **Tested**
- Notes: Contract risk: spend over the cap, billing outside the term or price, and renewals due or lapsed (AP-032, PROC-015/030). Rule-based, no AI.
- Evidence:
  - packages/accounting-engine/src/contract-compliance.ts
  - packages/accounting-engine/test/contract-compliance.test.ts
  - apps/api/src/vendor-contracts/vendor-contracts.service.ts
  - apps/api/test/vendor-contracts.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/purchases/vendor-contracts/page.tsx
  - apps/web/src/app/orgs/[orgId]/purchases/vendor-contracts/new/page.tsx
  - apps/web/src/app/orgs/[orgId]/purchases/vendor-contracts/[contractId]/page.tsx
  - apps/web/e2e/vendor-contracts-flow.test.mjs
  - docs/VENDOR_CONTRACTS.md
  - packages/accounting-engine/src/contract-renewals.ts
  - packages/accounting-engine/test/contract-renewals.test.ts
  - apps/api/test/contract-renewals.e2e.test.ts
  - apps/web/e2e/contract-renewals-flow.test.mjs
  - docs/PROCUREMENT.md

### PROC-025 — Supplier concentration risk

- Module: Procurement and spend management
- Status: **Tested**
- Notes: Supplier concentration risk is covered by financial dependencies (largest vendors share of purchases).
- Evidence:
  - apps/api/test/financial-dependencies.e2e.test.ts
  - apps/web/e2e/financial-dependencies-flow.test.mjs

### PROC-026 — Procurement savings recommendations

- Module: Procurement and spend management
- Status: **Tested**
- Notes: Procurement savings recommendations: items bought from several vendors at different prices in the last year, with the saving at the lowest unit price. From posted bills, no AI.
- Evidence:
  - packages/accounting-engine/src/procurement-savings.ts
  - packages/accounting-engine/test/procurement-savings.test.ts
  - apps/api/src/procurement/procurement-insights.service.ts
  - apps/api/test/procurement-savings.e2e.test.ts
  - apps/web/e2e/procurement-savings-flow.test.mjs
  - docs/PROCUREMENT.md

### PROC-027 — Purchase demand forecasting

- Module: Procurement and spend management
- Status: **Tested**
- Notes: Purchase demand forecasting: items bought on 3+ days in the last year, median gap and quantity, next expected purchase date and overdue flag. Rule-based, no AI.
- Evidence:
  - packages/accounting-engine/src/procurement-savings.ts
  - packages/accounting-engine/test/procurement-savings.test.ts
  - apps/api/src/procurement/procurement-insights.service.ts
  - apps/api/test/procurement-savings.e2e.test.ts
  - apps/web/e2e/procurement-savings-flow.test.mjs
  - docs/PROCUREMENT.md

### PROC-028 — Duplicate procurement detection

- Module: Procurement and spend management
- Status: **Tested**
- Notes: Duplicate procurement detection: requisitions, open purchase orders and posted bills in the last 90 days with the same kind of item on the same account. Rule-based word matching, no AI.
- Evidence:
  - packages/accounting-engine/src/procurement-insights.ts
  - packages/accounting-engine/test/procurement-insights.test.ts
  - apps/api/src/procurement/procurement-insights.service.ts
  - apps/api/test/procurement-insights.e2e.test.ts
  - apps/web/e2e/requisition-insights-flow.test.mjs
  - docs/PROCUREMENT.md

### PROC-029 — Intelligent sourcing suggestions

- Module: Procurement and spend management
- Status: **Tested**
- Notes: Sourcing suggestions: vendors who billed similar items, ranked by items covered, lowest last price and recency (PROC-021). Rule-based, no AI.
- Evidence:
  - packages/accounting-engine/src/procurement-insights.ts
  - packages/accounting-engine/test/procurement-insights.test.ts
  - apps/api/src/procurement/procurement-insights.service.ts
  - apps/api/test/procurement-insights.e2e.test.ts
  - apps/web/e2e/requisition-insights-flow.test.mjs
  - docs/PROCUREMENT.md

### PROC-030 — Contract renewal alerts

- Module: Procurement and spend management
- Status: **Tested**
- Notes: Contract renewal alerts: CONTRACT_RENEWAL check, warning within the window, critical once lapsed, cleared by a renewal or a decision. No AI: a rule on contract dates.
- Evidence:
  - packages/accounting-engine/src/contract-renewals.ts
  - packages/accounting-engine/test/contract-renewals.test.ts
  - apps/api/src/vendor-contracts/vendor-contracts.service.ts
  - apps/api/test/contract-renewals.e2e.test.ts
  - apps/web/e2e/contract-renewals-flow.test.mjs
  - docs/PROCUREMENT.md
  - apps/api/src/alerts/alerts.service.ts (CONTRACT_RENEWAL)

### EXP-001 — Build a Ramp-style modern expense experience while maintaining original design and implementation

- Module: Expense management
- Status: **Tested**
- Notes: Umbrella: every EXP feature (EXP-002..027) is built and tested: claims, receipts read from photos, cards, trips, policies, categories, risk, reconciliation, routing and evidence.
- Evidence:
  - apps/web/e2e/expenses-flow.test.mjs
  - apps/web/e2e/expense-trips-flow.test.mjs
  - apps/web/e2e/expense-policy-flow.test.mjs
  - apps/web/e2e/expense-categorization-flow.test.mjs
  - apps/web/e2e/expense-risk-flow.test.mjs

### EXP-002 — Employee expense submissions

- Module: Expense management
- Status: **Tested**
- Notes: Employees (new EMPLOYEE role) and other staff create, edit, submit and withdraw their own claims; tax-inclusive amounts with tax split out.
- Evidence:
  - apps/api/test/expenses.e2e.test.ts
  - apps/web/e2e/expenses-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/expenses

### EXP-003 — Mobile receipt capture

- Module: Expense management
- Status: **Tested**
- Notes: On a phone or tablet, the attachments card's Take a photo button opens the rear camera (capture=environment). Large photos are shrunk in the browser to at most 2,000 px as a JPEG before upload, so they fit the 5 MB limit. It works in the phone's browser; there is no native app.
- Evidence:
  - apps/web/e2e/expenses-flow.test.mjs
  - apps/web/src/lib/photo.ts
  - apps/web/src/components/attachments.tsx
  - apps/web/test/photo.test.ts
  - apps/web/e2e/receipt-camera-flow.test.mjs
  - docs/EXPENSE_REPORTS.md

### EXP-004 — OCR

- Module: Expense management
- Status: **Tested**
- Notes: OCR with Tesseract (English model shipped with the API, no outside service) on JPEG/PNG/WebP photos, PDF text layer otherwise. Reads merchant, date, total, subtotal, GST/VAT/cess lines, GSTIN (checked) and currency, each with a confidence and warnings; fills the receipt-matching form (and attaches the photo) and expense claim lines. Only a file scan and an audit event are stored. English only; no line-item split.
- Evidence:
  - packages/tax-engine/src/receipt-reading.ts
  - packages/tax-engine/test/receipt-reading.test.ts
  - apps/api/src/receipt-reading/receipt-reading.service.ts
  - apps/api/test/receipt-reading.e2e.test.ts
  - apps/web/src/components/expenses/receipt-reader.tsx
  - apps/web/e2e/receipt-reading-flow.test.mjs
  - docs/RECEIPT_READING.md

### EXP-005 — Expense categories

- Module: Expense management
- Status: **Tested**
- Notes: Category list with account, guidance, default tax and an always-required receipt rule; employees pick a category on claim lines; per-category limits are policy rules on the category's account, listed with it.
- Evidence:
  - packages/accounting-engine/src/expense-categories.ts
  - packages/accounting-engine/test/expense-categories.test.ts
  - apps/api/src/expense-categories/expense-categories.service.ts
  - apps/api/test/expense-categories.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/expenses/categories/page.tsx
  - apps/web/e2e/expense-categories-flow.test.mjs

### EXP-006 — Mileage claims

- Module: Expense management
- Status: **Tested**
- Notes: Mileage at organisation rates per km (vehicle types as named rates). No map/GPS distance lookup.
- Evidence:
  - packages/accounting-engine/src/allowances.ts + test/allowances.test.ts
  - apps/api/src/expenses/allowances.service.ts; MongoDB collections expense_allowance_rates, expense_claim_allowances
  - /v1/orgs/:orgId/expense-allowance-rates; claim lines with allowance { rateId, quantity, from, to, purpose }
  - apps/api/test/expense-allowances.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/expenses/allowance-rates, claim form line kinds
  - apps/web/e2e/expense-allowances-flow.test.mjs

### EXP-007 — Travel expenses

- Module: Expense management
- Status: **Tested**
- Notes: Business trips: request with purpose, destination, dates and a four-part estimate; approve/reject by someone other than the traveller; traveller links own non-void claims (one trip per claim) and unlinks until approved; cost against the estimate (spent, pending, by category, per day, over-estimate and lines outside the dates). Mileage and per diem come in through claims (EXP-006/008). No booking integration or travel advances.
- Evidence:
  - packages/accounting-engine/src/trip-costs.ts
  - packages/accounting-engine/test/trip-costs.test.ts
  - apps/api/src/expense-trips/expense-trips.service.ts
  - apps/api/test/expense-trips.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/expenses/trips/page.tsx
  - apps/web/src/app/orgs/[orgId]/expenses/trips/[tripId]/page.tsx
  - apps/web/e2e/expense-trips-flow.test.mjs
  - docs/BUSINESS_TRIPS.md

### EXP-008 — Per diem

- Module: Expense management
- Status: **Tested**
- Notes: Per diem at organisation daily rates (places as named rates), whole or half days.
- Evidence:
  - packages/accounting-engine/src/allowances.ts + test/allowances.test.ts
  - apps/api/src/expenses/allowances.service.ts; MongoDB collections expense_allowance_rates, expense_claim_allowances
  - /v1/orgs/:orgId/expense-allowance-rates; claim lines with allowance { rateId, quantity, from, to, purpose }
  - apps/api/test/expense-allowances.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/expenses/allowance-rates, claim form line kinds
  - apps/web/e2e/expense-allowances-flow.test.mjs

### EXP-009 — Reimbursements

- Module: Expense management
- Status: **Tested**
- Notes: One claim at a time, recorded from a bank or cash account (Dr employee reimbursements payable / Cr bank). No batch payouts or bank file generation.
- Evidence:
  - apps/api/test/expenses.e2e.test.ts › is reimbursed from a bank account, which clears what is owed
  - apps/web/e2e/expenses-flow.test.mjs

### EXP-010 — Expense approval workflows

- Module: Expense management
- Status: **Tested**
- Notes: Single-step approval by anyone with approvals.decide other than the claimant (service and database trigger); approval posts the expense.
- Evidence:
  - apps/api/test/expenses.e2e.test.ts
  - apps/web/e2e/expenses-flow.test.mjs

### EXP-011 — Corporate card integration architecture

- Module: Expense management
- Status: **Tested**
- Notes: Provider-agnostic corporate cards: card programmes (one provider, one liability account, t2tc_ token shown once, hash only), corporate cards added by last four digits with holder and monthly limit, freeze/unfreeze/cancel controls the provider reads from the card feed, transactions sent with the token (idempotent by id, settled replaces authorised, refusals with reasons), cardholders explain spending, finance posts it (Dr expense, Cr card account) or excludes it, and spending also on an expense claim by the same person (same amount, within 3 days) is flagged. Full card numbers never reach Talk2Tax. A real provider connection needs that provider's credentials and an adapter calling the card feed.
- Evidence:
  - packages/accounting-engine/src/company-cards.ts
  - packages/accounting-engine/test/company-cards.test.ts
  - apps/api/src/company-cards/company-cards.service.ts
  - apps/api/src/company-cards/company-cards.controller.ts
  - apps/api/test/company-cards.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/expenses/cards/page.tsx
  - apps/web/e2e/company-cards-flow.test.mjs
  - docs/COMPANY_CARDS.md

### EXP-012 — Virtual card integration architecture

- Module: Expense management
- Status: **Tested**
- Notes: Virtual cards on the same card programmes: finance asks for a virtual card (holder, purpose, monthly limit, optional supplier); it waits until the provider confirms it through POST /v1/card-feed/cards/:id/issued with its reference, last four digits and expiry, then its spending flows like a corporate card's. A real provider connection needs that provider's credentials and an adapter calling the card feed.
- Evidence:
  - packages/accounting-engine/src/company-cards.ts
  - packages/accounting-engine/test/company-cards.test.ts
  - apps/api/src/company-cards/company-cards.service.ts
  - apps/api/src/company-cards/company-cards.controller.ts
  - apps/api/test/company-cards.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/expenses/cards/page.tsx
  - apps/web/e2e/company-cards-flow.test.mjs
  - docs/COMPANY_CARDS.md

### EXP-013 — Spending limits

- Module: Expense management
- Status: **Tested**
- Notes: Limits per receipt, day, month (per claimant, across live claims) and claim; by category or for everything.
- Evidence:
  - packages/accounting-engine/src/expense-policy.ts + test/expense-policy.test.ts
  - apps/api/src/expenses/expense-policy.service.ts; MongoDB collection expense_policy_rules
  - /v1/orgs/:orgId/expense-policy-rules; claim.policy; submit 422 POLICY_BLOCKED; approve 422 POLICY_NOTE_REQUIRED
  - apps/api/test/expense-policy.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/expenses/policy, claim detail Expense policy card
  - apps/web/e2e/expense-policy-flow.test.mjs
  - docs/EXPENSE_POLICY.md

### EXP-014 — Department budgets

- Module: Expense management
- Status: **Tested**
- Notes: Department per expense claim line (validated active DEPARTMENT dimension, carried to the journal debit). Yearly budget per department (budgets.manage, audited, department_budgets collection). Report: spent from ledger expense lines with the department, waiting from submitted claims, left, year-end pace; Over / At risk / On track / No budget, worst first. Approvers see per-department impact on a submitted claim. Never blocks. Not built: monthly or per-account budgets, over-budget alerts.
- Evidence:
  - packages/accounting-engine/src/department-budgets.ts
  - packages/accounting-engine/test/department-budgets.test.ts
  - apps/api/src/department-budgets/department-budgets.service.ts
  - apps/api/test/department-budgets.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/expenses/department-budgets/page.tsx
  - apps/web/e2e/department-budgets-flow.test.mjs
  - docs/DEPARTMENT_BUDGETS.md

### EXP-015 — Policy enforcement

- Module: Expense management
- Status: **Tested**
- Notes: Blocking rules stop submission and approval; warnings need the approver's reason.
- Evidence:
  - packages/accounting-engine/src/expense-policy.ts + test/expense-policy.test.ts
  - apps/api/src/expenses/expense-policy.service.ts; MongoDB collection expense_policy_rules
  - /v1/orgs/:orgId/expense-policy-rules; claim.policy; submit 422 POLICY_BLOCKED; approve 422 POLICY_NOTE_REQUIRED
  - apps/api/test/expense-policy.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/expenses/policy, claim detail Expense policy card
  - apps/web/e2e/expense-policy-flow.test.mjs
  - docs/EXPENSE_POLICY.md

### EXP-016 — Expense reconciliation

- Module: Expense management
- Status: **Tested**
- Notes: As of any date: the Employee Reimbursements Payable balance against approved claims not yet reimbursed or voided, with every difference itemised (entries no claim made, claims whose own entries differ); claims owed by employee and age (over 30 days overdue); reimbursements of the last 90 days against imported bank statements (matched, not on the statement once statements run 3+ days past, or awaiting the statement). Read-only and deterministic.
- Evidence:
  - packages/accounting-engine/src/expense-reconciliation.ts
  - packages/accounting-engine/test/expense-reconciliation.test.ts
  - apps/api/src/expenses/expense-reconciliation.service.ts
  - apps/api/test/expense-reconciliation.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/expenses/reconciliation/page.tsx
  - apps/web/e2e/expense-reconciliation-flow.test.mjs
  - docs/EXPENSE_RECONCILIATION.md

### EXP-017 — Expense reporting

- Module: Expense management
- Status: **Tested**
- Notes: Claimed spending in a period by category (expense account), month, person, status and merchant, with filters to one person or category; claimants see only their own. Drafts, rejected and void claims left out. Not built: expense budgets, download.
- Evidence:
  - GET /v1/orgs/:orgId/expense-claims (summary by status)
  - packages/accounting-engine/src/expense-report.ts
  - packages/accounting-engine/test/expense-report.test.ts
  - apps/api/src/expenses/expense-report.service.ts
  - apps/api/test/expense-report.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/expenses/report/page.tsx
  - apps/web/e2e/expense-report-flow.test.mjs
  - docs/EXPENSE_REPORTS.md

### EXP-018 — Duplicate expense detection

- Module: Expense management
- Status: **Tested**
- Notes: Same date and amount on another claim warns on the claim; the exact same receipt file (SHA-256) on another submitted claim or a posted supplier bill is shown to approvers, needs a note to approve and is a serious indicator in Unusual expenses. A new photo of the same receipt is caught only by date and amount.
- Evidence:
  - packages/accounting-engine/test/expenses.test.ts
  - packages/accounting-engine/test/expense-receipt-files.test.ts
  - apps/api/test/expenses.e2e.test.ts › flags a receipt that looks claimed twice
  - apps/api/test/receipt-files.e2e.test.ts
  - apps/api/test/expense-risk.e2e.test.ts
  - apps/web/e2e/same-receipt-file-flow.test.mjs
  - docs/SAME_RECEIPT_FILE.md

### EXP-019 — Receipt-to-transaction matching

- Module: Expense management
- Status: **Tested**
- Notes: Receipts for company-paid spending (merchant, date, amount, file as EXPENSE_RECEIPT attachment) matched to money-out bank statement lines: suggestions scored on amount (exact/within 2%), date gap (<=10 days) and merchant words in the narration, one-to-one, ties never Sure; match one, all sure ones, or undo with a reason; bank spending without a receipt (no match or line attachment). Employees see their own receipts. Read-only on the books; no AI. Not built: OCR, card feeds, email-in receipts.
- Evidence:
  - packages/accounting-engine/src/receipt-matching.ts
  - packages/accounting-engine/test/receipt-matching.test.ts
  - apps/api/src/expense-receipts/expense-receipts.service.ts
  - apps/api/test/expense-receipts.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/expenses/receipts/page.tsx
  - apps/web/e2e/receipt-matching-flow.test.mjs
  - docs/RECEIPT_MATCHING.md

### EXP-020 — Automatic expense categorization

- Module: Expense management
- Status: **Tested**
- Notes: Receipt lines on expense claims suggest the likely expense account while typing: the same merchant on approved and reimbursed claims of the last two years (share of its lines per account), kinds of spending named in the merchant or description (taxi, hotel, restaurant, phone, software...) matched to account names, and description words seen on earlier lines. Up to three accounts with HIGH/MEDIUM/LOW confidence and reasons; nothing is booked until the person presses Use. Rule-based, no AI model.
- Evidence:
  - packages/accounting-engine/src/expense-categorization.ts
  - packages/accounting-engine/test/expense-categorization.test.ts
  - apps/api/src/expense-categorization/expense-categorization.service.ts
  - apps/api/test/expense-categorization.e2e.test.ts
  - apps/web/src/components/expenses/category-suggestion.tsx
  - apps/web/src/components/expenses/claim-form.tsx
  - apps/web/e2e/expense-categorization-flow.test.mjs
  - docs/EXPENSE_CATEGORIZATION.md

### EXP-021 — Missing receipt detection

- Module: Expense management
- Status: **Tested**
- Notes: Claims without receipts with the reason (policy receipt amount, category that always needs one, none); finance asks the claimant (recorded, emailed when set up), who can attach it even after approval. Bank spending without receipts is EXP-019.
- Evidence:
  - packages/accounting-engine/src/missing-receipts.ts
  - packages/accounting-engine/test/missing-receipts.test.ts
  - apps/api/src/missing-receipts/missing-receipts.service.ts
  - apps/api/test/missing-receipts.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/expenses/missing-receipts/page.tsx
  - apps/web/e2e/missing-receipts-flow.test.mjs

### EXP-022 — Policy violation detection

- Module: Expense management
- Status: **Tested**
- Notes: Rule-based detection covers limits, missing receipts, receipt age and possible duplicates. Statistical anomaly checks are shown for a second look and never block: unusual amount (over 3 times the 12-month category median with robust z above 3.5), just under a per-receipt limit, and receipts split around a limit. No machine-learning model is used.
- Evidence:
  - packages/accounting-engine/src/expense-policy.ts + test/expense-policy.test.ts
  - apps/api/src/expenses/expense-policy.service.ts; MongoDB collection expense_policy_rules
  - /v1/orgs/:orgId/expense-policy-rules; claim.policy; submit 422 POLICY_BLOCKED; approve 422 POLICY_NOTE_REQUIRED
  - apps/api/test/expense-policy.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/expenses/policy, claim detail Expense policy card
  - apps/web/e2e/expense-policy-flow.test.mjs
  - docs/EXPENSE_POLICY.md
  - packages/accounting-engine/src/expense-anomalies.ts + test/expense-anomalies.test.ts
  - apps/api/test/expense-anomalies.e2e.test.ts
  - apps/web/e2e/expense-anomalies-flow.test.mjs

### EXP-023 — Unusual expense alerts

- Module: Expense management
- Status: **Tested**
- Notes: Unusual expenses page and the Unusual expense claims alert check: claims submitted in a period with serious or medium warning signs (duplicate receipts across claims, splits around a limit, unusually large, just under a limit, repeatedly just under, old receipts, missing receipts) raise critical or warning alerts that clear when the claim is rejected or voided. Deterministic; no AI model.
- Evidence:
  - packages/accounting-engine/src/expense-risk.ts
  - packages/accounting-engine/test/expense-risk.test.ts
  - apps/api/src/expense-risk/expense-risk.service.ts
  - apps/api/test/expense-risk.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/expenses/risk/page.tsx
  - apps/web/e2e/expense-risk-flow.test.mjs
  - docs/EXPENSE_RISK.md
  - apps/api/src/alerts/alerts.service.ts (UNUSUAL_EXPENSE)

### EXP-024 — Fraud risk indicators

- Module: Expense management
- Status: **Tested**
- Notes: Fraud risk indicators on expense claims across claims and people: the same receipt (date, amount, merchant or category) on another claim, receipts split around a per-receipt limit, someone with 3+ lines just under a limit in 90 days, receipts over 60 days old, receipts of 5,000+ with no file, Sundays and round amounts; a per-claim score (3/2/1 by level) and a People to look at ranking. Signs for review, not proof; deterministic; read-only.
- Evidence:
  - packages/accounting-engine/src/expense-risk.ts
  - packages/accounting-engine/test/expense-risk.test.ts
  - apps/api/src/expense-risk/expense-risk.service.ts
  - apps/api/test/expense-risk.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/expenses/risk/page.tsx
  - apps/web/e2e/expense-risk-flow.test.mjs
  - docs/EXPENSE_RISK.md

### EXP-025 — Expense forecasting

- Module: Expense management
- Status: **Tested**
- Notes: Forecast of expense-claim spending by account for 1-6 months from 12 months of approved/reimbursed claim lines (by spend date): last-3-month average, seasonal factor (0.5-2) with 10+ months of history, range from the 6-month spread, trend vs prior 3 months; irregular accounts listed separately; spent so far, owed to employees and waiting approval. Decimal-only, deterministic. Not built: bills/payroll in this view, department budgets, hand-entered planned spend.
- Evidence:
  - packages/accounting-engine/src/expense-forecast.ts
  - packages/accounting-engine/test/expense-forecast.test.ts
  - apps/api/src/expense-forecast/expense-forecast.service.ts
  - apps/api/test/expense-forecast.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/expenses/forecast/page.tsx
  - apps/web/e2e/expense-forecast-flow.test.mjs
  - docs/EXPENSE_FORECAST.md

### EXP-026 — Intelligent reimbursement routing

- Module: Expense management
- Status: **Tested**
- Notes: Approved claims grouped per person and routed: bank transfer when the employee record (matched by email) has a salary account, cash otherwise, wait for cash when no account has room after the amount kept, needs bank details when there is no cash account. Overdue (>7 days since approval) first; last-used account preferred while it has room. Pay the ready ones in one step through the usual reimbursement journal. Not built: payment files for bank transfers, adding reimbursements to payroll.
- Evidence:
  - packages/accounting-engine/src/reimbursement-routing.ts
  - packages/accounting-engine/test/reimbursement-routing.test.ts
  - apps/api/src/reimbursement-routing/reimbursement-routing.service.ts
  - apps/api/test/reimbursement-routing.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/expenses/reimbursement-routing/page.tsx
  - apps/web/e2e/reimbursement-routing-flow.test.mjs
  - docs/REIMBURSEMENT_ROUTING.md

### EXP-027 — Automated audit evidence collection

- Module: Expense management
- Status: **Tested**
- Notes: Evidence per decided claim collected from the records: receipt files with SHA-256, approver and time, policy exceptions with the approver's note (from the audit trail), posted journal, reimbursement, bank statement match (gap once the statement runs 3+ days past the payment; cash n/a), hash-chained audit events. Gaps-only filter, evidence pack per claim, CSV evidence index with formula guard. Not built: zipped pack of the files themselves.
- Evidence:
  - packages/accounting-engine/src/expense-evidence.ts
  - packages/accounting-engine/test/expense-evidence.test.ts
  - apps/api/src/expense-evidence/expense-evidence.service.ts
  - apps/api/test/expense-evidence.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/expenses/evidence/page.tsx
  - apps/web/src/app/orgs/[orgId]/expenses/evidence/[claimId]/page.tsx
  - apps/web/e2e/expense-evidence-flow.test.mjs
  - docs/EXPENSE_EVIDENCE.md

### TRS-001 — Implement enterprise-grade treasury capabilities

- Module: Treasury management
- Status: **Tested**
- Notes: Umbrella: treasury is covered by TRS-002..028, all tested: cash positioning, liquidity and forecasting, working capital, cash pooling and intercompany funding, debt, covenants and refinancing, investments, currency risk, bank relationships and treasury risk, with nothing executed by the system (TRS-028).
- Evidence:
  - docs/LOANS_AND_TREASURY.md
  - docs/TREASURY_LIQUIDITY.md
  - docs/TREASURY_DEBT.md
  - docs/GROUP_TREASURY.md
  - docs/TREASURY_CASH_POSITION.md
  - apps/web/src/app/orgs/[orgId]/treasury/page.tsx
  - apps/web/src/app/orgs/[orgId]/treasury/cash-position/page.tsx
  - apps/web/src/app/orgs/[orgId]/treasury/liquidity
  - apps/web/src/app/orgs/[orgId]/treasury/debt
  - apps/web/src/app/orgs/[orgId]/treasury/banks
  - apps/web/src/app/orgs/[orgId]/treasury/currency-risk
  - apps/web/src/app/orgs/[orgId]/investments
  - apps/api/test/treasury-liquidity.e2e.test.ts
  - apps/api/test/cash-position.e2e.test.ts
  - apps/web/e2e/cash-position-flow.test.mjs
  - apps/api/test/loans.e2e.test.ts
  - apps/api/test/treasury-debt.e2e.test.ts
  - apps/api/test/treasury-banks.e2e.test.ts
  - apps/api/test/group-treasury.e2e.test.ts
  - apps/api/test/investments.e2e.test.ts
  - apps/api/test/fx-risk.e2e.test.ts

### TRS-002 — Cash positioning

- Module: Treasury management
- Status: **Tested**
- Notes: Cash and bank balances from posted journals and by currency on the treasury overview. Treasury > Cash position adds each bank account's balance as the bank last reported it (bank feed transactions with running balances, feed statement files, or imported statements), its freshness, the difference from the books and the part unmatched statement lines do not explain. Balances by entity are on the group cash pool (TRS-007).
- Evidence:
  - apps/api/src/loans/loans.service.ts
  - apps/api/src/treasury-cash
  - apps/api/test/cash-position.e2e.test.ts
  - apps/api/test/loans.e2e.test.ts
  - apps/api/test/treasury-currencies.e2e.test.ts
  - apps/web/e2e/cash-position-flow.test.mjs
  - apps/web/e2e/loans-flow.test.mjs
  - apps/web/e2e/treasury-currencies-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/treasury/cash-position/page.tsx
  - apps/web/src/app/orgs/[orgId]/treasury/page.tsx
  - docs/LOANS_AND_TREASURY.md
  - docs/TREASURY_CASH_POSITION.md
  - packages/accounting-engine/src/cash-position.ts
  - packages/accounting-engine/test/cash-position.test.ts

### TRS-003 — Bank account visibility

- Module: Treasury management
- Status: **Tested**
- Notes: Bank account visibility on Liquidity: each bank and cash account's book balance (and in its own currency), last statement line, last reconciliation, and checks for no or stale statement, never or long-ago reconciliation, unmatched lines, overdrawn and a feed not delivering, with the share of cash in accounts with a current statement. Not built: live balances straight from the bank.
- Evidence:
  - packages/accounting-engine/src/treasury-liquidity.ts
  - packages/accounting-engine/test/treasury-liquidity.test.ts
  - apps/api/src/treasury-liquidity/treasury-liquidity.service.ts
  - apps/api/test/treasury-liquidity.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/treasury/liquidity/page.tsx
  - apps/web/e2e/liquidity-flow.test.mjs
  - docs/TREASURY_LIQUIDITY.md

### TRS-004 — Cash-flow forecasting

- Module: Treasury management
- Status: **Tested**
- Notes: Covered by the daily cash-flow forecast (open invoices and bills with each contact's payment habits, planned items, three cases, minimum balance, saved forecasts and backtests); Liquidity adds loan installments to it for the shortage prediction.
- Evidence:
  - packages/accounting-engine/src/cashflow.ts
  - apps/api/src/cash-flow/cash-flow.service.ts
  - apps/api/test/cash-flow.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/planning/cash-flow/page.tsx
  - apps/web/e2e/cash-flow-flow.test.mjs
  - docs/CASH_FLOW_FORECAST.md

### TRS-005 — Liquidity monitoring

- Module: Treasury management
- Status: **Tested**
- Notes: Liquidity status (healthy, watch, shortage) from today's cash against the recommended reserve and the 90-day forecast after loan installments, with months of costs covered and runway, plus working capital ratios.
- Evidence:
  - packages/accounting-engine/src/treasury-liquidity.ts
  - packages/accounting-engine/test/treasury-liquidity.test.ts
  - apps/api/src/treasury-liquidity/treasury-liquidity.service.ts
  - apps/api/test/treasury-liquidity.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/treasury/liquidity/page.tsx
  - apps/web/e2e/liquidity-flow.test.mjs
  - docs/TREASURY_LIQUIDITY.md

### TRS-006 — Working capital management

- Module: Treasury management
- Status: **Tested**
- Notes: Working capital on Liquidity: working capital, current, quick and cash ratios, days sales outstanding, days payables outstanding, days of stock and the cash conversion cycle, from today's balances and the last three complete months.
- Evidence:
  - packages/accounting-engine/src/treasury-liquidity.ts
  - packages/accounting-engine/test/treasury-liquidity.test.ts
  - apps/api/src/treasury-liquidity/treasury-liquidity.service.ts
  - apps/api/test/treasury-liquidity.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/treasury/liquidity/page.tsx
  - apps/web/e2e/liquidity-flow.test.mjs
  - docs/TREASURY_LIQUIDITY.md

### TRS-007 — Cash pooling analysis

- Module: Treasury management
- Status: **Tested**
- Notes: Group treasury: each group company's bank and cash against the balance it keeps, group cash in the group currency, same-currency sweeps from surplus to shortfall, and the interest a year they would save. Suggestions only; never moves money.
- Evidence:
  - packages/accounting-engine/src/group-treasury.ts
  - packages/accounting-engine/test/group-treasury.test.ts
  - apps/api/src/group-treasury/group-treasury.service.ts
  - apps/api/test/group-treasury.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/consolidation/[groupId]/treasury/page.tsx
  - apps/web/e2e/group-treasury-flow.test.mjs
  - docs/GROUP_TREASURY.md

### TRS-008 — Intercompany funding

- Module: Treasury management
- Status: **Tested**
- Notes: Intercompany loans between group companies: advances, interest worked out to the day and repayments posted in both companies at once, eliminated exactly in the consolidation, latest event reversible, overdue and interest flags. Same currency only.
- Evidence:
  - packages/accounting-engine/src/group-treasury.ts
  - packages/accounting-engine/test/group-treasury.test.ts
  - apps/api/src/group-treasury/group-treasury.service.ts
  - apps/api/test/group-treasury.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/consolidation/[groupId]/treasury/page.tsx
  - apps/web/e2e/group-treasury-flow.test.mjs
  - docs/GROUP_TREASURY.md
  - apps/api/src/consolidation/consolidation.service.ts

### TRS-009 — Debt management

- Module: Treasury management
- Status: **Tested**
- Notes: Loans kept as a register: money received posted or brought in from opening balances, installments posted from the bank split into principal and interest, prepayments with charges (shorter term or lower installment), floating-rate changes, reversal of the latest entry, closing when repaid, overdue installments, and what is owed within 12 months and later. Not built: covenants, security, drawdowns in tranches, moratorium periods, foreign-currency loans, loans given (receivable).
- Evidence:
  - packages/accounting-engine/src/loans.ts
  - packages/accounting-engine/test/loans.test.ts
  - apps/api/src/loans/loans.service.ts
  - apps/api/test/loans.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/loans
  - apps/web/e2e/loans-flow.test.mjs
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - docs/LOANS_AND_TREASURY.md

### TRS-010 — Loan schedules

- Module: Treasury management
- Status: **Tested**
- Notes: Repayment schedules for EMI and equal-principal loans, previewed as the loan is entered, recomputed after prepayments and rate changes, with installments paid and still to pay. Not built: bullet or balloon repayments, quarterly or irregular installments, step-up EMIs.
- Evidence:
  - packages/accounting-engine/src/loans.ts
  - packages/accounting-engine/test/loans.test.ts
  - apps/api/src/loans/loans.service.ts
  - apps/api/test/loans.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/loans
  - apps/web/e2e/loans-flow.test.mjs
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - docs/LOANS_AND_TREASURY.md

### TRS-011 — Interest calculations

- Module: Treasury management
- Status: **Tested**
- Notes: Interest monthly on the opening balance of each installment period (monthly rests), rounded to the currency; the lender's own split can be recorded instead. Not built: daily-balance interest, interest accrued at month end between installment dates, interest income on deposits.
- Evidence:
  - packages/accounting-engine/src/loans.ts
  - packages/accounting-engine/test/loans.test.ts
  - apps/api/src/loans/loans.service.ts
  - apps/api/test/loans.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/loans
  - apps/web/e2e/loans-flow.test.mjs
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - docs/LOANS_AND_TREASURY.md

### TRS-012 — Investment tracking

- Module: Treasury management
- Status: **Tested**
- Notes: Fixed deposits: placing, interest to date and at maturity, accruals, closing at maturity or early with tax deducted, and reversal. Investments: mutual funds, shares, bonds, treasury bills and commercial paper at weighted-average cost, purchases, sales with the gain and income posted to the books, recorded prices showing the gain not yet realised, flags, and a portfolio with deposits by kind, issuer and maturity. Not built: price feeds, corporate actions, bond premium amortisation.
- Evidence:
  - packages/accounting-engine/src/deposits.ts
  - apps/api/src/deposits/deposits.service.ts
  - apps/api/test/deposits.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/deposits
  - apps/web/e2e/deposits-flow.test.mjs
  - docs/LOANS_AND_TREASURY.md
  - packages/accounting-engine/src/investments.ts
  - packages/accounting-engine/test/investments.test.ts
  - apps/api/src/investments/investments.service.ts
  - apps/api/test/investments.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/investments/page.tsx
  - apps/web/e2e/investments-flow.test.mjs
  - docs/INVESTMENTS.md

### TRS-013 — Foreign exchange exposure

- Module: Treasury management
- Status: **Tested**
- Notes: Exchange rates page shows foreign-currency balances by account and currency at any date, carried and at a chosen rate, and the gain or loss a revaluation would post. No sensitivity ranges or hedging.
- Evidence:
  - packages/accounting-engine/src/fx.ts
  - packages/accounting-engine/test/fx.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/fx/fx.service.ts
  - apps/api/test/fx-revaluation.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/fx/page.tsx
  - apps/web/e2e/fx-revaluation-flow.test.mjs
  - docs/MULTI_CURRENCY.md

### TRS-014 — Currency risk monitoring

- Module: Treasury management
- Status: **Tested**
- Notes: Currency risk page: net position per foreign currency at the latest rate against the books, 30 and 90-day rate moves and range, the effect of 5% and 10% moves, and warnings against limits. Read-only; never trades currency.
- Evidence:
  - packages/accounting-engine/src/fx-risk.ts
  - packages/accounting-engine/test/fx-risk.test.ts
  - apps/api/src/fx/fx-risk.service.ts
  - apps/api/test/fx-risk.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/treasury/currency-risk/page.tsx
  - apps/web/e2e/currency-risk-flow.test.mjs
  - docs/CURRENCY_RISK.md

### TRS-015 — Payment planning

- Module: Treasury management
- Status: **Tested**
- Notes: Covered by the payment schedule (AP-007): bills planned onto payment dates against a cash limit, turned into payment batches.
- Evidence:
  - packages/accounting-engine/src/payment-schedule.ts
  - apps/api/src/payment-batches/payment-schedule.service.ts
  - apps/api/test/payment-schedule.e2e.test.ts
  - apps/web/e2e/payment-schedule-flow.test.mjs
  - docs/PAYMENT_SCHEDULE.md

### TRS-016 — Treasury dashboards

- Module: Treasury management
- Status: **Tested**
- Notes: Treasury overview: cash and bank balances, borrowings (within 12 months and later), net cash or debt, installments due in 30 days and overdue, repayments by month for 12 months, interest paid this financial year, and a check of each loan account in the ledger against the loans. Not built: cash forecast on the same page (see the cash-flow forecast), investments, FX exposure, multi-entity cash pooling.
- Evidence:
  - apps/api/src/loans/loans.service.ts
  - apps/api/test/loans.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/treasury/page.tsx
  - apps/web/e2e/loans-flow.test.mjs
  - docs/LOANS_AND_TREASURY.md

### TRS-017 — Bank relationship management

- Module: Treasury management
- Status: **Tested**
- Notes: Banks with relationship manager, linked ledger accounts and loans, facilities (overdraft and cash credit use from overdrawn balances, term loans from loan balances, others entered), renewals, fees and flags; audited. No bank account numbers stored.
- Evidence:
  - packages/accounting-engine/src/bank-relationships.ts
  - packages/accounting-engine/test/bank-relationships.test.ts
  - apps/api/src/treasury-banks/treasury-banks.service.ts
  - apps/api/test/treasury-banks.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/treasury/banks/page.tsx
  - apps/web/e2e/bank-relationships-flow.test.mjs
  - docs/BANK_RELATIONSHIPS.md
  - apps/api/src/db/collections/bank-relationships.ts

### TRS-018 — Financing scenarios

- Module: Treasury management
- Status: **Tested**
- Notes: Financing options compared: installment, interest and fees, effective annual rate including fees, and debt service coverage and debt to EBITDA once taken.
- Evidence:
  - packages/accounting-engine/src/debt-analysis.ts
  - packages/accounting-engine/test/debt-analysis.test.ts
  - apps/api/src/treasury-debt/treasury-debt.service.ts
  - apps/api/test/treasury-debt.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/treasury/debt/page.tsx
  - apps/web/e2e/debt-covenants-flow.test.mjs
  - docs/TREASURY_DEBT.md

### TRS-019 — Debt covenant tracking

- Module: Treasury management
- Status: **Tested**
- Notes: Loan covenants (debt to equity, debt to EBITDA, debt service coverage, interest cover, current ratio, minimum net worth or cash) tested against the books with headroom, a warning band and the next test date; recorded tests kept for the lender; change and retire, audited. Lender definitions differ: needs professional review.
- Evidence:
  - packages/accounting-engine/src/debt-analysis.ts
  - packages/accounting-engine/test/debt-analysis.test.ts
  - apps/api/src/treasury-debt/treasury-debt.service.ts
  - apps/api/test/treasury-debt.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/treasury/debt/page.tsx
  - apps/web/e2e/debt-covenants-flow.test.mjs
  - docs/TREASURY_DEBT.md
  - apps/api/src/db/collections/debt-covenants.ts

### TRS-020 — Liquidity shortage prediction

- Module: Treasury management
- Status: **Tested**
- Notes: Shortage prediction: the 90-day cash forecast with loan installments taken off on their due dates, the first day below the reserve and below zero in the expected and cautious case, the shortfall, and the invoices to chase and bills to move that would close it.
- Evidence:
  - packages/accounting-engine/src/treasury-liquidity.ts
  - packages/accounting-engine/test/treasury-liquidity.test.ts
  - apps/api/src/treasury-liquidity/treasury-liquidity.service.ts
  - apps/api/test/treasury-liquidity.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/treasury/liquidity/page.tsx
  - apps/web/e2e/liquidity-flow.test.mjs
  - docs/TREASURY_LIQUIDITY.md

### TRS-021 — Optimal cash allocation suggestions

- Module: Treasury management
- Status: **Tested**
- Notes: Cash allocation suggestions: cover overdrafts, place surplus above the reserve and 30 days of net payments in deposit steps, spread cash when one bank holds over 80%, idle accounts, rebuild the reserve. Suggestions only: no money moves.
- Evidence:
  - packages/accounting-engine/src/treasury-liquidity.ts
  - packages/accounting-engine/test/treasury-liquidity.test.ts
  - apps/api/src/treasury-liquidity/treasury-liquidity.service.ts
  - apps/api/test/treasury-liquidity.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/treasury/liquidity/page.tsx
  - apps/web/e2e/liquidity-flow.test.mjs
  - docs/TREASURY_LIQUIDITY.md

### TRS-022 — FX exposure alerts

- Module: Treasury management
- Status: **Tested**
- Notes: Alert rule FX_EXPOSURE (Foreign-currency exposure): position over a limit per currency, a rate move over a set share in 30 days (critical when twice it and against the position), a revaluation loss over an amount, and missing or stale rates.
- Evidence:
  - packages/accounting-engine/src/fx-risk.ts
  - packages/accounting-engine/test/fx-risk.test.ts
  - apps/api/src/fx/fx-risk.service.ts
  - apps/api/test/fx-risk.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/treasury/currency-risk/page.tsx
  - apps/web/e2e/currency-risk-flow.test.mjs
  - docs/CURRENCY_RISK.md
  - packages/accounting-engine/src/alerts.ts
  - apps/api/src/alerts/alerts.service.ts
  - apps/api/test/alerts.e2e.test.ts

### TRS-023 — Payment timing optimization

- Module: Treasury management
- Status: **Tested**
- Notes: Covered by payment priorities with early-payment discounts (AP-029/030) and predicted payment dates (AP-034).
- Evidence:
  - packages/accounting-engine/src/payment-priorities.ts
  - apps/api/test/payment-priorities.e2e.test.ts
  - packages/accounting-engine/src/predictive-payments.ts
  - apps/api/test/predictive-payments.e2e.test.ts
  - docs/PAYMENT_PRIORITIES.md
  - docs/PREDICTIVE_PAYMENTS.md

### TRS-024 — Debt refinancing scenario analysis

- Module: Treasury management
- Status: **Tested**
- Notes: Refinancing an active loan: remaining interest against a new schedule after prepayment charge and fees, net saving, installment change, break-even month and a refinance or keep recommendation.
- Evidence:
  - packages/accounting-engine/src/debt-analysis.ts
  - packages/accounting-engine/test/debt-analysis.test.ts
  - apps/api/src/treasury-debt/treasury-debt.service.ts
  - apps/api/test/treasury-debt.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/treasury/debt/page.tsx
  - apps/web/e2e/debt-covenants-flow.test.mjs
  - docs/TREASURY_DEBT.md

### TRS-025 — Cash reserve recommendations

- Module: Treasury management
- Status: **Tested**
- Notes: Recommended cash reserve: chosen months (default 3) of cash costs plus loan installments due in 90 days; months set under Liquidity settings (audited).
- Evidence:
  - packages/accounting-engine/src/treasury-liquidity.ts
  - packages/accounting-engine/test/treasury-liquidity.test.ts
  - apps/api/src/treasury-liquidity/treasury-liquidity.service.ts
  - apps/api/test/treasury-liquidity.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/treasury/liquidity/page.tsx
  - apps/web/e2e/liquidity-flow.test.mjs
  - docs/TREASURY_LIQUIDITY.md

### TRS-026 — Working capital improvement plans

- Module: Treasury management
- Status: **Tested**
- Notes: Working capital improvement plan: cash released by reaching target DSO, DPO and stock days and by chasing invoices over 60 days late, with steps; targets set under Liquidity settings.
- Evidence:
  - packages/accounting-engine/src/treasury-liquidity.ts
  - packages/accounting-engine/test/treasury-liquidity.test.ts
  - apps/api/src/treasury-liquidity/treasury-liquidity.service.ts
  - apps/api/test/treasury-liquidity.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/treasury/liquidity/page.tsx
  - apps/web/e2e/liquidity-flow.test.mjs
  - docs/TREASURY_LIQUIDITY.md

### TRS-027 — Treasury risk monitoring

- Module: Treasury management
- Status: **Tested**
- Notes: Treasury risk monitoring: cash concentration, facility headroom, renewals, covenants, debt falling due against cash and currency position, each rated low/medium/high with the worst overall. Thresholds need professional review.
- Evidence:
  - packages/accounting-engine/src/bank-relationships.ts
  - packages/accounting-engine/test/bank-relationships.test.ts
  - apps/api/src/treasury-banks/treasury-banks.service.ts
  - apps/api/test/treasury-banks.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/treasury/banks/page.tsx
  - apps/web/e2e/bank-relationships-flow.test.mjs
  - docs/BANK_RELATIONSHIPS.md

### TRS-028 — Do not execute investments, borrowing or fund transfers without explicit authorization and applicable regulatory safeguards

- Module: Treasury management
- Status: **Tested**
- Notes: Treasury pages only suggest or record. The assistant can never transfer funds, place or break deposits, take or repay loans, draw on facilities, invest or buy currency: the server refuses to start if such an action kind is added.
- Evidence:
  - apps/api/src/copilot/copilot.actions.ts
  - apps/api/test/treasury-banks.e2e.test.ts
  - apps/api/test/ai-payment-guard.e2e.test.ts
  - docs/BANK_RELATIONSHIPS.md

### FPA-001 — Create a comprehensive FP&A platform

- Module: Financial planning and analysis
- Status: **Tested**
- Notes: FP&A: budgets, forecasts, cash-flow forecast, digital twin and three-statement financial models with versions, sensitivity and unit economics. See docs/FINANCIAL_MODEL.md.
- Evidence:
  - packages/accounting-engine/src/financial-model.ts
  - packages/accounting-engine/test/financial-model.test.ts
  - apps/api/src/financial-models/financial-models.service.ts
  - apps/api/test/financial-models.e2e.test.ts
  - apps/web/e2e/financial-models-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/planning/models/[modelId]/page.tsx
  - docs/FINANCIAL_MODEL.md

### FPA-002 — Annual budgets

- Module: Financial planning and analysis
- Status: **Tested**
- Notes: Annual budgets per fiscal year for revenue and expense accounts, as numbered versions (empty, copied, or last year's actuals with a percentage change), with an annual amount spread evenly over the months to the paisa. See docs/BUDGETS.md.
- Evidence:
  - packages/accounting-engine/src/budgets.ts
  - packages/accounting-engine/test/budgets.test.ts
  - apps/api/src/budgets
  - apps/api/test/budgets.e2e.test.ts
  - apps/web/e2e/budgets-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/planning/budgets

### FPA-003 — Quarterly budgets

- Module: Financial planning and analysis
- Status: **Tested**
- Notes: Budget lines can be entered by fiscal quarter (dialog and API quarters[]), each spread over its three months to the paisa; variance by quarter already existed.
- Evidence:
  - packages/accounting-engine/src/budgets.ts
  - packages/accounting-engine/test/budgets.test.ts
  - apps/api/test/budgets.e2e.test.ts
  - apps/web/e2e/budgets-flow.test.mjs
  - docs/BUDGETS.md

### FPA-004 — Monthly budgets

- Module: Financial planning and analysis
- Status: **Tested**
- Notes: Twelve monthly amounts per account, entered in a grid or spread from an annual amount; quarters are a reporting view only (no entry by quarter). See docs/BUDGETS.md.
- Evidence:
  - packages/accounting-engine/src/budgets.ts
  - packages/accounting-engine/test/budgets.test.ts
  - apps/api/src/budgets
  - apps/api/test/budgets.e2e.test.ts
  - apps/web/e2e/budgets-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/planning/budgets/[budgetId]

### FPA-005 — Rolling forecasts

- Module: Financial planning and analysis
- Status: **Tested**
- Notes: Rolling forecast: roll a model forward to start this month from current balances as a new version.
- Evidence:
  - packages/accounting-engine/src/financial-model.ts
  - packages/accounting-engine/test/financial-model.test.ts
  - apps/api/src/financial-models/financial-models.service.ts
  - apps/api/test/financial-models.e2e.test.ts
  - apps/web/e2e/financial-models-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/planning/models/[modelId]/page.tsx
  - docs/FINANCIAL_MODEL.md

### FPA-006 — Revenue forecasting

- Module: Financial planning and analysis
- Status: **Tested**
- Notes: Revenue projected from first-month revenue and monthly growth in the financial model.
- Evidence:
  - packages/accounting-engine/src/financial-model.ts
  - packages/accounting-engine/test/financial-model.test.ts
  - apps/api/src/financial-models/financial-models.service.ts
  - apps/api/test/financial-models.e2e.test.ts
  - apps/web/e2e/financial-models-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/planning/models/[modelId]/page.tsx
  - docs/FINANCIAL_MODEL.md

### FPA-007 — Expense forecasting

- Module: Financial planning and analysis
- Status: **Tested**
- Notes: Expenses projected from named operating costs (yearly increases), payroll and depreciation.
- Evidence:
  - packages/accounting-engine/src/financial-model.ts
  - packages/accounting-engine/test/financial-model.test.ts
  - apps/api/src/financial-models/financial-models.service.ts
  - apps/api/test/financial-models.e2e.test.ts
  - apps/web/e2e/financial-models-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/planning/models/[modelId]/page.tsx
  - docs/FINANCIAL_MODEL.md

### FPA-008 — Cash-flow forecasting

- Module: Financial planning and analysis
- Status: **Tested**
- Notes: Daily cash and bank forecast from open invoices and bills at each contact's usual payment delay (last year's settled documents; everyone's history or the due date when fewer than 3), planned receipts and payments (once, weekly, monthly, quarterly, yearly), a low and high case, a minimum-balance warning, and weekly or monthly buckets. Rule-based, no machine learning. See docs/CASH_FLOW_FORECAST.md.
- Evidence:
  - packages/accounting-engine/src/cashflow.ts
  - packages/accounting-engine/test/cashflow.test.ts
  - apps/api/src/cash-flow
  - apps/api/test/cash-flow.e2e.test.ts
  - apps/web/e2e/cash-flow-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/planning/cash-flow

### FPA-009 — Headcount planning

- Module: Financial planning and analysis
- Status: **Tested**
- Notes: Headcount plan in the model: role, count, cost per head, from/to month.
- Evidence:
  - packages/accounting-engine/src/financial-model.ts
  - packages/accounting-engine/test/financial-model.test.ts
  - apps/api/src/financial-models/financial-models.service.ts
  - apps/api/test/financial-models.e2e.test.ts
  - apps/web/e2e/financial-models-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/planning/models/[modelId]/page.tsx
  - docs/FINANCIAL_MODEL.md

### FPA-010 — Department budgets

- Module: Financial planning and analysis
- Status: **Tested**
- Notes: Department budgets (EXP-014).
- Evidence:
  - packages/accounting-engine/src/department-budgets.ts
  - packages/accounting-engine/test/department-budgets.test.ts
  - apps/api/src/department-budgets
  - apps/api/test/department-budgets.e2e.test.ts
  - apps/web/e2e/department-budgets-flow.test.mjs

### FPA-011 — Project budgets

- Module: Financial planning and analysis
- Status: **Tested**
- Notes: Project budgets through job cost sheets (INV-017..020, PROJ).
- Evidence:
  - packages/accounting-engine/src/job-costing.ts
  - packages/accounting-engine/test/job-costing.test.ts
  - apps/api/src/job-costing
  - apps/api/test/job-costing.e2e.test.ts
  - apps/web/e2e/job-costing-flow.test.mjs

### FPA-012 — Capital expenditure planning

- Module: Financial planning and analysis
- Status: **Tested**
- Notes: Capital spending in the model, depreciated straight-line from the month bought.
- Evidence:
  - packages/accounting-engine/src/financial-model.ts
  - packages/accounting-engine/test/financial-model.test.ts
  - apps/api/src/financial-models/financial-models.service.ts
  - apps/api/test/financial-models.e2e.test.ts
  - apps/web/e2e/financial-models-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/planning/models/[modelId]/page.tsx
  - docs/FINANCIAL_MODEL.md

### FPA-013 — Operating expenditure planning

- Module: Financial planning and analysis
- Status: **Tested**
- Notes: Operating costs planned per line with a yearly increase.
- Evidence:
  - packages/accounting-engine/src/financial-model.ts
  - packages/accounting-engine/test/financial-model.test.ts
  - apps/api/src/financial-models/financial-models.service.ts
  - apps/api/test/financial-models.e2e.test.ts
  - apps/web/e2e/financial-models-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/planning/models/[modelId]/page.tsx
  - docs/FINANCIAL_MODEL.md

### FPA-014 — Variance analysis

- Module: Financial planning and analysis
- Status: **Tested**
- Notes: Budget vs actual by month, quarter or year against posted journals: variance, percentage and favourable/unfavourable per account and for revenue, expenses and net income, year to date, periods in progress, unbudgeted accounts flagged. No drill-down or export yet.
- Evidence:
  - packages/accounting-engine/src/budgets.ts
  - packages/accounting-engine/test/budgets.test.ts
  - apps/api/src/budgets
  - apps/api/test/budgets.e2e.test.ts
  - apps/web/e2e/budgets-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/planning/budget-vs-actual

### FPA-015 — Scenario modeling

- Module: Financial planning and analysis
- Status: **Tested**
- Notes: Scenarios (base, upside, downside, other) per model version, compared side by side.
- Evidence:
  - packages/accounting-engine/src/financial-model.ts
  - packages/accounting-engine/test/financial-model.test.ts
  - apps/api/src/financial-models/financial-models.service.ts
  - apps/api/test/financial-models.e2e.test.ts
  - apps/web/e2e/financial-models-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/planning/models/[modelId]/page.tsx
  - docs/FINANCIAL_MODEL.md

### FPA-016 — Driver-based planning

- Module: Financial planning and analysis
- Status: **Tested**
- Notes: Driver-based: every statement line derives from the assumptions.
- Evidence:
  - packages/accounting-engine/src/financial-model.ts
  - packages/accounting-engine/test/financial-model.test.ts
  - apps/api/src/financial-models/financial-models.service.ts
  - apps/api/test/financial-models.e2e.test.ts
  - apps/web/e2e/financial-models-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/planning/models/[modelId]/page.tsx
  - docs/FINANCIAL_MODEL.md

### FPA-017 — Sensitivity analysis

- Module: Financial planning and analysis
- Status: **Tested**
- Notes: Sensitivity: each driver moved up and down by a step, ranked by swing in net income and ending cash.
- Evidence:
  - packages/accounting-engine/src/financial-model.ts
  - packages/accounting-engine/test/financial-model.test.ts
  - apps/api/src/financial-models/financial-models.service.ts
  - apps/api/test/financial-models.e2e.test.ts
  - apps/web/e2e/financial-models-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/planning/models/[modelId]/page.tsx
  - docs/FINANCIAL_MODEL.md

### FPA-018 — Break-even analysis

- Module: Financial planning and analysis
- Status: **Tested**
- Notes: Break-even: first profitable month, cumulative break-even month and break-even revenue.
- Evidence:
  - packages/accounting-engine/src/financial-model.ts
  - packages/accounting-engine/test/financial-model.test.ts
  - apps/api/src/financial-models/financial-models.service.ts
  - apps/api/test/financial-models.e2e.test.ts
  - apps/web/e2e/financial-models-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/planning/models/[modelId]/page.tsx
  - docs/FINANCIAL_MODEL.md

### FPA-019 — Profitability modeling

- Module: Financial planning and analysis
- Status: **Tested**
- Notes: Profitability modelled monthly (gross profit, EBITDA, net income) with break-even.
- Evidence:
  - packages/accounting-engine/src/financial-model.ts
  - packages/accounting-engine/test/financial-model.test.ts
  - apps/api/src/financial-models/financial-models.service.ts
  - apps/api/test/financial-models.e2e.test.ts
  - apps/web/e2e/financial-models-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/planning/models/[modelId]/page.tsx
  - docs/FINANCIAL_MODEL.md

### FPA-020 — Unit economics

- Module: Financial planning and analysis
- Status: **Tested**
- Notes: Unit economics: contribution, payback, lifetime value to acquisition cost.
- Evidence:
  - packages/accounting-engine/src/financial-model.ts
  - packages/accounting-engine/test/financial-model.test.ts
  - apps/api/src/financial-models/financial-models.service.ts
  - apps/api/test/financial-models.e2e.test.ts
  - apps/web/e2e/financial-models-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/planning/models/[modelId]/page.tsx
  - docs/FINANCIAL_MODEL.md

### FPA-021 — Financial KPI management

- Module: Financial planning and analysis
- Status: **Tested**
- Notes: 13 KPIs computed monthly from posted journals (revenue, gross/operating/net margin, opex ratio, current and quick ratio, working capital, liabilities to equity, DSO, DPO, net cash flow, runway), each with its formula, components, previous month, same month last year, 13-month history, and a target (at least / at most) that is met or missed. Fixed catalogue: no custom KPI formulas. See docs/KPIS_AND_MANAGEMENT_REPORTS.md.
- Evidence:
  - packages/accounting-engine/src/kpis.ts
  - packages/accounting-engine/test/kpis.test.ts
  - apps/api/src/kpis
  - apps/api/test/kpis.e2e.test.ts
  - apps/web/e2e/kpis-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/reports/kpis

### FPA-022 — Forecast version control

- Module: Financial planning and analysis
- Status: **Tested**
- Notes: Forecast version control: append-only model versions, compare any two.
- Evidence:
  - packages/accounting-engine/src/financial-model.ts
  - packages/accounting-engine/test/financial-model.test.ts
  - apps/api/src/financial-models/financial-models.service.ts
  - apps/api/test/financial-models.e2e.test.ts
  - apps/web/e2e/financial-models-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/planning/models/[modelId]/page.tsx
  - docs/FINANCIAL_MODEL.md

### FPA-023 — Budget approvals

- Module: Financial planning and analysis
- Status: **Tested**
- Notes: Submit, withdraw, send back with a reason, approve by someone other than the submitter (API and CHECK); one approved version per year, earlier one superseded; approved versions immutable (triggers). Single approval step.
- Evidence:
  - packages/accounting-engine/src/budgets.ts
  - packages/accounting-engine/test/budgets.test.ts
  - apps/api/src/budgets
  - apps/api/test/budgets.e2e.test.ts
  - apps/web/e2e/budgets-flow.test.mjs
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json

### FPA-024 — Forecast accuracy monitoring

- Module: Financial planning and analysis
- Status: **Tested**
- Notes: Saved forecasts are immutable (trigger) and compared day by day with the actual closing cash from posted journals: average miss, bias, share of days inside the range, largest miss. No alerts when accuracy drops.
- Evidence:
  - packages/accounting-engine/src/cashflow.ts
  - packages/accounting-engine/test/cashflow.test.ts
  - apps/api/src/cash-flow
  - apps/api/test/cash-flow.e2e.test.ts
  - apps/web/e2e/cash-flow-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/planning/cash-flow
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json

### FPA-025 — Income statement

- Module: Financial planning and analysis
- Status: **Tested**
- Notes: Projected income statement per month, quarter and year.
- Evidence:
  - packages/accounting-engine/src/financial-model.ts
  - packages/accounting-engine/test/financial-model.test.ts
  - apps/api/src/financial-models/financial-models.service.ts
  - apps/api/test/financial-models.e2e.test.ts
  - apps/web/e2e/financial-models-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/planning/models/[modelId]/page.tsx
  - docs/FINANCIAL_MODEL.md

### FPA-026 — Balance sheet

- Module: Financial planning and analysis
- Status: **Tested**
- Notes: Projected balance sheet; checked to balance every month.
- Evidence:
  - packages/accounting-engine/src/financial-model.ts
  - packages/accounting-engine/test/financial-model.test.ts
  - apps/api/src/financial-models/financial-models.service.ts
  - apps/api/test/financial-models.e2e.test.ts
  - apps/web/e2e/financial-models-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/planning/models/[modelId]/page.tsx
  - docs/FINANCIAL_MODEL.md

### FPA-027 — Cash-flow statement

- Module: Financial planning and analysis
- Status: **Tested**
- Notes: Projected cash-flow statement (operating, investing, financing).
- Evidence:
  - packages/accounting-engine/src/financial-model.ts
  - packages/accounting-engine/test/financial-model.test.ts
  - apps/api/src/financial-models/financial-models.service.ts
  - apps/api/test/financial-models.e2e.test.ts
  - apps/web/e2e/financial-models-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/planning/models/[modelId]/page.tsx
  - docs/FINANCIAL_MODEL.md

### FPA-028 — Changes to financial assumptions must propagate consistently through all three statements

- Module: Financial planning and analysis
- Status: **Tested**
- Notes: Assumptions flow through all three statements; balance check every month (engine test).
- Evidence:
  - packages/accounting-engine/src/financial-model.ts
  - packages/accounting-engine/test/financial-model.test.ts
  - apps/api/src/financial-models/financial-models.service.ts
  - apps/api/test/financial-models.e2e.test.ts
  - apps/web/e2e/financial-models-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/planning/models/[modelId]/page.tsx
  - docs/FINANCIAL_MODEL.md

### FPA-029 — 30-day forecasts

- Module: Financial planning and analysis
- Status: **Tested**
- Notes: 30-day horizon of the cash-flow forecast (weekly buckets). Cash only: not a profit or balance sheet forecast.
- Evidence:
  - packages/accounting-engine/src/cashflow.ts
  - packages/accounting-engine/test/cashflow.test.ts
  - apps/api/src/cash-flow
  - apps/api/test/cash-flow.e2e.test.ts
  - apps/web/e2e/cash-flow-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/planning/cash-flow

### FPA-030 — 60-day forecasts

- Module: Financial planning and analysis
- Status: **Tested**
- Notes: 60-day horizon of the cash-flow forecast (weekly buckets). Cash only: not a profit or balance sheet forecast.
- Evidence:
  - packages/accounting-engine/src/cashflow.ts
  - packages/accounting-engine/test/cashflow.test.ts
  - apps/api/src/cash-flow
  - apps/api/test/cash-flow.e2e.test.ts
  - apps/web/e2e/cash-flow-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/planning/cash-flow

### FPA-031 — 90-day forecasts

- Module: Financial planning and analysis
- Status: **Tested**
- Notes: 90-day horizon of the cash-flow forecast (weekly buckets). Cash only: not a profit or balance sheet forecast.
- Evidence:
  - packages/accounting-engine/src/cashflow.ts
  - packages/accounting-engine/test/cashflow.test.ts
  - apps/api/src/cash-flow
  - apps/api/test/cash-flow.e2e.test.ts
  - apps/web/e2e/cash-flow-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/planning/cash-flow

### FPA-032 — 180-day forecasts

- Module: Financial planning and analysis
- Status: **Tested**
- Notes: 180-day horizon of the cash-flow forecast (monthly buckets). Cash only: not a profit or balance sheet forecast.
- Evidence:
  - packages/accounting-engine/src/cashflow.ts
  - packages/accounting-engine/test/cashflow.test.ts
  - apps/api/src/cash-flow
  - apps/api/test/cash-flow.e2e.test.ts
  - apps/web/e2e/cash-flow-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/planning/cash-flow

### FPA-033 — 365-day forecasts

- Module: Financial planning and analysis
- Status: **Tested**
- Notes: 365-day horizon of the cash-flow forecast (monthly buckets). Cash only: not a profit or balance sheet forecast.
- Evidence:
  - packages/accounting-engine/src/cashflow.ts
  - packages/accounting-engine/test/cashflow.test.ts
  - apps/api/src/cash-flow
  - apps/api/test/cash-flow.e2e.test.ts
  - apps/web/e2e/cash-flow-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/planning/cash-flow

### FPA-034 — Multi-year strategic forecasts

- Module: Financial planning and analysis
- Status: **Tested**
- Notes: Models of up to 60 months, rolled up by year.
- Evidence:
  - packages/accounting-engine/src/financial-model.ts
  - packages/accounting-engine/test/financial-model.test.ts
  - apps/api/src/financial-models/financial-models.service.ts
  - apps/api/test/financial-models.e2e.test.ts
  - apps/web/e2e/financial-models-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/planning/models/[modelId]/page.tsx
  - docs/FINANCIAL_MODEL.md

### FPA-035 — Provide confidence intervals and model backtesting

- Module: Financial planning and analysis
- Status: **Implemented**
- Notes: Backtesting: a forecast rebuilt from the books as they stood on an earlier day (up to 2 years back), saved and measured against actual cash. The range is the 25th to 75th percentile of payment delays, not a statistical confidence interval; backtests use today's planned items. Kept below Tested until a real interval model exists.
- Evidence:
  - packages/accounting-engine/src/cashflow.ts
  - packages/accounting-engine/test/cashflow.test.ts
  - apps/api/src/cash-flow
  - apps/api/test/cash-flow.e2e.test.ts
  - apps/web/e2e/cash-flow-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/planning/cash-flow

### TWIN-001 — This must be a signature differentiator

- Module: Financial digital twin
- Status: **Tested**
- Notes: Umbrella: the financial digital twin is covered by TWIN-002..028, all tested: a driver model built from the organisation's own posted figures, revenue, cost, hiring, expansion, pricing, tax, debt, investment, supplier, churn, currency, downturn, inflation and working-capital scenarios, missing inputs, surfaces and comparisons, and the war room (WAR-*) where a team works a scenario live to an approved decision with AI-written briefs.
- Evidence:
  - docs/DIGITAL_TWIN.md
  - docs/WAR_ROOM.md
  - packages/accounting-engine/src/twin.ts
  - packages/accounting-engine/src/twin-insights.ts
  - packages/accounting-engine/src/budget-simulation.ts
  - packages/accounting-engine/src/war-room-live.ts
  - apps/web/src/app/orgs/[orgId]/planning/twin
  - packages/accounting-engine/test/twin.test.ts
  - apps/api/test/twin.e2e.test.ts
  - apps/web/e2e/twin-flow.test.mjs
  - apps/api/test/war-room.e2e.test.ts
  - apps/web/e2e/war-room-flow.test.mjs
  - apps/api/test/war-room-live.e2e.test.ts
  - apps/web/e2e/war-room-live-flow.test.mjs

### TWIN-002 — Create a simulation environment representing an organization's financial structure and operating drivers

- Module: Financial digital twin
- Status: **Tested**
- Notes: Monthly driver model built from the last 3, 6 or 12 months of posted figures: revenue as volume x price x exchange rate, cost of sales following volume, payroll, other costs, receivables and payables days, cash, and tax.
- Evidence:
  - packages/accounting-engine/src/twin.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/twin/twin.service.ts
  - apps/web/src/components/twin/scenario-builder.tsx
  - packages/accounting-engine/test/twin.test.ts
  - apps/api/test/twin.e2e.test.ts
  - apps/web/e2e/twin-flow.test.mjs
  - docs/DIGITAL_TWIN.md

### TWIN-003 — Revenue simulations

- Module: Financial digital twin
- Status: **Tested**
- Notes: Revenue growth per month, from a chosen month.
- Evidence:
  - packages/accounting-engine/src/twin.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/twin/twin.service.ts
  - apps/web/src/components/twin/scenario-builder.tsx
  - packages/accounting-engine/test/twin.test.ts
  - apps/api/test/twin.e2e.test.ts
  - apps/web/e2e/twin-flow.test.mjs
  - docs/DIGITAL_TWIN.md

### TWIN-004 — Expense simulations

- Module: Financial digital twin
- Status: **Tested**
- Notes: Expense change by percentage and/or monthly amount on operating costs, payroll or cost of sales.
- Evidence:
  - packages/accounting-engine/src/twin.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/twin/twin.service.ts
  - apps/web/src/components/twin/scenario-builder.tsx
  - packages/accounting-engine/test/twin.test.ts
  - apps/api/test/twin.e2e.test.ts
  - apps/web/e2e/twin-flow.test.mjs
  - docs/DIGITAL_TWIN.md

### TWIN-005 — Hiring scenarios

- Module: Financial digital twin
- Status: **Tested**
- Notes: People, monthly cost each, one-off cost each, from a month.
- Evidence:
  - packages/accounting-engine/src/twin.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/twin/twin.service.ts
  - apps/web/src/components/twin/scenario-builder.tsx
  - packages/accounting-engine/test/twin.test.ts
  - apps/api/test/twin.e2e.test.ts
  - apps/web/e2e/twin-flow.test.mjs
  - docs/DIGITAL_TWIN.md

### TWIN-006 — Expansion scenarios

- Module: Financial digital twin
- Status: **Tested**
- Notes: One-off cost, running cost, and revenue ramping to full speed.
- Evidence:
  - packages/accounting-engine/src/twin.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/twin/twin.service.ts
  - apps/web/src/components/twin/scenario-builder.tsx
  - packages/accounting-engine/test/twin.test.ts
  - apps/api/test/twin.e2e.test.ts
  - apps/web/e2e/twin-flow.test.mjs
  - docs/DIGITAL_TWIN.md

### TWIN-007 — Product pricing scenarios

- Module: Financial digital twin
- Status: **Tested**
- Notes: Price change with a volume response; cost of sales follows volume, not price.
- Evidence:
  - packages/accounting-engine/src/twin.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/twin/twin.service.ts
  - apps/web/src/components/twin/scenario-builder.tsx
  - packages/accounting-engine/test/twin.test.ts
  - apps/api/test/twin.e2e.test.ts
  - apps/web/e2e/twin-flow.test.mjs
  - docs/DIGITAL_TWIN.md

### TWIN-008 — Tax impact scenarios

- Module: Financial digital twin
- Status: **Tested**
- Notes: Income tax rate on profit before tax; losses get no relief (documented simplification). Rate comes from the scenario, else history, else none (asked for).
- Evidence:
  - packages/accounting-engine/src/twin.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/twin/twin.service.ts
  - apps/web/src/components/twin/scenario-builder.tsx
  - packages/accounting-engine/test/twin.test.ts
  - apps/api/test/twin.e2e.test.ts
  - apps/web/e2e/twin-flow.test.mjs
  - docs/DIGITAL_TWIN.md

### TWIN-009 — Debt scenarios

- Module: Financial digital twin
- Status: **Tested**
- Notes: New loan repaid by EMI from the month after; interest through profit, principal through cash.
- Evidence:
  - packages/accounting-engine/src/twin.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/twin/twin.service.ts
  - apps/web/src/components/twin/scenario-builder.tsx
  - packages/accounting-engine/test/twin.test.ts
  - apps/api/test/twin.e2e.test.ts
  - apps/web/e2e/twin-flow.test.mjs
  - docs/DIGITAL_TWIN.md

### TWIN-010 — Investment scenarios

- Module: Financial digital twin
- Status: **Tested**
- Notes: Asset purchase depreciated straight-line from the month after.
- Evidence:
  - packages/accounting-engine/src/twin.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/twin/twin.service.ts
  - apps/web/src/components/twin/scenario-builder.tsx
  - packages/accounting-engine/test/twin.test.ts
  - apps/api/test/twin.e2e.test.ts
  - apps/web/e2e/twin-flow.test.mjs
  - docs/DIGITAL_TWIN.md

### TWIN-011 — Supplier cost scenarios

- Module: Financial digital twin
- Status: **Tested**
- Notes: Supplier cost change on cost of sales.
- Evidence:
  - packages/accounting-engine/src/twin.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/twin/twin.service.ts
  - apps/web/src/components/twin/scenario-builder.tsx
  - packages/accounting-engine/test/twin.test.ts
  - apps/api/test/twin.e2e.test.ts
  - apps/web/e2e/twin-flow.test.mjs
  - docs/DIGITAL_TWIN.md

### TWIN-012 — Customer churn scenarios

- Module: Financial digital twin
- Status: **Tested**
- Notes: Monthly compounding churn on volume.
- Evidence:
  - packages/accounting-engine/src/twin.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/twin/twin.service.ts
  - apps/web/src/components/twin/scenario-builder.tsx
  - packages/accounting-engine/test/twin.test.ts
  - apps/api/test/twin.e2e.test.ts
  - apps/web/e2e/twin-flow.test.mjs
  - docs/DIGITAL_TWIN.md

### TWIN-013 — Currency fluctuations

- Module: Financial digital twin
- Status: **Tested**
- Notes: Share of revenue in foreign currency and a rate change.
- Evidence:
  - packages/accounting-engine/src/twin.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/twin/twin.service.ts
  - apps/web/src/components/twin/scenario-builder.tsx
  - packages/accounting-engine/test/twin.test.ts
  - apps/api/test/twin.e2e.test.ts
  - apps/web/e2e/twin-flow.test.mjs
  - docs/DIGITAL_TWIN.md

### TWIN-014 — Market downturn scenarios

- Module: Financial digital twin
- Status: **Tested**
- Notes: Revenue drop and slower collections, for a number of months or for good.
- Evidence:
  - packages/accounting-engine/src/twin.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/twin/twin.service.ts
  - apps/web/src/components/twin/scenario-builder.tsx
  - packages/accounting-engine/test/twin.test.ts
  - apps/api/test/twin.e2e.test.ts
  - apps/web/e2e/twin-flow.test.mjs
  - docs/DIGITAL_TWIN.md

### TWIN-015 — Inflation scenarios

- Module: Financial digital twin
- Status: **Tested**
- Notes: Yearly cost inflation compounded monthly.
- Evidence:
  - packages/accounting-engine/src/twin.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/twin/twin.service.ts
  - apps/web/src/components/twin/scenario-builder.tsx
  - packages/accounting-engine/test/twin.test.ts
  - apps/api/test/twin.e2e.test.ts
  - apps/web/e2e/twin-flow.test.mjs
  - docs/DIGITAL_TWIN.md

### TWIN-016 — Working capital scenarios

- Module: Financial digital twin
- Status: **Tested**
- Notes: Collection and payment days changes, flowing through receivables and payables.
- Evidence:
  - packages/accounting-engine/src/twin.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/twin/twin.service.ts
  - apps/web/src/components/twin/scenario-builder.tsx
  - packages/accounting-engine/test/twin.test.ts
  - apps/api/test/twin.e2e.test.ts
  - apps/web/e2e/twin-flow.test.mjs
  - docs/DIGITAL_TWIN.md

### TWIN-017 — Identify missing assumptions

- Module: Financial digital twin
- Status: **Tested**
- Notes: Gaps listed as Inputs to confirm: no tax rate (none in the scenario or history), no revenue in the baseline, no inflation over horizons beyond 12 months, and no investment when hiring five or more people.
- Evidence:
  - packages/accounting-engine/src/twin.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/twin/twin.service.ts
  - apps/web/src/components/twin/scenario-builder.tsx
  - packages/accounting-engine/test/twin.test.ts
  - apps/api/test/twin.e2e.test.ts
  - apps/web/e2e/twin-flow.test.mjs
  - docs/DIGITAL_TWIN.md

### TWIN-018 — Request necessary inputs

- Module: Financial digital twin
- Status: **Tested**
- Notes: Each missing input is asked as a question, with an Add button for the change it needs.
- Evidence:
  - packages/accounting-engine/src/twin.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/twin/twin.service.ts
  - apps/web/src/components/twin/scenario-builder.tsx
  - packages/accounting-engine/test/twin.test.ts
  - apps/api/test/twin.e2e.test.ts
  - apps/web/e2e/twin-flow.test.mjs
  - docs/DIGITAL_TWIN.md

### TWIN-019 — Generate scenarios

- Module: Financial digital twin
- Status: **Tested**
- Notes: Nine ready-made templates plus a builder with 15 kinds of change. Templates are fixed placeholder figures, not AI-generated.
- Evidence:
  - packages/accounting-engine/src/twin.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/twin/twin.service.ts
  - apps/web/src/components/twin/scenario-builder.tsx
  - packages/accounting-engine/test/twin.test.ts
  - apps/api/test/twin.e2e.test.ts
  - apps/web/e2e/twin-flow.test.mjs
  - docs/DIGITAL_TWIN.md

### TWIN-020 — Estimate financial consequences

- Module: Financial digital twin
- Status: **Tested**
- Notes: Monthly projection of revenue, costs, EBITDA, depreciation, interest, tax, net profit, cash flow and closing cash.
- Evidence:
  - packages/accounting-engine/src/twin.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/twin/twin.service.ts
  - apps/web/src/components/twin/scenario-builder.tsx
  - packages/accounting-engine/test/twin.test.ts
  - apps/api/test/twin.e2e.test.ts
  - apps/web/e2e/twin-flow.test.mjs
  - docs/DIGITAL_TWIN.md

### TWIN-021 — Calculate cash requirements

- Module: Financial digital twin
- Status: **Tested**
- Notes: Lowest cash, the month cash runs out, and cash to raise to stay above the buffer.
- Evidence:
  - packages/accounting-engine/src/twin.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/twin/twin.service.ts
  - apps/web/src/components/twin/scenario-builder.tsx
  - packages/accounting-engine/test/twin.test.ts
  - apps/api/test/twin.e2e.test.ts
  - apps/web/e2e/twin-flow.test.mjs
  - docs/DIGITAL_TWIN.md

### TWIN-022 — Estimate profitability

- Module: Financial digital twin
- Status: **Tested**
- Notes: Net profit and margin over the horizon, and break-even month.
- Evidence:
  - packages/accounting-engine/src/twin.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/twin/twin.service.ts
  - apps/web/src/components/twin/scenario-builder.tsx
  - packages/accounting-engine/test/twin.test.ts
  - apps/api/test/twin.e2e.test.ts
  - apps/web/e2e/twin-flow.test.mjs
  - docs/DIGITAL_TWIN.md

### TWIN-023 — Identify key risks

- Module: Financial digital twin
- Status: **Tested**
- Notes: Rule-based risks, each High/Medium/Low: cash runs out (with the amount to raise), cash below the buffer, a loss over the horizon, ending loss-making, thin gross margin, growing receivables, weak loan-payment cover, and a short history.
- Evidence:
  - packages/accounting-engine/src/twin.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/twin/twin.service.ts
  - apps/web/src/components/twin/scenario-builder.tsx
  - packages/accounting-engine/test/twin.test.ts
  - apps/api/test/twin.e2e.test.ts
  - apps/web/e2e/twin-flow.test.mjs
  - docs/DIGITAL_TWIN.md

### TWIN-024 — Compare alternatives

- Module: Financial digital twin
- Status: **Tested**
- Notes: Up to five saved scenarios side by side with no change, same baseline and horizon.
- Evidence:
  - packages/accounting-engine/src/twin.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/twin/twin.service.ts
  - apps/web/src/components/twin/scenario-builder.tsx
  - packages/accounting-engine/test/twin.test.ts
  - apps/api/test/twin.e2e.test.ts
  - apps/web/e2e/twin-flow.test.mjs
  - docs/DIGITAL_TWIN.md

### TWIN-025 — Explain assumptions

- Module: Financial digital twin
- Status: **Tested**
- Notes: Every change and baseline figure explained in words in the Assumptions list.
- Evidence:
  - packages/accounting-engine/src/twin.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/twin/twin.service.ts
  - apps/web/src/components/twin/scenario-builder.tsx
  - packages/accounting-engine/test/twin.test.ts
  - apps/api/test/twin.e2e.test.ts
  - apps/web/e2e/twin-flow.test.mjs
  - docs/DIGITAL_TWIN.md

### TWIN-026 — Save the scenario

- Module: Financial digital twin
- Status: **Tested**
- Notes: Saved per organisation with name, description, baseline and horizon; re-run against the latest actuals on every open; audited.
- Evidence:
  - packages/accounting-engine/src/twin.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/twin/twin.service.ts
  - apps/web/src/components/twin/scenario-builder.tsx
  - packages/accounting-engine/test/twin.test.ts
  - apps/api/test/twin.e2e.test.ts
  - apps/web/e2e/twin-flow.test.mjs
  - docs/DIGITAL_TWIN.md

### TWIN-027 — Simulations must remain separate from actual accounting records

- Module: Financial digital twin
- Status: **Tested**
- Notes: Scenarios are stored only as inputs in twin_scenarios; nothing posts to the ledger (API and browser tests count journals before and after).
- Evidence:
  - packages/accounting-engine/src/twin.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/twin/twin.service.ts
  - apps/web/src/components/twin/scenario-builder.tsx
  - packages/accounting-engine/test/twin.test.ts
  - apps/api/test/twin.e2e.test.ts
  - apps/web/e2e/twin-flow.test.mjs
  - docs/DIGITAL_TWIN.md

### TWIN-028 — Provide clear visual differentiation between actual, forecast and hypothetical figures

- Module: Financial digital twin
- Status: **Tested**
- Notes: Actual months solid, hypothetical dashed over a shaded band, every projected figure labelled hypothetical. The separate cash-flow forecast stays on its own page and is not overlaid here.
- Evidence:
  - packages/accounting-engine/src/twin.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/twin/twin.service.ts
  - apps/web/src/components/twin/scenario-builder.tsx
  - packages/accounting-engine/test/twin.test.ts
  - apps/api/test/twin.e2e.test.ts
  - apps/web/e2e/twin-flow.test.mjs
  - docs/DIGITAL_TWIN.md

### VCFO-001 — Build a sophisticated AI Virtual CFO

- Module: AI Virtual CFO
- Status: **Implementing**
- Notes: Virtual CFO built: health score, nine analyses, nine worked questions, board packs and investor updates with a checked AI summary. Peer benchmarking and configurable thresholds are not built.
- Evidence:
  - packages/accounting-engine/src/cfo.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/cfo/cfo.service.ts
  - apps/web/src/app/orgs/[orgId]/cfo/page.tsx
  - packages/accounting-engine/test/cfo.test.ts
  - apps/api/test/cfo.e2e.test.ts
  - apps/web/e2e/cfo-flow.test.mjs
  - docs/VIRTUAL_CFO.md

### VCFO-002 — Financial health assessment

- Module: AI Virtual CFO
- Status: **Tested**
- Notes: Health score out of 100 from five stated rules (liquidity, profitability, working capital, growth, solvency) with a grade.
- Evidence:
  - packages/accounting-engine/src/cfo.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/cfo/cfo.service.ts
  - apps/web/src/app/orgs/[orgId]/cfo/page.tsx
  - packages/accounting-engine/test/cfo.test.ts
  - apps/api/test/cfo.e2e.test.ts
  - apps/web/e2e/cfo-flow.test.mjs
  - docs/VIRTUAL_CFO.md

### VCFO-003 — Executive financial summaries

- Module: AI Virtual CFO
- Status: **Integration pending**
- Notes: Deterministic headline on every assessment; AI executive summary of packs written from the facts and rejected if it quotes any figure not in them. Tested against the scripted model and the local stand-in; needs a live check with a Claude key.
- Evidence:
  - packages/accounting-engine/src/cfo.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/cfo/cfo.service.ts
  - apps/web/src/app/orgs/[orgId]/cfo/page.tsx
  - apps/web/src/app/orgs/[orgId]/cfo/reports/[reportId]/page.tsx
  - packages/accounting-engine/test/cfo.test.ts
  - apps/api/test/cfo.e2e.test.ts
  - apps/web/e2e/cfo-flow.test.mjs
  - docs/VIRTUAL_CFO.md

### VCFO-004 — Strategic financial recommendations

- Module: AI Virtual CFO
- Status: **Tested**
- Notes: Recommendations from areas needing action, then watch, with priority, link and required approval.
- Evidence:
  - packages/accounting-engine/src/cfo.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/cfo/cfo.service.ts
  - apps/web/src/app/orgs/[orgId]/cfo/page.tsx
  - packages/accounting-engine/test/cfo.test.ts
  - apps/api/test/cfo.e2e.test.ts
  - apps/web/e2e/cfo-flow.test.mjs
  - docs/VIRTUAL_CFO.md

### VCFO-005 — Liquidity analysis

- Module: AI Virtual CFO
- Status: **Tested**
- Notes: Liquidity: cash, current and quick ratios, monthly change in cash, runway, 90-day forecast lowest point against the minimum balance.
- Evidence:
  - packages/accounting-engine/src/cfo.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/cfo/cfo.service.ts
  - apps/web/src/app/orgs/[orgId]/cfo/page.tsx
  - packages/accounting-engine/test/cfo.test.ts
  - apps/api/test/cfo.e2e.test.ts
  - apps/web/e2e/cfo-flow.test.mjs
  - docs/VIRTUAL_CFO.md

### VCFO-006 — Profitability analysis

- Module: AI Virtual CFO
- Status: **Tested**
- Notes: Profitability: revenue, gross, operating and net profit and margins over three months against the previous three and last year.
- Evidence:
  - packages/accounting-engine/src/cfo.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/cfo/cfo.service.ts
  - apps/web/src/app/orgs/[orgId]/cfo/page.tsx
  - packages/accounting-engine/test/cfo.test.ts
  - apps/api/test/cfo.e2e.test.ts
  - apps/web/e2e/cfo-flow.test.mjs
  - docs/VIRTUAL_CFO.md

### VCFO-007 — Working capital analysis

- Module: AI Virtual CFO
- Status: **Tested**
- Notes: Working capital: DSO, DPO, days inventory, cash conversion cycle, overdue receivables.
- Evidence:
  - packages/accounting-engine/src/cfo.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/cfo/cfo.service.ts
  - apps/web/src/app/orgs/[orgId]/cfo/page.tsx
  - packages/accounting-engine/test/cfo.test.ts
  - apps/api/test/cfo.e2e.test.ts
  - apps/web/e2e/cfo-flow.test.mjs
  - docs/VIRTUAL_CFO.md

### VCFO-008 — Revenue growth analysis

- Module: AI Virtual CFO
- Status: **Tested**
- Notes: Revenue growth: three months against the three before and last year, 12 against the 12 before, largest customer share.
- Evidence:
  - packages/accounting-engine/src/cfo.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/cfo/cfo.service.ts
  - apps/web/src/app/orgs/[orgId]/cfo/page.tsx
  - packages/accounting-engine/test/cfo.test.ts
  - apps/api/test/cfo.e2e.test.ts
  - apps/web/e2e/cfo-flow.test.mjs
  - docs/VIRTUAL_CFO.md

### VCFO-009 — Cost reduction recommendations

- Module: AI Virtual CFO
- Status: **Tested**
- Notes: Cost reduction: expense lines up more than 15% on the six months before, with the monthly saving and who approves a cut.
- Evidence:
  - packages/accounting-engine/src/cfo.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/cfo/cfo.service.ts
  - apps/web/src/app/orgs/[orgId]/cfo/page.tsx
  - packages/accounting-engine/test/cfo.test.ts
  - apps/api/test/cfo.e2e.test.ts
  - apps/web/e2e/cfo-flow.test.mjs
  - docs/VIRTUAL_CFO.md

### VCFO-010 — Financial risk detection

- Module: AI Virtual CFO
- Status: **Tested**
- Notes: Risk detection: runway, forecast below minimum, losses, negative equity, interest cover, concentration, overdue filings, high alerts.
- Evidence:
  - packages/accounting-engine/src/cfo.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/cfo/cfo.service.ts
  - apps/web/src/app/orgs/[orgId]/cfo/page.tsx
  - packages/accounting-engine/test/cfo.test.ts
  - apps/api/test/cfo.e2e.test.ts
  - apps/web/e2e/cfo-flow.test.mjs
  - docs/VIRTUAL_CFO.md

### VCFO-011 — Scenario analysis

- Module: AI Virtual CFO
- Status: **Tested**
- Notes: Scenario analysis: 10% salary rise measured on the digital twin; planning section counts saved, approved and waiting scenarios; links to the twin and war room.
- Evidence:
  - packages/accounting-engine/src/cfo.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/cfo/cfo.service.ts
  - apps/web/src/app/orgs/[orgId]/cfo/page.tsx
  - packages/accounting-engine/test/cfo.test.ts
  - apps/api/test/cfo.e2e.test.ts
  - apps/web/e2e/cfo-flow.test.mjs
  - docs/VIRTUAL_CFO.md

### VCFO-012 — Board reporting

- Module: AI Virtual CFO
- Status: **Tested**
- Notes: Board packs: every area, recommendations, commentary, checked AI summary, refresh while draft, finalise (immutable at the database level), print.
- Evidence:
  - packages/accounting-engine/src/cfo.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/cfo/cfo.service.ts
  - apps/web/src/app/orgs/[orgId]/cfo/page.tsx
  - apps/web/src/app/orgs/[orgId]/cfo/reports/[reportId]/page.tsx
  - packages/accounting-engine/test/cfo.test.ts
  - apps/api/test/cfo.e2e.test.ts
  - apps/web/e2e/cfo-flow.test.mjs
  - docs/VIRTUAL_CFO.md

### VCFO-013 — Investor reporting

- Module: AI Virtual CFO
- Status: **Tested**
- Notes: Investor updates: growth, profitability, liquidity, capital and debt, with the same commentary, summary and finalise.
- Evidence:
  - packages/accounting-engine/src/cfo.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/cfo/cfo.service.ts
  - apps/web/src/app/orgs/[orgId]/cfo/page.tsx
  - apps/web/src/app/orgs/[orgId]/cfo/reports/[reportId]/page.tsx
  - packages/accounting-engine/test/cfo.test.ts
  - apps/api/test/cfo.e2e.test.ts
  - apps/web/e2e/cfo-flow.test.mjs
  - docs/VIRTUAL_CFO.md

### VCFO-014 — Financial planning assistance

- Module: AI Virtual CFO
- Status: **Tested**
- Notes: Planning: year-to-date variance against the approved budget and scenario status, with a prompt to prepare a budget.
- Evidence:
  - packages/accounting-engine/src/cfo.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/cfo/cfo.service.ts
  - apps/web/src/app/orgs/[orgId]/cfo/page.tsx
  - packages/accounting-engine/test/cfo.test.ts
  - apps/api/test/cfo.e2e.test.ts
  - apps/web/e2e/cfo-flow.test.mjs
  - docs/VIRTUAL_CFO.md

### VCFO-015 — Capital allocation analysis

- Module: AI Virtual CFO
- Status: **Tested**
- Notes: Capital allocation: free cash above a reserve of three months of fixed costs or the minimum balance, with options and approvals.
- Evidence:
  - packages/accounting-engine/src/cfo.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/cfo/cfo.service.ts
  - apps/web/src/app/orgs/[orgId]/cfo/page.tsx
  - packages/accounting-engine/test/cfo.test.ts
  - apps/api/test/cfo.e2e.test.ts
  - apps/web/e2e/cfo-flow.test.mjs
  - docs/VIRTUAL_CFO.md

### VCFO-016 — Business expansion analysis

- Module: AI Virtual CFO
- Status: **Tested**
- Notes: Expansion: months an expansion adding a fifth to fixed costs could be funded from free cash, with a link to the twin expansion template.
- Evidence:
  - packages/accounting-engine/src/cfo.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/cfo/cfo.service.ts
  - apps/web/src/app/orgs/[orgId]/cfo/page.tsx
  - packages/accounting-engine/test/cfo.test.ts
  - apps/api/test/cfo.e2e.test.ts
  - apps/web/e2e/cfo-flow.test.mjs
  - docs/VIRTUAL_CFO.md

### VCFO-017 — Debt management analysis

- Module: AI Virtual CFO
- Status: **Tested**
- Notes: Debt: loans outstanding, principal and interest due in 12 months, interest cover, debt service cover, liabilities to equity.
- Evidence:
  - packages/accounting-engine/src/cfo.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/cfo/cfo.service.ts
  - apps/web/src/app/orgs/[orgId]/cfo/page.tsx
  - packages/accounting-engine/test/cfo.test.ts
  - apps/api/test/cfo.e2e.test.ts
  - apps/web/e2e/cfo-flow.test.mjs
  - docs/VIRTUAL_CFO.md

### VCFO-018 — Financial benchmarking

- Module: AI Virtual CFO
- Status: **Tested**
- Notes: Compares with the organisation's own history (previous months, same months last year), and with peers: the CFO question "How do we compare with similar businesses?" uses the benchmarking pool (shared ratios against the peer median of the narrowest group with enough participants) for organisations that join.
- Evidence:
  - packages/accounting-engine/src/cfo.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/cfo/cfo.service.ts
  - apps/web/src/app/orgs/[orgId]/cfo/page.tsx
  - packages/accounting-engine/test/cfo.test.ts
  - apps/api/test/cfo.e2e.test.ts
  - apps/web/e2e/cfo-flow.test.mjs
  - docs/VIRTUAL_CFO.md
  - packages/accounting-engine/test/cfo-peer-comparison.test.ts
  - apps/api/test/cfo-peer-comparison.e2e.test.ts
  - apps/api/src/benchmarking/benchmarking.service.ts

### VCFO-019 — Why did profit decrease?

- Module: AI Virtual CFO
- Status: **Tested**
- Notes: Why profit changed (fell or rose) last month: accounts by their effect on profit.
- Evidence:
  - packages/accounting-engine/src/cfo.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/cfo/cfo.service.ts
  - apps/web/src/app/orgs/[orgId]/cfo/page.tsx
  - packages/accounting-engine/test/cfo.test.ts
  - apps/api/test/cfo.e2e.test.ts
  - apps/web/e2e/cfo-flow.test.mjs
  - docs/VIRTUAL_CFO.md

### VCFO-020 — Which clients are most profitable?

- Module: AI Virtual CFO
- Status: **Tested**
- Notes: Clients ranked by revenue, share, change, overdue and days late, with project costs, contribution and margin for clients whose projects are linked to them or mostly billed to them (80%); shared projects count for nobody; confidence follows how much revenue has costs.
- Evidence:
  - packages/accounting-engine/src/cfo.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/cfo/cfo.service.ts
  - apps/web/src/app/orgs/[orgId]/cfo/page.tsx
  - packages/accounting-engine/test/cfo.test.ts
  - apps/api/test/cfo.e2e.test.ts
  - apps/web/e2e/cfo-flow.test.mjs
  - docs/VIRTUAL_CFO.md
  - packages/accounting-engine/test/cfo-client-profit.test.ts
  - apps/api/test/cfo-client-profit.e2e.test.ts

### VCFO-021 — Which projects are losing money?

- Module: AI Virtual CFO
- Status: **Tested**
- Notes: Projects with a net loss over 12 months from profit by project.
- Evidence:
  - packages/accounting-engine/src/cfo.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/cfo/cfo.service.ts
  - apps/web/src/app/orgs/[orgId]/cfo/page.tsx
  - packages/accounting-engine/test/cfo.test.ts
  - apps/api/test/cfo.e2e.test.ts
  - apps/web/e2e/cfo-flow.test.mjs
  - docs/VIRTUAL_CFO.md

### VCFO-022 — How much cash will we need next quarter?

- Module: AI Virtual CFO
- Status: **Tested**
- Notes: Cash needed next quarter: minimum balance minus the 90-day forecast lowest point, base and late cases, plus the twin trend.
- Evidence:
  - packages/accounting-engine/src/cfo.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/cfo/cfo.service.ts
  - apps/web/src/app/orgs/[orgId]/cfo/page.tsx
  - packages/accounting-engine/test/cfo.test.ts
  - apps/api/test/cfo.e2e.test.ts
  - apps/web/e2e/cfo-flow.test.mjs
  - docs/VIRTUAL_CFO.md

### VCFO-023 — What expenses should we investigate?

- Module: AI Virtual CFO
- Status: **Tested**
- Notes: Expenses to investigate: accounts more than 25% above their six-month average, plus duplicate and unusual-journal alerts.
- Evidence:
  - packages/accounting-engine/src/cfo.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/cfo/cfo.service.ts
  - apps/web/src/app/orgs/[orgId]/cfo/page.tsx
  - packages/accounting-engine/test/cfo.test.ts
  - apps/api/test/cfo.e2e.test.ts
  - apps/web/e2e/cfo-flow.test.mjs
  - docs/VIRTUAL_CFO.md

### VCFO-024 — What happens if salaries increase by 10%?

- Module: AI Virtual CFO
- Status: **Tested**
- Notes: Salaries +10%: twin with and without, profit, cash and runway.
- Evidence:
  - packages/accounting-engine/src/cfo.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/cfo/cfo.service.ts
  - apps/web/src/app/orgs/[orgId]/cfo/page.tsx
  - packages/accounting-engine/test/cfo.test.ts
  - apps/api/test/cfo.e2e.test.ts
  - apps/web/e2e/cfo-flow.test.mjs
  - docs/VIRTUAL_CFO.md

### VCFO-025 — Which vendors are charging more than expected?

- Module: AI Virtual CFO
- Status: **Tested**
- Notes: Vendors charging more: unit price by vendor and item, last 90 days against the 9 months before, with extra cost.
- Evidence:
  - packages/accounting-engine/src/cfo.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/cfo/cfo.service.ts
  - apps/web/src/app/orgs/[orgId]/cfo/page.tsx
  - packages/accounting-engine/test/cfo.test.ts
  - apps/api/test/cfo.e2e.test.ts
  - apps/web/e2e/cfo-flow.test.mjs
  - docs/VIRTUAL_CFO.md

### VCFO-026 — What is our current tax exposure?

- Module: AI Virtual CFO
- Status: **Tested**
- Notes: Tax exposure: tax payable balances and statutory items overdue or due in 45 days.
- Evidence:
  - packages/accounting-engine/src/cfo.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/cfo/cfo.service.ts
  - apps/web/src/app/orgs/[orgId]/cfo/page.tsx
  - packages/accounting-engine/test/cfo.test.ts
  - apps/api/test/cfo.e2e.test.ts
  - apps/web/e2e/cfo-flow.test.mjs
  - docs/VIRTUAL_CFO.md

### VCFO-027 — Which invoices are likely to be paid late?

- Module: AI Virtual CFO
- Status: **Tested**
- Notes: Invoices likely to be paid late from each customer's record over 12 months.
- Evidence:
  - packages/accounting-engine/src/cfo.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/cfo/cfo.service.ts
  - apps/web/src/app/orgs/[orgId]/cfo/page.tsx
  - packages/accounting-engine/test/cfo.test.ts
  - apps/api/test/cfo.e2e.test.ts
  - apps/web/e2e/cfo-flow.test.mjs
  - docs/VIRTUAL_CFO.md

### VCFO-028 — Source records

- Module: AI Virtual CFO
- Status: **Tested**
- Notes: Every finding and answer lists its source reports and a table of the records behind it.
- Evidence:
  - packages/accounting-engine/src/cfo.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/cfo/cfo.service.ts
  - apps/web/src/app/orgs/[orgId]/cfo/page.tsx
  - packages/accounting-engine/test/cfo.test.ts
  - apps/api/test/cfo.e2e.test.ts
  - apps/web/e2e/cfo-flow.test.mjs
  - docs/VIRTUAL_CFO.md

### VCFO-029 — Relevant period

- Module: AI Virtual CFO
- Status: **Tested**
- Notes: Every finding and answer states its period.
- Evidence:
  - packages/accounting-engine/src/cfo.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/cfo/cfo.service.ts
  - apps/web/src/app/orgs/[orgId]/cfo/page.tsx
  - packages/accounting-engine/test/cfo.test.ts
  - apps/api/test/cfo.e2e.test.ts
  - apps/web/e2e/cfo-flow.test.mjs
  - docs/VIRTUAL_CFO.md

### VCFO-030 — Calculation method

- Module: AI Virtual CFO
- Status: **Tested**
- Notes: Every finding and answer states its calculation method.
- Evidence:
  - packages/accounting-engine/src/cfo.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/cfo/cfo.service.ts
  - apps/web/src/app/orgs/[orgId]/cfo/page.tsx
  - packages/accounting-engine/test/cfo.test.ts
  - apps/api/test/cfo.e2e.test.ts
  - apps/web/e2e/cfo-flow.test.mjs
  - docs/VIRTUAL_CFO.md

### VCFO-031 — Assumptions

- Module: AI Virtual CFO
- Status: **Tested**
- Notes: Every finding and answer lists its assumptions.
- Evidence:
  - packages/accounting-engine/src/cfo.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/cfo/cfo.service.ts
  - apps/web/src/app/orgs/[orgId]/cfo/page.tsx
  - packages/accounting-engine/test/cfo.test.ts
  - apps/api/test/cfo.e2e.test.ts
  - apps/web/e2e/cfo-flow.test.mjs
  - docs/VIRTUAL_CFO.md

### VCFO-032 — Confidence or uncertainty

- Module: AI Virtual CFO
- Status: **Tested**
- Notes: Every finding and answer has a confidence level and the reason.
- Evidence:
  - packages/accounting-engine/src/cfo.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/cfo/cfo.service.ts
  - apps/web/src/app/orgs/[orgId]/cfo/page.tsx
  - packages/accounting-engine/test/cfo.test.ts
  - apps/api/test/cfo.e2e.test.ts
  - apps/web/e2e/cfo-flow.test.mjs
  - docs/VIRTUAL_CFO.md

### VCFO-033 — Recommended actions

- Module: AI Virtual CFO
- Status: **Tested**
- Notes: Every finding and answer lists recommended actions with links.
- Evidence:
  - packages/accounting-engine/src/cfo.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/cfo/cfo.service.ts
  - apps/web/src/app/orgs/[orgId]/cfo/page.tsx
  - packages/accounting-engine/test/cfo.test.ts
  - apps/api/test/cfo.e2e.test.ts
  - apps/web/e2e/cfo-flow.test.mjs
  - docs/VIRTUAL_CFO.md

### VCFO-034 — Required approvals

- Module: AI Virtual CFO
- Status: **Tested**
- Notes: Each recommended action names who has to approve it.
- Evidence:
  - packages/accounting-engine/src/cfo.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/cfo/cfo.service.ts
  - apps/web/src/app/orgs/[orgId]/cfo/page.tsx
  - packages/accounting-engine/test/cfo.test.ts
  - apps/api/test/cfo.e2e.test.ts
  - apps/web/e2e/cfo-flow.test.mjs
  - docs/VIRTUAL_CFO.md

### VCFO-035 — Never fabricate financial figures

- Module: AI Virtual CFO
- Status: **Tested**
- Notes: Figures are worked out in code; the AI summary is rejected if it quotes any figure not in the facts; the copilot reads CFO answers through tools and is told to pass on method and confidence.
- Evidence:
  - packages/accounting-engine/src/cfo.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/cfo/cfo.service.ts
  - apps/web/src/app/orgs/[orgId]/cfo/page.tsx
  - packages/accounting-engine/test/cfo.test.ts
  - apps/api/test/cfo.e2e.test.ts
  - apps/web/e2e/cfo-flow.test.mjs
  - docs/VIRTUAL_CFO.md
  - apps/api/src/copilot/copilot.tools.ts

### AGENT-001 — Create a dedicated AI Agent Control Center

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: AI control center page: every AI agent (copilot, collections, bank reconciliation, month-end close) with its action level, on/off switch, monthly token budget, usage this month, failures, acceptance rate over 90 days, what is running and waiting, and the organisation-wide emergency stop.
- Evidence:
  - apps/api/src/ai-control/ai-control.service.ts
  - apps/api/test/ai-control.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/ai-control/page.tsx
  - apps/web/e2e/ai-control-flow.test.mjs
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - docs/AI_CONTROL_CENTER.md

### AGENT-002 — General Ledger Agent

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: General ledger agent in the AI workforce: reads account reconciliations at the last month end, reports balance sheet accounts with a balance that are not reconciled, in draft or changed since, and sub-ledger differences, and proposes a reconcile follow-up task for each.
- Evidence:
  - packages/accounting-engine/src/agent-workforce.ts
  - packages/accounting-engine/test/agent-workforce.test.ts
  - apps/api/src/agent-workforce/agent-workforce.service.ts
  - apps/api/src/agent-workforce/agent-readers.ts
  - apps/api/test/agent-workforce.e2e.test.ts
  - docs/AI_WORKFORCE.md

### AGENT-003 — Journal Entry Agent

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: Journal entry agent in the AI workforce: reads journal suggestions for the month (GL-036, repeat journals and accruals) and proposes each as a high-risk 'review and post' action for a person with journals.create; it never posts a journal itself.
- Evidence:
  - packages/accounting-engine/src/agent-workforce.ts
  - packages/accounting-engine/test/agent-workforce.test.ts
  - apps/api/src/agent-workforce/agent-workforce.service.ts
  - apps/api/src/agent-workforce/agent-readers.ts
  - apps/api/test/agent-workforce.e2e.test.ts
  - docs/AI_WORKFORCE.md

### AGENT-004 — Bank Reconciliation Agent

- Module: Multi-agent AI finance workforce
- Status: **Integration pending**
- Notes: Bank reconciliation agent: for each unmatched statement line without an exact one-to-one match (up to 25 per run, oldest first), the AI model (Anthropic Claude) suggests ledger lines already in the books that add up to it, a receipt or payment against open invoices or bills, or an entry to one account, with a confidence and a reason. It sees short references, never ids; every proposal is checked against what it was shown; a person accepts or dismisses each, and accepting goes through the same matching, receipt and entry code as by hand. Tested with a scripted model and a local Messages API stand-in; waiting on ANTHROPIC_API_KEY for a live check.
- Evidence:
  - packages/accounting-engine/src/bank-ai.ts
  - packages/accounting-engine/test/bank-ai.test.ts
  - apps/api/src/bank-ai/bank-ai.service.ts
  - apps/api/test/bank-ai.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/banking/[accountId]/ai/page.tsx
  - apps/web/e2e/bank-ai-flow.test.mjs
  - docs/AI_RECONCILIATION.md

### AGENT-005 — Month-End Closing Agent

- Module: Multi-agent AI finance workforce
- Status: **Integration pending**
- Notes: Month-end closing agent: the AI model (Anthropic Claude) is shown the close checklist and how every account moved in the month against the three months before, points out what looks unusual, and proposes adjusting entries (accruals that reverse next month, prepayment releases, reclasses) using account codes only. Every entry is checked (allowed accounts, balanced, amounts, somewhere open to reverse) and posted only when a person approves it, through the normal journal code. Tested with a scripted model and a local Messages API stand-in; waiting on ANTHROPIC_API_KEY for a live check.
- Evidence:
  - packages/accounting-engine/src/close.ts
  - packages/accounting-engine/test/close.test.ts
  - apps/api/src/close/close.service.ts
  - apps/api/test/close.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/close/[periodId]/page.tsx
  - apps/web/e2e/close-flow.test.mjs
  - docs/MONTH_END_CLOSE.md

### AGENT-006 — Accounting Policy Agent

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: Accounting policy agent in the AI workforce: reads the policy studio and reports policies whose tests fail, versions waiting for approval and active policies with no tests, with a follow-up task for an admin.
- Evidence:
  - packages/accounting-engine/src/agent-workforce.ts
  - packages/accounting-engine/test/agent-workforce.test.ts
  - apps/api/src/agent-workforce/agent-workforce.service.ts
  - apps/api/src/agent-workforce/agent-readers.ts
  - apps/api/test/agent-workforce.e2e.test.ts
  - docs/AI_WORKFORCE.md

### AGENT-007 — Financial Statement Agent

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: Financial statement agent in the AI workforce: checks today's trial balance and balance sheet balance and flags asset or liability accounts on the wrong side, with a follow-up task to check the postings.
- Evidence:
  - packages/accounting-engine/src/agent-workforce.ts
  - packages/accounting-engine/test/agent-workforce.test.ts
  - apps/api/src/agent-workforce/agent-workforce.service.ts
  - apps/api/src/agent-workforce/agent-readers.ts
  - apps/api/test/agent-workforce.e2e.test.ts
  - docs/AI_WORKFORCE.md

### AGENT-008 — GST Agent

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: GST agent in the AI workforce: reads last month's GST reconciliation (TAX-044/045) and reports each discrepancy with a link to the invoice or bill and a fix follow-up task; orgs without GST registration are reported as not checked.
- Evidence:
  - packages/accounting-engine/src/agent-workforce.ts
  - packages/accounting-engine/test/agent-workforce.test.ts
  - apps/api/src/agent-workforce/agent-workforce.service.ts
  - apps/api/src/agent-workforce/agent-readers.ts
  - apps/api/test/agent-workforce.e2e.test.ts
  - docs/AI_WORKFORCE.md

### AGENT-009 — Income Tax Agent

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: Income tax agent in the AI workforce: reads the income tax computation (TAX-019/020), reports warnings, a finalised computation that no longer matches the books, and tax still payable (high-risk payment action for a person); non-India orgs are reported as not checked.
- Evidence:
  - packages/accounting-engine/src/agent-workforce.ts
  - packages/accounting-engine/test/agent-workforce.test.ts
  - apps/api/src/agent-workforce/agent-workforce.service.ts
  - apps/api/src/agent-workforce/agent-readers.ts
  - apps/api/test/agent-workforce.e2e.test.ts
  - docs/AI_WORKFORCE.md

### AGENT-010 — TDS Agent

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: TDS agent in the AI workforce: reads the TDS register for the financial year, reports TDS overdue for deposit (high-risk deposit action for a person), deductees without a PAN and a TDS payable account that differs from the register; orgs without TDS set up are reported as not checked.
- Evidence:
  - packages/accounting-engine/src/agent-workforce.ts
  - packages/accounting-engine/test/agent-workforce.test.ts
  - apps/api/src/agent-workforce/agent-workforce.service.ts
  - apps/api/src/agent-workforce/agent-readers.ts
  - apps/api/test/agent-workforce.e2e.test.ts
  - docs/AI_WORKFORCE.md

### AGENT-011 — Global Tax Agent

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: Global tax agent in the AI workforce: reads the cross-border report (TAX-038) and reports documents whose tax treatment needs checking and contacts without a country.
- Evidence:
  - packages/accounting-engine/src/agent-workforce.ts
  - packages/accounting-engine/test/agent-workforce.test.ts
  - apps/api/src/agent-workforce/agent-workforce.service.ts
  - apps/api/src/agent-workforce/agent-readers.ts
  - apps/api/test/agent-workforce.e2e.test.ts
  - docs/AI_WORKFORCE.md

### AGENT-012 — Compliance Monitoring Agent

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: Compliance monitoring agent in the AI workforce: reads compliance deadline predictions (TAX-047) and reports each upcoming deadline by risk of being missed, with a prepare follow-up task for medium and high risk ones.
- Evidence:
  - packages/accounting-engine/src/agent-workforce.ts
  - packages/accounting-engine/test/agent-workforce.test.ts
  - apps/api/src/agent-workforce/agent-workforce.service.ts
  - apps/api/src/agent-workforce/agent-readers.ts
  - apps/api/test/agent-workforce.e2e.test.ts
  - docs/AI_WORKFORCE.md

### AGENT-013 — Tax Audit Agent

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: Tax audit agent in the AI workforce: reads tax audit preparation (TAX-051) for the year and reports missing items (with a follow-up task) and items needing attention.
- Evidence:
  - packages/accounting-engine/src/agent-workforce.ts
  - packages/accounting-engine/test/agent-workforce.test.ts
  - apps/api/src/agent-workforce/agent-workforce.service.ts
  - apps/api/src/agent-workforce/agent-readers.ts
  - apps/api/test/agent-workforce.e2e.test.ts
  - docs/AI_WORKFORCE.md

### AGENT-014 — Virtual CFO Agent

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: Virtual CFO agent in the AI workforce: runs the Virtual CFO assessment over 24 months, reports the health score and every area to act on or watch, and turns the CFO's recommendations into follow-up tasks for an admin.
- Evidence:
  - packages/accounting-engine/src/agent-workforce.ts
  - packages/accounting-engine/test/agent-workforce.test.ts
  - apps/api/src/agent-workforce/agent-workforce.service.ts
  - apps/api/src/agent-workforce/agent-readers.ts
  - apps/api/test/agent-workforce.e2e.test.ts
  - docs/AI_WORKFORCE.md

### AGENT-015 — Cash-Flow Forecasting Agent

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: Cash-flow forecasting agent in the AI workforce: answers 'how much cash will we need next quarter' from the cash-flow forecast and reads the liquidity check, with follow-up tasks when cash falls below the minimum.
- Evidence:
  - packages/accounting-engine/src/agent-workforce.ts
  - packages/accounting-engine/test/agent-workforce.test.ts
  - apps/api/src/agent-workforce/agent-workforce.service.ts
  - apps/api/src/agent-workforce/agent-readers.ts
  - apps/api/test/agent-workforce.e2e.test.ts
  - docs/AI_WORKFORCE.md

### AGENT-016 — Budget Planning Agent

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: Budget planning agent in the AI workforce: flags a year with no approved budget, a coming year without one in its last 60 days, and the Virtual CFO's budget-versus-actual check.
- Evidence:
  - packages/accounting-engine/src/agent-workforce.ts
  - packages/accounting-engine/test/agent-workforce.test.ts
  - apps/api/src/agent-workforce/agent-workforce.service.ts
  - apps/api/src/agent-workforce/agent-readers.ts
  - apps/api/test/agent-workforce.e2e.test.ts
  - docs/AI_WORKFORCE.md

### AGENT-017 — Profitability Agent

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: Profitability agent in the AI workforce: explains why profit moved last month account by account and reads the profitability, cost and growth checks.
- Evidence:
  - packages/accounting-engine/src/agent-workforce.ts
  - packages/accounting-engine/test/agent-workforce.test.ts
  - apps/api/src/agent-workforce/agent-workforce.service.ts
  - apps/api/src/agent-workforce/agent-readers.ts
  - apps/api/test/agent-workforce.e2e.test.ts
  - docs/AI_WORKFORCE.md

### AGENT-018 — Working Capital Agent

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: Working capital agent in the AI workforce: reads the Virtual CFO working capital check (days to collect and pay, cash tied up).
- Evidence:
  - packages/accounting-engine/src/agent-workforce.ts
  - packages/accounting-engine/test/agent-workforce.test.ts
  - apps/api/src/agent-workforce/agent-workforce.service.ts
  - apps/api/src/agent-workforce/agent-readers.ts
  - apps/api/test/agent-workforce.e2e.test.ts
  - docs/AI_WORKFORCE.md

### AGENT-019 — Financial Risk Agent

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: Financial risk agent in the AI workforce: reads the risk, debt, capital and liquidity checks of the Virtual CFO assessment.
- Evidence:
  - packages/accounting-engine/src/agent-workforce.ts
  - packages/accounting-engine/test/agent-workforce.test.ts
  - apps/api/src/agent-workforce/agent-workforce.service.ts
  - apps/api/src/agent-workforce/agent-readers.ts
  - apps/api/test/agent-workforce.e2e.test.ts
  - docs/AI_WORKFORCE.md

### AGENT-020 — Financial Digital Twin Agent

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: Financial digital twin agent in the AI workforce: projects 12 months from the last six with the digital twin and reports its risks (follow-up task for high ones) and the facts it is missing.
- Evidence:
  - packages/accounting-engine/src/agent-workforce.ts
  - packages/accounting-engine/test/agent-workforce.test.ts
  - apps/api/src/agent-workforce/agent-workforce.service.ts
  - apps/api/src/agent-workforce/agent-readers.ts
  - apps/api/test/agent-workforce.e2e.test.ts
  - docs/AI_WORKFORCE.md

### AGENT-021 — Revenue Leakage Agent

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: Revenue leakage agent in the AI workforce: reads the revenue leakage checks (LEAK-001..015) as the member who asked, reports each open finding with its recoverable value and assumptions, proposes a follow-up task for every finding and, for high-confidence recoverable ones, a high-risk 'bill or credit the customer' action that only a person with sales.manage can take on.
- Evidence:
  - packages/accounting-engine/src/agent-workforce.ts
  - packages/accounting-engine/test/agent-workforce.test.ts
  - apps/api/src/agent-workforce/agent-workforce.service.ts
  - apps/api/src/agent-workforce/agent-readers.ts
  - apps/api/test/agent-workforce.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/ai-workforce/page.tsx
  - apps/web/src/app/orgs/[orgId]/ai-workforce/[taskId]/page.tsx
  - apps/web/e2e/ai-workforce-flow.test.mjs
  - apps/api/src/db/migrations/20270501100000_agent_workforce.ts
  - docs/AI_WORKFORCE.md

### AGENT-022 — Accounts Payable Agent

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: Accounts payable agent in the AI workforce: reads bill exceptions against purchase orders (AP-035), reports each held bill with its next action and amount at stake, proposes a high-risk action (void duplicate, ask for a credit note) for a person with purchases.manage and follow-up tasks for the rest.
- Evidence:
  - packages/accounting-engine/src/agent-workforce.ts
  - packages/accounting-engine/test/agent-workforce.test.ts
  - apps/api/src/agent-workforce/agent-workforce.service.ts
  - apps/api/src/agent-workforce/agent-readers.ts
  - apps/api/test/agent-workforce.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/ai-workforce/page.tsx
  - apps/web/src/app/orgs/[orgId]/ai-workforce/[taskId]/page.tsx
  - apps/web/e2e/ai-workforce-flow.test.mjs
  - apps/api/src/db/migrations/20270501100000_agent_workforce.ts
  - docs/AI_WORKFORCE.md

### AGENT-023 — Accounts Receivable Agent

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: Accounts receivable agent in the AI workforce: reads collection priorities (AR-034), reports each customer to chase with the amount, days late and disputes, proposes a follow-up task and, for customers over 60 days late, a high-risk credit-hold decision for a person with sales.manage.
- Evidence:
  - packages/accounting-engine/src/agent-workforce.ts
  - packages/accounting-engine/test/agent-workforce.test.ts
  - apps/api/src/agent-workforce/agent-workforce.service.ts
  - apps/api/src/agent-workforce/agent-readers.ts
  - apps/api/test/agent-workforce.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/ai-workforce/page.tsx
  - apps/web/src/app/orgs/[orgId]/ai-workforce/[taskId]/page.tsx
  - apps/web/e2e/ai-workforce-flow.test.mjs
  - apps/api/src/db/migrations/20270501100000_agent_workforce.ts
  - docs/AI_WORKFORCE.md

### AGENT-024 — Collections Agent

- Module: Multi-agent AI finance workforce
- Status: **Integration pending**
- Notes: Collections agent: drafting runs (up to 20 customers, most overdue first; customers with no email, a reminder waiting or one sent in the last 7 days are listed as left out), a risk level with reasons per customer, review, edit, reject or send with human approval, delivery retries, and an audit event for every step. It never sends on its own. Waiting on ANTHROPIC_API_KEY and real SMTP for a live check.
- Evidence:
  - apps/api/src/collections/collections.service.ts
  - apps/api/test/collections.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/sales/collections/page.tsx
  - apps/web/src/app/orgs/[orgId]/sales/collections/[reminderId]/page.tsx
  - apps/web/e2e/collections-flow.test.mjs
  - docs/AI_COLLECTIONS.md

### AGENT-025 — Vendor Management Agent

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: Vendor management agent in the AI workforce (purchases.read): reads vendor risk and vendor performance, reports high or medium risk vendors due a review or with new risk signs, stopped vendors still owed money (high-risk pay decision for a person) and vendors graded D.
- Evidence:
  - packages/accounting-engine/src/agent-workforce.ts
  - packages/accounting-engine/test/agent-workforce.test.ts
  - apps/api/src/agent-workforce/agent-workforce.service.ts
  - apps/api/src/agent-workforce/agent-readers.ts
  - apps/api/test/agent-workforce.e2e.test.ts
  - docs/AI_WORKFORCE.md

### AGENT-026 — Procurement Agent

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: Procurement agent in the AI workforce (purchases.read): reads procurement savings and purchase commitments, reports accounts over or near budget once orders and requisitions count, cheaper vendors for items bought before and repeat purchases that are due.
- Evidence:
  - packages/accounting-engine/src/agent-workforce.ts
  - packages/accounting-engine/test/agent-workforce.test.ts
  - apps/api/src/agent-workforce/agent-workforce.service.ts
  - apps/api/src/agent-workforce/agent-readers.ts
  - apps/api/test/agent-workforce.e2e.test.ts
  - docs/AI_WORKFORCE.md

### AGENT-027 — Expense Audit Agent

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: Expense audit agent in the AI workforce: reads unusual expenses and fraud risk (EXP-023/024) over 90 days, reports each flagged claim with its indicators, proposes a receipt request for claims of 5,000 or more without one (medium risk: level 4 with an authorisation, else a person) and a review task for high-risk claims.
- Evidence:
  - packages/accounting-engine/src/agent-workforce.ts
  - packages/accounting-engine/test/agent-workforce.test.ts
  - apps/api/src/agent-workforce/agent-workforce.service.ts
  - apps/api/src/agent-workforce/agent-readers.ts
  - apps/api/test/agent-workforce.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/ai-workforce/page.tsx
  - apps/web/src/app/orgs/[orgId]/ai-workforce/[taskId]/page.tsx
  - apps/web/e2e/ai-workforce-flow.test.mjs
  - apps/api/src/db/migrations/20270501100000_agent_workforce.ts
  - docs/AI_WORKFORCE.md

### AGENT-028 — Payroll Agent

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: Payroll agent in the AI workforce (payroll.read): reads the payroll report for the year and reports months where gross pay jumped and pay runs left in draft.
- Evidence:
  - packages/accounting-engine/src/agent-workforce.ts
  - packages/accounting-engine/test/agent-workforce.test.ts
  - apps/api/src/agent-workforce/agent-workforce.service.ts
  - apps/api/src/agent-workforce/agent-readers.ts
  - apps/api/test/agent-workforce.e2e.test.ts
  - docs/AI_WORKFORCE.md

### AGENT-029 — Contract Intelligence Agent

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: Contract intelligence agent in the AI workforce (purchases.read): reads vendor contract renewals and reports contracts due for renewal and lapsed ones, with a renew-or-end follow-up task.
- Evidence:
  - packages/accounting-engine/src/agent-workforce.ts
  - packages/accounting-engine/test/agent-workforce.test.ts
  - apps/api/src/agent-workforce/agent-workforce.service.ts
  - apps/api/src/agent-workforce/agent-readers.ts
  - apps/api/test/agent-workforce.e2e.test.ts
  - docs/AI_WORKFORCE.md

### AGENT-030 — Fraud Detection Agent

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: Fraud detection agent in the AI workforce: reads the payment fraud checks (AP-028), reports each flagged payment with its signs, proposes a high-risk hold-and-call-back action for high ones (a person with purchases.manage) and a check task for the rest.
- Evidence:
  - packages/accounting-engine/src/agent-workforce.ts
  - packages/accounting-engine/test/agent-workforce.test.ts
  - apps/api/src/agent-workforce/agent-workforce.service.ts
  - apps/api/src/agent-workforce/agent-readers.ts
  - apps/api/test/agent-workforce.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/ai-workforce/page.tsx
  - apps/web/src/app/orgs/[orgId]/ai-workforce/[taskId]/page.tsx
  - apps/web/e2e/ai-workforce-flow.test.mjs
  - apps/api/src/db/migrations/20270501100000_agent_workforce.ts
  - docs/AI_WORKFORCE.md

### AGENT-031 — Internal Audit Agent

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: Internal audit agent in the AI workforce (audit.read): reads audit findings as the member who asked and reports those overdue, high or ready for review, chasing the owner of overdue ones.
- Evidence:
  - packages/accounting-engine/src/agent-workforce.ts
  - packages/accounting-engine/test/agent-workforce.test.ts
  - apps/api/src/agent-workforce/agent-workforce.service.ts
  - apps/api/src/agent-workforce/agent-readers.ts
  - apps/api/test/agent-workforce.e2e.test.ts
  - docs/AI_WORKFORCE.md

### AGENT-032 — Financial Controls Agent

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: Financial controls agent in the AI workforce (audit.read): reads the internal controls register and segregation of duties, reporting failed and overdue controls and unreviewed duties exceptions (reviewed by a person with approvals.decide).
- Evidence:
  - packages/accounting-engine/src/agent-workforce.ts
  - packages/accounting-engine/test/agent-workforce.test.ts
  - apps/api/src/agent-workforce/agent-workforce.service.ts
  - apps/api/src/agent-workforce/agent-readers.ts
  - apps/api/test/agent-workforce.e2e.test.ts
  - docs/AI_WORKFORCE.md

### AGENT-033 — Regulatory Intelligence Agent

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: Regulatory intelligence agent in the AI workforce: reads regulatory changes (TAX-046) for the organisation's country and reports changes to review by how soon they take effect, rule sets not rechecked lately, with a review follow-up task.
- Evidence:
  - packages/accounting-engine/src/agent-workforce.ts
  - packages/accounting-engine/test/agent-workforce.test.ts
  - apps/api/src/agent-workforce/agent-workforce.service.ts
  - apps/api/src/agent-workforce/agent-readers.ts
  - apps/api/test/agent-workforce.e2e.test.ts
  - docs/AI_WORKFORCE.md

### AGENT-034 — Security Monitoring Agent

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: Security monitoring agent in the AI workforce (members.read): reports owners and admins without two-step sign-in and an organisation that does not require it (a high-risk change only a person with org.manage makes).
- Evidence:
  - packages/accounting-engine/src/agent-workforce.ts
  - packages/accounting-engine/test/agent-workforce.test.ts
  - apps/api/src/agent-workforce/agent-workforce.service.ts
  - apps/api/src/agent-workforce/agent-readers.ts
  - apps/api/test/agent-workforce.e2e.test.ts
  - docs/AI_WORKFORCE.md

### AGENT-035 — AI Quality Assurance Agent

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: AI quality assurance agent in the AI workforce (audit.read): reads 30 days of AI decision records (PERF-020) and reports assistants failing 10% or more of calls, with their errors, and answers cut short at the length limit.
- Evidence:
  - packages/accounting-engine/src/agent-workforce.ts
  - packages/accounting-engine/test/agent-workforce.test.ts
  - apps/api/src/agent-workforce/agent-workforce.service.ts
  - apps/api/src/agent-workforce/agent-readers.ts
  - apps/api/test/agent-workforce.e2e.test.ts
  - docs/AI_WORKFORCE.md

### AGENT-036 — Executive Reporting Agent

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: Executive reporting agent in the AI workforce: reports executive and investor reports missing or still in draft for periods that have ended (RPT-022/023), with a write or finalise follow-up task.
- Evidence:
  - packages/accounting-engine/src/agent-workforce.ts
  - packages/accounting-engine/test/agent-workforce.test.ts
  - apps/api/src/agent-workforce/agent-workforce.service.ts
  - apps/api/src/agent-workforce/agent-readers.ts
  - apps/api/test/agent-workforce.e2e.test.ts
  - docs/AI_WORKFORCE.md

### AGENT-037 — Financial Benchmarking Agent

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: Financial benchmarking agent in the AI workforce: reads benchmarking and reports metrics below the median or in the bottom quarter of the peer group; an organisation not in the pool is told so.
- Evidence:
  - packages/accounting-engine/src/agent-workforce.ts
  - packages/accounting-engine/test/agent-workforce.test.ts
  - apps/api/src/agent-workforce/agent-workforce.service.ts
  - apps/api/src/agent-workforce/agent-readers.ts
  - apps/api/test/agent-workforce.e2e.test.ts
  - docs/AI_WORKFORCE.md

### AGENT-038 — Customer Profitability Agent

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: Customer profitability agent in the AI workforce (sales.read): ranks customers over 12 months and flags revenue concentration, customers paying over 30 days late and revenue drops of 25% or more.
- Evidence:
  - packages/accounting-engine/src/agent-workforce.ts
  - packages/accounting-engine/test/agent-workforce.test.ts
  - apps/api/src/agent-workforce/agent-workforce.service.ts
  - apps/api/src/agent-workforce/agent-readers.ts
  - apps/api/test/agent-workforce.e2e.test.ts
  - docs/AI_WORKFORCE.md

### AGENT-039 — Project Profitability Agent

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: Project profitability agent in the AI workforce: reports each project that lost money over 12 months with its margin and a follow-up task to review pricing and costs.
- Evidence:
  - packages/accounting-engine/src/agent-workforce.ts
  - packages/accounting-engine/test/agent-workforce.test.ts
  - apps/api/src/agent-workforce/agent-workforce.service.ts
  - apps/api/src/agent-workforce/agent-readers.ts
  - apps/api/test/agent-workforce.e2e.test.ts
  - docs/AI_WORKFORCE.md

### AGENT-040 — Strategic Planning Agent

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: Strategic planning agent in the AI workforce: reads the Virtual CFO growth, capital allocation and planning checks, including free cash for expansion.
- Evidence:
  - packages/accounting-engine/src/agent-workforce.ts
  - packages/accounting-engine/test/agent-workforce.test.ts
  - apps/api/src/agent-workforce/agent-workforce.service.ts
  - apps/api/src/agent-workforce/agent-readers.ts
  - apps/api/test/agent-workforce.e2e.test.ts
  - docs/AI_WORKFORCE.md

### AGENT-041 — Business Opportunity Agent

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: Business opportunity agent in the AI workforce: reads growth opportunities (win back, cross-sell, segment growth, margin recovery) with their 12-month effect and proposes assessing each.
- Evidence:
  - packages/accounting-engine/src/agent-workforce.ts
  - packages/accounting-engine/test/agent-workforce.test.ts
  - apps/api/src/agent-workforce/agent-workforce.service.ts
  - apps/api/src/agent-workforce/agent-readers.ts
  - apps/api/test/agent-workforce.e2e.test.ts
  - docs/AI_WORKFORCE.md

### AGENT-042 — Assigns tasks to appropriate agents

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: AI workforce tasks go to the agent the request's words point to (multi-word topics count per word, ties to the first listed), among agents the member may use and that are on; no match is refused with a prompt to pick one. The routing event keeps the topics matched and the other candidates.
- Evidence:
  - packages/accounting-engine/src/agent-workforce.ts
  - packages/accounting-engine/test/agent-workforce.test.ts
  - apps/api/src/agent-workforce/agent-workforce.service.ts
  - apps/api/src/agent-workforce/agent-readers.ts
  - apps/api/test/agent-workforce.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/ai-workforce/page.tsx
  - apps/web/src/app/orgs/[orgId]/ai-workforce/[taskId]/page.tsx
  - apps/web/e2e/ai-workforce-flow.test.mjs
  - apps/api/src/db/migrations/20270501100000_agent_workforce.ts
  - docs/AI_WORKFORCE.md

### AGENT-043 — Coordinates dependencies

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: A task may wait on up to five others: queued when all are done, handed to a person when one was cancelled or handed to a person; new tasks cannot depend on such a task.
- Evidence:
  - packages/accounting-engine/src/agent-workforce.ts
  - packages/accounting-engine/test/agent-workforce.test.ts
  - apps/api/src/agent-workforce/agent-workforce.service.ts
  - apps/api/src/agent-workforce/agent-readers.ts
  - apps/api/test/agent-workforce.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/ai-workforce/page.tsx
  - apps/web/src/app/orgs/[orgId]/ai-workforce/[taskId]/page.tsx
  - apps/web/e2e/ai-workforce-flow.test.mjs
  - apps/api/src/db/migrations/20270501100000_agent_workforce.ts
  - docs/AI_WORKFORCE.md

### AGENT-044 — Enforces permissions

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: AI workforce: creating a task needs the agent's permission; the runner reads the requester's membership again when the task runs and fails it without retry if they left or lost the permission. Approving a proposal needs its action's permission. The platform shutdown and the organisation's emergency stop block workforce tasks. The model-based agents keep their checks in the AI control center.
- Evidence:
  - apps/api/src/ai-control/ai-control.service.ts
  - apps/api/test/ai-control.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/ai-control/page.tsx
  - apps/web/e2e/ai-control-flow.test.mjs
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - docs/AI_CONTROL_CENTER.md
  - packages/accounting-engine/src/agent-workforce.ts
  - packages/accounting-engine/test/agent-workforce.test.ts
  - apps/api/src/agent-workforce/agent-workforce.service.ts
  - apps/api/src/agent-workforce/agent-readers.ts
  - apps/api/test/agent-workforce.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/ai-workforce/page.tsx
  - apps/web/src/app/orgs/[orgId]/ai-workforce/[taskId]/page.tsx
  - apps/web/e2e/ai-workforce-flow.test.mjs
  - apps/api/src/db/migrations/20270501100000_agent_workforce.ts
  - docs/AI_WORKFORCE.md

### AGENT-045 — Prevents conflicting actions

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: Each workforce agent declares what it works on; the runner never starts a task while a running task with a live lease shares it, and records the hold once. A proposal whose target another pending proposal, or one carried out in the last 7 days, already covers is recorded as a conflict, not proposed again.
- Evidence:
  - packages/accounting-engine/src/agent-workforce.ts
  - packages/accounting-engine/test/agent-workforce.test.ts
  - apps/api/src/agent-workforce/agent-workforce.service.ts
  - apps/api/src/agent-workforce/agent-readers.ts
  - apps/api/test/agent-workforce.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/ai-workforce/page.tsx
  - apps/web/src/app/orgs/[orgId]/ai-workforce/[taskId]/page.tsx
  - apps/web/e2e/ai-workforce-flow.test.mjs
  - apps/api/src/db/migrations/20270501100000_agent_workforce.ts
  - docs/AI_WORKFORCE.md

### AGENT-046 — Tracks execution status

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: One task model across the workforce: waiting, queued, running, will try again, done, handed to a person, cancelled, with attempts, lease, last error and escalation; taken with a lease in one conditional write so two servers never run the same task; runner 'AI workforce' in System health. The model-based agents' running and failed work stays in the control center.
- Evidence:
  - apps/api/src/ai-control/ai-control.service.ts
  - apps/api/test/ai-control.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/ai-control/page.tsx
  - apps/web/e2e/ai-control-flow.test.mjs
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - docs/AI_CONTROL_CENTER.md
  - apps/web/src/app/orgs/[orgId]/ai-activity/page.tsx
  - packages/accounting-engine/src/agent-workforce.ts
  - packages/accounting-engine/test/agent-workforce.test.ts
  - apps/api/src/agent-workforce/agent-workforce.service.ts
  - apps/api/src/agent-workforce/agent-readers.ts
  - apps/api/test/agent-workforce.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/ai-workforce/page.tsx
  - apps/web/src/app/orgs/[orgId]/ai-workforce/[taskId]/page.tsx
  - apps/web/e2e/ai-workforce-flow.test.mjs
  - apps/api/src/db/migrations/20270501100000_agent_workforce.ts
  - docs/AI_WORKFORCE.md

### AGENT-047 — Maintains task histories

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: Every workforce task keeps an insert-only history (agent_task_events): created, routed, waiting, queued, held for a conflict, started, failed, retry scheduled, finished, proposed, carried out, approved, rejected, conflicting proposal, handed to a person, cancelled, with who and the rule.
- Evidence:
  - packages/accounting-engine/src/agent-workforce.ts
  - packages/accounting-engine/test/agent-workforce.test.ts
  - apps/api/src/agent-workforce/agent-workforce.service.ts
  - apps/api/src/agent-workforce/agent-readers.ts
  - apps/api/test/agent-workforce.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/ai-workforce/page.tsx
  - apps/web/src/app/orgs/[orgId]/ai-workforce/[taskId]/page.tsx
  - apps/web/e2e/ai-workforce-flow.test.mjs
  - apps/api/src/db/migrations/20270501100000_agent_workforce.ts
  - docs/AI_WORKFORCE.md

### AGENT-048 — Handles retries

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: Failed workforce reads are tried again after 30 s, 60 s, 120 s ... (capped at 30 minutes) up to the task's 1-5 attempts (default 3); permission lost, member removed, agent off, AI stopped and blocked dependencies are not retried.
- Evidence:
  - packages/accounting-engine/src/agent-workforce.ts
  - packages/accounting-engine/test/agent-workforce.test.ts
  - apps/api/src/agent-workforce/agent-workforce.service.ts
  - apps/api/src/agent-workforce/agent-readers.ts
  - apps/api/test/agent-workforce.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/ai-workforce/page.tsx
  - apps/web/src/app/orgs/[orgId]/ai-workforce/[taskId]/page.tsx
  - apps/web/e2e/ai-workforce-flow.test.mjs
  - apps/api/src/db/migrations/20270501100000_agent_workforce.ts
  - docs/AI_WORKFORCE.md

### AGENT-049 — Escalates exceptions

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: A workforce task that cannot finish (attempts used up, an error that will not pass, a dependency that did not finish) is marked handed to a person and owners and admins get a task (source AI agent) naming it and why.
- Evidence:
  - packages/accounting-engine/src/agent-workforce.ts
  - packages/accounting-engine/test/agent-workforce.test.ts
  - apps/api/src/agent-workforce/agent-workforce.service.ts
  - apps/api/src/agent-workforce/agent-readers.ts
  - apps/api/test/agent-workforce.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/ai-workforce/page.tsx
  - apps/web/src/app/orgs/[orgId]/ai-workforce/[taskId]/page.tsx
  - apps/web/e2e/ai-workforce-flow.test.mjs
  - apps/api/src/db/migrations/20270501100000_agent_workforce.ts
  - docs/AI_WORKFORCE.md

### AGENT-050 — Requires human approvals

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: Workforce proposals that the agent's level does not allow it to carry out wait for a member with the action's permission to approve (carried out at once, as them) or reject with a reason; both are audited.
- Evidence:
  - packages/accounting-engine/src/agent-workforce.ts
  - packages/accounting-engine/test/agent-workforce.test.ts
  - apps/api/src/agent-workforce/agent-workforce.service.ts
  - apps/api/src/agent-workforce/agent-readers.ts
  - apps/api/test/agent-workforce.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/ai-workforce/page.tsx
  - apps/web/src/app/orgs/[orgId]/ai-workforce/[taskId]/page.tsx
  - apps/web/e2e/ai-workforce-flow.test.mjs
  - apps/api/src/db/migrations/20270501100000_agent_workforce.ts
  - docs/AI_WORKFORCE.md

### AGENT-051 — Records AI decisions

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: Every workforce proposal stores the gate decision, rule and level in force; every run stores the checks read and parts skipped; approvals, rejections, automatic executions, escalations, level changes and authorisations are audit events. Model calls stay in the AI decision records (AUDIT-018).
- Evidence:
  - packages/accounting-engine/src/agent-workforce.ts
  - packages/accounting-engine/test/agent-workforce.test.ts
  - apps/api/src/agent-workforce/agent-workforce.service.ts
  - apps/api/src/agent-workforce/agent-readers.ts
  - apps/api/test/agent-workforce.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/ai-workforce/page.tsx
  - apps/web/src/app/orgs/[orgId]/ai-workforce/[taskId]/page.tsx
  - apps/web/e2e/ai-workforce-flow.test.mjs
  - apps/api/src/db/migrations/20270501100000_agent_workforce.ts
  - docs/AI_WORKFORCE.md

### AGENT-052 — Measures accuracy

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: Acceptance rate per agent over the last 90 days, from what people did with its proposals: reminders sent (with or without edits) or rejected, bank suggestions accepted or dismissed by a person, adjusting entries posted or rejected. Not built: accuracy against a labelled set.
- Evidence:
  - apps/api/src/ai-control/ai-control.service.ts
  - apps/api/test/ai-control.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/ai-control/page.tsx
  - apps/web/e2e/ai-control-flow.test.mjs
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - docs/AI_CONTROL_CENTER.md

### AGENT-053 — Tracks model costs

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: Tokens in and out tracked per call and per agent per month, with an optional monthly token budget per agent that is enforced before each model call. Costs: owners and admins set each model's price per million input and output tokens (US dollars, decimal, audited); the control center shows this month's cost per agent and in total by the model that answered, with tokens of unpriced models counted apart. No built-in provider price list; budgets stay in tokens.
- Evidence:
  - apps/api/src/ai-control/ai-control.service.ts
  - apps/api/test/ai-control.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/ai-control/page.tsx
  - apps/web/e2e/ai-control-flow.test.mjs
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - docs/AI_CONTROL_CENTER.md
  - apps/api/test/ai-costs.e2e.test.ts
  - apps/web/e2e/ai-costs-flow.test.mjs
  - apps/api/src/db/migrations/20270107100000_ai_model_prices.ts

### AGENT-054 — Level 0: Read-only analysis

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: The copilot is level 0: it can only run read-only reports; shown in the control center.
- Evidence:
  - apps/api/src/ai-control/ai-control.service.ts
  - apps/api/test/ai-control.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/ai-control/page.tsx
  - apps/web/e2e/ai-control-flow.test.mjs
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - docs/AI_CONTROL_CENTER.md

### AGENT-055 — Level 1: Draft recommendations

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: Level 1 (default for every workforce agent): the agent only drafts; each proposal waits for a person, tested both ways against level 3.
- Evidence:
  - packages/accounting-engine/src/agent-workforce.ts
  - packages/accounting-engine/test/agent-workforce.test.ts
  - apps/api/src/agent-workforce/agent-workforce.service.ts
  - apps/api/src/agent-workforce/agent-readers.ts
  - apps/api/test/agent-workforce.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/ai-workforce/page.tsx
  - apps/web/src/app/orgs/[orgId]/ai-workforce/[taskId]/page.tsx
  - apps/web/e2e/ai-workforce-flow.test.mjs
  - apps/api/src/db/migrations/20270501100000_agent_workforce.ts
  - docs/AI_WORKFORCE.md

### AGENT-056 — Level 2: Prepare changes for approval

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: Collections, bank reconciliation and month-end close agents are level 2: they prepare reminders, matches and entries that only take effect when a person approves them. The level is fixed in code, not a setting.
- Evidence:
  - apps/api/src/ai-control/ai-control.service.ts
  - apps/api/test/ai-control.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/ai-control/page.tsx
  - apps/web/e2e/ai-control-flow.test.mjs
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - docs/AI_CONTROL_CENTER.md

### AGENT-057 — Level 3: Execute approved low-risk workflows

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: Level 3: an owner or admin setting an agent to level 3 approves it carrying out low-risk proposals (follow-up tasks) on its own; medium and high-risk ones still wait. Tested both ways.
- Evidence:
  - packages/accounting-engine/src/agent-workforce.ts
  - packages/accounting-engine/test/agent-workforce.test.ts
  - apps/api/src/agent-workforce/agent-workforce.service.ts
  - apps/api/src/agent-workforce/agent-readers.ts
  - apps/api/test/agent-workforce.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/ai-workforce/page.tsx
  - apps/web/src/app/orgs/[orgId]/ai-workforce/[taskId]/page.tsx
  - apps/web/e2e/ai-workforce-flow.test.mjs
  - apps/api/src/db/migrations/20270501100000_agent_workforce.ts
  - docs/AI_WORKFORCE.md

### AGENT-058 — Level 4: Execute specifically authorized actions within strict limits

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: Level 4: medium-risk actions (receipt requests) run on their own only under an owner or admin's authorisation for that agent with a daily count, optional amount cap and an end date at most 90 days away, acting for the person who authorised it; over the limits, expired, revoked or without one it waits for a person. Limits are fixed: revoke and give again.
- Evidence:
  - packages/accounting-engine/src/agent-workforce.ts
  - packages/accounting-engine/test/agent-workforce.test.ts
  - apps/api/src/agent-workforce/agent-workforce.service.ts
  - apps/api/src/agent-workforce/agent-readers.ts
  - apps/api/test/agent-workforce.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/ai-workforce/page.tsx
  - apps/web/src/app/orgs/[orgId]/ai-workforce/[taskId]/page.tsx
  - apps/web/e2e/ai-workforce-flow.test.mjs
  - apps/api/src/db/migrations/20270501100000_agent_workforce.ts
  - docs/AI_WORKFORCE.md

### AGENT-059 — High-risk financial activities must require appropriate human authorization regardless of agent confidence

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: High-risk workforce actions (pay, hold, bill, credit, void) always wait for a person whatever the level, authorisation or confidence: they cannot be authorised (API refuses) and the agent_proposals guard refuses marking one carried out without a person. Approving gives the approver a task to do it themselves.
- Evidence:
  - packages/accounting-engine/src/agent-workforce.ts
  - packages/accounting-engine/test/agent-workforce.test.ts
  - apps/api/src/agent-workforce/agent-workforce.service.ts
  - apps/api/src/agent-workforce/agent-readers.ts
  - apps/api/test/agent-workforce.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/ai-workforce/page.tsx
  - apps/web/src/app/orgs/[orgId]/ai-workforce/[taskId]/page.tsx
  - apps/web/e2e/ai-workforce-flow.test.mjs
  - apps/api/src/db/migrations/20270501100000_agent_workforce.ts
  - docs/AI_WORKFORCE.md

### AGENT-060 — Provide an emergency stop and tenant-wide AI disable controls

- Module: Multi-agent AI finance workforce
- Status: **Tested**
- Notes: Organisation-wide emergency stop with a reason (owners and admins), shown in every refusal; every agent checks before each model call, so work already running stops and what it had not reached is marked as not done. Per-agent switches too. Not built: a platform-wide stop across all organisations (only removing the API key does that).
- Evidence:
  - apps/api/src/ai-control/ai-control.service.ts
  - apps/api/test/ai-control.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/ai-control/page.tsx
  - apps/web/e2e/ai-control-flow.test.mjs
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - docs/AI_CONTROL_CENTER.md
  - apps/api/src/copilot
  - apps/api/test/copilot.e2e.test.ts
  - apps/web/e2e/copilot-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/copilot

### WFLOW-001 — Create a visual no-code and low-code workflow automation builder

- Module: Autonomous financial workflows
- Status: **Tested**
- Notes: Visual builder: the workflow is drawn as a flow (trigger in words, conditions with all or any, and the When they hold / Otherwise branches) while it is built; clicking a step opens its settings; actions are dragged to reorder or move between branches (or moved with buttons), with refused moves explained. Up to five actions per branch: tasks, tasks side by side, emails, webhooks, API calls and documents. Steps cannot be placed freely or wired in new ways.
- Evidence:
  - apps/web/e2e/automations-flow.test.mjs
  - apps/web/e2e/automations-schedule-email.test.mjs
  - apps/web/src/app/orgs/[orgId]/automations
  - apps/web/src/components/workflows/editor.tsx
  - apps/web/src/lib/workflow-flow.ts
  - apps/web/src/components/workflows/flow-canvas.tsx
  - apps/web/test/workflow-flow.test.ts
  - apps/web/e2e/workflow-visual-builder-flow.test.mjs
  - docs/WORKFLOW_AUTOMATIONS.md

### WFLOW-002 — Trigger-based automation

- Module: Autonomous financial workflows
- Status: **Tested**
- Notes: Eight triggers read from the audit trail (a transactional outbox): invoice or bill posted, invoice or bill voided, customer payment, vendor payment, manual journal, expense claim submitted, alert opened. A workflow acts only on events after it is turned on.
- Evidence:
  - apps/api/src/workflows
  - packages/accounting-engine/test/workflows.test.ts
  - apps/api/test/workflows.e2e.test.ts
  - apps/web/e2e/automations-flow.test.mjs

### WFLOW-003 — Scheduled automation

- Module: Autonomous financial workflows
- Status: **Tested**
- Notes: Three schedule triggers: on a schedule (every day, every week on a weekday, or every month on day 1-28, at a time in India time), an invoice N days overdue, and a bill due in N days. Each acts once per occurrence (unique index on workflow and occurrence), only on times and dates from when it was turned on, so turning one on never sends a backlog. Schedule facts include overdue and outstanding receivables and payables.
- Evidence:
  - packages/accounting-engine/src/workflows.ts
  - apps/api/src/workflows/workflow-runner.service.ts
  - packages/accounting-engine/test/workflows.test.ts
  - apps/api/test/workflow-schedules.e2e.test.ts
  - apps/web/e2e/automations-schedule-email.test.mjs
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json

### WFLOW-004 — Event-based automation

- Module: Autonomous financial workflows
- Status: **Tested**
- Notes: Runner in the API process (WORKFLOW_RUNNER_INTERVAL_SECONDS) with a per-organisation cursor locked FOR UPDATE SKIP LOCKED; one live run per workflow and event, enforced by a unique index.
- Evidence:
  - apps/api/src/workflows/workflow-runner.service.ts
  - apps/api/src/workflows/workflow-facts.ts
  - apps/api/test/workflows.e2e.test.ts

### WFLOW-005 — Conditional branching

- Module: Autonomous financial workflows
- Status: **Tested**
- Notes: Conditions on the event’s facts (money, text, date, choice) joined by all or any, with an optional otherwise branch of up to five actions done when they do not hold. Each run records the branch it took. Not covered: nested groups (A and (B or C)) and more than two branches.
- Evidence:
  - packages/accounting-engine/src/workflows.ts
  - packages/accounting-engine/test/workflows.test.ts
  - apps/api/test/workflow-branches.e2e.test.ts
  - apps/api/test/workflows.e2e.test.ts
  - apps/web/e2e/automations-branches.test.mjs

### WFLOW-006 — Approval workflows

- Module: Autonomous financial workflows
- Status: **Tested**
- Notes: Amount-based approval of sales and purchase drafts with an optional second level (two different approvers, optionally owner or admin for the second), manual journal approval (SEC-036), expense claim approval, and escalation through the Approval waiting too long alert. Not covered: chains longer than two steps, named approvers per rule, delegation.
- Evidence:
  - apps/api/test/attachments-approvals.e2e.test.ts › approvals
  - apps/api/test/attachments-approvals.e2e.test.ts › two-level approvals
  - apps/api/test/journal-approvals.e2e.test.ts
  - apps/web/e2e/approvals-flow.test.mjs
  - docs/APPROVAL_WORKFLOWS.md

### WFLOW-007 — Parallel tasks

- Module: Autonomous financial workflows
- Status: **Tested**
- Notes: Tasks side by side: an automation action creates two to five tasks at once, each with its own assignee and due date, and optionally a task once every one is done. A cancelled task stops the set. Kept in task_groups. Not covered: parallel emails or webhooks, or waiting on anything but tasks.
- Evidence:
  - packages/accounting-engine/src/workflows.ts
  - packages/accounting-engine/test/workflow-parallel.test.ts
  - apps/api/src/tasks/tasks.service.ts
  - apps/api/src/workflows/workflow-runner.service.ts
  - apps/api/test/workflow-task-flows.e2e.test.ts
  - apps/web/e2e/automations-task-flows.test.mjs

### WFLOW-008 — Escalations

- Module: Autonomous financial workflows
- Status: **Tested**
- Notes: Escalation on automation tasks: a task still open 1 to 90 days after its due date (or creation) gives a role an 'Escalated:' task, once; closing in time stops the watch. Kept in task_escalations, audited task.escalated. Not covered: escalation chains, emailing on escalation, tasks created by hand.
- Evidence:
  - packages/accounting-engine/src/workflows.ts
  - packages/accounting-engine/test/workflow-parallel.test.ts
  - apps/api/src/tasks/tasks.service.ts
  - apps/api/src/workflows/workflow-runner.service.ts
  - apps/api/test/workflow-task-flows.e2e.test.ts
  - apps/web/e2e/automations-task-flows.test.mjs

### WFLOW-009 — Notifications

- Module: Autonomous financial workflows
- Status: **Integration pending**
- Notes: Email action: plain-text email to everyone with a role, one member, or the customer or vendor on the record, with {{placeholders}}, amounts like ₹1,50,000.00 and dates like 2 Nov 2026. Sent over SMTP (nodemailer, SMTP_URL and EMAIL_FROM) after the run commits, with the webhook retry schedule for 4xx answers or no answer; 5xx is final. Tests send to a local SMTP server; not yet run against a real mail provider. No SMS, chat or in-app notifications.
- Evidence:
  - apps/api/src/workflows/email.ts
  - apps/api/src/workflows/workflow-runner.service.ts
  - apps/api/test/workflow-schedules.e2e.test.ts
  - apps/web/e2e/automations-schedule-email.test.mjs
  - test-support/smtp-stand-in.mjs

### WFLOW-010 — Document generation

- Module: Autonomous financial workflows
- Status: **Tested**
- Notes: Automation action 'Make a document': a PDF from a file name, title and text with {{fact}} placeholders, attached to the invoice, bill, payment, journal or expense claim the event is about, in the run's transaction; previewed in test runs. Not covered: letterhead, logos, tables, templates with loops, or documents for alert and schedule triggers.
- Evidence:
  - packages/accounting-engine/src/workflows.ts
  - packages/accounting-engine/test/workflow-parallel.test.ts
  - apps/api/src/workflows/document-pdf.ts
  - apps/api/src/workflows/workflow-runner.service.ts
  - apps/api/test/workflow-documents.e2e.test.ts
  - apps/web/e2e/automations-documents.test.mjs

### WFLOW-011 — API calls

- Module: Autonomous financial workflows
- Status: **Tested**
- Notes: Automation action 'Call an API': GET/POST/PUT/PATCH/DELETE to a public https address with {{fact}} placeholders URL-encoded in path and query, up to 5 headers, a JSON body with JSON-escaped values, and a per-automation API secret (sealed, last 4 shown, put in only at send time, resealed by key rotation). Same queue, address checks and retries as webhooks, with a stable t2t-delivery id; never sent from test runs. Not covered: OAuth, signing, reading the answer into later actions, per-call secrets.
- Evidence:
  - packages/accounting-engine/src/workflows.ts
  - packages/accounting-engine/test/workflow-parallel.test.ts
  - apps/api/src/workflows/webhook.ts
  - apps/api/src/workflows/workflow-runner.service.ts
  - apps/api/src/db/collections/workflow-api-secrets.ts
  - apps/api/test/workflow-api-calls.e2e.test.ts
  - apps/web/e2e/automations-api-calls.test.mjs

### WFLOW-012 — Webhooks

- Module: Autonomous financial workflows
- Status: **Tested**
- Notes: POST with JSON, signed HMAC-SHA256 (t2t-signature: t=,v1=), same delivery id and bytes on every retry, 10-second timeout, no redirects. Public https only in production: DNS answers are checked and the connection is pinned to the checked address.
- Evidence:
  - apps/api/src/workflows/webhook.ts
  - apps/api/test/webhook.test.ts
  - apps/api/test/workflows.e2e.test.ts
  - apps/web/e2e/automations-flow.test.mjs

### WFLOW-014 — Retry policies

- Module: Autonomous financial workflows
- Status: **Tested**
- Notes: Six attempts: retries after 1 min, 5 min, 30 min, 2 h and 6 h. Webhooks: network errors, timeouts, 408, 429 and 5xx; other answers end the delivery. Emails: no answer or a 4xx SMTP answer; 5xx ends it.
- Evidence:
  - apps/api/test/workflow-schedules.e2e.test.ts
  - apps/api/test/workflows.e2e.test.ts
  - packages/accounting-engine/src/workflows.ts
  - packages/accounting-engine/test/workflows.test.ts

### WFLOW-015 — Failure recovery

- Module: Autonomous financial workflows
- Status: **Tested**
- Notes: Failed runs say which action failed and why; an owner or admin can send a failed webhook or email again from the run log. A task for someone who has left, or an email with no address, fails that action only.
- Evidence:
  - apps/api/src/workflows/workflows.service.ts
  - apps/api/test/workflow-schedules.e2e.test.ts
  - apps/api/test/workflows.e2e.test.ts

### WFLOW-016 — Workflow versioning

- Module: Autonomous financial workflows
- Status: **Tested**
- Notes: A change to trigger, conditions or actions makes a new immutable version (database trigger); runs keep their version; stale edits are refused.
- Evidence:
  - apps/api/src/workflows/workflows.service.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/test/workflows.e2e.test.ts
  - apps/web/e2e/automations-flow.test.mjs

### WFLOW-017 — Workflow testing

- Module: Autonomous financial workflows
- Status: **Tested**
- Notes: Dry run on the latest real event (or a chosen one), the latest time a schedule came round, or a real open invoice or bill: facts, each condition with its actual value, the task and the email each action would make. Webhooks are sent only when asked, marked "test": true; test emails go to the tester only, with [Test] in the subject.
- Evidence:
  - apps/api/src/workflows/workflows.service.ts
  - apps/api/test/workflow-schedules.e2e.test.ts
  - apps/api/test/workflows.e2e.test.ts
  - apps/web/e2e/automations-flow.test.mjs
  - apps/web/e2e/automations-schedule-email.test.mjs

### WFLOW-018 — Execution logs

- Module: Autonomous financial workflows
- Status: **Tested**
- Notes: Run log per workflow: event, version, conditions, each action with its attempts, answers and timings. Runs and actions are append-only in the database.
- Evidence:
  - apps/web/src/app/orgs/[orgId]/automations/[workflowId]
  - apps/api/test/workflows.e2e.test.ts
  - apps/web/e2e/automations-flow.test.mjs

### WFLOW-019 — Invoice becomes overdue → AI assesses risk → Drafts reminder → Checks communication policy → Sends approved reminder → Monitors response → Updates collections dashboard

- Module: Autonomous financial workflows
- Status: **Integration pending**
- Notes: Overdue invoices → AI risk assessment → drafted reminder → checks against the books → sent only once a person approves → response monitored → collections dashboard updated: what each customer paid in the 30 days after a reminder against what was overdue then, and the customer's reply recorded after it (promise kept, broken or open), with totals per currency. Replies are recorded by members; customers' emails are not read. The AI step is waiting on a live key.
- Evidence:
  - apps/api/src/collections/collections.service.ts
  - apps/api/test/collections.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/sales/collections/page.tsx
  - apps/web/src/app/orgs/[orgId]/sales/collections/[reminderId]/page.tsx
  - apps/web/e2e/collections-flow.test.mjs
  - apps/api/src/reminder-sequences/reminder-sequences.service.ts
  - docs/AI_COLLECTIONS.md
  - packages/accounting-engine/src/collection-results.ts
  - packages/accounting-engine/test/collection-results.test.ts

### WFLOW-020 — Invoice received → Document extracted → Supplier validated → Duplicate check → PO matching → Tax validation → Approval → Ledger posting → Payment scheduling

- Module: Autonomous financial workflows
- Status: **Tested**
- Notes: Bill pipeline: each bill from the last 120 days shown step by step (read from a document, supplier checked, duplicate check, PO match, tax check, approval, posting, payment scheduled), standing at the first step that needs someone, with links to the page that does each step. Read only; the steps are the existing features. Not covered: an automatic run of the steps without a person, and bill-level GST findings before the bill is posted.
- Evidence:
  - packages/accounting-engine/src/bill-pipeline.ts
  - packages/accounting-engine/test/bill-pipeline.test.ts
  - apps/api/src/bill-pipeline/bill-pipeline.service.ts
  - apps/api/test/bill-pipeline.e2e.test.ts
  - apps/web/e2e/bill-pipeline-flow.test.mjs

### WFLOW-021 — Period approaches closing → Reconciliation tasks generated → Missing records identified → Exceptions investigated → Adjustments proposed → Accountant approves → Reports generated → Period locked

- Module: Autonomous financial workflows
- Status: **Tested**
- Notes: Built: a checklist worked out from the books (draft journals, unmatched bank lines, trial balance, draft documents, reconciliation, approvals, expense claims, payroll, depreciation, negative cash, AI items waiting, earlier months), tasks for accountants for each open check, an AI review that proposes adjusting entries, approval by a person, closing that locks the period with a certification of the figures, reopening with a reason, and a report pack for a closed month (a ZIP with the certification, the trial balance, income statement, balance sheet and ageing as PDFs, and a README of SHA-256 checksums, recorded in the audit trail). The close can start on its own the day after a month ends (an organisation setting; the close runner starts the most recently ended month once, in the name of whoever turned it on, with tasks for open checks if asked). AI reviews are still started by a person.
- Evidence:
  - packages/accounting-engine/src/close.ts
  - packages/accounting-engine/test/close.test.ts
  - apps/api/src/close/close.service.ts
  - apps/api/test/close.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/close/[periodId]/page.tsx
  - apps/web/e2e/close-flow.test.mjs
  - docs/MONTH_END_CLOSE.md
  - apps/api/src/close/close-pack.service.ts
  - apps/api/test/close-pack.e2e.test.ts
  - apps/web/e2e/close-pack-flow.test.mjs
  - apps/api/src/close/close-runner.service.ts
  - apps/api/test/close-auto-start.e2e.test.ts
  - apps/web/e2e/close-auto-start-flow.test.mjs

### ENT-001 — Multi-company accounting

- Module: Enterprise financial management
- Status: **Tested**
- Notes: Each company is its own organisation with its own books; a user can belong to many and switch between them. Companies owned or administered by the same user can now be grouped under a parent for group reporting (see ENT-007).
- Evidence:
  - packages/accounting-engine/src/consolidation.ts
  - packages/accounting-engine/test/consolidation.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/consolidation/consolidation.service.ts
  - apps/api/src/consolidation/consolidation.controller.ts
  - apps/api/test/consolidation.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/consolidation
  - apps/web/e2e/consolidation-flow.test.mjs
  - docs/CONSOLIDATION.md

### ENT-002 — Multi-entity accounting

- Module: Enterprise financial management
- Status: **Tested**
- Notes: Groups of entities owned by a parent organisation: owners and admins add the companies they also own or administer; consolidated reports need report access in every member, and each member's figures are read inside its own tenant context (row-level security applies).
- Evidence:
  - packages/accounting-engine/src/consolidation.ts
  - packages/accounting-engine/test/consolidation.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/consolidation/consolidation.service.ts
  - apps/api/src/consolidation/consolidation.controller.ts
  - apps/api/test/consolidation.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/consolidation
  - apps/web/e2e/consolidation-flow.test.mjs
  - docs/CONSOLIDATION.md

### ENT-007 — Consolidated financial statements

- Module: Enterprise financial management
- Status: **Tested**
- Notes: Consolidation worksheet (per company, eliminations, consolidated) and consolidated profit and loss and balance sheet for any period, combined by account code, with CSV/Excel/PDF export audited with the file hash. Full consolidation only (every member treated as 100% owned).
- Evidence:
  - packages/accounting-engine/src/consolidation.ts
  - packages/accounting-engine/test/consolidation.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/consolidation/consolidation.service.ts
  - apps/api/src/consolidation/consolidation.controller.ts
  - apps/api/test/consolidation.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/consolidation
  - apps/web/e2e/consolidation-flow.test.mjs
  - docs/CONSOLIDATION.md

### ENT-008 — Intercompany transactions

- Module: Enterprise financial management
- Status: **Tested**
- Notes: Charges and settlements posted in both companies in one database transaction, reversed together, and eliminated by their exact amounts. Journals only: no GST/VAT, stock or unrealised profit.
- Evidence:
  - packages/accounting-engine/src/consolidation.ts (intercompanyEliminations, ledger eliminations)
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/consolidation/intercompany.service.ts
  - apps/web/src/components/consolidation/intercompany.tsx
  - packages/accounting-engine/test/consolidation.test.ts
  - apps/api/test/intercompany.e2e.test.ts
  - apps/web/e2e/intercompany-flow.test.mjs
  - docs/CONSOLIDATION.md

### ENT-009 — Intercompany elimination

- Module: Enterprise financial management
- Status: **Tested**
- Notes: Elimination rules pair one member's account with another's (current accounts, intercompany sales and purchases, investment and share capital), checked against each member's chart of accounts. Both balances are removed; a mismatch stays visible in an 'Intercompany differences to resolve' line and the worksheet still balances. Intercompany balances must sit on dedicated accounts (AR/AP control accounts cannot be split).
- Evidence:
  - packages/accounting-engine/src/consolidation.ts
  - packages/accounting-engine/test/consolidation.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/consolidation/consolidation.service.ts
  - apps/api/src/consolidation/consolidation.controller.ts
  - apps/api/test/consolidation.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/consolidation
  - apps/web/e2e/consolidation-flow.test.mjs
  - docs/CONSOLIDATION.md

### ENT-010 — Minority interest support

- Module: Enterprise financial management
- Status: **Tested**
- Notes: Outside share of the subsidiary's reported net assets and profit; no goodwill, fair value adjustments or indirect holdings. See docs/CONSOLIDATION.md.
- Evidence:
  - packages/accounting-engine/src/consolidation.ts (ownershipPercent, non-controlling net assets and profit)
  - PUT v1/orgs/:orgId/consolidation/groups/:groupId/members/:memberOrgId
  - apps/web group consolidation page: share column, split lines
  - packages/accounting-engine/test/consolidation.test.ts
  - apps/api/test/consolidation.e2e.test.ts
  - apps/web/e2e/consolidation-flow.test.mjs

### ENT-011 — Foreign currency translation

- Module: Enterprise financial management
- Status: **Tested**
- Notes: Members in another currency are translated with user-entered rates per period end: assets and liabilities at closing, revenue and expenses at average, equity and earnings brought forward at a historical rate, with the difference in a foreign currency translation reserve. Rates are not fetched from a market source.
- Evidence:
  - packages/accounting-engine/src/consolidation.ts
  - packages/accounting-engine/test/consolidation.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/consolidation/consolidation.service.ts
  - apps/api/src/consolidation/consolidation.controller.ts
  - apps/api/test/consolidation.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/consolidation
  - apps/web/e2e/consolidation-flow.test.mjs
  - docs/CONSOLIDATION.md

### ENT-012 — Group reporting

- Module: Enterprise financial management
- Status: **Tested**
- Notes: Group reporting through consolidation groups: worksheet, consolidated P&L and balance sheet, elimination status and translation summary on one page, exportable.
- Evidence:
  - packages/accounting-engine/src/consolidation.ts
  - packages/accounting-engine/test/consolidation.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/consolidation/consolidation.service.ts
  - apps/api/src/consolidation/consolidation.controller.ts
  - apps/api/test/consolidation.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/consolidation
  - apps/web/e2e/consolidation-flow.test.mjs
  - docs/CONSOLIDATION.md

### ENT-014 — Financial dimensions

- Module: Enterprise financial management
- Status: **Tested**
- Notes: Departments and projects as masters (code unique per kind, never deleted, made inactive instead) tagging journal, invoice, credit note, bill and vendor credit lines; tags checked by organisation, kind and active state in the API and by the database, carried from document lines to the journal and kept on reversals. Not built: more than two dimensions, cost allocation across departments, splitting one line across projects.
- Evidence:
  - packages/accounting-engine/src/dimensions.ts
  - packages/accounting-engine/test/dimensions.test.ts
  - apps/api/src/dimensions/dimensions.service.ts
  - apps/api/src/dimensions/check.ts
  - apps/api/test/dimensions.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/dimensions/page.tsx
  - apps/web/src/components/dimensions/line-dimensions.tsx
  - apps/web/e2e/dimensions-flow.test.mjs
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - docs/FINANCIAL_DIMENSIONS.md

### ENT-016 — Deferred revenue

- Module: Enterprise financial management
- Status: **Tested**
- Notes: Deferred revenue schedules: receipt posted to a liability (2350 Deferred Revenue in the standard chart) or already in the books, released to revenue evenly by month or by days in one monthly journal with catch-up, latest-first reversal, ended early with what is left to revenue or refunded; month-end close warns about unposted releases. Not built: schedules created from invoice lines, recognition by milestone, usage or performance obligation (Ind AS 115 beyond straight-line over time).
- Evidence:
  - packages/accounting-engine/src/deferrals.ts
  - packages/accounting-engine/test/deferrals.test.ts
  - apps/api/src/deferrals/deferrals.service.ts
  - apps/api/test/deferrals.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/deferrals
  - apps/web/e2e/deferrals-flow.test.mjs
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - docs/PREPAID_AND_DEFERRED.md

### ENT-017 — Prepaid expenses

- Module: Enterprise financial management
- Status: **Tested**
- Notes: Prepaid expense schedules: payment posted to a prepaid account or already in the books, released to expense evenly by month or by days in one monthly journal with catch-up, latest-first reversal, ended early with what is left expensed or moved to a refund account. Not built: schedules created from bill lines, foreign-currency schedules.
- Evidence:
  - packages/accounting-engine/src/deferrals.ts
  - packages/accounting-engine/test/deferrals.test.ts
  - apps/api/src/deferrals/deferrals.service.ts
  - apps/api/test/deferrals.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/deferrals
  - apps/web/e2e/deferrals-flow.test.mjs
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - docs/PREPAID_AND_DEFERRED.md

### ENT-018 — Accruals

- Module: Enterprise financial management
- Status: **Tested**
- Notes: Month-end accruals of expense or income: posted on the last day of the month with the automatic reversal on the first day of the next; cancelling posts the opposite entries on both dates. Not built: recurring accruals, other reversal dates, accruals suggested from history (the month-end close AI review can propose accrual entries separately).
- Evidence:
  - apps/api/src/deferrals/deferrals.service.ts
  - apps/api/test/deferrals.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/accruals/page.tsx
  - apps/web/e2e/deferrals-flow.test.mjs
  - docs/PREPAID_AND_DEFERRED.md

### ENT-019 — Fixed asset management

- Module: Enterprise financial management
- Status: **Tested**
- Notes: Fixed asset register: assets with category, serial number, location, accounts, cost, residual value and dates; purchase posted from the register or already in the books; assets brought in part-depreciated; terms fixed once depreciation is posted (database trigger); disposal with proceeds and gain or loss posted. Not built: asset categories with default terms, transfers between locations, revaluation, impairment, partial disposal, tagging or photos.
- Evidence:
  - packages/accounting-engine/src/fixed-assets.ts
  - packages/accounting-engine/test/fixed-assets.test.ts
  - apps/api/src/fixed-assets/fixed-assets.service.ts
  - apps/api/test/fixed-assets.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/fixed-assets
  - apps/web/e2e/fixed-assets-flow.test.mjs
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - docs/FIXED_ASSETS.md

### ENT-020 — Depreciation

- Module: Enterprise financial management
- Status: **Tested**
- Notes: Straight-line and written-down-value depreciation by month, posted once a month as one journal (catching up missed months), reversible latest first; schedules per asset. Not tested against a published depreciation schedule (for example Companies Act Schedule II rates); no separate tax-book (Income Tax Act block) depreciation.
- Evidence:
  - packages/accounting-engine/src/fixed-assets.ts
  - packages/accounting-engine/test/fixed-assets.test.ts
  - apps/api/src/fixed-assets/fixed-assets.service.ts
  - apps/api/test/fixed-assets.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/fixed-assets
  - apps/web/e2e/fixed-assets-flow.test.mjs
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - docs/FIXED_ASSETS.md

### ENT-028 — Design for configurable accounting frameworks such as IFRS and applicable local GAAP

- Module: Enterprise financial management
- Status: **Implementing**
- Notes: Presentation layouts for Schedule III (AS), UK Companies Act/FRS 102 and IFRS IAS 1 over one ledger. Recognition and measurement do not differ by framework: there are no framework-specific adjustments, Ind AS or US GAAP.
- Evidence:
  - packages/accounting-engine/src/statutory.ts
  - packages/accounting-engine/test/statutory.test.ts
  - apps/api/src/reports/reports.service.ts
  - apps/api/test/statutory-statements.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/reports/statutory/page.tsx
  - apps/web/e2e/statutory-statements-flow.test.mjs
  - docs/LOCAL_FINANCIAL_REPORTING.md

### INV-001 — Inventory valuation

- Module: Inventory, manufacturing and service finance
- Status: **Tested**
- Notes: Stock valuation at any date by item and inventory account, against each account's ledger balance (GET inventory/valuation, page inventory/valuation).
- Evidence:
  - packages/accounting-engine/src/inventory.ts
  - packages/accounting-engine/test/inventory.test.ts
  - apps/api/src/inventory/inventory.service.ts
  - apps/api/test/inventory.e2e.test.ts
  - apps/web/e2e/inventory-flow.test.mjs
  - docs/INVENTORY.md

### INV-002 — Stock movements

- Module: Inventory, manufacturing and service finance
- Status: **Tested**
- Notes: Stock movements (receipt, issue, write-off, count) numbered SM-, each posting its value; kept in date order; latest reversible.
- Evidence:
  - packages/accounting-engine/src/inventory.ts
  - packages/accounting-engine/test/inventory.test.ts
  - apps/api/src/inventory/inventory.service.ts
  - apps/api/test/inventory.e2e.test.ts
  - apps/web/e2e/inventory-flow.test.mjs
  - docs/INVENTORY.md

### INV-003 — Inventory adjustments

- Module: Inventory, manufacturing and service finance
- Status: **Tested**
- Notes: Stock counts adjust to the counted quantity at average cost against a chosen expense (or at a given cost when nothing is on hand).
- Evidence:
  - packages/accounting-engine/src/inventory.ts
  - packages/accounting-engine/test/inventory.test.ts
  - apps/api/src/inventory/inventory.service.ts
  - apps/api/test/inventory.e2e.test.ts
  - apps/web/e2e/inventory-flow.test.mjs
  - docs/INVENTORY.md

### INV-004 — Warehouse accounting

- Module: Inventory, manufacturing and service finance
- Status: **Tested**
- Notes: Warehouses with stock held and valued at the item's average cost; movements recorded per warehouse; transfers between warehouses (nothing posts); archive only when empty.
- Evidence:
  - packages/accounting-engine/src/warehouse-stock.ts
  - packages/accounting-engine/test/warehouse-stock.test.ts
  - apps/api/src/inventory/warehouses.service.ts
  - apps/api/test/warehouses.e2e.test.ts
  - apps/web/e2e/warehouses-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/inventory/warehouses/page.tsx
  - docs/INVENTORY.md

### INV-005 — Cost of goods sold

- Module: Inventory, manufacturing and service finance
- Status: **Tested**
- Notes: Issues post Dr cost of sales, Cr inventory at weighted average cost. Bills and invoices do not move stock yet.
- Evidence:
  - packages/accounting-engine/src/inventory.ts
  - packages/accounting-engine/test/inventory.test.ts
  - apps/api/src/inventory/inventory.service.ts
  - apps/api/test/inventory.e2e.test.ts
  - apps/web/e2e/inventory-flow.test.mjs
  - docs/INVENTORY.md

### INV-006 — Purchase returns

- Module: Inventory, manufacturing and service finance
- Status: **Tested**
- Notes: Stock returned to the vendor against its receipt, at the received cost (Dr payable, Cr inventory); the last stock takes all its value. Purchase-order returns with vendor credits are PROC-012.
- Evidence:
  - packages/accounting-engine/src/stock-returns.ts
  - packages/accounting-engine/test/stock-returns.test.ts
  - apps/api/src/inventory/stock-returns.service.ts
  - apps/api/test/stock-returns.e2e.test.ts
  - apps/web/e2e/stock-returns-flow.test.mjs
  - docs/INVENTORY.md

### INV-007 — Sales returns

- Module: Inventory, manufacturing and service finance
- Status: **Tested**
- Notes: Customer returns against the issue they were sold on, back into stock at the issued cost (Dr inventory, Cr cost of sales).
- Evidence:
  - packages/accounting-engine/src/stock-returns.ts
  - packages/accounting-engine/test/stock-returns.test.ts
  - apps/api/src/inventory/stock-returns.service.ts
  - apps/api/test/stock-returns.e2e.test.ts
  - apps/web/e2e/stock-returns-flow.test.mjs
  - docs/INVENTORY.md

### INV-008 — Inventory write-offs

- Module: Inventory, manufacturing and service finance
- Status: **Tested**
- Notes: Write-offs post Dr the chosen expense, Cr inventory at average cost.
- Evidence:
  - packages/accounting-engine/src/inventory.ts
  - packages/accounting-engine/test/inventory.test.ts
  - apps/api/src/inventory/inventory.service.ts
  - apps/api/test/inventory.e2e.test.ts
  - apps/web/e2e/inventory-flow.test.mjs
  - docs/INVENTORY.md

### INV-009 — Landed costs

- Module: Inventory, manufacturing and service finance
- Status: **Tested**
- Notes: Landed costs spread over stock receipts by value or quantity; stock on hand takes its share (average cost rises), goods already sold go to cost of sales; posted per receipt and reversible.
- Evidence:
  - packages/accounting-engine/src/landed-costs.ts
  - packages/accounting-engine/test/landed-costs.test.ts
  - apps/api/src/inventory/landed-costs.service.ts
  - apps/api/test/landed-costs.e2e.test.ts
  - apps/web/e2e/landed-costs-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/inventory/landed-costs/page.tsx
  - docs/INVENTORY.md

### INV-010 — Batch costing

- Module: Inventory, manufacturing and service finance
- Status: **Tested**
- Notes: Batch (lot) costing by specific identification: receipts and found stock name a batch, issues and write-offs name the batch they take from at its own cost; batches on hand shown with quantity, unit cost and value.
- Evidence:
  - packages/accounting-engine/src/cost-layers.ts
  - packages/accounting-engine/test/cost-layers.test.ts
  - apps/api/src/inventory/cost-layers.service.ts
  - apps/api/test/cost-layers.e2e.test.ts
  - apps/web/e2e/cost-layers-flow.test.mjs
  - apps/web/src/components/inventory/cost-layers.tsx
  - docs/INVENTORY.md

### INV-011 — Standard costing

- Module: Inventory, manufacturing and service finance
- Status: **Tested**
- Notes: Standard costing: stock carried at standard; receipts post purchase price variance to the item's variance account; issues at standard; revising the standard revalues stock on hand (reversible); landed costs and vendor/customer return differences go to the variance account; variance totals on the item page.
- Evidence:
  - packages/accounting-engine/src/standard-costing.ts
  - packages/accounting-engine/test/standard-costing.test.ts
  - apps/api/src/inventory/inventory.service.ts
  - apps/api/test/standard-costing.e2e.test.ts
  - apps/web/e2e/standard-costing-flow.test.mjs
  - apps/web/src/components/inventory/standard-cost.tsx
  - docs/INVENTORY.md

### INV-012 — Weighted average costing

- Module: Inventory, manufacturing and service finance
- Status: **Tested**
- Notes: Weighted average costing in the engine (applyStockMovement): last unit out takes all remaining value.
- Evidence:
  - packages/accounting-engine/src/inventory.ts
  - packages/accounting-engine/test/inventory.test.ts
  - apps/api/src/inventory/inventory.service.ts
  - apps/api/test/inventory.e2e.test.ts
  - apps/web/e2e/inventory-flow.test.mjs
  - docs/INVENTORY.md

### INV-013 — FIFO where supported

- Module: Inventory, manufacturing and service finance
- Status: **Tested**
- Notes: FIFO costing per item: issues, write-offs and counts take from the oldest receipt layer; landed costs and vendor returns use the receipt's own layer; layers rebuilt from live movements so reversals drop out; method changes only when nothing is on hand.
- Evidence:
  - packages/accounting-engine/src/cost-layers.ts
  - packages/accounting-engine/test/cost-layers.test.ts
  - apps/api/src/inventory/cost-layers.service.ts
  - apps/api/test/cost-layers.e2e.test.ts
  - apps/web/e2e/cost-layers-flow.test.mjs
  - apps/web/src/components/inventory/cost-layers.tsx
  - docs/INVENTORY.md

### INV-014 — Manufacturing cost accounting

- Module: Inventory, manufacturing and service finance
- Status: **Tested**
- Notes: Manufacturing cost accounting: production orders issue materials at each component's own cost, absorb labour and overhead from chosen accounts, finish goods at the actual cost built up (standard items at standard with the difference to the variance account), usage variances against the bill, closing sends what is left to a production variance account.
- Evidence:
  - packages/accounting-engine/src/manufacturing.ts
  - packages/accounting-engine/test/manufacturing.test.ts
  - apps/api/src/manufacturing/manufacturing.service.ts
  - apps/api/test/manufacturing.e2e.test.ts
  - apps/web/e2e/manufacturing-flow.test.mjs
  - docs/MANUFACTURING.md
  - apps/web/src/app/orgs/[orgId]/inventory/production/[orderId]/page.tsx

### INV-015 — Work-in-progress accounting

- Module: Inventory, manufacturing and service finance
- Status: **Tested**
- Notes: Work-in-progress accounting: a WIP inventory account per order; issues and conversion Dr WIP, completions Cr WIP (partial in proportion to units still planned, final takes the rest), close to variance; the stock valuation counts WIP so the WIP account agrees with the ledger.
- Evidence:
  - packages/accounting-engine/src/manufacturing.ts
  - packages/accounting-engine/test/manufacturing.test.ts
  - apps/api/src/manufacturing/manufacturing.service.ts
  - apps/api/test/manufacturing.e2e.test.ts
  - apps/web/e2e/manufacturing-flow.test.mjs
  - docs/MANUFACTURING.md
  - apps/api/src/inventory/inventory.service.ts
  - apps/web/src/app/orgs/[orgId]/inventory/production/page.tsx

### INV-016 — Bill of materials cost tracking

- Module: Inventory, manufacturing and service finance
- Status: **Tested**
- Notes: Bills of materials: components with scrap allowance and labour/overhead per batch, versioned per item, cost rolled up from current component costs for any quantity; single level.
- Evidence:
  - packages/accounting-engine/src/manufacturing.ts
  - packages/accounting-engine/test/manufacturing.test.ts
  - apps/api/src/manufacturing/manufacturing.service.ts
  - apps/api/test/manufacturing.e2e.test.ts
  - apps/web/e2e/manufacturing-flow.test.mjs
  - docs/MANUFACTURING.md
  - apps/web/src/app/orgs/[orgId]/inventory/boms/page.tsx
  - apps/web/src/app/orgs/[orgId]/inventory/boms/[bomId]/page.tsx

### INV-017 — Job costing

- Module: Inventory, manufacturing and service finance
- Status: **Tested**
- Notes: Job costing: a cost sheet per project with a budget by category (materials, labour, subcontractors, overhead, other) against the costs posted to the project (any journal line tagged with it, stock issued to the job included), overruns, revenue and margin.
- Evidence:
  - packages/accounting-engine/src/job-costing.ts
  - packages/accounting-engine/test/job-costing.test.ts
  - apps/api/src/job-costing/job-costing.service.ts
  - apps/api/test/job-costing.e2e.test.ts
  - apps/web/e2e/job-costing-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/job-costing/[sheetId]/page.tsx
  - docs/JOB_COSTING.md
  - apps/api/src/inventory/inventory.service.ts

### INV-018 — Service costing

- Module: Inventory, manufacturing and service finance
- Status: **Tested**
- Notes: Service costing: units delivered (hour, visit, interview) recorded on the sheet, cost per unit against the budgeted cost per planned unit.
- Evidence:
  - packages/accounting-engine/src/job-costing.ts
  - packages/accounting-engine/test/job-costing.test.ts
  - apps/api/src/job-costing/job-costing.service.ts
  - apps/api/test/job-costing.e2e.test.ts
  - apps/web/e2e/job-costing-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/job-costing/[sheetId]/page.tsx
  - docs/JOB_COSTING.md

### INV-019 — Project costing

- Module: Inventory, manufacturing and service finance
- Status: **Tested**
- Notes: Project costing: the same cost sheet for longer projects; every account posted to the project with its category; stock issued listed.
- Evidence:
  - packages/accounting-engine/src/job-costing.ts
  - packages/accounting-engine/test/job-costing.test.ts
  - apps/api/src/job-costing/job-costing.service.ts
  - apps/api/test/job-costing.e2e.test.ts
  - apps/web/e2e/job-costing-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/job-costing/[sheetId]/page.tsx
  - docs/JOB_COSTING.md

### INV-020 — Contract costing

- Module: Inventory, manufacturing and service finance
- Status: **Tested**
- Notes: Contract costing: revenue by stage of completion (cost to date / estimated total cost) posted against billing through contract asset and contract liability accounts, tagged with the project; expected loss flagged. Needs accountant review (Ind AS 115 input method).
- Evidence:
  - packages/accounting-engine/src/job-costing.ts
  - packages/accounting-engine/test/job-costing.test.ts
  - apps/api/src/job-costing/job-costing.service.ts
  - apps/api/test/job-costing.e2e.test.ts
  - apps/web/e2e/job-costing-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/job-costing/[sheetId]/page.tsx
  - docs/JOB_COSTING.md

### INV-021 — Provide industry-specific configuration rather than forcing every company into the same workflow

- Module: Inventory, manufacturing and service finance
- Status: **Tested**
- Notes: Per-industry starting configuration (11 industries): default costing method for new stock items, industry accounts added through the chart service (codes in use reported, not overwritten), modules on/off, workflow notes; applied part by part by owners/admins and audited.
- Evidence:
  - packages/accounting-engine/src/industry-configuration.ts
  - packages/accounting-engine/test/industry-configuration.test.ts
  - apps/api/src/industry-configuration/industry-configuration.service.ts
  - apps/api/test/industry-configuration.e2e.test.ts
  - apps/web/e2e/industry-configuration-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/settings/industry/page.tsx
  - docs/INDUSTRY_CONFIGURATION.md

### PROJ-001 — Create a complete project finance module

- Module: Project financial management
- Status: **Tested**
- Notes: Project finance module complete: PROJ-002..033 all Tested (job costing, time and billing, purchasing and cash, closure, market research template).
- Evidence:
  - docs/JOB_COSTING.md
  - docs/MARKET_RESEARCH_TEMPLATE.md
  - apps/web/e2e/job-costing-flow.test.mjs
  - apps/web/e2e/project-finance-flow.test.mjs
  - apps/web/e2e/project-purchasing-flow.test.mjs
  - apps/web/e2e/market-research-flow.test.mjs

### PROJ-002 — Project budgets

- Module: Project financial management
- Status: **Tested**
- Notes: Project budgets by cost category on the job cost sheet (INV-019), revisable while open.
- Evidence:
  - packages/accounting-engine/src/job-costing.ts
  - apps/api/src/job-costing/job-costing.service.ts
  - apps/api/test/job-costing.e2e.test.ts
  - apps/web/e2e/job-costing-flow.test.mjs
  - docs/JOB_COSTING.md

### PROJ-003 — Project revenue

- Module: Project financial management
- Status: **Tested**
- Notes: Project revenue: income lines tagged with the project, shown on the cost sheet with margin.
- Evidence:
  - packages/accounting-engine/src/job-costing.ts
  - apps/api/src/job-costing/job-costing.service.ts
  - apps/api/test/job-costing.e2e.test.ts
  - apps/web/e2e/job-costing-flow.test.mjs
  - docs/JOB_COSTING.md

### PROJ-004 — Project expenses

- Module: Project financial management
- Status: **Tested**
- Notes: Project expenses: bill, expense claim, payroll and journal lines tagged with the project reach the cost sheet by category.
- Evidence:
  - packages/accounting-engine/src/job-costing.ts
  - apps/api/src/job-costing/job-costing.service.ts
  - apps/api/test/job-costing.e2e.test.ts
  - apps/web/e2e/job-costing-flow.test.mjs
  - docs/JOB_COSTING.md

### PROJ-005 — Project purchase orders

- Module: Project financial management
- Status: **Tested**
- Notes: Purchase orders linked to a project (one project per order); still-to-bill value is the commitment; bills from linked orders without the project flagged.
- Evidence:
  - packages/accounting-engine/src/project-cash.ts
  - packages/accounting-engine/test/project-cash.test.ts
  - apps/api/src/job-costing/project-cash.service.ts
  - apps/api/test/project-purchasing.e2e.test.ts
  - apps/web/e2e/project-purchasing-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/job-costing/[sheetId]/purchasing/page.tsx
  - docs/JOB_COSTING.md

### PROJ-006 — Project vendor payments

- Module: Project financial management
- Status: **Tested**
- Notes: Bills with project-tagged lines, project share with tax, payments split by that share; vendor payments listed.
- Evidence:
  - packages/accounting-engine/src/project-cash.ts
  - packages/accounting-engine/test/project-cash.test.ts
  - apps/api/src/job-costing/project-cash.service.ts
  - apps/api/test/project-purchasing.e2e.test.ts
  - apps/web/e2e/project-purchasing-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/job-costing/[sheetId]/purchasing/page.tsx
  - docs/JOB_COSTING.md

### PROJ-007 — Project invoicing

- Module: Project financial management
- Status: **Tested**
- Notes: Billable time invoiced as a draft sales invoice to the project's customer, lines tagged with the project; void or delete frees the time.
- Evidence:
  - packages/accounting-engine/src/project-finance.ts
  - packages/accounting-engine/test/project-finance.test.ts
  - apps/api/src/job-costing/project-finance.service.ts
  - apps/api/test/project-finance.e2e.test.ts
  - apps/web/e2e/project-finance-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/job-costing/[sheetId]/finance/page.tsx
  - docs/JOB_COSTING.md

### PROJ-008 — Milestone billing

- Module: Project financial management
- Status: **Tested**
- Notes: Milestones Planned -> Reached -> Invoiced; reached milestone invoiced as draft sales invoice.
- Evidence:
  - packages/accounting-engine/src/project-finance.ts
  - packages/accounting-engine/test/project-finance.test.ts
  - apps/api/src/job-costing/project-finance.service.ts
  - apps/api/test/project-finance.e2e.test.ts
  - apps/web/e2e/project-finance-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/job-costing/[sheetId]/finance/page.tsx
  - docs/JOB_COSTING.md

### PROJ-009 — Time tracking

- Module: Project financial management
- Status: **Tested**
- Notes: Time entries per person and date with hours, cost rate, bill rate, billable flag.
- Evidence:
  - packages/accounting-engine/src/project-finance.ts
  - packages/accounting-engine/test/project-finance.test.ts
  - apps/api/src/job-costing/project-finance.service.ts
  - apps/api/test/project-finance.e2e.test.ts
  - apps/web/e2e/project-finance-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/job-costing/[sheetId]/finance/page.tsx
  - docs/JOB_COSTING.md

### PROJ-010 — Resource costs

- Module: Project financial management
- Status: **Tested**
- Notes: Resource costs: recorded hours at cost rate posted as labour (Dr labour tagged with project, Cr chosen account).
- Evidence:
  - packages/accounting-engine/src/project-finance.ts
  - packages/accounting-engine/test/project-finance.test.ts
  - apps/api/src/job-costing/project-finance.service.ts
  - apps/api/test/project-finance.e2e.test.ts
  - apps/web/e2e/project-finance-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/job-costing/[sheetId]/finance/page.tsx
  - docs/JOB_COSTING.md

### PROJ-011 — Contractor costs

- Module: Project financial management
- Status: **Tested**
- Notes: Contractor costs by vendor from project bill lines on accounts in the subcontractors category: billed, paid, outstanding.
- Evidence:
  - packages/accounting-engine/src/project-cash.ts
  - packages/accounting-engine/test/project-cash.test.ts
  - apps/api/src/job-costing/project-cash.service.ts
  - apps/api/test/project-purchasing.e2e.test.ts
  - apps/web/e2e/project-purchasing-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/job-costing/[sheetId]/purchasing/page.tsx
  - docs/JOB_COSTING.md

### PROJ-012 — Project cash flow

- Module: Project financial management
- Status: **Tested**
- Notes: Monthly project cash flow: actual receipts/payments (split by share) then expected from unpaid invoices/bills, milestones, unbilled time, orders to bill; running position and lowest point.
- Evidence:
  - packages/accounting-engine/src/project-cash.ts
  - packages/accounting-engine/test/project-cash.test.ts
  - apps/api/src/job-costing/project-cash.service.ts
  - apps/api/test/project-purchasing.e2e.test.ts
  - apps/web/e2e/project-purchasing-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/job-costing/[sheetId]/purchasing/page.tsx
  - docs/JOB_COSTING.md

### PROJ-013 — Estimated profitability

- Module: Project financial management
- Status: **Tested**
- Notes: Estimated profitability: expected revenue vs cost at completion (cost to date + remaining budget).
- Evidence:
  - packages/accounting-engine/src/project-finance.ts
  - packages/accounting-engine/test/project-finance.test.ts
  - apps/api/src/job-costing/project-finance.service.ts
  - apps/api/test/project-finance.e2e.test.ts
  - apps/web/e2e/project-finance-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/job-costing/[sheetId]/finance/page.tsx
  - docs/JOB_COSTING.md

### PROJ-014 — Actual profitability

- Module: Project financial management
- Status: **Tested**
- Notes: Actual profitability: revenue, cost to date and margin on the cost sheet from posted lines.
- Evidence:
  - packages/accounting-engine/src/job-costing.ts
  - apps/api/src/job-costing/job-costing.service.ts
  - apps/api/test/job-costing.e2e.test.ts
  - apps/web/e2e/job-costing-flow.test.mjs
  - docs/JOB_COSTING.md

### PROJ-015 — Cost overruns

- Module: Project financial management
- Status: **Tested**
- Notes: Cost overruns: categories over budget flagged on the cost sheet and in budget warnings.
- Evidence:
  - packages/accounting-engine/src/job-costing.ts
  - apps/api/src/job-costing/job-costing.service.ts
  - apps/api/test/job-costing.e2e.test.ts
  - apps/web/e2e/job-costing-flow.test.mjs
  - docs/JOB_COSTING.md

### PROJ-016 — Revenue leakage

- Module: Project financial management
- Status: **Tested**
- Notes: Revenue leakage: billable time not invoiced, reached milestones not billed, overdue milestones.
- Evidence:
  - packages/accounting-engine/src/project-finance.ts
  - packages/accounting-engine/test/project-finance.test.ts
  - apps/api/src/job-costing/project-finance.service.ts
  - apps/api/test/project-finance.e2e.test.ts
  - apps/web/e2e/project-finance-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/job-costing/[sheetId]/finance/page.tsx
  - docs/JOB_COSTING.md

### PROJ-017 — Budget alerts

- Module: Project financial management
- Status: **Tested**
- Notes: Alert rule PROJECT_BUDGET at a percent of a category's budget (default 90), critical when over.
- Evidence:
  - packages/accounting-engine/src/project-finance.ts
  - packages/accounting-engine/test/project-finance.test.ts
  - apps/api/src/job-costing/project-finance.service.ts
  - apps/api/test/project-finance.e2e.test.ts
  - apps/web/e2e/project-finance-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/job-costing/[sheetId]/finance/page.tsx
  - docs/JOB_COSTING.md
  - packages/accounting-engine/src/alerts.ts
  - apps/api/test/alerts.e2e.test.ts

### PROJ-018 — Project financial forecasting

- Module: Project financial management
- Status: **Tested**
- Notes: Forecast at completion, including cost at the current pace when the project has dates.
- Evidence:
  - packages/accounting-engine/src/project-finance.ts
  - packages/accounting-engine/test/project-finance.test.ts
  - apps/api/src/job-costing/project-finance.service.ts
  - apps/api/test/project-finance.e2e.test.ts
  - apps/web/e2e/project-finance-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/job-costing/[sheetId]/finance/page.tsx
  - docs/JOB_COSTING.md

### PROJ-019 — Project closure accounting

- Module: Project financial management
- Status: **Tested**
- Notes: Closure checks (blocking: unbilled time, unposted labour, milestones, draft invoices, orders to bill, contract revenue; info: unpaid documents); close needs a note when blocking items remain; snapshot kept; reopen.
- Evidence:
  - packages/accounting-engine/src/project-cash.ts
  - packages/accounting-engine/test/project-cash.test.ts
  - apps/api/src/job-costing/project-cash.service.ts
  - apps/api/test/project-purchasing.e2e.test.ts
  - apps/web/e2e/project-purchasing-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/job-costing/[sheetId]/purchasing/page.tsx
  - docs/JOB_COSTING.md

### PROJ-020 — Research project quotations

- Module: Project financial management
- Status: **Tested**
- Notes: Research quotation bottom-up (sample by supplier, incentives, programming, DP, other, management %) at target margin on price; drafts a sales quotation to the project customer.
- Evidence:
  - packages/accounting-engine/src/market-research.ts
  - packages/accounting-engine/test/market-research.test.ts
  - apps/api/src/job-costing/research.service.ts
  - apps/api/test/market-research.e2e.test.ts
  - apps/web/e2e/market-research-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/job-costing/[sheetId]/research/page.tsx
  - docs/MARKET_RESEARCH_TEMPLATE.md

### PROJ-021 — Sample supplier budgets

- Module: Project financial management
- Status: **Tested**
- Notes: Sample supplier budgets: completes x agreed cost per complete against completes delivered, bills and budget left.
- Evidence:
  - packages/accounting-engine/src/market-research.ts
  - packages/accounting-engine/test/market-research.test.ts
  - apps/api/src/job-costing/research.service.ts
  - apps/api/test/market-research.e2e.test.ts
  - apps/web/e2e/market-research-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/job-costing/[sheetId]/research/page.tsx
  - docs/MARKET_RESEARCH_TEMPLATE.md

### PROJ-022 — Cost per interview

- Module: Project financial management
- Status: **Tested**
- Notes: Cost per interview = project cost / interviews recorded in fieldwork.
- Evidence:
  - packages/accounting-engine/src/market-research.ts
  - packages/accounting-engine/test/market-research.test.ts
  - apps/api/src/job-costing/research.service.ts
  - apps/api/test/market-research.e2e.test.ts
  - apps/web/e2e/market-research-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/job-costing/[sheetId]/research/page.tsx
  - docs/MARKET_RESEARCH_TEMPLATE.md

### PROJ-023 — Cost per complete

- Module: Project financial management
- Status: **Tested**
- Notes: Cost per complete against the quoted cost per complete.
- Evidence:
  - packages/accounting-engine/src/market-research.ts
  - packages/accounting-engine/test/market-research.test.ts
  - apps/api/src/job-costing/research.service.ts
  - apps/api/test/market-research.e2e.test.ts
  - apps/web/e2e/market-research-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/job-costing/[sheetId]/research/page.tsx
  - docs/MARKET_RESEARCH_TEMPLATE.md

### PROJ-024 — Survey programming expenses

- Module: Project financial management
- Status: **Tested**
- Notes: Survey programming cost type (account 5330) quoted vs actual.
- Evidence:
  - packages/accounting-engine/src/market-research.ts
  - packages/accounting-engine/test/market-research.test.ts
  - apps/api/src/job-costing/research.service.ts
  - apps/api/test/market-research.e2e.test.ts
  - apps/web/e2e/market-research-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/job-costing/[sheetId]/research/page.tsx
  - docs/MARKET_RESEARCH_TEMPLATE.md

### PROJ-025 — Data processing expenses

- Module: Project financial management
- Status: **Tested**
- Notes: Data processing cost type (account 5340) quoted vs actual.
- Evidence:
  - packages/accounting-engine/src/market-research.ts
  - packages/accounting-engine/test/market-research.test.ts
  - apps/api/src/job-costing/research.service.ts
  - apps/api/test/market-research.e2e.test.ts
  - apps/web/e2e/market-research-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/job-costing/[sheetId]/research/page.tsx
  - docs/MARKET_RESEARCH_TEMPLATE.md

### PROJ-026 — Panel incentive costs

- Module: Project financial management
- Status: **Tested**
- Notes: Panel incentives (account 5320) quoted per complete vs actual.
- Evidence:
  - packages/accounting-engine/src/market-research.ts
  - packages/accounting-engine/test/market-research.test.ts
  - apps/api/src/job-costing/research.service.ts
  - apps/api/test/market-research.e2e.test.ts
  - apps/web/e2e/market-research-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/job-costing/[sheetId]/research/page.tsx
  - docs/MARKET_RESEARCH_TEMPLATE.md

### PROJ-027 — Vendor allocations

- Module: Project financial management
- Status: **Tested**
- Notes: Vendor allocations: sample completes allocated across suppliers in the quote; fieldwork and bills per supplier.
- Evidence:
  - packages/accounting-engine/src/market-research.ts
  - packages/accounting-engine/test/market-research.test.ts
  - apps/api/src/job-costing/research.service.ts
  - apps/api/test/market-research.e2e.test.ts
  - apps/web/e2e/market-research-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/job-costing/[sheetId]/research/page.tsx
  - docs/MARKET_RESEARCH_TEMPLATE.md

### PROJ-028 — Client billing milestones

- Module: Project financial management
- Status: **Tested**
- Notes: Client billing milestones via project milestone billing (PROJ-008).
- Evidence:
  - packages/accounting-engine/src/market-research.ts
  - packages/accounting-engine/test/market-research.test.ts
  - apps/api/src/job-costing/research.service.ts
  - apps/api/test/market-research.e2e.test.ts
  - apps/web/e2e/market-research-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/job-costing/[sheetId]/research/page.tsx
  - docs/MARKET_RESEARCH_TEMPLATE.md

### PROJ-029 — Project margin analysis

- Module: Project financial management
- Status: **Tested**
- Notes: Margin by study: quoted vs actual margin and cost per complete across studies.
- Evidence:
  - packages/accounting-engine/src/market-research.ts
  - packages/accounting-engine/test/market-research.test.ts
  - apps/api/src/job-costing/research.service.ts
  - apps/api/test/market-research.e2e.test.ts
  - apps/web/e2e/market-research-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/job-costing/[sheetId]/research/page.tsx
  - docs/MARKET_RESEARCH_TEMPLATE.md

### PROJ-030 — Currency exposure

- Module: Project financial management
- Status: **Tested**
- Notes: Currency exposure: open foreign invoices/bills at booked vs latest rate with unrealised gain/loss.
- Evidence:
  - packages/accounting-engine/src/market-research.ts
  - packages/accounting-engine/test/market-research.test.ts
  - apps/api/src/job-costing/research.service.ts
  - apps/api/test/market-research.e2e.test.ts
  - apps/web/e2e/market-research-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/job-costing/[sheetId]/research/page.tsx
  - docs/MARKET_RESEARCH_TEMPLATE.md

### PROJ-031 — Supplier payment tracking

- Module: Project financial management
- Status: **Tested**
- Notes: Supplier payment tracking: billed, paid, outstanding per sample supplier.
- Evidence:
  - packages/accounting-engine/src/market-research.ts
  - packages/accounting-engine/test/market-research.test.ts
  - apps/api/src/job-costing/research.service.ts
  - apps/api/test/market-research.e2e.test.ts
  - apps/web/e2e/market-research-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/job-costing/[sheetId]/research/page.tsx
  - docs/MARKET_RESEARCH_TEMPLATE.md

### PROJ-032 — This must be an optional industry template

- Module: Project financial management
- Status: **Tested**
- Notes: Optional: accounts added only when the template is applied; a project uses it only once a research quote is saved; no nav entry.
- Evidence:
  - packages/accounting-engine/src/market-research.ts
  - packages/accounting-engine/test/market-research.test.ts
  - apps/api/src/job-costing/research.service.ts
  - apps/api/test/market-research.e2e.test.ts
  - apps/web/e2e/market-research-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/job-costing/[sheetId]/research/page.tsx
  - docs/MARKET_RESEARCH_TEMPLATE.md

### PROJ-033 — Talk2Tax must remain an independent product and must not require Sampledge marketplace integrations

- Module: Project financial management
- Status: **Tested**
- Notes: Independent: plain project accounting, no panel marketplace or outside integration needed.
- Evidence:
  - packages/accounting-engine/src/market-research.ts
  - packages/accounting-engine/test/market-research.test.ts
  - apps/api/src/job-costing/research.service.ts
  - apps/api/test/market-research.e2e.test.ts
  - apps/web/e2e/market-research-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/job-costing/[sheetId]/research/page.tsx
  - docs/MARKET_RESEARCH_TEMPLATE.md

### CRM-001 — Provide native lightweight CRM functionality and integration APIs for external CRM systems

- Module: CRM and finance integration
- Status: **Tested**
- Notes: Native lightweight CRM (leads, pipeline, quotations, orders, contracts, customer 360, revenue forecast) and integration APIs for external CRMs: API keys made under Settings > Integrations (hashed, scoped read/write, expiry, revoke, act as their creator), the CRM API at /v1/crm-api (also /api/crm on the app) with idempotent creation by externalRef, and signed CRM webhooks from the audit trail with retries, test, delivery log and secret rotation.
- Evidence:
  - packages/accounting-engine/src/crm.ts
  - packages/accounting-engine/src/crm-api.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/crm/crm.service.ts
  - apps/api/src/crm-api/crm-api.controller.ts
  - apps/api/src/crm-api/crm-webhooks.service.ts
  - apps/api/test/crm.e2e.test.ts
  - apps/api/test/crm-api.e2e.test.ts
  - apps/web/e2e/crm-pipeline-flow.test.mjs
  - apps/web/e2e/crm-connection-flow.test.mjs
  - docs/CRM_PIPELINE.md
  - docs/CRM_EXTERNAL_API.md

### CRM-002 — Customer records

- Module: CRM and finance integration
- Status: **Tested**
- Notes: Customer records are the organisation's contacts (customers and vendors, with tax ids, addresses and email consent) plus the customer 360 view (CRM-001/010) on the contact page: lifetime value, 12-month revenue, profitability, payment behaviour and credit risk with the credit limit and hold. No separate CRM customer table.
- Evidence:
  - apps/api/src/contacts/contacts.service.ts
  - apps/api/src/crm/customer-insights.service.ts
  - apps/api/test/customer-insights.e2e.test.ts
  - apps/web/e2e/customer-360-flow.test.mjs

### CRM-003 — Leads

- Module: CRM and finance integration
- Status: **Tested**
- Notes: Leads LD-0001 with source, owner (a member), estimated value; NEW/CONTACTED/QUALIFIED/DISQUALIFIED (reason required, reopenable); duplicate warning by email against leads and contacts; converted once into a new or existing customer (a vendor becomes a customer too), optionally with a deal. Never deleted; a converted lead is frozen by a trigger; append-only activity timeline (calls, emails, meetings, notes, every change).
- Evidence:
  - packages/accounting-engine/src/crm.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/crm/crm.service.ts
  - apps/api/test/crm.e2e.test.ts
  - apps/web/e2e/crm-pipeline-flow.test.mjs
  - docs/CRM_PIPELINE.md
  - apps/web/src/app/orgs/[orgId]/sales/leads/page.tsx

### CRM-004 — Opportunities

- Module: CRM and finance integration
- Status: **Tested**
- Notes: Deals DL-0001 for a customer through PROSPECTING/QUALIFICATION/PROPOSAL/NEGOTIATION to WON (100%) or LOST (0%, reason required), reopenable; default stage probabilities overridable; weighted value; board by stage, overdue deals, 90-day win rate and days to win, weighted value by expected close month; deals on the customer page. Single currency (functional) for now.
- Evidence:
  - packages/accounting-engine/src/crm.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/crm/crm.service.ts
  - apps/api/test/crm.e2e.test.ts
  - apps/web/e2e/crm-pipeline-flow.test.mjs
  - docs/CRM_PIPELINE.md
  - apps/web/src/app/orgs/[orgId]/sales/pipeline/page.tsx

### CRM-005 — Quotations

- Module: CRM and finance integration
- Status: **Tested**
- Notes: Quotations QT-0001 with the invoice tax rules (tax rates, GST place of supply, HSN/SAC); draft (editable, deletable) -> sent (frozen by a trigger) -> accepted or declined (reason); expired past valid-until; revisions QT-0001-R2 supersede the previous one when sent; linked to a deal, which is won on acceptance; acceptance rate on the list. No PDF or e-mail of a quotation yet.
- Evidence:
  - packages/accounting-engine/src/sales-orders.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/sales-orders/sales-orders.service.ts
  - apps/api/test/sales-orders.e2e.test.ts
  - apps/web/e2e/quotes-orders-flow.test.mjs
  - docs/QUOTES_AND_ORDERS.md
  - apps/web/src/app/orgs/[orgId]/sales/quotes/page.tsx

### CRM-006 — Contracts

- Module: CRM and finance integration
- Status: **Tested**
- Notes: Customer contracts CT-0001: monthly/quarterly/half-yearly/yearly, in advance or arrears, fixed end on a period end or rolling; draft -> active <-> paused -> ended/cancelled; renew by hand (with % price change) or automatically; renewal-due flag from notice days; MRR/ARR; append-only history; activating for a deal wins it.
- Evidence:
  - packages/accounting-engine/src/contracts.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/sales-orders/contracts.service.ts
  - apps/api/src/sales-orders/contracts-runner.service.ts
  - apps/api/test/contracts.e2e.test.ts
  - apps/web/e2e/contracts-flow.test.mjs
  - docs/CONTRACTS.md
  - apps/web/src/app/orgs/[orgId]/sales/contracts/[contractId]/page.tsx

### CRM-007 — Sales orders

- Module: CRM and finance integration
- Status: **Tested**
- Notes: Sales orders SO-0001 from an accepted quotation or entered directly with the customer's PO; lines and prices never change (trigger); open/partly billed/billed; cancel with a reason only while nothing is billed; entering one for a deal wins the deal.
- Evidence:
  - packages/accounting-engine/src/sales-orders.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/sales-orders/sales-orders.service.ts
  - apps/api/test/sales-orders.e2e.test.ts
  - apps/web/e2e/quotes-orders-flow.test.mjs
  - docs/QUOTES_AND_ORDERS.md
  - apps/web/src/app/orgs/[orgId]/sales/orders/[orderId]/page.tsx

### CRM-008 — Billing

- Module: CRM and finance integration
- Status: **Tested**
- Notes: Bill an order in full or by chosen quantities into a draft invoice (reference SO-0001 / customer PO) built by the normal invoice rules; billed quantities count while the invoice is draft or posted and are freed when it is voided or the draft deleted; over-billing refused under a row lock.
- Evidence:
  - packages/accounting-engine/src/sales-orders.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/sales-orders/sales-orders.service.ts
  - apps/api/test/sales-orders.e2e.test.ts
  - apps/web/e2e/quotes-orders-flow.test.mjs
  - docs/QUOTES_AND_ORDERS.md
  - apps/api/src/ledgers/documents.service.ts

### CRM-009 — Collections

- Module: CRM and finance integration
- Status: **Tested**
- Notes: Collections in the CRM are the existing collections features: overdue reminders drafted and approved before sending, collection priorities, payment predictions, payment plans and the collection forecast (AR-033/034/039/040); payment behaviour and credit risk also show on the customer 360 view.
- Evidence:
  - apps/api/src/collections/collections.service.ts
  - packages/accounting-engine/test/collections.test.ts
  - apps/api/test/collections.e2e.test.ts
  - apps/web/e2e/collections-flow.test.mjs

### CRM-010 — Customer profitability

- Module: CRM and finance integration
- Status: **Tested**
- Notes: Customer profitability: revenue (income lines of posted invoices less credit notes) less direct costs (expenses posted to the customer's linked projects), monthly for 12 months and to date; ranked on Customer insights.
- Evidence:
  - packages/accounting-engine/src/customer-insights.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/crm/customer-insights.service.ts
  - apps/api/test/customer-insights.e2e.test.ts
  - apps/web/e2e/customer-360-flow.test.mjs
  - apps/web/src/components/crm/customer-360.tsx
  - apps/web/src/app/orgs/[orgId]/sales/customer-insights/page.tsx
  - docs/CUSTOMER_360.md

### CRM-011 — Customer lifetime value

- Module: CRM and finance integration
- Status: **Tested**
- Notes: Lifetime value = gross profit to date + yearly gross profit (max of trailing 12m revenue and contract ARR, at the customer's margin) x expected years r/(1-r) (max 5) from the org's own 12-month retention; 3 years assumed (and shown) with fewer than 5 customers to measure.
- Evidence:
  - packages/accounting-engine/src/customer-insights.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/crm/customer-insights.service.ts
  - apps/api/test/customer-insights.e2e.test.ts
  - apps/web/e2e/customer-360-flow.test.mjs
  - apps/web/src/components/crm/customer-360.tsx
  - apps/web/src/app/orgs/[orgId]/sales/customer-insights/page.tsx
  - docs/CUSTOMER_360.md

### CRM-012 — Credit risk

- Module: CRM and finance integration
- Status: **Tested**
- Notes: Credit risk score 0-100 from 5 explained factors (overdue share, oldest overdue, days late, limit use, slowing), ratings low/medium/high/very high, suggested credit limit, credit hold that blocks invoice posting with audit trail.
- Evidence:
  - packages/accounting-engine/src/customer-insights.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/crm/customer-insights.service.ts
  - apps/api/test/customer-insights.e2e.test.ts
  - apps/web/e2e/customer-360-flow.test.mjs
  - apps/web/src/components/crm/customer-360.tsx
  - apps/web/src/app/orgs/[orgId]/sales/customer-insights/page.tsx
  - docs/CUSTOMER_360.md

### CRM-013 — Revenue forecasting

- Module: CRM and finance integration
- Status: **Tested**
- Notes: Deterministic forecast by month from active contracts (by invoice date, auto-renew runs on), open orders (left to bill, this month), open deals (weighted/full at close month) and the 3-month run rate of other sales; committed/expected/best; itemised; saved forecasts RF-0001 (immutable) compared with actual revenue (WAPE). AI explanation not built yet.
- Evidence:
  - packages/accounting-engine/src/revenue-forecast.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/crm/revenue-forecast.service.ts
  - apps/api/test/revenue-forecast.e2e.test.ts
  - apps/web/e2e/revenue-forecast-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/sales/revenue-forecast/page.tsx
  - docs/REVENUE_FORECAST.md

### RISK-001 — Duplicate invoice detection

- Module: Financial fraud and risk intelligence
- Status: **Tested**
- Notes: Possible duplicate bill (same vendor, same total, within N days, under different invoice numbers) and possible duplicate payment (same vendor, same amount, within N days). The same vendor invoice number is refused at entry (AP-018).
- Evidence:
  - packages/accounting-engine/src/alerts.ts
  - packages/accounting-engine/test/alerts.test.ts
  - apps/api/src/alerts
  - apps/api/test/alerts.e2e.test.ts
  - apps/web/e2e/alerts-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/alerts

### RISK-002 — Suspicious payment monitoring

- Module: Financial fraud and risk intelligence
- Status: **Tested**
- Notes: Suspicious payment monitoring is the payment fraud checks (AP-028): every vendor payment waiting in a batch or made in the last 90 days is checked for a bank account shared with an employee or another vendor, bank details changed just before paying, duplicate amounts within a week, payments to new vendors against no bill and near-duplicate vendor names, with a level and the reason for each sign.
- Evidence:
  - packages/accounting-engine/src/payment-fraud.ts
  - packages/accounting-engine/test/payment-fraud.test.ts
  - apps/api/src/payment-fraud
  - apps/api/test/payment-fraud.e2e.test.ts
  - apps/web/e2e/payment-fraud-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/purchases/payment-fraud/page.tsx

### RISK-003 — Vendor bank change alerts

- Module: Financial fraud and risk intelligence
- Status: **Tested**
- Notes: Vendor bank change alerts are part of the payment fraud checks (AP-028): a payment after bank details changed and not verified since, and the person who changed the details also making the payment, are high-level signs shown before the batch is paid.
- Evidence:
  - packages/accounting-engine/src/payment-fraud.ts
  - packages/accounting-engine/test/payment-fraud.test.ts
  - apps/api/src/payment-fraud
  - apps/api/test/payment-fraud.e2e.test.ts
  - apps/web/e2e/payment-fraud-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/purchases/payment-fraud/page.tsx

### RISK-004 — Unusual journal detection

- Module: Financial fraud and risk intelligence
- Status: **Tested**
- Notes: Manual journals posted in the last 90 days that are N times the median manual journal of the year before (with a minimum amount), or posted more than N days after their date.
- Evidence:
  - packages/accounting-engine/src/alerts.ts
  - packages/accounting-engine/test/alerts.test.ts
  - apps/api/src/alerts
  - apps/api/test/alerts.e2e.test.ts
  - apps/web/e2e/alerts-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/alerts

### RISK-005 — Expense fraud indicators

- Module: Financial fraud and risk intelligence
- Status: **Tested**
- Notes: Expense fraud indicators are the expense risk page and alert (EXP-023/024): unusual amounts, weekend and holiday spending, split claims, round amounts, duplicate receipts and the same receipt file on several claims, each with a level and reason.
- Evidence:
  - packages/accounting-engine/src/expense-risk.ts
  - packages/accounting-engine/test/expense-risk.test.ts
  - apps/api/src/expense-risk
  - apps/api/test/expense-risk.e2e.test.ts
  - apps/web/e2e/expense-risk-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/expenses/risk

### RISK-006 — Payroll anomalies

- Module: Financial fraud and risk intelligence
- Status: **Tested**
- Notes: Payroll anomalies on Risk checks: posted payslips paid for a month before joining or after leaving, gross pay over 25% above the average of the previous three months, and two employee records with the same name paid in the same month. Shown only to people who can read payroll. Thresholds are starting points and need review by an auditor or fraud examiner.
- Evidence:
  - packages/accounting-engine/src/risk-centre.ts
  - packages/accounting-engine/test/risk-centre.test.ts
  - apps/api/src/risk-checks
  - apps/api/test/risk-checks.e2e.test.ts
  - apps/web/e2e/risk-checks-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/risk-checks/page.tsx
  - docs/RISK_CHECKS.md

### RISK-007 — Unauthorized access detection

- Module: Financial fraud and risk intelligence
- Status: **Tested**
- Notes: Unauthorised access detection is the security monitor (SEC-023): repeated failed sign-ins, sign-ins from new places, refused access-rule attempts and token misuse raise security alerts for the platform team; organisations limit access by network, day and hour with access rules (SEC-004).
- Evidence:
  - apps/api/src/security-monitor
  - apps/api/test/security-monitor.e2e.test.ts
  - apps/web/e2e/security-monitoring-flow.test.mjs
  - apps/web/src/app/admin/security/page.tsx

### RISK-008 — Financial control violations

- Module: Financial fraud and risk intelligence
- Status: **Tested**
- Notes: Financial control violations are the segregation of duties checks (AUDIT-014) and the internal controls register (AUDIT-008/013); approval patterns on Risk checks (RISK-010) add self-approval and approvals just under a level.
- Evidence:
  - packages/accounting-engine/src/segregation-of-duties.ts
  - packages/accounting-engine/test/segregation-of-duties.test.ts
  - apps/api/src/segregation-of-duties
  - apps/api/test/segregation-of-duties.e2e.test.ts
  - apps/web/e2e/segregation-of-duties-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/segregation-of-duties/page.tsx

### RISK-009 — Transaction pattern analysis

- Module: Financial fraud and risk intelligence
- Status: **Tested**
- Notes: Transaction pattern analysis on Risk checks: 12 months of posted bill and payment amounts against the first-digit law (Benford) with the mean absolute deviation and Nigrini conformity bands (needs 100 amounts), and the share of round amounts of 10,000 or more. Thresholds are starting points and need review by an auditor or fraud examiner.
- Evidence:
  - packages/accounting-engine/src/risk-centre.ts
  - packages/accounting-engine/test/risk-centre.test.ts
  - apps/api/src/risk-checks
  - apps/api/test/risk-checks.e2e.test.ts
  - apps/web/e2e/risk-checks-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/risk-checks/page.tsx
  - docs/RISK_CHECKS.md

### RISK-010 — Payment approval anomalies

- Module: Financial fraud and risk intelligence
- Status: **Tested**
- Notes: Payment approval anomalies on Risk checks: approvals of documents and payment batches by the person who asked, within a minute, outside 07:00-21:00 or at a weekend (India time), one approver deciding 80% or more of one person's five or more requests, and posted bills within 5% under an approval level. People are named, never shown by id. Thresholds are starting points and need review by an auditor or fraud examiner.
- Evidence:
  - packages/accounting-engine/src/risk-centre.ts
  - packages/accounting-engine/test/risk-centre.test.ts
  - apps/api/src/risk-checks
  - apps/api/test/risk-checks.e2e.test.ts
  - apps/web/e2e/risk-checks-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/risk-checks/page.tsx
  - docs/RISK_CHECKS.md

### RISK-011 — Supplier concentration risk

- Module: Financial fraud and risk intelligence
- Status: **Tested**
- Notes: Supplier concentration risk on Risk checks: the five largest suppliers by posted bills in 12 months with their share, the top three's share and the Herfindahl-Hirschman index; high from 40% for one supplier or an index of 2,500, medium from 25% or 1,500. Thresholds are starting points and need review by an auditor or fraud examiner.
- Evidence:
  - packages/accounting-engine/src/risk-centre.ts
  - packages/accounting-engine/test/risk-centre.test.ts
  - apps/api/src/risk-checks
  - apps/api/test/risk-checks.e2e.test.ts
  - apps/web/e2e/risk-checks-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/risk-checks/page.tsx
  - docs/RISK_CHECKS.md

### RISK-012 — Customer concentration risk

- Module: Financial fraud and risk intelligence
- Status: **Tested**
- Notes: Revenue by customer from posted invoices less credit notes (tax excluded) over the last 12 months and per month: top 5 with shares, the rest grouped, and a warning when one customer is 40% or more. No alerts or scoring.
- Evidence:
  - packages/accounting-engine/src/kpis.ts
  - packages/accounting-engine/test/kpis.test.ts
  - apps/api/src/kpis
  - apps/api/test/kpis.e2e.test.ts
  - apps/web/e2e/kpis-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/reports/kpis

### RISK-013 — Liquidity risk

- Module: Financial fraud and risk intelligence
- Status: **Tested**
- Notes: Liquidity risk is covered by Treasury > Liquidity (TRS-003/004/005/006): working capital and current ratio, cash reserve against a policy, a predicted cash shortage with the levers to close it, and bank visibility. No separate risk score.
- Evidence:
  - packages/accounting-engine/src/treasury-liquidity.ts
  - packages/accounting-engine/test/treasury-liquidity.test.ts
  - apps/api/test/treasury-liquidity.e2e.test.ts
  - apps/web/e2e/liquidity-flow.test.mjs

### RISK-014 — Currency exposure risk

- Module: Financial fraud and risk intelligence
- Status: **Tested**
- Notes: Currency exposure risk is covered by Treasury > Currency risk (TRS-014/022): open foreign-currency receivables, payables and bank balances by currency, the effect of a rate move, and the FX_EXPOSURE alert. Needs multi-currency on. No hedging.
- Evidence:
  - packages/accounting-engine/src/fx-risk.ts
  - packages/accounting-engine/test/fx-risk.test.ts
  - apps/api/test/fx-risk.e2e.test.ts
  - apps/web/e2e/currency-risk-flow.test.mjs

### RISK-015 — Credit risk

- Module: Financial fraud and risk intelligence
- Status: **Tested**
- Notes: Credit risk is the customer credit risk in Customer 360 (CRM-012): a 0-100 score from explained factors, a rating, a suggested credit limit and credit hold; plus payment predictions for open invoices (AR-033).
- Evidence:
  - packages/accounting-engine/src/customer-insights.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/crm/customer-insights.service.ts
  - apps/api/test/customer-insights.e2e.test.ts
  - apps/web/e2e/customer-360-flow.test.mjs
  - apps/web/src/components/crm/customer-360.tsx
  - apps/web/src/app/orgs/[orgId]/sales/customer-insights/page.tsx
  - docs/CUSTOMER_360.md

### RISK-016 — Operational financial risk

- Module: Financial fraud and risk intelligence
- Status: **Tested**
- Notes: Operational financial risk is the risk monitor (DASH-036): one explained score per area (cash, receivables, payables, compliance, fraud signs, expenses, bank activity, vendors) from the same checks as the alerts, with the trend over time.
- Evidence:
  - packages/accounting-engine/src/risk-monitor.ts
  - packages/accounting-engine/test/risk-monitor.test.ts
  - apps/api/src/financial-visuals/risk-monitor.service.ts
  - apps/api/test/risk-monitor.e2e.test.ts
  - apps/web/e2e/risk-monitor-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/reports/risk-monitor

### RISK-017 — Use explainable risk scoring

- Module: Financial fraud and risk intelligence
- Status: **Tested**
- Notes: Risk scores are explainable: the risk monitor lists every factor with its weight and the finding behind it; customer credit risk, payment predictions and supplier concentration show their factors and thresholds. No opaque model is used.
- Evidence:
  - packages/accounting-engine/src/risk-monitor.ts
  - packages/accounting-engine/test/risk-monitor.test.ts
  - apps/api/test/risk-monitor.e2e.test.ts
  - apps/web/e2e/risk-monitor-flow.test.mjs

### RISK-018 — Provide evidence and reasons for alerts

- Module: Financial fraud and risk intelligence
- Status: **Tested**
- Notes: Every alert stores the figures and records it was raised on (facts, linked records, a table) and the check description; history of every state change.
- Evidence:
  - packages/accounting-engine/src/alerts.ts
  - packages/accounting-engine/test/alerts.test.ts
  - apps/api/src/alerts
  - apps/api/test/alerts.e2e.test.ts
  - apps/web/e2e/alerts-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/alerts

### RISK-019 — Do not automatically accuse individuals of fraud

- Module: Financial fraud and risk intelligence
- Status: **Tested**
- Notes: Alerts are worded as things to check, never as accusations; dismissing needs a reason and is kept in the history and audit trail.
- Evidence:
  - packages/accounting-engine/src/alerts.ts
  - packages/accounting-engine/test/alerts.test.ts
  - apps/api/src/alerts
  - apps/api/test/alerts.e2e.test.ts
  - apps/web/e2e/alerts-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/alerts

### AUDIT-001 — Internal audit workspace

- Module: Continuous audit and governance
- Status: **Tested**
- Notes: Internal audit engagements (IA-001…) with scope, a lead and a different reviewer who can approve; planning, fieldwork, review, closed; work programme steps done by assignee or lead and signed off only by the reviewer (never their own work) or sent back; linked samples must be tested before review; linked findings shown live; closed with a conclusion and kept as closed (guards); every change in history and audited.
- Evidence:
  - packages/accounting-engine/src/audit-engagements.ts
  - packages/accounting-engine/test/audit-engagements.test.ts
  - apps/api/src/db/collections/audit-engagements.ts
  - apps/api/src/audit-engagements/audit-engagements.service.ts
  - apps/api/test/audit-engagements.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/audit-engagements/[engagementId]/page.tsx
  - apps/web/e2e/audit-engagements-flow.test.mjs
  - docs/INTERNAL_AUDIT.md

### AUDIT-002 — External auditor portal

- Module: Continuous audit and governance
- Status: **Tested**
- Notes: Owners/admins give a named external auditor a private read-only link (7/30/90 days, secret shown once, SHA-256 stored) to one engagement: scope, work and sign-offs, conclusion, accepted evidence only (files downloadable, each opening audited), findings, samples and the trial balance at scope end; views and downloads counted; withdraw at any time; links immutable and kept; public routes rate-limited, no-store, region and suspension checked.
- Evidence:
  - packages/accounting-engine/src/auditor-portal.ts
  - packages/accounting-engine/test/auditor-portal.test.ts
  - apps/api/src/db/collections/auditor-portal.ts
  - apps/api/src/auditor-portal/auditor-portal.service.ts
  - apps/api/test/auditor-portal.e2e.test.ts
  - apps/web/src/app/auditor-portal/[token]/page.tsx
  - apps/web/src/components/auditor-portal/auditor-links-card.tsx
  - apps/web/e2e/auditor-portal-flow.test.mjs
  - docs/AUDITOR_PORTAL.md

### AUDIT-003 — Audit evidence management

- Module: Continuous audit and governance
- Status: **Tested**
- Notes: Evidence requests (ER-001…) asked by the engagement lead of a member (not the reviewer) with a due date; files attached only by that member or the lead while requested; submitted with each file's SHA-256; returned with what is missing or accepted by the lead or reviewer, never the submitter; overdue tracking and Waiting for me; engagement held from review until all evidence is accepted; accepted evidence immutable (guards and attachment access); audited with file references.
- Evidence:
  - packages/accounting-engine/src/audit-evidence.ts
  - packages/accounting-engine/test/audit-evidence.test.ts
  - apps/api/src/db/collections/audit-evidence.ts
  - apps/api/src/audit-evidence/audit-evidence.service.ts
  - apps/api/src/attachments/attachments.service.ts
  - apps/api/test/audit-evidence-requests.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/audit-evidence/[requestId]/page.tsx
  - apps/web/e2e/audit-evidence-requests-flow.test.mjs
  - docs/AUDIT_EVIDENCE.md

### AUDIT-004 — Audit trails

- Module: Continuous audit and governance
- Status: **Tested**
- Evidence:
  - apps/api/test/ledger.e2e.test.ts › audit trail
  - GET /v1/orgs/:orgId/audit-events, /verify
  - apps/web/src/app/orgs/[orgId]/audit
  - apps/web/e2e/ledger-flow.test.mjs

### AUDIT-005 — Transaction history

- Module: Continuous audit and governance
- Status: **Tested**
- Notes: Per-transaction history on documents, payments, journals and expense claims: own events plus allocations, files and journal entries, in words, each checked against its hash.
- Evidence:
  - packages/accounting-engine/src/transaction-history.ts
  - packages/accounting-engine/test/transaction-history.test.ts
  - apps/api/src/transaction-history/transaction-history.service.ts
  - apps/api/test/transaction-history.e2e.test.ts
  - apps/web/src/components/transaction-history.tsx
  - apps/web/e2e/transaction-history-flow.test.mjs

### AUDIT-006 — Approval history

- Module: Continuous audit and governance
- Status: **Tested**
- Notes: Every request, decision, withdrawal and cancellation is kept (never deleted, trigger-enforced) and audited.
- Evidence:
  - apps/api/test/attachments-approvals.e2e.test.ts
  - apps/web/src/components/approvals/approval-card.tsx

### AUDIT-007 — Document versioning

- Module: Continuous audit and governance
- Status: **Tested**
- Notes: New versions of attached files on any record: the new file takes the earlier one's place with the next version number and a note; earlier versions kept unchanged and openable from the history; a file is replaced once (unique index, races give NOT_LATEST); guards keep versions fixed; audited (attachment.new_version).
- Evidence:
  - apps/api/src/attachments/attachments.service.ts
  - apps/api/src/attachments/attachments.controller.ts
  - apps/api/src/db/collections/sales.ts
  - apps/api/test/document-versions.e2e.test.ts
  - apps/web/src/components/attachments.tsx
  - apps/web/e2e/document-versions-flow.test.mjs
  - docs/DOCUMENT_VERSIONING.md

### AUDIT-008 — Financial control testing

- Module: Continuous audit and governance
- Status: **Tested**
- Notes: Controls tested per ended period (monthly, fiscal quarter, fiscal year); four library controls are checked against the books by the server (bank reconciliations, journal segregation, vendor bank detail verification, period locks) with the evidence kept; manual tests need a result and notes; tests immutable and audited; due and overdue tracking.
- Evidence:
  - packages/accounting-engine/src/internal-controls.ts
  - packages/accounting-engine/test/internal-controls.test.ts
  - apps/api/src/internal-controls/internal-controls.service.ts
  - apps/api/test/internal-controls.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/controls/page.tsx
  - apps/web/src/app/orgs/[orgId]/controls/[controlId]/page.tsx
  - apps/web/e2e/controls-register-flow.test.mjs
  - docs/INTERNAL_CONTROLS.md

### AUDIT-009 — Audit sampling

- Module: Continuous audit and governance
- Status: **Tested**
- Notes: Random, monetary unit (systematic, items above the interval always picked) and high-value samples of posted journals, bills, invoices or supplier payments for a date range; seeded so the same sample can be drawn again and checked; population fingerprint shows later changes; each item result recorded once; completed samples immutable; audited.
- Evidence:
  - packages/accounting-engine/src/audit-sampling.ts
  - packages/accounting-engine/test/audit-sampling.test.ts
  - apps/api/src/audit-sampling/audit-sampling.service.ts
  - apps/api/test/audit-sampling.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/audit-samples/page.tsx
  - apps/web/src/app/orgs/[orgId]/audit-samples/[sampleId]/page.tsx
  - apps/web/e2e/audit-samples-flow.test.mjs
  - docs/AUDIT_SAMPLING.md

### AUDIT-010 — Exception tracking

- Module: Continuous audit and governance
- Status: **Tested**
- Notes: Alerts are tracked per finding: open, acknowledged, dismissed (with reason) or cleared when no longer found; reopen on recurrence; append-only history and audit events.
- Evidence:
  - packages/accounting-engine/src/alerts.ts
  - packages/accounting-engine/test/alerts.test.ts
  - apps/api/src/alerts
  - apps/api/test/alerts.e2e.test.ts
  - apps/web/e2e/alerts-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/alerts

### AUDIT-011 — Audit findings

- Module: Continuous audit and governance
- Status: **Tested**
- Notes: Findings raised by hand or from a failed control test (once per test, with its exceptions), with severity, remediation owner, plan and due date (14/30/60 days by severity); numbered F-001; overdue tracking; immutable once closed; audited.
- Evidence:
  - packages/accounting-engine/src/audit-findings.ts
  - packages/accounting-engine/test/audit-findings.test.ts
  - apps/api/src/audit-findings/audit-findings.service.ts
  - apps/api/test/audit-findings.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/audit-findings/page.tsx
  - apps/web/src/app/orgs/[orgId]/audit-findings/[findingId]/page.tsx
  - apps/web/e2e/audit-findings-flow.test.mjs
  - docs/AUDIT_FINDINGS.md

### AUDIT-012 — Remediation workflows

- Module: Continuous audit and governance
- Status: **Tested**
- Notes: Remediation workflow: open, in progress, ready for review (and back), with a note per step; closed only by someone other than the remediation owner with approvals.decide, and for control-test findings only after a later passing test of the control.
- Evidence:
  - packages/accounting-engine/src/audit-findings.ts
  - packages/accounting-engine/test/audit-findings.test.ts
  - apps/api/src/audit-findings/audit-findings.service.ts
  - apps/api/test/audit-findings.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/audit-findings/page.tsx
  - apps/web/src/app/orgs/[orgId]/audit-findings/[findingId]/page.tsx
  - apps/web/e2e/audit-findings-flow.test.mjs
  - docs/AUDIT_FINDINGS.md

### AUDIT-013 — Control ownership

- Module: Continuous audit and governance
- Status: **Tested**
- Notes: Every control has an owner who must be a member working on the books; owners cannot test their own control while someone else can (marked when they must); owner changes audited with before and after.
- Evidence:
  - packages/accounting-engine/src/internal-controls.ts
  - packages/accounting-engine/test/internal-controls.test.ts
  - apps/api/src/internal-controls/internal-controls.service.ts
  - apps/api/test/internal-controls.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/controls/page.tsx
  - apps/web/src/app/orgs/[orgId]/controls/[controlId]/page.tsx
  - apps/web/e2e/controls-register-flow.test.mjs
  - docs/INTERNAL_CONTROLS.md

### AUDIT-014 — Segregation-of-duties checks

- Module: Continuous audit and governance
- Status: **Tested**
- Notes: Detective checks over a period: manual journals and bills posted by their author, self-approved payment batches, a vendor paid by whoever changed their bank details, a bank reconciled by whoever recorded its payments; conflicting duties per member's role; findings cleared by an uninvolved approver with a reason, immutable and audited. Preventive rules stay in approvals and payment batches.
- Evidence:
  - packages/accounting-engine/src/segregation-of-duties.ts
  - packages/accounting-engine/test/segregation-of-duties.test.ts
  - apps/api/src/segregation-of-duties/segregation-of-duties.service.ts
  - apps/api/test/segregation-of-duties.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/segregation-of-duties/page.tsx
  - apps/web/e2e/segregation-of-duties-flow.test.mjs
  - docs/SEGREGATION_OF_DUTIES.md

### AUDIT-015 — Period-close certification

- Module: Continuous audit and governance
- Status: **Tested**
- Notes: Closing a month records a certification: who closed it and when, the checklist as it stood (with the warnings accepted and the note saying why), and the month's totals (revenue, expenses, net profit, assets, liabilities, trial balance, journals posted). Only owners and admins can close or reopen; a database trigger keeps a certification unchanged except for recording one reopening with its reason, and an unlock on the periods page is refused while the close stands.
- Evidence:
  - apps/api/src/close/close.service.ts
  - apps/api/test/close.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/close/[periodId]/page.tsx
  - apps/web/e2e/close-flow.test.mjs
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - docs/MONTH_END_CLOSE.md

### AUDIT-016 — AI action history

- Module: Continuous audit and governance
- Status: **Tested**
- Notes: Copilot conversations keep each answer with the reports it read; finished messages cannot be changed (database trigger).
- Evidence:
  - apps/api/src/copilot
  - apps/api/test/copilot.e2e.test.ts
  - apps/web/e2e/copilot-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/copilot
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json

### AUDIT-017 — Financial transaction replay

- Module: Continuous audit and governance
- Status: **Tested**
- Notes: Replays the posted ledger as it stood at a past moment (posting time) for entries dated up to a cut-off, beside the ledger now, with each entry posted since that explains the difference; read-only, audited (ledger.replayed), needs audit.read.
- Evidence:
  - packages/accounting-engine/src/ledger-replay.ts
  - packages/accounting-engine/test/ledger-replay.test.ts
  - apps/api/src/ledger-replay/ledger-replay.service.ts
  - apps/api/test/ledger-replay.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/ledger-replay/page.tsx
  - apps/web/e2e/ledger-replay-flow.test.mjs
  - docs/LEDGER_REPLAY.md

### AUDIT-018 — Agent identity

- Module: Continuous audit and governance
- Status: **Tested**
- Notes: Every AI call's decision record names the agent (Copilot, bank line assistant, month-end reviewer, collections, CFO writer, policy/dashboard/report drafters, setup assistant), the member it acted for and whose key it used.
- Evidence:
  - packages/accounting-engine/src/ai-decision-records.ts
  - packages/accounting-engine/test/ai-decision-records.test.ts
  - apps/api/src/usage/usage.service.ts
  - apps/api/src/ai-decisions/ai-decisions.service.ts
  - apps/api/test/ai-decisions.e2e.test.ts
  - apps/web/src/components/ai/decision-records.tsx
  - apps/web/e2e/ai-decision-records-flow.test.mjs
  - docs/AI_DECISION_RECORDS.md

### AUDIT-019 — Model version

- Module: Continuous audit and governance
- Status: **Tested**
- Notes: AI activity page (Governance): every copilot answer and reminder draft shows the model asked and the model that answered, from the provider response.
- Evidence:
  - apps/api/src/collections/collections.service.ts
  - apps/api/test/collections.e2e.test.ts
  - apps/web/e2e/collections-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/ai-activity/page.tsx

### AUDIT-020 — Prompt or policy version

- Module: Continuous audit and governance
- Status: **Tested**
- Notes: Each decision record keeps SHA-256 fingerprints of the exact system prompt and tool definitions sent (promptVersion, toolsVersion), the tool names and the model requested and served.
- Evidence:
  - packages/accounting-engine/src/ai-decision-records.ts
  - packages/accounting-engine/test/ai-decision-records.test.ts
  - apps/api/src/usage/usage.service.ts
  - apps/api/src/ai-decisions/ai-decisions.service.ts
  - apps/api/test/ai-decisions.e2e.test.ts
  - apps/web/src/components/ai/decision-records.tsx
  - apps/web/e2e/ai-decision-records-flow.test.mjs
  - docs/AI_DECISION_RECORDS.md

### AUDIT-021 — Data sources

- Module: Continuous audit and governance
- Status: **Tested**
- Notes: Each decision record lists the data the model was given: the caller's description (bank line, close figures, customer balances, report facts) plus every tool result read in that call, and the record it was about.
- Evidence:
  - packages/accounting-engine/src/ai-decision-records.ts
  - packages/accounting-engine/test/ai-decision-records.test.ts
  - apps/api/src/usage/usage.service.ts
  - apps/api/src/ai-decisions/ai-decisions.service.ts
  - apps/api/test/ai-decisions.e2e.test.ts
  - apps/web/src/components/ai/decision-records.tsx
  - apps/web/e2e/ai-decision-records-flow.test.mjs
  - docs/AI_DECISION_RECORDS.md

### AUDIT-022 — Proposed action

- Module: Continuous audit and governance
- Status: **Tested**
- Notes: Every AI proposal is kept as proposed (bank suggestions: the action and references the model sent, and the resolved records; reminders: the text the model wrote), frozen by database triggers, next to what a person decided. Month-end close entries keep the lines, reason and confidence the model proposed, frozen the same way.
- Evidence:
  - apps/api/src/bank-ai/bank-ai.service.ts
  - apps/api/src/collections/collections.service.ts
  - apps/api/test/bank-ai.e2e.test.ts
  - apps/api/test/collections.e2e.test.ts
  - apps/web/e2e/bank-ai-flow.test.mjs
  - apps/api/src/close/close.service.ts
  - apps/api/test/close.e2e.test.ts

### AUDIT-023 — Reasoning summary

- Module: Continuous audit and governance
- Status: **Tested**
- Notes: Each AI proposal stores and shows the model's own short reason (bank suggestions) or risk reasons (reminders), with the checks run on it. These are the model's stated reasons, not its internal reasoning. Month-end close entries keep the lines, reason and confidence the model proposed, frozen the same way.
- Evidence:
  - apps/api/src/bank-ai/bank-ai.service.ts
  - apps/api/src/collections/collections.service.ts
  - apps/web/src/app/orgs/[orgId]/banking/[accountId]/ai/page.tsx
  - apps/web/src/app/orgs/[orgId]/sales/collections/[reminderId]/page.tsx
  - apps/api/src/close/close.service.ts
  - apps/api/test/close.e2e.test.ts

### AUDIT-024 — Approval status

- Module: Continuous audit and governance
- Status: **Tested**
- Evidence:
  - apps/api/test/attachments-approvals.e2e.test.ts
  - apps/web/e2e/approvals-flow.test.mjs

### AUDIT-025 — Approving user

- Module: Continuous audit and governance
- Status: **Tested**
- Notes: Approver name, time and note are stored on the request; the approver must differ from the preparer when the rule says so (database-enforced).
- Evidence:
  - apps/api/test/attachments-approvals.e2e.test.ts
  - apps/web/e2e/approvals-flow.test.mjs

### AUDIT-026 — Execution result

- Module: Continuous audit and governance
- Status: **Tested**
- Notes: AI activity page: the outcome of each AI call (answered, declined, failed, drafted) with tokens used, and for reminders what a person decided (sent, sent with edits, rejected, not delivered).
- Evidence:
  - apps/api/src/collections/collections.service.ts
  - apps/api/test/collections.e2e.test.ts
  - apps/web/e2e/collections-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/ai-activity/page.tsx

### AUDIT-027 — Timestamp

- Module: Continuous audit and governance
- Status: **Tested**
- Notes: Each decision record keeps when the call started and ended and how long it took; listed newest first with paging by time.
- Evidence:
  - packages/accounting-engine/src/ai-decision-records.ts
  - packages/accounting-engine/test/ai-decision-records.test.ts
  - apps/api/src/usage/usage.service.ts
  - apps/api/src/ai-decisions/ai-decisions.service.ts
  - apps/api/test/ai-decisions.e2e.test.ts
  - apps/web/src/components/ai/decision-records.tsx
  - apps/web/e2e/ai-decision-records-flow.test.mjs
  - docs/AI_DECISION_RECORDS.md

### AUDIT-028 — Relevant evidence references

- Module: Continuous audit and governance
- Status: **Tested**
- Notes: Evidence files are linked to the records they support with a SHA-256 checksum. Every audit event about a record that can hold files also carries a reference to each file attached at that moment: id, name and SHA-256, hashed into the chain. The audit trail page shows and links them.
- Evidence:
  - apps/api/test/attachments-approvals.e2e.test.ts
  - apps/api/src/audit/audit.service.ts
  - apps/api/test/audit-evidence.e2e.test.ts
  - apps/web/e2e/audit-evidence-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/audit/page.tsx
  - docs/SECURITY.md

### AUDIT-029 — Do not expose hidden model chain-of-thought

- Module: Continuous audit and governance
- Status: **Tested**
- Notes: Thinking and redacted-thinking blocks are never copied into decision records or returned by any endpoint (tested); records only say whether reasoning was withheld.
- Evidence:
  - packages/accounting-engine/src/ai-decision-records.ts
  - packages/accounting-engine/test/ai-decision-records.test.ts
  - apps/api/src/usage/usage.service.ts
  - apps/api/src/ai-decisions/ai-decisions.service.ts
  - apps/api/test/ai-decisions.e2e.test.ts
  - apps/web/src/components/ai/decision-records.tsx
  - apps/web/e2e/ai-decision-records-flow.test.mjs
  - docs/AI_DECISION_RECORDS.md

### AUDIT-030 — Store concise, auditable decision explanations instead

- Module: Continuous audit and governance
- Status: **Tested**
- Notes: Each decision record keeps the model's own short stated reason (tool reason field, else 'Used <tool>' or the start of its text, max 500 chars); copilot answers stay private (only the fact of the answer).
- Evidence:
  - packages/accounting-engine/src/ai-decision-records.ts
  - packages/accounting-engine/test/ai-decision-records.test.ts
  - apps/api/src/usage/usage.service.ts
  - apps/api/src/ai-decisions/ai-decisions.service.ts
  - apps/api/test/ai-decisions.e2e.test.ts
  - apps/web/src/components/ai/decision-records.tsx
  - apps/web/e2e/ai-decision-records-flow.test.mjs
  - docs/AI_DECISION_RECORDS.md

### DOC-001 — Create a secure financial document management system

- Module: Document intelligence
- Status: **Tested**
- Notes: Document vault: filed PDFs/photos as VAULT_DOCUMENT attachments (versions, scanning, encryption), read and reviewed.
- Evidence:
  - packages/tax-engine/src/document-intelligence.ts
  - packages/tax-engine/test/document-intelligence.test.ts
  - apps/api/src/document-vault/document-vault.service.ts
  - apps/api/test/document-vault.e2e.test.ts
  - apps/web/e2e/document-vault-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/documents/vault/page.tsx
  - docs/DOCUMENT_VAULT.md

### DOC-002 — Invoices

- Module: Document intelligence
- Status: **Tested**
- Notes: Invoice and bill files attached to the document record.
- Evidence:
  - apps/api/test/attachments-approvals.e2e.test.ts › attachments
  - apps/web/e2e/approvals-flow.test.mjs
  - POST /v1/orgs/:orgId/attachments

### DOC-003 — Receipts

- Module: Document intelligence
- Status: **Tested**
- Notes: Receipts attach to documents, payments and journal entries.
- Evidence:
  - apps/api/test/attachments-approvals.e2e.test.ts › attachments
  - apps/web/e2e/approvals-flow.test.mjs

### DOC-004 — Purchase orders

- Module: Document intelligence
- Status: **Tested**
- Notes: Vault kind PURCHASE_ORDER (also PO files on purchase orders).
- Evidence:
  - packages/tax-engine/src/document-intelligence.ts
  - packages/tax-engine/test/document-intelligence.test.ts
  - apps/api/src/document-vault/document-vault.service.ts
  - apps/api/test/document-vault.e2e.test.ts
  - apps/web/e2e/document-vault-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/documents/vault/page.tsx
  - docs/DOCUMENT_VAULT.md

### DOC-005 — Contracts

- Module: Document intelligence
- Status: **Tested**
- Notes: Vault kind CONTRACT with clauses.
- Evidence:
  - packages/tax-engine/src/document-intelligence.ts
  - packages/tax-engine/test/document-intelligence.test.ts
  - apps/api/src/document-vault/document-vault.service.ts
  - apps/api/test/document-vault.e2e.test.ts
  - apps/web/e2e/document-vault-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/documents/vault/page.tsx
  - docs/DOCUMENT_VAULT.md

### DOC-006 — Bank statements

- Module: Document intelligence
- Status: **Tested**
- Notes: Bank advices and receipts are attached to statement lines from the bank account screen (Files button per line, with a count); removal needs a reason. Statement CSV import itself is BANK-*.
- Evidence:
  - apps/api/test/banking.e2e.test.ts
  - apps/web/e2e/bank-line-files-flow.test.mjs
  - apps/web/src/components/banking/account-page.tsx

### DOC-007 — Tax notices

- Module: Document intelligence
- Status: **Tested**
- Notes: Vault kind TAX_NOTICE (tax notices module keeps notice files too).
- Evidence:
  - packages/tax-engine/src/document-intelligence.ts
  - packages/tax-engine/test/document-intelligence.test.ts
  - apps/api/src/document-vault/document-vault.service.ts
  - apps/api/test/document-vault.e2e.test.ts
  - apps/web/e2e/document-vault-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/documents/vault/page.tsx
  - docs/DOCUMENT_VAULT.md

### DOC-008 — Financial statements

- Module: Document intelligence
- Status: **Tested**
- Notes: Vault kind FINANCIAL_STATEMENT.
- Evidence:
  - packages/tax-engine/src/document-intelligence.ts
  - packages/tax-engine/test/document-intelligence.test.ts
  - apps/api/src/document-vault/document-vault.service.ts
  - apps/api/test/document-vault.e2e.test.ts
  - apps/web/e2e/document-vault-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/documents/vault/page.tsx
  - docs/DOCUMENT_VAULT.md

### DOC-009 — Payroll documents

- Module: Document intelligence
- Status: **Tested**
- Notes: Vault kind PAYROLL, hidden without payroll.read.
- Evidence:
  - packages/tax-engine/src/document-intelligence.ts
  - packages/tax-engine/test/document-intelligence.test.ts
  - apps/api/src/document-vault/document-vault.service.ts
  - apps/api/test/document-vault.e2e.test.ts
  - apps/web/e2e/document-vault-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/documents/vault/page.tsx
  - docs/DOCUMENT_VAULT.md

### DOC-010 — Audit documents

- Module: Document intelligence
- Status: **Tested**
- Notes: Vault kind AUDIT.
- Evidence:
  - packages/tax-engine/src/document-intelligence.ts
  - packages/tax-engine/test/document-intelligence.test.ts
  - apps/api/src/document-vault/document-vault.service.ts
  - apps/api/test/document-vault.e2e.test.ts
  - apps/web/e2e/document-vault-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/documents/vault/page.tsx
  - docs/DOCUMENT_VAULT.md

### DOC-011 — Vendor agreements

- Module: Document intelligence
- Status: **Tested**
- Notes: Vault kind VENDOR_AGREEMENT.
- Evidence:
  - packages/tax-engine/src/document-intelligence.ts
  - packages/tax-engine/test/document-intelligence.test.ts
  - apps/api/src/document-vault/document-vault.service.ts
  - apps/api/test/document-vault.e2e.test.ts
  - apps/web/e2e/document-vault-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/documents/vault/page.tsx
  - docs/DOCUMENT_VAULT.md

### DOC-012 — Loan agreements

- Module: Document intelligence
- Status: **Tested**
- Notes: Vault kind LOAN_AGREEMENT with obligations.
- Evidence:
  - packages/tax-engine/src/document-intelligence.ts
  - packages/tax-engine/test/document-intelligence.test.ts
  - apps/api/src/document-vault/document-vault.service.ts
  - apps/api/test/document-vault.e2e.test.ts
  - apps/web/e2e/document-vault-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/documents/vault/page.tsx
  - docs/DOCUMENT_VAULT.md

### DOC-013 — Compliance certificates

- Module: Document intelligence
- Status: **Tested**
- Notes: Vault kind COMPLIANCE_CERTIFICATE with expiry.
- Evidence:
  - packages/tax-engine/src/document-intelligence.ts
  - packages/tax-engine/test/document-intelligence.test.ts
  - apps/api/src/document-vault/document-vault.service.ts
  - apps/api/test/document-vault.e2e.test.ts
  - apps/web/e2e/document-vault-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/documents/vault/page.tsx
  - docs/DOCUMENT_VAULT.md

### DOC-014 — OCR

- Module: Document intelligence
- Status: **Tested**
- Notes: PDF text layer or tesseract OCR; low OCR confidence holds values for review.
- Evidence:
  - packages/tax-engine/src/document-intelligence.ts
  - packages/tax-engine/test/document-intelligence.test.ts
  - apps/api/src/document-vault/document-vault.service.ts
  - apps/api/test/document-vault.e2e.test.ts
  - apps/web/e2e/document-vault-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/documents/vault/page.tsx
  - docs/DOCUMENT_VAULT.md

### DOC-015 — Classification

- Module: Document intelligence
- Status: **Tested**
- Notes: Rule-based classification with confidence and signals.
- Evidence:
  - packages/tax-engine/src/document-intelligence.ts
  - packages/tax-engine/test/document-intelligence.test.ts
  - apps/api/src/document-vault/document-vault.service.ts
  - apps/api/test/document-vault.e2e.test.ts
  - apps/web/e2e/document-vault-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/documents/vault/page.tsx
  - docs/DOCUMENT_VAULT.md

### DOC-016 — Entity extraction

- Module: Document intelligence
- Status: **Tested**
- Notes: Number, dates, total, currency, GSTIN, PAN, expiry with source line.
- Evidence:
  - packages/tax-engine/src/document-intelligence.ts
  - packages/tax-engine/test/document-intelligence.test.ts
  - apps/api/src/document-vault/document-vault.service.ts
  - apps/api/test/document-vault.e2e.test.ts
  - apps/web/e2e/document-vault-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/documents/vault/page.tsx
  - docs/DOCUMENT_VAULT.md

### DOC-017 — Field validation

- Module: Document intelligence
- Status: **Tested**
- Notes: GSTIN checksum, PAN shape, date order, positive total; corrections validated.
- Evidence:
  - packages/tax-engine/src/document-intelligence.ts
  - packages/tax-engine/test/document-intelligence.test.ts
  - apps/api/src/document-vault/document-vault.service.ts
  - apps/api/test/document-vault.e2e.test.ts
  - apps/web/e2e/document-vault-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/documents/vault/page.tsx
  - docs/DOCUMENT_VAULT.md

### DOC-018 — Duplicate detection

- Module: Document intelligence
- Status: **Tested**
- Notes: Exact duplicates (same SHA-256): refused on the same record; on other records named when uploaded and listed (only records the person may see), and listed on Duplicate files with a risk (two claims or two bills first). Not built: near-duplicate detection of rescans or photos.
- Evidence:
  - apps/api/test/attachments-approvals.e2e.test.ts › checks the bytes, not the claimed type, and refuses empty, oversized and duplicate files
  - packages/accounting-engine/src/duplicate-files.ts
  - packages/accounting-engine/test/duplicate-files.test.ts
  - apps/api/src/attachments/attachments.service.ts
  - apps/api/test/duplicate-files.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/duplicate-files/page.tsx
  - apps/web/e2e/duplicate-files-flow.test.mjs
  - docs/DUPLICATE_FILES.md

### DOC-019 — Contract clause extraction

- Module: Document intelligence
- Status: **Tested**
- Notes: Ten clause types from sentences.
- Evidence:
  - packages/tax-engine/src/document-intelligence.ts
  - packages/tax-engine/test/document-intelligence.test.ts
  - apps/api/src/document-vault/document-vault.service.ts
  - apps/api/test/document-vault.e2e.test.ts
  - apps/web/e2e/document-vault-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/documents/vault/page.tsx
  - docs/DOCUMENT_VAULT.md

### DOC-020 — Invoice matching

- Module: Document intelligence
- Status: **Tested**
- Notes: Invoice matching is bill-to-PO matching (purchases) and contract matching (sales); vault keeps invoice numbers and totals.
- Evidence:
  - apps/api/test/purchase-orders.e2e.test.ts
  - apps/api/src/contract-matching
  - docs/DOCUMENT_VAULT.md

### DOC-021 — Semantic search

- Module: Document intelligence
- Status: **Tested**
- Notes: Ranked keyword search with financial synonyms (not vector embeddings).
- Evidence:
  - packages/tax-engine/src/document-intelligence.ts
  - packages/tax-engine/test/document-intelligence.test.ts
  - apps/api/src/document-vault/document-vault.service.ts
  - apps/api/test/document-vault.e2e.test.ts
  - apps/web/e2e/document-vault-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/documents/vault/page.tsx
  - docs/DOCUMENT_VAULT.md

### DOC-022 — Document summarization

- Module: Document intelligence
- Status: **Tested**
- Notes: Extractive key sentences, no AI.
- Evidence:
  - packages/tax-engine/src/document-intelligence.ts
  - packages/tax-engine/test/document-intelligence.test.ts
  - apps/api/src/document-vault/document-vault.service.ts
  - apps/api/test/document-vault.e2e.test.ts
  - apps/web/e2e/document-vault-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/documents/vault/page.tsx
  - docs/DOCUMENT_VAULT.md

### DOC-023 — Version comparison

- Module: Document intelligence
- Status: **Tested**
- Notes: Line diff between any two file versions; new versions re-read.
- Evidence:
  - packages/tax-engine/src/document-intelligence.ts
  - packages/tax-engine/test/document-intelligence.test.ts
  - apps/api/src/document-vault/document-vault.service.ts
  - apps/api/test/document-vault.e2e.test.ts
  - apps/web/e2e/document-vault-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/documents/vault/page.tsx
  - docs/DOCUMENT_VAULT.md

### DOC-024 — Financial obligation extraction

- Module: Document intelligence
- Status: **Tested**
- Notes: Payment obligations with amount, frequency, start date.
- Evidence:
  - packages/tax-engine/src/document-intelligence.ts
  - packages/tax-engine/test/document-intelligence.test.ts
  - apps/api/src/document-vault/document-vault.service.ts
  - apps/api/test/document-vault.e2e.test.ts
  - apps/web/e2e/document-vault-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/documents/vault/page.tsx
  - docs/DOCUMENT_VAULT.md

### DOC-025 — Document expiration monitoring

- Module: Document intelligence
- Status: **Tested**
- Notes: Expiry read or confirmed; expiring-within-60-days list.
- Evidence:
  - packages/tax-engine/src/document-intelligence.ts
  - packages/tax-engine/test/document-intelligence.test.ts
  - apps/api/src/document-vault/document-vault.service.ts
  - apps/api/test/document-vault.e2e.test.ts
  - apps/web/e2e/document-vault-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/documents/vault/page.tsx
  - docs/DOCUMENT_VAULT.md

### DOC-026 — Use confidence thresholds and human review

- Module: Document intelligence
- Status: **Tested**
- Notes: Below 0.8 confidence or with issues = Check this; confirm/correct/reject.
- Evidence:
  - packages/tax-engine/src/document-intelligence.ts
  - packages/tax-engine/test/document-intelligence.test.ts
  - apps/api/src/document-vault/document-vault.service.ts
  - apps/api/test/document-vault.e2e.test.ts
  - apps/web/e2e/document-vault-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/documents/vault/page.tsx
  - docs/DOCUMENT_VAULT.md

### DOC-027 — Do not silently overwrite extracted financial information

- Module: Document intelligence
- Status: **Tested**
- Notes: Confirmed/corrected values never replaced; differing readings kept as conflicts.
- Evidence:
  - packages/tax-engine/src/document-intelligence.ts
  - packages/tax-engine/test/document-intelligence.test.ts
  - apps/api/src/document-vault/document-vault.service.ts
  - apps/api/test/document-vault.e2e.test.ts
  - apps/web/e2e/document-vault-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/documents/vault/page.tsx
  - docs/DOCUMENT_VAULT.md

### RPT-001 — Build a professional reporting studio

- Module: Advanced financial reporting
- Status: **Tested**
- Notes: Reports → Reporting studio (/reports, GET /reports/studio, reports.read): every report in one catalogue grouped by purpose (statements, ledgers, management, dashboards, tax, payroll and expenses, audit, stakeholders, build your own) with the question it answers, its exports (PDF, Excel, CSV), saved views visible to the member and active schedules; reports the member's role cannot open are listed but closed. Word search across name, question and category. Pins per person (report_favourites, PUT/DELETE /reports/studio/favourites/:report). Totals, the latest exports from the audit trail (report, format, who, when) and the designs built in the report designer. Builds on RPT-002..041.
- Evidence:
  - packages/accounting-engine/src/report-studio.ts
  - packages/accounting-engine/test/report-studio.test.ts
  - apps/api/src/report-studio/report-studio.service.ts
  - apps/api/src/report-studio/report-studio.controller.ts
  - apps/api/src/db/collections/report-favourites.ts
  - apps/api/src/db/migrations/20270309100000_report_favourites.ts
  - apps/api/test/report-studio.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/reports/page.tsx
  - apps/web/e2e/report-studio-flow.test.mjs

### RPT-002 — Profit and loss

- Module: Advanced financial reporting
- Status: **Tested**
- Notes: Accrual or cash basis, by department or project, with exports.
- Evidence:
  - apps/api/test/ledger.e2e.test.ts › financial reports
  - apps/api/test/cash-basis.e2e.test.ts
  - apps/web/e2e/cash-basis-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/reports/income-statement

### RPT-003 — Balance sheet

- Module: Advanced financial reporting
- Status: **Tested**
- Notes: Balances to a date; assets equal liabilities plus equity including unclosed earnings.
- Evidence:
  - apps/api/test/ledger.e2e.test.ts › financial reports
  - apps/web/src/app/orgs/[orgId]/reports/balance-sheet

### RPT-004 — Cash-flow statement

- Module: Advanced financial reporting
- Status: **Tested**
- Notes: Indirect method from posted journals: profit, depreciation added back, working-capital changes, investing and financing by account subtype; explains the change in cash and bank exactly and opens and closes on the balance sheet. No separate FX effect line, no interest/tax-paid split, no export yet.
- Evidence:
  - packages/accounting-engine/src/cash-flow-statement.ts
  - packages/accounting-engine/test/cash-flow-statement.test.ts
  - apps/api/src/reports/reports.service.ts
  - apps/api/test/cash-flow-statement.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/reports/cash-flow-statement/page.tsx
  - apps/web/e2e/cash-flow-statement-flow.test.mjs
  - docs/ACCOUNTING_ENGINE.md

### RPT-005 — Trial balance

- Module: Advanced financial reporting
- Status: **Tested**
- Notes: Balanced trial balance with exports that match the report.
- Evidence:
  - apps/api/test/ledger.e2e.test.ts › financial reports
  - apps/api/test/report-exports.e2e.test.ts
  - apps/web/e2e/ledger-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/reports/trial-balance

### RPT-006 — General ledger

- Module: Advanced financial reporting
- Status: **Tested**
- Notes: Account ledger with opening and running balances, tied to the trial balance.
- Evidence:
  - apps/api/test/ledger.e2e.test.ts › builds an account ledger with opening and running balances
  - apps/api/test/report-exports.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/reports/general-ledger

### RPT-007 — Accounts receivable aging

- Module: Advanced financial reporting
- Status: **Tested**
- Notes: Receivables ageing ties to the control account today and on earlier dates.
- Evidence:
  - apps/api/test/sales-purchases.e2e.test.ts › ageing ties to the receivables control account
  - apps/web/e2e/sales-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/sales/ageing

### RPT-008 — Accounts payable aging

- Module: Advanced financial reporting
- Status: **Tested**
- Notes: Payables ageing from open bills.
- Evidence:
  - apps/api/test/sales-purchases.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/purchases/ageing

### RPT-009 — Tax reports

- Module: Advanced financial reporting
- Status: **Tested**
- Notes: Tax report for a period (FY to date by default, up to 2 years): output/input tax by rate and month from posted invoices, credit notes, bills and vendor credits (FX converted, GST heads), reverse charge, TDS/TCS by section, and every tax payable/receivable/expense account with opening, debits, credits and closing from the ledger. CSV export with formula guard, audited. Read-only.
- Evidence:
  - packages/accounting-engine/src/tax-report.ts
  - packages/accounting-engine/test/tax-report.test.ts
  - apps/api/src/tax-report/tax-report.service.ts
  - apps/api/test/tax-report.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/reports/tax/page.tsx
  - apps/web/e2e/tax-report-flow.test.mjs
  - docs/TAX_REPORTS.md

### RPT-010 — Payroll reports

- Module: Advanced financial reporting
- Status: **Tested**
- Notes: Payroll report over a range of months (FY to date by default, up to 24): totals from posted payslips, statutory amounts (PF employee/employer incl. EDLI and admin, ESI, PT, TDS), by month with gross change flagged at 10%, by employee, draft runs listed. CSV export audited. No bank details. Read-only.
- Evidence:
  - packages/accounting-engine/src/payroll-report.ts
  - packages/accounting-engine/test/payroll-report.test.ts
  - apps/api/src/payroll-report/payroll-report.service.ts
  - apps/api/test/payroll-report.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/reports/payroll/page.tsx
  - apps/web/e2e/payroll-report-flow.test.mjs
  - docs/PAYROLL_REPORTS.md

### RPT-011 — Expense reports

- Module: Advanced financial reporting
- Status: **Tested**
- Notes: Claimed spending by category, month, person, status and merchant.
- Evidence:
  - apps/api/test/expense-report.e2e.test.ts
  - apps/web/e2e/expense-report-flow.test.mjs

### RPT-012 — Budget-versus-actual

- Module: Advanced financial reporting
- Status: **Tested**
- Notes: Each month against posted actuals, including unbudgeted spending; by quarter and year.
- Evidence:
  - apps/api/test/budgets.e2e.test.ts
  - apps/web/e2e/budgets-flow.test.mjs

### RPT-013 — Project profitability

- Module: Advanced financial reporting
- Status: **Tested**
- Notes: Project profitability: revenue, expenses, net profit and margin per project for any date range. Not built: budget vs actual per project, work in progress, percentage of completion.
- Evidence:
  - apps/api/src/dimensions/dimensions.service.ts
  - apps/api/test/dimensions.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/reports/profit-by-dimension/page.tsx
  - apps/web/src/app/orgs/[orgId]/reports/income-statement/page.tsx
  - apps/web/e2e/dimensions-flow.test.mjs
  - docs/FINANCIAL_DIMENSIONS.md

### RPT-014 — Department profitability

- Module: Advanced financial reporting
- Status: **Tested**
- Notes: Department profitability: revenue, expenses, net profit and margin per department for any date range, with untagged activity under Not assigned.
- Evidence:
  - apps/api/src/dimensions/dimensions.service.ts
  - apps/api/test/dimensions.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/reports/profit-by-dimension/page.tsx
  - apps/web/src/app/orgs/[orgId]/reports/income-statement/page.tsx
  - apps/web/e2e/dimensions-flow.test.mjs
  - docs/FINANCIAL_DIMENSIONS.md

### RPT-015 — Customer profitability

- Module: Advanced financial reporting
- Status: **Tested**
- Notes: Customer 360 and Customer insights: revenue less direct costs posted to the customer's projects, margin, ranked across customers.
- Evidence:
  - apps/api/test/customer-insights.e2e.test.ts › works out profit, payment behaviour, lifetime value and risk for a good customer
  - apps/web/e2e/customer-360-flow.test.mjs
  - docs/CUSTOMER_360.md

### RPT-016 — Vendor spending

- Module: Advanced financial reporting
- Status: **Tested**
- Notes: Posted bills before tax less vendor credits, by vendor (share, period before, change), account and month, at each bill's own rate; concentration as vendors making up 80%.
- Evidence:
  - packages/accounting-engine/src/vendor-spend.ts
  - packages/accounting-engine/test/vendor-spend.test.ts
  - apps/api/src/reports/reports.service.ts
  - apps/api/test/vendor-spend.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/reports/vendor-spend/page.tsx
  - apps/web/e2e/vendor-spend-flow.test.mjs
  - docs/VENDOR_SPEND.md

### RPT-017 — Cash forecasts

- Module: Advanced financial reporting
- Status: **Tested**
- Notes: Cash-flow forecast from open invoices and bills at each contact's usual delay plus planned items, with a range and backtests.
- Evidence:
  - apps/api/test/cash-flow.e2e.test.ts
  - apps/web/e2e/cash-flow-flow.test.mjs
  - docs/CASH_FLOW_FORECAST.md

### RPT-018 — Working capital

- Module: Advanced financial reporting
- Status: **Tested**
- Notes: Working capital (current assets − current liabilities at month end), with current and quick ratio, DSO and DPO and their history. Classification by account subtype; an unclassified liability counts as current.
- Evidence:
  - packages/accounting-engine/src/kpis.ts
  - packages/accounting-engine/test/kpis.test.ts
  - apps/api/src/kpis
  - apps/api/test/kpis.e2e.test.ts
  - apps/web/e2e/kpis-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/reports/kpis

### RPT-019 — Financial ratios

- Module: Advanced financial reporting
- Status: **Tested**
- Notes: Financial ratios: margins, operating expense ratio, current and quick ratio, liabilities to equity, DSO and DPO, from posted journals by account subtype, with the figures behind each. DSO/DPO compare GST-inclusive balances with tax-exclusive revenue/expenses (documented).
- Evidence:
  - packages/accounting-engine/src/kpis.ts
  - packages/accounting-engine/test/kpis.test.ts
  - apps/api/src/kpis
  - apps/api/test/kpis.e2e.test.ts
  - apps/web/e2e/kpis-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/reports/kpis

### RPT-020 — Consolidated statements

- Module: Advanced financial reporting
- Status: **Tested**
- Notes: Group statements with intercompany eliminations and exports.
- Evidence:
  - apps/api/test/consolidation.e2e.test.ts
  - apps/web/e2e/consolidation-flow.test.mjs

### RPT-021 — Audit reports

- Module: Advanced financial reporting
- Status: **Tested**
- Notes: Audit report over a period of days (FY to date by default, up to two years, org time zone) from the hash-chained audit trail and posted journals: activity by person and record type, sensitive actions in 7 categories (periods reopened, access, bank details, deletions, voids/reversals, settings, exports), journal checks (posted >30 days late, round manual >=100000 in multiples of 10000, self-posted manual), chain verified. CSV export audited. Read-only.
- Evidence:
  - packages/accounting-engine/src/audit-report.ts
  - packages/accounting-engine/test/audit-report.test.ts
  - apps/api/src/audit-report/audit-report.service.ts
  - apps/api/test/audit-report.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/reports/audit/page.tsx
  - apps/web/e2e/audit-report-flow.test.mjs
  - docs/AUDIT_REPORTS.md

### RPT-022 — Executive reports

- Module: Advanced financial reporting
- Status: **Tested**
- Notes: Executive report per fiscal quarter or year: headline (revenue growth on prior period and last year, gross/net margin, cash, runway), summary P&L vs prior period and last year, months, named top customers, points for attention (net loss, revenue -10%, margin -5 pts, runway <12 months, customer >=30%), narrative. Live while draft; finalising after period end freezes figures and narrative, later postings listed. Audited.
- Evidence:
  - packages/accounting-engine/src/stakeholder-report.ts
  - packages/accounting-engine/test/stakeholder-report.test.ts
  - apps/api/src/stakeholder-reports/stakeholder-reports.service.ts
  - apps/api/test/stakeholder-reports.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/reports/executive/page.tsx
  - apps/web/src/components/reports/stakeholder-report.tsx
  - apps/web/e2e/stakeholder-reports-flow.test.mjs
  - docs/STAKEHOLDER_REPORTS.md

### RPT-023 — Investor reports

- Module: Advanced financial reporting
- Status: **Tested**
- Notes: Investor report per fiscal quarter or year: same headline, P&L comparison and months as the executive report, revenue concentration without customer names, no internal attention points, investor update (highlights, challenges, outlook, asks). Separate from the executive report; finalise freezes; audited.
- Evidence:
  - packages/accounting-engine/src/stakeholder-report.ts
  - packages/accounting-engine/test/stakeholder-report.test.ts
  - apps/api/src/stakeholder-reports/stakeholder-reports.service.ts
  - apps/api/test/stakeholder-reports.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/reports/investor/page.tsx
  - apps/web/src/components/reports/stakeholder-report.tsx
  - apps/web/e2e/stakeholder-reports-flow.test.mjs
  - docs/STAKEHOLDER_REPORTS.md

### RPT-024 — Board reports

- Module: Advanced financial reporting
- Status: **Tested**
- Notes: Monthly management report: grouped P&L for the month vs previous month, same month last year and the approved budget, year to date, cash, KPIs and top customers, with commentary. Finalising freezes figures and commentary (trigger); later postings are listed against it. Printable from the browser; no PDF export, scheduling or distribution yet.
- Evidence:
  - packages/accounting-engine/src/kpis.ts
  - packages/accounting-engine/test/kpis.test.ts
  - apps/api/src/kpis
  - apps/api/test/kpis.e2e.test.ts
  - apps/web/e2e/kpis-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/reports/management
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json

### RPT-025 — Custom report builder

- Module: Advanced financial reporting
- Status: **Tested**
- Notes: Report designer: layouts checked, previewed from the books, saved and finalised.
- Evidence:
  - apps/api/test/report-designer.e2e.test.ts
  - apps/web/e2e/report-designer-flow.test.mjs

### RPT-026 — Drag-and-drop metrics

- Module: Advanced financial reporting
- Status: **Tested**
- Notes: Arrange mode on a dashboard: drag approved metrics into gaps (new figure) or onto figures, charts and tables, drag widgets to reorder, remove; each drop saved as a new version for the whole organisation, checked by the engine (charts never mix units), audited. Keyboard alternative: pick a metric and Add here / Add to this widget, Move earlier/later buttons.
- Evidence:
  - packages/accounting-engine/test/dashboard-layout.test.ts
  - apps/api/test/dashboard-layout.e2e.test.ts
  - apps/web/e2e/dashboard-arrange-flow.test.mjs

### RPT-027 — Financial dimensions

- Module: Advanced financial reporting
- Status: **Tested**
- Notes: Profit and loss with a column per department or project plus Not assigned, totals, net profit and margin per column; the profit and loss filtered by department and project. Not built: trial balance, balance sheet, general ledger and budgets by dimension.
- Evidence:
  - apps/api/src/dimensions/dimensions.service.ts
  - apps/api/test/dimensions.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/reports/profit-by-dimension/page.tsx
  - apps/web/src/app/orgs/[orgId]/reports/income-statement/page.tsx
  - apps/web/e2e/dimensions-flow.test.mjs
  - docs/FINANCIAL_DIMENSIONS.md

### RPT-028 — Filters

- Module: Advanced financial reporting
- Status: **Tested**
- Notes: Report filters (dates, basis, department, project) are checked per report and kept in saved views; periods relative to the day (fiscal quarters and years) or fixed dates.
- Evidence:
  - packages/accounting-engine/src/report-views.ts
  - packages/accounting-engine/test/report-views.test.ts
  - apps/api/src/report-views/report-views.service.ts
  - apps/api/test/report-views.e2e.test.ts
  - apps/web/src/components/reports/saved-views.tsx
  - apps/web/e2e/report-views-flow.test.mjs
  - docs/REPORT_VIEWS.md

### RPT-029 — Saved views

- Module: Advanced financial reporting
- Status: **Tested**
- Notes: Saved views on the P&L, balance sheet, trial balance, cash flow statement and vendor spend; choosing one applies its filters; audited; at most 30 per person per report.
- Evidence:
  - packages/accounting-engine/src/report-views.ts
  - packages/accounting-engine/test/report-views.test.ts
  - apps/api/src/report-views/report-views.service.ts
  - apps/api/test/report-views.e2e.test.ts
  - apps/web/src/components/reports/saved-views.tsx
  - apps/web/e2e/report-views-flow.test.mjs
  - docs/REPORT_VIEWS.md

### RPT-030 — Report templates

- Module: Advanced financial reporting
- Status: **Tested**
- Notes: Four ready-made designs (management pack, board report, investor update, cash and collections), each checked by the layout rules; Use template creates an ordinary design.
- Evidence:
  - packages/accounting-engine/src/report-templates.ts
  - packages/accounting-engine/test/report-templates.test.ts
  - apps/api/src/report-designer/report-designer.service.ts
  - apps/api/test/report-design-versions.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/reports/designer/page.tsx
  - apps/web/e2e/report-templates-flow.test.mjs
  - docs/REPORT_DESIGNER.md

### RPT-031 — Scheduled reports

- Module: Advanced financial reporting
- Status: **Tested**
- Notes: Weekly or monthly schedules for five reports as PDF, Excel or CSV, run by a background runner; each run claimed once, kept with the file hash and audited.
- Evidence:
  - packages/accounting-engine/src/report-schedules.ts
  - packages/accounting-engine/test/report-schedules.test.ts
  - apps/api/src/report-schedules
  - apps/api/test/report-schedules.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/reports/schedules/page.tsx
  - apps/web/e2e/report-schedules-flow.test.mjs
  - docs/SCHEDULED_REPORTS.md

### RPT-032 — Email delivery

- Module: Advanced financial reporting
- Status: **Tested**
- Notes: Emailed as an attachment to members who can read reports, through the organisation's mail server or the server SMTP; failures keep the mail server's reason.
- Evidence:
  - packages/accounting-engine/src/report-schedules.ts
  - packages/accounting-engine/test/report-schedules.test.ts
  - apps/api/src/report-schedules
  - apps/api/test/report-schedules.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/reports/schedules/page.tsx
  - apps/web/e2e/report-schedules-flow.test.mjs
  - docs/SCHEDULED_REPORTS.md

### RPT-033 — PDF exports

- Module: Advanced financial reporting
- Status: **Tested**
- Notes: PDF export of the trial balance, profit and loss, balance sheet, general ledger, receivables and payables ageing, and profit by department or project from an Export button on each report page. A4 with landscape for wide reports, header row repeated on every page, bold subtotals and totals with rules, notes, footer with page numbers, lakh/crore grouping for INR. Uses the PDF standard fonts, so characters outside Western European scripts print as '?'. Every export is audited (report.exported) with the file's SHA-256.
- Evidence:
  - packages/accounting-engine/src/report-export.ts
  - packages/accounting-engine/test/report-export.test.ts
  - apps/api/src/report-exports/report-exports.service.ts
  - apps/api/src/report-exports/pdf.ts
  - apps/api/src/report-exports/report-exports.controller.ts
  - apps/api/test/report-exports.e2e.test.ts
  - apps/web/src/components/reports/export-buttons.tsx
  - apps/web/e2e/report-exports-flow.test.mjs
  - docs/REPORT_EXPORTS.md

### RPT-034 — Excel exports

- Module: Advanced financial reporting
- Status: **Tested**
- Notes: Excel (.xlsx) export of the trial balance, profit and loss, balance sheet, general ledger, receivables and payables ageing, and profit by department or project. Amounts are real numbers with a currency format (lakh/crore grouping chosen per cell for INR, checked in LibreOffice), dates are Excel dates, frozen header, bold totals, notes. Written without dependencies (stored ZIP). Text is never written as a formula.
- Evidence:
  - packages/accounting-engine/src/report-export.ts
  - packages/accounting-engine/test/report-export.test.ts
  - apps/api/src/report-exports/report-exports.service.ts
  - apps/api/src/report-exports/pdf.ts
  - apps/api/src/report-exports/report-exports.controller.ts
  - apps/api/test/report-exports.e2e.test.ts
  - apps/web/src/components/reports/export-buttons.tsx
  - apps/web/e2e/report-exports-flow.test.mjs
  - docs/REPORT_EXPORTS.md

### RPT-035 — CSV exports

- Module: Advanced financial reporting
- Status: **Tested**
- Notes: CSV export of the trial balance, profit and loss, balance sheet, general ledger, receivables and payables ageing, and profit by department or project: UTF-8 with BOM, CRLF, RFC 4180 quoting, amounts as plain decimals, and text that a spreadsheet would run as a formula (=, +, -, @) prefixed with an apostrophe.
- Evidence:
  - packages/accounting-engine/src/report-export.ts
  - packages/accounting-engine/test/report-export.test.ts
  - apps/api/src/report-exports/report-exports.service.ts
  - apps/api/src/report-exports/pdf.ts
  - apps/api/src/report-exports/report-exports.controller.ts
  - apps/api/test/report-exports.e2e.test.ts
  - apps/web/src/components/reports/export-buttons.tsx
  - apps/web/e2e/report-exports-flow.test.mjs
  - docs/REPORT_EXPORTS.md

### RPT-036 — Interactive drill-downs

- Module: Advanced financial reporting
- Status: **Tested**
- Notes: Statement lines open the account ledger for the same dates.
- Evidence:
  - apps/web/e2e/cash-flow-statement-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/reports/income-statement
  - apps/web/src/app/orgs/[orgId]/reports/cash-flow-statement

### RPT-037 — Report sharing

- Module: Advanced financial reporting
- Status: **Tested**
- Notes: A view can be shared with every member who can read reports; only its owner (or an owner/admin for shared views) changes or deletes it; views grant no data access.
- Evidence:
  - packages/accounting-engine/src/report-views.ts
  - packages/accounting-engine/test/report-views.test.ts
  - apps/api/src/report-views/report-views.service.ts
  - apps/api/test/report-views.e2e.test.ts
  - apps/web/src/components/reports/saved-views.tsx
  - apps/web/e2e/report-views-flow.test.mjs
  - docs/REPORT_VIEWS.md

### RPT-038 — Permission-based access

- Module: Advanced financial reporting
- Status: **Tested**
- Notes: Reports need reports.read; members without it and other organisations are refused.
- Evidence:
  - apps/api/test/report-exports.e2e.test.ts › needs reports.read and keeps organisations apart
  - apps/api/test/dashboards.e2e.test.ts

### RPT-039 — Report version history

- Module: Advanced financial reporting
- Status: **Tested**
- Notes: Every save keeps an immutable version (who, when, how); view any version; restore as a new version with a concurrency check; audited.
- Evidence:
  - apps/api/src/db/collections/report-design-versions.ts
  - apps/api/src/report-designer/report-designer.service.ts
  - apps/api/test/report-design-versions.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/reports/designer/[designId]/page.tsx
  - apps/web/e2e/report-templates-flow.test.mjs
  - docs/REPORT_DESIGNER.md

### RPT-040 — AI narrative generation

- Module: Advanced financial reporting
- Status: **Tested**
- Notes: Commentary from report figures only; invented numbers are rejected; without an AI key the commentary is left for a person.
- Evidence:
  - apps/api/test/report-designer.e2e.test.ts › with the AI, writes commentary from the report figures and rejects invented numbers

### RPT-041 — All exported numbers must reconcile with authoritative financial records

- Module: Advanced financial reporting
- Status: **Tested**
- Notes: Exports carry the same figures as the reports; the cash flow statement ties to balance-sheet cash.
- Evidence:
  - apps/api/test/report-exports.e2e.test.ts › exports the trial balance as CSV with the same figures as the report
  - apps/api/test/cash-flow-statement.e2e.test.ts

### DASH-001 — This is a critical project requirement

- Module: Dashboard design
- Status: **Implemented**
- Notes: Critical requirement: a sophisticated visual experience. A matter of judgement that no test can settle. What backs it: one design system (tokens and components), the design-quality check in CI, visual-regression references, the accessibility suite and the motion rules. Kunal's review decides when it is met.
- Evidence:
  - packages/design-system/src/tokens.ts
  - packages/ui/src/index.ts
  - scripts/check-design-quality.mjs
  - apps/web/e2e/visual-regression.test.mjs
  - apps/web/e2e/accessibility.test.mjs
  - docs/DESIGN_QUALITY.md

### DASH-002 — The visual experience must feel like an exceptionally sophisticated enterprise financial intelligence product

- Module: Dashboard design
- Status: **Implemented**
- Notes: Feels like a sophisticated enterprise financial intelligence product. A matter of judgement that no test can settle. What backs it: one design system (tokens and components), the design-quality check in CI, visual-regression references, the accessibility suite and the motion rules. Kunal's review decides when it is met.
- Evidence:
  - packages/design-system/src/tokens.ts
  - packages/ui/src/index.ts
  - scripts/check-design-quality.mjs
  - apps/web/e2e/visual-regression.test.mjs
  - apps/web/e2e/accessibility.test.mjs
  - docs/DESIGN_QUALITY.md

### DASH-003 — Creative

- Module: Dashboard design
- Status: **Implemented**
- Notes: Creative. A matter of judgement that no test can settle. What backs it: one design system (tokens and components), the design-quality check in CI, visual-regression references, the accessibility suite and the motion rules. Kunal's review decides when it is met.
- Evidence:
  - packages/design-system/src/tokens.ts
  - packages/ui/src/index.ts
  - scripts/check-design-quality.mjs
  - apps/web/e2e/visual-regression.test.mjs
  - apps/web/e2e/accessibility.test.mjs
  - docs/DESIGN_QUALITY.md

### DASH-004 — Modern

- Module: Dashboard design
- Status: **Implemented**
- Notes: Modern. A matter of judgement that no test can settle. What backs it: one design system (tokens and components), the design-quality check in CI, visual-regression references, the accessibility suite and the motion rules. Kunal's review decides when it is met.
- Evidence:
  - packages/design-system/src/tokens.ts
  - packages/ui/src/index.ts
  - scripts/check-design-quality.mjs
  - apps/web/e2e/visual-regression.test.mjs
  - apps/web/e2e/accessibility.test.mjs
  - docs/DESIGN_QUALITY.md

### DASH-005 — Polished

- Module: Dashboard design
- Status: **Implemented**
- Notes: Polished. A matter of judgement that no test can settle. What backs it: one design system (tokens and components), the design-quality check in CI, visual-regression references, the accessibility suite and the motion rules. Kunal's review decides when it is met.
- Evidence:
  - packages/design-system/src/tokens.ts
  - packages/ui/src/index.ts
  - scripts/check-design-quality.mjs
  - apps/web/e2e/visual-regression.test.mjs
  - apps/web/e2e/accessibility.test.mjs
  - docs/DESIGN_QUALITY.md

### DASH-006 — Professional

- Module: Dashboard design
- Status: **Implemented**
- Notes: Professional. A matter of judgement that no test can settle. What backs it: one design system (tokens and components), the design-quality check in CI, visual-regression references, the accessibility suite and the motion rules. Kunal's review decides when it is met.
- Evidence:
  - packages/design-system/src/tokens.ts
  - packages/ui/src/index.ts
  - scripts/check-design-quality.mjs
  - apps/web/e2e/visual-regression.test.mjs
  - apps/web/e2e/accessibility.test.mjs
  - docs/DESIGN_QUALITY.md

### DASH-007 — Visually distinctive

- Module: Dashboard design
- Status: **Implemented**
- Notes: Visually distinctive. A matter of judgement that no test can settle. What backs it: one design system (tokens and components), the design-quality check in CI, visual-regression references, the accessibility suite and the motion rules. Kunal's review decides when it is met.
- Evidence:
  - packages/design-system/src/tokens.ts
  - packages/ui/src/index.ts
  - scripts/check-design-quality.mjs
  - apps/web/e2e/visual-regression.test.mjs
  - apps/web/e2e/accessibility.test.mjs
  - docs/DESIGN_QUALITY.md

### DASH-008 — Fast

- Module: Dashboard design
- Status: **Tested**
- Notes: Backed by PERF-015: opening the dashboard until balances and the monthly chart show, p95 under 2 s in CI; report reads behind the visuals by PERF-002/004. No further speed claim.
- Evidence:
  - apps/web/e2e/dashboard-performance.test.mjs
  - perf/budgets.json
  - docs/PERFORMANCE_BUDGETS.md
  - docs/VISUAL_ACCESSIBILITY.md

### DASH-009 — Accessible

- Module: Dashboard design
- Status: **Tested**
- Notes: axe WCAG 2.1 A/AA on the visual screens in light and dark; every chart names where its figures are and the table is there; charts holding controls are groups, not images; visible text starts accessible names. Fixed landscape cell buttons, cash-flow network and timeline nesting, a shortened node name and the risk gauge label. Automated checks only.
- Evidence:
  - apps/web/e2e/visual-accessibility.test.mjs
  - apps/web/e2e/accessibility.test.mjs
  - apps/web/src/components/reports/cash-flow-network.tsx
  - apps/web/src/components/reports/financial-timeline.tsx
  - docs/VISUAL_ACCESSIBILITY.md

### DASH-010 — Interactive

- Module: Dashboard design
- Status: **Tested**
- Notes: Landscape and globe turn by drag and arrow keys (checked by keyboard), network nodes are buttons, table buttons pick out the same item in the picture; play months, choose a month or place, open the ledger.
- Evidence:
  - apps/web/e2e/visual-accessibility.test.mjs
  - apps/web/e2e/financial-landscape-flow.test.mjs
  - apps/web/e2e/revenue-globe-flow.test.mjs
  - apps/web/e2e/cash-flow-network-flow.test.mjs
  - docs/VISUAL_ACCESSIBILITY.md

### DASH-011 — Highly intuitive

- Module: Dashboard design
- Status: **Implemented**
- Notes: Highly intuitive. A matter of judgement that no test can settle. What backs it: one design system (tokens and components), the design-quality check in CI, visual-regression references, the accessibility suite and the motion rules. Kunal's review decides when it is met.
- Evidence:
  - packages/design-system/src/tokens.ts
  - packages/ui/src/index.ts
  - scripts/check-design-quality.mjs
  - apps/web/e2e/visual-regression.test.mjs
  - apps/web/e2e/accessibility.test.mjs
  - docs/DESIGN_QUALITY.md

### DASH-012 — Data-rich without becoming cluttered

- Module: Dashboard design
- Status: **Implemented**
- Notes: Data-rich without becoming cluttered. A matter of judgement that no test can settle. What backs it: one design system (tokens and components), the design-quality check in CI, visual-regression references, the accessibility suite and the motion rules. Kunal's review decides when it is met.
- Evidence:
  - packages/design-system/src/tokens.ts
  - packages/ui/src/index.ts
  - scripts/check-design-quality.mjs
  - apps/web/e2e/visual-regression.test.mjs
  - apps/web/e2e/accessibility.test.mjs
  - docs/DESIGN_QUALITY.md

### DASH-013 — Create an original visual identity for Sampledge Talk2Tax

- Module: Dashboard design
- Status: **Tested**
- Notes: The Talk2Tax logo by Sampledge (mark, light and dark wordmarks) in packages/design-system/brand, built into app files by scripts/brand-assets.mjs: sign-in and first-run pages (animated, still under reduced motion), app and admin sidebars, favicon, home-screen icons and web manifest, accents from the logo's teal, sky and deep blue, Talk2Tax's own emails as branded HTML, and the mark on PDF exports. An illustration set is not done.
- Evidence:
  - packages/design-system/brand
  - packages/design-system/test/contrast.test.mjs
  - apps/web/src/components/brand.tsx
  - apps/api/test/branded-email.test.ts
  - apps/api/test/support.e2e.test.ts

### DASH-014 — Deep midnight navy

- Module: Dashboard design
- Status: **Tested**
- Notes: Colour token defined and checked for WCAG AA contrast.
- Evidence:
  - packages/design-system/src/tokens.ts
  - packages/design-system/test/contrast.test.mjs

### DASH-015 — Electric cyan

- Module: Dashboard design
- Status: **Tested**
- Notes: Colour token defined and checked for WCAG AA contrast.
- Evidence:
  - packages/design-system/src/tokens.ts
  - packages/design-system/test/contrast.test.mjs

### DASH-016 — Rich indigo

- Module: Dashboard design
- Status: **Tested**
- Notes: Colour token defined and checked for WCAG AA contrast.
- Evidence:
  - packages/design-system/src/tokens.ts
  - packages/design-system/test/contrast.test.mjs

### DASH-017 — Emerald green

- Module: Dashboard design
- Status: **Tested**
- Notes: Colour token defined and checked for WCAG AA contrast.
- Evidence:
  - packages/design-system/src/tokens.ts
  - packages/design-system/test/contrast.test.mjs

### DASH-018 — Soft violet

- Module: Dashboard design
- Status: **Tested**
- Notes: Colour token defined and checked for WCAG AA contrast.
- Evidence:
  - packages/design-system/src/tokens.ts
  - packages/design-system/test/contrast.test.mjs

### DASH-019 — Warm amber for warnings

- Module: Dashboard design
- Status: **Tested**
- Notes: Colour token defined and checked for WCAG AA contrast.
- Evidence:
  - packages/design-system/src/tokens.ts
  - packages/design-system/test/contrast.test.mjs

### DASH-020 — Neutral white and graphite

- Module: Dashboard design
- Status: **Tested**
- Notes: Colour token defined and checked for WCAG AA contrast.
- Evidence:
  - packages/design-system/src/tokens.ts
  - packages/design-system/test/contrast.test.mjs

### DASH-021 — Use refined gradients, glass-like surfaces where appropriate, precise typography and subtle depth

- Module: Dashboard design
- Status: **Tested**
- Notes: Gradients, glass, type and depth come from the design system: chart series use the categorical tokens (each 3:1 against the background), text on accents uses --t2t-on-accent, two small type steps (caption, micro) replace arbitrary pixel sizes, glass is kept to the fixed chrome. scripts/check-design-quality.mjs enforces it in CI.
- Evidence:
  - packages/design-system/src/tokens.ts
  - packages/design-system/test/contrast.test.mjs
  - packages/ui/src/cn.ts
  - apps/web/test/type-scale.test.ts
  - scripts/check-design-quality.mjs
  - scripts/check-design-quality.test.mjs
  - apps/web/e2e/visual-regression.test.mjs
  - docs/DESIGN_QUALITY.md

### DASH-022 — Avoid excessive visual noise

- Module: Dashboard design
- Status: **Tested**
- Notes: The design check fails on raw colours, off-scale font sizes, glass outside the chrome, endless motion (pulse, bounce, ping, infinite animations) and gradient text, with reviewed exceptions that must still match code. The cash-flow network's dashes now run four times and rest.
- Evidence:
  - packages/design-system/src/tokens.ts
  - packages/design-system/test/contrast.test.mjs
  - packages/ui/src/cn.ts
  - apps/web/test/type-scale.test.ts
  - scripts/check-design-quality.mjs
  - scripts/check-design-quality.test.mjs
  - apps/web/e2e/visual-regression.test.mjs
  - docs/DESIGN_QUALITY.md

### DASH-023 — Interactive 3D financial landscapes

- Module: Dashboard design
- Status: **Tested**
- Notes: Reports → Financial landscape: spending or income by account and month as 3D towers (top 8 accounts, the rest joined), turn by drag or arrow keys, play months, slider, pick out a tower from the figures table with a ledger link; from posted journals without closing entries.
- Evidence:
  - packages/accounting-engine/src/financial-landscape.ts
  - packages/accounting-engine/test/financial-landscape.test.ts
  - apps/api/src/financial-visuals/financial-landscape.service.ts
  - apps/api/test/financial-landscape.e2e.test.ts
  - apps/web/src/lib/surface-3d.ts
  - apps/web/src/components/reports/financial-landscape.tsx
  - apps/web/src/app/orgs/[orgId]/reports/landscape/page.tsx
  - apps/web/e2e/financial-landscape-flow.test.mjs
  - docs/FINANCIAL_LANDSCAPE.md

### DASH-024 — Animated cash-flow networks

- Module: Dashboard design
- Status: **Tested**
- Notes: Reports → Cash-flow network: per cash and bank account, money in from groups (customers and income, owners, lenders, assets, tax, other) and out to groups (vendors and spending, payroll, tax, lenders, assets, other), and transfers between own accounts, from posted entries split over the other side in proportion (to the cent); animated dashes the way money goes (still under reduced motion), play month by month, slider, pick out a node; same flows in tables.
- Evidence:
  - packages/accounting-engine/src/cash-flow-network.ts
  - packages/accounting-engine/test/cash-flow-network.test.ts
  - apps/api/src/financial-visuals/cash-flow-network.service.ts
  - apps/api/test/cash-flow-network.e2e.test.ts
  - apps/web/src/components/reports/cash-flow-network.tsx
  - apps/web/src/app/orgs/[orgId]/reports/cash-flow-network/page.tsx
  - apps/web/e2e/cash-flow-network-flow.test.mjs
  - docs/CASH_FLOW_NETWORK.md

### DASH-025 — Revenue distribution globes

- Module: Dashboard design
- Status: **Tested**
- Notes: Reports → Revenue globe: sales revenue (posted invoices and credit notes) by customer country abroad and by state at home (India: place of supply, else customer state) as bubbles on a turnable orthographic globe; zoom to home country, play months, slider, pick a place from the table; never names customers; approximate positions for drawing only.
- Evidence:
  - packages/accounting-engine/src/revenue-globe.ts
  - packages/accounting-engine/test/revenue-globe.test.ts
  - apps/api/src/financial-visuals/revenue-globe.service.ts
  - apps/api/test/revenue-globe.e2e.test.ts
  - apps/web/src/lib/globe.ts
  - apps/web/test/globe.test.ts
  - apps/web/src/components/reports/revenue-globe.tsx
  - apps/web/src/app/orgs/[orgId]/reports/revenue-globe/page.tsx
  - apps/web/e2e/revenue-globe-flow.test.mjs
  - docs/REVENUE_GLOBE.md

### DASH-026 — Financial relationship graphs

- Module: Dashboard design
- Status: **Tested**
- Notes: Relationship explorer → Connection map: the chosen record in the centre and its connections around it, one sector per kind of connection, coloured by kind of record; focus or point to read why it is connected, choose to walk to it (keyboard operable); up to 36 drawn, shared out so every kind appears, the rest counted and listed. Complements DASH-037 (financial dependencies network).
- Evidence:
  - apps/web/src/components/graph/relationship-graph.tsx
  - apps/web/src/lib/graph-layout.ts
  - apps/web/test/graph-layout.test.ts
  - apps/web/e2e/knowledge-graph-flow.test.mjs
  - apps/api/test/graph.e2e.test.ts
  - docs/KNOWLEDGE_GRAPH.md

### DASH-027 — Interactive financial scenario surfaces

- Module: Dashboard design
- Status: **Tested**
- Notes: Planning → Digital twin → Scenario surface: two changes (price, sales growth, churn, cost of sales, payroll, operating costs, days to collect or pay) across a grid of up to 11 × 11, each point a full twin re-run, measuring net profit, EBITDA, cash at month end or the lowest cash per projected month; rotatable 3D surface (drag or arrow keys), month play/slider, best/worst/no-change/cash-out points, every value in a table.
- Evidence:
  - packages/accounting-engine/src/scenario-surface.ts
  - packages/accounting-engine/test/scenario-surface.test.ts
  - apps/api/src/twin/twin.service.ts
  - apps/api/test/scenario-surface.e2e.test.ts
  - apps/web/src/lib/surface-3d.ts
  - apps/web/test/surface-3d.test.ts
  - apps/web/src/components/twin/scenario-surface.tsx
  - apps/web/src/app/orgs/[orgId]/planning/twin/surface/page.tsx
  - apps/web/e2e/scenario-surface-flow.test.mjs
  - docs/SCENARIO_SURFACE.md

### DASH-028 — Animated waterfall charts

- Module: Dashboard design
- Status: **Tested**
- Notes: Profit and loss waterfall on Reports → Financial visuals: revenue, cost of sales, gross profit, people, operating costs, depreciation, operating profit, other income, interest and exchange, other expenses, profit before tax, income tax, net profit, from posted journals over a chosen range of months; animated floating bars (no animation under reduced motion) with the same figures in a table.
- Evidence:
  - packages/accounting-engine/src/financial-visuals.ts
  - packages/accounting-engine/test/financial-visuals.test.ts
  - apps/api/src/financial-visuals/financial-visuals.service.ts
  - apps/api/test/financial-visuals.e2e.test.ts
  - apps/web/src/components/reports/financial-visuals.tsx
  - apps/web/src/app/orgs/[orgId]/reports/visuals/page.tsx
  - apps/web/e2e/financial-visuals-flow.test.mjs

### DASH-029 — Sankey diagrams

- Module: Dashboard design
- Status: **Tested**
- Notes: Sankey of where income goes: revenue accounts flow into income, then to each expense group and its largest accounts and to profit; a loss flows in as a source so both sides balance; accounts running against their nature are named as left out. The flows are also a table.
- Evidence:
  - packages/accounting-engine/src/financial-visuals.ts
  - packages/accounting-engine/test/financial-visuals.test.ts
  - apps/api/src/financial-visuals/financial-visuals.service.ts
  - apps/api/test/financial-visuals.e2e.test.ts
  - apps/web/src/components/reports/financial-visuals.tsx
  - apps/web/src/app/orgs/[orgId]/reports/visuals/page.tsx
  - apps/web/e2e/financial-visuals-flow.test.mjs

### DASH-030 — Financial heatmaps

- Module: Dashboard design
- Status: **Tested**
- Notes: Spending heatmap: the 12 largest expense accounts by month, cells shaded by amount against the largest cell, each cell a link to that account's general ledger for that month.
- Evidence:
  - packages/accounting-engine/src/financial-visuals.ts
  - packages/accounting-engine/test/financial-visuals.test.ts
  - apps/api/src/financial-visuals/financial-visuals.service.ts
  - apps/api/test/financial-visuals.e2e.test.ts
  - apps/web/src/components/reports/financial-visuals.tsx
  - apps/web/src/app/orgs/[orgId]/reports/visuals/page.tsx
  - apps/web/e2e/financial-visuals-flow.test.mjs

### DASH-031 — Treemaps

- Module: Dashboard design
- Status: **Tested**
- Notes: Spending treemap by expense group and account, sized by amount with each share of all spending, plus a table of the groups.
- Evidence:
  - packages/accounting-engine/src/financial-visuals.ts
  - packages/accounting-engine/test/financial-visuals.test.ts
  - apps/api/src/financial-visuals/financial-visuals.service.ts
  - apps/api/test/financial-visuals.e2e.test.ts
  - apps/web/src/components/reports/financial-visuals.tsx
  - apps/web/src/app/orgs/[orgId]/reports/visuals/page.tsx
  - apps/web/e2e/financial-visuals-flow.test.mjs

### DASH-032 — Forecast confidence bands

- Module: Dashboard design
- Status: **Tested**
- Notes: Revenue forecast carries an 80% range per month: expected ± the 80th percentile of how far earlier saved forecasts missed at the same months ahead (all errors when fewer than three at that distance; one saved forecast per month counts). With fewer than three judged months the range runs from committed to best case and says so. Drawn as a shaded band on the forecast chart with a 'How sure the forecast is' table.
- Evidence:
  - packages/accounting-engine/src/revenue-forecast.ts
  - packages/accounting-engine/test/forecast-bands.test.ts
  - apps/api/src/crm/revenue-forecast.service.ts
  - apps/api/test/forecast-bands.e2e.test.ts
  - apps/web/src/components/revenue-forecast/forecast-chart.tsx
  - apps/web/src/app/orgs/[orgId]/sales/revenue-forecast/page.tsx
  - apps/web/e2e/revenue-forecast-flow.test.mjs

### DASH-033 — Interactive timelines

- Module: Dashboard design
- Status: **Tested**
- Notes: Reports → Financial timeline: posted entries (closing entries left out) bucketed by day, week or month (best fit or chosen) with cash in and out through cash and bank accounts (own transfers netted out), the cash balance carried from before the range, and compliance deadlines. Zoom with a brush, filter by kind of entry, choose a bar or period to list its entries and deadlines, open the journal. Up to 400 days.
- Evidence:
  - packages/accounting-engine/src/financial-timeline.ts
  - packages/accounting-engine/test/financial-timeline.test.ts
  - apps/api/src/financial-visuals/financial-timeline.service.ts
  - apps/api/test/financial-timeline.e2e.test.ts
  - apps/web/src/components/reports/financial-timeline.tsx
  - apps/web/src/app/orgs/[orgId]/reports/timeline/page.tsx
  - apps/web/e2e/financial-timeline-flow.test.mjs

### DASH-034 — Drill-down financial charts

- Module: Dashboard design
- Status: **Tested**
- Notes: Drill-down: choosing a waterfall step, a Sankey group or a spending group lists the accounts behind it with amounts; choosing an account, a Sankey account node, a heatmap cell or a treemap block opens its general ledger for the same months.
- Evidence:
  - packages/accounting-engine/src/financial-visuals.ts
  - packages/accounting-engine/test/financial-visuals.test.ts
  - apps/api/src/financial-visuals/financial-visuals.service.ts
  - apps/api/test/financial-visuals.e2e.test.ts
  - apps/web/src/components/reports/financial-visuals.tsx
  - apps/web/src/app/orgs/[orgId]/reports/visuals/page.tsx
  - apps/web/e2e/financial-visuals-flow.test.mjs

### DASH-035 — Department performance visualizations

- Module: Dashboard design
- Status: **Tested**
- Notes: Reports → Department performance: revenue, spending, profit and margin per department over a range of months from journal lines booked to departments (closing entries left out), compared as bars, profit month by month as lines and a table, and ranked with share of spending, spending trend (last month against the average before it) and spending in the fiscal year against the EXP-014 department budget (within, near at 85%, over). Unassigned spending is shown apart with its share. Each department opens its own profit and loss for the same months.
- Evidence:
  - packages/accounting-engine/src/department-performance.ts
  - packages/accounting-engine/test/department-performance.test.ts
  - apps/api/src/financial-visuals/department-performance.service.ts
  - apps/api/test/department-performance.e2e.test.ts
  - apps/web/src/components/reports/department-performance.tsx
  - apps/web/src/app/orgs/[orgId]/reports/department-performance/page.tsx
  - apps/web/e2e/department-performance-flow.test.mjs

### DASH-036 — Risk monitoring displays

- Module: Dashboard design
- Status: **Tested**
- Notes: Reports → Risk monitor: alerts, payment fraud checks, expense risk, unusual bank activity, compliance deadline risk and vendor risk read from their own checks, each scored 0–100 (25/10/3 per high/medium/low finding) with an overall score of 60% worst + 40% mean of active areas; level gauge, areas to look at first, top findings and links to act; one reading a day kept in risk_readings for a 90-day trend and change since the last reading. Areas a role cannot read are left out and the reading is not kept.
- Evidence:
  - packages/accounting-engine/src/risk-monitor.ts
  - packages/accounting-engine/test/risk-monitor.test.ts
  - apps/api/src/financial-visuals/risk-monitor.service.ts
  - apps/api/src/db/collections/risk-readings.ts
  - apps/api/test/risk-monitor.e2e.test.ts
  - apps/web/src/components/reports/risk-monitor.tsx
  - apps/web/src/app/orgs/[orgId]/reports/risk-monitor/page.tsx
  - apps/web/e2e/risk-monitor-flow.test.mjs

### DASH-037 — Financial dependency graphs

- Module: Dashboard design
- Status: **Tested**
- Notes: Reports → Financial dependencies: an interactive network of the business and the parties its money depends on: customers (revenue from posted invoices less credit notes), vendors (posted bills less vendor credits, before tax), cash and bank accounts and loan/card accounts (balances at the end of the range); shares, Herfindahl–Hirschman concentration per group, dependencies to watch by thresholds (and borrowing above cash), keyboard-operable nodes with details, links to the customer/vendor/ledger and the relationship explorer, group toggles and tables.
- Evidence:
  - packages/accounting-engine/src/financial-dependencies.ts
  - packages/accounting-engine/test/financial-dependencies.test.ts
  - apps/api/src/financial-visuals/financial-dependencies.service.ts
  - apps/api/test/financial-dependencies.e2e.test.ts
  - apps/web/src/components/reports/dependency-graph.tsx
  - apps/web/src/app/orgs/[orgId]/reports/dependencies/page.tsx
  - apps/web/e2e/financial-dependencies-flow.test.mjs

### DASH-038 — Support animated transitions and motion-responsive interactions

- Module: Dashboard design
- Status: **Tested**
- Notes: Pages fade in, charts grow, 3D landscape and revenue globe glide to new views and the globe coasts after a fling; each person chooses Motion (follow device, animate, keep still), saved on their user record; <html data-motion> stills every animation and transition when reduced, and lets them run on a reduced-motion device when the person chose Animate.
- Evidence:
  - packages/accounting-engine/src/locale.ts
  - packages/accounting-engine/test/motion.test.ts
  - apps/api/src/auth/auth.controller.ts
  - apps/api/src/db/migrations/20270320100000_motion_preference.ts
  - apps/api/test/motion-preference.e2e.test.ts
  - apps/web/src/lib/motion.ts
  - apps/web/test/motion.test.ts
  - apps/web/src/app/globals.css
  - apps/web/e2e/motion-flow.test.mjs
  - docs/MOTION.md

### DASH-039 — Where stakeholders request "4D visualization," interpret this as interactive 3D information that changes over time, not a misleading claim of literal four-dimensional rendering

- Module: Dashboard design
- Status: **Tested**
- Notes: A "4D" request is met as a 3D surface (two changes and one outcome) that changes over time (projected months, played or chosen with a slider), described that way on the page and in docs/SCENARIO_SURFACE.md; no claim of literal four-dimensional rendering.
- Evidence:
  - docs/SCENARIO_SURFACE.md
  - apps/web/src/components/twin/scenario-surface.tsx
  - apps/web/e2e/scenario-surface-flow.test.mjs

### DASH-040 — All critical figures must also be available in accurate 2D charts and accessible tables

- Module: Dashboard design
- Status: **Tested**
- Notes: Every chart is a labelled image that names the table holding its figures (or is decorative next to figures shown as text). The month-end cash chart carries its own table on pages without one. A unit test checks every chart in the app.
- Evidence:
  - apps/web/test/charts.test.ts
  - apps/web/src/components/twin/twin-chart.tsx
  - apps/web/e2e/recovery-flow.test.mjs

### DASH-041 — Respect reduced-motion preferences

- Module: Dashboard design
- Status: **Tested**
- Notes: The device's reduced-motion setting is followed unless the person chose otherwise; nothing loops on the visual screens under reduced motion; glides become jumps and coasting stops.
- Evidence:
  - apps/web/src/lib/motion.ts
  - apps/web/e2e/motion-flow.test.mjs
  - apps/web/e2e/visual-accessibility.test.mjs
  - docs/MOTION.md
  - docs/VISUAL_ACCESSIBILITY.md

### DASH-042 — Global Super Admin

- Module: Dashboard design
- Status: **Tested**
- Notes: Platform administration → Overview is the global super admin dashboard (GET /v1/admin/dashboard, platform.read): a to-do ranked by urgency (security alerts, backup problems, late support tickets, server errors, plan requests, organisations at a limit, trials ending, read-only and suspended organisations) linking to each admin page; new organisations and people by month (chart and table); monthly and yearly run-rate by currency from paid active subscriptions of real organisations (annual price as a twelfth a month) and subscriptions by state, plan requests and trials ending; the fullest organisations this month; organisations by country; the most urgent support tickets; errors, security and backups. Organisation metadata and counts only, never an organisation's books.
- Evidence:
  - packages/accounting-engine/src/platform-dashboard.ts
  - packages/accounting-engine/test/platform-dashboard.test.ts
  - apps/api/src/admin/platform-dashboard.service.ts
  - apps/api/src/admin/admin.controller.ts
  - apps/api/test/platform-dashboard.e2e.test.ts
  - apps/web/src/components/admin/platform-dashboard.tsx
  - apps/web/src/app/admin/page.tsx
  - apps/web/e2e/platform-dashboard-flow.test.mjs

### DASH-043 — Tenant Organization Admin

- Module: Dashboard design
- Status: **Tested**
- Notes: Reports → Role dashboards → Organisation admin: members by role and how many sign in without two-step sign-in, owners or admins without it, whether two-step is required, invitations open, expired, accepted and revoked, the newest members, single sign-on set-up and verified domains, the AI and email integrations and their last test, this month's AI requests and uploads against the plan, and a to-do ranked by urgency that links to where each is fixed. No secret, key or token is shown. Needs org.manage (owners and admins).
- Evidence:
  - packages/accounting-engine/src/role-dashboards.ts
  - packages/accounting-engine/test/role-dashboards.test.ts
  - apps/api/src/financial-visuals/role-dashboards.service.ts
  - apps/api/test/role-dashboards-admin.e2e.test.ts
  - apps/web/src/components/reports/role-dashboards.tsx
  - apps/web/src/app/orgs/[orgId]/reports/role-dashboards/page.tsx
  - apps/web/e2e/role-dashboards-admin-flow.test.mjs

### DASH-044 — CEO

- Module: Dashboard design
- Status: **Tested**
- Notes: Reports → Role dashboards → CEO: the headline (revenue, net margin, net cash flow, runway for the last complete month against the month before), revenue by month (13 months, chart and table), cash today and in 90 days with the lowest point (cash-flow forecast), the risk monitor's score and focus areas, the few things needing attention (risk findings, customers to call, cash short for bills, late-risk deadlines) and the largest customers with shares.
- Evidence:
  - packages/accounting-engine/src/role-dashboards.ts
  - packages/accounting-engine/test/role-dashboards.test.ts
  - apps/api/src/financial-visuals/role-dashboards.service.ts
  - apps/api/test/role-dashboards.e2e.test.ts
  - apps/web/src/components/reports/role-dashboards.tsx
  - apps/web/src/app/orgs/[orgId]/reports/role-dashboards/page.tsx
  - apps/web/e2e/role-dashboards-flow.test.mjs

### DASH-045 — CFO

- Module: Dashboard design
- Status: **Tested**
- Notes: Reports → Role dashboards → CFO: margins with 13-month trends and targets, liquidity and leverage, what is owed both ways (open and overdue receivables and payables, to chase, disputed, to pay now, shortfall, early-payment savings), DSO/DPO, and tax expected over the next 3 months by month.
- Evidence:
  - packages/accounting-engine/src/role-dashboards.ts
  - packages/accounting-engine/test/role-dashboards.test.ts
  - apps/api/src/financial-visuals/role-dashboards.service.ts
  - apps/api/test/role-dashboards.e2e.test.ts
  - apps/web/src/components/reports/role-dashboards.tsx
  - apps/web/src/app/orgs/[orgId]/reports/role-dashboards/page.tsx
  - apps/web/e2e/role-dashboards-flow.test.mjs

### DASH-046 — Finance Director

- Module: Dashboard design
- Status: **Tested**
- Notes: Reports → Role dashboards → Finance director: this fiscal year's approved budget against actual by quarter and year to date (revenue and net income; planned and actual net income as bars and a table, green better than plan, red worse) with the full-year plan; the accounts furthest off plan, worse-than-plan first (engine furthestOffPlan), including spending not in the plan; departments over budget or at risk with counts by status; the last six closes and past months not closed. Says so when no budget is approved yet.
- Evidence:
  - packages/accounting-engine/src/role-dashboards.ts
  - packages/accounting-engine/test/role-dashboards.test.ts
  - apps/api/src/financial-visuals/role-dashboards.service.ts
  - apps/api/test/role-dashboards-directors.e2e.test.ts
  - apps/web/src/components/reports/role-dashboards.tsx
  - apps/web/src/app/orgs/[orgId]/reports/role-dashboards/page.tsx
  - apps/web/e2e/role-dashboards-directors-flow.test.mjs

### DASH-047 — Financial Controller

- Module: Dashboard design
- Status: **Tested**
- Notes: Reports → Role dashboards → Controller: the last six months and whether each was closed and certified (with who closed it), past months not closed, duties held apart (segregation-of-duties rules with conflicts to review and reviewed, members whose role allows conflicting steps), controls failed or overdue from the internal controls register, open audit findings, and journals waiting for a second person. Needs audit access (VIEWER sees the tab disabled; API 403).
- Evidence:
  - packages/accounting-engine/src/role-dashboards.ts
  - packages/accounting-engine/test/role-dashboards.test.ts
  - apps/api/src/financial-visuals/role-dashboards.service.ts
  - apps/api/test/role-dashboards-books.e2e.test.ts
  - apps/web/src/components/reports/role-dashboards.tsx
  - apps/web/src/app/orgs/[orgId]/reports/role-dashboards/page.tsx
  - apps/web/e2e/role-dashboards-books-flow.test.mjs

### DASH-048 — Accountant

- Module: Dashboard design
- Status: **Tested**
- Notes: Reports → Role dashboards → Accountant: work waiting (draft journals, draft invoices and bills, journals awaiting approval, bank lines to sort out), unposted journals oldest first with links, journal approvals waiting (and which are yours to decide), bank accounts with reconciliation exceptions and unmatched statement lines and book entries, and the close status of this month and the two before it.
- Evidence:
  - packages/accounting-engine/src/role-dashboards.ts
  - packages/accounting-engine/test/role-dashboards.test.ts
  - apps/api/src/financial-visuals/role-dashboards.service.ts
  - apps/api/test/role-dashboards-books.e2e.test.ts
  - apps/web/src/components/reports/role-dashboards.tsx
  - apps/web/src/app/orgs/[orgId]/reports/role-dashboards/page.tsx
  - apps/web/e2e/role-dashboards-books-flow.test.mjs

### DASH-049 — Accounts Payable Manager

- Module: Dashboard design
- Status: **Tested**
- Notes: Reports → Role dashboards → Payables: payables by age (not yet due, 1–30, 31–60, 61–90, over 90 days late; chart and table) with DPO, bills in payment-priority order with pay now / on due / blocked / shortfall and early-payment offers, held bills from bill exceptions with the amount at stake and next step, and payment fraud checks with flagged payments.
- Evidence:
  - packages/accounting-engine/src/role-dashboards.ts
  - packages/accounting-engine/test/role-dashboards.test.ts
  - apps/api/src/financial-visuals/role-dashboards.service.ts
  - apps/api/test/role-dashboards-managers.e2e.test.ts
  - apps/web/src/components/reports/role-dashboards.tsx
  - apps/web/src/app/orgs/[orgId]/reports/role-dashboards/page.tsx
  - apps/web/e2e/role-dashboards-managers-flow.test.mjs

### DASH-050 — Accounts Receivable Manager

- Module: Dashboard design
- Status: **Tested**
- Notes: Reports → Role dashboards → Receivables: receivables by age (chart and table) with DSO and doubtful count, every overdue customer with amount, invoices and days late (linking to the customer), customers to chase first from collection priorities, and expected collections by week for 8 weeks against due dates.
- Evidence:
  - packages/accounting-engine/src/role-dashboards.ts
  - packages/accounting-engine/test/role-dashboards.test.ts
  - apps/api/src/financial-visuals/role-dashboards.service.ts
  - apps/api/test/role-dashboards-managers.e2e.test.ts
  - apps/web/src/components/reports/role-dashboards.tsx
  - apps/web/src/app/orgs/[orgId]/reports/role-dashboards/page.tsx
  - apps/web/e2e/role-dashboards-managers-flow.test.mjs

### DASH-051 — Tax Manager

- Module: Dashboard design
- Status: **Tested**
- Notes: Reports → Role dashboards → Tax manager: tax expected over 3 months by tax and by payment with basis and range, returns and payments open over 60 days with late risk and what the books show before filing, and last month's GST accounts against documents (agrees, difference, mistakes) when a GST registration exists.
- Evidence:
  - packages/accounting-engine/src/role-dashboards.ts
  - packages/accounting-engine/test/role-dashboards.test.ts
  - apps/api/src/financial-visuals/role-dashboards.service.ts
  - apps/api/test/role-dashboards-managers.e2e.test.ts
  - apps/web/src/components/reports/role-dashboards.tsx
  - apps/web/src/app/orgs/[orgId]/reports/role-dashboards/page.tsx
  - apps/web/e2e/role-dashboards-managers-flow.test.mjs

### DASH-052 — Payroll Manager

- Module: Dashboard design
- Status: **Tested**
- Notes: Reports → Role dashboards → Payroll: whether this month's pay run is started, a draft or posted; people on payroll; the latest pay runs (and anyone a draft run leaves out for lack of a salary); net salaries and PF, ESI, PT and TDS of the latest posted runs not yet paid, with due dates and late ones marked; payroll cost by month for the last 12 months (gross pay and employer cost as bars and a table, a change in gross of 20% or more flagged); statutory contributions split between employees and employer; joiners and leavers. Needs payroll.read; no bank details are shown.
- Evidence:
  - packages/accounting-engine/src/role-dashboards.ts
  - packages/accounting-engine/test/role-dashboards.test.ts
  - apps/api/src/financial-visuals/role-dashboards.service.ts
  - apps/api/test/role-dashboards-people.e2e.test.ts
  - apps/web/src/components/reports/role-dashboards.tsx
  - apps/web/src/app/orgs/[orgId]/reports/role-dashboards/page.tsx
  - apps/web/e2e/role-dashboards-people-flow.test.mjs

### DASH-053 — Treasury Manager

- Module: Dashboard design
- Status: **Tested**
- Notes: Reports → Role dashboards → Treasury: cash by cash/bank account, headroom at the lowest expected point above the minimum balance, expected cash by week for 90 days with range and money in/out (chart and table), bills in payment-priority order and invoices customers are expected to pay in the next 30 days.
- Evidence:
  - packages/accounting-engine/src/role-dashboards.ts
  - packages/accounting-engine/test/role-dashboards.test.ts
  - apps/api/src/financial-visuals/role-dashboards.service.ts
  - apps/api/test/role-dashboards.e2e.test.ts
  - apps/web/src/components/reports/role-dashboards.tsx
  - apps/web/src/app/orgs/[orgId]/reports/role-dashboards/page.tsx
  - apps/web/e2e/role-dashboards-flow.test.mjs

### DASH-054 — Procurement Manager

- Module: Dashboard design
- Status: **Tested**
- Notes: Reports → Role dashboards → Procurement: open purchase orders (issued and draft) with what is still to receive and to bill, late deliveries past their expected date, vendor contracts ending in the next 60 days or breached by bills (overcharges, bills held against orders), and vendors at high or medium risk with the reasons. Needs purchases access.
- Evidence:
  - packages/accounting-engine/src/role-dashboards.ts
  - packages/accounting-engine/test/role-dashboards.test.ts
  - apps/api/src/financial-visuals/role-dashboards.service.ts
  - apps/api/test/role-dashboards-books.e2e.test.ts
  - apps/web/src/components/reports/role-dashboards.tsx
  - apps/web/src/app/orgs/[orgId]/reports/role-dashboards/page.tsx
  - apps/web/e2e/role-dashboards-books-flow.test.mjs

### DASH-055 — Expense Manager

- Module: Dashboard design
- Status: **Tested**
- Notes: Reports → Role dashboards → Expenses (needs expenses.read as well): claims waiting for a decision oldest first with claimant and total, how long the oldest has waited, the riskiest claims of 90 days with their indicators, card/bank spend of 30 days without a receipt, and each department's expense budget against approved and waiting claims.
- Evidence:
  - packages/accounting-engine/src/role-dashboards.ts
  - packages/accounting-engine/test/role-dashboards.test.ts
  - apps/api/src/financial-visuals/role-dashboards.service.ts
  - apps/api/test/role-dashboards-managers.e2e.test.ts
  - apps/web/src/components/reports/role-dashboards.tsx
  - apps/web/src/app/orgs/[orgId]/reports/role-dashboards/page.tsx
  - apps/web/e2e/role-dashboards-managers-flow.test.mjs

### DASH-056 — Internal Auditor

- Module: Dashboard design
- Status: **Tested**
- Notes: Reports → Role dashboards → Internal audit: findings at a glance (open, late, by severity), findings to follow up with owners and due dates, audits in progress, audit evidence still outstanding, and controls that failed. Needs audit access (VIEWER sees the tab disabled; API 403).
- Evidence:
  - packages/accounting-engine/src/role-dashboards.ts
  - packages/accounting-engine/test/role-dashboards.test.ts
  - apps/api/src/financial-visuals/role-dashboards.service.ts
  - apps/api/test/role-dashboards-books.e2e.test.ts
  - apps/web/src/components/reports/role-dashboards.tsx
  - apps/web/src/app/orgs/[orgId]/reports/role-dashboards/page.tsx
  - apps/web/e2e/role-dashboards-books-flow.test.mjs

### DASH-057 — External Auditor

- Module: Dashboard design
- Status: **Tested**
- Notes: Reports → Role dashboards → External auditor: each fiscal year with its year-end status, open, locked and closed periods and profit; the trial balance at the end of the last year that ended (balanced, debits and credits); open periods in ended years; auditor portal links in use with the audit, when they end and how much they were used (never the token); evidence asked for and not yet accepted; audit findings still open. Needs audit.read.
- Evidence:
  - packages/accounting-engine/src/role-dashboards.ts
  - packages/accounting-engine/test/role-dashboards.test.ts
  - apps/api/src/financial-visuals/role-dashboards.service.ts
  - apps/api/test/role-dashboards-directors.e2e.test.ts
  - apps/web/src/components/reports/role-dashboards.tsx
  - apps/web/src/app/orgs/[orgId]/reports/role-dashboards/page.tsx
  - apps/web/e2e/role-dashboards-directors-flow.test.mjs

### DASH-058 — Project Finance Manager

- Module: Dashboard design
- Status: **Tested**
- Notes: Reports → Role dashboards → Project finance: every project's revenue, cost, profit and margin from everything posted, its health (losing money, thin margin under 10%, healthy, cost with no revenue, nothing posted), how far through its start and end dates it is and days left, and its largest cost account; losses first, with a chart and table. The last six months split into project and other revenue and cost, and the revenue and cost posted to no project with its share. Needs reports.read.
- Evidence:
  - packages/accounting-engine/src/role-dashboards.ts
  - packages/accounting-engine/test/role-dashboards.test.ts
  - apps/api/src/financial-visuals/role-dashboards.service.ts
  - apps/api/test/role-dashboards-admin.e2e.test.ts
  - apps/web/src/components/reports/role-dashboards.tsx
  - apps/web/src/app/orgs/[orgId]/reports/role-dashboards/page.tsx
  - apps/web/e2e/role-dashboards-admin-flow.test.mjs

### DASH-059 — Department Manager

- Module: Dashboard design
- Status: **Tested**
- Notes: Reports → Role dashboards → Department manager: choose a department (kept in the address as ?department=); its spending this fiscal year, budget left, claims waiting and budget status; spending month by month against an even monthly share of the yearly budget (chart and table); spending by expense account with shares; expense claims waiting for approval with lines charged to it and how much of each is for it. Needs expenses.read; an unknown department is 404.
- Evidence:
  - packages/accounting-engine/src/role-dashboards.ts
  - packages/accounting-engine/test/role-dashboards.test.ts
  - apps/api/src/financial-visuals/role-dashboards.service.ts
  - apps/api/test/role-dashboards-directors.e2e.test.ts
  - apps/web/src/components/reports/role-dashboards.tsx
  - apps/web/src/app/orgs/[orgId]/reports/role-dashboards/page.tsx
  - apps/web/e2e/role-dashboards-directors-flow.test.mjs

### DASH-060 — Vendor

- Module: Dashboard design
- Status: **Tested**
- Notes: The vendor portal (private link, no sign-in) opens with a dashboard: what the vendor is owed by how late it is (not yet due, 1-30, 31-60, 61-90, over 90 days) as a chart and table, the next payment due to them and what falls due within 30 days, and the last twelve months of bills (less vendor credits) and payments made to them by month, as a chart and table. Only that vendor's posted bills and payments; no bank account numbers or tokens.
- Evidence:
  - packages/accounting-engine/src/portal-dashboard.ts
  - packages/accounting-engine/test/portal-dashboard.test.ts
  - apps/api/src/ledgers/portal-dashboard.ts
  - apps/api/src/vendor-portal/vendor-portal.service.ts
  - apps/api/src/customer-portal/customer-portal.service.ts
  - apps/api/test/portal-dashboards.e2e.test.ts
  - apps/web/src/components/portal/portal-dashboard.tsx
  - apps/web/e2e/portal-dashboards-flow.test.mjs
  - apps/web/src/app/vendor-portal/[token]/page.tsx

### DASH-061 — Customer

- Module: Dashboard design
- Status: **Tested**
- Notes: The customer portal (private link, no sign-in) opens with a dashboard: what the customer owes by how late it is as a chart and table, the next payment due and what falls due within 30 days, and the last twelve months of invoices (less credit notes) and their payments by month, as a chart and table. Only that customer's posted invoices and receipts. In the currency with the most open, else the business's own.
- Evidence:
  - packages/accounting-engine/src/portal-dashboard.ts
  - packages/accounting-engine/test/portal-dashboard.test.ts
  - apps/api/src/ledgers/portal-dashboard.ts
  - apps/api/src/vendor-portal/vendor-portal.service.ts
  - apps/api/src/customer-portal/customer-portal.service.ts
  - apps/api/test/portal-dashboards.e2e.test.ts
  - apps/web/src/components/portal/portal-dashboard.tsx
  - apps/web/e2e/portal-dashboards-flow.test.mjs
  - apps/web/src/app/portal/[token]/page.tsx

### DASH-062 — AI Agent Administrator

- Module: Dashboard design
- Status: **Tested**
- Notes: Reports → Role dashboards → AI agents: whether AI is on, off or stopped for the organisation (or for everyone); calls, failures and suggestions waiting this month; each agent's state, calls, failures, tokens against its monthly budget (80% or more shown in amber), cost at the prices set and last use; how often each agent's suggestions were accepted, edited or rejected in the last 90 days; the latest failed AI calls from the AI decision records. Needs audit.read, like AI control.
- Evidence:
  - packages/accounting-engine/src/role-dashboards.ts
  - packages/accounting-engine/test/role-dashboards.test.ts
  - apps/api/src/financial-visuals/role-dashboards.service.ts
  - apps/api/test/role-dashboards-people.e2e.test.ts
  - apps/web/src/components/reports/role-dashboards.tsx
  - apps/web/src/app/orgs/[orgId]/reports/role-dashboards/page.tsx
  - apps/web/e2e/role-dashboards-people-flow.test.mjs

### DASH-063 — Financial Risk Officer

- Module: Dashboard design
- Status: **Tested**
- Notes: Reports → Role dashboards → Risk officer: overall risk score with its daily trend, risk by area (scores and findings, linking to each area), concentration of customers, vendors, cash accounts and lenders (largest share, HHI, level), single dependencies by severity and the most serious finding per area.
- Evidence:
  - packages/accounting-engine/src/role-dashboards.ts
  - packages/accounting-engine/test/role-dashboards.test.ts
  - apps/api/src/financial-visuals/role-dashboards.service.ts
  - apps/api/test/role-dashboards.e2e.test.ts
  - apps/web/src/components/reports/role-dashboards.tsx
  - apps/web/src/app/orgs/[orgId]/reports/role-dashboards/page.tsx
  - apps/web/e2e/role-dashboards-flow.test.mjs

### DASH-064 — Compliance Officer

- Module: Dashboard design
- Status: **Tested**
- Notes: Reports → Role dashboards → Compliance: counts of overdue, due in 7 days and high/medium late-risk filings and payments, the next deadline, every deadline open over 60 days with risk and reasons (deadline predictions), and tax due over the next 3 months by month.
- Evidence:
  - packages/accounting-engine/src/role-dashboards.ts
  - packages/accounting-engine/test/role-dashboards.test.ts
  - apps/api/src/financial-visuals/role-dashboards.service.ts
  - apps/api/test/role-dashboards.e2e.test.ts
  - apps/web/src/components/reports/role-dashboards.tsx
  - apps/web/src/app/orgs/[orgId]/reports/role-dashboards/page.tsx
  - apps/web/e2e/role-dashboards-flow.test.mjs

### DASH-065 — Financial Analyst

- Module: Dashboard design
- Status: **Tested**
- Notes: Reports → Role dashboards → Financial analyst: every key figure grouped as growth, profitability, liquidity, efficiency and cash, against the month before and the same month last year, with a 13-month sparkline; the figures that moved most from the month before and from last year (engine biggestMovements, relative change, improvement by direction); revenue with gross and operating margins month by month for 12 months (chart and table with totals; engine sharePercent); revenue and net income by calendar quarter with growth; the largest customers and the concentration band.
- Evidence:
  - packages/accounting-engine/src/role-dashboards.ts
  - packages/accounting-engine/test/role-dashboards.test.ts
  - apps/api/src/financial-visuals/role-dashboards.service.ts
  - apps/api/test/role-dashboards-people.e2e.test.ts
  - apps/web/src/components/reports/role-dashboards.tsx
  - apps/web/src/app/orgs/[orgId]/reports/role-dashboards/page.tsx
  - apps/web/e2e/role-dashboards-people-flow.test.mjs

### DASH-066 — Investor / Board Viewer

- Module: Dashboard design
- Status: **Tested**
- Notes: Reports → Role dashboards → Board and investors: revenue, gross profit, net income and closing cash by calendar quarter of the last 12 months with revenue growth (chart and table), financial position KPIs and customer concentration as a band and shares only; the API and page never name customers, vendors or people (checked in API and browser tests).
- Evidence:
  - packages/accounting-engine/src/role-dashboards.ts
  - packages/accounting-engine/test/role-dashboards.test.ts
  - apps/api/src/financial-visuals/role-dashboards.service.ts
  - apps/api/test/role-dashboards.e2e.test.ts
  - apps/web/src/components/reports/role-dashboards.tsx
  - apps/web/src/app/orgs/[orgId]/reports/role-dashboards/page.tsx
  - apps/web/e2e/role-dashboards-flow.test.mjs

### DASH-067 — Each dashboard must have a unique role-appropriate layout

- Module: Dashboard design
- Status: **Tested**
- Notes: Every required dashboard is built and tested, each with its own sections, figures and layout from its own sources rather than one dashboard re-titled: twenty-two role dashboards under Reports → Role dashboards (CEO, CFO, treasury, risk officer, compliance, board, receivables, payables, tax and expense managers, accountant, controller, internal auditor, procurement, payroll manager, AI agent administrator, financial analyst, finance director, department manager, external auditor, project finance, organisation admin), the global super admin dashboard on the platform overview (DASH-042), and the vendor and customer dashboards in their portals (DASH-060/061). The API returns a different shape per role and the browser tests check each one's own sections; tabs a member's role cannot open are shown disabled.
- Evidence:
  - apps/api/src/financial-visuals/role-dashboards.service.ts
  - apps/api/test/role-dashboards-managers.e2e.test.ts
  - apps/api/test/role-dashboards.e2e.test.ts
  - apps/web/e2e/role-dashboards-flow.test.mjs
  - apps/web/e2e/role-dashboards-managers-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/reports/role-dashboards/page.tsx
  - apps/web/src/components/reports/role-dashboards.tsx
  - packages/accounting-engine/src/role-dashboards.ts
  - packages/accounting-engine/test/role-dashboards.test.ts
  - apps/api/test/role-dashboards-books.e2e.test.ts
  - apps/web/e2e/role-dashboards-books-flow.test.mjs
  - apps/api/test/role-dashboards-people.e2e.test.ts
  - apps/web/e2e/role-dashboards-people-flow.test.mjs
  - apps/api/test/role-dashboards-directors.e2e.test.ts
  - apps/web/e2e/role-dashboards-directors-flow.test.mjs
  - apps/api/test/role-dashboards-admin.e2e.test.ts
  - apps/web/e2e/role-dashboards-admin-flow.test.mjs
  - apps/api/test/platform-dashboard.e2e.test.ts
  - apps/web/e2e/platform-dashboard-flow.test.mjs
  - apps/api/test/portal-dashboards.e2e.test.ts
  - apps/web/e2e/portal-dashboards-flow.test.mjs

### DASH-068 — Do not simply reuse the same dashboard with different headings

- Module: Dashboard design
- Status: **Tested**
- Notes: Every required dashboard is built and tested, each with its own sections, figures and layout from its own sources rather than one dashboard re-titled: twenty-two role dashboards under Reports → Role dashboards (CEO, CFO, treasury, risk officer, compliance, board, receivables, payables, tax and expense managers, accountant, controller, internal auditor, procurement, payroll manager, AI agent administrator, financial analyst, finance director, department manager, external auditor, project finance, organisation admin), the global super admin dashboard on the platform overview (DASH-042), and the vendor and customer dashboards in their portals (DASH-060/061). The API returns a different shape per role and the browser tests check each one's own sections; tabs a member's role cannot open are shown disabled.
- Evidence:
  - apps/api/src/financial-visuals/role-dashboards.service.ts
  - apps/api/test/role-dashboards-managers.e2e.test.ts
  - apps/api/test/role-dashboards.e2e.test.ts
  - apps/web/e2e/role-dashboards-flow.test.mjs
  - apps/web/e2e/role-dashboards-managers-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/reports/role-dashboards/page.tsx
  - apps/web/src/components/reports/role-dashboards.tsx
  - packages/accounting-engine/src/role-dashboards.ts
  - packages/accounting-engine/test/role-dashboards.test.ts
  - apps/api/test/role-dashboards-books.e2e.test.ts
  - apps/web/e2e/role-dashboards-books-flow.test.mjs
  - apps/api/test/role-dashboards-people.e2e.test.ts
  - apps/web/e2e/role-dashboards-people-flow.test.mjs
  - apps/api/test/role-dashboards-directors.e2e.test.ts
  - apps/web/e2e/role-dashboards-directors-flow.test.mjs
  - apps/api/test/role-dashboards-admin.e2e.test.ts
  - apps/web/e2e/role-dashboards-admin-flow.test.mjs
  - apps/api/test/platform-dashboard.e2e.test.ts
  - apps/web/e2e/platform-dashboard-flow.test.mjs
  - apps/api/test/portal-dashboards.e2e.test.ts
  - apps/web/e2e/portal-dashboards-flow.test.mjs

### CMD-001 — The CEO dashboard must be the flagship experience

- Module: Executive financial command center
- Status: **Tested**
- Notes: CEO dashboard is first in Overview after the dashboard, with every executive figure, explain and ask panels.
- Evidence:
  - packages/accounting-engine/src/command-center.ts
  - packages/accounting-engine/test/command-center.test.ts
  - apps/api/src/command-center/command-center.service.ts
  - apps/api/test/command-center.e2e.test.ts
  - apps/web/e2e/command-center-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/command-center/page.tsx
  - docs/COMMAND_CENTER.md

### CMD-002 — Total revenue

- Module: Executive financial command center
- Status: **Tested**
- Notes: Read from posted journals on the CEO dashboard, against the previous period.
- Evidence:
  - packages/accounting-engine/src/command-center.ts
  - packages/accounting-engine/test/command-center.test.ts
  - apps/api/src/command-center/command-center.service.ts
  - apps/api/test/command-center.e2e.test.ts
  - apps/web/e2e/command-center-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/command-center/page.tsx
  - docs/COMMAND_CENTER.md

### CMD-003 — Net profit

- Module: Executive financial command center
- Status: **Tested**
- Notes: Read from posted journals on the CEO dashboard, against the previous period.
- Evidence:
  - packages/accounting-engine/src/command-center.ts
  - packages/accounting-engine/test/command-center.test.ts
  - apps/api/src/command-center/command-center.service.ts
  - apps/api/test/command-center.e2e.test.ts
  - apps/web/e2e/command-center-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/command-center/page.tsx
  - docs/COMMAND_CENTER.md

### CMD-004 — Gross profit

- Module: Executive financial command center
- Status: **Tested**
- Notes: Read from posted journals on the CEO dashboard, against the previous period.
- Evidence:
  - packages/accounting-engine/src/command-center.ts
  - packages/accounting-engine/test/command-center.test.ts
  - apps/api/src/command-center/command-center.service.ts
  - apps/api/test/command-center.e2e.test.ts
  - apps/web/e2e/command-center-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/command-center/page.tsx
  - docs/COMMAND_CENTER.md

### CMD-005 — EBITDA

- Module: Executive financial command center
- Status: **Tested**
- Notes: Read from posted journals on the CEO dashboard, against the previous period.
- Evidence:
  - packages/accounting-engine/src/command-center.ts
  - packages/accounting-engine/test/command-center.test.ts
  - apps/api/src/command-center/command-center.service.ts
  - apps/api/test/command-center.e2e.test.ts
  - apps/web/e2e/command-center-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/command-center/page.tsx
  - docs/COMMAND_CENTER.md

### CMD-006 — Cash balance

- Module: Executive financial command center
- Status: **Tested**
- Notes: Read from posted journals on the CEO dashboard, against the previous period.
- Evidence:
  - packages/accounting-engine/src/command-center.ts
  - packages/accounting-engine/test/command-center.test.ts
  - apps/api/src/command-center/command-center.service.ts
  - apps/api/test/command-center.e2e.test.ts
  - apps/web/e2e/command-center-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/command-center/page.tsx
  - docs/COMMAND_CENTER.md

### CMD-007 — Cash runway

- Module: Executive financial command center
- Status: **Tested**
- Notes: Cash divided by average monthly net cash outflow.
- Evidence:
  - packages/accounting-engine/src/command-center.ts
  - packages/accounting-engine/test/command-center.test.ts
  - apps/api/src/command-center/command-center.service.ts
  - apps/api/test/command-center.e2e.test.ts
  - apps/web/e2e/command-center-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/command-center/page.tsx
  - docs/COMMAND_CENTER.md

### CMD-008 — Receivables

- Module: Executive financial command center
- Status: **Tested**
- Notes: Read from posted journals on the CEO dashboard, against the previous period.
- Evidence:
  - packages/accounting-engine/src/command-center.ts
  - packages/accounting-engine/test/command-center.test.ts
  - apps/api/src/command-center/command-center.service.ts
  - apps/api/test/command-center.e2e.test.ts
  - apps/web/e2e/command-center-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/command-center/page.tsx
  - docs/COMMAND_CENTER.md

### CMD-009 — Payables

- Module: Executive financial command center
- Status: **Tested**
- Notes: Read from posted journals on the CEO dashboard, against the previous period.
- Evidence:
  - packages/accounting-engine/src/command-center.ts
  - packages/accounting-engine/test/command-center.test.ts
  - apps/api/src/command-center/command-center.service.ts
  - apps/api/test/command-center.e2e.test.ts
  - apps/web/e2e/command-center-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/command-center/page.tsx
  - docs/COMMAND_CENTER.md

### CMD-010 — Operating expenses

- Module: Executive financial command center
- Status: **Tested**
- Notes: Read from posted journals on the CEO dashboard, against the previous period.
- Evidence:
  - packages/accounting-engine/src/command-center.ts
  - packages/accounting-engine/test/command-center.test.ts
  - apps/api/src/command-center/command-center.service.ts
  - apps/api/test/command-center.e2e.test.ts
  - apps/web/e2e/command-center-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/command-center/page.tsx
  - docs/COMMAND_CENTER.md

### CMD-011 — Working capital

- Module: Executive financial command center
- Status: **Tested**
- Notes: Read from posted journals on the CEO dashboard, against the previous period.
- Evidence:
  - packages/accounting-engine/src/command-center.ts
  - packages/accounting-engine/test/command-center.test.ts
  - apps/api/src/command-center/command-center.service.ts
  - apps/api/test/command-center.e2e.test.ts
  - apps/web/e2e/command-center-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/command-center/page.tsx
  - docs/COMMAND_CENTER.md

### CMD-012 — Tax liabilities

- Module: Executive financial command center
- Status: **Tested**
- Notes: Read from posted journals on the CEO dashboard, against the previous period.
- Evidence:
  - packages/accounting-engine/src/command-center.ts
  - packages/accounting-engine/test/command-center.test.ts
  - apps/api/src/command-center/command-center.service.ts
  - apps/api/test/command-center.e2e.test.ts
  - apps/web/e2e/command-center-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/command-center/page.tsx
  - docs/COMMAND_CENTER.md

### CMD-013 — Forecast revenue

- Module: Executive financial command center
- Status: **Tested**
- Notes: Least-squares trend three months ahead.
- Evidence:
  - packages/accounting-engine/src/command-center.ts
  - packages/accounting-engine/test/command-center.test.ts
  - apps/api/src/command-center/command-center.service.ts
  - apps/api/test/command-center.e2e.test.ts
  - apps/web/e2e/command-center-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/command-center/page.tsx
  - docs/COMMAND_CENTER.md

### CMD-014 — Forecast profit

- Module: Executive financial command center
- Status: **Tested**
- Notes: Least-squares trend three months ahead.
- Evidence:
  - packages/accounting-engine/src/command-center.ts
  - packages/accounting-engine/test/command-center.test.ts
  - apps/api/src/command-center/command-center.service.ts
  - apps/api/test/command-center.e2e.test.ts
  - apps/web/e2e/command-center-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/command-center/page.tsx
  - docs/COMMAND_CENTER.md

### CMD-015 — Financial health score

- Module: Executive financial command center
- Status: **Tested**
- Notes: Virtual CFO health score.
- Evidence:
  - packages/accounting-engine/src/command-center.ts
  - packages/accounting-engine/test/command-center.test.ts
  - apps/api/src/command-center/command-center.service.ts
  - apps/api/test/command-center.e2e.test.ts
  - apps/web/e2e/command-center-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/command-center/page.tsx
  - docs/COMMAND_CENTER.md

### CMD-016 — Risk alerts

- Module: Executive financial command center
- Status: **Tested**
- Notes: Open alerts, most serious first.
- Evidence:
  - packages/accounting-engine/src/command-center.ts
  - packages/accounting-engine/test/command-center.test.ts
  - apps/api/src/command-center/command-center.service.ts
  - apps/api/test/command-center.e2e.test.ts
  - apps/web/e2e/command-center-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/command-center/page.tsx
  - docs/COMMAND_CENTER.md

### CMD-017 — Department performance

- Module: Executive financial command center
- Status: **Tested**
- Notes: Read from posted journals on the CEO dashboard, against the previous period.
- Evidence:
  - packages/accounting-engine/src/command-center.ts
  - packages/accounting-engine/test/command-center.test.ts
  - apps/api/src/command-center/command-center.service.ts
  - apps/api/test/command-center.e2e.test.ts
  - apps/web/e2e/command-center-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/command-center/page.tsx
  - docs/COMMAND_CENTER.md

### CMD-018 — Business unit performance

- Module: Executive financial command center
- Status: **Tested**
- Notes: business_unit financial tag.
- Evidence:
  - packages/accounting-engine/src/command-center.ts
  - packages/accounting-engine/test/command-center.test.ts
  - apps/api/src/command-center/command-center.service.ts
  - apps/api/test/command-center.e2e.test.ts
  - apps/web/e2e/command-center-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/command-center/page.tsx
  - docs/COMMAND_CENTER.md

### CMD-019 — Top customers

- Module: Executive financial command center
- Status: **Tested**
- Notes: Read from posted journals on the CEO dashboard, against the previous period.
- Evidence:
  - packages/accounting-engine/src/command-center.ts
  - packages/accounting-engine/test/command-center.test.ts
  - apps/api/src/command-center/command-center.service.ts
  - apps/api/test/command-center.e2e.test.ts
  - apps/web/e2e/command-center-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/command-center/page.tsx
  - docs/COMMAND_CENTER.md

### CMD-020 — Top vendors

- Module: Executive financial command center
- Status: **Tested**
- Notes: Read from posted journals on the CEO dashboard, against the previous period.
- Evidence:
  - packages/accounting-engine/src/command-center.ts
  - packages/accounting-engine/test/command-center.test.ts
  - apps/api/src/command-center/command-center.service.ts
  - apps/api/test/command-center.e2e.test.ts
  - apps/web/e2e/command-center-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/command-center/page.tsx
  - docs/COMMAND_CENTER.md

### CMD-021 — Project profitability

- Module: Executive financial command center
- Status: **Tested**
- Notes: Read from posted journals on the CEO dashboard, against the previous period.
- Evidence:
  - packages/accounting-engine/src/command-center.ts
  - packages/accounting-engine/test/command-center.test.ts
  - apps/api/src/command-center/command-center.service.ts
  - apps/api/test/command-center.e2e.test.ts
  - apps/web/e2e/command-center-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/command-center/page.tsx
  - docs/COMMAND_CENTER.md

### CMD-022 — AI recommendations

- Module: Executive financial command center
- Status: **Tested**
- Notes: Virtual CFO recommendations.
- Evidence:
  - packages/accounting-engine/src/command-center.ts
  - packages/accounting-engine/test/command-center.test.ts
  - apps/api/src/command-center/command-center.service.ts
  - apps/api/test/command-center.e2e.test.ts
  - apps/web/e2e/command-center-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/command-center/page.tsx
  - docs/COMMAND_CENTER.md

### CMD-023 — Organization

- Module: Executive financial command center
- Status: **Tested**
- Notes: Switches to any organisation the user belongs to.
- Evidence:
  - packages/accounting-engine/src/command-center.ts
  - packages/accounting-engine/test/command-center.test.ts
  - apps/api/src/command-center/command-center.service.ts
  - apps/api/test/command-center.e2e.test.ts
  - apps/web/e2e/command-center-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/command-center/page.tsx
  - docs/COMMAND_CENTER.md

### CMD-024 — Country

- Module: Executive financial command center
- Status: **Tested**
- Notes: Read from posted journals on the CEO dashboard, against the previous period.
- Evidence:
  - packages/accounting-engine/src/command-center.ts
  - packages/accounting-engine/test/command-center.test.ts
  - apps/api/src/command-center/command-center.service.ts
  - apps/api/test/command-center.e2e.test.ts
  - apps/web/e2e/command-center-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/command-center/page.tsx
  - docs/COMMAND_CENTER.md

### CMD-025 — Business unit

- Module: Executive financial command center
- Status: **Tested**
- Notes: Read from posted journals on the CEO dashboard, against the previous period.
- Evidence:
  - packages/accounting-engine/src/command-center.ts
  - packages/accounting-engine/test/command-center.test.ts
  - apps/api/src/command-center/command-center.service.ts
  - apps/api/test/command-center.e2e.test.ts
  - apps/web/e2e/command-center-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/command-center/page.tsx
  - docs/COMMAND_CENTER.md

### CMD-026 — Currency

- Module: Executive financial command center
- Status: **Tested**
- Notes: Converted at the latest exchange rate; NO_RATE without one.
- Evidence:
  - packages/accounting-engine/src/command-center.ts
  - packages/accounting-engine/test/command-center.test.ts
  - apps/api/src/command-center/command-center.service.ts
  - apps/api/test/command-center.e2e.test.ts
  - apps/web/e2e/command-center-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/command-center/page.tsx
  - docs/COMMAND_CENTER.md

### CMD-027 — Financial period

- Module: Executive financial command center
- Status: **Tested**
- Notes: Read from posted journals on the CEO dashboard, against the previous period.
- Evidence:
  - packages/accounting-engine/src/command-center.ts
  - packages/accounting-engine/test/command-center.test.ts
  - apps/api/src/command-center/command-center.service.ts
  - apps/api/test/command-center.e2e.test.ts
  - apps/web/e2e/command-center-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/command-center/page.tsx
  - docs/COMMAND_CENTER.md

### CMD-028 — Department

- Module: Executive financial command center
- Status: **Tested**
- Notes: Read from posted journals on the CEO dashboard, against the previous period.
- Evidence:
  - packages/accounting-engine/src/command-center.ts
  - packages/accounting-engine/test/command-center.test.ts
  - apps/api/src/command-center/command-center.service.ts
  - apps/api/test/command-center.e2e.test.ts
  - apps/web/e2e/command-center-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/command-center/page.tsx
  - docs/COMMAND_CENTER.md

### CMD-029 — Project

- Module: Executive financial command center
- Status: **Tested**
- Notes: Read from posted journals on the CEO dashboard, against the previous period.
- Evidence:
  - packages/accounting-engine/src/command-center.ts
  - packages/accounting-engine/test/command-center.test.ts
  - apps/api/src/command-center/command-center.service.ts
  - apps/api/test/command-center.e2e.test.ts
  - apps/web/e2e/command-center-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/command-center/page.tsx
  - docs/COMMAND_CENTER.md

### CMD-030 — Customer segment

- Module: Executive financial command center
- Status: **Tested**
- Notes: Key (80% of revenue), other, domestic, international.
- Evidence:
  - packages/accounting-engine/src/command-center.ts
  - packages/accounting-engine/test/command-center.test.ts
  - apps/api/src/command-center/command-center.service.ts
  - apps/api/test/command-center.e2e.test.ts
  - apps/web/e2e/command-center-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/command-center/page.tsx
  - docs/COMMAND_CENTER.md

### CMD-031 — All connected visualizations should update consistently

- Module: Executive financial command center
- Status: **Tested**
- Notes: One filter set in the URL drives every card.
- Evidence:
  - packages/accounting-engine/src/command-center.ts
  - packages/accounting-engine/test/command-center.test.ts
  - apps/api/src/command-center/command-center.service.ts
  - apps/api/test/command-center.e2e.test.ts
  - apps/web/e2e/command-center-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/command-center/page.tsx
  - docs/COMMAND_CENTER.md

### CMD-032 — Provide an AI conversation panel

- Module: Executive financial command center
- Status: **Tested**
- Notes: Ask about these figures starts a copilot conversation with the figures as context.
- Evidence:
  - packages/accounting-engine/src/command-center.ts
  - packages/accounting-engine/test/command-center.test.ts
  - apps/api/src/command-center/command-center.service.ts
  - apps/api/test/command-center.e2e.test.ts
  - apps/web/e2e/command-center-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/command-center/page.tsx
  - docs/COMMAND_CENTER.md

### CMD-033 — Relevant financial figures

- Module: Executive financial command center
- Status: **Tested**
- Notes: Read from posted journals on the CEO dashboard, against the previous period.
- Evidence:
  - packages/accounting-engine/src/command-center.ts
  - packages/accounting-engine/test/command-center.test.ts
  - apps/api/src/command-center/command-center.service.ts
  - apps/api/test/command-center.e2e.test.ts
  - apps/web/e2e/command-center-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/command-center/page.tsx
  - docs/COMMAND_CENTER.md

### CMD-034 — Variance analysis

- Module: Executive financial command center
- Status: **Tested**
- Notes: Read from posted journals on the CEO dashboard, against the previous period.
- Evidence:
  - packages/accounting-engine/src/command-center.ts
  - packages/accounting-engine/test/command-center.test.ts
  - apps/api/src/command-center/command-center.service.ts
  - apps/api/test/command-center.e2e.test.ts
  - apps/web/e2e/command-center-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/command-center/page.tsx
  - docs/COMMAND_CENTER.md

### CMD-035 — Contributing factors

- Module: Executive financial command center
- Status: **Tested**
- Notes: Read from posted journals on the CEO dashboard, against the previous period.
- Evidence:
  - packages/accounting-engine/src/command-center.ts
  - packages/accounting-engine/test/command-center.test.ts
  - apps/api/src/command-center/command-center.service.ts
  - apps/api/test/command-center.e2e.test.ts
  - apps/web/e2e/command-center-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/command-center/page.tsx
  - docs/COMMAND_CENTER.md

### CMD-036 — Supporting transactions

- Module: Executive financial command center
- Status: **Tested**
- Notes: Read from posted journals on the CEO dashboard, against the previous period.
- Evidence:
  - packages/accounting-engine/src/command-center.ts
  - packages/accounting-engine/test/command-center.test.ts
  - apps/api/src/command-center/command-center.service.ts
  - apps/api/test/command-center.e2e.test.ts
  - apps/web/e2e/command-center-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/command-center/page.tsx
  - docs/COMMAND_CENTER.md

### CMD-037 — Recommended investigation

- Module: Executive financial command center
- Status: **Tested**
- Notes: Read from posted journals on the CEO dashboard, against the previous period.
- Evidence:
  - packages/accounting-engine/src/command-center.ts
  - packages/accounting-engine/test/command-center.test.ts
  - apps/api/src/command-center/command-center.service.ts
  - apps/api/test/command-center.e2e.test.ts
  - apps/web/e2e/command-center-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/command-center/page.tsx
  - docs/COMMAND_CENTER.md

### CMD-038 — Possible corrective actions

- Module: Executive financial command center
- Status: **Tested**
- Notes: Read from posted journals on the CEO dashboard, against the previous period.
- Evidence:
  - packages/accounting-engine/src/command-center.ts
  - packages/accounting-engine/test/command-center.test.ts
  - apps/api/src/command-center/command-center.service.ts
  - apps/api/test/command-center.e2e.test.ts
  - apps/web/e2e/command-center-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/command-center/page.tsx
  - docs/COMMAND_CENTER.md

### WAR-001 — Create an immersive collaborative financial planning environment

- Module: AI financial war room
- Status: **Tested**
- Notes: One page per scenario where the team works together: model, impacts, suggestions, notes, versions and approval, live. Here now lists who has it open and who holds unsaved edits; each page says in words what others changed, loads notes, status and new versions by itself, and asks before replacing unsaved edits. Pages check every 5 seconds; no live cursors.
- Evidence:
  - packages/accounting-engine/src/twin-insights.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/twin/twin.service.ts
  - apps/web/src/app/orgs/[orgId]/planning/twin/[scenarioId]/page.tsx
  - packages/accounting-engine/test/twin-insights.test.ts
  - apps/api/test/war-room.e2e.test.ts
  - apps/web/e2e/war-room-flow.test.mjs
  - docs/WAR_ROOM.md
  - packages/accounting-engine/src/war-room-live.ts
  - apps/api/src/twin/war-room-live.service.ts
  - apps/api/src/twin/war-room-live.controller.ts
  - apps/api/src/db/collections/war-room.ts
  - apps/web/src/components/twin/war-room-live.tsx
  - packages/accounting-engine/test/war-room-live.test.ts
  - apps/api/test/war-room-live.e2e.test.ts
  - apps/web/e2e/war-room-live-flow.test.mjs

### WAR-002 — Scenario comparison

- Module: AI financial war room
- Status: **Tested**
- Notes: Up to five saved scenarios side by side with the no-change baseline, now with approval status and a risk map.
- Evidence:
  - packages/accounting-engine/src/twin.ts
  - apps/api/src/twin/twin.service.ts
  - apps/web/src/components/twin/scenario-builder.tsx
  - apps/api/test/twin.e2e.test.ts
  - apps/web/e2e/twin-flow.test.mjs
  - docs/DIGITAL_TWIN.md
  - apps/web/src/app/orgs/[orgId]/planning/twin/compare/page.tsx

### WAR-003 — Financial simulations

- Module: AI financial war room
- Status: **Tested**
- Notes: Driver-based monthly simulations played forward from the posted books (see the digital twin).
- Evidence:
  - packages/accounting-engine/src/twin.ts
  - apps/api/src/twin/twin.service.ts
  - apps/web/src/components/twin/scenario-builder.tsx
  - apps/api/test/twin.e2e.test.ts
  - apps/web/e2e/twin-flow.test.mjs
  - docs/DIGITAL_TWIN.md

### WAR-004 — Cash-flow projections

- Module: AI financial war room
- Status: **Tested**
- Notes: Monthly closing cash, lowest cash, cash to raise and the month cash runs out, for every scenario.
- Evidence:
  - packages/accounting-engine/src/twin.ts
  - apps/api/src/twin/twin.service.ts
  - apps/web/src/components/twin/scenario-builder.tsx
  - apps/api/test/twin.e2e.test.ts
  - apps/web/e2e/twin-flow.test.mjs
  - docs/DIGITAL_TWIN.md

### WAR-005 — Strategic planning boards

- Module: AI financial war room
- Status: **Tested**
- Notes: Planning board: scenarios in Draft, Waiting for approval, Approved and Rejected columns, with version, open notes and who submitted or decided.
- Evidence:
  - packages/accounting-engine/src/twin-insights.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/twin/twin.service.ts
  - apps/web/src/app/orgs/[orgId]/planning/twin/[scenarioId]/page.tsx
  - packages/accounting-engine/test/twin-insights.test.ts
  - apps/api/test/war-room.e2e.test.ts
  - apps/web/e2e/war-room-flow.test.mjs
  - docs/WAR_ROOM.md
  - apps/web/src/app/orgs/[orgId]/planning/twin/page.tsx

### WAR-006 — Risk maps

- Module: AI financial war room
- Status: **Tested**
- Notes: Risk map on the comparison page: each risk the engine finds, by scenario, with its level and details.
- Evidence:
  - packages/accounting-engine/src/twin-insights.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/twin/twin.service.ts
  - apps/web/src/app/orgs/[orgId]/planning/twin/[scenarioId]/page.tsx
  - packages/accounting-engine/test/twin-insights.test.ts
  - apps/api/test/war-room.e2e.test.ts
  - apps/web/e2e/war-room-flow.test.mjs
  - docs/WAR_ROOM.md
  - apps/web/src/app/orgs/[orgId]/planning/twin/compare/page.tsx

### WAR-007 — Budget simulations

- Module: AI financial war room
- Status: **Tested**
- Notes: The war room sets a scenario's projected months against a budget: revenue, expenses and net income per month with variances, the no-change figure, and the shortfall. Organisation totals only, not by account or department.
- Evidence:
  - packages/accounting-engine/src/budget-simulation.ts
  - apps/api/src/twin/budget-simulation.service.ts
  - apps/web/src/components/twin/budget-simulation.tsx
  - packages/accounting-engine/test/budget-simulation.test.ts
  - apps/api/test/budget-simulation.e2e.test.ts
  - apps/web/e2e/budget-simulation-flow.test.mjs
  - docs/WAR_ROOM.md

### WAR-008 — Departmental financial impact

- Module: AI financial war room
- Status: **Tested**
- Notes: Each change can belong to a department; the war room shows the measured net profit and cash effect of each change and the total by department.
- Evidence:
  - packages/accounting-engine/src/twin-insights.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/twin/twin.service.ts
  - apps/web/src/app/orgs/[orgId]/planning/twin/[scenarioId]/page.tsx
  - packages/accounting-engine/test/twin-insights.test.ts
  - apps/api/test/war-room.e2e.test.ts
  - apps/web/e2e/war-room-flow.test.mjs
  - docs/WAR_ROOM.md

### WAR-009 — Investment scenarios

- Module: AI financial war room
- Status: **Tested**
- Notes: Investment changes (equipment bought and depreciated) and new loans in scenarios.
- Evidence:
  - packages/accounting-engine/src/twin.ts
  - apps/api/src/twin/twin.service.ts
  - apps/web/src/components/twin/scenario-builder.tsx
  - apps/api/test/twin.e2e.test.ts
  - apps/web/e2e/twin-flow.test.mjs
  - docs/DIGITAL_TWIN.md

### WAR-010 — Business expansion scenarios

- Module: AI financial war room
- Status: **Tested**
- Notes: Expansion changes: one-off cost, running costs and revenue ramping up to full speed.
- Evidence:
  - packages/accounting-engine/src/twin.ts
  - apps/api/src/twin/twin.service.ts
  - apps/web/src/components/twin/scenario-builder.tsx
  - apps/api/test/twin.e2e.test.ts
  - apps/web/e2e/twin-flow.test.mjs
  - docs/DIGITAL_TWIN.md

### WAR-011 — Collaborative annotations

- Module: AI financial war room
- Status: **Tested**
- Notes: Notes on a scenario, optionally pinned to a projected month and a change, recorded against the version; resolve by the author or a scenario manager, delete by the author; open notes counted on the board.
- Evidence:
  - packages/accounting-engine/src/twin-insights.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/twin/twin.service.ts
  - apps/web/src/app/orgs/[orgId]/planning/twin/[scenarioId]/page.tsx
  - packages/accounting-engine/test/twin-insights.test.ts
  - apps/api/test/war-room.e2e.test.ts
  - apps/web/e2e/war-room-flow.test.mjs
  - docs/WAR_ROOM.md

### WAR-012 — Approval workflows

- Module: AI financial war room
- Status: **Tested**
- Notes: Submit, withdraw, approve, reject (with a reason) and reopen; frozen while waiting or approved; the submitter cannot decide; new permission scenarios.approve (owners, admins, approvers); every step audited.
- Evidence:
  - packages/accounting-engine/src/twin-insights.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/twin/twin.service.ts
  - apps/web/src/app/orgs/[orgId]/planning/twin/[scenarioId]/page.tsx
  - packages/accounting-engine/test/twin-insights.test.ts
  - apps/api/test/war-room.e2e.test.ts
  - apps/web/e2e/war-room-flow.test.mjs
  - docs/WAR_ROOM.md

### WAR-013 — Scenario version history

- Module: AI financial war room
- Status: **Tested**
- Notes: Every saved set of inputs is an immutable version with who and why; restoring makes an earlier version the newest.
- Evidence:
  - packages/accounting-engine/src/twin-insights.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/twin/twin.service.ts
  - apps/web/src/app/orgs/[orgId]/planning/twin/[scenarioId]/page.tsx
  - packages/accounting-engine/test/twin-insights.test.ts
  - apps/api/test/war-room.e2e.test.ts
  - apps/web/e2e/war-room-flow.test.mjs
  - docs/WAR_ROOM.md

### WAR-014 — Left: Assumptions and controls

- Module: AI financial war room
- Status: **Tested**
- Notes: Left column: scenario settings and the changes, each with its department.
- Evidence:
  - packages/accounting-engine/src/twin-insights.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/twin/twin.service.ts
  - apps/web/src/app/orgs/[orgId]/planning/twin/[scenarioId]/page.tsx
  - packages/accounting-engine/test/twin-insights.test.ts
  - apps/api/test/war-room.e2e.test.ts
  - apps/web/e2e/war-room-flow.test.mjs
  - docs/WAR_ROOM.md

### WAR-015 — Center: Interactive financial model

- Module: AI financial war room
- Status: **Tested**
- Notes: Centre: the projection updating as changes are typed, chart, risks, inputs to confirm, impacts and month table.
- Evidence:
  - packages/accounting-engine/src/twin-insights.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/twin/twin.service.ts
  - apps/web/src/app/orgs/[orgId]/planning/twin/[scenarioId]/page.tsx
  - packages/accounting-engine/test/twin-insights.test.ts
  - apps/api/test/war-room.e2e.test.ts
  - apps/web/e2e/war-room-flow.test.mjs
  - docs/WAR_ROOM.md

### WAR-016 — Right: AI recommendations, risks and explanations

- Module: AI financial war room
- Status: **Tested**
- Notes: Suggested next moves (fund the gap, collect sooner, price rise, delay the largest cost, set the tax rate) measured by re-running the model, plus risks and assumptions in words, and a written brief by AI from the scenario's own figures: summary, recommendations (tested suggestions named) and risks, with parts quoting other numbers left out and listed.
- Evidence:
  - packages/accounting-engine/src/twin-insights.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/twin/twin.service.ts
  - apps/web/src/app/orgs/[orgId]/planning/twin/[scenarioId]/page.tsx
  - packages/accounting-engine/test/twin-insights.test.ts
  - apps/api/test/war-room.e2e.test.ts
  - apps/web/e2e/war-room-flow.test.mjs
  - docs/WAR_ROOM.md
  - packages/accounting-engine/src/war-room-live.ts
  - apps/api/src/twin/war-room-live.service.ts
  - apps/api/src/twin/war-room-live.controller.ts
  - apps/api/src/db/collections/war-room.ts
  - apps/web/src/components/twin/war-room-live.tsx
  - packages/accounting-engine/test/war-room-live.test.ts
  - apps/api/test/war-room-live.e2e.test.ts
  - apps/web/e2e/war-room-live-flow.test.mjs

### WAR-017 — Executives should be able to compare multiple scenarios simultaneously

- Module: AI financial war room
- Status: **Tested**
- Notes: Compare up to five scenarios at once.
- Evidence:
  - packages/accounting-engine/src/twin.ts
  - apps/api/src/twin/twin.service.ts
  - apps/web/src/components/twin/scenario-builder.tsx
  - apps/api/test/twin.e2e.test.ts
  - apps/web/e2e/twin-flow.test.mjs
  - docs/DIGITAL_TWIN.md
  - apps/web/src/app/orgs/[orgId]/planning/twin/compare/page.tsx

### LEAK-001 — Build a dedicated Revenue Intelligence Engine

- Module: Revenue leakage and profit optimization
- Status: **Tested**
- Notes: Revenue intelligence engine (revenue-intelligence.ts) and Sales > Revenue leakage: one report over twelve leakage checks, each finding with records, assumptions, affected and recoverable amounts; reviews (dismiss, recovered, reopen) kept as recorded.
- Evidence:
  - packages/accounting-engine/src/revenue-intelligence.ts
  - packages/accounting-engine/test/revenue-intelligence.test.ts
  - apps/api/src/revenue-intelligence
  - apps/api/test/revenue-intelligence.e2e.test.ts
  - apps/web/e2e/revenue-leakage-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/sales/revenue-leakage/page.tsx
  - docs/REVENUE_INTELLIGENCE.md

### LEAK-002 — Unbilled work

- Module: Revenue leakage and profit optimization
- Status: **Tested**
- Notes: Unbilled work: unbilled revenue findings (orders, contract periods, drafts, pro formas, regular customers) and project time past the grace days on no invoice.
- Evidence:
  - packages/accounting-engine/src/revenue-intelligence.ts
  - packages/accounting-engine/test/revenue-intelligence.test.ts
  - apps/api/src/revenue-intelligence
  - apps/api/test/revenue-intelligence.e2e.test.ts
  - apps/web/e2e/revenue-leakage-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/sales/revenue-leakage/page.tsx
  - docs/REVENUE_INTELLIGENCE.md

### LEAK-003 — Missed billing milestones

- Module: Revenue leakage and profit optimization
- Status: **Tested**
- Notes: Missed billing milestones: order and project milestones reached but not invoiced, overdue project milestones (nothing counted recoverable until confirmed), project drafts not posted.
- Evidence:
  - packages/accounting-engine/src/revenue-intelligence.ts
  - packages/accounting-engine/test/revenue-intelligence.test.ts
  - apps/api/src/revenue-intelligence
  - apps/api/test/revenue-intelligence.e2e.test.ts
  - apps/web/e2e/revenue-leakage-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/sales/revenue-leakage/page.tsx
  - docs/REVENUE_INTELLIGENCE.md

### LEAK-004 — Underpriced contracts

- Module: Revenue leakage and profit optimization
- Status: **Tested**
- Notes: Underpriced contracts: contract lines more than 10% below the median price charged to other customers on at least 3 invoices; recoverable over a year of billing at the contract quantity.
- Evidence:
  - packages/accounting-engine/src/revenue-intelligence.ts
  - packages/accounting-engine/test/revenue-intelligence.test.ts
  - apps/api/src/revenue-intelligence
  - apps/api/test/revenue-intelligence.e2e.test.ts
  - apps/web/e2e/revenue-leakage-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/sales/revenue-leakage/page.tsx
  - docs/REVENUE_INTELLIGENCE.md

### LEAK-005 — Duplicate discounts

- Module: Revenue leakage and profit optimization
- Status: **Tested**
- Notes: Duplicate discounts: the same discount twice on one invoice, or a discount credit note applied to an invoice that already had one.
- Evidence:
  - packages/accounting-engine/src/revenue-intelligence.ts
  - packages/accounting-engine/test/revenue-intelligence.test.ts
  - apps/api/src/revenue-intelligence
  - apps/api/test/revenue-intelligence.e2e.test.ts
  - apps/web/e2e/revenue-leakage-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/sales/revenue-leakage/page.tsx
  - docs/REVENUE_INTELLIGENCE.md

### LEAK-006 — Uncollected charges

- Module: Revenue leakage and profit optimization
- Status: **Tested**
- Notes: Uncollected charges: part-paid invoices with the balance open 60 days after the last payment; tax withheld at source excluded.
- Evidence:
  - packages/accounting-engine/src/revenue-intelligence.ts
  - packages/accounting-engine/test/revenue-intelligence.test.ts
  - apps/api/src/revenue-intelligence
  - apps/api/test/revenue-intelligence.e2e.test.ts
  - apps/web/e2e/revenue-leakage-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/sales/revenue-leakage/page.tsx
  - docs/REVENUE_INTELLIGENCE.md

### LEAK-007 — Expired pricing agreements

- Module: Revenue leakage and profit optimization
- Status: **Tested**
- Notes: Expired pricing agreements: invoices still at an ended contract's prices that are more than 10% below market.
- Evidence:
  - packages/accounting-engine/src/revenue-intelligence.ts
  - packages/accounting-engine/test/revenue-intelligence.test.ts
  - apps/api/src/revenue-intelligence
  - apps/api/test/revenue-intelligence.e2e.test.ts
  - apps/web/e2e/revenue-leakage-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/sales/revenue-leakage/page.tsx
  - docs/REVENUE_INTELLIGENCE.md

### LEAK-008 — Incorrect invoice rates

- Module: Revenue leakage and profit optimization
- Status: **Tested**
- Notes: Incorrect invoice rates: an item billed more than 5% below the same customer's last price.
- Evidence:
  - packages/accounting-engine/src/revenue-intelligence.ts
  - packages/accounting-engine/test/revenue-intelligence.test.ts
  - apps/api/src/revenue-intelligence
  - apps/api/test/revenue-intelligence.e2e.test.ts
  - apps/web/e2e/revenue-leakage-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/sales/revenue-leakage/page.tsx
  - docs/REVENUE_INTELLIGENCE.md

### LEAK-009 — Unrecovered project expenses

- Module: Revenue leakage and profit optimization
- Status: **Tested**
- Notes: Unrecovered project expenses: bills tagged to a time-and-materials or cost-plus project with no invoice to the project within 30 days.
- Evidence:
  - packages/accounting-engine/src/revenue-intelligence.ts
  - packages/accounting-engine/test/revenue-intelligence.test.ts
  - apps/api/src/revenue-intelligence
  - apps/api/test/revenue-intelligence.e2e.test.ts
  - apps/web/e2e/revenue-leakage-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/sales/revenue-leakage/page.tsx
  - docs/REVENUE_INTELLIGENCE.md

### LEAK-010 — Supplier cost overruns

- Module: Revenue leakage and profit optimization
- Status: **Tested**
- Notes: Supplier cost overruns: from vendor contract compliance (billed above contract price or over cap).
- Evidence:
  - packages/accounting-engine/src/revenue-intelligence.ts
  - packages/accounting-engine/test/revenue-intelligence.test.ts
  - apps/api/src/revenue-intelligence
  - apps/api/test/revenue-intelligence.e2e.test.ts
  - apps/web/e2e/revenue-leakage-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/sales/revenue-leakage/page.tsx
  - docs/REVENUE_INTELLIGENCE.md

### LEAK-011 — Low-margin customers

- Module: Revenue leakage and profit optimization
- Status: **Tested**
- Notes: Low-margin customers: below a target margin (20% by default, changeable on the page), with the shortfall on trailing revenue.
- Evidence:
  - packages/accounting-engine/src/revenue-intelligence.ts
  - packages/accounting-engine/test/revenue-intelligence.test.ts
  - apps/api/src/revenue-intelligence
  - apps/api/test/revenue-intelligence.e2e.test.ts
  - apps/web/e2e/revenue-leakage-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/sales/revenue-leakage/page.tsx
  - docs/REVENUE_INTELLIGENCE.md

### LEAK-012 — Unprofitable projects

- Module: Revenue leakage and profit optimization
- Status: **Tested**
- Notes: Unprofitable projects: open projects whose costs exceed revenue; fixed-price contracts count nothing as recoverable.
- Evidence:
  - packages/accounting-engine/src/revenue-intelligence.ts
  - packages/accounting-engine/test/revenue-intelligence.test.ts
  - apps/api/src/revenue-intelligence
  - apps/api/test/revenue-intelligence.e2e.test.ts
  - apps/web/e2e/revenue-leakage-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/sales/revenue-leakage/page.tsx
  - docs/REVENUE_INTELLIGENCE.md

### LEAK-013 — Revenue recognition inconsistencies

- Module: Revenue leakage and profit optimization
- Status: **Tested**
- Notes: Revenue recognition inconsistencies: voided invoices with open schedules, deferred revenue balance differing from open schedules, period-sounding lines taken to revenue at once.
- Evidence:
  - packages/accounting-engine/src/revenue-intelligence.ts
  - packages/accounting-engine/test/revenue-intelligence.test.ts
  - apps/api/src/revenue-intelligence
  - apps/api/test/revenue-intelligence.e2e.test.ts
  - apps/web/e2e/revenue-leakage-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/sales/revenue-leakage/page.tsx
  - docs/REVENUE_INTELLIGENCE.md

### LEAK-014 — Provide estimated recoverable value

- Module: Revenue leakage and profit optimization
- Status: **Tested**
- Notes: Every finding carries affected and estimated recoverable values (never more than affected), totalled per currency and category.
- Evidence:
  - packages/accounting-engine/src/revenue-intelligence.ts
  - packages/accounting-engine/test/revenue-intelligence.test.ts
  - apps/api/src/revenue-intelligence
  - apps/api/test/revenue-intelligence.e2e.test.ts
  - apps/web/e2e/revenue-leakage-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/sales/revenue-leakage/page.tsx
  - docs/REVENUE_INTELLIGENCE.md

### LEAK-015 — Every estimate must be supported by identifiable source records and assumptions

- Module: Revenue leakage and profit optimization
- Status: **Tested**
- Notes: Every finding names its source records (linked) and assumptions; a finding without them fails the report (leakFindingIssues). Thresholds are starting points and need review.
- Evidence:
  - packages/accounting-engine/src/revenue-intelligence.ts
  - packages/accounting-engine/test/revenue-intelligence.test.ts
  - apps/api/src/revenue-intelligence
  - apps/api/test/revenue-intelligence.e2e.test.ts
  - apps/web/e2e/revenue-leakage-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/sales/revenue-leakage/page.tsx
  - docs/REVENUE_INTELLIGENCE.md

### RECOV-001 — Create an AI-assisted business financial recovery workspace

- Module: Financial recovery planner
- Status: **Tested**
- Notes: Recovery workspace: options from the books, plans with owners, due dates, status and notes, liquidity forecast, copying into a twin scenario, and an AI-written brief (summary, next steps, risks) checked against the plan's own figures.
- Evidence:
  - packages/accounting-engine/src/recovery.ts
  - packages/accounting-engine/src/recovery-brief.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/recovery/recovery.service.ts
  - apps/api/src/recovery/recovery-brief.service.ts
  - apps/web/src/app/orgs/[orgId]/planning/recovery/[planId]/page.tsx
  - apps/web/src/components/recovery/recovery-brief.tsx
  - packages/accounting-engine/test/recovery.test.ts
  - packages/accounting-engine/test/recovery-brief.test.ts
  - apps/api/test/recovery.e2e.test.ts
  - apps/api/test/recovery-brief.e2e.test.ts
  - apps/web/e2e/recovery-flow.test.mjs
  - apps/web/e2e/recovery-brief-flow.test.mjs
  - docs/RECOVERY_PLANNER.md

### RECOV-002 — Cash conservation scenarios

- Module: Financial recovery planner
- Status: **Tested**
- Notes: Spending freeze option (other operating costs -10%) measured on the twin.
- Evidence:
  - packages/accounting-engine/src/recovery.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/recovery/recovery.service.ts
  - apps/web/src/app/orgs/[orgId]/planning/recovery/[planId]/page.tsx
  - packages/accounting-engine/test/recovery.test.ts
  - apps/api/test/recovery.e2e.test.ts
  - apps/web/e2e/recovery-flow.test.mjs
  - docs/RECOVERY_PLANNER.md

### RECOV-003 — Collection acceleration plans

- Module: Financial recovery planner
- Status: **Tested**
- Notes: Chase overdue invoices (up to 90 days late counted as recoverable, customers listed largest first) and shorter terms for new invoices.
- Evidence:
  - packages/accounting-engine/src/recovery.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/recovery/recovery.service.ts
  - apps/web/src/app/orgs/[orgId]/planning/recovery/[planId]/page.tsx
  - packages/accounting-engine/test/recovery.test.ts
  - apps/api/test/recovery.e2e.test.ts
  - apps/web/e2e/recovery-flow.test.mjs
  - docs/RECOVERY_PLANNER.md

### RECOV-004 — Expense reduction options

- Module: Financial recovery planner
- Status: **Tested**
- Notes: A 20% cut option for each of the five largest operating expense accounts, from their average monthly spend.
- Evidence:
  - packages/accounting-engine/src/recovery.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/recovery/recovery.service.ts
  - apps/web/src/app/orgs/[orgId]/planning/recovery/[planId]/page.tsx
  - packages/accounting-engine/test/recovery.test.ts
  - apps/api/test/recovery.e2e.test.ts
  - apps/web/e2e/recovery-flow.test.mjs
  - docs/RECOVERY_PLANNER.md

### RECOV-005 — Supplier renegotiation opportunities

- Module: Financial recovery planner
- Status: **Tested**
- Notes: Longer payment terms and 3% lower prices from suppliers, listing suppliers by average monthly bills.
- Evidence:
  - packages/accounting-engine/src/recovery.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/recovery/recovery.service.ts
  - apps/web/src/app/orgs/[orgId]/planning/recovery/[planId]/page.tsx
  - packages/accounting-engine/test/recovery.test.ts
  - apps/api/test/recovery.e2e.test.ts
  - apps/web/e2e/recovery-flow.test.mjs
  - docs/RECOVERY_PLANNER.md

### RECOV-006 — Financing scenarios

- Module: Financial recovery planner
- Status: **Tested**
- Notes: Working capital loan sized until its repayments no longer open a gap, and new capital from owners or investors.
- Evidence:
  - packages/accounting-engine/src/recovery.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/recovery/recovery.service.ts
  - apps/web/src/app/orgs/[orgId]/planning/recovery/[planId]/page.tsx
  - packages/accounting-engine/test/recovery.test.ts
  - apps/api/test/recovery.e2e.test.ts
  - apps/web/e2e/recovery-flow.test.mjs
  - docs/RECOVERY_PLANNER.md

### RECOV-007 — Revenue improvement opportunities

- Module: Financial recovery planner
- Status: **Tested**
- Notes: Price rise option (+5% with 2% less volume).
- Evidence:
  - packages/accounting-engine/src/recovery.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/recovery/recovery.service.ts
  - apps/web/src/app/orgs/[orgId]/planning/recovery/[planId]/page.tsx
  - packages/accounting-engine/test/recovery.test.ts
  - apps/api/test/recovery.e2e.test.ts
  - apps/web/e2e/recovery-flow.test.mjs
  - docs/RECOVERY_PLANNER.md

### RECOV-008 — Operational restructuring simulations

- Module: Financial recovery planner
- Status: **Tested**
- Notes: Payroll cost reduction modelled only, marked as a decision for the owners, never a recommendation to let anyone go.
- Evidence:
  - packages/accounting-engine/src/recovery.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/recovery/recovery.service.ts
  - apps/web/src/app/orgs/[orgId]/planning/recovery/[planId]/page.tsx
  - packages/accounting-engine/test/recovery.test.ts
  - apps/api/test/recovery.e2e.test.ts
  - apps/web/e2e/recovery-flow.test.mjs
  - docs/RECOVERY_PLANNER.md

### RECOV-009 — Liquidity recovery forecasts

- Module: Financial recovery planner
- Status: **Tested**
- Notes: Liquidity forecast of the plan against no action: runway, lowest cash, cash still to raise, month-end cash chart.
- Evidence:
  - packages/accounting-engine/src/recovery.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/recovery/recovery.service.ts
  - apps/web/src/app/orgs/[orgId]/planning/recovery/[planId]/page.tsx
  - packages/accounting-engine/test/recovery.test.ts
  - apps/api/test/recovery.e2e.test.ts
  - apps/web/e2e/recovery-flow.test.mjs
  - docs/RECOVERY_PLANNER.md

### RECOV-010 — Display projected outcomes and risks

- Module: Financial recovery planner
- Status: **Tested**
- Notes: Each option and the plan show measured outcomes (lowest cash, cash at the end, net profit, whether cash runs out) and risks.
- Evidence:
  - packages/accounting-engine/src/recovery.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/recovery/recovery.service.ts
  - apps/web/src/app/orgs/[orgId]/planning/recovery/[planId]/page.tsx
  - packages/accounting-engine/test/recovery.test.ts
  - apps/api/test/recovery.e2e.test.ts
  - apps/web/e2e/recovery-flow.test.mjs
  - docs/RECOVERY_PLANNER.md

### RECOV-011 — Do not execute layoffs, borrowing, contract changes or financial transfers autonomously

- Module: Financial recovery planner
- Status: **Tested**
- Notes: The planner only records decisions: tests check no journal, payment or loan is created; options needing a decision are marked.
- Evidence:
  - packages/accounting-engine/src/recovery.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/recovery/recovery.service.ts
  - apps/web/src/app/orgs/[orgId]/planning/recovery/[planId]/page.tsx
  - packages/accounting-engine/test/recovery.test.ts
  - apps/api/test/recovery.e2e.test.ts
  - apps/web/e2e/recovery-flow.test.mjs
  - docs/RECOVERY_PLANNER.md

### BENCH-001 — Design an opt-in benchmarking network

- Module: Privacy-preserving financial benchmarking
- Status: **Tested**
- Notes: Opt-in network: owners and admins join with recorded, versioned consent and can withdraw at any time.
- Evidence:
  - packages/accounting-engine/src/benchmark.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/benchmarking/benchmarking.service.ts
  - apps/web/src/app/orgs/[orgId]/benchmarking/page.tsx
  - packages/accounting-engine/test/benchmark.test.ts
  - apps/api/test/benchmarking.e2e.test.ts
  - apps/web/e2e/benchmarking-flow.test.mjs
  - docs/BENCHMARKING.md

### BENCH-002 — Allow organizations to compare selected metrics against aggregated peer groups

- Module: Privacy-preserving financial benchmarking
- Status: **Tested**
- Notes: Give-to-get: each shared metric is compared with the median and quartiles of peer groups (industry, size, country), narrowest group with enough participants first.
- Evidence:
  - packages/accounting-engine/src/benchmark.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/benchmarking/benchmarking.service.ts
  - apps/web/src/app/orgs/[orgId]/benchmarking/page.tsx
  - packages/accounting-engine/test/benchmark.test.ts
  - apps/api/test/benchmarking.e2e.test.ts
  - apps/web/e2e/benchmarking-flow.test.mjs
  - docs/BENCHMARKING.md

### BENCH-003 — Gross margin

- Module: Privacy-preserving financial benchmarking
- Status: **Tested**
- Notes: Gross margin over 12 months.
- Evidence:
  - packages/accounting-engine/src/benchmark.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/benchmarking/benchmarking.service.ts
  - apps/web/src/app/orgs/[orgId]/benchmarking/page.tsx
  - packages/accounting-engine/test/benchmark.test.ts
  - apps/api/test/benchmarking.e2e.test.ts
  - apps/web/e2e/benchmarking-flow.test.mjs
  - docs/BENCHMARKING.md

### BENCH-004 — Net margin

- Module: Privacy-preserving financial benchmarking
- Status: **Tested**
- Notes: Net margin over 12 months.
- Evidence:
  - packages/accounting-engine/src/benchmark.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/benchmarking/benchmarking.service.ts
  - apps/web/src/app/orgs/[orgId]/benchmarking/page.tsx
  - packages/accounting-engine/test/benchmark.test.ts
  - apps/api/test/benchmarking.e2e.test.ts
  - apps/web/e2e/benchmarking-flow.test.mjs
  - docs/BENCHMARKING.md

### BENCH-005 — Revenue growth

- Module: Privacy-preserving financial benchmarking
- Status: **Tested**
- Notes: Revenue growth, 12 months against the 12 before.
- Evidence:
  - packages/accounting-engine/src/benchmark.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/benchmarking/benchmarking.service.ts
  - apps/web/src/app/orgs/[orgId]/benchmarking/page.tsx
  - packages/accounting-engine/test/benchmark.test.ts
  - apps/api/test/benchmarking.e2e.test.ts
  - apps/web/e2e/benchmarking-flow.test.mjs
  - docs/BENCHMARKING.md

### BENCH-006 — Operating expense ratio

- Module: Privacy-preserving financial benchmarking
- Status: **Tested**
- Notes: Operating expense ratio over 12 months.
- Evidence:
  - packages/accounting-engine/src/benchmark.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/benchmarking/benchmarking.service.ts
  - apps/web/src/app/orgs/[orgId]/benchmarking/page.tsx
  - packages/accounting-engine/test/benchmark.test.ts
  - apps/api/test/benchmarking.e2e.test.ts
  - apps/web/e2e/benchmarking-flow.test.mjs
  - docs/BENCHMARKING.md

### BENCH-007 — Days sales outstanding

- Module: Privacy-preserving financial benchmarking
- Status: **Tested**
- Notes: Days sales outstanding (3-month basis).
- Evidence:
  - packages/accounting-engine/src/benchmark.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/benchmarking/benchmarking.service.ts
  - apps/web/src/app/orgs/[orgId]/benchmarking/page.tsx
  - packages/accounting-engine/test/benchmark.test.ts
  - apps/api/test/benchmarking.e2e.test.ts
  - apps/web/e2e/benchmarking-flow.test.mjs
  - docs/BENCHMARKING.md

### BENCH-008 — Days payable outstanding

- Module: Privacy-preserving financial benchmarking
- Status: **Tested**
- Notes: Days payables outstanding (3-month basis).
- Evidence:
  - packages/accounting-engine/src/benchmark.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/benchmarking/benchmarking.service.ts
  - apps/web/src/app/orgs/[orgId]/benchmarking/page.tsx
  - packages/accounting-engine/test/benchmark.test.ts
  - apps/api/test/benchmarking.e2e.test.ts
  - apps/web/e2e/benchmarking-flow.test.mjs
  - docs/BENCHMARKING.md

### BENCH-009 — Working capital efficiency

- Module: Privacy-preserving financial benchmarking
- Status: **Tested**
- Notes: Working capital efficiency: days of sales tied up in receivables + inventory − payables.
- Evidence:
  - packages/accounting-engine/src/benchmark.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/benchmarking/benchmarking.service.ts
  - apps/web/src/app/orgs/[orgId]/benchmarking/page.tsx
  - packages/accounting-engine/test/benchmark.test.ts
  - apps/api/test/benchmarking.e2e.test.ts
  - apps/web/e2e/benchmarking-flow.test.mjs
  - docs/BENCHMARKING.md

### BENCH-010 — Revenue per employee

- Module: Privacy-preserving financial benchmarking
- Status: **Tested**
- Notes: Revenue per employee from payroll headcount (or entered); compared only within the same currency.
- Evidence:
  - packages/accounting-engine/src/benchmark.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/benchmarking/benchmarking.service.ts
  - apps/web/src/app/orgs/[orgId]/benchmarking/page.tsx
  - packages/accounting-engine/test/benchmark.test.ts
  - apps/api/test/benchmarking.e2e.test.ts
  - apps/web/e2e/benchmarking-flow.test.mjs
  - docs/BENCHMARKING.md

### BENCH-011 — Project profitability

- Module: Privacy-preserving financial benchmarking
- Status: **Tested**
- Notes: Project profitability: profit before overheads of tagged projects ÷ their revenue.
- Evidence:
  - packages/accounting-engine/src/benchmark.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/benchmarking/benchmarking.service.ts
  - apps/web/src/app/orgs/[orgId]/benchmarking/page.tsx
  - packages/accounting-engine/test/benchmark.test.ts
  - apps/api/test/benchmarking.e2e.test.ts
  - apps/web/e2e/benchmarking-flow.test.mjs
  - docs/BENCHMARKING.md

### BENCH-012 — Cash conversion cycle

- Module: Privacy-preserving financial benchmarking
- Status: **Tested**
- Notes: Cash conversion cycle: DSO + days inventory − DPO.
- Evidence:
  - packages/accounting-engine/src/benchmark.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/benchmarking/benchmarking.service.ts
  - apps/web/src/app/orgs/[orgId]/benchmarking/page.tsx
  - packages/accounting-engine/test/benchmark.test.ts
  - apps/api/test/benchmarking.e2e.test.ts
  - apps/web/e2e/benchmarking-flow.test.mjs
  - docs/BENCHMARKING.md

### BENCH-013 — Explicit customer consent

- Module: Privacy-preserving financial benchmarking
- Status: **Tested**
- Notes: Explicit consent statement must be ticked; who agreed, when and the consent version are stored and audited.
- Evidence:
  - packages/accounting-engine/src/benchmark.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/benchmarking/benchmarking.service.ts
  - apps/web/src/app/orgs/[orgId]/benchmarking/page.tsx
  - packages/accounting-engine/test/benchmark.test.ts
  - apps/api/test/benchmarking.e2e.test.ts
  - apps/web/e2e/benchmarking-flow.test.mjs
  - docs/BENCHMARKING.md

### BENCH-014 — Aggregation thresholds

- Module: Privacy-preserving financial benchmarking
- Status: **Tested**
- Notes: Median only with 5+ other participants; quartiles only with 10+.
- Evidence:
  - packages/accounting-engine/src/benchmark.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/benchmarking/benchmarking.service.ts
  - apps/web/src/app/orgs/[orgId]/benchmarking/page.tsx
  - packages/accounting-engine/test/benchmark.test.ts
  - apps/api/test/benchmarking.e2e.test.ts
  - apps/web/e2e/benchmarking-flow.test.mjs
  - docs/BENCHMARKING.md

### BENCH-015 — Suppression of small groups

- Module: Privacy-preserving financial benchmarking
- Status: **Tested**
- Notes: Groups below the threshold are suppressed and the next broader group is tried; counts are shown only as bands.
- Evidence:
  - packages/accounting-engine/src/benchmark.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/benchmarking/benchmarking.service.ts
  - apps/web/src/app/orgs/[orgId]/benchmarking/page.tsx
  - packages/accounting-engine/test/benchmark.test.ts
  - apps/api/test/benchmarking.e2e.test.ts
  - apps/web/e2e/benchmarking-flow.test.mjs
  - docs/BENCHMARKING.md

### BENCH-016 — No exposure of competitor-specific financial data

- Module: Privacy-preserving financial benchmarking
- Status: **Tested**
- Notes: Only aggregates over other participants are returned; no organisation id in the pool; tests check no single value is returned.
- Evidence:
  - packages/accounting-engine/src/benchmark.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/benchmarking/benchmarking.service.ts
  - apps/web/src/app/orgs/[orgId]/benchmarking/page.tsx
  - packages/accounting-engine/test/benchmark.test.ts
  - apps/api/test/benchmarking.e2e.test.ts
  - apps/web/e2e/benchmarking-flow.test.mjs
  - docs/BENCHMARKING.md

### BENCH-017 — Privacy-preserving processing

- Module: Privacy-preserving financial benchmarking
- Status: **Tested**
- Notes: Rounded ratios under random keys in a system-only pool, and differential privacy on every peer figure: the exponential mechanism for quantiles over clamped values (log scale for money), epsilon 2 per figure by default (0 refused in production), seeded from the pool so repeated looks cannot average the noise away. Budget is per figure, not capped over time.
- Evidence:
  - packages/accounting-engine/src/benchmark.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/benchmarking/benchmarking.service.ts
  - apps/web/src/app/orgs/[orgId]/benchmarking/page.tsx
  - packages/accounting-engine/test/benchmark.test.ts
  - apps/api/test/benchmarking.e2e.test.ts
  - apps/web/e2e/benchmarking-flow.test.mjs
  - docs/BENCHMARKING.md
  - packages/accounting-engine/test/benchmark-privacy.test.ts

### BENCH-018 — Tenant isolation

- Module: Privacy-preserving financial benchmarking
- Status: **Tested**
- Notes: Participation is a tenant table with forced RLS; the pool has a system-only RLS policy, tested against tenant reads and writes.
- Evidence:
  - packages/accounting-engine/src/benchmark.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/benchmarking/benchmarking.service.ts
  - apps/web/src/app/orgs/[orgId]/benchmarking/page.tsx
  - packages/accounting-engine/test/benchmark.test.ts
  - apps/api/test/benchmarking.e2e.test.ts
  - apps/web/e2e/benchmarking-flow.test.mjs
  - docs/BENCHMARKING.md

### BENCH-019 — Transparent benchmark methodology

- Module: Privacy-preserving financial benchmarking
- Status: **Tested**
- Notes: Formulas, thresholds, peer-group order and privacy rules are shown on the page and in docs/BENCHMARKING.md.
- Evidence:
  - packages/accounting-engine/src/benchmark.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/benchmarking/benchmarking.service.ts
  - apps/web/src/app/orgs/[orgId]/benchmarking/page.tsx
  - packages/accounting-engine/test/benchmark.test.ts
  - apps/api/test/benchmarking.e2e.test.ts
  - apps/web/e2e/benchmarking-flow.test.mjs
  - docs/BENCHMARKING.md

### BENCH-020 — Do not fabricate benchmark datasets

- Module: Privacy-preserving financial benchmarking
- Status: **Tested**
- Notes: The live pool holds only real participants; nothing is invented. Demo organisations never reach it.
- Evidence:
  - packages/accounting-engine/src/benchmark.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/benchmarking/benchmarking.service.ts
  - apps/web/src/app/orgs/[orgId]/benchmarking/page.tsx
  - packages/accounting-engine/test/benchmark.test.ts
  - apps/api/test/benchmarking.e2e.test.ts
  - apps/web/e2e/benchmarking-flow.test.mjs
  - docs/BENCHMARKING.md

### BENCH-021 — Use clearly labeled synthetic data for demonstrations

- Module: Privacy-preserving financial benchmarking
- Status: **Tested**
- Notes: Synthetic peers (seed:benchmark-peers, refused in production) are flagged is_synthetic, compared only with demo organisations and labelled on the page.
- Evidence:
  - packages/accounting-engine/src/benchmark.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/benchmarking/benchmarking.service.ts
  - apps/web/src/app/orgs/[orgId]/benchmarking/page.tsx
  - packages/accounting-engine/test/benchmark.test.ts
  - apps/api/test/benchmarking.e2e.test.ts
  - apps/web/e2e/benchmarking-flow.test.mjs
  - docs/BENCHMARKING.md

### I18N-001 — Multi-language UI

- Module: Internationalization
- Status: **Implementing**
- Notes: Each person chooses the interface language (English or Hindi) on Account and preferences; the navigation, header, roles and the preferences page are translated; other pages are still in English and fall back to English text.
- Evidence:
  - packages/accounting-engine/src/locale.ts
  - packages/accounting-engine/test/locale.test.ts
  - apps/api/test/display-preferences.e2e.test.ts
  - apps/web/src/lib/i18n.tsx
  - apps/web/src/lib/format.ts
  - apps/web/src/components/preferences.tsx
  - apps/web/test/format.test.ts
  - apps/web/test/i18n.test.ts
  - apps/web/e2e/display-preferences-flow.test.mjs
  - docs/LANGUAGES_AND_FORMATS.md

### I18N-002 — Multi-currency accounting

- Module: Internationalization
- Status: **Implementing**
- Notes: Transaction currency and rate per journal line, functional currency per organisation, an exchange-rate table, period-end revaluation, and invoices, bills and payments in foreign currencies with realised gains and losses (AR-031). Bank accounts can be kept in another currency, with statements imported, matched and reconciled in it (BANK-012), and treasury shows cash by currency. Not done: rate feeds, multi-currency reporting.
- Evidence:
  - apps/api/test/ledger.e2e.test.ts › converts foreign-currency lines
  - packages/accounting-engine/src/fx.ts
  - packages/accounting-engine/test/fx.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/fx/fx.service.ts
  - apps/api/test/fx-revaluation.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/fx/page.tsx
  - apps/web/e2e/fx-revaluation-flow.test.mjs
  - docs/MULTI_CURRENCY.md
  - apps/api/test/fx-documents.e2e.test.ts
  - apps/web/e2e/fx-documents-flow.test.mjs

### I18N-003 — Regional number formats

- Module: Internationalization
- Status: **Tested**
- Notes: Each person chooses how numbers are shown: follow the currency (Indian grouping for INR), Indian, international, European or spaces. Exact decimal strings are formatted without floating point. Every amount shown through the shared Money/money formatter follows it.
- Evidence:
  - packages/accounting-engine/src/locale.ts
  - packages/accounting-engine/test/locale.test.ts
  - apps/api/test/display-preferences.e2e.test.ts
  - apps/web/src/lib/i18n.tsx
  - apps/web/src/lib/format.ts
  - apps/web/src/components/preferences.tsx
  - apps/web/test/format.test.ts
  - apps/web/test/i18n.test.ts
  - apps/web/e2e/display-preferences-flow.test.mjs
  - docs/LANGUAGES_AND_FORMATS.md

### I18N-004 — Regional date formats

- Module: Internationalization
- Status: **Tested**
- Notes: Each person chooses how dates are shown (06 Nov 2026, 06/11/2026, 11/06/2026 or 2026-11-06); month names follow the language. Invoice templates keep their own per-template date style for the printed document.
- Evidence:
  - apps/api/src/invoice-templates/invoice-templates.service.ts
  - apps/api/test/display-preferences.e2e.test.ts
  - apps/api/test/invoice-templates.e2e.test.ts
  - apps/web/e2e/display-preferences-flow.test.mjs
  - apps/web/e2e/invoice-templates-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/print/[documentId]/page.tsx
  - apps/web/src/app/orgs/[orgId]/settings/invoice-templates
  - apps/web/src/components/preferences.tsx
  - apps/web/src/lib/format.ts
  - apps/web/src/lib/i18n.tsx
  - apps/web/test/format.test.ts
  - apps/web/test/i18n.test.ts
  - docs/INVOICE_TEMPLATES.md
  - docs/LANGUAGES_AND_FORMATS.md
  - packages/accounting-engine/src/invoice-templates.ts
  - packages/accounting-engine/src/locale.ts
  - packages/accounting-engine/test/invoice-templates.test.ts
  - packages/accounting-engine/test/locale.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json

### I18N-005 — Country-specific tax configurations

- Module: Internationalization
- Status: **Tested**
- Notes: India has its full GST engine. UAE, UK, Singapore, Australia, Germany and Canada have starter modules whose standard national sales-tax rates can be added as ordinary tax rates posting to Output Tax Payable and Input Tax Receivable. The US and other countries are accounting only. No returns, schemes or rule checks outside India.
- Evidence:
  - packages/accounting-engine/src/countries.ts
  - packages/accounting-engine/test/countries.test.ts
  - apps/api/src/country-modules/country-modules.service.ts
  - apps/api/test/country-modules.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/settings/country-module/page.tsx
  - apps/web/e2e/country-modules-flow.test.mjs
  - docs/COUNTRY_MODULES.md

### I18N-006 — Country-specific invoice formats

- Module: Internationalization
- Status: **Tested**
- Notes: Invoice and credit note layouts from country presets: India GST tax invoice (CGST Rule 46 checks), UAE VAT (bilingual title), UK VAT, US, Singapore GST, Australia GST, EU VAT (Article 226 checks) and generic. Each preset sets the title, tax number label, columns, date and number style, paper size and the rules the designer warns about. Not built: Saudi ZATCA QR, Arabic right-to-left body text, legal review of each preset.
- Evidence:
  - packages/accounting-engine/src/invoice-templates.ts
  - packages/accounting-engine/test/invoice-templates.test.ts
  - apps/api/src/invoice-templates/invoice-templates.service.ts
  - apps/api/test/invoice-templates.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/settings/invoice-templates
  - apps/web/src/app/orgs/[orgId]/print/[documentId]/page.tsx
  - apps/web/e2e/invoice-templates-flow.test.mjs
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - docs/INVOICE_TEMPLATES.md

### I18N-007 — Local financial reporting

- Module: Internationalization
- Status: **Tested**
- Notes: Balance sheet and profit and loss in India Schedule III (Division I), UK Companies Act formats (FRS 102) and IFRS IAS 1 layouts, chosen by country, with the year before, the accounts behind each line, and accounts without a subtype flagged. Presentation only: no notes, cash flow statement, Ind AS (Division II), rounding to lakhs or crores, or MCA/Companies House filing.
- Evidence:
  - packages/accounting-engine/src/statutory.ts
  - packages/accounting-engine/test/statutory.test.ts
  - apps/api/src/reports/reports.service.ts
  - apps/api/test/statutory-statements.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/reports/statutory/page.tsx
  - apps/web/e2e/statutory-statements-flow.test.mjs
  - docs/LOCAL_FINANCIAL_REPORTING.md

### I18N-008 — Time-zone awareness

- Module: Internationalization
- Status: **Tested**
- Notes: Each organisation has a time zone (owners and admins set it, audited) and each person may choose their own; moments are shown in it. The organisation's business day follows its zone: today, due and overdue, alerts, tasks, the cash forecast, the close checklist, copilot and scheduled automations (with daylight saving). India time stays for e-way bills and the platform's own billing and usage months.
- Evidence:
  - packages/accounting-engine/src/locale.ts
  - packages/accounting-engine/test/locale.test.ts
  - apps/api/test/display-preferences.e2e.test.ts
  - apps/web/src/lib/i18n.tsx
  - apps/web/src/lib/format.ts
  - apps/web/src/components/preferences.tsx
  - apps/web/test/format.test.ts
  - apps/web/test/i18n.test.ts
  - apps/web/e2e/display-preferences-flow.test.mjs
  - docs/LANGUAGES_AND_FORMATS.md
  - apps/api/src/common/dates.ts
  - apps/api/test/business-day.e2e.test.ts
  - packages/accounting-engine/test/workflows.test.ts

### I18N-009 — Regional document templates

- Module: Internationalization
- Status: **Tested**
- Notes: Templates per organisation: five themes, eight palettes plus custom colours, fonts, editable and reorderable sections and columns, logos, and HTML templates with safe placeholders. Covers invoices and credit notes; quotes, statements, receipts and payslips do not use templates yet.
- Evidence:
  - packages/accounting-engine/src/invoice-templates.ts
  - packages/accounting-engine/test/invoice-templates.test.ts
  - apps/api/src/invoice-templates/invoice-templates.service.ts
  - apps/api/test/invoice-templates.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/settings/invoice-templates
  - apps/web/src/app/orgs/[orgId]/print/[documentId]/page.tsx
  - apps/web/e2e/invoice-templates-flow.test.mjs
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - docs/INVOICE_TEMPLATES.md

### I18N-010 — Configurable fiscal years

- Module: Internationalization
- Status: **Implemented**
- Evidence:
  - packages/accounting-engine/test/periods.test.ts
  - apps/web/src

### I18N-011 — Localization framework

- Module: Internationalization
- Status: **Tested**
- Notes: English text is the key; a catalogue per language maps it, and missing text falls back to English. Tests check that every navigation label is translated, that no two different labels share a translation and that placeholders are kept.
- Evidence:
  - packages/accounting-engine/src/locale.ts
  - packages/accounting-engine/test/locale.test.ts
  - apps/api/test/display-preferences.e2e.test.ts
  - apps/web/src/lib/i18n.tsx
  - apps/web/src/lib/format.ts
  - apps/web/src/components/preferences.tsx
  - apps/web/test/format.test.ts
  - apps/web/test/i18n.test.ts
  - apps/web/e2e/display-preferences-flow.test.mjs
  - docs/LANGUAGES_AND_FORMATS.md

### I18N-012 — Right-to-left layout support where needed

- Module: Internationalization
- Status: **Implementing**
- Notes: The page direction (dir) comes from the language's metadata, so a right-to-left language can be added; no right-to-left language is offered yet and layouts are not yet mirrored.
- Evidence:
  - packages/accounting-engine/src/locale.ts
  - packages/accounting-engine/test/locale.test.ts
  - apps/api/test/display-preferences.e2e.test.ts
  - apps/web/src/lib/i18n.tsx
  - apps/web/src/lib/format.ts
  - apps/web/src/components/preferences.tsx
  - apps/web/test/format.test.ts
  - apps/web/test/i18n.test.ts
  - apps/web/e2e/display-preferences-flow.test.mjs
  - docs/LANGUAGES_AND_FORMATS.md

### I18N-013 — English

- Module: Internationalization
- Status: **Tested**
- Notes: English is the default and the source text.
- Evidence:
  - packages/accounting-engine/src/locale.ts
  - packages/accounting-engine/test/locale.test.ts
  - apps/api/test/display-preferences.e2e.test.ts
  - apps/web/src/lib/i18n.tsx
  - apps/web/src/lib/format.ts
  - apps/web/src/components/preferences.tsx
  - apps/web/test/format.test.ts
  - apps/web/test/i18n.test.ts
  - apps/web/e2e/display-preferences-flow.test.mjs
  - docs/LANGUAGES_AND_FORMATS.md

### I18N-014 — Hindi

- Module: Internationalization
- Status: **Implementing**
- Notes: Hindi covers the navigation, header, roles, the preferences page, and now every page title and description, table heading, field label, button, dialog and card title that matches a catalogue entry (about 180 common words such as Status, Amount, Date, Save, Cancel). Text built with numbers or names ("New invoice", status badges, tabs) still falls back to English. Translations not yet reviewed by a professional translator.
- Evidence:
  - packages/accounting-engine/src/locale.ts
  - packages/accounting-engine/test/locale.test.ts
  - apps/api/test/display-preferences.e2e.test.ts
  - apps/web/src/lib/i18n.tsx
  - apps/web/src/lib/format.ts
  - apps/web/src/components/preferences.tsx
  - apps/web/test/format.test.ts
  - apps/web/test/i18n.test.ts
  - apps/web/e2e/display-preferences-flow.test.mjs
  - docs/LANGUAGES_AND_FORMATS.md
  - packages/ui/src/text.tsx

### I18N-015 — Architect for later support of additional languages

- Module: Internationalization
- Status: **Tested**
- Notes: A language is a catalogue in the web app plus its code in the engine's LANGUAGES list and the database check; formats and time zones are independent of language.
- Evidence:
  - packages/accounting-engine/src/locale.ts
  - packages/accounting-engine/test/locale.test.ts
  - apps/api/test/display-preferences.e2e.test.ts
  - apps/web/src/lib/i18n.tsx
  - apps/web/src/lib/format.ts
  - apps/web/src/components/preferences.tsx
  - apps/web/test/format.test.ts
  - apps/web/test/i18n.test.ts
  - apps/web/e2e/display-preferences-flow.test.mjs
  - docs/LANGUAGES_AND_FORMATS.md

### I18N-016 — Do not equate UI translation with legal or tax localization

- Module: Internationalization
- Status: **Implemented**
- Notes: Language and formats are display-only and stored per person; tax and legal behaviour follows the organisation's country and settings, never the interface language. Tax terms and return names stay as the law writes them in every language.
- Evidence:
  - packages/accounting-engine/src/locale.ts
  - packages/accounting-engine/test/locale.test.ts
  - apps/api/test/display-preferences.e2e.test.ts
  - apps/web/src/lib/i18n.tsx
  - apps/web/src/lib/format.ts
  - apps/web/src/components/preferences.tsx
  - apps/web/test/format.test.ts
  - apps/web/test/i18n.test.ts
  - apps/web/e2e/display-preferences-flow.test.mjs
  - docs/LANGUAGES_AND_FORMATS.md

### INTG-001 — Create a full integration platform

- Module: Integration marketplace
- Status: **Tested**
- Notes: Connected apps: catalogue, connections, sync, mapping, history, reconciliation.
- Evidence:
  - packages/accounting-engine/src/integration-platform.ts
  - packages/accounting-engine/test/integration-platform.test.ts
  - apps/api/src/integration-platform/integration-platform.service.ts
  - apps/api/src/integration-platform/sandbox-adapter.ts
  - apps/api/test/integration-platform.e2e.test.ts
  - apps/web/e2e/connected-apps-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/settings/connected-apps/page.tsx
  - docs/INTEGRATION_PLATFORM.md

### INTG-002 — Open banking providers

- Module: Integration marketplace
- Status: **Integration pending**
- Notes: Open banking through GoCardless Bank Account Data (UX-013); waits on provider credentials.
- Evidence:
  - packages/accounting-engine/src/bank-providers.ts
  - apps/api/src/bank-providers/gocardless-client.ts
  - apps/api/test/bank-providers.e2e.test.ts
  - docs/BANK_CONNECTIONS.md

### INTG-003 — Bank statement feeds

- Module: Integration marketplace
- Status: **Tested**
- Notes: Bank statement feeds (BANK-004): token-authenticated feed API and deliveries.
- Evidence:
  - packages/accounting-engine/src/bank-feeds.ts
  - apps/api/src/bank-feeds/bank-feeds.service.ts
  - apps/api/test/bank-feeds.e2e.test.ts
  - docs/BANK_FEEDS.md

### INTG-004 — Payment initiation providers

- Module: Integration marketplace
- Status: **Integration pending**
- Notes: In the connector catalogue with scopes and the sandbox adapter (mapping, sync, reconciliation work end to end). A live connection stores its sealed credential; the provider's own API client waits on credentials for its sandbox (409 LIVE_SYNC_PENDING).
- Evidence:
  - packages/accounting-engine/src/integration-platform.ts
  - packages/accounting-engine/test/integration-platform.test.ts
  - apps/api/src/integration-platform/integration-platform.service.ts
  - apps/api/src/integration-platform/sandbox-adapter.ts
  - apps/api/test/integration-platform.e2e.test.ts
  - apps/web/e2e/connected-apps-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/settings/connected-apps/page.tsx
  - docs/INTEGRATION_PLATFORM.md

### INTG-006 — Banking reconciliation

- Module: Integration marketplace
- Status: **Tested**
- Notes: Bank reconciliation of imported and fed lines (banking module, BANK-020 exceptions).
- Evidence:
  - apps/api/test/banking.e2e.test.ts
  - apps/api/test/reconciliation-exceptions.e2e.test.ts

### INTG-007 — Stripe

- Module: Integration marketplace
- Status: **Integration pending**
- Notes: Stripe Checkout Sessions and webhooks, set up in Platform admin → Payments. Tested against a local stand-in of the API; needs a check with real Stripe test keys.
- Evidence:
  - packages/accounting-engine/src/subscription-billing.ts
  - packages/accounting-engine/test/subscription-billing.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/billing/payments/subscription-payments.service.ts
  - apps/api/src/billing/payments/gateways.ts
  - apps/api/src/billing/payments/renewals-runner.service.ts
  - apps/api/test/subscription-payments.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/settings/subscription/page.tsx
  - apps/web/src/app/admin/payments/page.tsx
  - apps/web/src/app/admin/invoices/page.tsx
  - apps/web/e2e/subscription-payments-flow.test.mjs
  - docs/SUBSCRIPTION_PAYMENTS.md

### INTG-008 — PayPal

- Module: Integration marketplace
- Status: **Integration pending**
- Notes: In the connector catalogue with scopes and the sandbox adapter (mapping, sync, reconciliation work end to end). A live connection stores its sealed credential; the provider's own API client waits on credentials for its sandbox (409 LIVE_SYNC_PENDING).
- Evidence:
  - packages/accounting-engine/src/integration-platform.ts
  - packages/accounting-engine/test/integration-platform.test.ts
  - apps/api/src/integration-platform/integration-platform.service.ts
  - apps/api/src/integration-platform/sandbox-adapter.ts
  - apps/api/test/integration-platform.e2e.test.ts
  - apps/web/e2e/connected-apps-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/settings/connected-apps/page.tsx
  - docs/INTEGRATION_PLATFORM.md

### INTG-009 — Razorpay

- Module: Integration marketplace
- Status: **Integration pending**
- Notes: Razorpay Payment Links and webhooks, set up in Platform admin → Payments. Tested against a local stand-in of the API; needs a check with real Razorpay test keys.
- Evidence:
  - packages/accounting-engine/src/subscription-billing.ts
  - packages/accounting-engine/test/subscription-billing.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/billing/payments/subscription-payments.service.ts
  - apps/api/src/billing/payments/gateways.ts
  - apps/api/src/billing/payments/renewals-runner.service.ts
  - apps/api/test/subscription-payments.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/settings/subscription/page.tsx
  - apps/web/src/app/admin/payments/page.tsx
  - apps/web/src/app/admin/invoices/page.tsx
  - apps/web/e2e/subscription-payments-flow.test.mjs
  - docs/SUBSCRIPTION_PAYMENTS.md

### INTG-010 — Adyen

- Module: Integration marketplace
- Status: **Integration pending**
- Notes: In the connector catalogue with scopes and the sandbox adapter (mapping, sync, reconciliation work end to end). A live connection stores its sealed credential; the provider's own API client waits on credentials for its sandbox (409 LIVE_SYNC_PENDING).
- Evidence:
  - packages/accounting-engine/src/integration-platform.ts
  - packages/accounting-engine/test/integration-platform.test.ts
  - apps/api/src/integration-platform/integration-platform.service.ts
  - apps/api/src/integration-platform/sandbox-adapter.ts
  - apps/api/test/integration-platform.e2e.test.ts
  - apps/web/e2e/connected-apps-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/settings/connected-apps/page.tsx
  - docs/INTEGRATION_PLATFORM.md

### INTG-011 — Supported local payment gateways

- Module: Integration marketplace
- Status: **Integration pending**
- Notes: In the connector catalogue with scopes and the sandbox adapter (mapping, sync, reconciliation work end to end). A live connection stores its sealed credential; the provider's own API client waits on credentials for its sandbox (409 LIVE_SYNC_PENDING).
- Evidence:
  - packages/accounting-engine/src/integration-platform.ts
  - packages/accounting-engine/test/integration-platform.test.ts
  - apps/api/src/integration-platform/integration-platform.service.ts
  - apps/api/src/integration-platform/sandbox-adapter.ts
  - apps/api/test/integration-platform.e2e.test.ts
  - apps/web/e2e/connected-apps-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/settings/connected-apps/page.tsx
  - docs/INTEGRATION_PLATFORM.md

### INTG-012 — QuickBooks

- Module: Integration marketplace
- Status: **Integration pending**
- Notes: In the connector catalogue with scopes and the sandbox adapter (mapping, sync, reconciliation work end to end). A live connection stores its sealed credential; the provider's own API client waits on credentials for its sandbox (409 LIVE_SYNC_PENDING).
- Evidence:
  - packages/accounting-engine/src/integration-platform.ts
  - packages/accounting-engine/test/integration-platform.test.ts
  - apps/api/src/integration-platform/integration-platform.service.ts
  - apps/api/src/integration-platform/sandbox-adapter.ts
  - apps/api/test/integration-platform.e2e.test.ts
  - apps/web/e2e/connected-apps-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/settings/connected-apps/page.tsx
  - docs/INTEGRATION_PLATFORM.md

### INTG-013 — Xero

- Module: Integration marketplace
- Status: **Integration pending**
- Notes: In the connector catalogue with scopes and the sandbox adapter (mapping, sync, reconciliation work end to end). A live connection stores its sealed credential; the provider's own API client waits on credentials for its sandbox (409 LIVE_SYNC_PENDING).
- Evidence:
  - packages/accounting-engine/src/integration-platform.ts
  - packages/accounting-engine/test/integration-platform.test.ts
  - apps/api/src/integration-platform/integration-platform.service.ts
  - apps/api/src/integration-platform/sandbox-adapter.ts
  - apps/api/test/integration-platform.e2e.test.ts
  - apps/web/e2e/connected-apps-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/settings/connected-apps/page.tsx
  - docs/INTEGRATION_PLATFORM.md

### INTG-014 — Zoho Books

- Module: Integration marketplace
- Status: **Integration pending**
- Notes: In the connector catalogue with scopes and the sandbox adapter (mapping, sync, reconciliation work end to end). A live connection stores its sealed credential; the provider's own API client waits on credentials for its sandbox (409 LIVE_SYNC_PENDING).
- Evidence:
  - packages/accounting-engine/src/integration-platform.ts
  - packages/accounting-engine/test/integration-platform.test.ts
  - apps/api/src/integration-platform/integration-platform.service.ts
  - apps/api/src/integration-platform/sandbox-adapter.ts
  - apps/api/test/integration-platform.e2e.test.ts
  - apps/web/e2e/connected-apps-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/settings/connected-apps/page.tsx
  - docs/INTEGRATION_PLATFORM.md

### INTG-015 — Tally-compatible imports

- Module: Integration marketplace
- Status: **Tested**
- Notes: Tally's own XML exports (UTF-16 or UTF-8) go straight into a data migration: ledger masters as opening or closing trial balances, vouchers as journals. Cancelled, deleted and optional vouchers are left out and listed. Stock items, cost centres and bill-wise details are not brought in.
- Evidence:
  - packages/accounting-engine/src/tally-xml.ts
  - apps/api/src/data-migration/data-migration.service.ts
  - apps/web/src/app/orgs/[orgId]/migrations/[migrationId]/page.tsx
  - packages/accounting-engine/test/tally-xml.test.ts
  - apps/api/test/tally-xml-import.e2e.test.ts
  - apps/web/e2e/tally-xml-import-flow.test.mjs
  - docs/DATA_MIGRATION.md

### INTG-016 — NetSuite

- Module: Integration marketplace
- Status: **Integration pending**
- Notes: In the connector catalogue with scopes and the sandbox adapter (mapping, sync, reconciliation work end to end). A live connection stores its sealed credential; the provider's own API client waits on credentials for its sandbox (409 LIVE_SYNC_PENDING).
- Evidence:
  - packages/accounting-engine/src/integration-platform.ts
  - packages/accounting-engine/test/integration-platform.test.ts
  - apps/api/src/integration-platform/integration-platform.service.ts
  - apps/api/src/integration-platform/sandbox-adapter.ts
  - apps/api/test/integration-platform.e2e.test.ts
  - apps/web/e2e/connected-apps-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/settings/connected-apps/page.tsx
  - docs/INTEGRATION_PLATFORM.md

### INTG-017 — Dynamics 365

- Module: Integration marketplace
- Status: **Integration pending**
- Notes: In the connector catalogue with scopes and the sandbox adapter (mapping, sync, reconciliation work end to end). A live connection stores its sealed credential; the provider's own API client waits on credentials for its sandbox (409 LIVE_SYNC_PENDING).
- Evidence:
  - packages/accounting-engine/src/integration-platform.ts
  - packages/accounting-engine/test/integration-platform.test.ts
  - apps/api/src/integration-platform/integration-platform.service.ts
  - apps/api/src/integration-platform/sandbox-adapter.ts
  - apps/api/test/integration-platform.e2e.test.ts
  - apps/web/e2e/connected-apps-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/settings/connected-apps/page.tsx
  - docs/INTEGRATION_PLATFORM.md

### INTG-018 — Other supported financial systems

- Module: Integration marketplace
- Status: **Integration pending**
- Notes: In the connector catalogue with scopes and the sandbox adapter (mapping, sync, reconciliation work end to end). A live connection stores its sealed credential; the provider's own API client waits on credentials for its sandbox (409 LIVE_SYNC_PENDING).
- Evidence:
  - packages/accounting-engine/src/integration-platform.ts
  - packages/accounting-engine/test/integration-platform.test.ts
  - apps/api/src/integration-platform/integration-platform.service.ts
  - apps/api/src/integration-platform/sandbox-adapter.ts
  - apps/api/test/integration-platform.e2e.test.ts
  - apps/web/e2e/connected-apps-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/settings/connected-apps/page.tsx
  - docs/INTEGRATION_PLATFORM.md

### INTG-019 — Salesforce

- Module: Integration marketplace
- Status: **Integration pending**
- Notes: In the connector catalogue with scopes and the sandbox adapter (mapping, sync, reconciliation work end to end). A live connection stores its sealed credential; the provider's own API client waits on credentials for its sandbox (409 LIVE_SYNC_PENDING).
- Evidence:
  - packages/accounting-engine/src/integration-platform.ts
  - packages/accounting-engine/test/integration-platform.test.ts
  - apps/api/src/integration-platform/integration-platform.service.ts
  - apps/api/src/integration-platform/sandbox-adapter.ts
  - apps/api/test/integration-platform.e2e.test.ts
  - apps/web/e2e/connected-apps-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/settings/connected-apps/page.tsx
  - docs/INTEGRATION_PLATFORM.md

### INTG-020 — HubSpot

- Module: Integration marketplace
- Status: **Integration pending**
- Notes: In the connector catalogue with scopes and the sandbox adapter (mapping, sync, reconciliation work end to end). A live connection stores its sealed credential; the provider's own API client waits on credentials for its sandbox (409 LIVE_SYNC_PENDING).
- Evidence:
  - packages/accounting-engine/src/integration-platform.ts
  - packages/accounting-engine/test/integration-platform.test.ts
  - apps/api/src/integration-platform/integration-platform.service.ts
  - apps/api/src/integration-platform/sandbox-adapter.ts
  - apps/api/test/integration-platform.e2e.test.ts
  - apps/web/e2e/connected-apps-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/settings/connected-apps/page.tsx
  - docs/INTEGRATION_PLATFORM.md

### INTG-021 — Shopify

- Module: Integration marketplace
- Status: **Integration pending**
- Notes: In the connector catalogue with scopes and the sandbox adapter (mapping, sync, reconciliation work end to end). A live connection stores its sealed credential; the provider's own API client waits on credentials for its sandbox (409 LIVE_SYNC_PENDING).
- Evidence:
  - packages/accounting-engine/src/integration-platform.ts
  - packages/accounting-engine/test/integration-platform.test.ts
  - apps/api/src/integration-platform/integration-platform.service.ts
  - apps/api/src/integration-platform/sandbox-adapter.ts
  - apps/api/test/integration-platform.e2e.test.ts
  - apps/web/e2e/connected-apps-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/settings/connected-apps/page.tsx
  - docs/INTEGRATION_PLATFORM.md

### INTG-022 — WooCommerce

- Module: Integration marketplace
- Status: **Integration pending**
- Notes: In the connector catalogue with scopes and the sandbox adapter (mapping, sync, reconciliation work end to end). A live connection stores its sealed credential; the provider's own API client waits on credentials for its sandbox (409 LIVE_SYNC_PENDING).
- Evidence:
  - packages/accounting-engine/src/integration-platform.ts
  - packages/accounting-engine/test/integration-platform.test.ts
  - apps/api/src/integration-platform/integration-platform.service.ts
  - apps/api/src/integration-platform/sandbox-adapter.ts
  - apps/api/test/integration-platform.e2e.test.ts
  - apps/web/e2e/connected-apps-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/settings/connected-apps/page.tsx
  - docs/INTEGRATION_PLATFORM.md

### INTG-023 — HRMS platforms

- Module: Integration marketplace
- Status: **Integration pending**
- Notes: In the connector catalogue with scopes and the sandbox adapter (mapping, sync, reconciliation work end to end). A live connection stores its sealed credential; the provider's own API client waits on credentials for its sandbox (409 LIVE_SYNC_PENDING).
- Evidence:
  - packages/accounting-engine/src/integration-platform.ts
  - packages/accounting-engine/test/integration-platform.test.ts
  - apps/api/src/integration-platform/integration-platform.service.ts
  - apps/api/src/integration-platform/sandbox-adapter.ts
  - apps/api/test/integration-platform.e2e.test.ts
  - apps/web/e2e/connected-apps-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/settings/connected-apps/page.tsx
  - docs/INTEGRATION_PLATFORM.md

### INTG-024 — Payroll platforms

- Module: Integration marketplace
- Status: **Integration pending**
- Notes: In the connector catalogue with scopes and the sandbox adapter (mapping, sync, reconciliation work end to end). A live connection stores its sealed credential; the provider's own API client waits on credentials for its sandbox (409 LIVE_SYNC_PENDING).
- Evidence:
  - packages/accounting-engine/src/integration-platform.ts
  - packages/accounting-engine/test/integration-platform.test.ts
  - apps/api/src/integration-platform/integration-platform.service.ts
  - apps/api/src/integration-platform/sandbox-adapter.ts
  - apps/api/test/integration-platform.e2e.test.ts
  - apps/web/e2e/connected-apps-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/settings/connected-apps/page.tsx
  - docs/INTEGRATION_PLATFORM.md

### INTG-025 — CRM platforms

- Module: Integration marketplace
- Status: **Implementing**
- Notes: Any CRM platform can connect through the generic CRM API (API keys) and CRM webhooks. Ready-made connectors for named platforms (Salesforce, HubSpot, Zoho) that map their objects automatically are not built.
- Evidence:
  - apps/api/src/crm-api/crm-api.controller.ts
  - apps/api/src/crm-api/crm-webhooks.service.ts
  - apps/web/src/components/crm-connection/crm-connection.tsx
  - docs/CRM_EXTERNAL_API.md

### INTG-026 — Procurement platforms

- Module: Integration marketplace
- Status: **Integration pending**
- Notes: In the connector catalogue with scopes and the sandbox adapter (mapping, sync, reconciliation work end to end). A live connection stores its sealed credential; the provider's own API client waits on credentials for its sandbox (409 LIVE_SYNC_PENDING).
- Evidence:
  - packages/accounting-engine/src/integration-platform.ts
  - packages/accounting-engine/test/integration-platform.test.ts
  - apps/api/src/integration-platform/integration-platform.service.ts
  - apps/api/src/integration-platform/sandbox-adapter.ts
  - apps/api/test/integration-platform.e2e.test.ts
  - apps/web/e2e/connected-apps-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/settings/connected-apps/page.tsx
  - docs/INTEGRATION_PLATFORM.md

### INTG-027 — Project management systems

- Module: Integration marketplace
- Status: **Integration pending**
- Notes: In the connector catalogue with scopes and the sandbox adapter (mapping, sync, reconciliation work end to end). A live connection stores its sealed credential; the provider's own API client waits on credentials for its sandbox (409 LIVE_SYNC_PENDING).
- Evidence:
  - packages/accounting-engine/src/integration-platform.ts
  - packages/accounting-engine/test/integration-platform.test.ts
  - apps/api/src/integration-platform/integration-platform.service.ts
  - apps/api/src/integration-platform/sandbox-adapter.ts
  - apps/api/test/integration-platform.e2e.test.ts
  - apps/web/e2e/connected-apps-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/settings/connected-apps/page.tsx
  - docs/INTEGRATION_PLATFORM.md

### INTG-028 — Microsoft 365

- Module: Integration marketplace
- Status: **Integration pending**
- Notes: In the connector catalogue with scopes and the sandbox adapter (mapping, sync, reconciliation work end to end). A live connection stores its sealed credential; the provider's own API client waits on credentials for its sandbox (409 LIVE_SYNC_PENDING).
- Evidence:
  - packages/accounting-engine/src/integration-platform.ts
  - packages/accounting-engine/test/integration-platform.test.ts
  - apps/api/src/integration-platform/integration-platform.service.ts
  - apps/api/src/integration-platform/sandbox-adapter.ts
  - apps/api/test/integration-platform.e2e.test.ts
  - apps/web/e2e/connected-apps-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/settings/connected-apps/page.tsx
  - docs/INTEGRATION_PLATFORM.md

### INTG-029 — Google Workspace

- Module: Integration marketplace
- Status: **Integration pending**
- Notes: In the connector catalogue with scopes and the sandbox adapter (mapping, sync, reconciliation work end to end). A live connection stores its sealed credential; the provider's own API client waits on credentials for its sandbox (409 LIVE_SYNC_PENDING).
- Evidence:
  - packages/accounting-engine/src/integration-platform.ts
  - packages/accounting-engine/test/integration-platform.test.ts
  - apps/api/src/integration-platform/integration-platform.service.ts
  - apps/api/src/integration-platform/sandbox-adapter.ts
  - apps/api/test/integration-platform.e2e.test.ts
  - apps/web/e2e/connected-apps-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/settings/connected-apps/page.tsx
  - docs/INTEGRATION_PLATFORM.md

### INTG-030 — Slack

- Module: Integration marketplace
- Status: **Integration pending**
- Notes: In the connector catalogue with scopes and the sandbox adapter (mapping, sync, reconciliation work end to end). A live connection stores its sealed credential; the provider's own API client waits on credentials for its sandbox (409 LIVE_SYNC_PENDING).
- Evidence:
  - packages/accounting-engine/src/integration-platform.ts
  - packages/accounting-engine/test/integration-platform.test.ts
  - apps/api/src/integration-platform/integration-platform.service.ts
  - apps/api/src/integration-platform/sandbox-adapter.ts
  - apps/api/test/integration-platform.e2e.test.ts
  - apps/web/e2e/connected-apps-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/settings/connected-apps/page.tsx
  - docs/INTEGRATION_PLATFORM.md

### INTG-031 — Microsoft Teams

- Module: Integration marketplace
- Status: **Integration pending**
- Notes: In the connector catalogue with scopes and the sandbox adapter (mapping, sync, reconciliation work end to end). A live connection stores its sealed credential; the provider's own API client waits on credentials for its sandbox (409 LIVE_SYNC_PENDING).
- Evidence:
  - packages/accounting-engine/src/integration-platform.ts
  - packages/accounting-engine/test/integration-platform.test.ts
  - apps/api/src/integration-platform/integration-platform.service.ts
  - apps/api/src/integration-platform/sandbox-adapter.ts
  - apps/api/test/integration-platform.e2e.test.ts
  - apps/web/e2e/connected-apps-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/settings/connected-apps/page.tsx
  - docs/INTEGRATION_PLATFORM.md

### INTG-032 — Email providers

- Module: Integration marketplace
- Status: **Integration pending**
- Notes: Each organisation sets up its own SMTP server (any provider offering SMTP) in Settings → Integrations, with a test that signs in and sends an email. Tested against a local SMTP server; waiting on a check with a real provider.
- Evidence:
  - apps/api/src/integrations/integrations.service.ts
  - apps/api/src/integrations/secret-box.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/web/src/app/orgs/[orgId]/settings/integrations/page.tsx
  - apps/api/test/integrations.e2e.test.ts
  - apps/web/e2e/integrations-flow.test.mjs
  - docs/INTEGRATIONS.md

### INTG-033 — Cloud document storage

- Module: Integration marketplace
- Status: **Integration pending**
- Notes: In the connector catalogue with scopes and the sandbox adapter (mapping, sync, reconciliation work end to end). A live connection stores its sealed credential; the provider's own API client waits on credentials for its sandbox (409 LIVE_SYNC_PENDING).
- Evidence:
  - packages/accounting-engine/src/integration-platform.ts
  - packages/accounting-engine/test/integration-platform.test.ts
  - apps/api/src/integration-platform/integration-platform.service.ts
  - apps/api/src/integration-platform/sandbox-adapter.ts
  - apps/api/test/integration-platform.e2e.test.ts
  - apps/web/e2e/connected-apps-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/settings/connected-apps/page.tsx
  - docs/INTEGRATION_PLATFORM.md

### INTG-034 — Claude

- Module: Integration marketplace
- Status: **Integration pending**
- Notes: Each organisation adds its own Claude API key and model in Settings → Integrations; all four AI agents use it. Tested through the official SDK against a local stand-in; waiting on a check with a live key.
- Evidence:
  - apps/api/src/integrations/integrations.service.ts
  - apps/api/src/integrations/secret-box.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/web/src/app/orgs/[orgId]/settings/integrations/page.tsx
  - apps/api/test/integrations.e2e.test.ts
  - apps/web/e2e/integrations-flow.test.mjs
  - docs/INTEGRATIONS.md

### INTG-035 — OpenAI

- Module: Integration marketplace
- Status: **Integration pending**
- Notes: In the connector catalogue with scopes and the sandbox adapter (mapping, sync, reconciliation work end to end). A live connection stores its sealed credential; the provider's own API client waits on credentials for its sandbox (409 LIVE_SYNC_PENDING).
- Evidence:
  - packages/accounting-engine/src/integration-platform.ts
  - packages/accounting-engine/test/integration-platform.test.ts
  - apps/api/src/integration-platform/integration-platform.service.ts
  - apps/api/src/integration-platform/sandbox-adapter.ts
  - apps/api/test/integration-platform.e2e.test.ts
  - apps/web/e2e/connected-apps-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/settings/connected-apps/page.tsx
  - docs/INTEGRATION_PLATFORM.md

### INTG-036 — Gemini

- Module: Integration marketplace
- Status: **Integration pending**
- Notes: In the connector catalogue with scopes and the sandbox adapter (mapping, sync, reconciliation work end to end). A live connection stores its sealed credential; the provider's own API client waits on credentials for its sandbox (409 LIVE_SYNC_PENDING).
- Evidence:
  - packages/accounting-engine/src/integration-platform.ts
  - packages/accounting-engine/test/integration-platform.test.ts
  - apps/api/src/integration-platform/integration-platform.service.ts
  - apps/api/src/integration-platform/sandbox-adapter.ts
  - apps/api/test/integration-platform.e2e.test.ts
  - apps/web/e2e/connected-apps-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/settings/connected-apps/page.tsx
  - docs/INTEGRATION_PLATFORM.md

### INTG-037 — Approved enterprise AI services

- Module: Integration marketplace
- Status: **Integration pending**
- Notes: In the connector catalogue with scopes and the sandbox adapter (mapping, sync, reconciliation work end to end). A live connection stores its sealed credential; the provider's own API client waits on credentials for its sandbox (409 LIVE_SYNC_PENDING).
- Evidence:
  - packages/accounting-engine/src/integration-platform.ts
  - packages/accounting-engine/test/integration-platform.test.ts
  - apps/api/src/integration-platform/integration-platform.service.ts
  - apps/api/src/integration-platform/sandbox-adapter.ts
  - apps/api/test/integration-platform.e2e.test.ts
  - apps/web/e2e/connected-apps-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/settings/connected-apps/page.tsx
  - docs/INTEGRATION_PLATFORM.md

### INTG-038 — Authentication

- Module: Integration marketplace
- Status: **Tested**
- Notes: Live credentials (API key or OAuth access token) sealed AES-256-GCM, last four shown, audited without value. Per-provider OAuth redirect flows arrive with each live client.
- Evidence:
  - packages/accounting-engine/src/integration-platform.ts
  - packages/accounting-engine/test/integration-platform.test.ts
  - apps/api/src/integration-platform/integration-platform.service.ts
  - apps/api/src/integration-platform/sandbox-adapter.ts
  - apps/api/test/integration-platform.e2e.test.ts
  - apps/web/e2e/connected-apps-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/settings/connected-apps/page.tsx
  - docs/INTEGRATION_PLATFORM.md

### INTG-039 — Scope-based permissions

- Module: Integration marketplace
- Status: **Tested**
- Notes: Scopes granted per connection from the connector's list; sync needs <entity>:read, else 403 SCOPE_MISSING.
- Evidence:
  - packages/accounting-engine/src/integration-platform.ts
  - packages/accounting-engine/test/integration-platform.test.ts
  - apps/api/src/integration-platform/integration-platform.service.ts
  - apps/api/src/integration-platform/sandbox-adapter.ts
  - apps/api/test/integration-platform.e2e.test.ts
  - apps/web/e2e/connected-apps-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/settings/connected-apps/page.tsx
  - docs/INTEGRATION_PLATFORM.md

### INTG-040 — Connection status

- Module: Integration marketplace
- Status: **Tested**
- Notes: For AI and email: which settings are in use (the organisation’s, the server’s fallback, or none) and the last test result with its message, time and who ran it.
- Evidence:
  - apps/api/src/integrations/integrations.service.ts
  - apps/api/src/integrations/secret-box.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/web/src/app/orgs/[orgId]/settings/integrations/page.tsx
  - apps/api/test/integrations.e2e.test.ts
  - apps/web/e2e/integrations-flow.test.mjs
  - docs/INTEGRATIONS.md

### INTG-041 — Data mapping

- Module: Integration marketplace
- Status: **Tested**
- Notes: Dot-path field mapping with clean-up onto contact fields; name required.
- Evidence:
  - packages/accounting-engine/src/integration-platform.ts
  - packages/accounting-engine/test/integration-platform.test.ts
  - apps/api/src/integration-platform/integration-platform.service.ts
  - apps/api/src/integration-platform/sandbox-adapter.ts
  - apps/api/test/integration-platform.e2e.test.ts
  - apps/web/e2e/connected-apps-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/settings/connected-apps/page.tsx
  - docs/INTEGRATION_PLATFORM.md

### INTG-042 — Sync history

- Module: Integration marketplace
- Status: **Tested**
- Notes: integration_sync_runs keeps attempts, counts and per-record errors.
- Evidence:
  - packages/accounting-engine/src/integration-platform.ts
  - packages/accounting-engine/test/integration-platform.test.ts
  - apps/api/src/integration-platform/integration-platform.service.ts
  - apps/api/src/integration-platform/sandbox-adapter.ts
  - apps/api/test/integration-platform.e2e.test.ts
  - apps/web/e2e/connected-apps-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/settings/connected-apps/page.tsx
  - docs/INTEGRATION_PLATFORM.md

### INTG-043 — Retry logic

- Module: Integration marketplace
- Status: **Tested**
- Notes: Rate limit and outage retried up to 3 more times (1,2,4s or Retry-After, max 60).
- Evidence:
  - packages/accounting-engine/src/integration-platform.ts
  - packages/accounting-engine/test/integration-platform.test.ts
  - apps/api/src/integration-platform/integration-platform.service.ts
  - apps/api/src/integration-platform/sandbox-adapter.ts
  - apps/api/test/integration-platform.e2e.test.ts
  - apps/web/e2e/connected-apps-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/settings/connected-apps/page.tsx
  - docs/INTEGRATION_PLATFORM.md

### INTG-044 — Rate-limit handling

- Module: Integration marketplace
- Status: **Tested**
- Notes: Per-connection requests a minute (<= provider limit); 429 SYNC_RATE_LIMITED with wait.
- Evidence:
  - packages/accounting-engine/src/integration-platform.ts
  - packages/accounting-engine/test/integration-platform.test.ts
  - apps/api/src/integration-platform/integration-platform.service.ts
  - apps/api/src/integration-platform/sandbox-adapter.ts
  - apps/api/test/integration-platform.e2e.test.ts
  - apps/web/e2e/connected-apps-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/settings/connected-apps/page.tsx
  - docs/INTEGRATION_PLATFORM.md

### INTG-045 — Error handling

- Module: Integration marketplace
- Status: **Tested**
- Notes: Errors classed AUTH/PERMISSION/RATE_LIMIT/TRANSIENT/VALIDATION/PERMANENT; per-record failures do not stop the run.
- Evidence:
  - packages/accounting-engine/src/integration-platform.ts
  - packages/accounting-engine/test/integration-platform.test.ts
  - apps/api/src/integration-platform/integration-platform.service.ts
  - apps/api/src/integration-platform/sandbox-adapter.ts
  - apps/api/test/integration-platform.e2e.test.ts
  - apps/web/e2e/connected-apps-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/settings/connected-apps/page.tsx
  - docs/INTEGRATION_PLATFORM.md

### INTG-046 — Reconciliation

- Module: Integration marketplace
- Status: **Tested**
- Notes: Provider records vs imported contacts: matched, changed either side, not imported, removed.
- Evidence:
  - packages/accounting-engine/src/integration-platform.ts
  - packages/accounting-engine/test/integration-platform.test.ts
  - apps/api/src/integration-platform/integration-platform.service.ts
  - apps/api/src/integration-platform/sandbox-adapter.ts
  - apps/api/test/integration-platform.e2e.test.ts
  - apps/web/e2e/connected-apps-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/settings/connected-apps/page.tsx
  - docs/INTEGRATION_PLATFORM.md

### INTG-047 — Audit logs

- Module: Integration marketplace
- Status: **Tested**
- Notes: Creating, changing, testing and removing an integration are audited; secrets are never written to the audit trail, only whether they changed and their last four characters.
- Evidence:
  - apps/api/src/integrations/integrations.service.ts
  - apps/api/src/integrations/secret-box.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/web/src/app/orgs/[orgId]/settings/integrations/page.tsx
  - apps/api/test/integrations.e2e.test.ts
  - apps/web/e2e/integrations-flow.test.mjs
  - docs/INTEGRATIONS.md

### INTG-048 — Disconnect controls

- Module: Integration marketplace
- Status: **Tested**
- Notes: Each integration can be switched off (kept) or removed; the features then fall back to the server’s settings or say they are not set up.
- Evidence:
  - apps/api/src/integrations/integrations.service.ts
  - apps/api/src/integrations/secret-box.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/web/src/app/orgs/[orgId]/settings/integrations/page.tsx
  - apps/api/test/integrations.e2e.test.ts
  - apps/web/e2e/integrations-flow.test.mjs
  - docs/INTEGRATIONS.md

### INTG-049 — Use sandbox adapters where live provider credentials are unavailable

- Module: Integration marketplace
- Status: **Tested**
- Notes: Sandbox adapter for every connector with tools to change/remove records and simulate failures.
- Evidence:
  - packages/accounting-engine/src/integration-platform.ts
  - packages/accounting-engine/test/integration-platform.test.ts
  - apps/api/src/integration-platform/integration-platform.service.ts
  - apps/api/src/integration-platform/sandbox-adapter.ts
  - apps/api/test/integration-platform.e2e.test.ts
  - apps/web/e2e/connected-apps-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/settings/connected-apps/page.tsx
  - docs/INTEGRATION_PLATFORM.md

### INTG-050 — Never claim an integration is live merely because its interface exists

- Module: Integration marketplace
- Status: **Tested**
- Notes: The page shows "Not tested", "Working" or "Failed" from a real test, never "connected" just because settings were saved; the registry keeps Claude and email at Integration pending until checked with live credentials.
- Evidence:
  - apps/api/src/integrations/integrations.service.ts
  - apps/api/src/integrations/secret-box.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/web/src/app/orgs/[orgId]/settings/integrations/page.tsx
  - apps/api/test/integrations.e2e.test.ts
  - apps/web/e2e/integrations-flow.test.mjs
  - docs/INTEGRATIONS.md

### SEC-001 — Multi-tenant isolation

- Module: Security and enterprise governance
- Status: **Tested**
- Notes: Application-level scoping on every query, plus a second layer in the data layer: tenant policies on every tenant collection that keep organisations apart even when a service forgets its org filter (tested by bypassing the application filters).
- Evidence:
  - apps/api/test/auth-tenancy.e2e.test.ts › tenant isolation
  - Composite (id, org_id) foreign keys in schema
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/test/tenant-isolation.e2e.test.ts

### SEC-002 — Organization-level access controls

- Module: Security and enterprise governance
- Status: **Tested**
- Evidence:
  - apps/api/test/auth-tenancy.e2e.test.ts › roles and permissions

### SEC-003 — Role-based access control

- Module: Security and enterprise governance
- Status: **Tested**
- Notes: Fixed roles: OWNER, ADMIN, ACCOUNTANT, APPROVER, VIEWER. Custom roles not done.
- Evidence:
  - packages/security/test/security.test.ts
  - apps/api/test/auth-tenancy.e2e.test.ts › roles and permissions

### SEC-004 — Attribute-based access control where appropriate

- Module: Security and enterprise governance
- Status: **Tested**
- Notes: Access rules bind roles or named people to networks (IPv4/IPv6 CIDR), days and hours in the organisation's time zone, for all requests or changes only, checked in the auth guard after the role. Owners are never bound; a rule that would refuse its author is refused; changes audited; the organisation list explains a refusal.
- Evidence:
  - apps/api/src/security/access-rules.service.ts
  - apps/api/src/auth/guards.ts
  - apps/api/src/db/collections/security.ts
  - apps/web/src/app/orgs/[orgId]/settings/access-rules/page.tsx
  - apps/api/test/access-rules.e2e.test.ts
  - apps/web/e2e/access-rules-flow.test.mjs
  - docs/SECURITY.md

### SEC-005 — MFA

- Module: Security and enterprise governance
- Status: **Tested**
- Notes: Authenticator-app codes (TOTP) and ten single-use recovery codes; an organisation can require it for every member. SMS and email codes are not offered.
- Evidence:
  - packages/security/src/totp.ts (RFC 6238 TOTP, recovery codes) + test/totp.test.ts
  - apps/api/src/auth/mfa.service.ts, MongoDB collections user_mfa and mfa_challenges
  - POST /v1/auth/login → mfaRequired; POST /v1/auth/login/code; /v1/auth/mfa, /mfa/setup, /mfa/confirm, /mfa/recovery-codes, /mfa/disable
  - apps/api/test/two-step-sign-in.e2e.test.ts
  - apps/web/src/components/two-step-sign-in.tsx (Account and preferences), sign-in code step in auth-form.tsx
  - apps/web/e2e/two-step-sign-in-flow.test.mjs
  - Organisation rule: GET/PUT /v1/orgs/:orgId/security (org_security_settings); AuthGuard refuses MFA_REQUIRED; apps/web/e2e/two-step-required-flow.test.mjs

### SEC-006 — SSO

- Module: Security and enterprise governance
- Status: **Tested**
- Notes: Single sign-on with an organisation's OpenID Connect provider (Entra ID, Google Workspace, Okta, Keycloak, ...): code flow with PKCE and browser-bound state, ID token signature/iss/aud/exp/nonce checks, DNS-TXT-verified email domains, optional join with a role and optional enforcement (owners keep their password), audited. Not built: SAML, SCIM, single logout.
- Evidence:
  - apps/api/src/sso/oidc.ts
  - apps/api/src/sso/sso.service.ts
  - apps/api/src/sso/sso.controller.ts
  - apps/web/src/app/orgs/[orgId]/settings/sso/page.tsx
  - apps/web/src/app/api/session/sso/callback/route.ts
  - apps/api/test/sso.e2e.test.ts
  - apps/web/e2e/sso-flow.test.mjs
  - docs/SINGLE_SIGN_ON.md

### SEC-007 — SAML/OIDC architecture

- Module: Security and enterprise governance
- Status: **Tested**
- Notes: OIDC relying party architecture: per-organisation connection with sealed client secret (key rotation covers it), discovery with issuer check, SSRF-guarded provider requests (public https only, no redirects, size and time limits), JWKS verification of RS/PS/ES algorithms. SAML is not supported.
- Evidence:
  - apps/api/src/sso/oidc.ts
  - apps/api/src/sso/sso.service.ts
  - apps/api/src/sso/sso.controller.ts
  - apps/web/src/app/orgs/[orgId]/settings/sso/page.tsx
  - apps/web/src/app/api/session/sso/callback/route.ts
  - apps/api/test/sso.e2e.test.ts
  - apps/web/e2e/sso-flow.test.mjs
  - docs/SINGLE_SIGN_ON.md

### SEC-008 — Session management

- Module: Security and enterprise governance
- Status: **Tested**
- Notes: Server-side sessions: 15-minute access token naming the session, rotating refresh token (hash stored), reuse detection with a 30 s grace window, 30-day hard and 7-day idle expiry, revoke one / all others, password change signs out other devices. Both tokens are httpOnly cookies in the web app.
- Evidence:
  - apps/api/src/auth/sessions.service.ts
  - apps/api/test/sessions-security.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/account
  - apps/web/e2e/security-flow.test.mjs

### SEC-009 — Device management

- Module: Security and enterprise governance
- Status: **Tested**
- Notes: Each browser is a known device, recognised by a random key in an httpOnly cookie (only its hash is stored). A sign-in from a new device is emailed to the person and audited. The device in use can be trusted for 30 days, when signing in there skips the two-step code; any device can lose its trust or be forgotten (its sessions signed out). Sessions are listed with browser, address and last activity and can be signed out. Not built: alerts in the app (email only), device attestation or certificates.
- Evidence:
  - apps/web/src/app/orgs/[orgId]/account
  - apps/web/e2e/security-flow.test.mjs
  - apps/api/src/auth/devices.service.ts
  - apps/api/test/known-devices.e2e.test.ts
  - apps/web/src/components/known-devices.tsx
  - apps/web/e2e/known-devices-flow.test.mjs
  - docs/SECURITY.md

### SEC-010 — Encryption in transit

- Module: Security and enterprise governance
- Status: **Tested**
- Notes: HTTPS_ONLY (API: on in production when APP_URL is https; web: on in production builds): the web app redirects http:// visitors to https:// (308, localhost exempt) and sends HSTS on HTTPS responses; the API refuses non-HTTPS requests (X-Forwarded-Proto across trusted hops) with 403 HTTPS_REQUIRED except /health, and refuses to start with HTTPS_ONLY and TRUST_PROXY_HOPS=0. MONGODB_REQUIRE_TLS refuses an unencrypted MONGODB_URL at startup. System health shows how visitors, the database, email, the AI model, payment gateways and webhooks are protected, and lists HTTP or an unencrypted database as problems in production. TLS ends at the customer's load balancer; no mTLS, no TLS between web and API inside the private network unless T2T_API_URL is https.
- Evidence:
  - apps/api/src/common/https-only.ts
  - apps/api/src/config.ts
  - apps/api/src/operations/system.service.ts
  - apps/web/src/lib/transport.ts
  - apps/web/src/proxy.ts
  - apps/web/src/app/admin/system/page.tsx
  - apps/api/test/encryption-in-transit.e2e.test.ts
  - apps/web/e2e/encryption-in-transit-flow.test.mjs
  - docs/SECURITY.md

### SEC-011 — Encryption at rest

- Module: Security and enterprise governance
- Status: **Tested**
- Notes: Attachments, tax notice files and vendor portal invoices are stored sealed with AES-256-GCM under the server key (contentKeyId beside the bytes); the upload SHA-256 is checked on every read (FILE_DAMAGED otherwise); guards allow the bytes to change only when sealed again under a new key. Files stored before are read as they are and encrypted from Platform admin -> Encryption keys, which also re-encrypts files after a key rotation (audited). Integration secrets were already sealed (SEC-013); backups are encrypted (SEC-021). Database storage encryption is the deployment's (Atlas, encrypted volumes) and is documented, not detected. Not built: field-level encryption of ledger fields, per-organisation keys, logo and signature images.
- Evidence:
  - apps/api/src/files/file-vault.ts
  - apps/api/src/integrations/secret-box.ts
  - apps/api/src/security/key-rotation.service.ts
  - apps/api/src/db/collections/sales.ts
  - apps/api/src/db/collections/tax-notices.ts
  - apps/web/src/app/admin/encryption-keys/page.tsx
  - apps/api/test/file-encryption.e2e.test.ts
  - apps/web/e2e/key-rotation-flow.test.mjs
  - docs/SECURITY.md

### SEC-012 — Secrets management

- Module: Security and enterprise governance
- Status: **Tested**
- Notes: Every server secret can come from a file (NAME_FILE: Docker, Kubernetes or a secrets manager's agent mounts it), never from both places at once. A production server refuses example, low-entropy or reused secrets at startup. System health shows where each secret came from (file, environment, derived) and never a value, and flags an encryption key derived from JWT_SECRET. Integration secrets entered in the app stay AES-256-GCM sealed. No direct Vault or cloud KMS client: secrets managers are reached through mounted files.
- Evidence:
  - apps/api/src/config.ts
  - apps/api/src/integrations/secret-box.ts
  - apps/api/src/operations/system.service.ts
  - apps/api/src/db/backup.ts
  - apps/web/src/app/admin/system/page.tsx
  - apps/api/test/secrets-management.e2e.test.ts
  - apps/web/e2e/encryption-in-transit-flow.test.mjs
  - .github/workflows/ci.yml
  - docs/SECURITY.md

### SEC-013 — Key rotation

- Module: Security and enterprise governance
- Status: **Tested**
- Notes: Rotation of the key that encrypts stored secrets (integrations, payment gateways, CRM webhooks, two-step sign-in): previous keys keep opening what they sealed, a platform admin re-encrypts everything readable with the current key (audited), unreadable secrets are counted and left for re-entry. Not built: KMS/Vault, JWT signing key rotation, per-organisation keys.
- Evidence:
  - apps/api/src/integrations/secret-box.ts (previous keys)
  - apps/api/src/security/key-rotation.service.ts
  - apps/api/src/security/key-rotation.controller.ts
  - apps/web/src/app/admin/encryption-keys/page.tsx
  - apps/api/test/key-rotation.e2e.test.ts
  - apps/web/e2e/key-rotation-flow.test.mjs
  - docs/SECURITY.md

### SEC-014 — Audit logging

- Module: Security and enterprise governance
- Status: **Tested**
- Evidence:
  - apps/api/test/ledger.e2e.test.ts › audit trail
  - apps/web/src/app/orgs/[orgId]/audit
  - apps/web/e2e/ledger-flow.test.mjs

### SEC-015 — API authentication

- Module: Security and enterprise governance
- Status: **Tested**
- Notes: Email + password (scrypt), HS256 JWT access tokens bound to a server-side session, rotating refresh tokens. Sign-in lockout per email after 5 failures for 15 minutes.
- Evidence:
  - apps/api/test/auth-tenancy.e2e.test.ts › authentication
  - apps/api/test/sessions-security.e2e.test.ts › refresh tokens

### SEC-016 — Rate limiting

- Module: Security and enterprise governance
- Status: **Tested**
- Notes: Per-IP limit on sign-in/register/refresh and per-user limit on the API (429 with Retry-After). Counters are in memory per API process (not shared across instances); lockout counters are in PostgreSQL.
- Evidence:
  - apps/api/src/auth/rate-limit.ts
  - apps/api/src/auth/login-throttle.service.ts
  - apps/api/test/sessions-security.e2e.test.ts › rate limiting
  - apps/api/test/sessions-security.e2e.test.ts › sign-in lockout

### SEC-017 — Input validation

- Module: Security and enterprise governance
- Status: **Tested**
- Evidence:
  - apps/api/test/ledger.e2e.test.ts › rejects unbalanced, malformed and header-account entries
  - zod schemas on every endpoint

### SEC-018 — Secure file uploads

- Module: Security and enterprise governance
- Status: **Tested**
- Notes: Uploads (attachments, tax notice files, vendor portal) are limited to 5 MB, typed from their bytes (PDF/PNG/JPEG/WebP), renamed safely, refused when a PDF can run code or carries files (also escaped or in compressed object streams), recorded in file_scans and served back as downloads with nosniff and a sandbox CSP.
- Evidence:
  - apps/api/src/attachments/attachments.service.ts (size, type from bytes, file names)
  - apps/api/src/files/inspect.ts
  - apps/api/src/files/clamd.ts
  - apps/api/src/files/file-scanner.service.ts
  - apps/web/src/app/admin/file-scanning/page.tsx
  - apps/api/test/file-scanning.e2e.test.ts
  - apps/web/e2e/file-scanning-flow.test.mjs
  - docs/SECURITY.md

### SEC-019 — Malware scanning

- Module: Security and enterprise governance
- Status: **Tested**
- Notes: ClamAV (clamd INSTREAM over TCP, CLAMAV_URL) scans every upload before it is kept; infected files are refused, and uploads fail closed while the scanner cannot answer. Refusals are audited (file.refused) and shown in Platform admin -> File scanning. Not built: re-scanning stored files.
- Evidence:
  - apps/api/src/files/inspect.ts
  - apps/api/src/files/clamd.ts
  - apps/api/src/files/file-scanner.service.ts
  - apps/web/src/app/admin/file-scanning/page.tsx
  - apps/api/test/file-scanning.e2e.test.ts
  - apps/web/e2e/file-scanning-flow.test.mjs
  - docs/SECURITY.md

### SEC-020 — Data retention policies

- Module: Security and enterprise governance
- Status: **Tested**
- Notes: Per-organisation retention periods for working data (copilot conversations, CRM webhook delivery log) with minimums, a daily runner and Apply now, audited; statutory records (books, GST, income tax, payroll, audit trail) are never deleted on a schedule and the page lists India's minimum periods. Not built: retention for uploaded files and email logs, legal hold, export before deletion.
- Evidence:
  - packages/accounting-engine/src/retention.ts
  - apps/api/src/retention/retention.service.ts
  - apps/api/src/retention/retention-runner.service.ts
  - apps/web/src/app/orgs/[orgId]/settings/retention/page.tsx
  - apps/api/test/retention.e2e.test.ts
  - apps/web/e2e/data-retention-flow.test.mjs
  - docs/SECURITY.md

### SEC-021 — Backup and recovery

- Module: Security and enterprise governance
- Status: **Tested**
- Notes: node dist/db/backup.js create|verify|drill|restore: whole-database backups from one MongoDB snapshot as gzip canonical Extended JSON (decimals, dates, binary exact) with validators and indexes, AES-256-GCM encrypted (scrypt key from BACKUP_ENCRYPTION_KEY; refused without it unless --unencrypted), SHA-256 and per-collection counts checked before any restore, restore only into an empty database, --keep N rotation, 0600 files. Every run recorded in backup_runs (insert-only) and shown under Platform admin -> Backups. Not built: scheduling and off-site copies (operator's scheduler and storage), incremental backups, per-organisation restore.
- Evidence:
  - packages/document-db/src/backup.ts
  - apps/api/src/db/backup.ts
  - apps/api/src/backups/backups.service.ts
  - apps/web/src/app/admin/backups/page.tsx
  - packages/document-db/test/backup.test.ts
  - apps/api/test/backups.e2e.test.ts
  - apps/web/e2e/backups-flow.test.mjs
  - docs/DISASTER_RECOVERY.md

### SEC-022 — Disaster recovery procedures

- Module: Security and enterprise governance
- Status: **Tested**
- Notes: Restore drills restore a backup into a scratch database, count every collection against the backup, drop it and record the result. Overdue backups (BACKUP_MAX_AGE_HOURS, default 26) and drills (RESTORE_DRILL_MAX_AGE_DAYS, default 35) show on the Backups page and as System health problems in production. docs/DISASTER_RECOVERY.md: schedule, RPO/RTO targets, provider point-in-time recovery, off-site copies, and the step-by-step recovery runbook. Recovery itself is run by the operator; no automatic failover.
- Evidence:
  - packages/document-db/src/backup.ts
  - apps/api/src/db/backup.ts
  - apps/api/src/backups/backups.service.ts
  - apps/web/src/app/admin/backups/page.tsx
  - packages/document-db/test/backup.test.ts
  - apps/api/test/backups.e2e.test.ts
  - apps/web/e2e/backups-flow.test.mjs
  - docs/DISASTER_RECOVERY.md
  - apps/api/src/operations/system.service.ts

### SEC-023 — Security event monitoring

- Module: Security and enterprise governance
- Status: **Tested**
- Notes: Reads the audit trail every SECURITY_MONITOR_INTERVAL_SECONDS (default 5 min). 23 audit actions are security events (HIGH or MEDIUM). Six rules raise alerts: many lockouts in an hour (SECURITY_LOCKOUT_ALERT_COUNT), failed two-step codes after a right password, platform role changes, a platform admin turning two-step off, infected uploads, 5+ SSO refusals in an hour for an organisation. One alert per rule and key (security_alerts; findings never change or get deleted), each new one emailed once to every super admin through the server's mail server. Platform admins review events and alerts; super admins acknowledge with a note (audited). No SIEM export, no pager or chat notifications, no anomaly detection beyond these rules.
- Evidence:
  - apps/api/src/security-monitor/security-monitor.service.ts
  - apps/api/src/security-monitor/security-monitor-runner.service.ts
  - apps/api/src/security-monitor/security-monitor.controller.ts
  - apps/web/src/app/admin/security/page.tsx
  - apps/api/test/security-monitor.e2e.test.ts
  - apps/web/e2e/security-monitoring-flow.test.mjs
  - docs/SECURITY.md

### SEC-024 — Vulnerability scanning

- Module: Security and enterprise governance
- Status: **Implemented**
- Notes: CodeQL (security-extended) over the TypeScript; Trivy 0.75.0 scans of the API, web and migration images (fail on fixable HIGH/CRITICAL; the migration image is distroless and the unused TypeScript compiler is left out), with secret scanning; pnpm audit --audit-level=critical over all packages. On pull requests, main, weekly and on demand. Vitest raised to 4.1.12 to clear critical tinypool advisories. Not a penetration test; no DAST against a running deployment.
- Evidence:
  - .github/workflows/security.yml
  - docs/CI_CD.md
  - docs/SECURITY.md

### SEC-025 — Dependency scanning

- Module: Security and enterprise governance
- Status: **Implemented**
- Notes: pnpm audit --prod --audit-level=high as a CI job, and weekly Dependabot updates for npm, GitHub Actions and base images. Four high-severity transitive advisories fixed with pinned overrides (audit clean locally). The CI job has not run on GitHub because Actions is blocked by billing.
- Evidence:
  - .github/workflows/ci.yml
  - .github/dependabot.yml
  - pnpm-workspace.yaml
  - docs/CI_CD.md

### SEC-026 — Penetration testing preparation

- Module: Security and enterprise governance
- Status: **Tested**
- Notes: Test-account command (two synthetic organisations, one person per role, passwords only in a mode-600 file; refused on production unless allowed for staging), scope and rules of engagement, before and after checklists, and security.txt (RFC 9116) from SECURITY_CONTACT. No external test has been carried out yet.
- Evidence:
  - docs/PENETRATION_TESTING.md
  - apps/api/src/security/pentest-accounts.ts
  - apps/api/test/pentest-readiness.e2e.test.ts
  - apps/web/src/app/.well-known/security.txt/route.ts
  - apps/web/test/security-txt.test.ts

### SEC-027 — Build toward relevant security and privacy frameworks, including SOC 2, ISO 27001 and applicable data protection laws

- Module: Security and enterprise governance
- Status: **Implemented**
- Notes: Product controls mapped to SOC 2 trust services criteria, ISO/IEC 27001:2022 Annex A technological controls, and India DPDP Act 2023 / GDPR duties, with the gaps listed (ISMS and policies, personal data export and erasure, privacy notice and consent, breach notice procedure, CSP). Not certified.
- Evidence:
  - docs/COMPLIANCE_READINESS.md
  - docs/SECURITY.md

### SEC-028 — Do not claim certification without a completed independent assessment

- Module: Security and enterprise governance
- Status: **Tested**
- Notes: CI scans the web app, API messages, public files, docs and README for any sentence pairing a framework (SOC 2, ISO 27001, PCI DSS, HIPAA, GDPR, DPDP, ...) with a claim word (certified, compliant, attested, ...) unless it denies or defers it; positive and negative cases tested. A framework is allowed only once an assessment is recorded.
- Evidence:
  - scripts/check-claims.mjs
  - scripts/check-claims.test.mjs
  - .github/workflows/ci.yml
  - docs/COMPLIANCE_READINESS.md

### SEC-029 — Prompt injection defenses

- Module: Security and enterprise governance
- Status: **Tested**
- Notes: Copilot only. Successful tool results are checked against five patterns (ignore instructions, new role, imitated chat messages, tool requests, requests for hidden prompts or secrets). A match is sent to the model wrapped in a safety notice and <untrusted_data>, recorded on the answer and in the audit, and propose_* tools are refused for the rest of that answer. Pattern-based: rephrased instructions can get through, which is why proposals still need a member's confirmation.
- Evidence:
  - apps/api/src/copilot/safety.ts
  - apps/api/src/copilot/copilot.service.ts (loop, ask)
  - apps/api/src/copilot/copilot.tools.ts (proposalsPaused)
  - apps/web/src/app/orgs/[orgId]/copilot/page.tsx (Unusual text warning)
  - apps/api/test/ai-data-safety.e2e.test.ts
  - apps/web/e2e/ai-data-safety-flow.test.mjs
  - docs/AI_CONTROL_CENTER.md

### SEC-030 — Tool permission enforcement

- Module: Security and enterprise governance
- Status: **Tested**
- Notes: Every copilot tool needs a permission checked on every call; owners and admins can turn tools off per organisation. A tool that is off or outside the member's role is never offered to the model and is refused if the model calls it anyway; the list is re-read before each tool round. Copilot actions are re-checked when the member confirms.
- Evidence:
  - apps/api/src/copilot/copilot.tools.ts (definitions, refusal, catalog)
  - apps/api/src/copilot/copilot.service.ts (saveTools, disabledTools)
  - apps/web/src/app/orgs/[orgId]/ai-control/page.tsx (Copilot tools)
  - apps/api/test/ai-safety.e2e.test.ts
  - apps/api/test/copilot.e2e.test.ts
  - apps/web/e2e/ai-safety-flow.test.mjs
  - docs/AI_CONTROL_CENTER.md

### SEC-031 — Sensitive data redaction

- Module: Security and enterprise governance
- Status: **Tested**
- Notes: Copilot only. Before a question or tool result goes to the model: Luhn-valid card numbers, Verhoeff-valid Aadhaar numbers and API keys are always replaced; bank account fields (on by default), PAN, emails and phones as owners and admins choose. Members keep the real text; each answer records and shows counts of what was hidden. Other AI agents (collections, bank, close, CFO) do not redact yet.
- Evidence:
  - apps/api/src/copilot/safety.ts
  - apps/api/src/copilot/copilot.service.ts (loop, ask)
  - apps/api/src/copilot/copilot.controller.ts (PUT copilot/redaction)
  - apps/web/src/app/orgs/[orgId]/ai-control/page.tsx (Data sent to the AI)
  - apps/api/test/ai-data-safety.e2e.test.ts
  - apps/web/e2e/ai-data-safety-flow.test.mjs
  - docs/AI_CONTROL_CENTER.md

### SEC-032 — AI action logging

- Module: Security and enterprise governance
- Status: **Tested**
- Notes: Copilot: every question and answer is in the audit trail (who, outcome, tools used, model that answered, tokens); answers keep the exact exchange with the model.
- Evidence:
  - apps/api/src/copilot
  - apps/api/test/copilot.e2e.test.ts
  - apps/web/e2e/copilot-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/copilot
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json

### SEC-033 — AI usage controls

- Module: Security and enterprise governance
- Status: **Tested**
- Notes: Copilot: off per organisation until an owner or admin turns it on (copilot.use to ask, org.manage to switch), at most 60 questions per member per hour, a step limit and a time limit per answer.
- Evidence:
  - apps/api/src/copilot
  - apps/api/test/copilot.e2e.test.ts
  - apps/web/e2e/copilot-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/copilot
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json

### SEC-034 — Model access policies

- Module: Security and enterprise governance
- Status: **Tested**
- Notes: Two layers checked before every model call by every agent (the shared AI guard): models allowed across Talk2Tax (super admins, with a reason, insert-only history, audited) and an organisation's narrower list (owners and admins, audited). A model not allowed is refused with 409 MODEL_NOT_ALLOWED before anything is sent; it cannot be saved in Settings → Integrations or used by the connection test. Not per agent or per member.
- Evidence:
  - apps/api/src/ai-control/model-access.ts
  - apps/api/src/ai-control/ai-control.service.ts (check, saveModels, platformSetModels)
  - apps/api/src/ai-control/platform-ai.controller.ts (POST models)
  - apps/api/src/integrations/integrations.service.ts (saveAi, testAi, allowed flags)
  - apps/web/src/app/orgs/[orgId]/ai-control/page.tsx (Model access)
  - apps/web/src/app/admin/ai/page.tsx (Models allowed on Talk2Tax)
  - apps/api/test/model-access.e2e.test.ts
  - apps/web/e2e/model-access-flow.test.mjs
  - docs/AI_CONTROL_CENTER.md

### SEC-035 — Cross-tenant data leakage tests

- Module: Security and enterprise governance
- Status: **Tested**
- Notes: Covers API probes (404) and data-layer checks that bypass application filters. AI features read only through the same tenant-scoped services.
- Evidence:
  - apps/api/test/tenant-isolation.e2e.test.ts
  - apps/api/test/auth-tenancy.e2e.test.ts › tenant isolation

### SEC-036 — Human approval gates

- Module: Security and enterprise governance
- Status: **Tested**
- Notes: Human approval before posting: sales and purchase documents by amount (approval rules), manual journals by amount (approved by someone else, for the draft exactly as it is), payment batches and AI-proposed close adjustments. Not held: pay runs and journals from template schedules.
- Evidence:
  - apps/api/test/attachments-approvals.e2e.test.ts
  - apps/api/src/journal-approvals/journal-approvals.service.ts
  - apps/api/src/db/collections/journal-approvals.ts
  - apps/api/test/journal-approvals.e2e.test.ts
  - apps/web/src/components/journals/journal-approval.tsx
  - apps/web/e2e/journal-approvals-flow.test.mjs
  - docs/JOURNAL_APPROVALS.md

### SEC-037 — Agent execution limits

- Module: Security and enterprise governance
- Status: **Tested**
- Notes: Each agent may start a limited number of AI tasks in any 60 minutes per organisation: its own limit (owners and admins, 1 to 100,000, audited) or the server's AI_AGENT_TASKS_PER_HOUR (default 500, 0 = none). New work over the limit is refused with 429 AI_TASK_LIMIT before anything is sent; running work stops before its next model call only once over the limit. Alongside existing per-run limits (copilot tool rounds and turn timeout), monthly token budgets and the per-member hourly question limit.
- Evidence:
  - apps/api/src/ai-control/ai-control.service.ts (check, assert, hourlyLimit, updateAgent)
  - apps/api/src/config.ts (AI_AGENT_TASKS_PER_HOUR)
  - apps/web/src/app/orgs/[orgId]/ai-control/page.tsx (AgentCard limits)
  - apps/api/test/agent-limits.e2e.test.ts
  - apps/web/e2e/ai-control-flow.test.mjs
  - docs/AI_CONTROL_CENTER.md

### SEC-038 — AI emergency shutdown

- Module: Security and enterprise governance
- Status: **Tested**
- Notes: Platform-wide AI emergency shutdown by a platform super admin with a reason: every agent's guard refuses (503 AI_SHUTDOWN) before any model call, also mid-run; organisations see the reason and cannot lift it; append-only history, audited. The organisation-level stop is AGENT-060.
- Evidence:
  - apps/api/src/ai-control/ai-control.service.ts (platformShutdown, platformStop, platformResume)
  - apps/api/src/ai-control/platform-ai.controller.ts
  - apps/api/src/db/migrations/20270115100000_platform_ai_switch.ts
  - apps/web/src/app/admin/ai/page.tsx
  - apps/api/test/ai-safety.e2e.test.ts
  - apps/web/e2e/ai-safety-flow.test.mjs
  - docs/AI_CONTROL_CENTER.md

### UX-001 — Create an exceptionally smooth onboarding experience

- Module: User experience and onboarding
- Status: **Tested**
- Notes: Umbrella: onboarding features UX-002..022 are built and tested (organisation setup, setup assistant, data import, demo organisations, modules). UX-013 bank connections waits on live provider keys.
- Evidence:
  - apps/web/src/app/onboarding
  - apps/web/e2e/ledger-flow.test.mjs
  - apps/web/e2e/modules-flow.test.mjs

### UX-002 — Create organization

- Module: User experience and onboarding
- Status: **Tested**
- Evidence:
  - apps/api/test/auth-tenancy.e2e.test.ts › organization onboarding
  - apps/web/src/app/onboarding
  - apps/web/e2e/ledger-flow.test.mjs

### UX-003 — Select country

- Module: User experience and onboarding
- Status: **Tested**
- Notes: Onboarding offers the eight country modules, fills in the usual currency and financial-year start, and shows what Talk2Tax covers in the chosen country before the organisation is created. The country cannot be changed later.
- Evidence:
  - apps/web/src/app/onboarding/page.tsx
  - apps/web/e2e/country-modules-flow.test.mjs

### UX-004 — Select industry

- Module: User experience and onboarding
- Status: **Tested**
- Notes: Industry chosen on the setup page from the benchmarking list; saved with the organisation and used for suggestions.
- Evidence:
  - packages/accounting-engine/src/setup.ts
  - packages/accounting-engine/test/setup.test.ts
  - apps/api/src/setup/setup.service.ts
  - apps/api/test/setup.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/setup/page.tsx
  - apps/web/e2e/setup-flow.test.mjs
  - docs/ORG_SETUP.md

### UX-005 — Select business size

- Module: User experience and onboarding
- Status: **Tested**
- Notes: Business size (micro to large) chosen on the setup page; drives the framework and AI suggestions.
- Evidence:
  - packages/accounting-engine/src/setup.ts
  - packages/accounting-engine/test/setup.test.ts
  - apps/api/src/setup/setup.service.ts
  - apps/api/test/setup.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/setup/page.tsx
  - apps/web/e2e/setup-flow.test.mjs
  - docs/ORG_SETUP.md

### UX-006 — Select accounting framework

- Module: User experience and onboarding
- Status: **Tested**
- Notes: Framework list filtered by country (Ind AS, AS, IFRS, IFRS for SMEs, US GAAP, FRS 102/105, other); API refuses frameworks not used in the country; suggestion for the accountant to confirm.
- Evidence:
  - packages/accounting-engine/src/setup.ts
  - packages/accounting-engine/test/setup.test.ts
  - apps/api/src/setup/setup.service.ts
  - apps/api/test/setup.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/setup/page.tsx
  - apps/web/e2e/setup-flow.test.mjs
  - docs/ORG_SETUP.md

### UX-007 — Configure fiscal year

- Module: User experience and onboarding
- Status: **Tested**
- Evidence:
  - apps/api/test/auth-tenancy.e2e.test.ts › organization onboarding
  - apps/web/src/app/onboarding
  - apps/web/e2e/ledger-flow.test.mjs

### UX-008 — Configure currency

- Module: User experience and onboarding
- Status: **Tested**
- Evidence:
  - apps/api/test/auth-tenancy.e2e.test.ts › organization onboarding
  - apps/web/src/app/onboarding
  - apps/web/e2e/ledger-flow.test.mjs

### UX-009 — Import chart of accounts

- Module: User experience and onboarding
- Status: **Tested**
- Notes: CSV with headings matched by name; type, subtype, parent (same type, a header, no loops) checked; parents created first; codes already in the chart skipped, never changed.
- Evidence:
  - packages/accounting-engine/src/data-import.ts
  - packages/accounting-engine/test/data-import.test.ts
  - apps/api/src/data-import/data-import.service.ts
  - apps/api/test/data-import.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/import/page.tsx
  - apps/web/e2e/data-import-flow.test.mjs
  - docs/DATA_IMPORT.md

### UX-010 — Import customers

- Module: User experience and onboarding
- Status: **Tested**
- Notes: CSV with email, GSTIN (tax-engine check), PAN, state, PIN code, terms and credit limit checked; names already in contacts skipped.
- Evidence:
  - packages/accounting-engine/src/data-import.ts
  - packages/accounting-engine/test/data-import.test.ts
  - apps/api/src/data-import/data-import.service.ts
  - apps/api/test/data-import.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/import/page.tsx
  - apps/web/e2e/data-import-flow.test.mjs
  - docs/DATA_IMPORT.md

### UX-011 — Import vendors

- Module: User experience and onboarding
- Status: **Tested**
- Notes: Same as customers, created as vendors.
- Evidence:
  - packages/accounting-engine/src/data-import.ts
  - packages/accounting-engine/test/data-import.test.ts
  - apps/api/src/data-import/data-import.service.ts
  - apps/api/test/data-import.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/import/page.tsx
  - apps/web/e2e/data-import-flow.test.mjs
  - docs/DATA_IMPORT.md

### UX-012 — Import opening balances

- Module: User experience and onboarding
- Status: **Tested**
- Notes: CSV by account code, debit or credit per line, decimal amounts; replaces the opening journal; the difference goes to Opening Balance Equity and is shown in the preview.
- Evidence:
  - packages/accounting-engine/src/data-import.ts
  - packages/accounting-engine/test/data-import.test.ts
  - apps/api/src/data-import/data-import.service.ts
  - apps/api/test/data-import.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/import/page.tsx
  - apps/web/e2e/data-import-flow.test.mjs
  - docs/DATA_IMPORT.md

### UX-013 — Connect banking providers

- Module: User experience and onboarding
- Status: **Integration pending**
- Notes: Banking → Bank connections: the organisation's own GoCardless Bank Account Data keys (checked with the provider, sealed, rotatable), bank picker by country, consent link (90 days; details, balances, transactions), back from the bank the connection is checked, each account at the bank (last 4 digits only) feeds one of the organisation's bank accounts in the same currency, Get transactions pulls booked transactions into the account as unmatched lines with the bank-feed checks (never twice, nothing on or before the last reconciliation). Tested end to end against a local stand-in for the provider's API; waiting on real provider keys for a live check.
- Evidence:
  - packages/accounting-engine/src/bank-providers.ts
  - packages/accounting-engine/test/bank-providers.test.ts
  - apps/api/src/bank-providers/bank-providers.service.ts
  - apps/api/src/bank-providers/gocardless-client.ts
  - apps/api/test/bank-providers.e2e.test.ts
  - apps/web/e2e/bank-connections-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/banking/connections/page.tsx
  - docs/BANK_CONNECTIONS.md

### UX-014 — Configure tax settings

- Module: User experience and onboarding
- Status: **Tested**
- Notes: Setup checklist requires the GST registration for Indian organisations (tax rates elsewhere, optional) and links to the tax settings page.
- Evidence:
  - packages/accounting-engine/src/setup.ts
  - packages/accounting-engine/test/setup.test.ts
  - apps/api/src/setup/setup.service.ts
  - apps/api/test/setup.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/setup/page.tsx
  - apps/web/e2e/setup-flow.test.mjs
  - docs/ORG_SETUP.md

### UX-015 — Configure team roles

- Module: User experience and onboarding
- Status: **Tested**
- Notes: Invite links (token hash stored, 7 days, only the invited email can accept, one use), new link and revoke, role changes within what the actor may grant, removing members, and at least one owner kept (service and trigger). Talk2Tax does not send email; the inviter shares the link.
- Evidence:
  - apps/api/src/organizations/invitations.service.ts
  - apps/api/test/invitations.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/members
  - apps/web/src/app/invite
  - apps/web/e2e/members-flow.test.mjs

### UX-016 — Configure approval policies

- Module: User experience and onboarding
- Status: **Tested**
- Notes: One rule per document type: on/off, minimum total, separate approver.
- Evidence:
  - apps/web/src/app/orgs/[orgId]/settings/approvals
  - apps/web/e2e/approvals-flow.test.mjs › an owner sets an approval rule

### UX-017 — Select AI automation preferences

- Module: User experience and onboarding
- Status: **Tested**
- Notes: AI preference Off / Answers and drafts / Prepare work for approval turns agents on or off by action level in the AI control center, keeping budgets.
- Evidence:
  - packages/accounting-engine/src/setup.ts
  - packages/accounting-engine/test/setup.test.ts
  - apps/api/src/setup/setup.service.ts
  - apps/api/test/setup.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/setup/page.tsx
  - apps/web/e2e/setup-flow.test.mjs
  - docs/ORG_SETUP.md

### UX-018 — Review setup validation

- Module: User experience and onboarding
- Status: **Tested**
- Notes: Checklist of required and optional steps worked out from the books on every load, each with a link to fix it.
- Evidence:
  - packages/accounting-engine/src/setup.ts
  - packages/accounting-engine/test/setup.test.ts
  - apps/api/src/setup/setup.service.ts
  - apps/api/test/setup.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/setup/page.tsx
  - apps/web/e2e/setup-flow.test.mjs
  - docs/ORG_SETUP.md

### UX-019 — Activate organization

- Module: User experience and onboarding
- Status: **Tested**
- Notes: Activation only once every required step is done; records who and when, audited, immutable, once only (409).
- Evidence:
  - packages/accounting-engine/src/setup.ts
  - packages/accounting-engine/test/setup.test.ts
  - apps/api/src/setup/setup.service.ts
  - apps/api/test/setup.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/setup/page.tsx
  - apps/web/e2e/setup-flow.test.mjs
  - docs/ORG_SETUP.md

### UX-020 — Allow the user to describe the business conversationally

- Module: User experience and onboarding
- Status: **Tested**
- Notes: The owner describes the business in their own words; word rules or the AI model read industry, size and signals, each finding quoting the owner's words (AI findings that do not are dropped).
- Evidence:
  - packages/accounting-engine/src/onboarding-assistant.ts
  - packages/accounting-engine/test/onboarding-assistant.test.ts
  - apps/api/src/setup/setup.service.ts
  - apps/api/test/setup-assistant.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/setup/page.tsx
  - apps/web/e2e/setup-assistant-flow.test.mjs
  - docs/ORG_SETUP.md

### UX-021 — The assistant should recommend relevant configuration options

- Module: User experience and onboarding
- Status: **Tested**
- Notes: Recommends the profile (industry, size, framework, AI preference) and the setup steps that fit what was said, with links, plus plain notes on what is not covered.
- Evidence:
  - packages/accounting-engine/src/onboarding-assistant.ts
  - packages/accounting-engine/test/onboarding-assistant.test.ts
  - apps/api/src/setup/setup.service.ts
  - apps/api/test/setup-assistant.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/setup/page.tsx
  - apps/web/e2e/setup-assistant-flow.test.mjs
  - docs/ORG_SETUP.md

### UX-022 — All recommendations must be reviewed before activation

- Module: User experience and onboarding
- Status: **Tested**
- Notes: Each recommendation is accepted or dismissed by an owner or admin; nothing applies on its own; activation waits while any is undecided; audited.
- Evidence:
  - packages/accounting-engine/src/onboarding-assistant.ts
  - packages/accounting-engine/test/onboarding-assistant.test.ts
  - apps/api/src/setup/setup.service.ts
  - apps/api/test/setup-assistant.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/setup/page.tsx
  - apps/web/e2e/setup-assistant-flow.test.mjs
  - docs/ORG_SETUP.md

### MIGR-001 — QuickBooks

- Module: Accounting data migration
- Status: **Tested**
- Notes: QuickBooks Trial Balance and Journal report exports (CSV or Excel) read with QuickBooks column names (Num, Name, Memo/Description, Account) and month-first dates.
- Evidence:
  - packages/accounting-engine/src/migration.ts
  - packages/accounting-engine/test/migration.test.ts
  - apps/api/src/data-migration
  - apps/api/src/db/collections/data-migrations.ts
  - apps/api/test/data-migration.e2e.test.ts
  - apps/web/e2e/data-migration-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/migrations/page.tsx
  - apps/web/src/app/orgs/[orgId]/migrations/[migrationId]/page.tsx
  - docs/DATA_MIGRATION.md

### MIGR-002 — Xero

- Module: Accounting data migration
- Status: **Tested**
- Notes: Xero Trial Balance and Journal Report exports (CSV or Excel) read with Xero column names (Reference, Account Code, Tax Rate).
- Evidence:
  - packages/accounting-engine/src/migration.ts
  - packages/accounting-engine/test/migration.test.ts
  - apps/api/src/data-migration
  - apps/api/src/db/collections/data-migrations.ts
  - apps/api/test/data-migration.e2e.test.ts
  - apps/web/e2e/data-migration-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/migrations/page.tsx
  - apps/web/src/app/orgs/[orgId]/migrations/[migrationId]/page.tsx
  - docs/DATA_MIGRATION.md

### MIGR-003 — Zoho Books

- Module: Accounting data migration
- Status: **Tested**
- Notes: Zoho Books Trial Balance and Journal exports read with Zoho column names (Journal Date, Journal Number, Tax Name, Currency Code, Exchange Rate).
- Evidence:
  - packages/accounting-engine/src/migration.ts
  - packages/accounting-engine/test/migration.test.ts
  - apps/api/src/data-migration
  - apps/api/src/db/collections/data-migrations.ts
  - apps/api/test/data-migration.e2e.test.ts
  - apps/web/e2e/data-migration-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/migrations/page.tsx
  - apps/web/src/app/orgs/[orgId]/migrations/[migrationId]/page.tsx
  - docs/DATA_MIGRATION.md

### MIGR-004 — Tally exports

- Module: Accounting data migration
- Status: **Tested**
- Notes: Tally Trial Balance and Day Book exports read with Tally column names (Particulars, Vch No., Debit/Credit Amount, Narration); blank date and voucher cells carried down, Dr/Cr suffixes and Indian digit grouping read.
- Evidence:
  - packages/accounting-engine/src/migration.ts
  - packages/accounting-engine/test/migration.test.ts
  - apps/api/src/data-migration
  - apps/api/src/db/collections/data-migrations.ts
  - apps/api/test/data-migration.e2e.test.ts
  - apps/web/e2e/data-migration-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/migrations/page.tsx
  - apps/web/src/app/orgs/[orgId]/migrations/[migrationId]/page.tsx
  - docs/DATA_MIGRATION.md

### MIGR-005 — Excel

- Module: Accounting data migration
- Status: **Tested**
- Notes: Excel .xlsx workbooks read directly (first sheet, shared and inline strings, serial dates) by a built-in reader, no external library.
- Evidence:
  - packages/accounting-engine/src/migration.ts
  - packages/accounting-engine/test/migration.test.ts
  - apps/api/src/data-migration
  - apps/api/src/db/collections/data-migrations.ts
  - apps/api/test/data-migration.e2e.test.ts
  - apps/web/e2e/data-migration-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/migrations/page.tsx
  - apps/web/src/app/orgs/[orgId]/migrations/[migrationId]/page.tsx
  - docs/DATA_MIGRATION.md

### MIGR-006 — CSV

- Module: Accounting data migration
- Status: **Tested**
- Notes: CSV with comma, semicolon or tab, a heading row anywhere in the first ten rows, report titles and totals skipped.
- Evidence:
  - packages/accounting-engine/src/migration.ts
  - packages/accounting-engine/test/migration.test.ts
  - apps/api/src/data-migration
  - apps/api/src/db/collections/data-migrations.ts
  - apps/api/test/data-migration.e2e.test.ts
  - apps/web/e2e/data-migration-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/migrations/page.tsx
  - apps/web/src/app/orgs/[orgId]/migrations/[migrationId]/page.tsx
  - docs/DATA_MIGRATION.md

### MIGR-007 — Standard accounting import formats

- Module: Accounting data migration
- Status: **Tested**
- Notes: Standard trial balance and general journal layouts: Debit/Credit or one signed Amount column, with optional name, narration, tax, currency and rate columns; headings matched without case or punctuation.
- Evidence:
  - packages/accounting-engine/src/migration.ts
  - packages/accounting-engine/test/migration.test.ts
  - apps/api/src/data-migration
  - apps/api/src/db/collections/data-migrations.ts
  - apps/api/test/data-migration.e2e.test.ts
  - apps/web/e2e/data-migration-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/migrations/page.tsx
  - apps/web/src/app/orgs/[orgId]/migrations/[migrationId]/page.tsx
  - docs/DATA_MIGRATION.md

### MIGR-008 — Chart-of-accounts mapping

- Module: Accounting data migration
- Status: **Tested**
- Notes: Chart-of-accounts mapping: every source account suggested by code then name, changeable; headings, inactive and control accounts never targets.
- Evidence:
  - packages/accounting-engine/src/migration.ts
  - packages/accounting-engine/test/migration.test.ts
  - apps/api/src/data-migration
  - apps/api/src/db/collections/data-migrations.ts
  - apps/api/test/data-migration.e2e.test.ts
  - apps/web/e2e/data-migration-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/migrations/page.tsx
  - apps/web/src/app/orgs/[orgId]/migrations/[migrationId]/page.tsx
  - docs/DATA_MIGRATION.md

### MIGR-009 — Customer mapping

- Module: Accounting data migration
- Status: **Tested**
- Notes: Customer mapping: names in the transactions matched to existing contacts or created as customers on posting.
- Evidence:
  - packages/accounting-engine/src/migration.ts
  - packages/accounting-engine/test/migration.test.ts
  - apps/api/src/data-migration
  - apps/api/src/db/collections/data-migrations.ts
  - apps/api/test/data-migration.e2e.test.ts
  - apps/web/e2e/data-migration-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/migrations/page.tsx
  - apps/web/src/app/orgs/[orgId]/migrations/[migrationId]/page.tsx
  - docs/DATA_MIGRATION.md

### MIGR-010 — Vendor mapping

- Module: Accounting data migration
- Status: **Tested**
- Notes: Vendor mapping: names matched to existing contacts or created as vendors on posting.
- Evidence:
  - packages/accounting-engine/src/migration.ts
  - packages/accounting-engine/test/migration.test.ts
  - apps/api/src/data-migration
  - apps/api/src/db/collections/data-migrations.ts
  - apps/api/test/data-migration.e2e.test.ts
  - apps/web/e2e/data-migration-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/migrations/page.tsx
  - apps/web/src/app/orgs/[orgId]/migrations/[migrationId]/page.tsx
  - docs/DATA_MIGRATION.md

### MIGR-011 — Opening balance validation

- Module: Accounting data migration
- Status: **Tested**
- Notes: Opening balance validation: the trial balance must balance and have a date in an open period; control-account balances are held in Opening balance equity with a warning; existing opening balances only replaced on an explicit choice, by reversal.
- Evidence:
  - packages/accounting-engine/src/migration.ts
  - packages/accounting-engine/test/migration.test.ts
  - apps/api/src/data-migration
  - apps/api/src/db/collections/data-migrations.ts
  - apps/api/test/data-migration.e2e.test.ts
  - apps/web/e2e/data-migration-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/migrations/page.tsx
  - apps/web/src/app/orgs/[orgId]/migrations/[migrationId]/page.tsx
  - docs/DATA_MIGRATION.md

### MIGR-012 — Historical transaction import

- Module: Accounting data migration
- Status: **Tested**
- Notes: Historical transaction import: one journal per source entry (source MIGRATION, reference MIG <entry>), balanced in the functional currency, dated after the opening date.
- Evidence:
  - packages/accounting-engine/src/migration.ts
  - packages/accounting-engine/test/migration.test.ts
  - apps/api/src/data-migration
  - apps/api/src/db/collections/data-migrations.ts
  - apps/api/test/data-migration.e2e.test.ts
  - apps/web/e2e/data-migration-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/migrations/page.tsx
  - apps/web/src/app/orgs/[orgId]/migrations/[migrationId]/page.tsx
  - docs/DATA_MIGRATION.md

### MIGR-013 — Duplicate detection

- Module: Accounting data migration
- Status: **Tested**
- Notes: Duplicate detection: entries already posted by an earlier migration (same date, total and reference) block; entries with the same date and lines twice in the file warn.
- Evidence:
  - packages/accounting-engine/src/migration.ts
  - packages/accounting-engine/test/migration.test.ts
  - apps/api/src/data-migration
  - apps/api/src/db/collections/data-migrations.ts
  - apps/api/test/data-migration.e2e.test.ts
  - apps/web/e2e/data-migration-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/migrations/page.tsx
  - apps/web/src/app/orgs/[orgId]/migrations/[migrationId]/page.tsx
  - docs/DATA_MIGRATION.md

### MIGR-014 — Tax mapping

- Module: Accounting data migration
- Status: **Tested**
- Notes: Tax mapping: every source tax code must be mapped to a tax rate or No tax before posting; recorded on the line. Amounts are kept as recorded.
- Evidence:
  - packages/accounting-engine/src/migration.ts
  - packages/accounting-engine/test/migration.test.ts
  - apps/api/src/data-migration
  - apps/api/src/db/collections/data-migrations.ts
  - apps/api/test/data-migration.e2e.test.ts
  - apps/web/e2e/data-migration-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/migrations/page.tsx
  - apps/web/src/app/orgs/[orgId]/migrations/[migrationId]/page.tsx
  - docs/DATA_MIGRATION.md

### MIGR-015 — Currency conversion validation

- Module: Accounting data migration
- Status: **Tested**
- Notes: Currency conversion validation: ISO codes, foreign lines need a positive rate, functional lines a rate of 1, and each entry must balance after conversion.
- Evidence:
  - packages/accounting-engine/src/migration.ts
  - packages/accounting-engine/test/migration.test.ts
  - apps/api/src/data-migration
  - apps/api/src/db/collections/data-migrations.ts
  - apps/api/test/data-migration.e2e.test.ts
  - apps/web/e2e/data-migration-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/migrations/page.tsx
  - apps/web/src/app/orgs/[orgId]/migrations/[migrationId]/page.tsx
  - docs/DATA_MIGRATION.md

### MIGR-016 — Reconciliation checks

- Module: Accounting data migration
- Status: **Tested**
- Notes: Reconciliation checks: opening plus transactions per account against the old system's closing trial balance, with differences listed.
- Evidence:
  - packages/accounting-engine/src/migration.ts
  - packages/accounting-engine/test/migration.test.ts
  - apps/api/src/data-migration
  - apps/api/src/db/collections/data-migrations.ts
  - apps/api/test/data-migration.e2e.test.ts
  - apps/web/e2e/data-migration-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/migrations/page.tsx
  - apps/web/src/app/orgs/[orgId]/migrations/[migrationId]/page.tsx
  - docs/DATA_MIGRATION.md

### MIGR-017 — Migration preview

- Module: Accounting data migration
- Status: **Tested**
- Notes: Migration preview: opening journal, entries by month and the first 50 entries, contacts to create, every problem by file and row; posting requires the preview's fingerprint.
- Evidence:
  - packages/accounting-engine/src/migration.ts
  - packages/accounting-engine/test/migration.test.ts
  - apps/api/src/data-migration
  - apps/api/src/db/collections/data-migrations.ts
  - apps/api/test/data-migration.e2e.test.ts
  - apps/web/e2e/data-migration-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/migrations/page.tsx
  - apps/web/src/app/orgs/[orgId]/migrations/[migrationId]/page.tsx
  - docs/DATA_MIGRATION.md

### MIGR-018 — Rollback for uncommitted imports

- Module: Accounting data migration
- Status: **Tested**
- Notes: Rollback: an uncommitted migration is discarded (staged lines cleared, nothing posted); a committed one is reversed with reversing journals.
- Evidence:
  - packages/accounting-engine/src/migration.ts
  - packages/accounting-engine/test/migration.test.ts
  - apps/api/src/data-migration
  - apps/api/src/db/collections/data-migrations.ts
  - apps/api/test/data-migration.e2e.test.ts
  - apps/web/e2e/data-migration-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/migrations/page.tsx
  - apps/web/src/app/orgs/[orgId]/migrations/[migrationId]/page.tsx
  - docs/DATA_MIGRATION.md

### MIGR-019 — Migration audit reports

- Module: Accounting data migration
- Status: **Tested**
- Notes: Migration audit report (JSON and CSV): files with SHA-256, mapping decisions, checks, journals posted and the audit history with names.
- Evidence:
  - packages/accounting-engine/src/migration.ts
  - packages/accounting-engine/test/migration.test.ts
  - apps/api/src/data-migration
  - apps/api/src/db/collections/data-migrations.ts
  - apps/api/test/data-migration.e2e.test.ts
  - apps/web/e2e/data-migration-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/migrations/page.tsx
  - apps/web/src/app/orgs/[orgId]/migrations/[migrationId]/page.tsx
  - docs/DATA_MIGRATION.md

### MIGR-020 — Never silently alter historical financial data

- Module: Accounting data migration
- Status: **Tested**
- Notes: Never silently alter historical data: a migration only adds journals; existing opening balances are reversed (only when chosen), never edited; a posted migration is taken back only by reversal.
- Evidence:
  - packages/accounting-engine/src/migration.ts
  - packages/accounting-engine/test/migration.test.ts
  - apps/api/src/data-migration
  - apps/api/src/db/collections/data-migrations.ts
  - apps/api/test/data-migration.e2e.test.ts
  - apps/web/e2e/data-migration-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/migrations/page.tsx
  - apps/web/src/app/orgs/[orgId]/migrations/[migrationId]/page.tsx
  - docs/DATA_MIGRATION.md

### SUBS-001 — Create a flexible SaaS billing platform

- Module: Subscription and monetization engine
- Status: **Implementing**
- Notes: Plans, subscriptions, trials, enforcement, online checkout (Stripe, Razorpay), tax invoices, renewals and dunning are built and tested; coupons (SUBS-024), promotions (SUBS-025) and add-on modules (SUBS-017) and extra AI request packs (SUBS-018) are built.
- Evidence:
  - packages/accounting-engine/src/plans.ts
  - packages/accounting-engine/test/plans.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/billing/billing.service.ts
  - apps/api/src/billing/platform-billing.service.ts
  - apps/api/test/plans-subscriptions.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/settings/subscription/page.tsx
  - apps/web/e2e/subscription-flow.test.mjs
  - docs/PLANS_AND_SUBSCRIPTIONS.md
  - packages/accounting-engine/src/subscription-billing.ts
  - packages/accounting-engine/test/subscription-billing.test.ts
  - apps/api/src/billing/payments/subscription-payments.service.ts
  - apps/api/src/billing/payments/gateways.ts
  - apps/api/src/billing/payments/renewals-runner.service.ts
  - apps/api/test/subscription-payments.e2e.test.ts
  - apps/web/src/app/admin/payments/page.tsx
  - apps/web/src/app/admin/invoices/page.tsx
  - apps/web/e2e/subscription-payments-flow.test.mjs
  - docs/SUBSCRIPTION_PAYMENTS.md

### SUBS-002 — India: ₹499/month

- Module: Subscription and monetization engine
- Status: **Tested**
- Notes: Seeded plan price ₹499/month (proposed launch price), editable in Platform administration → Plans.
- Evidence:
  - packages/accounting-engine/src/plans.ts
  - packages/accounting-engine/test/plans.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/billing/billing.service.ts
  - apps/api/src/billing/platform-billing.service.ts
  - apps/api/test/plans-subscriptions.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/settings/subscription/page.tsx
  - apps/web/e2e/subscription-flow.test.mjs
  - docs/PLANS_AND_SUBSCRIPTIONS.md

### SUBS-003 — Global: $9/month

- Module: Subscription and monetization engine
- Status: **Tested**
- Notes: Seeded plan price $9/month for organisations outside India (proposed launch price), editable.
- Evidence:
  - packages/accounting-engine/src/plans.ts
  - packages/accounting-engine/test/plans.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/billing/billing.service.ts
  - apps/api/src/billing/platform-billing.service.ts
  - apps/api/test/plans-subscriptions.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/settings/subscription/page.tsx
  - apps/web/e2e/subscription-flow.test.mjs
  - docs/PLANS_AND_SUBSCRIPTIONS.md

### SUBS-004 — India: ₹1,499/month

- Module: Subscription and monetization engine
- Status: **Tested**
- Notes: Seeded plan price ₹1499/month (proposed launch price), editable in Platform administration → Plans.
- Evidence:
  - packages/accounting-engine/src/plans.ts
  - packages/accounting-engine/test/plans.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/billing/billing.service.ts
  - apps/api/src/billing/platform-billing.service.ts
  - apps/api/test/plans-subscriptions.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/settings/subscription/page.tsx
  - apps/web/e2e/subscription-flow.test.mjs
  - docs/PLANS_AND_SUBSCRIPTIONS.md

### SUBS-005 — Global: $25/month

- Module: Subscription and monetization engine
- Status: **Tested**
- Notes: Seeded plan price $25/month for organisations outside India (proposed launch price), editable.
- Evidence:
  - packages/accounting-engine/src/plans.ts
  - packages/accounting-engine/test/plans.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/billing/billing.service.ts
  - apps/api/src/billing/platform-billing.service.ts
  - apps/api/test/plans-subscriptions.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/settings/subscription/page.tsx
  - apps/web/e2e/subscription-flow.test.mjs
  - docs/PLANS_AND_SUBSCRIPTIONS.md

### SUBS-006 — India: ₹3,499/month

- Module: Subscription and monetization engine
- Status: **Tested**
- Notes: Seeded plan price ₹3499/month (proposed launch price), editable in Platform administration → Plans.
- Evidence:
  - packages/accounting-engine/src/plans.ts
  - packages/accounting-engine/test/plans.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/billing/billing.service.ts
  - apps/api/src/billing/platform-billing.service.ts
  - apps/api/test/plans-subscriptions.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/settings/subscription/page.tsx
  - apps/web/e2e/subscription-flow.test.mjs
  - docs/PLANS_AND_SUBSCRIPTIONS.md

### SUBS-007 — Global: $59/month

- Module: Subscription and monetization engine
- Status: **Tested**
- Notes: Seeded plan price $59/month for organisations outside India (proposed launch price), editable.
- Evidence:
  - packages/accounting-engine/src/plans.ts
  - packages/accounting-engine/test/plans.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/billing/billing.service.ts
  - apps/api/src/billing/platform-billing.service.ts
  - apps/api/test/plans-subscriptions.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/settings/subscription/page.tsx
  - apps/web/e2e/subscription-flow.test.mjs
  - docs/PLANS_AND_SUBSCRIPTIONS.md

### SUBS-008 — India: ₹8,999/month

- Module: Subscription and monetization engine
- Status: **Tested**
- Notes: Seeded plan price ₹8999/month (proposed launch price), editable in Platform administration → Plans.
- Evidence:
  - packages/accounting-engine/src/plans.ts
  - packages/accounting-engine/test/plans.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/billing/billing.service.ts
  - apps/api/src/billing/platform-billing.service.ts
  - apps/api/test/plans-subscriptions.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/settings/subscription/page.tsx
  - apps/web/e2e/subscription-flow.test.mjs
  - docs/PLANS_AND_SUBSCRIPTIONS.md

### SUBS-009 — Global: $149/month

- Module: Subscription and monetization engine
- Status: **Tested**
- Notes: Seeded plan price $149/month for organisations outside India (proposed launch price), editable.
- Evidence:
  - packages/accounting-engine/src/plans.ts
  - packages/accounting-engine/test/plans.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/billing/billing.service.ts
  - apps/api/src/billing/platform-billing.service.ts
  - apps/api/test/plans-subscriptions.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/settings/subscription/page.tsx
  - apps/web/e2e/subscription-flow.test.mjs
  - docs/PLANS_AND_SUBSCRIPTIONS.md

### SUBS-010 — These are proposed launch prices, not final validated commercial rates

- Module: Subscription and monetization engine
- Status: **Tested**
- Notes: Shown on the subscription page and the admin plans page: proposed launch prices, not final.
- Evidence:
  - packages/accounting-engine/src/plans.ts
  - packages/accounting-engine/test/plans.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/billing/billing.service.ts
  - apps/api/src/billing/platform-billing.service.ts
  - apps/api/test/plans-subscriptions.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/settings/subscription/page.tsx
  - apps/web/e2e/subscription-flow.test.mjs
  - docs/PLANS_AND_SUBSCRIPTIONS.md

### SUBS-011 — Build an admin-configurable pricing system

- Module: Subscription and monetization engine
- Status: **Tested**
- Notes: Plans (prices per currency and interval, limits, modules, offered flag, order) edited by super admins, validated and audited.
- Evidence:
  - packages/accounting-engine/src/plans.ts
  - packages/accounting-engine/test/plans.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/billing/billing.service.ts
  - apps/api/src/billing/platform-billing.service.ts
  - apps/api/test/plans-subscriptions.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/settings/subscription/page.tsx
  - apps/web/e2e/subscription-flow.test.mjs
  - docs/PLANS_AND_SUBSCRIPTIONS.md
  - apps/web/src/app/admin/plans/page.tsx

### SUBS-012 — Monthly subscriptions

- Module: Subscription and monetization engine
- Status: **Tested**
- Notes: Monthly billing periods (calendar month, end of month kept).
- Evidence:
  - packages/accounting-engine/src/plans.ts
  - packages/accounting-engine/test/plans.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/billing/billing.service.ts
  - apps/api/src/billing/platform-billing.service.ts
  - apps/api/test/plans-subscriptions.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/settings/subscription/page.tsx
  - apps/web/e2e/subscription-flow.test.mjs
  - docs/PLANS_AND_SUBSCRIPTIONS.md

### SUBS-013 — Annual subscriptions

- Module: Subscription and monetization engine
- Status: **Tested**
- Notes: Annual billing periods at ten months' price.
- Evidence:
  - packages/accounting-engine/src/plans.ts
  - packages/accounting-engine/test/plans.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/billing/billing.service.ts
  - apps/api/src/billing/platform-billing.service.ts
  - apps/api/test/plans-subscriptions.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/settings/subscription/page.tsx
  - apps/web/e2e/subscription-flow.test.mjs
  - docs/PLANS_AND_SUBSCRIPTIONS.md

### SUBS-014 — Free trials

- Module: Subscription and monetization engine
- Status: **Tested**
- Notes: 14-day trial (PLAN_TRIAL_DAYS) of every module for new organisations; admins extend trials; read-only (not locked) when it ends.
- Evidence:
  - packages/accounting-engine/src/plans.ts
  - packages/accounting-engine/test/plans.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/billing/billing.service.ts
  - apps/api/src/billing/platform-billing.service.ts
  - apps/api/test/plans-subscriptions.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/settings/subscription/page.tsx
  - apps/web/e2e/subscription-flow.test.mjs
  - docs/PLANS_AND_SUBSCRIPTIONS.md

### SUBS-015 — Plan upgrades

- Module: Subscription and monetization engine
- Status: **Tested**
- Notes: Upgrades in a paid period are charged online for the days left (upgradeCharge) and take effect on payment; the period end is kept.
- Evidence:
  - packages/accounting-engine/src/plans.ts
  - packages/accounting-engine/test/plans.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/billing/billing.service.ts
  - apps/api/src/billing/platform-billing.service.ts
  - apps/api/test/plans-subscriptions.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/settings/subscription/page.tsx
  - apps/web/e2e/subscription-flow.test.mjs
  - docs/PLANS_AND_SUBSCRIPTIONS.md
  - packages/accounting-engine/src/subscription-billing.ts
  - packages/accounting-engine/test/subscription-billing.test.ts
  - apps/api/src/billing/payments/subscription-payments.service.ts
  - apps/api/src/billing/payments/gateways.ts
  - apps/api/src/billing/payments/renewals-runner.service.ts
  - apps/api/test/subscription-payments.e2e.test.ts
  - apps/web/src/app/admin/payments/page.tsx
  - apps/web/src/app/admin/invoices/page.tsx
  - apps/web/e2e/subscription-payments-flow.test.mjs
  - docs/SUBSCRIPTION_PAYMENTS.md

### SUBS-016 — Plan downgrades

- Module: Subscription and monetization engine
- Status: **Tested**
- Notes: A cheaper plan or another billing interval in a paid period is scheduled: the renewal invoice is for it; refused while members exceed it.
- Evidence:
  - packages/accounting-engine/src/plans.ts
  - packages/accounting-engine/test/plans.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/billing/billing.service.ts
  - apps/api/src/billing/platform-billing.service.ts
  - apps/api/test/plans-subscriptions.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/settings/subscription/page.tsx
  - apps/web/e2e/subscription-flow.test.mjs
  - docs/PLANS_AND_SUBSCRIPTIONS.md
  - packages/accounting-engine/src/subscription-billing.ts
  - packages/accounting-engine/test/subscription-billing.test.ts
  - apps/api/src/billing/payments/subscription-payments.service.ts
  - apps/api/src/billing/payments/gateways.ts
  - apps/api/src/billing/payments/renewals-runner.service.ts
  - apps/api/test/subscription-payments.e2e.test.ts
  - apps/web/src/app/admin/payments/page.tsx
  - apps/web/src/app/admin/invoices/page.tsx
  - apps/web/e2e/subscription-payments-flow.test.mjs
  - docs/SUBSCRIPTION_PAYMENTS.md

### SUBS-017 — Add-on modules

- Module: Subscription and monetization engine
- Status: **Tested**
- Notes: Payroll, foreign currencies and group consolidation can be added to a plan that lacks them, priced per currency and billing by platform administrators. Added at checkout (an upgrade for the days left mid-period), removed at the renewal, carried on renewal invoices, listed on the tax invoice, and counted for module access. The AI assistant is not an add-on (its use is set by a plan's AI requests).
- Evidence:
  - packages/accounting-engine/src/add-ons.ts
  - packages/accounting-engine/test/add-ons.test.ts
  - apps/api/src/billing/add-ons.service.ts
  - apps/api/src/billing/payments/subscription-payments.service.ts
  - apps/api/src/auth/guards.ts
  - apps/api/src/db/migrations/20270110100000_add_ons.ts
  - apps/api/test/subscription-add-ons.e2e.test.ts
  - apps/web/src/app/admin/plans/page.tsx
  - apps/web/src/app/orgs/[orgId]/settings/subscription/page.tsx
  - apps/web/e2e/subscription-add-ons-flow.test.mjs
  - docs/SUBSCRIPTION_PAYMENTS.md

### SUBS-018 — Usage-based AI credits

- Module: Subscription and monetization engine
- Status: **Tested**
- Notes: Each plan's monthly AI requests are metered and enforced before every model call (429 AI_CREDITS_USED_UP). Platform administrators offer packs of extra requests (INR and USD); owners buy one under Usage through a CREDITS tax invoice paid online, and its requests are used after the plan's, from the pack expiring first, for a year from payment.
- Evidence:
  - packages/accounting-engine/src/usage.ts
  - packages/accounting-engine/test/usage.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/usage/usage.service.ts
  - apps/api/src/usage/usage.controller.ts
  - apps/api/test/usage.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/settings/usage/page.tsx
  - apps/web/src/app/admin/usage/page.tsx
  - apps/web/e2e/usage-flow.test.mjs
  - docs/USAGE_METERING.md
  - apps/api/src/integrations/integrations.service.ts
  - apps/api/src/ai-control/ai-control.service.ts
  - packages/accounting-engine/src/ai-credits.ts
  - packages/accounting-engine/test/ai-credits.test.ts
  - apps/api/src/billing/ai-credits.service.ts
  - apps/api/src/db/migrations/20270111100000_ai_credit_packs.ts
  - apps/api/src/billing/payments/subscription-payments.service.ts
  - apps/api/test/subscription-ai-credits.e2e.test.ts
  - apps/web/src/app/admin/plans/page.tsx
  - apps/web/e2e/subscription-ai-credits-flow.test.mjs
  - docs/SUBSCRIPTION_PAYMENTS.md

### SUBS-019 — Document processing quotas

- Module: Subscription and monetization engine
- Status: **Tested**
- Notes: Each plan's monthly uploads are counted per stored attachment and enforced inside the upload's transaction under a per-organisation lock (429 UPLOAD_LIMIT_REACHED); refused and duplicate files are not counted.
- Evidence:
  - packages/accounting-engine/src/usage.ts
  - packages/accounting-engine/test/usage.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/usage/usage.service.ts
  - apps/api/src/usage/usage.controller.ts
  - apps/api/test/usage.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/settings/usage/page.tsx
  - apps/web/src/app/admin/usage/page.tsx
  - apps/web/e2e/usage-flow.test.mjs
  - docs/USAGE_METERING.md
  - apps/api/src/attachments/attachments.service.ts

### SUBS-020 — User-based licensing

- Module: Subscription and monetization engine
- Status: **Tested**
- Notes: Member limits per plan, counting open invitations, on adding, inviting and accepting.
- Evidence:
  - packages/accounting-engine/src/plans.ts
  - packages/accounting-engine/test/plans.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/billing/billing.service.ts
  - apps/api/src/billing/platform-billing.service.ts
  - apps/api/test/plans-subscriptions.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/settings/subscription/page.tsx
  - apps/web/e2e/subscription-flow.test.mjs
  - docs/PLANS_AND_SUBSCRIPTIONS.md

### SUBS-021 — Multi-entity add-ons

- Module: Subscription and monetization engine
- Status: **Tested**
- Notes: Extra entities priced in Platform admin (INR/USD, monthly/annual, most per subscription). An owner of both organisations puts another organisation on a paid subscription from Settings → Subscription; the covered organisation's subscription mirrors the paying one (plan, add-ons, status, period) so module, limit and access checks follow it; each entity is a line on the paying organisation's renewal invoice (first charged at the next renewal); covered ones follow payments, activation, cancellation and complimentary changes; taking off (either side) runs to the end of the paid period. Refusals: not owner of both, trial, contract, already covered, own paid period, limit.
- Evidence:
  - packages/accounting-engine/src/multi-entity.ts
  - packages/accounting-engine/test/multi-entity.test.ts
  - apps/api/src/billing/entities.service.ts
  - apps/api/src/billing/payments/subscription-payments.service.ts
  - apps/api/test/multi-entity.e2e.test.ts
  - apps/web/e2e/multi-entity-flow.test.mjs
  - apps/web/src/components/billing/entities-card.tsx
  - docs/SUBSCRIPTION_PAYMENTS.md

### SUBS-023 — Enterprise contracts

- Module: Subscription and monetization engine
- Status: **Tested**
- Notes: Enterprise contracts recorded by platform administrators: plan, monthly or annual price, term and limits that differ from the plan; the first period starts with the contract reference or at the next renewal; renewals are invoiced at the contract price while the term covers them, then at list price; the organisation cannot change plan itself while one runs; ended early with a reason.
- Evidence:
  - packages/accounting-engine/src/plans.ts
  - packages/accounting-engine/test/plans.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/billing/billing.service.ts
  - apps/api/src/billing/platform-billing.service.ts
  - apps/api/test/plans-subscriptions.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/settings/subscription/page.tsx
  - apps/web/e2e/subscription-flow.test.mjs
  - docs/PLANS_AND_SUBSCRIPTIONS.md
  - packages/accounting-engine/src/enterprise-contracts.ts
  - packages/accounting-engine/test/enterprise-contracts.test.ts
  - apps/api/src/billing/enterprise-contracts.service.ts
  - apps/api/src/billing/contract-terms.ts
  - apps/api/src/db/migrations/20270112100000_enterprise_contracts.ts
  - apps/api/test/subscription-enterprise-contracts.e2e.test.ts
  - apps/web/src/app/admin/contracts/page.tsx
  - apps/web/e2e/subscription-enterprise-contracts-flow.test.mjs

### SUBS-024 — Coupons

- Module: Subscription and monetization engine
- Status: **Tested**
- Notes: Percentage or fixed-amount coupons, limited by plan, billing, number of organisations and a use-by date, for the first 1-36 payments or every payment. Taken off before GST at checkout and on renewals while payments are left; shown on the tax invoice; usage and money taken off in Platform admin → Coupons. A coupon never takes a payment to nothing.
- Evidence:
  - packages/accounting-engine/src/coupons.ts
  - packages/accounting-engine/test/coupons.test.ts
  - apps/api/src/billing/payments/coupons.service.ts
  - apps/api/src/billing/payments/subscription-payments.service.ts
  - apps/api/src/db/migrations/20270108100000_coupons.ts
  - apps/api/test/subscription-coupons.e2e.test.ts
  - apps/web/src/app/admin/coupons/page.tsx
  - apps/web/src/app/orgs/[orgId]/settings/subscription/page.tsx
  - apps/web/e2e/subscription-coupons-flow.test.mjs
  - docs/SUBSCRIPTION_PAYMENTS.md

### SUBS-025 — Promotional pricing

- Module: Subscription and monetization engine
- Status: **Tested**
- Notes: Promotions are coupons applied automatically: shown beside the plans they fit with their last day, and the one taking the most off is applied at checkout without a code for organisations that have not used it. Never stacked with a coupon; not applied to runner-issued renewals.
- Evidence:
  - apps/api/src/billing/payments/coupons.service.ts
  - apps/api/src/db/migrations/20270109100000_promotions.ts
  - apps/api/test/subscription-coupons.e2e.test.ts
  - apps/web/src/app/admin/coupons/page.tsx
  - apps/web/src/app/orgs/[orgId]/settings/subscription/page.tsx
  - apps/web/e2e/subscription-coupons-flow.test.mjs
  - docs/SUBSCRIPTION_PAYMENTS.md

### SUBS-026 — Regional pricing

- Module: Subscription and monetization engine
- Status: **Tested**
- Notes: INR prices for organisations in India and USD elsewhere, per plan.
- Evidence:
  - packages/accounting-engine/src/plans.ts
  - packages/accounting-engine/test/plans.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/billing/billing.service.ts
  - apps/api/src/billing/platform-billing.service.ts
  - apps/api/test/plans-subscriptions.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/settings/subscription/page.tsx
  - apps/web/e2e/subscription-flow.test.mjs
  - docs/PLANS_AND_SUBSCRIPTIONS.md

### SUBS-027 — Tax on subscriptions

- Module: Subscription and monetization engine
- Status: **Tested**
- Notes: GST on subscription invoices from an Indian supplier with a GSTIN: CGST+SGST in the same state (or state unknown), IGST in another state, zero-rated export outside India. No tax computed for a supplier outside India.
- Evidence:
  - packages/accounting-engine/src/subscription-billing.ts
  - packages/accounting-engine/test/subscription-billing.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/billing/payments/subscription-payments.service.ts
  - apps/api/src/billing/payments/gateways.ts
  - apps/api/src/billing/payments/renewals-runner.service.ts
  - apps/api/test/subscription-payments.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/settings/subscription/page.tsx
  - apps/web/src/app/admin/payments/page.tsx
  - apps/web/src/app/admin/invoices/page.tsx
  - apps/web/e2e/subscription-payments-flow.test.mjs
  - docs/SUBSCRIPTION_PAYMENTS.md

### SUBS-028 — Automated renewals

- Module: Subscription and monetization engine
- Status: **Tested**
- Notes: Renewal invoices are issued automatically 7 days before the period ends and paid by the customer (online or by transfer). Cards and UPI AutoPay are not charged automatically.
- Evidence:
  - packages/accounting-engine/src/subscription-billing.ts
  - packages/accounting-engine/test/subscription-billing.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/billing/payments/subscription-payments.service.ts
  - apps/api/src/billing/payments/gateways.ts
  - apps/api/src/billing/payments/renewals-runner.service.ts
  - apps/api/test/subscription-payments.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/settings/subscription/page.tsx
  - apps/web/src/app/admin/payments/page.tsx
  - apps/web/src/app/admin/invoices/page.tsx
  - apps/web/e2e/subscription-payments-flow.test.mjs
  - docs/SUBSCRIPTION_PAYMENTS.md

### SUBS-029 — Payment failure handling

- Module: Subscription and monetization engine
- Status: **Tested**
- Notes: Unpaid renewals go to 7 days grace, then read-only; a wrong amount or a payment on a replaced invoice is recorded and not applied; a cancelled payment can be retried; a late renewal starts from the day paid.
- Evidence:
  - packages/accounting-engine/src/subscription-billing.ts
  - packages/accounting-engine/test/subscription-billing.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/billing/payments/subscription-payments.service.ts
  - apps/api/src/billing/payments/gateways.ts
  - apps/api/src/billing/payments/renewals-runner.service.ts
  - apps/api/test/subscription-payments.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/settings/subscription/page.tsx
  - apps/web/src/app/admin/payments/page.tsx
  - apps/web/src/app/admin/invoices/page.tsx
  - apps/web/e2e/subscription-payments-flow.test.mjs
  - docs/SUBSCRIPTION_PAYMENTS.md

### SUBS-030 — Dunning workflows

- Module: Subscription and monetization engine
- Status: **Tested**
- Notes: Reminders once per invoice and stage (upcoming, due, final, lapsed), emailed to owners and admins through the organisation’s email set-up, and recorded in the subscription history.
- Evidence:
  - packages/accounting-engine/src/subscription-billing.ts
  - packages/accounting-engine/test/subscription-billing.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/billing/payments/subscription-payments.service.ts
  - apps/api/src/billing/payments/gateways.ts
  - apps/api/src/billing/payments/renewals-runner.service.ts
  - apps/api/test/subscription-payments.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/settings/subscription/page.tsx
  - apps/web/src/app/admin/payments/page.tsx
  - apps/web/src/app/admin/invoices/page.tsx
  - apps/web/e2e/subscription-payments-flow.test.mjs
  - docs/SUBSCRIPTION_PAYMENTS.md

### SUBS-031 — Subscription invoices

- Module: Subscription and monetization engine
- Status: **Tested**
- Notes: Payment request while unpaid; tax invoice numbered on payment (PREFIX/YY-YY/NNNNN, at most 16 characters, a series per financial year); printable; final once paid or void.
- Evidence:
  - packages/accounting-engine/src/subscription-billing.ts
  - packages/accounting-engine/test/subscription-billing.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/billing/payments/subscription-payments.service.ts
  - apps/api/src/billing/payments/gateways.ts
  - apps/api/src/billing/payments/renewals-runner.service.ts
  - apps/api/test/subscription-payments.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/settings/subscription/page.tsx
  - apps/web/src/app/admin/payments/page.tsx
  - apps/web/src/app/admin/invoices/page.tsx
  - apps/web/e2e/subscription-payments-flow.test.mjs
  - docs/SUBSCRIPTION_PAYMENTS.md

### SUBS-032 — Maintain clear distinctions between platform subscription billing and customers' own accounting transactions

- Module: Subscription and monetization engine
- Status: **Tested**
- Notes: Subscriptions in their own tables and history, never posted to an organisation's books; the page says so.
- Evidence:
  - packages/accounting-engine/src/plans.ts
  - packages/accounting-engine/test/plans.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/billing/billing.service.ts
  - apps/api/src/billing/platform-billing.service.ts
  - apps/api/test/plans-subscriptions.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/settings/subscription/page.tsx
  - apps/web/e2e/subscription-flow.test.mjs
  - docs/PLANS_AND_SUBSCRIPTIONS.md

### ADMIN-001 — Create a dedicated SaaS administration application

- Module: Platform super admin
- Status: **Tested**
- Notes: A dedicated platform administration area (/admin) of the web app with its own layout and API (/v1/admin), for people with a platform role (SUPER_ADMIN, SUPPORT); first administrator via the admin:grant command.
- Evidence:
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/admin/admin.service.ts
  - apps/api/src/admin/admin.controller.ts
  - apps/api/src/auth/guards.ts
  - apps/api/test/platform-admin.e2e.test.ts
  - apps/web/src/app/admin/layout.tsx
  - apps/web/e2e/platform-admin-flow.test.mjs
  - docs/PLATFORM_ADMINISTRATION.md

### ADMIN-002 — Tenant management

- Module: Platform super admin
- Status: **Tested**
- Notes: Tenants (organisations) listed and searched by name, member email or id, with country, region, members, owners and status; overview counts.
- Evidence:
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/admin/admin.service.ts
  - apps/api/src/admin/admin.controller.ts
  - apps/api/src/auth/guards.ts
  - apps/api/test/platform-admin.e2e.test.ts
  - apps/web/src/app/admin/layout.tsx
  - apps/web/e2e/platform-admin-flow.test.mjs
  - docs/PLATFORM_ADMINISTRATION.md
  - apps/web/src/app/admin/organisations/page.tsx

### ADMIN-003 — Organization management

- Module: Platform super admin
- Status: **Tested**
- Notes: Organisation detail (metadata and members only), suspension with a reason shown to members (read-only, 423 ORG_SUSPENDED on changes) and reinstatement, written to the organisation's own audit trail.
- Evidence:
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/admin/admin.service.ts
  - apps/api/src/admin/admin.controller.ts
  - apps/api/src/auth/guards.ts
  - apps/api/test/platform-admin.e2e.test.ts
  - apps/web/src/app/admin/layout.tsx
  - apps/web/e2e/platform-admin-flow.test.mjs
  - docs/PLATFORM_ADMINISTRATION.md
  - apps/web/src/app/admin/organisations/[id]/page.tsx

### ADMIN-004 — User management

- Module: Platform super admin
- Status: **Tested**
- Notes: Invite links (token hash stored, 7 days, only the invited email can accept, one use), new link and revoke, role changes within what the actor may grant, removing members, and at least one owner kept (service and trigger). Talk2Tax does not send email; the inviter shares the link. Platform administration adds people search, disable/enable with reason, sign out everywhere and platform roles (at least one super admin kept).
- Evidence:
  - apps/api/src/organizations/invitations.service.ts
  - apps/api/test/invitations.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/members
  - apps/web/src/app/invite
  - apps/web/e2e/members-flow.test.mjs
  - apps/api/src/admin/admin.service.ts
  - apps/web/src/app/admin/people/page.tsx
  - apps/web/e2e/platform-admin-flow.test.mjs

### ADMIN-005 — Subscription management

- Module: Platform super admin
- Status: **Tested**
- Notes: Subscriptions in Platform administration: filter, activate with payment reference, extend trials, cancel, complimentary.
- Evidence:
  - packages/accounting-engine/src/plans.ts
  - packages/accounting-engine/test/plans.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/billing/billing.service.ts
  - apps/api/src/billing/platform-billing.service.ts
  - apps/api/test/plans-subscriptions.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/settings/subscription/page.tsx
  - apps/web/e2e/subscription-flow.test.mjs
  - docs/PLANS_AND_SUBSCRIPTIONS.md
  - apps/web/src/app/admin/subscriptions/page.tsx

### ADMIN-006 — Plan management

- Module: Platform super admin
- Status: **Tested**
- Notes: Plan management in Platform administration.
- Evidence:
  - packages/accounting-engine/src/plans.ts
  - packages/accounting-engine/test/plans.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/billing/billing.service.ts
  - apps/api/src/billing/platform-billing.service.ts
  - apps/api/test/plans-subscriptions.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/settings/subscription/page.tsx
  - apps/web/e2e/subscription-flow.test.mjs
  - docs/PLANS_AND_SUBSCRIPTIONS.md
  - apps/web/src/app/admin/plans/page.tsx

### ADMIN-007 — Feature flags

- Module: Platform super admin
- Status: **Tested**
- Notes: Flags declared in code with defaults; administrators switch one off for everyone, roll it out to a stable hashed share of organisations, or set it for one organisation (kept in that organisation's audit trail). The API refuses a switched-off module with 403 FEATURE_OFF and the menu hides it. Four modules are behind flags so far.
- Evidence:
  - packages/accounting-engine/src/feature-flags.ts
  - packages/accounting-engine/test/feature-flags.test.ts
  - apps/api/src/operations/flags.service.ts
  - apps/api/src/auth/guards.ts
  - apps/web/src/app/admin/flags/page.tsx
  - apps/web/src/lib/nav.ts
  - apps/web/test/nav.test.ts
  - packages/accounting-engine/src/operations.ts
  - packages/accounting-engine/test/operations.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/operations/operations.controller.ts
  - apps/api/test/operations.e2e.test.ts
  - apps/web/e2e/operations-flow.test.mjs
  - docs/OPERATIONS.md

### ADMIN-008 — AI usage monitoring

- Module: Platform super admin
- Status: **Tested**
- Notes: Platform admin → Usage: AI requests and tokens and uploads per organisation per month against each plan, fullest first, with totals and organisations at or near a limit.
- Evidence:
  - packages/accounting-engine/src/usage.ts
  - packages/accounting-engine/test/usage.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/usage/usage.service.ts
  - apps/api/src/usage/usage.controller.ts
  - apps/api/test/usage.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/settings/usage/page.tsx
  - apps/web/src/app/admin/usage/page.tsx
  - apps/web/e2e/usage-flow.test.mjs
  - docs/USAGE_METERING.md

### ADMIN-009 — AI model configuration

- Module: Platform super admin
- Status: **Tested**
- Notes: AI model configuration for the platform is Platform admin > AI (SEC-034): super admins choose the models allowed across Talk2Tax, with a reason and an insert-only audited history, and can stop AI for every organisation at once. Organisations narrow the list and set their own keys under Settings > Integrations. No per-plan model tiers.
- Evidence:
  - apps/api/src/ai-control/model-access.ts
  - apps/api/src/ai-control/platform-ai.controller.ts
  - apps/web/src/app/admin/ai/page.tsx
  - apps/api/test/model-access.e2e.test.ts
  - apps/web/e2e/model-access-flow.test.mjs

### ADMIN-010 — API usage monitoring

- Module: Platform super admin
- Status: **Tested**
- Notes: Requests per route pattern over the last 15 minutes: counts, 4xx and 5xx, p50 and p95, and requests per minute. In memory per API server instance; not aggregated across instances.
- Evidence:
  - apps/api/src/operations/metrics.service.ts
  - apps/api/src/operations/request-context.ts
  - apps/api/src/operations/system.service.ts
  - apps/web/src/app/admin/system/page.tsx
  - packages/accounting-engine/src/operations.ts
  - packages/accounting-engine/test/operations.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/operations/operations.controller.ts
  - apps/api/test/operations.e2e.test.ts
  - apps/web/e2e/operations-flow.test.mjs
  - docs/OPERATIONS.md

### ADMIN-011 — Infrastructure monitoring

- Module: Platform super admin
- Status: **Tested**
- Notes: System health measured on request: database latency, size, connections, PostgreSQL version and migrations; API version, uptime, memory and load; each background runner's last pass, duration, failures and lateness. No external metrics system or alerting to an on-call service yet.
- Evidence:
  - apps/api/src/operations/system.service.ts
  - apps/api/src/operations/heartbeats.service.ts
  - apps/web/src/app/admin/system/page.tsx
  - packages/accounting-engine/src/operations.ts
  - packages/accounting-engine/test/operations.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/operations/operations.controller.ts
  - apps/api/test/operations.e2e.test.ts
  - apps/web/e2e/operations-flow.test.mjs
  - docs/OPERATIONS.md

### ADMIN-012 — Support ticket management

- Module: Platform super admin
- Status: **Tested**
- Notes: Tickets with topic and urgency, first-answer and resolution targets by urgency (1h/8h urgent to 72h/7d low, clock hours), a queue ordered by whose turn it is and the nearest target, assignment, internal notes never shown to the customer, replies emailed through the organisation's mail set-up, append-only messages, every status change in the organisation's audit chain.
- Evidence:
  - packages/accounting-engine/src/support.ts
  - packages/accounting-engine/test/support.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/support/support.service.ts
  - apps/api/src/support/support.controller.ts
  - apps/api/test/support.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/support/page.tsx
  - apps/web/src/app/orgs/[orgId]/support/[ticketId]/page.tsx
  - apps/web/src/app/admin/support/page.tsx
  - apps/web/src/app/admin/support/[ticketId]/page.tsx
  - apps/web/e2e/support-flow.test.mjs
  - docs/SUPPORT.md

### ADMIN-013 — Audit log search

- Module: Platform super admin
- Status: **Tested**
- Notes: Platform admin > Audit log search: staff actions (platform.*), support access, security events and security alerts from the audit trail, filtered by kind, action, person, organisation and days, paged by event id. Never an organisation's bookkeeping events; member-caused events show only safe details (IP, reason, roles, counts). No export or saved searches.
- Evidence:
  - apps/api/src/platform-audit/platform-audit.service.ts
  - apps/api/src/platform-audit/platform-audit.controller.ts
  - apps/web/src/app/admin/audit/page.tsx
  - apps/api/test/platform-audit.e2e.test.ts
  - apps/web/e2e/admin-audit-flow.test.mjs
  - docs/SECURITY.md

### ADMIN-014 — Integration health

- Module: Platform super admin
- Status: **Tested**
- Notes: Platform admin > Integration health: AI and email settings by last test, connected apps by status and sync, bank provider keys and bank connections (sync errors, lapsed consent), and automation webhooks and API calls by each organisation's latest delivery in 7 days; counted per integration (healthy, some failing, mostly failing, not used) with a needs-attention list. Measured on request from recorded state; no active probing, history or alerts.
- Evidence:
  - packages/accounting-engine/src/platform-integration-health.ts
  - packages/accounting-engine/test/platform-integration-health.test.ts
  - apps/api/src/platform-integrations/platform-integrations.service.ts
  - apps/web/src/app/admin/integrations/page.tsx
  - apps/api/test/platform-integrations.e2e.test.ts
  - apps/web/e2e/admin-integration-health-flow.test.mjs
  - docs/OPERATIONS.md

### ADMIN-015 — Billing management

- Module: Platform super admin
- Status: **Tested**
- Notes: Platform admin → Invoices (all subscription invoices, record a payment by hand, void, ask the gateway, issue due renewals, gateway notices) and → Payments (gateways and seller details).
- Evidence:
  - packages/accounting-engine/src/subscription-billing.ts
  - packages/accounting-engine/test/subscription-billing.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/billing/payments/subscription-payments.service.ts
  - apps/api/src/billing/payments/gateways.ts
  - apps/api/src/billing/payments/renewals-runner.service.ts
  - apps/api/test/subscription-payments.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/settings/subscription/page.tsx
  - apps/web/src/app/admin/payments/page.tsx
  - apps/web/src/app/admin/invoices/page.tsx
  - apps/web/e2e/subscription-payments-flow.test.mjs
  - docs/SUBSCRIPTION_PAYMENTS.md

### ADMIN-016 — Product analytics

- Module: Platform super admin
- Status: **Tested**
- Notes: Platform admin > Product analytics: active and new organisations, active people (day, 7, 30 days) and sign-ups, and adoption of 14 product areas with change against the period before, for 7, 30 or 90 days, from audit-trail action counts. Counts only, no organisation named. Not covered: page views, funnels, retention cohorts, per-plan breakdowns.
- Evidence:
  - packages/accounting-engine/src/product-analytics.ts
  - packages/accounting-engine/test/product-analytics.test.ts
  - apps/api/src/product-analytics/product-analytics.service.ts
  - apps/web/src/app/admin/product-analytics/page.tsx
  - apps/api/test/product-analytics.e2e.test.ts
  - apps/web/e2e/admin-product-analytics-flow.test.mjs
  - docs/OPERATIONS.md

### ADMIN-017 — Error monitoring

- Module: Platform super admin
- Status: **Tested**
- Notes: Every unexpected 5xx is recorded with its request id (shown to the person as a reference), grouped by error kind, code location and route; findable by reference; resolve and reopen; a resolved group that recurs opens again. Occurrences kept 30 days. Errors in the web app's browser code are not collected yet.
- Evidence:
  - apps/api/src/operations/errors.service.ts
  - apps/api/src/common/errors.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/web/src/app/admin/errors/page.tsx
  - apps/web/src/app/admin/errors/[id]/page.tsx
  - apps/web/src/lib/api.ts
  - packages/accounting-engine/src/operations.ts
  - packages/accounting-engine/test/operations.test.ts
  - apps/api/src/operations/operations.controller.ts
  - apps/api/test/operations.e2e.test.ts
  - apps/web/e2e/operations-flow.test.mjs
  - docs/OPERATIONS.md

### ADMIN-018 — Security alerts

- Module: Platform super admin
- Status: **Tested**
- Notes: Security alerts for platform staff are Platform admin > Security monitoring (SEC-023): security events read from the audit trail, six alert rules (lockouts, failed two-step codes and others), filtered by severity and acknowledged with a note. No paging or email to an on-call rota.
- Evidence:
  - apps/api/src/security-monitor/security-monitor.service.ts
  - apps/web/src/app/admin/security/page.tsx
  - apps/api/test/security-monitor.e2e.test.ts
  - apps/web/e2e/security-monitoring-flow.test.mjs

### ADMIN-019 — System announcements

- Module: Platform super admin
- Status: **Tested**
- Notes: Announcements with tone, start and optional end, withdrawn early if needed, shown on every page to everyone signed in.
- Evidence:
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/admin/admin.service.ts
  - apps/api/src/admin/admin.controller.ts
  - apps/api/src/auth/guards.ts
  - apps/api/test/platform-admin.e2e.test.ts
  - apps/web/src/app/admin/layout.tsx
  - apps/web/e2e/platform-admin-flow.test.mjs
  - docs/PLATFORM_ADMINISTRATION.md
  - apps/web/src/app/admin/announcements/page.tsx
  - apps/web/src/components/shell.tsx

### ADMIN-020 — Maintenance controls

- Module: Platform super admin
- Status: **Tested**
- Notes: Start now or schedule a maintenance window with a message and expected end. While in progress every change by anyone but platform staff is refused (503 MAINTENANCE with Retry-After); reads, sign-in and payment webhooks keep working, background runners skip their passes, and a banner shows on every page including sign-in.
- Evidence:
  - apps/api/src/operations/maintenance.service.ts
  - apps/api/src/auth/guards.ts
  - apps/web/src/app/admin/maintenance/page.tsx
  - apps/web/src/components/maintenance-banner.tsx
  - apps/web/src/app/api/status/route.ts
  - packages/accounting-engine/src/operations.ts
  - packages/accounting-engine/test/operations.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/operations/operations.controller.ts
  - apps/api/test/operations.e2e.test.ts
  - apps/web/e2e/operations-flow.test.mjs
  - docs/OPERATIONS.md

### ADMIN-021 — Super Admin access must not automatically grant unrestricted access to tenant financial data

- Module: Platform super admin
- Status: **Tested**
- Notes: Platform roles never grant organisation routes (membership still required, 404 otherwise); admin views select metadata columns only; tested that a super admin gets 404 on an organisation's accounts and journals. Since M9 slice 4 the one exception is support access the organisation grants itself (ADMIN-022): read-only, time-limited and logged.
- Evidence:
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/admin/admin.service.ts
  - apps/api/src/admin/admin.controller.ts
  - apps/api/src/auth/guards.ts
  - apps/api/test/platform-admin.e2e.test.ts
  - apps/web/src/app/admin/layout.tsx
  - apps/web/e2e/platform-admin-flow.test.mjs
  - docs/PLATFORM_ADMINISTRATION.md
  - apps/api/test/support.e2e.test.ts

### ADMIN-022 — Implement controlled support access with explicit authorization, logging and expiration

- Module: Platform super admin
- Status: **Tested**
- Notes: Only an owner or admin can grant; 1 to 72 hours with a reason, optionally tied to a ticket; one grant at a time; revocable; support staff get viewer rights for GET requests only (writes 403 SUPPORT_READ_ONLY); every request logged in an append-only table the organisation sees; grants can only be revoked once (database trigger).
- Evidence:
  - packages/accounting-engine/src/support.ts
  - packages/accounting-engine/test/support.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/support/support.service.ts
  - apps/api/src/support/support.controller.ts
  - apps/api/test/support.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/support/page.tsx
  - apps/web/src/app/orgs/[orgId]/support/[ticketId]/page.tsx
  - apps/web/src/app/admin/support/page.tsx
  - apps/web/src/app/admin/support/[ticketId]/page.tsx
  - apps/web/e2e/support-flow.test.mjs
  - docs/SUPPORT.md
  - apps/api/src/support/support-access.service.ts
  - apps/api/src/auth/guards.ts
  - apps/web/src/components/support/access-card.tsx
  - apps/web/src/components/shell.tsx
  - apps/web/src/lib/org.ts

### MOB-001 — Create a responsive web application first

- Module: Mobile experience
- Status: **Implementing**
- Notes: Layouts are responsive and checked at phone width; no dedicated mobile navigation pattern yet.
- Evidence:
  - apps/web/src

### MOB-007 — Approval management

- Module: Mobile experience
- Status: **Implementing**
- Notes: Approvals work in the responsive web app at phone width; no mobile app.
- Evidence:
  - apps/web/src/components/expenses/claims-list.tsx

### PERF-001 — Thousands of organizations

- Module: Performance and scalability
- Status: **Tested**
- Notes: Background work stays bounded with thousands of organisations: alert checks rotate through org_rotations (due by index, claimed, at most 200 looked at per pass); scheduled reports read only due schedules in pages (no 5,000 cap); close auto-start pages; every tenant collection has an orgId-first index (checked).
- Evidence:
  - apps/api/src/operations/org-rotation.service.ts
  - apps/api/src/alerts/alerts-runner.service.ts
  - apps/api/test/many-organisations.e2e.test.ts
  - docs/MANY_ORGANISATIONS.md

### PERF-002 — Large transaction volumes

- Module: Performance and scalability
- Status: **Tested**
- Notes: Ageing p95 226 ms at 2,000 invoices, 491 ms at 5,000 (one dev machine); grows with open invoices. One organisation; no payments seeded.
- Evidence:
  - scripts/volume-test.mjs › reports at volume p95 under 1,000 ms and the books agree (CI step Volume test)
  - apps/api/test/large-volumes.e2e.test.ts
  - docs/PERFORMANCE_BUDGETS.md › Large transaction volumes

### PERF-003 — Concurrent users

- Module: Performance and scalability
- Status: **Tested**
- Notes: 28 people at 3 requests a second on one machine. With 8 people in one organisation, its posting p95 was 706 to 725 ms on the dev container, after postings of one organisation were made to take turns.
- Evidence:
  - scripts/load-test.mjs › --busy: 8 people in one organisation plus 20 in others, reads and posting held to the budgets (CI step Load test)
  - apps/api/test/large-volumes.e2e.test.ts › many postings into one organisation at once
  - docs/LOAD_TESTING.md › Many people in one organisation

### PERF-004 — Complex reporting

- Module: Performance and scalability
- Status: **Tested**
- Notes: Complex reports (cash flow, statutory with comparatives, cash basis, vendor spend, receivables ledger, KPIs, management and tax reports) timed at volume in CI against complex-reports-at-volume-p95 (1,000 ms); all under 600 ms p95 on 2,000 invoices + 400 bills.
- Evidence:
  - scripts/volume-test.mjs › complex reports p95 under 1,000 ms (CI step Volume test)
  - perf/budgets.json
  - docs/PERFORMANCE_BUDGETS.md › Complex reports at volume

### PERF-005 — AI workload isolation

- Module: Performance and scalability
- Status: **Tested**
- Notes: Every AI call goes through per-server lanes: people's calls before background work, background capped below the total, a per-organisation share, waits then 503 AI_BUSY (decision record AiBusyError); System health shows the AI work lanes.
- Evidence:
  - packages/accounting-engine/src/ai-work-lanes.ts
  - apps/api/src/ai-work/ai-work-pool.service.ts
  - apps/api/test/ai-work-isolation.e2e.test.ts
  - apps/web/e2e/operations-flow.test.mjs
  - docs/AI_WORK_ISOLATION.md

### PERF-006 — Background processing

- Module: Performance and scalability
- Status: **Tested**
- Notes: Eleven background runners in each API process, each with an interval setting (0 = off), reporting every pass to system health (failing, late), paused during maintenance.
- Evidence:
  - apps/api/test/background-jobs.e2e.test.ts
  - apps/api/src/operations/heartbeats.service.ts
  - docs/BACKGROUND_JOBS.md

### PERF-007 — Regional deployments

- Module: Performance and scalability
- Status: **Implemented**
- Notes: One deployment per region (DEPLOYMENT_REGION); organisations tagged with their data region at creation and served only there (421 WRONG_REGION elsewhere, with a link to the home region); audited operator move command. Implemented, not Production ready: no second region is running, and the data copy during a move is a manual database step.
- Evidence:
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/regions/regions.service.ts
  - apps/api/src/regions/move-org.ts
  - apps/api/src/auth/guards.ts
  - apps/api/test/regional-deployment.e2e.test.ts
  - apps/web/src/components/data-region.tsx
  - apps/web/e2e/regional-deployment-flow.test.mjs
  - docs/REGIONAL_DEPLOYMENT.md

### PERF-008 — Horizontal scaling

- Module: Performance and scalability
- Status: **Tested**
- Notes: Several API servers on one database: RATE_LIMIT_STORE=database shares rate-limit windows (atomic upsert, TTL); api_instances lists running servers in System health with problems for per-server rate limits and mixed versions; DB closes last on shutdown.
- Evidence:
  - apps/api/src/operations/api-instances.service.ts
  - apps/api/src/auth/rate-limit.ts
  - apps/api/test/horizontal-scaling.e2e.test.ts
  - apps/api/test/workflow-recovery.e2e.test.ts
  - docs/HORIZONTAL_SCALING.md

### PERF-009 — Database partitioning where justified

- Module: Performance and scalability
- Status: **Tested**
- Notes: Decision: not sharded yet (one replica set holds ~63,000 busy organisation-years at the 2 TB review size). System health card shows sizes vs PARTITIONING_REVIEW_DATABASE_GB/COLLECTION_GB and readiness to shard by orgId; CI baseline stops new unique indexes that block sharding (193 ready, 57 need orgId prefix, 12 global lookups).
- Evidence:
  - apps/api/test/partitioning.e2e.test.ts
  - packages/document-db/test/sharding.test.ts
  - packages/document-db/src/sharding.ts
  - apps/api/src/operations/partitioning.service.ts
  - perf/partitioning-baseline.json
  - apps/web/e2e/operations-flow.test.mjs
  - docs/PARTITIONING.md

### PERF-010 — Caching

- Module: Performance and scalability
- Status: **Tested**
- Notes: Caches the auth guard's per-request lookups only; emptied by this process's writes and a change stream. Reads p95 about a third faster on the dev container; posting unchanged.
- Evidence:
  - packages/document-db/src/read-cache.ts
  - apps/api/test/read-cache.e2e.test.ts
  - docs/READ_CACHE.md

### PERF-011 — Read replicas

- Module: Performance and scalability
- Status: **Tested**
- Notes: MONGODB_REPLICA_READS=reports sends report pages' reads to a secondary (secondaryPreferred, maxStalenessSeconds 120 by default); guards, transactions, writes and read-cache loads stay on the primary; System health shows members and setting.
- Evidence:
  - packages/document-db/src/store.ts
  - apps/api/src/common/replica-reads.interceptor.ts
  - apps/api/test/read-replicas.e2e.test.ts
  - packages/document-db/test/store.test.ts
  - docs/READ_REPLICAS.md

### PERF-012 — Efficient search

- Module: Performance and scalability
- Status: **Tested**
- Notes: Header search walks one index per field (orgId + field), tests the text on index entries and fetches only matching records, at most a page per field; budget search-at-volume-p95 300 ms in the CI volume test.
- Evidence:
  - apps/api/src/graph/record-search.ts
  - apps/api/test/search.e2e.test.ts
  - scripts/volume-test.mjs
  - docs/PERFORMANCE_BUDGETS.md

### PERF-013 — Asynchronous document processing

- Module: Performance and scalability
- Status: **Tested**
- Notes: PDF bills are read in the background: upload answers 202 QUEUED, a worker takes each reading with a lease (once across servers), retries up to 3 times, FAILED with a reason; pages poll until read. Pasted text stays synchronous.
- Evidence:
  - apps/api/src/bill-reader/bill-reader-runner.service.ts
  - apps/api/test/bill-reading-background.e2e.test.ts
  - apps/web/e2e/bill-reader-flow.test.mjs
  - docs/BACKGROUND_JOBS.md

### PERF-014 — Establish measurable performance budgets

- Module: Performance and scalability
- Status: **Tested**
- Notes: Budgets for API reads, posting and dashboard interactions, each with a percentile, a limit, the benchmark that measures it in CI and the test conditions. The load test and the dashboard benchmark read their limits from the file.
- Evidence:
  - perf/budgets.json
  - scripts/check-performance-claims.mjs
  - scripts/check-performance-claims.test.mjs
  - docs/PERFORMANCE_BUDGETS.md

### PERF-015 — Typical dashboard interaction under two seconds under defined test conditions

- Module: Performance and scalability
- Status: **Tested**
- Notes: p95 of 5 timed runs after a warm-up, production build, Chromium 1440x900, 120 invoices/40 bills/20 customers: open dashboard, drill down to receivables ageing, back. Measured on the CI runner and one dev machine only (about 0.5-0.6 s against 2 s).
- Evidence:
  - apps/web/e2e/dashboard-performance.test.mjs
  - perf/budgets.json
  - docs/PERFORMANCE_BUDGETS.md

### PERF-016 — Common API reads under 300 milliseconds at the 95th percentile under defined load

- Module: Performance and scalability
- Status: **Tested**
- Notes: Measured on the CI runner and one dev machine only.
- Evidence:
  - scripts/load-test.mjs › common reads p95 under 300 ms (CI step Load test)

### PERF-017 — Financial posting with transactional consistency

- Module: Performance and scalability
- Status: **Tested**
- Notes: Correctness under concurrency is tested; posting p95 under load is checked by the load test (budget 1,000 ms).
- Evidence:
  - apps/api/test/ledger.e2e.test.ts › idempotency and concurrency
  - scripts/load-test.mjs › posting under load, books checked afterwards

### PERF-018 — No cross-tenant data exposure

- Module: Performance and scalability
- Status: **Tested**
- Evidence:
  - apps/api/test/auth-tenancy.e2e.test.ts › tenant isolation

### PERF-019 — Recoverable background jobs

- Module: Performance and scalability
- Status: **Tested**
- Notes: Two API processes on one database run the same passes at once: recurring journals, recurring bills, renewals and reminders, security alerts and workflows each act once; transactions leave nothing half done. Fixed: duplicate subscription renewal and reminder, and a failing security scan, when two servers ran together. Emails sent just before a crash may repeat.
- Evidence:
  - apps/api/test/background-jobs.e2e.test.ts
  - apps/api/test/workflow-recovery.e2e.test.ts
  - apps/api/src/billing/payments/renewals-runner.service.ts
  - apps/api/src/security-monitor/security-monitor.service.ts
  - docs/BACKGROUND_JOBS.md

### PERF-020 — Observable AI execution

- Module: Performance and scalability
- Status: **Tested**
- Notes: Governance → AI performance: calls, failures and why, median/p95/slowest time, tokens and answers cut short, per assistant and per day over 7/30/90 days, from the AI decision records (figures only, audit.read).
- Evidence:
  - packages/accounting-engine/src/ai-performance.ts
  - apps/api/test/ai-performance.e2e.test.ts
  - apps/web/e2e/ai-performance-flow.test.mjs
  - docs/AI_PERFORMANCE.md

### PERF-021 — Benchmark before claiming these targets are achieved

- Module: Performance and scalability
- Status: **Tested**
- Notes: CI fails when a PERF feature with a time target is claimed without a budget, or a budgeted feature is claimed without its benchmark as evidence, or a benchmark does not run in CI or hard-codes its limit.
- Evidence:
  - scripts/check-performance-claims.mjs
  - scripts/check-performance-claims.test.mjs

### QA-001 — Build automated testing from the beginning

- Module: Testing and quality assurance
- Status: **Tested**
- Evidence:
  - apps/api/test
  - packages/accounting-engine/test
  - packages/tax-engine/test
  - apps/web/e2e
  - .github/workflows/ci.yml

### QA-002 — Unit tests

- Module: Testing and quality assurance
- Status: **Tested**
- Evidence:
  - packages/accounting-engine/test/journal.test.ts
  - packages/accounting-engine/test/reports.test.ts
  - packages/accounting-engine/test/money.test.ts
  - packages/accounting-engine/test/periods.test.ts
  - packages/security/test/security.test.ts

### QA-003 — Integration tests

- Module: Testing and quality assurance
- Status: **Tested**
- Notes: Run against a real PostgreSQL database.
- Evidence:
  - apps/api/test/ledger.e2e.test.ts
  - apps/api/test/auth-tenancy.e2e.test.ts

### QA-004 — API tests

- Module: Testing and quality assurance
- Status: **Tested**
- Evidence:
  - apps/api/test/ledger.e2e.test.ts
  - apps/api/test/auth-tenancy.e2e.test.ts

### QA-005 — End-to-end tests

- Module: Testing and quality assurance
- Status: **Tested**
- Notes: Playwright browser tests drive the real web app against the real API and PostgreSQL in CI.
- Evidence:
  - apps/web/e2e/ledger-flow.test.mjs

### QA-006 — Accounting invariant tests

- Module: Testing and quality assurance
- Status: **Tested**
- Evidence:
  - packages/accounting-engine/test/reports.test.ts
  - apps/api/test/ledger.e2e.test.ts

### QA-007 — Tax calculation tests

- Module: Testing and quality assurance
- Status: **Tested**
- Notes: Hand-worked golden values for income tax (each tax year built, rebate, marginal relief, surcharge bands), GST at every standard rate intra- and inter-state, TDS sections and thresholds, and corporate tax; invariant sweeps check tax never falls as income rises and marginal relief caps every threshold, and CGST+SGST stays within a paisa of IGST.
- Evidence:
  - packages/tax-engine/test/tax-golden.test.ts
  - packages/tax-engine/test/gst.test.ts
  - packages/tax-engine/test/withholding.test.ts
  - packages/tax-engine/test/advance-tax.test.ts
  - packages/tax-engine/test/payroll.test.ts

### QA-008 — Multi-currency tests

- Module: Testing and quality assurance
- Status: **Tested**
- Notes: Conversion and precision, revaluation, and realised gains and losses on foreign-currency documents.
- Evidence:
  - packages/accounting-engine/test/journal.test.ts
  - apps/api/test/ledger.e2e.test.ts › converts foreign-currency lines
  - packages/accounting-engine/test/fx-documents.test.ts
  - apps/api/test/fx-documents.e2e.test.ts

### QA-009 — Reconciliation tests

- Module: Testing and quality assurance
- Status: **Tested**
- Evidence:
  - apps/api/test/banking.e2e.test.ts
  - packages/accounting-engine/test/bank.test.ts

### QA-010 — Payroll calculation tests

- Module: Testing and quality assurance
- Status: **Tested**
- Notes: Whole tax years run month by month with history carried forward: TDS sums exactly to the year tax after a mid-year raise, a leaver and a pay cut (never negative); PF ceiling change split by days in September 2026; ESI coverage held for the contribution period; Maharashtra PT for men and women with loss of pay; rules switch across tax years. Every payslip checked against net, deduction, employer-cost and PF-split identities.
- Evidence:
  - packages/tax-engine/test/payroll-golden.test.ts
  - packages/tax-engine/test/payroll.test.ts
  - packages/tax-engine/test/bonus.test.ts
  - apps/api/test/payroll.e2e.test.ts
  - apps/api/test/payroll-leave.e2e.test.ts

### QA-011 — Financial reporting tests

- Module: Testing and quality assurance
- Status: **Tested**
- Evidence:
  - packages/accounting-engine/test/reports.test.ts
  - apps/api/test/ledger.e2e.test.ts › reports

### QA-012 — Permission tests

- Module: Testing and quality assurance
- Status: **Tested**
- Evidence:
  - apps/api/test/auth-tenancy.e2e.test.ts › roles and permissions

### QA-013 — Tenant isolation tests

- Module: Testing and quality assurance
- Status: **Tested**
- Evidence:
  - apps/api/test/auth-tenancy.e2e.test.ts › tenant isolation

### QA-014 — AI agent evaluation tests

- Module: Testing and quality assurance
- Status: **Tested**
- Notes: 14 labelled cases for the bank, close, collections and CFO agents. The live run against Claude needs an API key and has not been run yet; CI runs the graders and the runner with stand-in models.
- Evidence:
  - packages/accounting-engine/test/agent-evals.test.ts
  - apps/api/test/agent-evals.test.ts
  - apps/api/src/ai-control/agent-evals.cli.ts

### QA-015 — Prompt injection tests

- Module: Testing and quality assurance
- Status: **Tested**
- Notes: Injected statement text, customer names and tool data: the model is warned first; a bank suggestion relying on such text is low confidence and cannot be accepted with one click; a reminder holding links or payment details the AI wrote cannot be sent; copilot proposals stop for that answer (SEC-029).
- Evidence:
  - apps/api/test/ai-authority.e2e.test.ts
  - apps/api/test/ai-data-safety.e2e.test.ts
  - apps/api/src/bank-ai/bank-ai.service.ts
  - apps/api/src/collections/collections.service.ts
  - packages/accounting-engine/src/collections.ts
  - apps/api/src/copilot/safety.ts

### QA-016 — Workflow recovery tests

- Module: Testing and quality assurance
- Status: **Tested**
- Notes: Two API processes on one database: events from downtime acted on once; concurrent runners never double-act; a pass that fails part-way rolls back runs and cursor together and is redone in full; a dead process lease runs out; a delivery claimed by a dead process is resent as the same delivery id and bytes, not while the claim holds; a schedule missed for days acts once for the latest time.
- Evidence:
  - apps/api/test/workflow-recovery.e2e.test.ts
  - apps/api/test/workflows.e2e.test.ts
  - apps/api/test/workflow-schedules.e2e.test.ts
  - apps/api/src/workflows/workflow-runner.service.ts

### QA-017 — Load tests

- Module: Testing and quality assurance
- Status: **Tested**
- Notes: Many organisations at once; reads p95 109 ms, posting p95 576 ms, 155 req/s on one machine. Soak runs and PERF-002 volumes not covered.
- Evidence:
  - scripts/load-test.mjs
  - docs/LOAD_TESTING.md
  - .github/workflows/ci.yml › Load test

### QA-018 — Accessibility tests

- Module: Testing and quality assurance
- Status: **Tested**
- Notes: axe-core 4.14.0 runs WCAG 2.1 A/AA rules on sign-in, registration and 23 signed-in screens in light and dark, desktop and phone width; serious or critical violations fail CI. Fixed: links in running text are underlined (1.4.1) and wide tables can be scrolled by keyboard (2.1.1). Sign-in by keyboard alone with visible focus. Automated checks find part of WCAG issues only.
- Evidence:
  - apps/web/e2e/accessibility.test.mjs
  - packages/ui/src/table.tsx
  - apps/web/src/app/globals.css
  - packages/design-system/test
  - docs/TEST_STRATEGY.md

### QA-019 — Visual regression tests

- Module: Testing and quality assurance
- Status: **Tested**
- Notes: Seven screens that do not depend on the date, pinned fonts, 0.5% pixel tolerance. Update references with UPDATE_VISUAL=1.
- Evidence:
  - apps/web/e2e/visual-regression.test.mjs
  - apps/web/e2e/visual/*.png

### QA-020 — Security tests

- Module: Testing and quality assurance
- Status: **Tested**
- Notes: Route sweep over all ~940 API routes read from controller metadata: 401 without or with a bad token, 403/404 for non-members on every organisation route and method, an exact list of 33 public routes, secret-link and API-key routes refuse without the secret. Forged/alg-none/re-signed/expired/truncated JWTs, NoSQL operator injection, malformed and 4 MB bodies, mass-assignment fields, and no internals in errors.
- Evidence:
  - apps/api/test/security-suite.e2e.test.ts
  - apps/api/test/tenant-isolation.e2e.test.ts
  - apps/api/test/auth-tenancy.e2e.test.ts
  - apps/api/test/sessions-security.e2e.test.ts
  - apps/api/test/security-monitor.e2e.test.ts
  - docs/TEST_STRATEGY.md

### QA-021 — Every journal balances

- Module: Testing and quality assurance
- Status: **Tested**
- Evidence:
  - packages/accounting-engine/test/journal.test.ts
  - apps/api/test/ledger.e2e.test.ts

### QA-022 — Reversals preserve history

- Module: Testing and quality assurance
- Status: **Tested**
- Evidence:
  - apps/api/test/ledger.e2e.test.ts › reverses a posted entry exactly once

### QA-023 — Closed periods reject unauthorized postings

- Module: Testing and quality assurance
- Status: **Tested**
- Evidence:
  - apps/api/test/ledger.e2e.test.ts › period locks

### QA-024 — Currency conversions use the correct rate and precision

- Module: Testing and quality assurance
- Status: **Tested**
- Evidence:
  - packages/accounting-engine/test/journal.test.ts
  - packages/accounting-engine/test/money.test.ts

### QA-025 — Trial balance reconciles

- Module: Testing and quality assurance
- Status: **Tested**
- Evidence:
  - apps/api/test/ledger.e2e.test.ts › financial reports

### QA-026 — Financial statements reconcile to the ledger

- Module: Testing and quality assurance
- Status: **Tested**
- Evidence:
  - apps/api/test/ledger.e2e.test.ts › produce a balanced trial balance and statements that tie out

### QA-027 — Duplicate requests do not duplicate postings

- Module: Testing and quality assurance
- Status: **Tested**
- Evidence:
  - apps/api/test/ledger.e2e.test.ts › idempotency and concurrency

### QA-028 — Concurrent operations preserve accounting consistency

- Module: Testing and quality assurance
- Status: **Tested**
- Evidence:
  - apps/api/test/ledger.e2e.test.ts › assigns gap-free unique numbers under concurrent posting; allows only one of many concurrent reversals

### QA-029 — Tax calculations use the correct effective-dated rules

- Module: Testing and quality assurance
- Status: **Tested**
- Notes: Income tax on salary uses the rules of the tax year the pay month falls in (2024-25, 2025-26, 2026-27 built); a later year uses the latest rules and says so on the payslip, an earlier one is refused. PF wage ceilings split by date, TDS sections apply from their validFrom, GST from the registration effective date.
- Evidence:
  - packages/tax-engine/src/india/payroll.ts
  - packages/tax-engine/test/tax-golden.test.ts
  - apps/api/src/withholding/withholding.service.ts
  - apps/api/src/ledgers/documents.service.ts

### QA-030 — Unauthorized AI agents cannot post entries or initiate payments

- Module: Testing and quality assurance
- Status: **Tested**
- Notes: Agent action levels fixed in code at 2 or below; the copilot only has get_/list_ tools and proposals for tasks and alerts; invented post_journal/record_payment tools are refused with the books unchanged; bank, close and collections work is applied only by a person with banking.manage, journals.post or collections.manage.
- Evidence:
  - apps/api/test/ai-authority.e2e.test.ts
  - apps/api/src/ai-control/ai-control.service.ts
  - apps/api/src/copilot/copilot.actions.ts
  - apps/api/test/bank-ai.e2e.test.ts
  - apps/api/test/close.e2e.test.ts
  - apps/api/test/collections.e2e.test.ts
  - docs/SECURITY.md

### QA-031 — Use deterministic test fixtures

- Module: Testing and quality assurance
- Status: **Tested**
- Notes: seededRandom and fixtureAmount give the same numbers and decimal amounts each run; CI refuses Math.random or unseeded faker in any test file. Unique-only values use randomUUID.
- Evidence:
  - packages/accounting-engine/src/fixtures.ts
  - packages/accounting-engine/test/fixtures.test.ts
  - scripts/check-test-determinism.mjs
  - scripts/check-test-determinism.test.mjs

### DEMO-001 — Create realistic synthetic demonstration organizations

- Module: Demonstration data
- Status: **Tested**
- Notes: Six made-up companies built into an organisation the person owns, through the ordinary services; up to three per person; build status recorded in demo_organisations.
- Evidence:
  - packages/accounting-engine/src/demo-profiles.ts
  - packages/accounting-engine/test/demo-profiles.test.ts
  - apps/api/src/demo-organisations/demo-organisations.service.ts
  - apps/api/test/demo-organisations.e2e.test.ts
  - apps/web/src/app/onboarding/demo/page.tsx
  - apps/web/src/app/orgs/[orgId]/demo/page.tsx
  - apps/web/e2e/demo-organisations-flow.test.mjs
  - docs/DEMO_ORGANISATIONS.md

### DEMO-002 — Indian consulting SME

- Module: Demonstration data
- Status: **Tested**
- Notes: Kestrel Advisory Partners: GST invoices to three states, freelancers, payroll, GST returns marked filed.
- Evidence:
  - packages/accounting-engine/src/demo-profiles.ts
  - packages/accounting-engine/test/demo-profiles.test.ts
  - apps/api/src/demo-organisations/demo-organisations.service.ts
  - apps/api/test/demo-organisations.e2e.test.ts
  - apps/web/src/app/onboarding/demo/page.tsx
  - apps/web/src/app/orgs/[orgId]/demo/page.tsx
  - apps/web/e2e/demo-organisations-flow.test.mjs
  - docs/DEMO_ORGANISATIONS.md

### DEMO-003 — US professional services company

- Module: Demonstration data
- Status: **Tested**
- Notes: Juniper Ridge Consulting LLC: hourly fees in USD, subcontractors, no sales tax on professional services.
- Evidence:
  - packages/accounting-engine/src/demo-profiles.ts
  - packages/accounting-engine/test/demo-profiles.test.ts
  - apps/api/src/demo-organisations/demo-organisations.service.ts
  - apps/api/test/demo-organisations.e2e.test.ts
  - apps/web/src/app/onboarding/demo/page.tsx
  - apps/web/src/app/orgs/[orgId]/demo/page.tsx
  - apps/web/e2e/demo-organisations-flow.test.mjs
  - docs/DEMO_ORGANISATIONS.md

### DEMO-004 — UK trading business

- Module: Demonstration data
- Status: **Tested**
- Notes: Harbourside Trading Ltd: stock into inventory, 20% VAT, EU customer zero-rated, cost of sales, VAT return settings.
- Evidence:
  - packages/accounting-engine/src/demo-profiles.ts
  - packages/accounting-engine/test/demo-profiles.test.ts
  - apps/api/src/demo-organisations/demo-organisations.service.ts
  - apps/api/test/demo-organisations.e2e.test.ts
  - apps/web/src/app/onboarding/demo/page.tsx
  - apps/web/src/app/orgs/[orgId]/demo/page.tsx
  - apps/web/e2e/demo-organisations-flow.test.mjs
  - docs/DEMO_ORGANISATIONS.md

### DEMO-005 — UAE multinational subsidiary

- Module: Demonstration data
- Status: **Tested**
- Notes: Falconcrest Gulf FZ-LLC: 5% VAT, management fee from a made-up UK parent, VAT 201 settings (Dubai).
- Evidence:
  - packages/accounting-engine/src/demo-profiles.ts
  - packages/accounting-engine/test/demo-profiles.test.ts
  - apps/api/src/demo-organisations/demo-organisations.service.ts
  - apps/api/test/demo-organisations.e2e.test.ts
  - apps/web/src/app/onboarding/demo/page.tsx
  - apps/web/src/app/orgs/[orgId]/demo/page.tsx
  - apps/web/e2e/demo-organisations-flow.test.mjs
  - docs/DEMO_ORGANISATIONS.md

### DEMO-006 — Global manufacturing group

- Module: Demonstration data
- Status: **Tested**
- Notes: Brennholz Precision Group GmbH (EUR) with a wholly owned US subsidiary built as its own demo organisation, a consolidation group, intercompany accounts, monthly intercompany charges and settlements, and translation rates; the consolidated statements are balanced with both eliminations agreeing.
- Evidence:
  - packages/accounting-engine/src/demo-profiles.ts
  - packages/accounting-engine/test/demo-profiles.test.ts
  - apps/api/src/demo-organisations/demo-organisations.service.ts
  - apps/api/test/demo-organisations.e2e.test.ts
  - apps/web/src/app/onboarding/demo/page.tsx
  - apps/web/src/app/orgs/[orgId]/demo/page.tsx
  - apps/web/e2e/demo-organisations-flow.test.mjs
  - docs/DEMO_ORGANISATIONS.md
  - apps/web/src/app/orgs/[orgId]/consolidation/[groupId]/page.tsx

### DEMO-007 — Market research agency

- Module: Demonstration data
- Status: **Tested**
- Notes: Lumen Insights Research: research studies per project, incentives and field partners as cost of sales, payroll.
- Evidence:
  - packages/accounting-engine/src/demo-profiles.ts
  - packages/accounting-engine/test/demo-profiles.test.ts
  - apps/api/src/demo-organisations/demo-organisations.service.ts
  - apps/api/test/demo-organisations.e2e.test.ts
  - apps/web/src/app/onboarding/demo/page.tsx
  - apps/web/src/app/orgs/[orgId]/demo/page.tsx
  - apps/web/e2e/demo-organisations-flow.test.mjs
  - docs/DEMO_ORGANISATIONS.md

### DEMO-008 — Customers

- Module: Demonstration data
- Status: **Tested**
- Notes: Customers with terms (made-up GSTINs in India), one slow payer, one occasional.
- Evidence:
  - packages/accounting-engine/src/demo-profiles.ts
  - packages/accounting-engine/test/demo-profiles.test.ts
  - apps/api/src/demo-organisations/demo-organisations.service.ts
  - apps/api/test/demo-organisations.e2e.test.ts
  - apps/web/src/app/onboarding/demo/page.tsx
  - apps/web/src/app/orgs/[orgId]/demo/page.tsx
  - apps/web/e2e/demo-organisations-flow.test.mjs
  - docs/DEMO_ORGANISATIONS.md

### DEMO-009 — Vendors

- Module: Demonstration data
- Status: **Tested**
- Notes: Vendors with terms, billed monthly.
- Evidence:
  - packages/accounting-engine/src/demo-profiles.ts
  - packages/accounting-engine/test/demo-profiles.test.ts
  - apps/api/src/demo-organisations/demo-organisations.service.ts
  - apps/api/test/demo-organisations.e2e.test.ts
  - apps/web/src/app/onboarding/demo/page.tsx
  - apps/web/src/app/orgs/[orgId]/demo/page.tsx
  - apps/web/e2e/demo-organisations-flow.test.mjs
  - docs/DEMO_ORGANISATIONS.md

### DEMO-010 — Employees

- Module: Demonstration data
- Status: **Implementing**
- Notes: Payroll employees, posted pay runs and dues in the Indian profiles; elsewhere staff are salary journals by department, since payroll is India-only.
- Evidence:
  - packages/accounting-engine/src/demo-profiles.ts
  - packages/accounting-engine/test/demo-profiles.test.ts
  - apps/api/src/demo-organisations/demo-organisations.service.ts
  - apps/api/test/demo-organisations.e2e.test.ts
  - apps/web/src/app/onboarding/demo/page.tsx
  - apps/web/src/app/orgs/[orgId]/demo/page.tsx
  - apps/web/e2e/demo-organisations-flow.test.mjs
  - docs/DEMO_ORGANISATIONS.md

### DEMO-011 — Invoices

- Module: Demonstration data
- Status: **Tested**
- Notes: Monthly invoices tagged with projects, paid on the due date when it has come.
- Evidence:
  - packages/accounting-engine/src/demo-profiles.ts
  - packages/accounting-engine/test/demo-profiles.test.ts
  - apps/api/src/demo-organisations/demo-organisations.service.ts
  - apps/api/test/demo-organisations.e2e.test.ts
  - apps/web/src/app/onboarding/demo/page.tsx
  - apps/web/src/app/orgs/[orgId]/demo/page.tsx
  - apps/web/e2e/demo-organisations-flow.test.mjs
  - docs/DEMO_ORGANISATIONS.md

### DEMO-012 — Bills

- Module: Demonstration data
- Status: **Tested**
- Notes: Monthly bills, paid on the due date when it has come.
- Evidence:
  - packages/accounting-engine/src/demo-profiles.ts
  - packages/accounting-engine/test/demo-profiles.test.ts
  - apps/api/src/demo-organisations/demo-organisations.service.ts
  - apps/api/test/demo-organisations.e2e.test.ts
  - apps/web/src/app/onboarding/demo/page.tsx
  - apps/web/src/app/orgs/[orgId]/demo/page.tsx
  - apps/web/e2e/demo-organisations-flow.test.mjs
  - docs/DEMO_ORGANISATIONS.md

### DEMO-013 — Journal entries

- Module: Demonstration data
- Status: **Tested**
- Notes: Share capital, overheads by department, cost of goods sold and salaries as posted journals.
- Evidence:
  - packages/accounting-engine/src/demo-profiles.ts
  - packages/accounting-engine/test/demo-profiles.test.ts
  - apps/api/src/demo-organisations/demo-organisations.service.ts
  - apps/api/test/demo-organisations.e2e.test.ts
  - apps/web/src/app/onboarding/demo/page.tsx
  - apps/web/src/app/orgs/[orgId]/demo/page.tsx
  - apps/web/e2e/demo-organisations-flow.test.mjs
  - docs/DEMO_ORGANISATIONS.md

### DEMO-014 — Bank transactions

- Module: Demonstration data
- Status: **Tested**
- Notes: Synthetic statement of the last 45 days from the books plus two extra lines, imported and auto-matched.
- Evidence:
  - packages/accounting-engine/src/demo-profiles.ts
  - packages/accounting-engine/test/demo-profiles.test.ts
  - apps/api/src/demo-organisations/demo-organisations.service.ts
  - apps/api/test/demo-organisations.e2e.test.ts
  - apps/web/src/app/onboarding/demo/page.tsx
  - apps/web/src/app/orgs/[orgId]/demo/page.tsx
  - apps/web/e2e/demo-organisations-flow.test.mjs
  - docs/DEMO_ORGANISATIONS.md

### DEMO-015 — Projects

- Module: Demonstration data
- Status: **Tested**
- Notes: Projects per main customer, on invoice lines; departments on journal lines.
- Evidence:
  - packages/accounting-engine/src/demo-profiles.ts
  - packages/accounting-engine/test/demo-profiles.test.ts
  - apps/api/src/demo-organisations/demo-organisations.service.ts
  - apps/api/test/demo-organisations.e2e.test.ts
  - apps/web/src/app/onboarding/demo/page.tsx
  - apps/web/src/app/orgs/[orgId]/demo/page.tsx
  - apps/web/e2e/demo-organisations-flow.test.mjs
  - docs/DEMO_ORGANISATIONS.md

### DEMO-016 — Budgets

- Module: Demonstration data
- Status: **Tested**
- Notes: This fiscal year's budget from the run rate, 8% higher, submitted for approval.
- Evidence:
  - packages/accounting-engine/src/demo-profiles.ts
  - packages/accounting-engine/test/demo-profiles.test.ts
  - apps/api/src/demo-organisations/demo-organisations.service.ts
  - apps/api/test/demo-organisations.e2e.test.ts
  - apps/web/src/app/onboarding/demo/page.tsx
  - apps/web/src/app/orgs/[orgId]/demo/page.tsx
  - apps/web/e2e/demo-organisations-flow.test.mjs
  - docs/DEMO_ORGANISATIONS.md

### DEMO-017 — Tax records

- Module: Demonstration data
- Status: **Tested**
- Notes: GST registration, rates and filed returns (India); starter VAT rates and VAT return settings with made-up numbers (UK, UAE, Germany).
- Evidence:
  - packages/accounting-engine/src/demo-profiles.ts
  - packages/accounting-engine/test/demo-profiles.test.ts
  - apps/api/src/demo-organisations/demo-organisations.service.ts
  - apps/api/test/demo-organisations.e2e.test.ts
  - apps/web/src/app/onboarding/demo/page.tsx
  - apps/web/src/app/orgs/[orgId]/demo/page.tsx
  - apps/web/e2e/demo-organisations-flow.test.mjs
  - docs/DEMO_ORGANISATIONS.md

### DEMO-018 — Financial reports

- Module: Demonstration data
- Status: **Tested**
- Notes: Books feed every report; KPI targets and a draft management commentary; the demo page links the main statements.
- Evidence:
  - packages/accounting-engine/src/demo-profiles.ts
  - packages/accounting-engine/test/demo-profiles.test.ts
  - apps/api/src/demo-organisations/demo-organisations.service.ts
  - apps/api/test/demo-organisations.e2e.test.ts
  - apps/web/src/app/onboarding/demo/page.tsx
  - apps/web/src/app/orgs/[orgId]/demo/page.tsx
  - apps/web/e2e/demo-organisations-flow.test.mjs
  - docs/DEMO_ORGANISATIONS.md

### DEMO-019 — AI recommendations

- Module: Demonstration data
- Status: **Tested**
- Notes: Demo page shows the CFO assessment's top recommendations from the synthetic books (deterministic), and alerts from one run of the checks.
- Evidence:
  - packages/accounting-engine/src/demo-profiles.ts
  - packages/accounting-engine/test/demo-profiles.test.ts
  - apps/api/src/demo-organisations/demo-organisations.service.ts
  - apps/api/test/demo-organisations.e2e.test.ts
  - apps/web/src/app/onboarding/demo/page.tsx
  - apps/web/src/app/orgs/[orgId]/demo/page.tsx
  - apps/web/e2e/demo-organisations-flow.test.mjs
  - docs/DEMO_ORGANISATIONS.md

### DEMO-020 — Label all demonstration data as synthetic

- Module: Demonstration data
- Status: **Tested**
- Notes: Every name says (synthetic), the organisation (SYNTHETIC DATA); demoLabelIssues refuses otherwise (unit tested), API checks before building.
- Evidence:
  - packages/accounting-engine/src/demo-profiles.ts
  - packages/accounting-engine/test/demo-profiles.test.ts
  - apps/api/src/demo-organisations/demo-organisations.service.ts
  - apps/api/test/demo-organisations.e2e.test.ts
  - apps/web/src/app/onboarding/demo/page.tsx
  - apps/web/src/app/orgs/[orgId]/demo/page.tsx
  - apps/web/e2e/demo-organisations-flow.test.mjs
  - docs/DEMO_ORGANISATIONS.md

### DEMO-021 — Do not imply the figures represent real organizations

- Module: Demonstration data
- Status: **Tested**
- Notes: Demo org is named "(SYNTHETIC DATA)", flagged is_demo, and the seed refuses to run in production or outside the local region. In-app demonstrations carry the same labels, a synthetic notice on their page and the Synthetic demo data badge.
- Evidence:
  - apps/api/src/demo-organisations/demo-organisations.service.ts
  - apps/api/src/seed/guard.ts
  - apps/api/src/seed/seed-demo.ts
  - apps/api/test/demo-organisations.e2e.test.ts
  - apps/api/test/seed-guard.test.ts
  - apps/web/e2e/demo-organisations-flow.test.mjs
  - apps/web/src/app/onboarding/demo/page.tsx
  - apps/web/src/app/orgs/[orgId]/demo/page.tsx
  - docs/DEMO_ORGANISATIONS.md
  - packages/accounting-engine/src/demo-profiles.ts
  - packages/accounting-engine/test/demo-profiles.test.ts

### INNOV-001 — Connect customers, contracts, invoices, vendors, projects, payments, journal entries and risks in an explainable relationship graph

- Module: Additional differentiating innovations
- Status: **Implemented**
- Notes: Relationship explorer over customers, vendors, invoices, bills, payments, journal entries, accounts, projects, departments, loans, fixed assets and alerts (risks), every connection with a plain-language reason, read live from the books. Contracts are not modelled in the product yet, so they are not in the graph.
- Evidence:
  - apps/api/src/graph/graph.service.ts
  - apps/api/src/graph/graph.controller.ts
  - apps/api/test/graph.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/graph/page.tsx
  - apps/web/e2e/knowledge-graph-flow.test.mjs
  - docs/KNOWLEDGE_GRAPH.md

### INNOV-002 — Maintain a searchable history of approved management decisions, assumptions, financial outcomes and lessons learned

- Module: Additional differentiating innovations
- Status: **Tested**
- Notes: Decisions with context, assumptions and expected outcomes (KPIs with a target and month, compared with the month before the decision and measured from the posted books); search across decisions, assumptions and lessons; review records whether each assumption held, a verdict and lessons, and freezes the measured figures; reviewed and withdrawn decisions are locked by a database trigger. Approved scenarios and recovery plans can be recorded as decisions.
- Evidence:
  - packages/accounting-engine/src/decisions.ts
  - packages/accounting-engine/test/decisions.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/decisions
  - apps/api/test/decisions.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/decisions
  - apps/web/e2e/decision-memory-flow.test.mjs
  - docs/DECISION_MEMORY.md

### INNOV-003 — Allow organizations to define financial policies conversationally

- Module: Additional differentiating innovations
- Status: **Tested**
- Notes: A policy is written in plain words; the AI (Claude, through the AI control guard and the copilot's switch and budget, prompt version recorded) drafts rules and tests from the words and asks about anything unclear, and the person answers to revise the draft. Nothing the AI proposes is saved or runs until a person saves it and someone else approves it. Live drafting waits on a Claude key (scripted model in tests).
- Evidence:
  - packages/accounting-engine/src/policies.ts
  - packages/accounting-engine/test/policies.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/policies
  - apps/api/test/policies.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/governance/policies
  - apps/web/src/components/policies
  - apps/web/e2e/policy-studio-flow.test.mjs
  - docs/POLICY_STUDIO.md

### INNOV-004 — Convert approved policies into testable, version-controlled workflow rules

- Module: Additional differentiating innovations
- Status: **Tested**
- Notes: Each rule is a workflow definition (trigger, conditions, actions to roles or the customer/vendor). Test cases state whether a rule should act on given facts and run on the server, with each condition's actual value; a back-test runs event rules over the last 90 days of real events. Approval needs every test passing and someone other than the last editor (workflows.manage); it creates or versions one workflow per rule and turns off workflows of removed rules. Every version (created, edited, approved, retired) is kept in an immutable table.
- Evidence:
  - packages/accounting-engine/src/policies.ts
  - packages/accounting-engine/test/policies.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/policies
  - apps/api/test/policies.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/governance/policies
  - apps/web/src/components/policies
  - apps/web/e2e/policy-studio-flow.test.mjs
  - docs/POLICY_STUDIO.md

### INNOV-005 — Evaluate financial indicators continuously and provide prioritized alerts

- Module: Additional differentiating innovations
- Status: **Tested**
- Notes: Nine checks run in the background (ALERTS_RUNNER_INTERVAL_SECONDS, default 300; organisations with posted entries not checked in the last hour, oldest first, 20 a pass), on demand, and when alerts are opened. Every alert has a priority score 0-100 with its reasons (severity, money at stake against average monthly revenue, days open, times it came back, minus 15 when acknowledged) and the list is ordered by it. New and reopened alerts become tasks by a per-organisation setting (critical or warnings, role, due days), closed automatically when the alert clears or is dismissed. No email or push notifications yet.
- Evidence:
  - packages/accounting-engine/src/alerts.ts
  - packages/accounting-engine/test/alerts.test.ts
  - apps/api/src/alerts
  - apps/api/test/alerts.e2e.test.ts
  - apps/api/test/continuous-alerts.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/alerts
  - apps/web/e2e/alerts-flow.test.mjs
  - apps/web/e2e/continuous-alerts-flow.test.mjs
  - docs/ALERTS_AND_LEAKAGE.md

### INNOV-006 — Provide a centralized queue of tasks generated by users, rules and AI agents

- Module: Additional differentiating innovations
- Status: **Tested**
- Notes: One work queue for tasks from people, automations, the AI assistant (confirmed actions), alerts and the month-end close. Each task records its source (backfilled for earlier tasks), shows it, and the queue filters by it; tasks for a person or a role, due dates, overdue, links to the record, done or cancelled with a note, audit trail. Alert tasks close themselves.
- Evidence:
  - apps/api/src/tasks
  - apps/web/src/app/orgs/[orgId]/tasks
  - apps/api/test/continuous-alerts.e2e.test.ts
  - apps/api/test/workflows.e2e.test.ts
  - apps/web/e2e/continuous-alerts-flow.test.mjs
  - apps/web/e2e/automations-flow.test.mjs
  - docs/ALERTS_AND_LEAKAGE.md

### INNOV-007 — Allow users to trace any reported figure to its originating transactions and documents

- Module: Additional differentiating innovations
- Status: **Tested**
- Notes: Trial balance, profit and loss and balance sheet lines open the general ledger for the same dates; each ledger line names the record that created it (document, payment, expense claim, pay run, asset, depreciation, deferral, accrual, loan, close adjustment, intercompany charge or the reversed entry) and links to it and to its connections. P&L lines filtered by department or project are not linked because the ledger is not filtered.
- Evidence:
  - apps/api/src/graph/graph.service.ts
  - apps/api/src/graph/graph.controller.ts
  - apps/api/test/graph.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/graph/page.tsx
  - apps/web/e2e/knowledge-graph-flow.test.mjs
  - docs/KNOWLEDGE_GRAPH.md
  - apps/api/src/reports/reports.service.ts
  - apps/web/src/app/orgs/[orgId]/reports/general-ledger/page.tsx
  - apps/web/src/app/orgs/[orgId]/reports/income-statement/page.tsx
  - apps/web/src/app/orgs/[orgId]/reports/balance-sheet/page.tsx
  - apps/web/src/app/orgs/[orgId]/reports/trial-balance/page.tsx

### INNOV-008 — Estimate how sales, HR, procurement and operational changes affect financial performance

- Module: Additional differentiating innovations
- Status: **Tested**
- Notes: Thirteen business changes across sales (new customer, lost customer, prices, salespeople, customer terms), HR (hires, pay rise, headcount reduction), procurement (supplier price by supplier share, supplier terms) and operations (new site, equipment, running costs), built from the books (cost of sales ratio, customers' sales, suppliers' bills) and played through the digital twin against carrying on as is; before/after revenue, margins, operating and net profit and cash; each change on its own with the statement lines it moves and its payback; each business area on its own with interaction; saved assessments re-run on the books; copy to a twin scenario.
- Evidence:
  - packages/accounting-engine/src/impact.ts
  - packages/accounting-engine/test/impact.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/impact
  - apps/api/test/business-impact.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/planning/impact
  - apps/web/e2e/business-impact-flow.test.mjs
  - docs/BUSINESS_IMPACT.md

### INNOV-009 — Compare forecast models against historical outcomes and track accuracy

- Module: Additional differentiating innovations
- Status: **Tested**
- Notes: Eight forecasting methods (last month, 3/6/12-month averages, same month last year, last month plus trend, straight-line trend, exponential smoothing) backtested with a rolling origin over 6, 12 or 18 months on revenue, cost of sales, operating expenses, net income and net cash flow; ranked by WAPE with MAE, bias, within-10% and error by months ahead; saved runs are immutable and their forecasts are measured against the books once each month is over.
- Evidence:
  - packages/accounting-engine/src/forecast-lab.ts
  - packages/accounting-engine/test/forecast-lab.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/forecast-lab
  - apps/api/test/forecast-lab.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/planning/forecast-lab
  - apps/web/e2e/forecast-lab-flow.test.mjs
  - docs/FORECAST_LAB.md

### INNOV-010 — Simulate liquidity shocks, customer defaults, supplier failures and major operational disruptions

- Module: Additional differentiating innovations
- Status: **Tested**
- Notes: Customer default (write-off of the customer's balance and loss of its share of sales), supplier failure (lost sales until replaced, then a share-weighted cost rise), liquidity shock (frozen cash, withdrawn credit, late payers), operational disruption (lost sales, recovery cost, insurance) and demand collapse, built from the organisation's own customers, suppliers and cash and played through the digital twin; each shock also measured alone; seven standard stress tests ranked worst first; saved simulations re-run on the latest books and can be copied into a twin scenario.
- Evidence:
  - packages/accounting-engine/src/disaster.ts
  - packages/accounting-engine/test/disaster.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/disasters
  - apps/api/test/disasters.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/planning/disasters
  - apps/web/e2e/disaster-simulation-flow.test.mjs
  - docs/DISASTER_SIMULATION.md

### INNOV-011 — Identify potentially profitable growth opportunities based on authorized financial and operational data

- Module: Additional differentiating innovations
- Status: **Tested**
- Notes: Four kinds found in twelve months of posted books (lapsed customers to win back, revenue lines to cross-sell to active customers, the best-margin department or project, slipped gross margin restored by price), each with named evidence, user-set rates, confidence and reason, measured on the twin via the business impact engine, ranked by extra net profit; every kind that finds nothing says why; an opportunity can be taken forward as a saved impact assessment. Needs reports.read and sales.read.
- Evidence:
  - packages/accounting-engine/src/opportunities.ts
  - packages/accounting-engine/test/opportunities.test.ts
  - apps/api/src/opportunities
  - apps/api/test/opportunities.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/planning/opportunities
  - apps/web/e2e/opportunities-flow.test.mjs
  - docs/OPPORTUNITY_INTELLIGENCE.md

### INNOV-012 — Generate evidence-based financial recovery scenarios

- Module: Additional differentiating innovations
- Status: **Tested**
- Notes: Covered by the financial recovery planner (docs/RECOVERY_PLANNER.md): recovery options measured on the digital twin from the books (collections, supplier terms, cost cuts, funding, pricing), combined into plans with their cash effect and evidence.
- Evidence:
  - packages/accounting-engine/src/recovery.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/recovery/recovery.service.ts
  - apps/web/src/app/orgs/[orgId]/planning/recovery/[planId]/page.tsx
  - packages/accounting-engine/test/recovery.test.ts
  - apps/api/test/recovery.e2e.test.ts
  - apps/web/e2e/recovery-flow.test.mjs
  - docs/RECOVERY_PLANNER.md

### INNOV-013 — Allow authorized users to ask financial questions by voice

- Module: Additional differentiating innovations
- Status: **Integration pending**
- Notes: Speak a question (browser Web Speech API, en-IN; Talk2Tax receives only text), stored as VOICE, model told it was spoken; answers to spoken questions read aloud. Tested end to end with test doubles for speech recognition and output; waits on a live Claude key and a real-browser microphone check.
- Evidence:
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/copilot/copilot.actions.ts
  - apps/api/src/copilot/copilot.tools.ts
  - apps/api/test/voice-assistant.e2e.test.ts
  - apps/web/src/components/copilot/speech.ts
  - apps/web/src/app/orgs/[orgId]/copilot/page.tsx
  - apps/web/e2e/voice-assistant-flow.test.mjs
  - docs/VOICE_ASSISTANT.md

### INNOV-014 — Require confirmation for sensitive actions

- Module: Additional differentiating innovations
- Status: **Tested**
- Notes: The copilot can only propose a task or acknowledging/dismissing an alert; the member who asked confirms on screen within 15 minutes (never by speech; sensitive ones ask twice), permission re-checked and the action carried out in the same transaction as the decision; decided actions immutable (trigger); audited.
- Evidence:
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/copilot/copilot.actions.ts
  - apps/api/src/copilot/copilot.tools.ts
  - apps/api/test/voice-assistant.e2e.test.ts
  - apps/web/src/components/copilot/speech.ts
  - apps/web/src/app/orgs/[orgId]/copilot/page.tsx
  - apps/web/e2e/voice-assistant-flow.test.mjs
  - docs/VOICE_ASSISTANT.md

### INNOV-015 — Allow users to describe a dashboard in natural language

- Module: Additional differentiating innovations
- Status: **Tested**
- Notes: A dashboard is described in words; the AI (Claude, through the AI control guard and the copilot's switch and budget, prompt version recorded) proposes widgets, says what asked-for data is not available, and asks questions that the person answers to revise the draft. Live drafting waits on a Claude key (scripted model in tests).
- Evidence:
  - packages/accounting-engine/src/dashboards.ts
  - packages/accounting-engine/test/dashboards.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/dashboards
  - apps/api/test/dashboards.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/reports/dashboards
  - apps/web/src/components/dashboards
  - apps/web/e2e/dashboards-flow.test.mjs
  - docs/AI_DASHBOARDS.md

### INNOV-016 — Generate a validated dashboard configuration using approved metrics

- Module: Additional differentiating innovations
- Status: **Tested**
- Notes: Configurations (figure, line, bar, table, top customers) may only use 23 approved metrics (the KPIs and main figures of the books); the engine checks every widget (approved metric, units not mixed in a chart, month and count limits) whether the AI or a person built it, and works out every figure from posted month figures. The AI never produces a number. Customer widgets need sales.read.
- Evidence:
  - packages/accounting-engine/src/dashboards.ts
  - packages/accounting-engine/test/dashboards.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/dashboards
  - apps/api/test/dashboards.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/reports/dashboards
  - apps/web/src/components/dashboards
  - apps/web/e2e/dashboards-flow.test.mjs
  - docs/AI_DASHBOARDS.md

### INNOV-017 — Generate report layouts and narrative summaries from user instructions

- Module: Additional differentiating innovations
- Status: **Tested**
- Notes: Layouts of headings, fixed text, figures and monthly commentary, drafted by the AI from instructions (through the AI control guard, prompt version recorded) or built by hand. Reports freeze the month's figures; commentary is written from them by the AI (rejected if it quotes a number not in them) or by a person (flagged); final reports are immutable in the database. Live AI waits on a Claude key (scripted model in tests).
- Evidence:
  - packages/accounting-engine/src/report-designer.ts
  - packages/accounting-engine/test/report-designer.test.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/report-designer
  - apps/api/test/report-designer.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/reports/designer
  - apps/web/src/components/report-designer
  - apps/web/e2e/report-designer-flow.test.mjs
  - docs/REPORT_DESIGNER.md

### INNOV-018 — Compare company performance with properly anonymized, authorized benchmark datasets

- Module: Additional differentiating innovations
- Status: **Tested**
- Notes: Covered by benchmarking (docs/BENCHMARKING.md): opt-in with recorded consent, an anonymous pool with no organisation id, medians only with 5+ peers and quartiles with 10+, each metric's formula shown for explanation.
- Evidence:
  - packages/accounting-engine/src/benchmark.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/api/src/benchmarking/benchmarking.service.ts
  - apps/web/src/app/orgs/[orgId]/benchmarking/page.tsx
  - packages/accounting-engine/test/benchmark.test.ts
  - apps/api/test/benchmarking.e2e.test.ts
  - apps/web/e2e/benchmarking-flow.test.mjs
  - docs/BENCHMARKING.md

### NAV-001 — Create a premium sidebar and global navigation system

- Module: Navigation structure
- Status: **Tested**
- Notes: Sidebar, org switcher and global search (Ctrl+K command palette over pages and records, DS-003) exist. The palette also starts actions (New invoice, New bill, Record a payment, New journal entry and ten more) that the person's role and plan allow.
- Evidence:
  - apps/web/src
  - apps/web/src/components/command-palette.tsx
  - apps/web/e2e/command-palette-flow.test.mjs
  - apps/web/src/lib/palette.ts
  - apps/web/test/palette.test.ts

### NAV-002 — Overview

- Module: Navigation structure
- Status: **Tested**
- Notes: Overview: dashboard, copilot, alerts, approvals, my tasks, documents; every page opened by the navigation sweep for an Indian and a UK organisation.
- Evidence:
  - apps/web/e2e/navigation-sweep.test.mjs
  - apps/web/src/lib/nav.ts
  - apps/web/test/nav.test.ts

### NAV-003 — Executive Command Center

- Module: Navigation structure
- Status: **Tested**
- Notes: Overview → Dashboard and Reports → Role dashboards (executive and board views) and Executive report. Every link in the menu is opened by the navigation sweep browser test as an Indian and a UK owner, with no failed request or console error.
- Evidence:
  - apps/web/e2e/navigation-sweep.test.mjs
  - apps/web/src/lib/nav.ts
  - apps/web/test/nav.test.ts
  - apps/web/e2e/role-dashboards-admin-flow.test.mjs

### NAV-004 — AI Finance Copilot

- Module: Navigation structure
- Status: **Integration pending**
- Notes: Copilot screen with saved conversations; answers come from read-only tools over the books (P&L, balance sheet, trial balance, ageing, KPIs, management report, cash-flow forecast, budget vs actual, alerts, compliance calendar) and list the reports used. Runs on Anthropic's Claude API through the official SDK; tested end to end against a local stand-in for the API. Not yet run against the live API: waiting for ANTHROPIC_API_KEY.
- Evidence:
  - apps/api/src/copilot
  - apps/api/test/copilot.e2e.test.ts
  - apps/web/e2e/copilot-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/copilot
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json

### NAV-005 — Accounting

- Module: Navigation structure
- Status: **Tested**
- Notes: Accounting: chart of accounts, journals, periods, fixed assets, consolidation and more; every page opened by the navigation sweep.
- Evidence:
  - apps/web/e2e/navigation-sweep.test.mjs
  - apps/web/src/lib/nav.ts
  - apps/web/test/nav.test.ts

### NAV-006 — General Ledger

- Module: Navigation structure
- Status: **Tested**
- Notes: General ledger pages (journals, journal templates, general ledger report, ledger replay) opened by the navigation sweep; ledger flows in ledger-flow and journals tests.
- Evidence:
  - apps/web/e2e/navigation-sweep.test.mjs
  - apps/web/src/lib/nav.ts
  - apps/web/test/nav.test.ts

### NAV-007 — Accounts Receivable

- Module: Navigation structure
- Status: **Tested**
- Notes: Sales group: invoices, receipts, ageing, collections, disputes, payment links, predictions and the rest of receivables. Every link in the menu is opened by the navigation sweep browser test as an Indian and a UK owner, with no failed request or console error.
- Evidence:
  - apps/web/e2e/navigation-sweep.test.mjs
  - apps/web/src/lib/nav.ts
  - apps/web/test/nav.test.ts

### NAV-008 — Accounts Payable

- Module: Navigation structure
- Status: **Tested**
- Notes: Purchases group: bills, payments, ageing, schedules, batches, vendor checks and the rest of payables. Every link in the menu is opened by the navigation sweep browser test as an Indian and a UK owner, with no failed request or console error.
- Evidence:
  - apps/web/e2e/navigation-sweep.test.mjs
  - apps/web/src/lib/nav.ts
  - apps/web/test/nav.test.ts

### NAV-009 — Banking

- Module: Navigation structure
- Status: **Tested**
- Notes: Banking group: bank accounts, feeds, bank connections, unusual activity, reconciliation exceptions, cash forecast, treasury, loans, fixed deposits. Every link in the menu is opened by the navigation sweep browser test as an Indian and a UK owner, with no failed request or console error.
- Evidence:
  - apps/web/e2e/navigation-sweep.test.mjs
  - apps/web/src/lib/nav.ts
  - apps/web/test/nav.test.ts

### NAV-010 — Reconciliation

- Module: Navigation structure
- Status: **Tested**
- Notes: Reconciliation: bank reconciliation, reconciliation exceptions and account reconciliations; opened by the navigation sweep and covered by their own flows.
- Evidence:
  - apps/web/e2e/navigation-sweep.test.mjs
  - apps/web/src/lib/nav.ts
  - apps/web/test/nav.test.ts

### NAV-011 — Taxation

- Module: Navigation structure
- Status: **Tested**
- Notes: Tax group, filtered by the organisation's country (GST/TDS for India; VAT and CIS for the UK; GST/BAS/HST/VAT 201/UStVA/US sales tax for their countries). Every link in the menu is opened by the navigation sweep browser test as an Indian and a UK owner, with no failed request or console error.
- Evidence:
  - apps/web/e2e/navigation-sweep.test.mjs
  - apps/web/src/lib/nav.ts
  - apps/web/test/nav.test.ts

### NAV-012 — Payroll

- Module: Navigation structure
- Status: **Tested**
- Notes: Payroll group (pay runs, employees, leave, bonus, settings) for countries whose payroll module exists (India today). Every link in the menu is opened by the navigation sweep browser test as an Indian and a UK owner, with no failed request or console error.
- Evidence:
  - apps/web/e2e/navigation-sweep.test.mjs
  - apps/web/src/lib/nav.ts
  - apps/web/test/nav.test.ts

### NAV-013 — Expenses

- Module: Navigation structure
- Status: **Tested**
- Notes: Expenses group: claims, reports, trips, company cards, receipts, categories, risk, forecasts, budgets, reconciliation, routing, evidence; employees see their own items. Every link in the menu is opened by the navigation sweep browser test as an Indian and a UK owner, with no failed request or console error.
- Evidence:
  - apps/web/e2e/navigation-sweep.test.mjs
  - apps/web/src/lib/nav.ts
  - apps/web/test/nav.test.ts

### NAV-014 — Procurement

- Module: Navigation structure
- Status: **Implemented**
- Notes: Procurement pages live in Purchases: purchase orders, vendor onboarding, supplier negotiation, vendor contracts, bill exceptions. No separate Procurement section; requisitions, RFQs and the other PROC features are not built yet.
- Evidence:
  - apps/web/e2e/navigation-sweep.test.mjs
  - apps/web/src/lib/nav.ts
  - apps/web/test/nav.test.ts

### NAV-015 — Treasury

- Module: Navigation structure
- Status: **Tested**
- Notes: Banking → Treasury (cash by currency), Loans and Fixed deposits. Every link in the menu is opened by the navigation sweep browser test as an Indian and a UK owner, with no failed request or console error.
- Evidence:
  - apps/web/e2e/navigation-sweep.test.mjs
  - apps/web/src/lib/nav.ts
  - apps/web/test/nav.test.ts

### NAV-016 — Financial Planning

- Module: Navigation structure
- Status: **Tested**
- Notes: Planning group: Virtual CFO, budgets, forecasts, digital twin, recovery, disasters, impact, opportunities, decision memory. Every link in the menu is opened by the navigation sweep browser test as an Indian and a UK owner, with no failed request or console error.
- Evidence:
  - apps/web/e2e/navigation-sweep.test.mjs
  - apps/web/src/lib/nav.ts
  - apps/web/test/nav.test.ts

### NAV-017 — Budgets

- Module: Navigation structure
- Status: **Tested**
- Notes: Planning → Budgets and Budget vs actual. Every link in the menu is opened by the navigation sweep browser test as an Indian and a UK owner, with no failed request or console error.
- Evidence:
  - apps/web/e2e/navigation-sweep.test.mjs
  - apps/web/src/lib/nav.ts
  - apps/web/test/nav.test.ts

### NAV-018 — Forecasting

- Module: Navigation structure
- Status: **Tested**
- Notes: Planning → Cash-flow forecast and Forecast lab; Sales → Revenue forecast; Expenses → Expense forecast; Tax → Tax forecast. Every link in the menu is opened by the navigation sweep browser test as an Indian and a UK owner, with no failed request or console error.
- Evidence:
  - apps/web/e2e/navigation-sweep.test.mjs
  - apps/web/src/lib/nav.ts
  - apps/web/test/nav.test.ts

### NAV-019 — Financial Digital Twin

- Module: Navigation structure
- Status: **Tested**
- Notes: Planning → Digital twin (scenarios, surface). Every link in the menu is opened by the navigation sweep browser test as an Indian and a UK owner, with no failed request or console error.
- Evidence:
  - apps/web/e2e/navigation-sweep.test.mjs
  - apps/web/src/lib/nav.ts
  - apps/web/test/nav.test.ts
  - apps/web/e2e/twin-flow.test.mjs

### NAV-020 — Financial War Room

- Module: Navigation structure
- Status: **Tested**
- Notes: The war room opens from each digital twin scenario (Planning → Digital twin → scenario). Every link in the menu is opened by the navigation sweep browser test as an Indian and a UK owner, with no failed request or console error.
- Evidence:
  - apps/web/e2e/navigation-sweep.test.mjs
  - apps/web/src/lib/nav.ts
  - apps/web/test/nav.test.ts
  - apps/web/e2e/war-room-flow.test.mjs

### NAV-021 — Projects

- Module: Navigation structure
- Status: **Implemented**
- Notes: Accounting → Departments and projects (dimensions on lines) and Reports → Profit by department / Department performance. No project workspace with budgets, billing or profitability yet.
- Evidence:
  - apps/web/e2e/navigation-sweep.test.mjs
  - apps/web/src/lib/nav.ts
  - apps/web/test/nav.test.ts

### NAV-022 — Contracts

- Module: Navigation structure
- Status: **Tested**
- Notes: Sales → Contracts.
- Evidence:
  - apps/web/src/lib/nav.ts
  - apps/web/e2e/contracts-flow.test.mjs

### NAV-023 — Customers

- Module: Navigation structure
- Status: **Tested**
- Notes: Sales → Customers, Customer onboarding, insights and behaviour. Every link in the menu is opened by the navigation sweep browser test as an Indian and a UK owner, with no failed request or console error.
- Evidence:
  - apps/web/e2e/navigation-sweep.test.mjs
  - apps/web/src/lib/nav.ts
  - apps/web/test/nav.test.ts

### NAV-024 — Vendors

- Module: Navigation structure
- Status: **Tested**
- Notes: Purchases → Vendors, Vendor onboarding, performance, risk, tax checks, contracts. Every link in the menu is opened by the navigation sweep browser test as an Indian and a UK owner, with no failed request or console error.
- Evidence:
  - apps/web/e2e/navigation-sweep.test.mjs
  - apps/web/src/lib/nav.ts
  - apps/web/test/nav.test.ts

### NAV-025 — Inventory Finance

- Module: Navigation structure
- Status: **Tested**
- Notes: Inventory section in the menu (its own module, suggested off for services/software/education): Stock items and Stock valuation. Perpetual stock at weighted average cost posting to the ledger.
- Evidence:
  - apps/web/src/lib/nav.ts
  - packages/accounting-engine/src/modules.ts
  - apps/web/src/app/orgs/[orgId]/inventory/page.tsx
  - packages/accounting-engine/src/inventory.ts
  - packages/accounting-engine/test/inventory.test.ts
  - apps/api/src/inventory/inventory.service.ts
  - apps/api/test/inventory.e2e.test.ts
  - apps/web/e2e/inventory-flow.test.mjs
  - docs/INVENTORY.md

### NAV-026 — Fixed Assets

- Module: Navigation structure
- Status: **Tested**
- Notes: Accounting → Fixed assets: register, add or change an asset, asset detail with schedule and disposal, depreciation runs; opened by the navigation sweep.
- Evidence:
  - apps/web/e2e/navigation-sweep.test.mjs
  - apps/web/src/lib/nav.ts
  - apps/web/test/nav.test.ts

### NAV-027 — Multi-Entity Finance

- Module: Navigation structure
- Status: **Tested**
- Notes: Organisation switcher in the header for people in several organisations, and Reports → Group consolidation. Every link in the menu is opened by the navigation sweep browser test as an Indian and a UK owner, with no failed request or console error.
- Evidence:
  - apps/web/e2e/navigation-sweep.test.mjs
  - apps/web/src/lib/nav.ts
  - apps/web/test/nav.test.ts
  - apps/web/e2e/consolidation-flow.test.mjs

### NAV-028 — Financial Consolidation

- Module: Navigation structure
- Status: **Tested**
- Notes: Reports → Group consolidation. Every link in the menu is opened by the navigation sweep browser test as an Indian and a UK owner, with no failed request or console error.
- Evidence:
  - apps/web/e2e/navigation-sweep.test.mjs
  - apps/web/src/lib/nav.ts
  - apps/web/test/nav.test.ts
  - apps/web/e2e/consolidation-flow.test.mjs

### NAV-029 — Reports

- Module: Navigation structure
- Status: **Tested**
- Notes: Reports section with the reporting studio and every statement and analysis page; opened by the navigation sweep.
- Evidence:
  - apps/web/e2e/navigation-sweep.test.mjs
  - apps/web/src/lib/nav.ts
  - apps/web/test/nav.test.ts

### NAV-030 — Business Intelligence

- Module: Navigation structure
- Status: **Tested**
- Notes: Reports group: reporting studio, dashboards, role dashboards, financial visuals, timeline, landscape, revenue globe, KPIs, report designer, scheduled reports. Every link in the menu is opened by the navigation sweep browser test as an Indian and a UK owner, with no failed request or console error.
- Evidence:
  - apps/web/e2e/navigation-sweep.test.mjs
  - apps/web/src/lib/nav.ts
  - apps/web/test/nav.test.ts

### NAV-031 — Fraud and Risk

- Module: Navigation structure
- Status: **Tested**
- Notes: Reports → Risk monitor; Purchases → Payment fraud checks, Vendor risk, Unusual bills; Banking → Unusual bank activity; Expenses → Unusual expenses. Every link in the menu is opened by the navigation sweep browser test as an Indian and a UK owner, with no failed request or console error.
- Evidence:
  - apps/web/e2e/navigation-sweep.test.mjs
  - apps/web/src/lib/nav.ts
  - apps/web/test/nav.test.ts

### NAV-032 — Compliance

- Module: Navigation structure
- Status: **Tested**
- Notes: Tax → Compliance calendar, Compliance documents, Deadline risk, Regulatory changes; Governance → controls, internal audit and audit evidence. Every link in the menu is opened by the navigation sweep browser test as an Indian and a UK owner, with no failed request or console error.
- Evidence:
  - apps/web/e2e/navigation-sweep.test.mjs
  - apps/web/src/lib/nav.ts
  - apps/web/test/nav.test.ts

### NAV-033 — Audit

- Module: Navigation structure
- Status: **Tested**
- Notes: Governance audit pages (audit trail, internal audit, evidence, findings, samples, ledger replay, segregation of duties, controls); opened by the navigation sweep.
- Evidence:
  - apps/web/e2e/navigation-sweep.test.mjs
  - apps/web/src/lib/nav.ts
  - apps/web/test/nav.test.ts

### NAV-034 — Documents

- Module: Navigation structure
- Status: **Tested**
- Notes: Overview → Documents: every file in use across the books (newest version, removed files left out), only on records the caller may see, searchable by file or record name, filtered by file type and record type, each opened in the document viewer with a link to its record.
- Evidence:
  - apps/api/src/attachments/attachments.service.ts
  - apps/api/test/documents-library.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/documents/page.tsx
  - apps/web/src/components/document-viewer.tsx
  - apps/web/e2e/documents-library-flow.test.mjs
  - docs/DOCUMENTS.md

### NAV-035 — AI Agent Workforce

- Module: Navigation structure
- Status: **Implemented**
- Notes: Governance → AI control center, AI activity and AI performance cover the assistant and background AI work. No workforce of separately managed agents yet (most AGENT features not started).
- Evidence:
  - apps/web/e2e/navigation-sweep.test.mjs
  - apps/web/src/lib/nav.ts
  - apps/web/test/nav.test.ts

### NAV-036 — Automation Studio

- Module: Navigation structure
- Status: **Tested**
- Notes: Automation Studio: automations list, visual builder (the flow drawn while building, drag and drop between branches) over events, schedules and dates, conditions with an otherwise branch, tasks, parallel tasks, escalations, emails, webhooks, API calls and documents; test (emails go to the tester only), run log with each attempt, versions and signing secrets for owners and admins.
- Evidence:
  - apps/web/e2e/automations-flow.test.mjs
  - apps/web/e2e/automations-schedule-email.test.mjs
  - apps/web/src/app/orgs/[orgId]/automations
  - apps/web/src/components/workflows/flow-canvas.tsx
  - apps/web/e2e/workflow-visual-builder-flow.test.mjs
  - apps/web/e2e/automations-branches.test.mjs

### NAV-037 — Financial Recovery

- Module: Navigation structure
- Status: **Tested**
- Notes: Planning → Recovery planner. Every link in the menu is opened by the navigation sweep browser test as an Indian and a UK owner, with no failed request or console error.
- Evidence:
  - apps/web/e2e/navigation-sweep.test.mjs
  - apps/web/src/lib/nav.ts
  - apps/web/test/nav.test.ts
  - apps/web/e2e/recovery-flow.test.mjs

### NAV-038 — Financial Benchmarking

- Module: Navigation structure
- Status: **Tested**
- Notes: Planning → Benchmarking, shown once the benchmarking flag is on for the organisation. Every link in the menu is opened by the navigation sweep browser test as an Indian and a UK owner, with no failed request or console error.
- Evidence:
  - apps/web/e2e/navigation-sweep.test.mjs
  - apps/web/src/lib/nav.ts
  - apps/web/test/nav.test.ts
  - apps/web/e2e/benchmarking-flow.test.mjs

### NAV-039 — Integrations

- Module: Navigation structure
- Status: **Tested**
- Notes: Governance → Integrations, for owners and admins (org.manage).
- Evidence:
  - apps/api/src/integrations/integrations.service.ts
  - apps/api/src/integrations/secret-box.ts
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json
  - apps/web/src/app/orgs/[orgId]/settings/integrations/page.tsx
  - apps/api/test/integrations.e2e.test.ts
  - apps/web/e2e/integrations-flow.test.mjs
  - docs/INTEGRATIONS.md

### NAV-040 — Subscription Management

- Module: Navigation structure
- Status: **Tested**
- Notes: Governance → Subscription and Usage. Every link in the menu is opened by the navigation sweep browser test as an Indian and a UK owner, with no failed request or console error.
- Evidence:
  - apps/web/e2e/navigation-sweep.test.mjs
  - apps/web/src/lib/nav.ts
  - apps/web/test/nav.test.ts

### NAV-041 — Organization Settings

- Module: Navigation structure
- Status: **Tested**
- Notes: Governance → Organisation setup, Team and roles, Modules, Integrations, Payment gateways, Approval rules, Data retention, Communication policy, Single sign-on, Access rules. Every link in the menu is opened by the navigation sweep browser test as an Indian and a UK owner, with no failed request or console error.
- Evidence:
  - apps/web/e2e/navigation-sweep.test.mjs
  - apps/web/src/lib/nav.ts
  - apps/web/test/nav.test.ts

### NAV-042 — User Management

- Module: Navigation structure
- Status: **Tested**
- Notes: Invite links (token hash stored, 7 days, only the invited email can accept, one use), new link and revoke, role changes within what the actor may grant, removing members, and at least one owner kept (service and trigger). Talk2Tax does not send email; the inviter shares the link.
- Evidence:
  - apps/api/src/organizations/invitations.service.ts
  - apps/api/test/invitations.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/members
  - apps/web/src/app/invite
  - apps/web/e2e/members-flow.test.mjs

### NAV-043 — Security Center

- Module: Navigation structure
- Status: **Tested**
- Notes: Security for an organisation: Governance → Single sign-on, Access rules, AI control center, Segregation of duties, Audit trail; two-step sign-in in the account. Platform side: Admin → Security alerts, Encryption keys, File scanning, Backups. Every link in the menu is opened by the navigation sweep browser test as an Indian and a UK owner, with no failed request or console error.
- Evidence:
  - apps/web/e2e/navigation-sweep.test.mjs
  - apps/web/src/lib/nav.ts
  - apps/web/test/nav.test.ts
  - apps/web/e2e/platform-admin-flow.test.mjs

### NAV-044 — Support

- Module: Navigation structure
- Status: **Tested**
- Notes: Help and support in the Governance group (and for staff who only claim expenses).
- Evidence:
  - apps/web/src/lib/nav.ts
  - apps/web/src/app/orgs/[orgId]/support/page.tsx
  - apps/web/e2e/support-flow.test.mjs

### NAV-045 — Super Admin

- Module: Navigation structure
- Status: **Tested**
- Notes: Platform admin (header link for platform staff): organisations, people, plans, subscriptions, invoices, payments, coupons, contracts, flags, announcements, maintenance, support, security, backups, system health. Every link in the menu is opened by the navigation sweep browser test as an Indian and a UK owner, with no failed request or console error.
- Evidence:
  - apps/web/e2e/navigation-sweep.test.mjs
  - apps/web/src/lib/nav.ts
  - apps/web/test/nav.test.ts
  - apps/web/e2e/platform-admin-flow.test.mjs
  - apps/web/e2e/platform-dashboard-flow.test.mjs

### NAV-046 — Use nested navigation and progressive disclosure

- Module: Navigation structure
- Status: **Tested**
- Notes: Nested navigation: groups that open and close, a command palette and module settings; the sweep follows every link a role and country sees.
- Evidence:
  - apps/web/e2e/navigation-sweep.test.mjs
  - apps/web/src/lib/nav.ts
  - apps/web/test/nav.test.ts

### NAV-047 — Do not overwhelm users by showing all modules simultaneously

- Module: Navigation structure
- Status: **Tested**
- Notes: Sidebar shows only modules that exist and that the organisation keeps on (Settings → Modules, NAV-048); modules-flow turns groups off and on.
- Evidence:
  - apps/web/e2e/navigation-sweep.test.mjs
  - apps/web/src/lib/nav.ts
  - apps/web/test/nav.test.ts
  - apps/web/e2e/modules-flow.test.mjs

### NAV-048 — Allow organizations to enable only the modules relevant to them

- Module: Navigation structure
- Status: **Tested**
- Notes: Owners and admins turn Sales, Purchases, Banking, Expenses, Payroll (India), Tax or Planning off; the menu and command palette drop them for everyone. Overview, Accounting, Reports and Governance are always on. Records and links stay. Suggestions from the setup profile; changes audited.
- Evidence:
  - packages/accounting-engine/src/modules.ts
  - packages/accounting-engine/test/modules.test.ts
  - apps/api/src/modules/modules.service.ts
  - apps/api/test/modules.e2e.test.ts
  - apps/web/src/app/orgs/[orgId]/settings/modules/page.tsx
  - apps/web/src/lib/nav.ts
  - apps/web/test/nav.test.ts
  - apps/web/e2e/modules-flow.test.mjs
  - docs/MODULES.md

### DS-001 — Create a reusable design system

- Module: Design system
- Status: **Tested**
- Notes: Reusable design system: tokens (colours, chart series, gradients, radii, motion) in packages/design-system with contrast tests, components in packages/ui, and a CI check that screens use them.
- Evidence:
  - packages/design-system/src/tokens.ts
  - packages/ui/src/index.ts
  - scripts/check-design-quality.mjs
  - apps/web/e2e/visual-regression.test.mjs
  - apps/web/e2e/accessibility.test.mjs
  - docs/DESIGN_QUALITY.md
  - packages/design-system/test/contrast.test.mjs

### DS-002 — Navigation sidebar

- Module: Design system
- Status: **Tested**
- Notes: Sidebar from lib/nav.ts filtered by role, country, plan, flags and the organisation's modules; collapsible on small screens; translated labels.
- Evidence:
  - apps/web/src/components/shell.tsx
  - apps/web/src/lib/nav.ts
  - apps/web/test/nav.test.ts
  - apps/web/e2e/expenses-flow.test.mjs

### DS-003 — Command palette

- Module: Design system
- Status: **Tested**
- Notes: Ctrl+K or ⌘K (or Search in the header) opens a search of the pages this person can open and, with reports access, records: contacts, invoices and bills, payments, journals, accounts, projects, departments, loans, fixed assets and alerts. Arrow keys and Enter, or click. No actions (create, run) from the palette yet.
- Evidence:
  - apps/web/src/components/command-palette.tsx
  - apps/web/src/lib/palette.ts
  - apps/web/test/palette.test.ts
  - apps/web/e2e/command-palette-flow.test.mjs

### DS-004 — Global search

- Module: Design system
- Status: **Tested**
- Notes: Global search is the command palette (Ctrl+K / ⌘K or Search in the header) over pages, records and actions (see DS-003).
- Evidence:
  - apps/web/src/components/command-palette.tsx
  - apps/web/test/palette.test.ts
  - apps/web/e2e/command-palette-flow.test.mjs

### DS-005 — Dashboard cards

- Module: Design system
- Status: **Tested**
- Notes: Dashboard cards: Stat for balances and KpiCard for this month's revenue, expenses, net income and month-end cash, each with its move against last month and a line of the year so far.
- Evidence:
  - packages/accounting-engine/src/kpi-trend.ts
  - packages/accounting-engine/test/kpi-trend.test.ts
  - packages/ui/src/kpi.tsx
  - apps/web/src/app/orgs/[orgId]/page.tsx
  - apps/web/e2e/kpi-cards-flow.test.mjs

### DS-006 — Financial KPI cards

- Module: Design system
- Status: **Tested**
- Notes: Financial KPI cards: decimal change and percentage against the previous period (engine kpiTrend), coloured by whether the move is good news for that measure (expenses down is green), written out for screen readers; nothing to compare in the first month of a financial year.
- Evidence:
  - packages/accounting-engine/src/kpi-trend.ts
  - packages/accounting-engine/test/kpi-trend.test.ts
  - packages/ui/src/kpi.tsx
  - apps/web/src/app/orgs/[orgId]/page.tsx
  - apps/web/e2e/kpi-cards-flow.test.mjs

### DS-007 — Data tables

- Module: Design system
- Status: **Tested**
- Notes: Data tables: shared Table (keyboard-scrollable) and SortableTh with aria-sort; invoice and bill lists sort by number, date, due date and total on the server and page after filtering.
- Evidence:
  - packages/ui/src/filters.tsx
  - packages/ui/src/states.tsx
  - packages/ui/src/date-range.ts
  - packages/ui/src/table.tsx
  - apps/web/src/components/ledger/documents-list.tsx
  - apps/api/test/document-filters.e2e.test.ts
  - apps/web/test/date-range.test.ts
  - apps/web/e2e/document-filters-flow.test.mjs
  - docs/DESIGN_SYSTEM.md

### DS-008 — Advanced filters

- Module: Design system
- Status: **Tested**
- Notes: Advanced filters: FilterBar with search, extra fields and a removable chip per filter in force; invoice and bill lists filter by words in number/reference/contact, issue dates and a total range, kept in the URL.
- Evidence:
  - packages/ui/src/filters.tsx
  - packages/ui/src/states.tsx
  - packages/ui/src/date-range.ts
  - packages/ui/src/table.tsx
  - apps/web/src/components/ledger/documents-list.tsx
  - apps/api/test/document-filters.e2e.test.ts
  - apps/web/test/date-range.test.ts
  - apps/web/e2e/document-filters-flow.test.mjs
  - docs/DESIGN_SYSTEM.md

### DS-009 — Charts

- Module: Design system
- Status: **Tested**
- Notes: Charts (recharts and SVG) share tokens, carry role=img/group with a label naming their table, and show their figures in a table; keyboard and reduced-motion behaviour tested.
- Evidence:
  - apps/web/test/charts.test.ts
  - apps/web/e2e/visual-accessibility.test.mjs
  - docs/VISUAL_ACCESSIBILITY.md

### DS-010 — Financial calculators

- Module: Design system
- Status: **Tested**
- Notes: Planning → Financial calculators: loan instalments (EMI) with the full repayment schedule, tax on a price (inclusive or exclusive), margin and markup (from a price or a wanted margin), and break-even units. Exact decimals rounded to the organisation's currency; impossible figures show a reason instead of a result. Nothing is written to the books.
- Evidence:
  - packages/accounting-engine/src/calculators.ts
  - packages/accounting-engine/test/calculators.test.ts
  - apps/web/src/app/orgs/[orgId]/planning/calculators/page.tsx
  - apps/web/e2e/financial-calculators-flow.test.mjs
  - docs/FINANCIAL_CALCULATORS.md

### DS-011 — Date selectors

- Module: Design system
- Status: **Tested**
- Notes: Date selectors: DateRangeField with presets (this/last month, quarter and financial year following the organisation's first month, last 30/90 days) and custom from/to.
- Evidence:
  - packages/ui/src/filters.tsx
  - packages/ui/src/states.tsx
  - packages/ui/src/date-range.ts
  - packages/ui/src/table.tsx
  - apps/web/src/components/ledger/documents-list.tsx
  - apps/api/test/document-filters.e2e.test.ts
  - apps/web/test/date-range.test.ts
  - apps/web/e2e/document-filters-flow.test.mjs
  - docs/DESIGN_SYSTEM.md

### DS-012 — Currency selectors

- Module: Design system
- Status: **Tested**
- Notes: Currency and exchange-rate picker on invoices, bills, credits and payments: shows the recorded rate on the date and the home-currency amount.
- Evidence:
  - apps/web/src/components/ledger/currency-rate.tsx
  - apps/web/e2e/fx-documents-flow.test.mjs

### DS-013 — Multi-company selectors

- Module: Design system
- Status: **Tested**
- Notes: Searchable organisation switcher in the header: country, currency, role, data region, and what would stop the person working there for each organisation; real before demonstrations; keyboard combobox; switching keeps the section but never a record or period.
- Evidence:
  - apps/web/src/components/org-switcher.tsx
  - apps/web/src/lib/org-switch.ts
  - apps/web/test/org-switch.test.ts
  - apps/web/e2e/org-switcher-flow.test.mjs
  - docs/ORG_SWITCHER.md

### DS-014 — Approval dialogs

- Module: Design system
- Status: **Tested**
- Notes: Approval dialogs: submit with a note, approve or reject with a reason in a dialog; documents and journals.
- Evidence:
  - apps/web/src/components/approvals/approval-card.tsx
  - apps/web/e2e/approvals-flow.test.mjs
  - apps/web/e2e/journal-approvals-flow.test.mjs

### DS-015 — AI recommendation cards

- Module: Design system
- Status: **Tested**
- Notes: Shared AI recommendation card: AI mark, confidence in words, proposal, reason, checks against the books (failures announced), what the model saw, and the person's actions with a note that nothing changes until a person accepts. Used for the bank reconciliation agent's suggestions.
- Evidence:
  - packages/ui/src/ai.tsx
  - apps/web/src/app/orgs/[orgId]/banking/[accountId]/ai/page.tsx
  - apps/web/e2e/bank-ai-flow.test.mjs
  - docs/AI_INDICATORS.md

### DS-016 — Agent status indicators

- Module: Design system
- Status: **Tested**
- Notes: Each AI agent's status (stopped, not set up, off, limit reached, working, waiting for you, recent failures, ready) from the checks it runs before calling the model, running tasks, waiting proposals and failures in the last 24 hours. Strip in the AI control center; each agent's page shows its own. Readable by every member; no usage or cost.
- Evidence:
  - packages/accounting-engine/src/agent-status.ts
  - packages/accounting-engine/test/agent-status.test.ts
  - apps/api/src/ai-control/ai-control.service.ts
  - apps/api/test/agent-status.e2e.test.ts
  - packages/ui/src/ai.tsx
  - apps/web/src/components/agent-status.tsx
  - apps/web/e2e/agent-status-flow.test.mjs
  - docs/AI_INDICATORS.md

### DS-017 — Workflow builders

- Module: Design system
- Status: **Tested**
- Notes: Workflow builder: Governance → Automations builds a workflow from a trigger, conditions, branches and actions, tests it and keeps versions.
- Evidence:
  - apps/web/src/app/orgs/[orgId]/automations
  - apps/web/e2e/automations-flow.test.mjs
  - apps/web/e2e/automations-branches.test.mjs

### DS-018 — Document viewers

- Module: Design system
- Status: **Tested**
- Notes: Document viewer for PDFs (pdf.js, page by page, XFA off) and images: zoom, actual size, rotate, download, link to the record. Used on the Documents page and on every record's Attachments card.
- Evidence:
  - apps/web/src/components/document-viewer.tsx
  - apps/web/src/components/attachments.tsx
  - apps/web/e2e/documents-library-flow.test.mjs
  - docs/DOCUMENTS.md

### DS-019 — Notification center

- Module: Design system
- Status: **Tested**
- Notes: Bell in the header with the unread count (red when something is critical); its panel lists the person's open tasks, approvals they can give now and active critical/warning alerts, each read with their own permissions, newest first, with links to each record; Mark all as seen is kept per person (notification_reads), and anything newer counts as unread again. Refreshes every minute.
- Evidence:
  - packages/accounting-engine/src/notification-center.ts
  - packages/accounting-engine/test/notification-center.test.ts
  - apps/api/src/notifications/notifications.service.ts
  - apps/api/test/notifications.e2e.test.ts
  - apps/web/src/components/notification-center.tsx
  - apps/web/e2e/notifications-flow.test.mjs
  - docs/DESIGN_SYSTEM.md

### DS-020 — Financial alerts

- Module: Design system
- Status: **Tested**
- Notes: Financial alerts reach people through the notification center: active critical and warning alerts with their summary, ranked with overdue tasks (critical) and waiting approvals; the Alerts page keeps the full list and rules.
- Evidence:
  - packages/accounting-engine/src/notification-center.ts
  - packages/accounting-engine/test/notification-center.test.ts
  - apps/api/src/notifications/notifications.service.ts
  - apps/api/test/notifications.e2e.test.ts
  - apps/web/src/components/notification-center.tsx
  - apps/web/e2e/notifications-flow.test.mjs
  - docs/DESIGN_SYSTEM.md

### DS-021 — Audit timeline

- Module: Design system
- Status: **Tested**
- Notes: Audit timeline: the transaction history card on documents, payments, journals and claims tells each record's story from the audit trail, with each event's hash checked.
- Evidence:
  - apps/web/src/components/transaction-history.tsx
  - apps/web/e2e/transaction-history-flow.test.mjs

### DS-022 — Scenario controls

- Module: Design system
- Status: **Tested**
- Notes: Scenario controls: the digital twin's driver sliders and inputs (volume, price, costs, timing) replay the model as they change.
- Evidence:
  - apps/web/src/app/orgs/[orgId]/planning/twin
  - apps/web/e2e/twin-flow.test.mjs

### DS-023 — Report builders

- Module: Design system
- Status: **Tested**
- Notes: Report builder: Reports → Report designer builds reports from rows, columns and formulas over the ledger, with templates and versions.
- Evidence:
  - apps/web/src/components/report-designer
  - apps/web/e2e/report-designer-flow.test.mjs
  - docs/REPORT_DESIGNER.md

### DS-024 — Form components

- Module: Design system
- Status: **Tested**
- Notes: Form components: Input, Textarea, Select and Field (label, hint and error wired for screen readers) used by every form; the accessibility suite checks forms with axe.
- Evidence:
  - packages/ui/src/form.tsx
  - apps/web/e2e/accessibility.test.mjs

### DS-025 — Empty states

- Module: Design system
- Status: **Tested**
- Notes: Empty states: EmptyState used across lists; filtered lists say no records match these filters.
- Evidence:
  - packages/ui/src/filters.tsx
  - packages/ui/src/states.tsx
  - packages/ui/src/date-range.ts
  - packages/ui/src/table.tsx
  - apps/web/src/components/ledger/documents-list.tsx
  - apps/api/test/document-filters.e2e.test.ts
  - apps/web/test/date-range.test.ts
  - apps/web/e2e/document-filters-flow.test.mjs
  - docs/DESIGN_SYSTEM.md

### DS-026 — Loading states

- Module: Design system
- Status: **Tested**
- Notes: Loading states: LoadingState placeholder rows announced to screen readers, still under reduced motion; used on invoice and bill lists.
- Evidence:
  - packages/ui/src/filters.tsx
  - packages/ui/src/states.tsx
  - packages/ui/src/date-range.ts
  - packages/ui/src/table.tsx
  - apps/web/src/components/ledger/documents-list.tsx
  - apps/api/test/document-filters.e2e.test.ts
  - apps/web/test/date-range.test.ts
  - apps/web/e2e/document-filters-flow.test.mjs
  - docs/DESIGN_SYSTEM.md

### DS-027 — Error states

- Module: Design system
- Status: **Tested**
- Notes: Error states: ErrorState with the server's reason and Try again (role=alert); used on invoice and bill lists.
- Evidence:
  - packages/ui/src/filters.tsx
  - packages/ui/src/states.tsx
  - packages/ui/src/date-range.ts
  - packages/ui/src/table.tsx
  - apps/web/src/components/ledger/documents-list.tsx
  - apps/api/test/document-filters.e2e.test.ts
  - apps/web/test/date-range.test.ts
  - apps/web/e2e/document-filters-flow.test.mjs
  - docs/DESIGN_SYSTEM.md

### DS-028 — Use animation to improve comprehension

- Module: Design system
- Status: **Tested**
- Notes: Animation is used only to explain a change (what arrived, where a figure came from, which way it moved, how far a process got) and always follows the person's motion setting; under reduced motion everything ends at once.
- Evidence:
  - apps/web/src/app/globals.css
  - apps/web/src/lib/motion.ts
  - apps/web/e2e/motion-transitions-flow.test.mjs
  - apps/web/e2e/motion-flow.test.mjs
  - docs/MOTION.md

### DS-029 — Cash movement animation

- Module: Design system
- Status: **Tested**
- Notes: Cash flows run along their routes in the cash-flow network; bank cash forecast balances count to their new values and tint the way they moved. Still under reduced motion.
- Evidence:
  - apps/web/src/components/reports/cash-flow-network.tsx
  - apps/web/e2e/cash-flow-network-flow.test.mjs
  - apps/web/src/components/moving-money.tsx
  - apps/web/src/app/orgs/[orgId]/banking/cash-movements/page.tsx
  - apps/web/e2e/motion-transitions-flow.test.mjs
  - docs/MOTION.md

### DS-030 — Financial chart transitions

- Module: Design system
- Status: **Tested**
- Notes: Every chart series grows into new values and stands still under reduced motion; a unit test fails any chart series that ignores the setting.
- Evidence:
  - apps/web/test/chart-motion.test.ts
  - apps/web/src/components/period-chart.tsx
  - docs/MOTION.md

### DS-031 — Risk alert transitions

- Module: Design system
- Status: **Tested**
- Notes: A new risk alert found by a check run slides in and glows once; alerts already there, and alerts on a fresh visit, stay still.
- Evidence:
  - apps/web/src/app/orgs/[orgId]/alerts/page.tsx
  - apps/web/src/components/moving-money.tsx
  - apps/web/e2e/motion-transitions-flow.test.mjs
  - docs/MOTION.md

### DS-032 — Workflow execution visualization

- Module: Design system
- Status: **Tested**
- Notes: A workflow run drawn as a path from its trigger through its conditions to each action, steps appearing in order with what happened to each; a waiting step pulses.
- Evidence:
  - apps/web/src/lib/workflows.ts
  - apps/web/test/workflow-path.test.ts
  - apps/web/src/app/orgs/[orgId]/automations/[workflowId]/page.tsx
  - apps/web/e2e/automations-flow.test.mjs
  - docs/MOTION.md

### DS-033 — Agent collaboration visualization

- Module: Design system
- Status: **Tested**
- Notes: AI control center → Agents and people: each agent's work drawn as hand-offs from the agent's proposals to the person who decides and on to the books or a customer, with counts; work in hand flows along the lane (three passes, still under reduced motion); each lane is read out as a sentence.
- Evidence:
  - apps/web/src/lib/ai-control.ts
  - apps/web/test/agent-handoffs.test.ts
  - apps/web/src/components/agent-collaboration.tsx
  - apps/web/e2e/ai-control-flow.test.mjs
  - docs/AGENT_COLLABORATION.md

### DS-034 — Financial scenario updates

- Module: Design system
- Status: **Tested**
- Notes: A digital-twin scenario's headline figures count to their new values and tint up or down as drivers change, settling on the exact decimal; at once under reduced motion.
- Evidence:
  - apps/web/src/components/moving-money.tsx
  - apps/web/src/components/twin/scenario-builder.tsx
  - apps/web/e2e/motion-transitions-flow.test.mjs
  - docs/MOTION.md

### DS-035 — Interactive drill-down transitions

- Module: Design system
- Status: **Tested**
- Notes: The accounts behind a waterfall figure open from it and are scrolled into view (smoothly unless motion is reduced).
- Evidence:
  - apps/web/src/app/orgs/[orgId]/reports/visuals/page.tsx
  - apps/web/e2e/motion-transitions-flow.test.mjs
  - apps/web/e2e/financial-visuals-flow.test.mjs
  - docs/MOTION.md

### DS-036 — Avoid decorative animation that interferes with accounting work

- Module: Design system
- Status: **Tested**
- Notes: No decorative or looping motion on working screens; nothing moves while a person types; in-between figures are display only; all motion ends at once when reduced.
- Evidence:
  - apps/web/src/app/globals.css
  - apps/web/e2e/motion-transitions-flow.test.mjs
  - apps/web/test/chart-motion.test.ts
  - docs/MOTION.md

### RULE-001 — Do not create fake functional buttons

- Module: Absolute quality rules
- Status: **Implemented**
- Notes: Every button in the web app calls a working API; screens for unbuilt modules are not shown.
- Evidence:
  - apps/web/src

### RULE-002 — Do not create disconnected dashboards

- Module: Absolute quality rules
- Status: **Implemented**
- Notes: The dashboard reads GET /reports/dashboard, computed from posted journals.
- Evidence:
  - apps/web/src

### RULE-003 — Do not substitute static cards for implemented business logic

- Module: Absolute quality rules
- Status: **Implemented**
- Evidence:
  - apps/web/src

### RULE-004 — Do not invent financial data in production

- Module: Absolute quality rules
- Status: **Tested**
- Notes: Synthetic data is refused in production and in any deployed region. Figures shown or sent come from the books: AI summaries and reminders quoting an amount not in the books are rejected, and AI bank suggestions can only use records they were shown.
- Evidence:
  - apps/api/test/seed-guard.test.ts
  - packages/accounting-engine/test/cfo.test.ts
  - packages/accounting-engine/test/collections.test.ts
  - packages/accounting-engine/test/bank-ai.test.ts

### RULE-005 — Do not claim AI functionality when only a static response exists

- Module: Absolute quality rules
- Status: **Tested**
- Notes: Without an API key the copilot says it is not set up and sends nothing; it never shows canned answers. Tests use a scripted stand-in model that is never reachable from the app.
- Evidence:
  - apps/api/src/copilot
  - apps/api/test/copilot.e2e.test.ts
  - apps/web/e2e/copilot-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/copilot
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json

### RULE-006 — Do not claim live banking integration without credentials and provider validation

- Module: Absolute quality rules
- Status: **Tested**
- Notes: CI fails on any customer-readable text that claims a live, real-time or direct bank feed or connection.
- Evidence:
  - scripts/check-claims.mjs
  - scripts/check-claims.test.mjs
  - .github/workflows/ci.yml

### RULE-007 — Do not claim regulatory compliance without verification

- Module: Absolute quality rules
- Status: **Tested**
- Notes: CI fails on claims of certification, regulator or tax-authority approval, or guaranteed compliance.
- Evidence:
  - scripts/check-claims.mjs
  - scripts/check-claims.test.mjs
  - .github/workflows/ci.yml

### RULE-008 — Do not use insecure shortcuts

- Module: Absolute quality rules
- Status: **Tested**
- Notes: CI fails on code that turns a protection off (eval, TLS checks off, unescaped HTML, weak hashes and ciphers, shell commands, unsafe JWT and CORS settings, predictable or hard-coded secrets).
- Evidence:
  - scripts/check-shortcuts.mjs
  - scripts/check-shortcuts.test.mjs
  - apps/api/test/security-suite.e2e.test.ts
  - .github/workflows/ci.yml

### RULE-009 — Do not store secrets in source code

- Module: Absolute quality rules
- Status: **Tested**
- Notes: Secrets come from the environment or sealed per-organisation settings; CI refuses secrets and private keys written into code.
- Evidence:
  - .env.example
  - .gitignore
  - scripts/check-shortcuts.mjs
  - scripts/check-shortcuts.test.mjs

### RULE-010 — Do not bypass tenant permissions

- Module: Absolute quality rules
- Status: **Tested**
- Evidence:
  - apps/api/test/auth-tenancy.e2e.test.ts

### RULE-011 — Do not permit unauthorized AI financial actions

- Module: Absolute quality rules
- Status: **Tested**
- Notes: The copilot has read-only tools only; a call to any other tool is refused and reported back to the model.
- Evidence:
  - apps/api/src/copilot
  - apps/api/test/copilot.e2e.test.ts
  - apps/web/e2e/copilot-flow.test.mjs
  - apps/web/src/app/orgs/[orgId]/copilot
  - apps/api/src/db/guards
  - apps/api/src/db/constraints/catalog.json

### RULE-012 — Do not use floating-point arithmetic for financial postings

- Module: Absolute quality rules
- Status: **Tested**
- Evidence:
  - packages/accounting-engine/test/money.test.ts

### RULE-013 — Do not modify historical posted transactions silently

- Module: Absolute quality rules
- Status: **Tested**
- Evidence:
  - apps/api/test/ledger.e2e.test.ts

### RULE-014 — Do not expose financial information across tenants

- Module: Absolute quality rules
- Status: **Tested**
- Evidence:
  - apps/api/test/auth-tenancy.e2e.test.ts

### RULE-015 — Do not skip tests for critical accounting functions

- Module: Absolute quality rules
- Status: **Tested**
- Evidence:
  - apps/api/test/ledger.e2e.test.ts
  - packages/accounting-engine/test/journal.test.ts

### RULE-016 — Do not conceal incomplete features

- Module: Absolute quality rules
- Status: **Tested**
- Notes: The registry is generated from features/status.json; CI refuses a Tested feature that names no test and evidence that is no longer in the repository.
- Evidence:
  - docs/FEATURE_STATUS.md
  - docs/KNOWN_LIMITATIONS.md
  - scripts/check-registry-evidence.mjs
  - scripts/check-registry-evidence.test.mjs

### RULE-017 — Do not implement proprietary competitor code

- Module: Absolute quality rules
- Status: **Tested**
- Notes: CI refuses a source file with a competitor copyright or proprietary notice, and any installed package whose licence does not allow a commercial product (only permissive licences, plus named exceptions with the reason).
- Evidence:
  - scripts/check-licences.mjs
  - scripts/check-licences.test.mjs
  - docs/SECURITY.md

### RULE-018 — Do not over-engineer infrastructure unnecessarily

- Module: Absolute quality rules
- Status: **Implemented**
- Notes: Production is one compose file: migrate, API, web and Caddy, on MongoDB. No queue, cache or orchestrator is added until the load test shows a need.
- Evidence:
  - deploy/docker-compose.prod.yml
  - docs/DEPLOYMENT.md

### RULE-019 — Do not sacrifice financial accuracy for visual effects

- Module: Absolute quality rules
- Status: **Tested**
- Notes: Screen previews (withholding, foreign-currency conversion, reconciliations, retainers, salary, GST and TDS totals, usage, unbilled revenue, progress billing) use Decimal helpers; CI refuses float arithmetic on amounts.
- Evidence:
  - scripts/check-money-math.mjs
  - scripts/check-money-math.test.mjs
  - packages/accounting-engine/src/money.ts
  - packages/accounting-engine/test/money.test.ts
  - docs/ACCOUNTING_ENGINE.md

### RULE-020 — Do not prioritize cosmetic completeness over working accounting functionality

- Module: Absolute quality rules
- Status: **Tested**
- Notes: A feature counts as Tested only with a test in the repository; evidence that no longer exists fails CI. 275 stale references to removed PostgreSQL migrations now point at the MongoDB guards and checks that replaced them.
- Evidence:
  - scripts/check-registry-evidence.mjs
  - scripts/check-registry-evidence.test.mjs
  - docs/FEATURE_STATUS.md

