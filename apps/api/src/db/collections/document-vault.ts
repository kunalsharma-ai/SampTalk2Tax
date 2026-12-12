import { defineCollection } from "@talk2tax/document-db";

/**
 * The financial document vault (DOC-001 to DOC-027): one record per document, its files kept as
 * attachments with entity VAULT_DOCUMENT (versions included), the text read from the latest file,
 * and what was read from it. Values a person confirmed or corrected are never replaced by a later
 * reading; a different reading is kept as a conflict.
 */
export interface VaultField {
  key: string;
  value: string;
  confidence: number;
  source: string;
  issues: string[];
  status: "SUGGESTED" | "CONFIRMED" | "CORRECTED" | "REJECTED";
  decidedById?: string | null;
  decidedAt?: Date | null;
}

export interface VaultDocumentDoc {
  id: string;
  orgId: string;
  number: number;
  title: string;
  kind: string;
  kindConfidence: number;
  kindConfirmed: boolean;
  contactId: string | null;
  /** The attachment whose text was read last. */
  attachmentId: string | null;
  text: string;
  textSource: "PDF" | "OCR" | "NONE";
  textProblem: string | null;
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
  /** The confirmed or read expiry date (YYYY-MM-DD), or null. */
  expiresOn: string | null;
  tags: string[];
  createdById: string;
  createdAt: Date;
  updatedAt: Date;
}

export const vaultDocuments = defineCollection<VaultDocumentDoc>({
  name: "vault_documents",
  scope: "tenant",
  schema: {
    bsonType: "object",
    required: [
      "orgId",
      "number",
      "title",
      "kind",
      "fields",
      "createdById",
      "createdAt",
      "updatedAt",
    ],
    properties: {
      title: { bsonType: "string", maxLength: 200 },
      textSource: { enum: ["PDF", "OCR", "NONE"] },
      text: { bsonType: "string", maxLength: 100_000 },
      fields: { bsonType: "array", maxItems: 30 },
    },
  },
  indexes: [
    { key: { orgId: 1, number: 1 }, name: "org_number", unique: true },
    { key: { orgId: 1, kind: 1, createdAt: -1 }, name: "org_kind_created" },
    { key: { orgId: 1, expiresOn: 1 }, name: "org_expires" },
  ],
});
