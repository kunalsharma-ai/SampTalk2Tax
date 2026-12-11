import type {
  QuoteComparison,
  RequisitionStatus,
} from "@talk2tax/accounting-engine";

export type { RequisitionStatus };

/** Purchase requisitions (PROC-001..005): the shapes the API returns. */
export interface RequisitionSummary {
  id: string;
  number: string;
  title: string;
  neededBy: string;
  estimatedTotal: string;
  status: RequisitionStatus;
  requestedBy: string | null;
  mine: boolean;
  lines: number;
  purchaseOrderId: string | null;
}

export interface RequisitionList {
  items: RequisitionSummary[];
  counts: { waiting: number; toSource: number; ordered: number };
  can: { create: boolean; decide: boolean; buy: boolean };
}

export interface RequisitionDetail {
  id: string;
  number: string;
  title: string;
  justification: string | null;
  neededBy: string;
  status: RequisitionStatus;
  estimatedTotal: string;
  lines: {
    id: string;
    description: string;
    quantity: string;
    unit: string | null;
    estimatedUnitPrice: string;
    estimate: string;
    accountId: string;
    account: { id: string; code: string; name: string } | null;
  }[];
  requestedBy: string | null;
  decidedBy: string | null;
  decisionNote: string | null;
  respondBy: string | null;
  quoteRequests: {
    vendorId: string;
    vendorName: string;
    emailedTo: string | null;
    emailError: string | null;
    quoted: boolean;
  }[];
  quotes: {
    id: string;
    vendorId: string;
    vendorName: string;
    receivedOn: string;
    validUntil: string;
    leadTimeDays: number;
    reference: string | null;
    lines: { lineId: string; unitPrice: string }[];
  }[];
  comparison: QuoteComparison;
  awardedQuoteId: string | null;
  purchaseOrder: { id: string; reference: string; status: string } | null;
  cancelReason: string | null;
  overBudgetApproved: boolean;
  approval: {
    needed: number;
    seniorNeeded: boolean;
    summary: string;
    given: { name: string; at: string; note: string | null }[];
  };
  budgetCheck: RequisitionBudgetCheck | null;
  insights: RequisitionInsights | null;
  can: { edit: boolean; decide: boolean; buy: boolean; cancel: boolean };
}

export const REQUISITION_STATUS: Record<
  RequisitionStatus,
  {
    label: string;
    tone: "neutral" | "accent" | "positive" | "warning" | "negative" | "violet";
  }
> = {
  DRAFT: { label: "Draft", tone: "neutral" },
  SUBMITTED: { label: "Waiting for approval", tone: "warning" },
  APPROVED: { label: "Approved", tone: "accent" },
  REJECTED: { label: "Rejected", tone: "negative" },
  ORDERED: { label: "Ordered", tone: "positive" },
  CANCELLED: { label: "Cancelled", tone: "neutral" },
};

export type BudgetState = "NO_BUDGET" | "WITHIN" | "NEAR" | "OVER";

export const BUDGET_STATE: Record<
  BudgetState,
  { label: string; tone: "neutral" | "positive" | "warning" | "negative" }
> = {
  NO_BUDGET: { label: "No budget", tone: "neutral" },
  WITHIN: { label: "Within budget", tone: "positive" },
  NEAR: { label: "Nearly spent", tone: "warning" },
  OVER: { label: "Over budget", tone: "negative" },
};

export interface RequisitionBudgetCheck {
  fiscalYear: number;
  overBudget: boolean;
  summary: string;
  budget: { id: string; name: string; version: number } | null;
  lines: {
    accountId: string;
    account: { id: string; code: string; name: string } | null;
    requested: string;
    availableBefore: string | null;
    availableAfter: string | null;
    state: BudgetState;
    overBy: string | null;
  }[];
}

export interface CommitmentAccount {
  accountId: string;
  account: { id: string; code: string; name: string };
  budget: string | null;
  actual: string;
  ordered: string;
  requisitioned: string;
  committed: string;
  available: string | null;
  usedPercent: string | null;
  state: BudgetState;
}

export interface Commitments {
  currency: string;
  fiscalYear: number;
  currentFiscalYear: number;
  years: number[];
  from: string;
  to: string;
  budget: { id: string; name: string; version: number } | null;
  totals: {
    ordered: string;
    requisitioned: string;
    committed: string;
    over: number;
    near: number;
  };
  accounts: CommitmentAccount[];
  orders: {
    orderId: string;
    reference: string;
    vendor: string;
    date: string;
    accountId: string;
    amount: string;
    account: { code: string; name: string };
  }[];
  requisitions: {
    requisitionId: string;
    number: string;
    title: string;
    date: string;
    accountId: string;
    amount: string;
    account: { code: string; name: string };
  }[];
}

export interface ProcurementPolicy {
  secondApprovalFrom: string | null;
  seniorApprovalFrom: string | null;
  currency: string;
  can: { manage: boolean };
}

export interface RequisitionInsights {
  duplicates: {
    summary: string;
    windowDays: number;
    matches: {
      kind: "REQUISITION" | "ORDER" | "BILL";
      id: string;
      reference: string;
      date: string;
      status: string;
      description: string;
      quantity: string;
      amount: string;
      vendor: string | null;
      line: string;
      words: string;
    }[];
  };
  suggestedVendors: {
    vendorId: string;
    vendorName: string;
    lineIds: string[];
    lastPrices: {
      lineId: string;
      line: string;
      unitPrice: string;
      date: string;
    }[];
    lastSupplied: string;
    reasons: string[];
  }[];
}
