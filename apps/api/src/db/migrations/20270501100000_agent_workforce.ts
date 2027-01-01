import { defineMigration, ensureCollection } from "@talk2tax/document-db";
import {
  agentAuthorisations,
  agentProposals,
  agentTaskEvents,
  agentTasks,
  agentWorkforceSettings,
} from "../collections/agent-workforce";

/** The AI finance workforce (AGENT-042..051, AGENT-055..059): tasks, their history, proposals, agent levels and authorisations. */
export default defineMigration({
  id: "20270501100000_agent_workforce",
  async up(db) {
    for (const c of [
      agentTasks,
      agentTaskEvents,
      agentProposals,
      agentWorkforceSettings,
      agentAuthorisations,
    ])
      await ensureCollection(db, c);
  },
});
