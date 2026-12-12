/**
 * The integration platform (INTG-001, INTG-038 to INTG-046, INTG-049): a catalogue of connectors,
 * the scopes each may be granted, field mapping from a provider's records to Talk2Tax's, how a
 * failed call is classified and retried, waiting out rate limits, and reconciling what a provider
 * holds with what was imported. Pure functions; the API runs the calls and stores the results.
 */

export type ConnectorCategory =
  | "BANKING"
  | "PAYMENTS"
  | "ACCOUNTING"
  | "BUSINESS"
  | "PRODUCTIVITY"
  | "AI";
export type ConnectorAuth = "OAUTH2" | "API_KEY" | "FILE";
export type SyncEntity = "CUSTOMER" | "VENDOR";

export interface ConnectorDefinition {
  key: string;
  name: string;
  category: ConnectorCategory;
  auth: ConnectorAuth;
  /** The scopes a connection may be granted. Sync needs `<entity>:read`. */
  scopes: string[];
  /** What a sync can bring in. Empty: the connector only sends (messages, files, AI). */
  entities: SyncEntity[];
  /** Requests a minute the provider allows; syncs pace themselves under it. */
  requestsPerMinute: number;
  /** The registry item this connector answers. */
  feature: string;
}

const CONTACTS: SyncEntity[] = ["CUSTOMER", "VENDOR"];
const CONTACT_SCOPES = ["customers:read", "vendors:read"];
const c = (
  key: string,
  name: string,
  category: ConnectorCategory,
  auth: ConnectorAuth,
  feature: string,
  entities: SyncEntity[] = [],
  scopes: string[] = [],
  requestsPerMinute = 60,
): ConnectorDefinition => ({
  key,
  name,
  category,
  auth,
  feature,
  entities,
  scopes,
  requestsPerMinute,
});

