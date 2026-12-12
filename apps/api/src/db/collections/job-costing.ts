import { defineCollection } from "@talk2tax/document-db";

/**
 * Cost sheets of jobs, services, projects and contracts (INV-017 to INV-020). One per project
 * (a PROJECT dimension value): the budget by cost category, and for contracts the value, estimate,
 * accounts and every recognition posted. Actual costs and revenue are read from posted journal
 * lines tagged with the project, so they are never stored here.
 */
export interface JobCostSheetDoc {
  id: string;
  orgId: string;
  projectId: string;
  kind: "JOB" | "SERVICE" | "PROJECT" | "CONTRACT";
  budget: Partial<
    Record<
      "MATERIALS" | "LABOUR" | "SUBCONTRACT" | "OVERHEAD" | "OTHER",
      string
    >
  >;
  /** Expense accounts whose costs go to another category than their subtype suggests. */
  categoryAccounts: {
    accountId: string;
    category: "MATERIALS" | "LABOUR" | "SUBCONTRACT" | "OVERHEAD" | "OTHER";
  }[];
  /** SERVICE: the unit (hour, visit, interview), units planned and each delivery recorded. */
  serviceUnit: string | null;
  plannedUnits: string | null;
  deliveries: {
    date: Date;
    units: string;
    note: string | null;
    createdById: string;
    createdAt: Date;
  }[];
  /** CONTRACT: value, estimated total cost (null = the budget), and the accounts recognitions post to. */
  contractValue: string | null;
  estimatedCost: string | null;
  revenueAccountId: string | null;
  contractAssetAccountId: string | null;
  contractLiabilityAccountId: string | null;
  recognitions: {
    date: Date;
    percentComplete: string;
    earned: string;
    adjustment: string;
    assetAfter: string;
    liabilityAfter: string;
    entryId: string;
    createdById: string;
    createdAt: Date;
  }[];
  /** PROJ-008: billing milestones (missing on sheets made before them = none). */
  milestones?: {
    id: string;
    name: string;
    amount: string;
    dueDate: Date | null;
    status: "PLANNED" | "REACHED" | "INVOICED";
    reachedOn: Date | null;
    documentId: string | null;
  }[];
  /** PROJ-013: revenue expected in all when it is not a contract value or milestones. */
  expectedRevenue?: string | null;
  /** PROJ-005: purchase orders bought for the project (what they still have to bill is committed). */
  purchaseOrderIds?: string[];
  /** PROJ-019: each close, with what was waived and the figures at closing; reopening is noted on it. */
  closures?: {
    closedOn: Date;
    closedById: string;
    note: string | null;
    waived: string[];
    snapshot: {
      budget: string;
      cost: string;
      revenue: string;
      margin: string;
      cashPosition: string;
    };
    reopenedOn: Date | null;
    reopenedById: string | null;
  }[];
  /** PROJ-020..031: the market research template's quotation and fieldwork, when the study uses it. */
  research?: {
    quote: {
      completes: string;
      incidencePercent: string;
      lengthMinutes: string;
      suppliers: { vendorId: string; completes: string; costPerComplete: string }[];
      incentivePerComplete: string;
      programming: string;
      dataProcessing: string;
      otherCosts: string;
      managementPercent: string;
      marginPercent: string;
    } | null;
    quotationId: string | null;
    fieldwork: {
      id: string;
      date: Date;
      vendorId: string | null;
      interviews: string;
      completes: string;
      note: string | null;
      createdById: string;
      createdAt: Date;
    }[];
  };
  status: "OPEN" | "CLOSED";
  note: string | null;
  createdById: string;
  createdAt: Date;
  updatedAt: Date;
}

export const jobCostSheets = defineCollection<JobCostSheetDoc>({
  name: "job_cost_sheets",
  scope: "tenant",
  schema: {
    bsonType: "object",
    required: [
      "orgId",
      "projectId",
      "kind",
      "budget",
      "categoryAccounts",
      "deliveries",
      "recognitions",
      "status",
      "createdById",
      "createdAt",
      "updatedAt",
    ],
    properties: {
      kind: { enum: ["JOB", "SERVICE", "PROJECT", "CONTRACT"] },
      status: { enum: ["OPEN", "CLOSED"] },
      budget: { bsonType: "object" },
      deliveries: { bsonType: "array" },
      recognitions: { bsonType: "array" },
    },
  },
  indexes: [
    { key: { orgId: 1, projectId: 1 }, name: "one_per_project", unique: true },
    { key: { orgId: 1, status: 1, kind: 1 }, name: "org_status_kind" },
    { key: { orgId: 1, purchaseOrderIds: 1 }, name: "org_purchase_orders" },
  ],
});
