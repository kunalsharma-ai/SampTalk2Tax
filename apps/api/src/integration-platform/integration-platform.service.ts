import {
  HttpStatus,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  CONNECTORS,
  MAX_SYNC_ATTEMPTS,
  applyMapping,
  classifySyncError,
  connectorFor,
  mappedFingerprint,
  mappingIssues,
  rateLimitWait,
  reconcileSync,
  retryDelaySeconds,
  scopeIssues,
  syncRefusal,
  type ContactField,
  type FieldMapping,
  type SyncEntity,
} from "@talk2tax/accounting-engine";
import type { OrgContext } from "../auth/decorators";
import { AuditService } from "../audit/audit.service";
import { DocumentStoreService } from "../common/document-store.service";
import { DomainError } from "../common/errors";
import { PrismaService } from "../common/prisma.service";
import { AppConfig, CONFIG } from "../config";
import { ContactsService } from "../contacts/contacts.service";
import {
  integrationConnections,
  integrationLinks,
  integrationSyncRuns,
  type IntegrationConnectionDoc,
  type IntegrationSyncRunDoc,
  type SyncAttempt,
} from "../db/collections/integration-platform";
import {
  SecretBox,
  secretBoxFor,
  secretHint,
} from "../integrations/secret-box";
import {
  ProviderError,
  STARTING_MAPPING,
  sandboxFailure,
  sandboxRecords,
  type ProviderRecord,
} from "./sandbox-adapter";

export interface ConnectionInput {
  connector: string;
  name: string;
  mode: "SANDBOX" | "LIVE";
  scopes: string[];
  credential?: string | null;
  requestsPerMinute?: number | null;
}
export interface ConnectionUpdate {
  name?: string;
  scopes?: string[];
  mapping?: FieldMapping[];
  requestsPerMinute?: number;
  enabled?: boolean;
  credential?: string | null;
}
export interface SandboxInput {
  failNext?: "RATE_LIMIT" | "TRANSIENT" | "AUTH" | null;
  edit?: { externalId: string; field: string; value: string } | null;
  remove?: string | null;
  reset?: boolean;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** A run left RUNNING longer than this is treated as abandoned (the server stopped mid-run). */
const STALE_RUN_MS = 10 * 60_000; // not money

/**
 * The integration platform (INTG-001, INTG-038 to INTG-049). Connections to outside systems with
 * sealed credentials and granted scopes; syncs that bring customers and vendors in through a field
 * mapping, retry what can be retried, keep under the provider's rate limit and record every run;
 * and a reconciliation of the provider's records against what was imported.
 */
@Injectable()
export class IntegrationPlatformService {
  private readonly box: SecretBox;

  constructor(
    private readonly store: DocumentStoreService,
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly contacts: ContactsService,
    @Inject(CONFIG) config: AppConfig,
  ) {
    this.box = secretBoxFor(config);
  }

  private invalid(issues: string[], code = "INVALID_CONNECTION"): never {
    throw new DomainError(
      code,
      issues.join("; "),
      HttpStatus.UNPROCESSABLE_ENTITY,
      { issues },
    );
  }

  private async log(
    org: OrgContext,
    actorId: string,
    action: string,
    entityId: string,
    data: Record<string, unknown>,
  ) {
    await this.prisma.$transaction((tx) =>
      this.audit.append(tx, {
        orgId: org.id,
        actorId,
        action,
        entityType: "integration_connection",
        entityId,
        data,
      }),
    );
  }

  connectors() {
    return CONNECTORS.map((c) => ({ ...c, sync: c.entities.length > 0 }));
  }

  private async load(id: string) {
    const c = await this.store.collection(integrationConnections).findById(id);
    if (!c)
      throw new NotFoundException({
        error: "NOT_FOUND",
        message: "Connection not found",
      });
    return c;
  }

