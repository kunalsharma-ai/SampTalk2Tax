/** Types and labels for the document vault (DOC-001 to DOC-027). */
export type FieldStatus = "SUGGESTED" | "CONFIRMED" | "CORRECTED" | "REJECTED";
export interface VaultField {
  key: string;
  value: string;
  confidence: number;
  source: string;
  issues: string[];
  status: FieldStatus;
  needsReview: boolean;
}
export interface VaultSummary {
  id: string;
  reference: string;
  title: string;
  kind: string;
  kindLabel: string;
  kindConfidence: number;
  kindConfirmed: boolean;
  kindNeedsReview: boolean;
  textSource: "PDF" | "OCR" | "NONE";
  textProblem: string | null;
  expiresOn: string | null;
  expiry: {
    state: "EXPIRED" | "EXPIRING" | "ACTIVE" | "NO_EXPIRY";
    daysLeft: number | null;
  };
  tags: string[];
  reviewCount: number;
  createdAt: string;
  snippet?: string | null;
  fieldsCount?: number;
}
export interface VaultDocument extends VaultSummary {
  attachmentId: string | null;
  ocrConfidence: number | null;
  fields: VaultField[];
  conflicts: { key: string; kept: string; read: string; source: string }[];
  clauses: { type: string; text: string; confidence: number }[];
  obligations: {
    description: string;
    amount: string | null;
    currency: string | null;
    dueDate: string | null;
    frequency: string | null;
    confidence: number;
  }[];
  summary: string[];
  comparison?: { added: number; removed: number };
}
export interface VaultList {
  kinds: { key: string; label: string }[];
  documents: VaultSummary[];
}
export interface VersionComparison {
  lines: { change: "SAME" | "ADDED" | "REMOVED"; text: string }[];
  added: number;
  removed: number;
}

export const FIELD_LABEL: Record<string, string> = {
  documentNumber: "Document number",
  documentDate: "Document date",
  totalAmount: "Total amount",
  currency: "Currency",
  gstin: "GSTIN",
  pan: "PAN",
  dueDate: "Due date",
  expiryDate: "Expiry date",
};
export const CLAUSE_LABEL: Record<string, string> = {
  TERM: "Term",
  TERMINATION: "Termination",
  RENEWAL: "Renewal",
  PAYMENT_TERMS: "Payment terms",
  LATE_PAYMENT: "Late payment",
  LIABILITY: "Liability",
  INDEMNITY: "Indemnity",
  CONFIDENTIALITY: "Confidentiality",
  GOVERNING_LAW: "Governing law",
  NOTICE: "Notice",
};
export const STATUS_LABEL: Record<FieldStatus, string> = {
  SUGGESTED: "Read",
  CONFIRMED: "Confirmed",
  CORRECTED: "Corrected",
  REJECTED: "Rejected",
};
export const pct = (n: number) => `${Math.round(n * 100)}%`; // not money
export function expiryText(e: VaultSummary["expiry"]) {
  if (e.state === "NO_EXPIRY" || e.daysLeft == null) return "No expiry";
  if (e.daysLeft < 0) return `Expired ${-e.daysLeft} days ago`;
  return e.daysLeft === 0 ? "Expires today" : `Expires in ${e.daysLeft} days`;
}
