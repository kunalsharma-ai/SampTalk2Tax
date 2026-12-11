/** Job, service, project and contract costing (INV-017 to INV-020): the shapes the API returns. */
export type CostCategory =
  | "MATERIALS"
  | "LABOUR"
  | "SUBCONTRACT"
  | "OVERHEAD"
  | "OTHER";
export type CostingKind = "JOB" | "SERVICE" | "PROJECT" | "CONTRACT";
export const CATEGORIES: CostCategory[] = [
  "MATERIALS",
  "LABOUR",
  "SUBCONTRACT",
  "OVERHEAD",
  "OTHER",
];
export const CATEGORY_LABEL: Record<CostCategory, string> = {
  MATERIALS: "Materials",
  LABOUR: "Labour",
  SUBCONTRACT: "Subcontractors",
  OVERHEAD: "Overhead",
  OTHER: "Other costs",
};
export const KIND_LABEL: Record<CostingKind, string> = {
  JOB: "Job costing",
  SERVICE: "Service costing",
  PROJECT: "Project costing",
  CONTRACT: "Contract costing",
};
export const KIND_HELP: Record<CostingKind, string> = {
  JOB: "A single piece of work for a customer: budget against actual cost and the margin.",
  SERVICE:
    "A service delivered in units (hours, visits, interviews): the cost of each unit.",
  PROJECT:
    "A longer piece of work: budget against actual cost by category, overruns and margin.",
  CONTRACT:
    "A fixed-price contract: revenue earned by stage of completion, against what has been billed.",
};
type Ref = { id: string; code: string; name: string };

export interface SheetSummary {
  id: string;
  kind: CostingKind;
  status: "OPEN" | "CLOSED";
  project: Ref;
  budget: string;
  cost: string;
  revenue: string;
  margin: string;
  overruns: CostCategory[];
}

export interface SheetList {
  can: { manage: boolean; post: boolean };
  sheets: SheetSummary[];
  projectsWithout: Ref[];
}

export interface SheetDetail {
  id: string;
  kind: CostingKind;
  status: "OPEN" | "CLOSED";
  note: string | null;
  project: Ref & {
    customer: string | null;
    startDate: string | null;
    endDate: string | null;
  };
  categories: {
    category: CostCategory;
    budget: string;
    actual: string;
    remaining: string;
    usedPercent: string | null;
    over: boolean;
  }[];
  totals: {
    budget: string;
    cost: string;
    revenue: string;
    margin: string;
    marginPercent: string | null;
  };
  overruns: CostCategory[];
  byAccount: {
    account: Ref;
    category: CostCategory | "REVENUE";
    amount: string;
  }[];
  categoryAccounts: { account: Ref; category: CostCategory }[];
  service: {
    unit: string | null;
    plannedUnits: string | null;
    delivered: string;
    unitCost: string | null;
    budgetUnitCost: string | null;
    deliveries: { date: string; units: string; note: string | null }[];
  } | null;
  contract: {
    value: string | null;
    estimatedCost: string | null;
    estimateUsed: string;
    accounts: { revenue: Ref | null; asset: Ref | null; liability: Ref | null };
    now: {
      percentComplete: string;
      earned: string;
      adjustment: string;
      assetAfter: string;
      liabilityAfter: string;
      expectedLoss: string | null;
      issues: string[];
    } | null;
    recognitions: {
      date: string;
      percentComplete: string;
      earned: string;
      adjustment: string;
      assetAfter: string;
      liabilityAfter: string;
      entryId: string;
    }[];
  } | null;
  stockIssued: {
    id: string;
    number: string;
    date: string;
    item: Ref & { unit: string };
    quantity: string;
    value: string;
  }[];
  can: { manage: boolean; post: boolean };
}

export interface JobAccounts {
  expense: (Ref & { subtype: string | null })[];
  revenue: Ref[];
  asset: Ref[];
  liability: Ref[];
}