/** Every connector, in the order the catalogue shows them. */
export const CONNECTORS: readonly ConnectorDefinition[] = [
  c(
    "payment_initiation",
    "Payment initiation provider",
    "BANKING",
    "OAUTH2",
    "INTG-004",
    [],
    ["payments:initiate"],
    30,
  ),
  c(
    "paypal",
    "PayPal",
    "PAYMENTS",
    "OAUTH2",
    "INTG-008",
    ["CUSTOMER"],
    ["customers:read", "payments:read"],
    50,
  ),
  c(
    "adyen",
    "Adyen",
    "PAYMENTS",
    "API_KEY",
    "INTG-010",
    ["CUSTOMER"],
    ["customers:read", "payments:read"],
    60,
  ),
  c(
    "local_gateway",
    "Local payment gateway",
    "PAYMENTS",
    "API_KEY",
    "INTG-011",
    ["CUSTOMER"],
    ["customers:read", "payments:read"],
    60,
  ),
  c(
    "quickbooks",
    "QuickBooks Online",
    "ACCOUNTING",
    "OAUTH2",
    "INTG-012",
    CONTACTS,
    CONTACT_SCOPES,
    500,
  ),
  c(
    "xero",
    "Xero",
    "ACCOUNTING",
    "OAUTH2",
    "INTG-013",
    CONTACTS,
    CONTACT_SCOPES,
    60,
  ),
  c(
    "zoho_books",
    "Zoho Books",
    "ACCOUNTING",
    "OAUTH2",
    "INTG-014",
    CONTACTS,
    CONTACT_SCOPES,
    100,
  ),
  c(
    "netsuite",
    "NetSuite",
    "ACCOUNTING",
    "OAUTH2",
    "INTG-016",
    CONTACTS,
    CONTACT_SCOPES,
    60,
  ),
  c(
    "dynamics365",
    "Dynamics 365 Business Central",
    "ACCOUNTING",
    "OAUTH2",
    "INTG-017",
    CONTACTS,
    CONTACT_SCOPES,
    60,
  ),
  c(
    "other_financial",
    "Other financial system (REST)",
    "ACCOUNTING",
    "API_KEY",
    "INTG-018",
    CONTACTS,
    CONTACT_SCOPES,
    60,
  ),
  c(
    "salesforce",
    "Salesforce",
    "BUSINESS",
    "OAUTH2",
    "INTG-019",
    ["CUSTOMER"],
    ["customers:read"],
    100,
  ),
  c(
    "hubspot",
    "HubSpot",
    "BUSINESS",
    "OAUTH2",
    "INTG-020",
    ["CUSTOMER"],
    ["customers:read"],
    100,
  ),
  c(
    "shopify",
    "Shopify",
    "BUSINESS",
    "OAUTH2",
    "INTG-021",
    ["CUSTOMER"],
    ["customers:read", "orders:read"],
    40,
  ),
  c(
    "woocommerce",
    "WooCommerce",
    "BUSINESS",
    "API_KEY",
    "INTG-022",
    ["CUSTOMER"],
    ["customers:read", "orders:read"],
    60,
  ),
  c(
    "hrms",
    "HRMS platform",
    "BUSINESS",
    "API_KEY",
    "INTG-023",
    [],
    ["employees:read"],
    60,
  ),
  c(
    "payroll_platform",
    "Payroll platform",
    "BUSINESS",
    "API_KEY",
    "INTG-024",
    [],
    ["payroll:read"],
    60,
  ),
  c(
    "procurement_platform",
    "Procurement platform",
    "BUSINESS",
    "API_KEY",
    "INTG-026",
    ["VENDOR"],
    ["vendors:read"],
    60,
  ),
  c(
    "project_management",
    "Project management system",
    "BUSINESS",
    "API_KEY",
    "INTG-027",
    ["CUSTOMER"],
    ["customers:read", "projects:read"],
    60,
  ),
  c(
    "microsoft365",
    "Microsoft 365",
    "PRODUCTIVITY",
    "OAUTH2",
    "INTG-028",
    ["CUSTOMER"],
    ["customers:read", "mail:send", "files:write"],
    60,
  ),
  c(
    "google_workspace",
    "Google Workspace",
    "PRODUCTIVITY",
    "OAUTH2",
    "INTG-029",
    ["CUSTOMER"],
    ["customers:read", "mail:send", "files:write"],
    60,
  ),
  c(
    "slack",
    "Slack",
    "PRODUCTIVITY",
    "OAUTH2",
    "INTG-030",
    [],
    ["messages:send"],
    50,
  ),
  c(
    "teams",
    "Microsoft Teams",
    "PRODUCTIVITY",
    "OAUTH2",
    "INTG-031",
    [],
    ["messages:send"],
    50,
  ),
  c(
    "cloud_storage",
    "Cloud document storage",
    "PRODUCTIVITY",
    "OAUTH2",
    "INTG-033",
    [],
    ["files:write"],
    60,
  ),
  c("openai", "OpenAI", "AI", "API_KEY", "INTG-035", [], ["ai:complete"], 60),
  c(
    "gemini",
    "Google Gemini",
    "AI",
    "API_KEY",
    "INTG-036",
    [],
    ["ai:complete"],
    60,
  ),
  c(
    "enterprise_ai",
    "Approved enterprise AI service",
    "AI",
    "API_KEY",
    "INTG-037",
    [],
    ["ai:complete"],
    60,
  ),
];

export function connectorFor(key: string): ConnectorDefinition | undefined {
  return CONNECTORS.find((x) => x.key === key);
}

export const entityScope = (e: SyncEntity) =>
  e === "CUSTOMER" ? "customers:read" : "vendors:read";

/** Why the scopes asked for cannot be granted (INTG-039). */
export function scopeIssues(
  connector: ConnectorDefinition,
  requested: readonly string[],
): string[] {
  const out: string[] = [];
  if (!requested.length) out.push("Grant at least one scope");
  for (const s of requested)
    if (!connector.scopes.includes(s))
      out.push(`${connector.name} cannot be granted ${s}`);
  if (new Set(requested).size !== requested.length)
    out.push("A scope is listed twice");
  return out;
}

/** Why a sync of this entity cannot run on these scopes, or null when it can. */
export function syncRefusal(
  connector: ConnectorDefinition,
  granted: readonly string[],
  entity: SyncEntity,
): string | null {
  if (!connector.entities.includes(entity))
    return `${connector.name} does not bring in ${entity === "CUSTOMER" ? "customers" : "vendors"}`;
  if (!granted.includes(entityScope(entity)))
    return `The connection was not granted ${entityScope(entity)}`;
  return null;
}

