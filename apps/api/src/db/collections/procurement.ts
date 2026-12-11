import { defineCollection } from "@talk2tax/document-db";

/**
 * Purchase requisitions and the quotes vendors send for them (PROC-001..005). A requisition asks
 * to buy; someone other than the asker approves it; quotes are requested and recorded; the one
 * awarded becomes a draft purchase order.
 */
export interface RequisitionLine {
  id: string;
  description: string;
  quantity: string;
  unit: string | null;
  estimatedUnitPrice: string;
  accountId: string;
}

export interface QuoteRequest {
  vendorId: string;
  /** Where it was emailed, or null when it was only recorded (no address, or email not set up). */
  emailedTo: string | null;
  emailError: string | null;
}

export interface PurchaseRequisitionDoc {
  id: string;
  orgId: string;
  /** PR-000001, per organisation. */
  number: string;
  title: string;
  justification: string | null;
  neededBy: Date;
  lines: RequisitionLine[];
  estimatedTotal: string;
  status:
    | "DRAFT"
    | "SUBMITTED"
    | "APPROVED"
    | "REJECTED"
    | "ORDERED"
    | "CANCELLED";
  requestedById: string;
  submittedAt: Date | null;
  decidedById: string | null;
  decidedAt: Date | null;
  decisionNote: string | null;
  /** Approvals given so far (PROC-008); the last one approves it. */
  approvals?: { userId: string; at: Date; note: string | null }[];
  /** Fixed when sent for approval, from the organisation's procurement policy. */
  approvalsNeeded?: number;
  seniorNeeded?: boolean;
  /** Approved although it took an account over its budget (the note says why). */
  overBudgetApproved?: boolean;
  /** The request for quotation, once sent. */
  quoteRequests: QuoteRequest[];
  respondBy: Date | null;
  awardedQuoteId: string | null;
  purchaseOrderId: string | null;
  cancelReason: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export const purchaseRequisitions = defineCollection<PurchaseRequisitionDoc>({
  name: "purchase_requisitions",
  scope: "tenant",
  decimals: [
    "estimatedTotal",
    "lines[].quantity",
    "lines[].estimatedUnitPrice",
  ],
  schema: {
    bsonType: "object",
    required: [
      "orgId",
      "number",
      "title",
      "neededBy",
      "lines",
      "estimatedTotal",
      "status",
      "requestedById",
      "quoteRequests",
      "createdAt",
      "updatedAt",
    ],
    properties: {
      number: { bsonType: "string", pattern: "^PR-[0-9]{6}$" },
      title: { bsonType: "string", minLength: 1, maxLength: 200 },
      status: {
        enum: [
          "DRAFT",
          "SUBMITTED",
          "APPROVED",
          "REJECTED",
          "ORDERED",
          "CANCELLED",
        ],
      },
      lines: { bsonType: "array", minItems: 1, maxItems: 100 },
    },
  },
  indexes: [
    { key: { orgId: 1, number: 1 }, name: "org_number", unique: true },
    { key: { orgId: 1, status: 1, neededBy: 1 }, name: "org_status_needed" },
    { key: { orgId: 1, requestedById: 1 }, name: "org_requester" },
  ],
});

/** A vendor's quote for a requisition: a unit price for each line it covers. */
export interface RequisitionQuoteDoc {
  id: string;
  orgId: string;
  requisitionId: string;
  vendorId: string;
  receivedOn: Date;
  validUntil: Date;
  leadTimeDays: number;
  reference: string | null;
  lines: { lineId: string; unitPrice: string }[];
  createdById: string;
  createdAt: Date;
}

export const requisitionQuotes = defineCollection<RequisitionQuoteDoc>({
  name: "requisition_quotes",
  scope: "tenant",
  decimals: ["lines[].unitPrice"],
  schema: {
    bsonType: "object",
    required: [
      "orgId",
      "requisitionId",
      "vendorId",
      "receivedOn",
      "validUntil",
      "leadTimeDays",
      "lines",
      "createdById",
      "createdAt",
    ],
    properties: { leadTimeDays: { bsonType: "int", minimum: 0, maximum: 365 } },
  },
  indexes: [
    {
      key: { orgId: 1, requisitionId: 1, vendorId: 1 },
      name: "org_requisition_vendor",
      unique: true,
    },
  ],
});

/** The organisation's approval hierarchy for requisitions (PROC-008): one document per organisation. */
export interface ProcurementPolicyDoc {
  id: string;
  orgId: string;
  /** From this estimated total two different people approve; null = one approval. */
  secondApprovalFrom: string | null;
  /** From this estimated total the final approval is an owner's or admin's; null = any approver. */
  seniorApprovalFrom: string | null;
  updatedById: string;
  createdAt: Date;
  updatedAt: Date;
}

const AMOUNT = "^[0-9]{1,15}(\\.[0-9]{1,2})?$";

export const procurementPolicies = defineCollection<ProcurementPolicyDoc>({
  name: "procurement_policies",
  scope: "tenant",
  schema: {
    bsonType: "object",
    required: ["orgId", "updatedById", "createdAt", "updatedAt"],
    properties: {
      secondApprovalFrom: { bsonType: ["string", "null"], pattern: AMOUNT },
      seniorApprovalFrom: { bsonType: ["string", "null"], pattern: AMOUNT },
    },
  },
  indexes: [{ key: { orgId: 1 }, name: "org_unique", unique: true }],
});

/** Goods sent back to the vendor from a purchase order's receipts (PROC-012). */
export interface PurchaseReturnLine {
  orderLineId: string;
  lineNo: number;
  quantity: string;
  /** The part already billed on posted bills, credited by the vendor credit. */
  creditQuantity: string;
}

export interface PurchaseReturnDoc {
  id: string;
  orgId: string;
  /** Per organisation: RTN-0001. */
  number: number;
  orderId: string;
  vendorId: string;
  returnDate: Date;
  reason: "DAMAGED" | "WRONG_ITEM" | "QUALITY" | "EXCESS" | "OTHER";
  note: string | null;
  lines: PurchaseReturnLine[];
  /** At the order's prices, tax included. */
  value: string;
  /** The draft vendor credit for the billed part, when there was one. */
  vendorCreditId: string | null;
  status: "RECORDED" | "CANCELLED";
  createdById: string;
  createdAt: Date;
  cancelledById: string | null;
  cancelledAt: Date | null;
  cancelReason: string | null;
}

export const purchaseReturns = defineCollection<PurchaseReturnDoc>({
  name: "purchase_returns",
  scope: "tenant",
  decimals: ["value", "lines[].quantity", "lines[].creditQuantity"],
  schema: {
    bsonType: "object",
    required: [
      "orgId",
      "number",
      "orderId",
      "vendorId",
      "returnDate",
      "reason",
      "lines",
      "value",
      "status",
      "createdById",
      "createdAt",
    ],
    properties: {
      number: { bsonType: "int", minimum: 1 },
      reason: { enum: ["DAMAGED", "WRONG_ITEM", "QUALITY", "EXCESS", "OTHER"] },
      status: { enum: ["RECORDED", "CANCELLED"] },
      lines: { bsonType: "array", minItems: 1, maxItems: 200 },
    },
  },
  indexes: [
    { key: { orgId: 1, number: 1 }, name: "org_number", unique: true },
    { key: { orgId: 1, orderId: 1 }, name: "org_order" },
    { key: { orgId: 1, "lines.orderLineId": 1 }, name: "org_order_line" },
  ],
});
