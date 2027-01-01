# AI workforce (AGENT-002..051, AGENT-055..059)

Governance → **AI workforce** is where members give work to specialist agents and where owners
and admins decide how far each agent may act on its own. Every figure an agent reports comes
from one of Talk2Tax's own deterministic checks; the agent never calls an AI model to invent a
number. Agents read as the member who asked, so they see only what that member may see.

## Specialist agents

| Agent | Reads | Permission |
| --- | --- | --- |
| General ledger agent (AGENT-002) | Account reconciliations at the last month end: unreconciled, draft or changed accounts and sub-ledger differences | `reports.read` |
| Journal entry agent (AGENT-003) | Journal suggestions for the month (GL-036); proposes each for a person to post | `journals.read` |
| Accounting policy agent (AGENT-006) | Policy studio: failing tests, versions awaiting approval, untested active policies | `reports.read` |
| Financial statement agent (AGENT-007) | Trial balance and balance sheet today: balance checks, accounts on the wrong side | `reports.read` |
| GST agent (AGENT-008) | GST reconciliation for last month (TAX-044/045) | `reports.read` |
| Income tax agent (AGENT-009) | Income tax computation (TAX-019/020): warnings, changes since finalised, tax payable | `reports.read` |
| TDS agent (AGENT-010) | TDS register for the financial year: overdue deposits, missing PANs, ledger difference | `reports.read` |
| Global tax agent (AGENT-011) | Cross-border report (TAX-038) | `reports.read` |
| Compliance monitoring agent (AGENT-012) | Compliance deadline predictions (TAX-047) | `reports.read` |
| Tax audit agent (AGENT-013) | Tax audit preparation (TAX-051): missing items and items needing attention | `reports.read` |
| Virtual CFO agent (AGENT-014) | Virtual CFO assessment: health score, areas to act on, recommendations | `reports.read` |
| Cash-flow forecasting agent (AGENT-015) | Cash needed next quarter and the liquidity check | `reports.read` |
| Budget planning agent (AGENT-016) | Budgets this year and next, budget-versus-actual check | `reports.read` |
| Profitability agent (AGENT-017) | Why profit changed last month; profitability, cost and growth checks | `reports.read` |
| Working capital agent (AGENT-018) | Working capital check | `reports.read` |
| Financial risk agent (AGENT-019) | Risk, debt, capital and liquidity checks | `reports.read` |
| Financial digital twin agent (AGENT-020) | Digital twin baseline, 6 months back to 12 ahead: risks and missing facts | `reports.read` |
| Customer profitability agent (AGENT-038) | Client ranking: concentration, late payers, revenue drops | `sales.read` |
| Project profitability agent (AGENT-039) | Projects that lost money over 12 months | `reports.read` |
| Vendor management agent (AGENT-025) | Vendor risk (AP-022) and vendor performance (AP-021) | `purchases.read` |
| Procurement agent (AGENT-026) | Procurement savings and purchase commitments against budget | `purchases.read` |
| Payroll agent (AGENT-028) | Payroll report for the year: pay jumps, draft pay runs | `payroll.read` |
| Contract intelligence agent (AGENT-029) | Vendor contract renewals | `purchases.read` |
| Internal audit agent (AGENT-031) | Audit findings overdue, high or ready for review | `audit.read` |
| Financial controls agent (AGENT-032) | Internal controls register and segregation of duties | `audit.read` |
| Regulatory intelligence agent (AGENT-033) | Regulatory changes for the country (TAX-046) | `reports.read` |
| Security monitoring agent (AGENT-034) | Members and two-step sign-in | `members.read` |
| AI quality assurance agent (AGENT-035) | AI decision records over 30 days (PERF-020) | `audit.read` |
| Executive reporting agent (AGENT-036) | Executive and investor reports for ended periods | `reports.read` |
| Financial benchmarking agent (AGENT-037) | Benchmarking against the peer pool | `reports.read` |
| Strategic planning agent (AGENT-040) | Growth, capital allocation and planning checks | `reports.read` |
| Business opportunity agent (AGENT-041) | Growth opportunities, 12 months ahead | `reports.read` |
| Revenue leakage agent (AGENT-021) | Revenue leakage checks (LEAK-001..015): open findings, recoverable value, checks skipped for lack of permission | `reports.read` |
| Expense audit agent (AGENT-027) | Unusual expenses and fraud risk (EXP-023/024) over the last 90 days | `expenses.read` |
| Fraud detection agent (AGENT-030) | Payment fraud checks (AP-028) | `reports.read` |
| Accounts payable agent (AGENT-022) | Bill exceptions against purchase orders (AP-035) | `purchases.read` |
| Accounts receivable agent (AGENT-023) | Collection priorities (AR-034) | `reports.read` |

A check that does not apply to the organisation (no GST registration, TDS not set up, not an Indian company) finishes as "not checked" with the reason, instead of failing and retrying.

