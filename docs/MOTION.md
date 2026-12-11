# Motion that explains (DS-028 to DS-036)

Talk2Tax animates only to explain a change: what arrived, where a figure came from, which way a figure moved, and how far a process got. Every animation follows `<html data-motion>` (the person's choice, else the device's reduced-motion setting; `apps/web/src/lib/motion.ts`), and under reduced motion all of it ends at once (`globals.css`).

| Item | What moves, and why | Where |
| --- | --- | --- |
| DS-028 Animation for comprehension | The rules below: each animation answers "what changed?" | `globals.css` "Motion that explains" |
| DS-029 Cash movement | Cash flows run along their routes in the cash-flow network; the bank cash forecast's balances count to their new value and tint up or down when the account or horizon changes | `components/reports/cash-flow-network.tsx`, `components/moving-money.tsx`, Banking → Cash movements |
| DS-030 Chart transitions | Every chart series grows into new values, and stands still under reduced motion; a unit test fails any series that ignores the setting | `test/chart-motion.test.ts` |
| DS-031 Risk alert transitions | A new alert found by a check run slides in and glows once; alerts already there stay still | Alerts (`useArrivals`) |
| DS-032 Workflow execution | A run is drawn as a path from trigger through conditions to each action, steps appearing in order; a step still waiting pulses | Automations → a run's details |
| DS-034 Scenario updates | A digital-twin scenario's headline figures count to their new values and tint the way they moved as drivers change; they settle on the exact decimal from the API | Planning → Digital twin |
| DS-035 Drill-down transitions | The accounts behind a waterfall figure open from it and are brought into view | Reports → Financial visuals |
| DS-036 No decorative motion | Nothing loops on working screens, nothing moves while a person types, in-between figures are display only and never stored or sent | All of the above |

`MovingMoney` counts with plain numbers only to draw the in-between figures; the figure it settles on is the exact decimal string from the API.

Tests: `apps/web/e2e/motion-transitions-flow.test.mjs` (alerts, scenario figures, drill-down, and the same under reduced motion), `apps/web/e2e/automations-flow.test.mjs` (run path), `apps/web/test/chart-motion.test.ts`, `apps/web/test/workflow-path.test.ts`, `apps/web/e2e/motion-flow.test.mjs`, `apps/web/e2e/cash-flow-network-flow.test.mjs`.
