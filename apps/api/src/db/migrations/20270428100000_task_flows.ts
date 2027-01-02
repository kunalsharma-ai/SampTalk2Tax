import { defineMigration, ensureCollection } from "@talk2tax/document-db";
import { taskEscalations, taskGroups } from "../collections/task-flows";

/** Escalations and parallel task groups started by workflows (WFLOW-007, WFLOW-008). */
export default defineMigration({
  id: "20270428100000_task_flows",
  async up(db) {
    await ensureCollection(db, taskEscalations);
    await ensureCollection(db, taskGroups);
  },
});