// ------------------------------------------------------------------------------------ Mapping

/** The Talk2Tax contact fields a provider's record can map onto (INTG-041). */
export const CONTACT_FIELDS = [
  "name",
  "email",
  "phone",
  "taxId",
  "address",
  "city",
  "pincode",
  "countryCode",
] as const;
export type ContactField = (typeof CONTACT_FIELDS)[number];
export type MappingTransform = "NONE" | "TRIM" | "UPPER" | "LOWER";
export interface FieldMapping {
  from: string;
  to: ContactField;
  transform: MappingTransform;
}

/** The default mapping: a provider's record already uses the same names. */
export const DEFAULT_MAPPING: FieldMapping[] = CONTACT_FIELDS.map((f) => ({
  from: f,
  to: f,
  transform: f === "countryCode" ? "UPPER" : "TRIM",
}));

export function mappingIssues(mapping: readonly FieldMapping[]): string[] {
  const out: string[] = [];
  const to = mapping.map((m) => m.to);
  if (!to.includes("name")) out.push("Map a field to the contact name");
  for (const f of new Set(to))
    if (to.filter((t) => t === f).length > 1)
      out.push(`Two fields map to ${f}`);
  for (const m of mapping) {
    if (!/^[A-Za-z_][\w]*(\.[A-Za-z_][\w]*)*$/.test(m.from))
      out.push(`"${m.from}" is not a field path such as billing.city`);
    if (!(CONTACT_FIELDS as readonly string[]).includes(m.to))
      out.push(`${m.to} is not a contact field`);
  }
  return out;
}

function pick(record: Record<string, unknown>, path: string): unknown {
  let v: unknown = record;
  for (const p of path.split(".")) {
    if (v == null || typeof v !== "object") return undefined;
    v = (v as Record<string, unknown>)[p];
  }
  return v;
}

/** A provider's record as Talk2Tax contact fields. Empty values become null. */
export function applyMapping(
  record: Record<string, unknown>,
  mapping: readonly FieldMapping[],
): Partial<Record<ContactField, string | null>> {
  const out: Partial<Record<ContactField, string | null>> = {};
  for (const m of mapping) {
    const raw = pick(record, m.from);
    let v = raw == null ? "" : typeof raw === "object" ? "" : String(raw);
    if (m.transform !== "NONE") v = v.trim();
    if (m.transform === "UPPER") v = v.toUpperCase();
    if (m.transform === "LOWER") v = v.toLowerCase();
    out[m.to] = v === "" ? null : v;
  }
  return out;
}

/** A stable fingerprint of mapped values: equal when nothing that is synced has changed. */
export function mappedFingerprint(
  values: Partial<Record<ContactField, string | null>>,
): string {
  return CONTACT_FIELDS.map((f) => `${f}=${values[f] ?? ""}`).join("|");
}

// ----------------------------------------------------------------------------- Errors, retries

export type SyncErrorKind =
  | "AUTH"
  | "PERMISSION"
  | "RATE_LIMIT"
  | "TRANSIENT"
  | "VALIDATION"
  | "PERMANENT";

/** What a failed provider call means and whether to try again (INTG-043/045). */
export function classifySyncError(e: {
  status?: number | null;
  code?: string | null;
}): { kind: SyncErrorKind; retry: boolean; advice: string } {
  const s = e.status ?? 0;
  const code = (e.code ?? "").toUpperCase();
  if (s === 401 || code === "AUTH")
    return {
      kind: "AUTH",
      retry: false,
      advice: "Sign in to the provider again or enter a new key.",
    };
  if (s === 403)
    return {
      kind: "PERMISSION",
      retry: false,
      advice: "Grant the connection the scope it needs at the provider.",
    };
  if (s === 429 || code === "RATE_LIMIT")
    return {
      kind: "RATE_LIMIT",
      retry: true,
      advice:
        "The provider asked to slow down; the sync waits and tries again.",
    };
  if (
    s >= 500 ||
    ["ETIMEDOUT", "ECONNRESET", "ECONNREFUSED", "TRANSIENT"].includes(code)
  )
    return {
      kind: "TRANSIENT",
      retry: true,
      advice: "The provider did not answer; the sync tries again.",
    };
  if (s === 400 || s === 422 || code === "VALIDATION")
    return {
      kind: "VALIDATION",
      retry: false,
      advice: "A record did not fit; fix it or the mapping.",
    };
  return {
    kind: "PERMANENT",
    retry: false,
    advice: "The provider refused the call; check the connection.",
  };
}

