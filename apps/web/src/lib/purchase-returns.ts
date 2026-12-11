export type ReturnReason =
  | "DAMAGED"
  | "WRONG_ITEM"
  | "QUALITY"
  | "EXCESS"
  | "OTHER";

export const RETURN_REASON_LABEL: Record<ReturnReason, string> = {
  DAMAGED: "Damaged",
  WRONG_ITEM: "Wrong item",
  QUALITY: "Quality not accepted",
  EXCESS: "More than needed",
  OTHER: "Other",
};

export interface PurchaseReturn {
  id: string;
  reference: string;
  order: { id: string; reference: string | null };
  vendor: { id: string; name: string | null };
  returnDate: string;
  reason: ReturnReason;
  note: string | null;
  currency: string;
  value: string;
  lines: {
    orderLineId: string;
    lineNo: number;
    quantity: string;
    creditQuantity: string;
  }[];
  /** Part of the goods was already billed, so the vendor owes a credit. */
  credited: boolean;
  vendorCredit: {
    id: string;
    number: string | null;
    status: string;
    total: string;
  } | null;
  status: "RECORDED" | "CANCELLED";
  recordedBy: string | null;
  createdAt: string;
  cancelledAt: string | null;
  cancelReason: string | null;
}

export interface PurchaseReturnList {
  returns: PurchaseReturn[];
  totals: {
    count: number;
    value: string;
    creditsInDraft: number;
    billedWithoutCredit: number;
  };
  can: { manage: boolean };
}
