'use client';
import { useQuery } from '@tanstack/react-query';
import { api } from './api';

export interface MaintenanceStatus { message: string; state: 'SCHEDULED' | 'IN_PROGRESS'; startsAt: string; expectedEndAt: string | null }

/** Is maintenance scheduled or in progress? Asked of the server every 30 seconds, signed in or not. */
export function useServiceStatus() {
  return useQuery({
    queryKey: ['service-status'],
    queryFn: async () => {
      const r = await fetch('/api/status', { cache: 'no-store' });
      if (!r.ok) return { maintenance: null };
      return (await r.json()) as { maintenance: MaintenanceStatus | null };
    },
    refetchInterval: 30_000,
    staleTime: 10_000,
  });
}

/** The organisation's feature flags (the API refuses a switched-off module on its own). */
export function useOrgFlags(orgId: string | undefined) {
  return useQuery({ queryKey: ['org-flags', orgId], queryFn: () => api<Record<string, boolean>>(`/v1/orgs/${orgId}/flags`), enabled: !!orgId, staleTime: 60_000 });
}

export interface ModuleChoice {
  countryCode: string;
  canManage: boolean;
  modules: { key: string; label: string; description: string; required: boolean; on: boolean }[];
  hidden: string[];
  suggestions: { key: string; reason: string }[];
  profileSet: boolean;
  updatedAt: string | null;
}

/** The modules the organisation turned off (NAV-048), for the menu. */
export function useOrgModules(orgId: string | undefined) {
  return useQuery({ queryKey: ['org-modules', orgId], queryFn: () => api<ModuleChoice>(`/v1/orgs/${orgId}/modules`), enabled: !!orgId, staleTime: 60_000 });
}

export interface Runner { name: string; intervalSeconds: number; runs: number; failures: number; skipped: number; lastStartedAt: string | null; lastFinishedAt: string | null; lastMs: number | null; lastError: string | null; running: boolean; state: 'OFF' | 'WAITING' | 'OK' | 'FAILING' | 'LATE' }
export interface RouteStat { route?: string; requests: number; clientErrors: number; serverErrors: number; p50Ms: number | null; p95Ms: number | null }
export interface SystemHealth {
  status: 'OK' | 'DEGRADED' | 'DOWN';
  problems: string[];
  checkedAt: string;
  server: { version: string; commit: string | null; environment: string; node: string; region: string; startedAt: string; uptimeSeconds: number; memory: { rssBytes: number; heapUsedBytes: number; heapTotalBytes: number }; loadAverage: number[] };
  database: { status: 'OK' | 'SLOW' | 'DOWN'; latencyMs: number | null; sizeBytes: number | null; connections: number | null; maxConnections: number | null; mongodb: string | null; lastMigration: { name: string; at: string | null } | null; unfinishedMigrations: number | null; replicaReads: { mode: 'off' | 'reports'; maxStalenessSeconds: number; secondaries: number | null }; error?: string };
  runners: Runner[];
  ai: AiWork;
  servers: ApiServer[];
  requests: { windowMinutes: number; since: string; totals: RouteStat; minutes: { at: string; requests: number; serverErrors: number; p95Ms: number | null }[]; routes: (RouteStat & { route: string })[] };
  errors: { open: number | null; lastHour: number | null };
  maintenance: (MaintenanceStatus & { id: string }) | null;
  transport: Transport;
  secrets?: Secrets;
}
/** Horizontal scaling (PERF-008): an API server seen running recently. */
export interface ApiServer {
  host: string;
  pid: number;
  version: string;
  commit: string | null;
  region: string;
  rateLimitStore: 'memory' | 'database';
  startedAt: string;
  lastSeenAt: string;
  current: boolean;
}
/** AI workload isolation (PERF-005): this server's AI lanes, now and since it started. */
export interface AiLaneStatus {
  running: number;
  waiting: number;
  oldestWaitMs: number;
  started: number;
  waited: number;
  turnedAway: number;
  longestWaitMs: number;
}
export interface AiWork {
  limits: { total: number; background: number; perOrg: number };
  waitSeconds: { interactive: number; background: number };
  interactive: AiLaneStatus;
  background: AiLaneStatus;
  organisationsRunning: number;
  turnedAwayLast15Minutes: number;
}
/** Secrets management (SEC-012): which secrets are set and where each came from, never a value. */
export interface Secrets {
  items: { name: string; set: boolean; source: 'ENVIRONMENT' | 'FILE' | 'DERIVED' | null }[];
  fromFiles: number;
  encryptionKeyDerived: boolean;
}
/** Encryption in transit (SEC-010), from the API server's settings. */
export interface Transport {
  httpsOnly: boolean;
  strictTransportSecurity: boolean;
  requestSecure: boolean;
  trustProxyHops: number;
  database: { encrypted: boolean; required: boolean };
  email: 'NOT_SET_UP' | 'TLS' | 'STARTTLS_REQUIRED' | 'STARTTLS_WHEN_OFFERED' | 'PLAIN';
  ai: 'HTTPS' | 'PLAIN';
  payments: 'HTTPS' | 'PLAIN';
  webhooks: 'HTTPS_ONLY' | 'PLAIN_ALLOWED';
}
export interface ErrorGroupRow { id: string; name: string; message: string; method: string; route: string; frame: string | null; occurrences: number; last24h: number; firstSeenAt: string; lastSeenAt: string; resolvedAt: string | null }
export interface ErrorGroupDetail extends Omit<ErrorGroupRow, 'last24h'> { resolvedBy: string | null; events: { id: string; requestId: string; status: number; method: string; path: string; orgId: string | null; userId: string | null; message: string; stack: string | null; at: string }[] }
/** Database partitioning (PERF-009): sizes, review thresholds and readiness to shard by organisation. */
export type ShardState = 'READY' | 'NEEDS_ORG_PREFIX' | 'GLOBAL_LOOKUP' | 'GLOBAL';
export interface Partitioning {
  checkedAt: string;
  shardKey: Record<string, number>;
  databaseBytes: number;
  documents: number;
  thresholds: { databaseBytes: number; collectionBytes: number };
  advice: { justified: boolean; reasons: string[]; databaseShare: number; largestShare: number };
  largest: { name: string; documents: number; bytes: number; state: ShardState }[];
  readiness: { counts: Record<ShardState, number>; notReady: { name: string; state: ShardState; blockers: { index: string; key: string[]; partial: boolean; kind: 'NEEDS_ORG_PREFIX' | 'GLOBAL_LOOKUP' }[] }[] };
}
export interface FlagRow {
  key: string;
  name: string;
  description: string;
  defaultOn: boolean;
  setting: { enabled: boolean; rolloutPercent: number; note: string | null; updatedBy: string | null; updatedAt: string } | null;
  overrides: { orgId: string; orgName: string | null; enabled: boolean; reason: string; createdBy: string | null; createdAt: string }[];
  organisations: { on: number; total: number };
}
export interface MaintenanceWindowRow { id: string; message: string; startsAt: string; expectedEndAt: string | null; createdAt: string; endedAt: string | null; state: 'SCHEDULED' | 'IN_PROGRESS' | 'ENDED'; createdBy: string | null; endedBy: string | null }

export const duration = (seconds: number) => {
  const d = Math.floor(seconds / 86_400), h = Math.floor((seconds % 86_400) / 3600), m = Math.floor((seconds % 3600) / 60);
  return d ? `${d} d ${h} h` : h ? `${h} h ${m} min` : `${m} min`;
};
