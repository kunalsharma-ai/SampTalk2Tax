import { defineCollection } from "@talk2tax/document-db";

/** One line read from a source file. Amounts stay as the decimal text read; nothing is posted from here directly. */
export interface MigrationLineDoc {
  row: number;
  date: string | null;
  entry: string | null;
  account: string;
  accountCode: string | null;
  accountName: string | null;
  contact: string | null;
  description: string | null;
  debit: string;
  credit: string;
  tax: string | null;
  currency: string | null;
  rate: string | null;
}

export interface MigrationFileDoc {
  id: string;
  kind: "OPENING" | "TRANSACTIONS" | "CLOSING";
  fileName: string;
  format: "CSV" | "XLSX" | "TALLY_XML";
  /** Vouchers or ledgers a Tally XML file held that were left out, in words. */
  skipped?: string[];
  sha256: string;
  bytes: number;
  columns: { field: string; heading: string }[];
  ignored: string[];
  issues: { row: number; message: string }[];
  lines: MigrationLineDoc[];
  uploadedById: string;
  uploadedAt: Date;
}

/**
 * A data migration (MIGR-001..020): source files staged until committed, the mapping decisions,
 * and after commit the journals it posted. Staged data can be discarded; posted journals are only
 * ever reversed.
 */
export interface DataMigrationDoc {
  id: string;
  orgId: string;
  name: string;
  source: "QUICKBOOKS" | "XERO" | "ZOHO_BOOKS" | "TALLY" | "EXCEL" | "CSV";
  dateOrder: "DMY" | "MDY" | "YMD";
  status: "DRAFT" | "COMMITTED" | "DISCARDED" | "REVERSED";
  openingDate: string | null;
  replaceOpening: boolean;
  files: MigrationFileDoc[];
  accountMap: { key: string; accountId: string | null }[];
  taxMap: { code: string; taxRateId: string | null }[];
  contactMap: {
    name: string;
    action: "MATCH" | "CREATE_CUSTOMER" | "CREATE_VENDOR" | "NONE";
    contactId: string | null;
  }[];
  planHash: string | null;
  openingJournalId: string | null;
  journalIds: string[];
  contactIds: string[];
  committedAt: Date | null;
  committedById: string | null;
  reversedAt: Date | null;
  reversedById: string | null;
  createdById: string;
  createdAt: Date;
  updatedAt: Date;
}

const STR_OR_NULL = { bsonType: ["string", "null"] };

export const dataMigrations = defineCollection<DataMigrationDoc>({
  name: "data_migrations",
  scope: "tenant",
  schema: {
    bsonType: "object",
    required: [
      "orgId",
      "name",
      "source",
      "dateOrder",
      "status",
      "files",
      "accountMap",
      "taxMap",
      "contactMap",
      "journalIds",
      "contactIds",
      "createdById",
      "createdAt",
      "updatedAt",
    ],
    properties: {
      name: { bsonType: "string", minLength: 1, maxLength: 120 },
      source: {
        enum: ["QUICKBOOKS", "XERO", "ZOHO_BOOKS", "TALLY", "EXCEL", "CSV"],
      },
      dateOrder: { enum: ["DMY", "MDY", "YMD"] },
      status: { enum: ["DRAFT", "COMMITTED", "DISCARDED", "REVERSED"] },
      openingDate: {
        bsonType: ["string", "null"],
        pattern: "^\\d{4}-\\d{2}-\\d{2}$",
      },
      replaceOpening: { bsonType: "bool" },
      files: {
        bsonType: "array",
        maxItems: 3,
        items: {
          bsonType: "object",
          required: [
            "id",
            "kind",
            "fileName",
            "format",
            "sha256",
            "bytes",
            "lines",
            "uploadedById",
            "uploadedAt",
          ],
          properties: {
            kind: { enum: ["OPENING", "TRANSACTIONS", "CLOSING"] },
            format: { enum: ["CSV", "XLSX", "TALLY_XML"] },
            sha256: { bsonType: "string", pattern: "^[0-9a-f]{64}$" },
            lines: { bsonType: "array", maxItems: 5000 },
          },
        },
      },
      planHash: STR_OR_NULL,
      openingJournalId: STR_OR_NULL,
      journalIds: { bsonType: "array", items: { bsonType: "string" } },
      contactIds: { bsonType: "array", items: { bsonType: "string" } },
      committedById: STR_OR_NULL,
      reversedById: STR_OR_NULL,
    },
  },
  indexes: [{ key: { orgId: 1, createdAt: -1 }, name: "org_created" }],
});
