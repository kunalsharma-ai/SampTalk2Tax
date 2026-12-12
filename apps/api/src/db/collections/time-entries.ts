import { defineCollection } from "@talk2tax/document-db";

/**
 * Time recorded against projects (PROJ-009) and what it costs (PROJ-010). Each entry keeps the
 * cost and bill rates in force when it was recorded, the journal that posted its labour cost to
 * the project, and the invoice it was billed on.
 */
export interface TimeEntryDoc {
  id: string;
  orgId: string;
  projectId: string;
  /** The member who did the work. */
  personId: string;
  date: Date;
  hours: string;
  costRate: string;
  billRate: string | null;
  billable: boolean;
  description: string | null;
  /** The journal that charged its cost to the project; null until posted. */
  costEntryId: string | null;
  /** The sales invoice (draft or posted) it was billed on; null until invoiced. */
  documentId: string | null;
  createdById: string;
  createdAt: Date;
}

export const timeEntries = defineCollection<TimeEntryDoc>({
  name: "time_entries",
  scope: "tenant",
  decimals: ["hours", "costRate", "billRate"],
  schema: {
    bsonType: "object",
    required: [
      "orgId",
      "projectId",
      "personId",
      "date",
      "hours",
      "costRate",
      "billable",
      "createdById",
      "createdAt",
    ],
    properties: {
      billable: { bsonType: "bool" },
      description: { bsonType: ["string", "null"], maxLength: 300 },
    },
  },
  indexes: [
    { key: { orgId: 1, projectId: 1, date: 1 }, name: "org_project_date" },
    { key: { orgId: 1, personId: 1, date: 1 }, name: "org_person_date" },
  ],
});
