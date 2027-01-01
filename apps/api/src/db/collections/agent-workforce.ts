import { defineCollection, GuardViolation } from "@talk2tax/document-db";

/**
 * The AI finance workforce (AGENT-042..051, AGENT-055..059). A task is one piece of work for one
 * specialist agent; its history of events is kept as recorded. Proposals are what the agent
 * suggested doing, each run by the agent within its level or approved by a person.
 */

export type AgentTaskStatusDoc =
  | "WAITING"
  | "QUEUED"
  | "RUNNING"
  | "RETRYING"
  | "DONE"
  | "ESCALATED"
  | "CANCELLED";

export interface AgentTaskDoc {
  id: string;
  orgId: string;
  number: number;
  agent: string;
  title: string;
  /** The request as the member wrote it, when routed from words. */
  request: string | null;
  /** How the agent was chosen: by the member, or routed from the request's words. */
  assignedBy: "MEMBER" | "ROUTER";
  routedTopics: string[];
  requestedById: string;
  status: AgentTaskStatusDoc;
  dependsOn: string[];
  resources: string[];
  attempts: number;
  maxAttempts: number;
  /** When a RETRYING task may run again. */
  nextAttemptAt: Date | null;
  leaseUntil: Date | null;
  lastError: { code: string; message: string } | null;
  escalation: { reason: string; humanTaskId: string | null; at: Date } | null;
  result: {
    summary: string;
    findings: unknown[];
    figures: { label: string; value: string }[];
    sources: string[];
    skipped: string[];
  } | null;
  createdAt: Date;
  startedAt: Date | null;
  finishedAt: Date | null;
  updatedAt: Date;
}

const STATUSES = [
  "WAITING",
  "QUEUED",
  "RUNNING",
  "RETRYING",
  "DONE",
  "ESCALATED",
  "CANCELLED",
];
const FINISHED = new Set(["DONE", "ESCALATED", "CANCELLED"]);

export const agentTasks = defineCollection<AgentTaskDoc>({
  name: "agent_tasks",
  scope: "tenant",
  schema: {
    bsonType: "object",
    required: [
      "orgId",
      "number",
      "agent",
      "title",
      "assignedBy",
      "requestedById",
      "status",
      "dependsOn",
      "resources",
      "attempts",
      "maxAttempts",
      "createdAt",
      "updatedAt",
    ],
    properties: {
      number: { bsonType: "int", minimum: 1 },
      agent: { bsonType: "string", maxLength: 40 },
      title: { bsonType: "string", minLength: 3, maxLength: 200 },
      request: { bsonType: ["string", "null"], maxLength: 1000 },
      assignedBy: { enum: ["MEMBER", "ROUTER"] },
      status: { enum: STATUSES },
      dependsOn: { bsonType: "array", maxItems: 5 },
      resources: { bsonType: "array", maxItems: 10 },
      attempts: { bsonType: "int", minimum: 0 },
      maxAttempts: { bsonType: "int", minimum: 1, maximum: 5 },
    },
  },
  indexes: [
    { key: { orgId: 1, number: 1 }, name: "one_number", unique: true },
    { key: { orgId: 1, createdAt: -1 }, name: "by_created" },
    { key: { status: 1, nextAttemptAt: 1 }, name: "by_status" },
  ],
  guards: {
    afterUpdate(before, after) {
      if (FINISHED.has(before.status))
        throw new GuardViolation(
          "A finished agent task is kept as it finished",
        );
      if (
        before.agent !== after.agent ||
        before.requestedById !== after.requestedById ||
        before.number !== after.number
      ) {
        throw new GuardViolation(
          "An agent task keeps its agent, number and requester",
        );
      }
      if (after.attempts < before.attempts)
        throw new GuardViolation("Attempts are only counted up");
    },
    beforeDelete() {
      throw new GuardViolation("Agent tasks are kept");
    },
  },
});

/** One event in a task's history (AGENT-047), with the rule behind each decision (AGENT-051). */
export interface AgentTaskEventDoc {
  id: string;
  orgId: string;
  taskId: string;
  type:
    | "CREATED"
    | "ROUTED"
    | "WAITING"
    | "QUEUED"
    | "STARTED"
    | "HELD_FOR_CONFLICT"
    | "FINISHED"
    | "FAILED"
    | "RETRY_SCHEDULED"
    | "ESCALATED"
    | "CANCELLED"
    | "PROPOSED"
    | "EXECUTED"
    | "APPROVED"
    | "REJECTED"
    | "PROPOSAL_CONFLICT";
  /** A member, or null for the agent itself. */
  byId: string | null;
  message: string;
  data: Record<string, unknown>;
  at: Date;
}

export const agentTaskEvents = defineCollection<AgentTaskEventDoc>({
  name: "agent_task_events",
  scope: "tenant",
  schema: {
    bsonType: "object",
    required: ["orgId", "taskId", "type", "message", "data", "at"],
    properties: {
      type: { bsonType: "string", maxLength: 30 },
      message: { bsonType: "string", maxLength: 1000 },
      at: { bsonType: "date" },
    },
  },
  indexes: [{ key: { orgId: 1, taskId: 1, at: 1 }, name: "by_task" }],
  guards: {
    afterUpdate() {
      throw new GuardViolation("Agent task history is kept as recorded");
    },
    beforeDelete() {
      throw new GuardViolation("Agent task history is kept as recorded");
    },
  },
});

export type AgentProposalStatus =
  "PENDING" | "EXECUTED" | "REJECTED" | "CONFLICT" | "FAILED";

