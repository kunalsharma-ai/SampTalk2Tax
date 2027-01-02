import { defineCollection, GuardViolation } from "@talk2tax/document-db";

/**
 * War room live collaboration (WAR-001): who has a scenario open, and whether they hold unsaved
 * edits. Each open page refreshes its row every few seconds; a row not refreshed for an hour is
 * removed by the database (TTL). Only the latest word per person counts.
 */
export interface TwinPresenceDoc {
  id: string;
  orgId: string;
  scenarioId: string;
  userId: string;
  editing: boolean;
  since: Date;
  seenAt: Date;
}

export const twinPresence = defineCollection<TwinPresenceDoc>({
  name: "twin_presence",
  scope: "tenant",
  schema: {
    bsonType: "object",
    required: ["orgId", "scenarioId", "userId", "editing", "since", "seenAt"],
    properties: {
      scenarioId: { bsonType: "string" },
      userId: { bsonType: "string" },
      editing: { bsonType: "bool" },
      since: { bsonType: "date" },
      seenAt: { bsonType: "date" },
    },
  },
  indexes: [
    {
      key: { orgId: 1, scenarioId: 1, userId: 1 },
      name: "org_scenario_user",
      unique: true,
    },
    { key: { seenAt: 1 }, name: "seen", expireAfterSeconds: 3_600 },
  ],
});

/**
 * Written briefs on a scenario (WAR-016): a summary, recommendations and risks written by the AI
 * from the scenario's own figures, kept for the version they describe. Parts that quoted numbers
 * not in the scenario are left out and named in `issues`. Kept as written.
 */
export interface TwinAiBriefDoc {
  id: string;
  orgId: string;
  scenarioId: string;
  version: number;
  summary: string;
  recommendations: { text: string; suggestion: string | null }[];
  risks: string[];
  issues: string[];
  model: string;
  promptVersion: string;
  createdById: string;
  createdAt: Date;
}

export const twinAiBriefs = defineCollection<TwinAiBriefDoc>({
  name: "twin_ai_briefs",
  scope: "tenant",
  schema: {
    bsonType: "object",
    required: [
      "orgId",
      "scenarioId",
      "version",
      "summary",
      "recommendations",
      "risks",
      "issues",
      "model",
      "promptVersion",
      "createdById",
      "createdAt",
    ],
    properties: {
      scenarioId: { bsonType: "string" },
      version: { bsonType: ["int", "long"], minimum: 1 },
      summary: { bsonType: "string", maxLength: 2000 },
      recommendations: { bsonType: "array", maxItems: 6 },
      risks: { bsonType: "array", maxItems: 6 },
      issues: { bsonType: "array" },
      model: { bsonType: "string", maxLength: 120 },
      promptVersion: { bsonType: "string", maxLength: 40 },
      createdAt: { bsonType: "date" },
    },
  },
  indexes: [
    {
      key: { orgId: 1, scenarioId: 1, createdAt: -1 },
      name: "org_scenario_created",
    },
  ],
  guards: {
    afterUpdate() {
      throw new GuardViolation("Scenario briefs are kept as written");
    },
  },
});