  private view(c: IntegrationConnectionDoc, linkCounts?: Map<string, number>) {
    const def = connectorFor(c.connector)!;
    return {
      id: c.id,
      connector: c.connector,
      connectorName: def.name,
      category: def.category,
      auth: def.auth,
      entities: def.entities,
      availableScopes: def.scopes,
      providerLimit: def.requestsPerMinute,
      name: c.name,
      mode: c.mode,
      scopes: c.scopes,
      credential: c.credential
        ? {
            hint: c.credential.hint,
            readable: this.box.canOpen(c.credential.keyId),
          }
        : null,
      mapping: c.mapping,
      requestsPerMinute: c.requestsPerMinute,
      enabled: c.enabled,
      status: c.status,
      lastError: c.lastError,
      lastSyncAt: c.lastSyncAt,
      sandbox: c.mode === "SANDBOX" ? c.sandbox : null,
      linkedRecords: linkCounts?.get(c.id) ?? 0,
      liveSync: c.mode === "LIVE" ? "PENDING" : "SANDBOX",
    };
  }

  async list() {
    const all = await this.store
      .collection(integrationConnections)
      .find({}, { sort: { createdAt: 1 } });
    const counts = new Map<string, number>();
    for (const c of all)
      counts.set(
        c.id,
        await this.store
          .collection(integrationLinks)
          .count({ connectionId: c.id }),
      );
    return all.map((c) => this.view(c, counts));
  }

  async get(id: string) {
    const c = await this.load(id);
    const runs = await this.store
      .collection(integrationSyncRuns)
      .find({ connectionId: id }, { sort: { startedAt: -1 }, limit: 25 });
    const linked = await this.store
      .collection(integrationLinks)
      .count({ connectionId: id });
    return {
      ...this.view(c, new Map([[id, linked]])),
      runs: runs.map((r) => this.runView(r)),
    };
  }

  private runView(r: IntegrationSyncRunDoc) {
    return {
      id: r.id,
      entity: r.entity,
      status: r.status,
      attempts: r.attempts,
      counts: r.counts,
      errors: r.errors,
      startedAt: r.startedAt,
      finishedAt: r.finishedAt,
    };
  }

  private seal(secret: string | null | undefined) {
    const s = secret?.trim();
    if (!s) return null;
    if (s.length < 8) this.invalid(["The key or token is too short"]);
    return { ...this.box.seal(s), hint: secretHint(s) };
  }

  private rpmIssues(
    def: { requestsPerMinute: number; name: string },
    rpm: number,
  ) {
    return Number.isInteger(rpm) && rpm >= 1 && rpm <= def.requestsPerMinute
      ? []
      : [
          `Requests a minute must be a whole number from 1 to ${def.requestsPerMinute}, ${def.name}'s limit`,
        ];
  }

  async create(org: OrgContext, actorId: string, input: ConnectionInput) {
    const def = connectorFor(input.connector);
    if (!def) this.invalid(["Choose a connector from the catalogue"]);
    const rpm = input.requestsPerMinute ?? def.requestsPerMinute;
    const issues = [
      ...scopeIssues(def, input.scopes),
      ...this.rpmIssues(def, rpm),
    ];
    if (!input.name.trim()) issues.push("Name the connection");
    if (input.mode === "LIVE" && !input.credential?.trim())
      issues.push(
        def.auth === "OAUTH2"
          ? "Paste the access token the provider issued"
          : "Enter the provider's API key",
      );
    if (issues.length) this.invalid(issues);
    const dup = await this.store
      .collection(integrationConnections)
      .findOne({ connector: def.key, name: input.name.trim() });
    if (dup)
      this.invalid(
        [`A ${def.name} connection named ${input.name.trim()} exists`],
        "CONNECTION_EXISTS",
      );
    const now = new Date();
    const c = await this.store.collection(integrationConnections).insertOne({
      connector: def.key,
      name: input.name.trim(),
      mode: input.mode,
      scopes: input.scopes,
      credential: input.mode === "LIVE" ? this.seal(input.credential) : null,
      mapping: STARTING_MAPPING.map((m) => ({ ...m })),
      requestsPerMinute: rpm,
      enabled: true,
      status: "READY",
      lastError: null,
      lastSyncAt: null,
      sandbox:
        input.mode === "SANDBOX"
          ? { failNext: null, edits: [], removed: [] }
          : null,
      createdById: actorId,
      createdAt: now,
      updatedAt: now,
    });
    await this.log(org, actorId, "integration_connection.created", c.id, {
      connector: def.key,
      mode: input.mode,
      scopes: input.scopes,
      credentialHint: c.credential?.hint ?? null,
    });
    return this.get(c.id);
  }

