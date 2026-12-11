import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  accountNumberHint,
  BANK_CONNECTION_STATE_LABEL,
  BANK_PROVIDER_NAME,
  bankFeedLineKey,
  connectionState,
  consentLeft,
  normaliseFeedTransactions,
  providerTransactionsToFeed,
  syncWindow,
  addDays,
} from '@talk2tax/accounting-engine';
import { hasPermission } from '@talk2tax/security';
import { createHash, randomBytes } from 'node:crypto';
import { AuditService } from '../audit/audit.service';
import type { OrgContext } from '../auth/decorators';
import { BankingService } from '../banking/banking.service';
import { todayIso } from '../common/dates';
import { DocumentStoreService } from '../common/document-store.service';
import { DomainError } from '../common/errors';
import { PrismaService } from '../common/prisma.service';
import { AppConfig, CONFIG } from '../config';
import { bankConnections, bankProviderSettings, type BankConnectionDoc } from '../db/collections/bank-providers';
import { withLease } from '../db/counters';
import { SecretBox, secretBoxFor, secretHint } from '../integrations/secret-box';
import { BankProviderError, GoCardlessClient } from './gocardless-client';

type Actor = { id: string };
const PROVIDER = 'GOCARDLESS' as const;
const CONSENT_DAYS = 90;

/**
 * Banks connected through a banking data provider (UX-013). The organisation enters its own
 * provider keys (sealed, never returned), picks its bank, and the account holder gives consent
 * at the bank through the provider's link. Linked accounts are each pointed at one of the
 * organisation's bank accounts, and "Get transactions" pulls booked transactions into that
 * account's bank feed, where the feed's checks, duplicate keys and reconciliation lock apply.
 */
@Injectable()
export class BankProvidersService {
  private readonly box: SecretBox;

  constructor(
    private readonly prisma: PrismaService,
    private readonly store: DocumentStoreService,
    private readonly audit: AuditService,
    private readonly banking: BankingService,
    @Inject(CONFIG) private readonly config: AppConfig,
  ) {
    this.box = secretBoxFor(config);
  }

  private settingsDoc() {
    return this.store.collection(bankProviderSettings).findOne({ provider: PROVIDER });
  }

  private clientFor(secretId: string, secretKey: string) {
    return new GoCardlessClient(this.config.BANK_DATA_API_URL, { secretId, secretKey }, this.config.BANK_DATA_TIMEOUT_SECONDS * 1000);
  }

  private async client() {
    const s = await this.settingsDoc();
    if (!s || !s.enabled) throw new DomainError('PROVIDER_NOT_SET_UP', `Add your ${BANK_PROVIDER_NAME[PROVIDER]} keys first (Banking → Bank connections → Provider)`, HttpStatus.CONFLICT);
    const key = this.box.open(s.secretCipher, s.secretKeyId);
    if (!key) throw new DomainError('PROVIDER_KEY_UNREADABLE', 'The stored provider key cannot be read with this server’s encryption key; enter it again', HttpStatus.CONFLICT);
    return this.clientFor(s.secretId, key);
  }

  private refused(e: unknown): never {
    if (e instanceof BankProviderError) throw new DomainError('PROVIDER_REFUSED', e.message, HttpStatus.BAD_GATEWAY);
    throw e;
  }

  // ------------------------------------------------------------------ provider settings

  async settings(org: OrgContext) {
    const s = await this.settingsDoc();
    return {
      provider: PROVIDER,
      providerName: BANK_PROVIDER_NAME[PROVIDER],
      configured: !!s,
      enabled: s?.enabled ?? false,
      secretId: s?.secretId ?? null,
      secretHint: s?.secretHint ?? null,
      lastCheckedAt: s?.lastCheckedAt?.toISOString() ?? null,
      lastCheckError: s?.lastCheckError ?? null,
      canManageProvider: hasPermission(org.role, 'org.manage'),
      canConnect: hasPermission(org.role, 'banking.manage'),
    };
  }