/** Attempts a sync makes before it stops (the first one included). */
export const MAX_SYNC_ATTEMPTS = 4;

/**
 * Seconds to wait before attempt `attempt + 1` (attempt counts from 1): the provider's Retry-After
 * when it sent one, else 1, 2, 4… seconds, never more than 60.
 */
export function retryDelaySeconds(
  attempt: number,
  retryAfterSeconds?: number | null,
): number {
  if (retryAfterSeconds != null && retryAfterSeconds >= 0)
    return Math.min(retryAfterSeconds, 60); // not money
  return Math.min(2 ** (attempt - 1), 60); // not money
}

/** Seconds until another sync may start under a provider's per-minute limit (INTG-044). */
export function rateLimitWait(
  callTimes: readonly Date[],
  requestsPerMinute: number,
  now: Date,
): number {
  const windowStart = now.getTime() - 60_000; // not money
  const recent = callTimes
    .filter((t) => t.getTime() > windowStart)
    .sort((a, b) => a.getTime() - b.getTime());
  if (recent.length < requestsPerMinute) return 0;
  const oldest = recent[recent.length - requestsPerMinute]!;
  return Math.ceil((oldest.getTime() + 60_000 - now.getTime()) / 1000); // not money
}

// ------------------------------------------------------------------------------ Reconciliation

export interface ExternalRecordFact {
  externalId: string;
  fingerprint: string;
}
export interface SyncLinkFact {
  externalId: string;
  internalId: string;
  /** The provider's fingerprint at the last sync. */
  fingerprint: string;
  /** The record's own fingerprint here after that sync, when it differs from the provider's (normalised on save). */
  internalFingerprint?: string | null;
}
export interface InternalRecordFact {
  id: string;
  fingerprint: string;
  active: boolean;
}
export type ReconciliationState =
  | "MATCHED"
  | "NOT_IMPORTED"
  | "CHANGED_AT_PROVIDER"
  | "CHANGED_HERE"
  | "CHANGED_BOTH"
  | "GONE_AT_PROVIDER"
  | "GONE_HERE";

/** Each record on either side and how the two agree (INTG-046). */
export function reconcileSync(
  external: readonly ExternalRecordFact[],
  links: readonly SyncLinkFact[],
  internal: readonly InternalRecordFact[],
): {
  externalId: string;
  internalId: string | null;
  state: ReconciliationState;
}[] {
  const ext = new Map(external.map((e) => [e.externalId, e]));
  const int = new Map(internal.map((i) => [i.id, i]));
  const linked = new Map(links.map((l) => [l.externalId, l]));
  const rows: {
    externalId: string;
    internalId: string | null;
    state: ReconciliationState;
  }[] = [];
  for (const e of external) {
    const l = linked.get(e.externalId);
    if (!l) {
      rows.push({
        externalId: e.externalId,
        internalId: null,
        state: "NOT_IMPORTED",
      });
      continue;
    }
    const i = int.get(l.internalId);
    if (!i || !i.active) {
      rows.push({
        externalId: e.externalId,
        internalId: l.internalId,
        state: "GONE_HERE",
      });
      continue;
    }
    const there = e.fingerprint !== l.fingerprint;
    const here = i.fingerprint !== (l.internalFingerprint ?? l.fingerprint);
    rows.push({
      externalId: e.externalId,
      internalId: l.internalId,
      state:
        there && here
          ? "CHANGED_BOTH"
          : there
            ? "CHANGED_AT_PROVIDER"
            : here
              ? "CHANGED_HERE"
              : "MATCHED",
    });
  }
  for (const l of links)
    if (!ext.has(l.externalId))
      rows.push({
        externalId: l.externalId,
        internalId: l.internalId,
        state: "GONE_AT_PROVIDER",
      });
  return rows.sort((a, b) => a.externalId.localeCompare(b.externalId));
}