  async update(
    org: OrgContext,
    actorId: string,
    id: string,
    input: ConnectionUpdate,
  ) {
    const c = await this.load(id);
    const def = connectorFor(c.connector)!;
    const issues: string[] = [];
    if (input.scopes) issues.push(...scopeIssues(def, input.scopes));
    if (input.mapping) issues.push(...mappingIssues(input.mapping));
    if (input.requestsPerMinute != null)
      issues.push(...this.rpmIssues(def, input.requestsPerMinute));
    if (input.name !== undefined && !input.name.trim())
      issues.push("Name the connection");
    if (input.credential?.trim() && c.mode !== "LIVE")
      issues.push("A sandbox connection takes no credentials");
    if (issues.length) this.invalid(issues);
    const set: Partial<IntegrationConnectionDoc> = { updatedAt: new Date() };
    if (input.name !== undefined) set.name = input.name.trim();
    if (input.scopes) set.scopes = input.scopes;
    if (input.mapping) set.mapping = input.mapping;
    if (input.requestsPerMinute != null)
      set.requestsPerMinute = input.requestsPerMinute;
    if (input.enabled !== undefined) set.enabled = input.enabled;
    const sealed = this.seal(input.credential);
    if (sealed)
      Object.assign(set, {
        credential: sealed,
        status: "READY",
        lastError: null,
      });
    await this.store
      .collection(integrationConnections)
      .updateOne({ id }, { $set: set });
    await this.log(org, actorId, "integration_connection.updated", id, {
      changed: Object.keys(set).filter(
        (k) => k !== "updatedAt" && k !== "credential",
      ),
      credentialChanged: !!sealed,
      credentialHint: sealed?.hint ?? null,
    });
    return this.get(id);
  }

  async remove(org: OrgContext, actorId: string, id: string) {
    const c = await this.load(id);
    await this.store
      .collection(integrationLinks)
      .deleteMany({ connectionId: id });
    await this.store
      .collection(integrationSyncRuns)
      .deleteMany({ connectionId: id });
    await this.store.collection(integrationConnections).deleteOne({ id });
    await this.log(org, actorId, "integration_connection.removed", id, {
      connector: c.connector,
      name: c.name,
    });
    return { removed: true };
  }

  async sandbox(
    org: OrgContext,
    actorId: string,
    id: string,
    input: SandboxInput,
  ) {
    const c = await this.load(id);
    if (c.mode !== "SANDBOX" || !c.sandbox)
      this.invalid(
        ["Only a sandbox connection has sandbox tools"],
        "NOT_SANDBOX",
      );
    const s = structuredClone(c.sandbox);
    if (input.reset)
      Object.assign(s, { failNext: null, edits: [], removed: [] });
    if (input.failNext !== undefined) s.failNext = input.failNext;
    if (input.edit) {
      const known = [
        ...sandboxRecords(
          { connector: c.connector, sandbox: null },
          "CUSTOMER",
        ),
        ...sandboxRecords({ connector: c.connector, sandbox: null }, "VENDOR"),
      ];
      if (!known.some((r) => r.id === input.edit!.externalId))
        this.invalid(["The sandbox has no record with that id"]);
      s.edits = [
        ...s.edits.filter(
          (e) =>
            !(
              e.externalId === input.edit!.externalId &&
              e.field === input.edit!.field
            ),
        ),
        input.edit,
      ];
    }
    if (input.remove && !s.removed.includes(input.remove))
      s.removed.push(input.remove);
    await this.store
      .collection(integrationConnections)
      .updateOne({ id }, { $set: { sandbox: s, updatedAt: new Date() } });
    await this.log(org, actorId, "integration_connection.sandbox_changed", id, {
      ...input,
    });
    return this.get(id);
  }

