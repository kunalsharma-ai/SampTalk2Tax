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
