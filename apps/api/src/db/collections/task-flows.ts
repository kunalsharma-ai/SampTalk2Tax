import { defineCollection, GuardViolation } from "@talk2tax/document-db";

/**
 * Task flows started by workflows:
 * - task_escalations (WFLOW-008): a workflow task watched for being left open; on the day it
 *   escalates, a task goes to the escalation role to chase it.
 * - task_groups (WFLOW-007): tasks created in parallel; when all are done, the next task is created.
 */
export interface TaskEscalationDoc {
  id: string;
  orgId: string;
  taskId: string;
  workflowRunId: string;
  escalateOn: string;
  toRole: string;
  afterDays: number;
  status: "WATCHING" | "ESCALATED" | "CLOSED";
  escalationTaskId: string | null;
  escalatedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface TaskTemplateDoc {
  title: string;
  description: string | null;
  assignTo: { role: string } | { userId: string };
  dueInDays: number | null;
}

export interface TaskGroupDoc {
  id: string;
  orgId: string;
  workflowRunId: string;
  taskIds: string[];
  then: TaskTemplateDoc | null;
  status: "OPEN" | "ALL_DONE" | "STOPPED";
  nextTaskId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export const taskEscalations = defineCollection<TaskEscalationDoc>({
  name: "task_escalations",
  scope: "tenant",
  schema: {
    bsonType: "object",
    required: [
      "orgId",
      "taskId",
      "workflowRunId",
      "escalateOn",
      "toRole",
      "afterDays",
      "status",
      "createdAt",
      "updatedAt",
    ],
    properties: {
      status: { enum: ["WATCHING", "ESCALATED", "CLOSED"] },
      escalateOn: { bsonType: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$" },
    },
  },
  indexes: [
    { key: { orgId: 1, taskId: 1 }, name: "org_task", unique: true },
    { key: { status: 1, escalateOn: 1 }, name: "status_due" },
  ],
  guards: {
    afterUpdate(before, after) {
      if (before.status !== "WATCHING" && after.status !== before.status)
        throw new GuardViolation(
          "An escalation that has happened or closed stays so",
        );
      if (after.status === "ESCALATED" && !after.escalationTaskId)
        throw new GuardViolation("An escalation names the task it created");
    },
    beforeDelete() {
      throw new GuardViolation("Escalations are kept");
    },
  },
});

export const taskGroups = defineCollection<TaskGroupDoc>({
  name: "task_groups",
  scope: "tenant",
  schema: {
    bsonType: "object",
    required: [
      "orgId",
      "workflowRunId",
      "taskIds",
      "status",
      "createdAt",
      "updatedAt",
    ],
    properties: {
      status: { enum: ["OPEN", "ALL_DONE", "STOPPED"] },
      taskIds: { bsonType: "array", minItems: 2, maxItems: 5 },
    },
  },
  indexes: [{ key: { orgId: 1, taskIds: 1 }, name: "org_tasks" }],
  guards: {
    afterUpdate(before, after) {
      if (before.status !== "OPEN" && after.status !== before.status)
        throw new GuardViolation("A finished group stays finished");
      if (JSON.stringify(before.taskIds) !== JSON.stringify(after.taskIds))
        throw new GuardViolation("A group keeps its tasks");
    },
    beforeDelete() {
      throw new GuardViolation("Task groups are kept");
    },
  },
});