  /** One call to the provider for a page of records: the sandbox adapter, or refused for a live one. */
  private async fetch(
    c: IntegrationConnectionDoc,
    entity: SyncEntity,
    simulate: boolean,
  ): Promise<ProviderRecord[]> {
    if (c.mode === "LIVE") {
      throw new DomainError(
        "LIVE_SYNC_PENDING",
        `Live sync with ${connectorFor(c.connector)!.name} is not available yet: the credentials are stored, and the sandbox shows how the sync will work.`,
        HttpStatus.CONFLICT,
      );
    }
    if (simulate && c.sandbox?.failNext) {
      const kind = c.sandbox.failNext;
      // A simulated failure happens once, like a real outage.
      await this.store
        .collection(integrationConnections)
        .updateOne({ id: c.id }, { $set: { "sandbox.failNext": null } });
      c.sandbox.failNext = null;
      sandboxFailure(kind);
    }
    return sandboxRecords(c, entity);
  }

  private contactFingerprint(x: Partial<Record<ContactField, string | null>>) {
    return mappedFingerprint(x);
  }

  private async contactValues(orgId: string, ids: string[]) {
    const rows = ids.length
      ? await this.prisma.contact.findMany({
          where: { orgId, id: { in: ids } },
        })
      : [];
    return new Map(
      rows.map((r) => [
        r.id,
        {
          active: r.isActive,
          values: {
            name: r.name,
            email: r.email,
            phone: r.phone,
            taxId: r.taxId,
            address: r.address,
            city: r.city,
            pincode: r.pincode,
            countryCode: r.countryCode,
          } as Partial<Record<ContactField, string | null>>,
        },
      ]),
    );
  }

  /** Values a contact keeps for fields the mapping covers: unmapped fields are left out of the fingerprint. */
  private only(
    values: Partial<Record<ContactField, string | null>>,
    mapping: readonly FieldMapping[],
  ) {
    const out: Partial<Record<ContactField, string | null>> = {};
    for (const m of mapping) out[m.to] = values[m.to] ?? null;
    return out;
  }

