# Agent collaboration (DS-033)

AI control center → **Agents and people** draws how each AI agent works with people:

- Agents that keep proposals (collections, bank reconciliation, month-end close): the agent's proposals over the control center's accuracy window, how many wait for a person (and how many were rejected), and how many reached the outcome (sent to customers, recorded in the books, posted to the books), with how many a person edited first.
- Agents that answer on request (finance copilot, Virtual CFO): the agent's step and the person who reviews, without counts.
- A lane with work in hand (running or waiting for a person) shows work flowing from the agent towards the person and the outcome: three passes, then it rests; still when motion is reduced.
- Each lane is read out as one sentence for screen readers; the drawing itself is hidden from them.

The counts come from the control center overview (audit.read); `handoffs()` in `apps/web/src/lib/ai-control.ts` turns them into stages.

Tests: `apps/web/test/agent-handoffs.test.ts`, `apps/web/e2e/ai-control-flow.test.mjs`.
