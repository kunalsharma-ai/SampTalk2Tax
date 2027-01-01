/** Types for data migration (MIGR-001..020), as the API returns them. */
export type MigrationSource =
  "QUICKBOOKS" | "XERO" | "ZOHO_BOOKS" | "TALLY" | "EXCEL" | "CSV";
export type MigrationFileKind = "OPENING" | "TRANSACTIONS" | "CLOSING";
export type MigrationStatus = "DRAFT" | "COMMITTED" | "DISCARDED" | "REVERSED";
export type ContactAction =
  "MATCH" | "CREATE_CUSTOMER" | "CREATE_VENDOR" | "NONE";

export const SOURCE_OPTIONS: {
  value: MigrationSource;
  label: string;
  hint: string;
}[] = [
  {
    value: "TALLY",
    label: "Tally",
    hint: "Trial Balance and Day Book exported to Excel or CSV.",
  },
  {
    value: "ZOHO_BOOKS",
    label: "Zoho Books",
    hint: "Trial Balance and Journal reports exported as CSV or XLSX.",
  },
  {
    value: "QUICKBOOKS",
    label: "QuickBooks",
    hint: "Trial Balance and Journal reports exported to Excel or CSV (month-first dates).",
  },
  {
    value: "XERO",
    label: "Xero",
    hint: "Trial Balance and Journal Report exported to Excel or CSV.",
  },
  {
    value: "EXCEL",
    label: "Excel workbook",
    hint: "Any .xlsx with a heading row; the first sheet is read.",
  },
  {
    value: "CSV",
    label: "CSV file",
    hint: "Comma, semicolon or tab separated, with a heading row.",
  },
];
export const STATUS_LABEL: Record<MigrationStatus, string> = {
  DRAFT: "Not posted",
  COMMITTED: "Posted",
  DISCARDED: "Discarded",
  REVERSED: "Reversed",
};
export const STATUS_TONE: Record<
  MigrationStatus,
  "warning" | "positive" | "neutral"
> = {
  DRAFT: "warning",
  COMMITTED: "positive",
  DISCARDED: "neutral",
  REVERSED: "neutral",
};
export const FILE_KINDS: {
  kind: MigrationFileKind;
  label: string;
  what: string;
}[] = [
  {
    kind: "OPENING",
    label: "Opening trial balance",
    what: "Every account's balance on the day the books move.",
  },
  {
    kind: "TRANSACTIONS",
    label: "Transactions",
    what: "Journal lines after that day: date, entry number, account, debit and credit.",
  },
  {
    kind: "CLOSING",
    label: "Closing trial balance",
    what: "The old system's balances at the end, to check the migration agrees.",
  },
];

export interface MigrationSummary {
  id: string;
  name: string;
  source: MigrationSource;
  sourceLabel: string;
  status: MigrationStatus;
  files: { kind: MigrationFileKind; fileName: string; lines: number }[];
  journals: number;
  createdAt: string;
  committedAt: string | null;
}
export interface MigrationIssue {
  file: MigrationFileKind | null;
  row: number;
  message: string;
}
export interface PlannedEntry {
  key: string;
  date: string;
  reference: string;
  memo: string;
  total: string;
  firstRow: number;
  lines: {
    row: number;
    accountId: string;
    debit: string;
    credit: string;
    currency: string;
    exchangeRate: string;
    functionalDebit: string;
    functionalCredit: string;
    description: string;
  }[];
}
export interface MigrationDetail extends Omit<MigrationSummary, "files"> {
  dateOrder: "DMY" | "MDY" | "YMD";
  openingDate: string | null;
  replaceOpening: boolean;
  currency: string;
  files: {
    id: string;
    kind: MigrationFileKind;
    kindLabel: string;
    fileName: string;
    format: "CSV" | "XLSX" | "TALLY_XML";
    sha256: string;
    lines: number;
    columns: { field: string; heading: string }[];
    ignored: string[];
    /** Vouchers or ledgers a Tally XML file held that were left out, in words. */
    skipped: string[];
    issues: { row: number; message: string }[];
    uploadedAt: string;
  }[];
  mapping: {
    accounts: {
      key: string;
      code: string | null;
      name: string | null;
      lines: number;
      accountId: string | null;
      how: "CHOSEN" | "CODE" | "NAME" | null;
    }[];
    taxes: {
      code: string;
      lines: number;
      mapped: boolean;
      taxRateId: string | null;
    }[];
    contacts: {
      name: string;
      lines: number;
      action: ContactAction;
      contactId: string | null;
      chosen: boolean;
    }[];
  };
  choices: {
    accounts: { id: string; code: string; name: string }[];
    taxRates: { id: string; name: string }[];
    contacts: { id: string; name: string }[];
  };
  existingOpening: {
    journalId: string;
    entryNumber: number | null;
    date: string;
  } | null;
  preview: {
    opening: {
      date: string | null;
      lines: { accountId: string; debit: string; credit: string }[];
      debit: string;
      credit: string;
      difference: string;
      toOpeningEquity: string;
    } | null;
    entries: PlannedEntry[];
    duplicates: { entry: string; row: number; of: string }[];
    reconciliation:
      | {
          accountId: string;
          code: string;
          name: string;
          expected: string;
          migrated: string;
          difference: string;
        }[]
      | null;
    summary: {
      entries: number;
      lines: number;
      from: string | null;
      to: string | null;
      total: string;
      byMonth: { month: string; entries: number; total: string }[];
      accounts: number;
      contactsToCreate: { name: string; as: "CUSTOMER" | "VENDOR" }[];
      blocking: number;
      warnings: number;
    };
    blocking: MigrationIssue[];
    warnings: MigrationIssue[];
    ready: boolean;
    planHash: string;
  } | null;
  committed: {
    openingJournalId: string | null;
    journalIds: string[];
    contactIds: string[];
    committedAt: string | null;
    reversedAt: string | null;
  } | null;
}