export interface AgentProposalDoc {
  id: string;
  orgId: string;
  taskId: string;
  agent: string;
  findingKey: string;
  kind: "FOLLOW_UP_TASK" | "RECEIPT_REQUEST" | "HUMAN_ACTION";
  risk: "LOW" | "MEDIUM" | "HIGH";
  title: string;
  target: string;
  /** The permission a person approving it must hold. */
  permission: string;
  claimId: string | null;
  role: string | null;
  link: string | null;
  amount: string | null;
  confidence: number | null;
  status: AgentProposalStatus;
  /** Why it ran on its own or waits for a person (AGENT-051). */
  gate: { decision: "EXECUTE" | "NEEDS_APPROVAL"; rule: string; level: number };
  decidedById: string | null;
  decidedAt: Date | null;
  note: string | null;
  /** What carrying it out created, e.g. a task or a receipt request. */
  outcome: { kind: string; id: string | null; message: string } | null;
  createdAt: Date;
}

export const agentProposals = defineCollection<AgentProposalDoc>({
  name: "agent_proposals",
  scope: "tenant",
  schema: {
    bsonType: "object",
    required: [
      "orgId",
      "taskId",
      "agent",
      "findingKey",
      "kind",
      "risk",
      "title",
      "target",
      "permission",
      "status",
      "gate",
      "createdAt",
    ],
    properties: {
      kind: { enum: ["FOLLOW_UP_TASK", "RECEIPT_REQUEST", "HUMAN_ACTION"] },
      risk: { enum: ["LOW", "MEDIUM", "HIGH"] },
      status: {
        enum: ["PENDING", "EXECUTED", "REJECTED", "CONFLICT", "FAILED"],
      },
      title: { bsonType: "string", minLength: 3, maxLength: 300 },
      target: { bsonType: "string", maxLength: 300 },
    },
  },
  indexes: [
    { key: { orgId: 1, taskId: 1 }, name: "by_task" },
    { key: { orgId: 1, status: 1, createdAt: -1 }, name: "by_status" },
    { key: { orgId: 1, target: 1, status: 1 }, name: "by_target" },
  ],
  guards: {
    afterUpdate(before, after) {
      if (before.status !== "PENDING")
        throw new GuardViolation("A decided proposal is kept as decided");
      if (
        after.kind !== before.kind ||
        after.risk !== before.risk ||
        after.target !== before.target ||
        after.permission !== before.permission
      ) {
        throw new GuardViolation("A proposal keeps what it proposed");
      }
      // AGENT-059: a high-risk proposal is never carried out without a person's decision.
      if (
        after.risk === "HIGH" &&
        after.status === "EXECUTED" &&
        !after.decidedById
      ) {
        throw new GuardViolation(
          "A high-risk proposal needs a person's approval",
        );
      }
    },
    beforeDelete() {
      throw new GuardViolation("Agent proposals are kept");
    },
  },
});

/** Per agent: on or off, and its action level (AGENT-055, AGENT-057, AGENT-058). */
export interface AgentWorkforceSettingDoc {
  id: string;
  orgId: string;
  agent: string;
  enabled: boolean;
  level: 1 | 3 | 4;
  updatedById: string;
  updatedAt: Date;
}

export const agentWorkforceSettings =
  defineCollection<AgentWorkforceSettingDoc>({
    name: "agent_workforce_settings",
    scope: "tenant",
    schema: {
      bsonType: "object",
      required: [
        "orgId",
        "agent",
        "enabled",
        "level",
        "updatedById",
        "updatedAt",
      ],
      properties: {
        agent: { bsonType: "string", maxLength: 40 },
        enabled: { bsonType: "bool" },
        level: { enum: [1, 3, 4] },
      },
    },
    indexes: [
      { key: { orgId: 1, agent: 1 }, name: "one_per_agent", unique: true },
    ],
  });

/** A specific authorisation for one agent and one medium-risk action, within strict limits (AGENT-058). */
export interface AgentAuthorisationDoc {
  id: string;
  orgId: string;
  agent: string;
  kind: "RECEIPT_REQUEST";
  maxPerDay: number;
  maxAmount: string | null;
  expiresOn: string;
  note: string;
  grantedById: string;
  grantedAt: Date;
  revokedById: string | null;
  revokedAt: Date | null;
}

export const agentAuthorisations = defineCollection<AgentAuthorisationDoc>({
  name: "agent_authorisations",
  scope: "tenant",
  schema: {
    bsonType: "object",
    required: [
      "orgId",
      "agent",
      "kind",
      "maxPerDay",
      "expiresOn",
      "note",
      "grantedById",
      "grantedAt",
    ],
    properties: {
      kind: { enum: ["RECEIPT_REQUEST"] },
      maxPerDay: { bsonType: "int", minimum: 1, maximum: 100 },
      maxAmount: { bsonType: ["string", "null"] },
      expiresOn: { bsonType: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$" },
      note: { bsonType: "string", minLength: 3, maxLength: 500 },
    },
  },
  indexes: [{ key: { orgId: 1, agent: 1, kind: 1 }, name: "by_agent" }],
  guards: {
    afterUpdate(before, after) {
      if (before.revokedAt)
        throw new GuardViolation("A revoked authorisation stays revoked");
      if (
        before.maxPerDay !== after.maxPerDay ||
        before.maxAmount !== after.maxAmount ||
        before.expiresOn !== after.expiresOn ||
        before.kind !== after.kind ||
        before.agent !== after.agent
      ) {
        throw new GuardViolation(
          "An authorisation's limits are fixed: revoke it and give a new one",
        );
      }
    },
    beforeDelete() {
      throw new GuardViolation("Authorisations are kept: revoke instead");
    },
  },
});