The catalogue is `WORKFORCE_AGENTS` in `packages/accounting-engine/src/agent-workforce.ts`; each
agent's reader is in `apps/api/src/agent-workforce/agent-readers.ts`. An agent is only listed
once its reader exists. The model-based agents (collections, bank reconciliation, month-end
close, copilot, Virtual CFO) stay in the AI control center.

## Orchestration

- **Routing (AGENT-042).** A request in the member's own words goes to the agent whose topics it
  mentions most (a multi-word topic counts once per word; ties go to the agent listed first),
  among the agents the member may use that are switched on. No match: the member picks one.
  The routing event records the topics matched and the other candidates.
- **Dependencies (AGENT-043).** A task may wait on up to five others. It is queued when they are
  all done, and handed to a person if one is cancelled or handed to a person.
- **Permissions (AGENT-044).** Creating a task needs the agent's permission. The runner checks
  again when the task runs: a member removed, or whose role lost the permission, fails the task
  at once (no retry) and it is handed to a person. Approving a proposal needs the permission of
  its action (below). The platform shutdown and the organisation's emergency stop in the AI
  control center block new tasks and stop queued ones.
- **Conflicts (AGENT-045).** Each agent declares what it works on (`sales`, `purchases`,
  `expenses`). The runner never starts a task while another running task holds a lease on the
  same thing, and records once that it was held. A proposal for a target that another pending
  proposal, or one carried out in the last 7 days, already covers is recorded as *Already
  covered* instead of being proposed again.
- **Status (AGENT-046).** WAITING → QUEUED → RUNNING → DONE, with RETRYING, ESCALATED and
  CANCELLED. A task is taken with a 5-minute lease in one conditional write, so two API servers
  never run the same task and a task left by a stopped server is taken again. The runner
  (`AGENT_WORKFORCE_RUNNER_INTERVAL_SECONDS`, default 30; each new task also wakes it) shows in
  System health as *AI workforce*.
- **History (AGENT-047).** `agent_task_events` keeps every step, insert-only.
- **Retries (AGENT-048).** A failed read is tried again after 30 s, 60 s, 120 s … (capped at 30
  minutes), up to the task's attempts (1–5, default 3). Errors that will not pass (permission
  lost, member removed, agent off, AI stopped, dependency blocked) are not retried.
- **Escalation (AGENT-049).** When a task cannot finish, owners and admins get a task (source
  *AI agent*) naming it and why, and the task shows the reason.
- **Human approval (AGENT-050).** Proposals that are not carried out on their own wait for a
  member holding the action's permission to approve or reject (with a reason).
- **Decision records (AGENT-051).** Every proposal stores the gate decision, the rule and the
  level in force; every run stores the checks it read and what it could not read; approvals,
  rejections, automatic executions, escalations, settings and authorisations are audit events.
  Model calls remain in the AI decision records (AUDIT-018).

## Action levels

| Action | Risk | Who approves |
| --- | --- | --- |
| Create a follow-up task | Low | `tasks.use` |
| Ask the claimant for a receipt | Medium | `expenses.reimburse` |
| A person acts on it (pay, hold, bill, credit, void) | High | the permission the proposal names |

- **Level 1, draft recommendations (AGENT-055)** — the default. Every proposal waits for a person.
- **Level 3, execute approved low-risk workflows (AGENT-057)** — low-risk proposals are carried
  out by the agent; an owner or admin choosing level 3 is the approval.
- **Level 4, execute authorised actions within strict limits (AGENT-058)** — also medium-risk
  actions that an owner or admin authorised for that agent: at most N a day (India time), an
  optional maximum amount, and an end date at most 90 days away. One authorisation per agent
  and action; limits cannot be changed, only revoked and given again. The agent acts on behalf
  of the person who authorised it (a receipt request is sent as them). Outside the limits the
  proposal waits for a person.
- **High risk (AGENT-059)** — always waits for a person, whatever the level, authorisation or
  confidence. High-risk actions cannot be authorised (the API refuses), and the
  `agent_proposals` guard refuses marking a high-risk proposal carried out without a person.
  Approving one gives the approver a task to do it themselves: agents never move money, post to
  the books or write to a customer or vendor.

## API

Under `/v1/orgs/:orgId/agent-workforce`: `GET /` (agents, levels, actions, authorisations),
`PUT /agents/:agent` (org.manage), `POST /authorisations` and `/authorisations/:id/revoke`
(org.manage), `GET|POST /tasks`, `GET /tasks/:id`, `POST /tasks/:id/cancel` (the requester or
org.manage), `POST /proposals/:id/decide`.

Collections: `agent_tasks`, `agent_task_events`, `agent_proposals`, `agent_workforce_settings`,
`agent_authorisations` (migration `20270501100000_agent_workforce`).

## Tests

`packages/accounting-engine/test/agent-workforce.test.ts`, `apps/api/test/agent-workforce.e2e.test.ts`,
`apps/web/e2e/ai-workforce-flow.test.mjs`.
