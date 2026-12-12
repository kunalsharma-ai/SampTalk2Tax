/** Types and labels for the integration platform (INTG-001, INTG-038 to INTG-049). */
export type ConnectorCategory =
  | "BANKING"
  | "PAYMENTS"
  | "ACCOUNTING"
  | "BUSINESS"
  | "PRODUCTIVITY"
  | "AI";
export type SyncEntity = "CUSTOMER" | "VENDOR";
export interface Connector {
  key: string;
  name: string;
  category: ConnectorCategory;
  auth: "OAUTH2" | "API_KEY" | "FILE";
  scopes: string[];
  entities: SyncEntity[];
  requestsPerMinute: number;
  feature: string;
  sync: boolean;
}
export type MappingRow = {
  from: string;
  to: string;
  transform: "NONE" | "TRIM" | "UPPER" | "LOWER";
};
export interface SyncRun {
  id: string;
  entity: SyncEntity;
  status: "RUNNING" | "SUCCEEDED" | "PARTIAL" | "FAILED";
  attempts: {
    at: string;
    outcome: "OK" | "FAILED";
    errorKind: string | null;
    message: string | null;
    waitSeconds: number | null;
  }[];
  counts: {
    read: number;
    created: number;
    matched: number;
    updated: number;
    unchanged: number;
    failed: number;
  };
  errors: { externalId: string | null; kind: string; message: string }[];
  startedAt: string;
  finishedAt: string | null;
}
export interface Connection {
  id: string;
  connector: string;
  connectorName: string;
  category: ConnectorCategory;
  auth: Connector["auth"];
  entities: SyncEntity[];
  availableScopes: string[];
  providerLimit: number;
  name: string;
  mode: "SANDBOX" | "LIVE";
  scopes: string[];
  credential: { hint: string; readable: boolean } | null;
  mapping: MappingRow[];
  requestsPerMinute: number;
  enabled: boolean;
  status: "READY" | "NEEDS_ATTENTION";
  lastError: { kind: string; message: string; at: string } | null;
  lastSyncAt: string | null;
  sandbox: {
    failNext: string | null;
    edits: { externalId: string; field: string; value: string }[];
    removed: string[];
  } | null;
  linkedRecords: number;
  liveSync: "PENDING" | "SANDBOX";
  runs?: SyncRun[];
}
export type ReconciliationState =
  | "MATCHED"
  | "NOT_IMPORTED"
  | "CHANGED_AT_PROVIDER"
  | "CHANGED_HERE"
  | "CHANGED_BOTH"
  | "GONE_AT_PROVIDER"
  | "GONE_HERE";
export interface Reconciliation {
  entity: SyncEntity;
  summary: Partial<Record<ReconciliationState, number>>;
  rows: {
    externalId: string;
    internalId: string | null;
    state: ReconciliationState;
    providerName: string | null;
    name: string | null;
  }[];
}

export const CATEGORY_LABEL: Record<ConnectorCategory, string> = {
  BANKING: "Banking",
  PAYMENTS: "Payments",
  ACCOUNTING: "Accounting systems",
  BUSINESS: "Business systems",
  PRODUCTIVITY: "Productivity",
  AI: "AI services",
};
export const ENTITY_LABEL: Record<SyncEntity, string> = {
  CUSTOMER: "Customers",
  VENDOR: "Vendors",
};
export const STATE_LABEL: Record<ReconciliationState, string> = {
  MATCHED: "Matches",
  NOT_IMPORTED: "Not imported yet",
  CHANGED_AT_PROVIDER: "Changed at the provider",
  CHANGED_HERE: "Changed here",
  CHANGED_BOTH: "Changed on both sides",
  GONE_AT_PROVIDER: "Removed at the provider",
  GONE_HERE: "Removed or inactive here",
};
export const STATE_TONE: Record<
  ReconciliationState,
  "positive" | "warning" | "negative" | "neutral"
> = {
  MATCHED: "positive",
  NOT_IMPORTED: "neutral",
  CHANGED_AT_PROVIDER: "warning",
  CHANGED_HERE: "neutral",
  CHANGED_BOTH: "negative",
  GONE_AT_PROVIDER: "warning",
  GONE_HERE: "warning",
};
export const RUN_TONE: Record<
  SyncRun["status"],
  "positive" | "warning" | "negative" | "neutral"
> = {
  RUNNING: "neutral",
  SUCCEEDED: "positive",
  PARTIAL: "warning",
  FAILED: "negative",
};
export const CONTACT_FIELD_LABEL: Record<string, string> = {
  name: "Name",
  email: "Email",
  phone: "Phone",
  taxId: "Tax id",
  address: "Address",
  city: "City",
  pincode: "Postcode",
  countryCode: "Country code",
};
