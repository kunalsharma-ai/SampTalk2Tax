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

/** Project finance on a cost sheet (PROJ-007 to PROJ-018). */
export interface ProjectFinance {
  sheetId: string;
  kind: CostingKind;
  status: "OPEN" | "CLOSED";
  project: SheetDetail["project"];
  customerSet: boolean;
  time: {
    hours: string;
    billableHours: string;
    billableShare: string | null;
    cost: string;
    costToPost: string;
    billableValue: string;
    unbilled: string;
    entries: {
      id: string;
      date: string;
      person: { id: string; name: string };
      hours: string;
      costRate: string;
      billRate: string | null;
      billable: boolean;
      description: string | null;
      cost: string;
      costPosted: boolean;
      invoice: { id: string; status: string; number: string | null } | null;
    }[];
  };
  milestones: {
    id: string;
    name: string;
    amount: string;
    dueDate: string | null;
    reachedOn: string | null;
    status: "PLANNED" | "REACHED" | "INVOICED";
    invoice: { id: string; status: string; number: string | null } | null;
  }[];
  expectedRevenue: string | null;
  forecast: {
    estimatedMargin: string | null;
    costAtCompletion: string;
    trendCostAtCompletion: string | null;
    elapsedPercent: string | null;
    spentPercent: string | null;
    forecastMargin: string | null;
    overrun: string | null;
  };
  leakage: { kind: string; amount: string; detail: string }[];
  warnings: { category: CostCategory; usedPercent: string; over: boolean }[];
  can: { manage: boolean; post: boolean };
}

export interface Person {
  id: string;
  name: string;
  lastRates: { costRate: string; billRate: string | null } | null;
}

/** Project purchasing, cash flow and closure (PROJ-005, 006, 011, 012, 019). */
export type ClosureCheckKey =
  | "UNBILLED_TIME"
  | "LABOUR_NOT_POSTED"
  | "MILESTONES_NOT_INVOICED"
  | "DRAFT_INVOICES"
  | "OPEN_PURCHASE_ORDERS"
  | "CONTRACT_NOT_RECOGNISED"
  | "UNPAID_INVOICES"
  | "UNPAID_BILLS";

export interface ProjectPurchasing {
  sheetId: string;
  kind: CostingKind;
  status: "OPEN" | "CLOSED";
  project: SheetDetail["project"];
  purchaseOrders: {
    id: string;
    reference: string;
    vendor: { id: string; name: string } | null;
    state: string;
    orderDate: string;
    expectedDate: string | null;
    currency: string;
    total: string;
    toBill: string;
  }[];
  committed: string;
  untaggedBills: { id: string; number: string | null; order: string; total: string }[];
  bills: {
    id: string;
    number: string | null;
    vendorInvoice: string | null;
    vendor: { id: string; name: string };
    issueDate: string;
    dueDate: string;
    currency: string;
    projectAmount: string;
    sharePercent: string;
    paid: string;
    outstanding: string;
    overdue: boolean;
  }[];
  vendorPayments: {
    date: string;
    paymentId: string;
    billId: string;
    billNumber: string | null;
    vendor: string;
    amount: string;
  }[];
  contractors: {
    vendorId: string;
    vendorName: string;
    bills: number;
    amount: string;
    paid: string;
    outstanding: string;
  }[];
  subcontractAccounts: number;
  cashFlow: {
    months: {
      month: string;
      received: string;
      paid: string;
      expectedIn: string;
      expectedOut: string;
      net: string;
      cumulative: string;
    }[];
    received: string;
    paid: string;
    expectedIn: string;
    expectedOut: string;
    position: string;
    lowest: string;
    lowestMonth: string | null;
  };
  closure: {
    checks: { key: ClosureCheckKey; blocking: boolean; amount: string; detail: string }[];
    history: {
      closedOn: string;
      note: string | null;
      waived: ClosureCheckKey[];
      snapshot: { budget: string; cost: string; revenue: string; margin: string; cashPosition: string };
      reopenedOn: string | null;
    }[];
  };
  totals: SheetDetail["totals"];
  can: { manage: boolean; post: boolean };
}

/** The market research template (PROJ-020 to PROJ-033). */
export type ResearchCostType =
  | "SAMPLE"
  | "INCENTIVES"
  | "PROGRAMMING"
  | "DATA_PROCESSING"
  | "OTHER"
  | "MANAGEMENT";
export const RESEARCH_COST_LABEL: Record<ResearchCostType, string> = {
  SAMPLE: "Sample purchase",
  INCENTIVES: "Panel incentives",
  PROGRAMMING: "Survey programming",
  DATA_PROCESSING: "Data processing",
  OTHER: "Other costs",
  MANAGEMENT: "Project management and staff",
};

export interface ResearchTemplate {
  accounts: {
    code: string;
    name: string;
    costType: ResearchCostType;
    why: string;
    state: "MISSING" | "PRESENT" | "CODE_TAKEN";
    accountId: string | null;
    takenBy: string | null;
  }[];
  applied: boolean;
  added?: string[];
}

export type ResearchQuoteInput = {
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
};

export interface ResearchStudy {
  sheetId: string;
  status: "OPEN" | "CLOSED";
  project: SheetDetail["project"];
  customerSet: boolean;
  template: ResearchTemplate;
  quoteInput: ResearchQuoteInput | null;
  quote: {
    costs: Record<ResearchCostType, string>;
    totalCost: string;
    price: string;
    margin: string;
    costPerComplete: string;
    pricePerComplete: string;
    interviewsNeeded: number;
    blendedSampleCost: string;
  } | null;
  quotationId: string | null;
  fieldwork: {
    interviews: string;
    completes: string;
    entries: {
      id: string;
      date: string;
      vendor: { id: string; name: string } | null;
      interviews: string;
      completes: string;
      note: string | null;
      by: string;
    }[];
  };
  actuals: {
    lines: { costType: ResearchCostType; quoted: string | null; actual: string; variance: string | null }[];
    totalCost: string;
    revenue: string;
    costPerInterview: string | null;
    costPerComplete: string | null;
    quotedCostPerComplete: string | null;
    completesLeft: string | null;
    margin: string;
    marginPercent: string | null;
    quotedMarginPercent: string | null;
  };
  suppliers: {
    vendor: { id: string; name: string };
    plannedCompletes: string;
    costPerComplete: string;
    budget: string;
    completes: string;
    billed: string;
    paid: string;
    outstanding: string;
    remaining: string;
    toBill: string;
    over: boolean;
  }[];
  exposure: {
    currency: string;
    receivable: string;
    payable: string;
    net: string;
    booked: string;
    currentRate: string | null;
    current: string | null;
    unrealised: string | null;
  }[];
  can: { manage: boolean; post: boolean };
}

export interface ResearchList {
  studies: {
    sheetId: string;
    project: SheetDetail["project"];
    status: "OPEN" | "CLOSED";
    price: string;
    quotedMarginPercent: string | null;
    revenue: string;
    cost: string;
    marginPercent: string | null;
    completes: string;
    quotedCompletes: string;
    costPerComplete: string | null;
    quotedCostPerComplete: string;
  }[];
  template: ResearchTemplate;
}
