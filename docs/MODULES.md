# Modules an organisation uses (NAV-048)

Each organisation chooses the parts of Talk2Tax it uses, so the menu shows only what is relevant.

| Module | Can be turned off | Offered |
| --- | --- | --- |
| Overview | No | Everywhere |
| Sales, Purchases, Banking, Expenses, Tax, Planning | Yes | Everywhere |
| Payroll | Yes | India only (payroll is India-only) |
| Accounting, Reports, Governance | No | Everywhere |

- **What turning off does:** the module's menu group leaves the sidebar and the command palette for
  everyone in the organisation. Records, permissions and pages are untouched: links to its pages
  still work, and turning it back on loses nothing. It is a menu choice, not an access control.
- **Who:** anyone in the organisation can see the choice (`org.read`); owners and admins change it
  (`org.manage`). Each change is audited as `org.modules_changed` with what was turned off and on.
- **Suggestions:** with an industry and size in organisation setup, the page suggests what a business
  like that often leaves off (for 1 to 10 people: Payroll and Expenses; a very small service business:
  Planning too), with the reason. Suggestions change nothing until someone saves.

## Where it lives

- Engine: `packages/accounting-engine/src/modules.ts` (`MODULES`, `modulesFor`, `moduleChoiceIssues`,
  `suggestHiddenModules`).
- API: `apps/api/src/modules/`, `GET /v1/orgs/:orgId/modules` and `PUT /v1/orgs/:orgId/modules {hidden}`.
  Collection `module_settings` (migration `20270322100000_module_settings`), one per organisation; no
  record means every module is on.
- Web: `/orgs/:orgId/settings/modules` (Governance → Modules); `navFor(org, flags, hidden)` drops the
  hidden groups; the shell reads them with `useOrgModules`.
- Tests: `packages/accounting-engine/test/modules.test.ts`, `apps/api/test/modules.e2e.test.ts`,
  `apps/web/test/nav.test.ts`, `apps/web/e2e/modules-flow.test.mjs`.