  async sync(org: OrgContext, actorId: string, id: string, entity: SyncEntity) {
    const c = await this.load(id);
    const def = connectorFor(c.connector)!;
    if (!c.enabled)
      throw new DomainError(
        "CONNECTION_OFF",
        "Switch the connection on to sync it",
        HttpStatus.CONFLICT,
      );
    const refusal = syncRefusal(def, c.scopes, entity);
    if (refusal)
      throw new DomainError("SCOPE_MISSING", refusal, HttpStatus.FORBIDDEN);
    const runs = this.store.collection(integrationSyncRuns);
    const now = new Date();
    const running = await runs.findOne({
      connectionId: id,
      status: "RUNNING",
      startedAt: { $gt: new Date(now.getTime() - STALE_RUN_MS) },
    });
    if (running)
      throw new DomainError(
        "SYNC_RUNNING",
        "A sync of this connection is running",
        HttpStatus.CONFLICT,
      );
    const recent = await runs.find({
      connectionId: id,
      startedAt: { $gt: new Date(now.getTime() - 60_000) },
    });
    const calls = recent.flatMap((r) => r.attempts.map((a) => a.at));
    const wait = rateLimitWait(calls, c.requestsPerMinute, now);
    if (wait > 0)
      throw new DomainError(
        "SYNC_RATE_LIMITED",
        `This connection keeps under ${c.requestsPerMinute} requests a minute: try again in ${wait} seconds`,
        HttpStatus.TOO_MANY_REQUESTS,
        { retryAfterSeconds: wait },
      );
    if (c.mode === "LIVE") await this.fetch(c, entity, false);

    const run = await runs.insertOne({
      connectionId: id,
      entity,
      status: "RUNNING",
      attempts: [],
      counts: {
        read: 0,
        created: 0,
        matched: 0,
        updated: 0,
        unchanged: 0,
        failed: 0,
      },
      errors: [],
      startedAt: now,
      finishedAt: null,
      triggeredById: actorId,
    });
    const attempts: SyncAttempt[] = [];
    let records: ProviderRecord[] | null = null;
    let fatal: { kind: string; message: string } | null = null;
    for (
      let attempt = 1;
      attempt <= MAX_SYNC_ATTEMPTS && !records && !fatal;
      attempt++
    ) {
      const at = new Date();
      try {
        records = await this.fetch(c, entity, true);
        attempts.push({
          at,
          outcome: "OK",
          errorKind: null,
          message: null,
          waitSeconds: null,
        });
      } catch (e) {
        if (!(e instanceof ProviderError)) throw e;
        const k = classifySyncError({ status: e.status });
        const last = !k.retry || attempt === MAX_SYNC_ATTEMPTS;
        const waitSeconds = last
          ? null
          : retryDelaySeconds(attempt, e.retryAfterSeconds);
        attempts.push({
          at,
          outcome: "FAILED",
          errorKind: k.kind,
          message: `${e.message}. ${k.advice}`,
          waitSeconds,
        });
        if (last)
          fatal = { kind: k.kind, message: `${e.message}. ${k.advice}` };
        else await sleep(waitSeconds! * 1000); // not money
      }
    }

    const counts = {
      read: 0,
      created: 0,
      matched: 0,
      updated: 0,
      unchanged: 0,
      failed: 0,
    };
    const errors: IntegrationSyncRunDoc["errors"] = [];
    if (records) {
      const mapping = c.mapping as FieldMapping[];
      const links = this.store.collection(integrationLinks);
      const existing = new Map(
        (await links.find({ connectionId: id, entity })).map((l) => [
          l.externalId,
          l,
        ]),
      );
      const known = await this.contactValues(
        org.id,
        [...existing.values()].map((l) => l.internalId),
      );
      const role =
        entity === "CUSTOMER" ? { isCustomer: true } : { isVendor: true };
      const sameName = new Map(
        (
          await this.prisma.contact.findMany({
            where: { orgId: org.id, isActive: true, ...role },
          })
        ).map((x) => [x.name.trim().toLowerCase(), x.id]),
      );
      for (const r of records) {
        counts.read++;
        const values = applyMapping(r, mapping);
        const fp = mappedFingerprint(values);
        if (!values.name) {
          counts.failed++;
          errors.push({
            externalId: r.id,
            kind: "VALIDATION",
            message: "The record has no value for the field mapped to the name",
          });
          continue;
        }
        const link = existing.get(r.id);
        try {
          const input = {
            name: values.name,
            email: values.email ?? null,
            phone: values.phone ?? null,
            taxId: values.taxId ?? null,
            address: values.address ?? null,
            city: values.city ?? null,
            pincode: values.pincode ?? null,
            countryCode: values.countryCode ?? null,
          };
          const mappedOnly = Object.fromEntries(
            Object.entries(input).filter(([k]) =>
              mapping.some((m) => m.to === k),
            ),
          );
          let internalId: string;
          if (link && known.get(link.internalId)?.active) {
            if (link.fingerprint === fp) {
              counts.unchanged++;
              continue;
            }
            await this.contacts.update(
              org,
              { id: actorId },
              link.internalId,
              mappedOnly,
            );
            internalId = link.internalId;
            counts.updated++;
          } else {
            const match = sameName.get(values.name.trim().toLowerCase());
            if (match) {
              // Matched by name: fill what is empty here from the provider, never overwrite.
              const have = (await this.contactValues(org.id, [match])).get(
                match,
              )!.values;
              const fill = Object.fromEntries(
                Object.entries(mappedOnly).filter(
                  ([k, v]) =>
                    k !== "name" && v != null && !have[k as ContactField],
                ),
              );
              if (Object.keys(fill).length)
                await this.contacts.update(org, { id: actorId }, match, fill);
              internalId = match;
              counts.matched++;
            } else {
              internalId = (
                await this.contacts.create(
                  org,
                  { id: actorId },
                  { ...input, ...role },
                )
              ).id;
              counts.created++;
            }
          }
          const after = (await this.contactValues(org.id, [internalId])).get(
            internalId,
          )!;
          await links.updateOne(
            { connectionId: id, entity, externalId: r.id },
            {
              $set: {
                internalId,
                fingerprint: fp,
                internalFingerprint: this.contactFingerprint(
                  this.only(after.values, mapping),
                ),
                syncedAt: new Date(),
              },
            },
            { upsert: true },
          );
        } catch (e) {
          counts.failed++;
          const message = e instanceof Error ? e.message : String(e);
          errors.push({
            externalId: r.id,
            kind: "VALIDATION",
            message: message.slice(0, 300),
          });
        }
      }
    }
    const status: IntegrationSyncRunDoc["status"] = fatal
      ? "FAILED"
      : counts.failed
        ? "PARTIAL"
        : "SUCCEEDED";
    if (fatal)
      errors.push({
        externalId: null,
        kind: fatal.kind,
        message: fatal.message,
      });
    const finishedAt = new Date();
    await runs.updateOne(
      { id: run.id },
      {
        $set: {
          status,
          attempts,
          counts,
          errors: errors.slice(0, 200),
          finishedAt,
        },
      },
    );
    await this.store.collection(integrationConnections).updateOne(
      { id },
      {
        $set: fatal
          ? {
              status: "NEEDS_ATTENTION",
              lastError: {
                kind: fatal.kind,
                message: fatal.message,
                at: finishedAt,
              },
              updatedAt: finishedAt,
            }
          : {
              status: "READY",
              lastError: null,
              lastSyncAt: finishedAt,
              updatedAt: finishedAt,
            },
      },
    );
    await this.log(org, actorId, "integration_connection.synced", id, {
      entity,
      status,
      counts,
      attempts: attempts.length,
    });
    const saved = await runs.findById(run.id);
    return this.runView(saved!);
  }