  /** Saves the keys after the provider accepts them (a token is asked for); a refused key is not saved. */
  async saveSettings(org: OrgContext, actor: Actor, input: { secretId: string; secretKey: string | null; enabled: boolean }) {
    const before = await this.settingsDoc();
    const secretId = input.secretId.trim();
    const secretKey = input.secretKey?.trim() || (before ? this.box.open(before.secretCipher, before.secretKeyId) : null);
    if (!secretKey) throw new DomainError('VALIDATION_FAILED', 'Enter the secret key', HttpStatus.UNPROCESSABLE_ENTITY);
    if (input.enabled) {
      try {
        await this.clientFor(secretId, secretKey).token();
      } catch (e) {
        if (e instanceof BankProviderError) throw new DomainError('PROVIDER_REFUSED', `${e.message}. The keys were not saved.`, HttpStatus.UNPROCESSABLE_ENTITY);
        throw e;
      }
    }
    const sealed = this.box.seal(secretKey);
    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      await this.store
        .collection(bankProviderSettings)
        .updateOne(
          { provider: PROVIDER },
          {
            $set: {
              enabled: input.enabled,
              secretId,
              secretCipher: sealed.cipher,
              secretKeyId: sealed.keyId,
              secretHint: secretHint(secretKey),
              lastCheckedAt: input.enabled ? now : null,
              lastCheckError: null,
              updatedById: actor.id,
              updatedAt: now,
            },
            $setOnInsert: { createdAt: now },
          },
          { upsert: true },
        );
      await this.audit.append(tx, {
        orgId: org.id,
        actorId: actor.id,
        action: before ? 'bank_provider.updated' : 'bank_provider.added',
        entityType: 'organization',
        entityId: org.id,
        data: { provider: PROVIDER, enabled: input.enabled, keyChanged: !!input.secretKey?.trim() },
      });
    });
    return this.settings(org);
  }

  async institutions(org: OrgContext, country?: string) {
    const o = await this.prisma.organization.findUniqueOrThrow({ where: { id: org.id }, select: { countryCode: true } });
    const c = (country ?? o.countryCode).toUpperCase();
    if (!/^[A-Z]{2}$/.test(c)) throw new DomainError('VALIDATION_FAILED', 'A country is 2 letters, like GB');
    try {
      return { country: c, institutions: await (await this.client()).institutions(c) };
    } catch (e) {
      this.refused(e);
    }
  }

  // ------------------------------------------------------------------ connections

  async list(org: OrgContext) {
    const today = todayIso();
    const rows = await this.store.collection(bankConnections).find({}, { sort: { createdAt: -1 }, limit: 200 });
    const ids = [...new Set(rows.flatMap((r) => r.accounts.map((a) => a.accountId).filter((x): x is string => !!x)))];
    const accounts = ids.length ? await this.prisma.account.findMany({ where: { orgId: org.id, id: { in: ids } }, select: { id: true, code: true, name: true } }) : [];
    const byId = new Map(accounts.map((a) => [a.id, a]));
    return rows.map((r) => this.view(r, byId, today));
  }

  private view(r: BankConnectionDoc, accounts: Map<string, { id: string; code: string; name: string }>, today: string) {
    const left = consentLeft(r.consentExpiresOn, today);
    return {
      id: r.id,
      institutionId: r.institutionId,
      institutionName: r.institutionName,
      state: r.state,
      stateLabel: BANK_CONNECTION_STATE_LABEL[r.state],
      link: r.state === 'WAITING_FOR_CONSENT' ? r.link : null,
      reference: r.reference,
      historyDays: r.historyDays,
      consentExpiresOn: r.consentExpiresOn,
      consentDaysLeft: left.days,
      renewSoon: r.state === 'LINKED' && left.renewSoon,
      accounts: r.accounts.map((a) => ({ ...a, account: a.accountId ? (accounts.get(a.accountId) ?? null) : null })),
      lastSyncAt: r.lastSyncAt?.toISOString() ?? null,
      lastSyncResult: r.lastSyncResult,
      createdAt: r.createdAt.toISOString(),
    };
  }

  private async one(org: OrgContext, id: string) {
    const r = await this.store.collection(bankConnections).findOne({ id });
    if (!r) throw new DomainError('NOT_FOUND', 'Bank connection not found', HttpStatus.NOT_FOUND);
    return r;
  }

  private async viewOne(org: OrgContext, id: string) {
    return (await this.list(org)).find((c) => c.id === id)!;
  }

  /** Starts a connection: the provider's consent link for the account holder to open. */
  async connect(org: OrgContext, actor: Actor, input: { institutionId: string; institutionName: string; historyDays: number }) {
    const client = await this.client();
    const reference = `T2T-${randomBytes(8).toString('hex')}`;
    const redirect = `${this.config.APP_URL.replace(/\/$/, '')}/orgs/${org.id}/banking/connections?ref=${reference}`;
    let started;
    try {
      started = await client.startConsent({ institutionId: input.institutionId, historyDays: input.historyDays, validForDays: CONSENT_DAYS, redirect, reference });
    } catch (e) {
      this.refused(e);
    }
    const now = new Date();
    const row = await this.prisma.$transaction(async (tx) => {
      const r = await this.store.collection(bankConnections).insertOne({
        provider: PROVIDER,
        institutionId: input.institutionId,
        institutionName: input.institutionName.trim().slice(0, 300) || input.institutionId,
        requisitionId: started.requisitionId,
        agreementId: started.agreementId,
        reference,
        link: started.link,
        state: connectionState(started.status),
        historyDays: input.historyDays,
        consentExpiresOn: null,
        accounts: [],
        lastSyncAt: null,
        lastSyncResult: null,
        createdById: actor.id,
        createdAt: now,
        updatedAt: now,
      });
      await this.audit.append(tx, {
        orgId: org.id,
        actorId: actor.id,
        action: 'bank_connection.started',
        entityType: 'bank_connection',
        entityId: r.id,
        data: { provider: PROVIDER, institutionId: input.institutionId, reference },
      });
      return r;
    });
    return this.viewOne(org, row.id);
  }

  /** Asks the provider where the consent stands; once linked, reads the accounts it covers. */
  async refresh(org: OrgContext, actor: Actor, id: string) {
    const c = await this.one(org, id);
    const client = await this.client();
    let req;
    const found: { providerAccountId: string; name: string | null; numberHint: string | null; currency: string | null }[] = [];
    try {
      req = await client.requisition(c.requisitionId);
      if (connectionState(req.status) === 'LINKED') {
        for (const a of req.accounts) {
          if (c.accounts.some((x) => x.providerAccountId === a)) continue;
          const d = await client.accountDetails(a);
          found.push({ providerAccountId: a, name: d.name?.slice(0, 300) ?? null, numberHint: accountNumberHint(d.iban), currency: d.currency && /^[A-Z]{3}$/.test(d.currency) ? d.currency : null });
        }
      }
    } catch (e) {
      this.refused(e);
    }
    const state = connectionState(req.status);
    const linkedNow = state === 'LINKED' && c.state !== 'LINKED';
    const consentExpiresOn = c.consentExpiresOn ?? (state === 'LINKED' ? addDays(todayIso(), CONSENT_DAYS) : null);
    await this.prisma.$transaction(async (tx) => {
      await this.store
        .collection(bankConnections)
        .updateOne({ id }, { $set: { state, consentExpiresOn, accounts: [...c.accounts, ...found.map((f) => ({ ...f, accountId: null, lastSyncedTo: null }))], updatedAt: new Date() } });
      if (state !== c.state || found.length)
        await this.audit.append(tx, {
          orgId: org.id,
          actorId: actor.id,
          action: 'bank_connection.refreshed',
          entityType: 'bank_connection',
          entityId: id,
          data: { from: c.state, to: state, newAccounts: found.length, linkedNow },
        });
    });
    return this.viewOne(org, id);
  }

  /** Points a provider account at one of the organisation's bank accounts (or nowhere, with null). */
  async linkAccount(org: OrgContext, actor: Actor, id: string, providerAccountId: string, accountId: string | null) {
    const c = await this.one(org, id);
    const pa = c.accounts.find((a) => a.providerAccountId === providerAccountId);
    if (!pa) throw new DomainError('NOT_FOUND', 'That bank account is not part of this connection', HttpStatus.NOT_FOUND);
    if (accountId) {
      const ours = await this.banking.accountCurrency({ id: org.id, role: org.role, functionalCurrency: org.functionalCurrency }, accountId);
      if (!ours.isActive) throw new DomainError('VALIDATION_FAILED', `${ours.code} ${ours.name} is inactive`, HttpStatus.UNPROCESSABLE_ENTITY);
      if (pa.currency && pa.currency !== ours.currency)
        throw new DomainError('CURRENCY_MISMATCH', `The bank account is in ${pa.currency} and ${ours.code} ${ours.name} is in ${ours.currency}`, HttpStatus.UNPROCESSABLE_ENTITY);
      const all = await this.store.collection(bankConnections).find({}, { limit: 500 });
      const taken = all.some((x) => x.accounts.some((a) => a.accountId === accountId && !(x.id === id && a.providerAccountId === providerAccountId)));
      if (taken) throw new DomainError('ACCOUNT_TAKEN', `${ours.code} ${ours.name} is already fed by another connected bank account`, HttpStatus.CONFLICT);
    }
    await this.prisma.$transaction(async (tx) => {
      await this.store
        .collection(bankConnections)
        .updateOne(
          { id },
          {
            $set: {
              accounts: c.accounts.map((a) => (a.providerAccountId === providerAccountId ? { ...a, accountId, lastSyncedTo: a.accountId === accountId ? a.lastSyncedTo : null } : a)),
              updatedAt: new Date(),
            },
          },
        );
      await this.audit.append(tx, {
        orgId: org.id,
        actorId: actor.id,
        action: 'bank_connection.account_linked',
        entityType: 'bank_connection',
        entityId: id,
        data: { providerAccountId, numberHint: pa.numberHint, accountId, was: pa.accountId },
      });
    });
    return this.viewOne(org, id);
  }

  /** Pulls booked transactions for every linked account into its bank feed. One pull at a time per connection. */
  async sync(org: OrgContext, actor: Actor, id: string) {
    const busy = Symbol('busy');
    const r = await withLease<unknown>(`bank-connection:${id}`, 300, busy, () => this.syncNow(org, actor, id));
    if (r === busy) throw new DomainError('SYNC_RUNNING', 'Transactions are being fetched for this connection already', HttpStatus.CONFLICT);
    return this.viewOne(org, id);
  }

  private async syncNow(org: OrgContext, actor: Actor, id: string) {
    const c = await this.one(org, id);
    if (c.state !== 'LINKED') throw new DomainError('NOT_LINKED', 'The bank has not given consent yet; refresh the connection after the account holder approves it', HttpStatus.CONFLICT);
    const today = todayIso();
    if (c.consentExpiresOn && c.consentExpiresOn < today) throw new DomainError('CONSENT_EXPIRED', 'The consent has expired; connect the bank again', HttpStatus.CONFLICT);
    const targets = c.accounts.filter((a) => a.accountId);
    if (!targets.length) throw new DomainError('NO_ACCOUNTS_LINKED', 'Choose which of your bank accounts each connected account feeds first', HttpStatus.CONFLICT);
    const client = await this.client();
    const totals = { imported: 0, duplicates: 0, rejected: 0, error: null as string | null };
    const accounts = [...c.accounts];
    const bankOrg = { id: org.id, role: org.role, functionalCurrency: org.functionalCurrency };
    for (const a of targets) {
      const ours = await this.banking.accountCurrency(bankOrg, a.accountId!);
      const w = syncWindow(a.lastSyncedTo, today, c.historyDays);
      let booked: unknown[];
      try {
        booked = await client.transactions(a.providerAccountId, w.from, w.to);
      } catch (e) {
        totals.error = e instanceof BankProviderError ? e.message : 'The transactions could not be fetched';
        continue;
      }
      const checked = normaliseFeedTransactions(providerTransactionsToFeed(booked), { currency: ours.currency, today });
      const res = await this.banking.importFedLines(bankOrg, {
        accountId: a.accountId!,
        importedById: actor.id,
        fileName: `${c.institutionName}${a.numberHint ? ` ••${a.numberHint}` : ''}, ${w.from} to ${w.to}`.slice(0, 200),
        fileHash: createHash('sha256').update(JSON.stringify(booked)).digest('hex'),
        lines: checked.lines.map((l) => ({ key: bankFeedLineKey(a.accountId!, l.externalId), date: l.date, description: l.description, reference: l.reference, amount: l.amount })),
        audit: { bankConnectionId: id, provider: PROVIDER, from: w.from, to: w.to },
      });
      totals.imported += res.imported.length;
      totals.duplicates += res.duplicates.length;
      totals.rejected += checked.rejected.length + res.blocked.length;
      const i = accounts.findIndex((x) => x.providerAccountId === a.providerAccountId);
      accounts.splice(i, 1, { ...a, lastSyncedTo: today });
    }
    await this.prisma.$transaction(async (tx) => {
      await this.store.collection(bankConnections).updateOne({ id }, { $set: { accounts, lastSyncAt: new Date(), lastSyncResult: totals, updatedAt: new Date() } });
      await this.audit.append(tx, { orgId: org.id, actorId: actor.id, action: 'bank_connection.synced', entityType: 'bank_connection', entityId: id, data: totals });
    });
    return totals;
  }

  /** Removes the connection here; transactions already fetched stay in the bank feed. */
  async remove(org: OrgContext, actor: Actor, id: string) {
    const c = await this.one(org, id);
    await this.prisma.$transaction(async (tx) => {
      await this.store.collection(bankConnections).deleteOne({ id });
      await this.audit.append(tx, {
        orgId: org.id,
        actorId: actor.id,
        action: 'bank_connection.removed',
        entityType: 'bank_connection',
        entityId: id,
        data: { institutionId: c.institutionId, reference: c.reference, accounts: c.accounts.length },
      });
    });
    return { removed: true };
  }
}
