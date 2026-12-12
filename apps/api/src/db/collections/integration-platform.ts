import { defineCollection } from "@talk2tax/document-db";

/**
 * The integration platform (INTG-001, INTG-038 to INTG-049): connections to outside systems, each
 * sync run with its attempts, and the link from each provider record to the Talk2Tax record it
 * was imported as.
 */
export interface IntegrationConnectionDoc {
  id: string;
  orgId: string;
  /** A key of the engine's CONNECTORS. */
  connector: string;
  name: string;
  /** SANDBOX runs against the built-in sandbox adapter; LIVE needs the provider's credentials. */
  mode: "SANDBOX" | "LIVE";
  scopes: string[];
  /** The provider's key or token, sealed; never returned. */
  credential: { cipher: string; keyId: string; hint: string } | null;
  mapping: { from: string; to: string; transform: string }[];
  /** Requests a minute this connection keeps under (at most the provider's limit). */
  requestsPerMinute: number;
  enabled: boolean;
  status: "READY" | "NEEDS_ATTENTION";
  lastError: { kind: string; message: string; at: Date } | null;
  lastSyncAt: Date | null;
  /** Sandbox only: what the sandbox provider holds beyond its fixed records, and a failure to simulate. */
  sandbox: {
    failNext: "RATE_LIMIT" | "TRANSIENT" | "AUTH" | null;
    edits: { externalId: string; field: string; value: string }[];
    removed: string[];
  } | null;
  createdById: string;
  createdAt: Date;
  updatedAt: Date;
}

export const integrationConnections =
  defineCollection<IntegrationConnectionDoc>({
    name: "integration_connections",
    scope: "tenant",
    schema: {
      bsonType: "object",
      required: [
        "orgId",
        "connector",
        "name",
        "mode",
        "scopes",
        "mapping",
        "requestsPerMinute",
        "enabled",
        "status",
        "createdById",
        "createdAt",
        "updatedAt",
      ],
      properties: {
        mode: { enum: ["SANDBOX", "LIVE"] },
        status: { enum: ["READY", "NEEDS_ATTENTION"] },
        name: { bsonType: "string", maxLength: 80 },
        enabled: { bsonType: "bool" },
        scopes: { bsonType: "array", maxItems: 20 },
        mapping: { bsonType: "array", maxItems: 20 },
      },
    },
    indexes: [
      {
        key: { orgId: 1, connector: 1, name: 1 },
        name: "org_connector_name",
        unique: true,
      },
    ],
  });

export interface SyncAttempt {
  at: Date;
  outcome: "OK" | "FAILED";
  errorKind: string | null;
  message: string | null;
  /** Seconds waited before the next attempt. */
  waitSeconds: number | null;
}

export interface IntegrationSyncRunDoc {
  id: string;
  orgId: string;
  connectionId: string;
  entity: "CUSTOMER" | "VENDOR";
  status: "RUNNING" | "SUCCEEDED" | "PARTIAL" | "FAILED";
  attempts: SyncAttempt[];
  counts: {
    read: number;
    created: number;
    matched: number;
    updated: number;
    unchanged: number;
    failed: number;
  };
  errors: { externalId: string | null; kind: string; message: string }[];
  startedAt: Date;
  finishedAt: Date | null;
  triggeredById: string;
}

export const integrationSyncRuns = defineCollection<IntegrationSyncRunDoc>({
  name: "integration_sync_runs",
  scope: "tenant",
  schema: {
    bsonType: "object",
    required: [
      "orgId",
      "connectionId",
      "entity",
      "status",
      "attempts",
      "counts",
      "errors",
      "startedAt",
      "triggeredById",
    ],
    properties: {
      entity: { enum: ["CUSTOMER", "VENDOR"] },
      status: { enum: ["RUNNING", "SUCCEEDED", "PARTIAL", "FAILED"] },
      errors: { bsonType: "array", maxItems: 200 },
    },
  },
  indexes: [
    {
      key: { orgId: 1, connectionId: 1, startedAt: -1 },
      name: "org_connection_started",
    },
  ],
});

export interface IntegrationLinkDoc {
  id: string;
  orgId: string;
  connectionId: string;
  entity: "CUSTOMER" | "VENDOR";
  externalId: string;
  /** The contact it was imported as, or matched to. */
  internalId: string;
  fingerprint: string;
  internalFingerprint: string;
  syncedAt: Date;
}

export const integrationLinks = defineCollection<IntegrationLinkDoc>({
  name: "integration_links",
  scope: "tenant",
  schema: {
    bsonType: "object",
    required: [
      "orgId",
      "connectionId",
      "entity",
      "externalId",
      "internalId",
      "fingerprint",
      "internalFingerprint",
      "syncedAt",
    ],
    properties: {
      entity: { enum: ["CUSTOMER", "VENDOR"] },
      externalId: { bsonType: "string", maxLength: 200 },
    },
  },
  indexes: [
    {
      key: { orgId: 1, connectionId: 1, entity: 1, externalId: 1 },
      name: "one_link_per_record",
      unique: true,
    },
  ],
});