  async runs(id: string) {
    await this.load(id);
    const rows = await this.store
      .collection(integrationSyncRuns)
      .find({ connectionId: id }, { sort: { startedAt: -1 }, limit: 100 });
    return rows.map((r) => this.runView(r));
  }

  async reconciliation(org: OrgContext, id: string, entity: SyncEntity) {
    const c = await this.load(id);
    const def = connectorFor(c.connector)!;
    const refusal = syncRefusal(def, c.scopes, entity);
    if (refusal)
      throw new DomainError("SCOPE_MISSING", refusal, HttpStatus.FORBIDDEN);
    const mapping = c.mapping as FieldMapping[];
    const records = await this.fetch(c, entity, false);
    const links = await this.store
      .collection(integrationLinks)
      .find({ connectionId: id, entity });
    const known = await this.contactValues(
      org.id,
      links.map((l) => l.internalId),
    );
    const ext = records.map((r) => ({
      externalId: r.id,
      fingerprint: mappedFingerprint(applyMapping(r, mapping)),
      values: applyMapping(r, mapping),
    }));
    const rows = reconcileSync(
      ext,
      links,
      [...known.entries()].map(([kid, v]) => ({
        id: kid,
        active: v.active,
        fingerprint: mappedFingerprint(this.only(v.values, mapping)),
      })),
    );
    const byExt = new Map(ext.map((e) => [e.externalId, e]));
    const summary: Record<string, number> = {};
    for (const r of rows) summary[r.state] = (summary[r.state] ?? 0) + 1;
    return {
      entity,
      summary,
      rows: rows.map((r) => ({
        ...r,
        providerName: byExt.get(r.externalId)?.values.name ?? null,
        name: r.internalId
          ? (known.get(r.internalId)?.values.name ?? null)
          : null,
      })),
    };
  }
}
