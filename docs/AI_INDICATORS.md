# AI recommendation cards and agent status indicators (DS-015, DS-016)

## AI recommendation cards (DS-015)

`AiRecommendationCard` in `packages/ui/src/ai.tsx` shows one proposal from an AI agent:

- an "AI suggestion" mark, so a proposal is never mistaken for a figure from the books;
- how sure the agent is, in words as well as colour (`ConfidenceBadge`: high, medium, low);
- what it proposes, why, and the checks it passed or failed against the books (failed checks are announced to screen readers);
- what the model was shown and the tokens it used;
- the person's actions, with a fixed line saying nothing changes until a person accepts it.

The bank reconciliation agent's suggestions (Banking → an account → AI suggestions) use it.

## Agent status indicators (DS-016)

- Engine: `agentStatus()` in `packages/accounting-engine/src/agent-status.ts` turns what stops an agent (the same checks it runs before calling the AI model), its running tasks, proposals waiting for a person and failures in the last 24 hours into one state: Stopped, Not set up, Off, a limit reached, Working, Waiting for you, Recent failures or Ready. What stops an agent always wins, so a stopped agent never shows as ready.
- API: `GET /v1/orgs/:orgId/ai-control/status` (any member, org.read) returns each agent's state, label, tone and counts; no usage, cost or settings, which stay in the control center (audit.read).
- UI: `AgentStatusIndicator` (a dot and a word; the dot pulses only while the agent works, and not for people who asked for less motion). The AI control center shows every agent in a strip linking to where it works; the copilot, collections, bank AI suggestions, month-end close and Virtual CFO pages show their own agent's status in the header. It refreshes every 10 seconds while an agent works, else every minute.

Tests: `packages/accounting-engine/test/agent-status.test.ts`, `apps/api/test/agent-status.e2e.test.ts`, `apps/web/e2e/agent-status-flow.test.mjs`, and `apps/web/e2e/bank-ai-flow.test.mjs` for the recommendation card.
