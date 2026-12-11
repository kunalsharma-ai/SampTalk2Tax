import { addDays } from '@talk2tax/accounting-engine';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startBankDataStandIn, type BankDataStandIn } from '../../../test-support/bank-data-stand-in.mjs';
import { bootApp, createOrg, Ctx, registerUser, TestUser, today } from './helpers';

/**
 * UX-013 banks connected through a banking data provider, against the real API and database with
 * the real GoCardless client code talking to the local stand-in: sealed provider keys (checked
 * before saving), the bank list, consent, linking provider accounts to the organisation's bank
 * accounts, fetching transactions into the bank feed without duplicates, permissions, tenant
 * isolation and the audit trail.
 */
let ctx: Ctx;
let bank: BankDataStandIn;
let owner: TestUser;
let accountant: TestUser;
let viewer: TestUser;
let outsider: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
let other: Awaited<ReturnType<typeof createOrg>>;
let gbpBank: string;
let connectionId: string;

const P = (p = '') => `${org.base}/banking/providers${p}`;
const keys = () => ({ secretId: bank.keys.secretId, secretKey: bank.keys.secretKey, enabled: true });
const lines = async () =>
  (await ctx.http().get(`${org.base}/banking/accounts/${gbpBank}/lines`).set(owner.auth).expect(200)).body.lines as { description: string; amount: string; reference: string | null; date: string }[];

beforeAll(async () => {
  bank = await startBankDataStandIn(0);
  ctx = await bootApp({ BANK_DATA_API_URL: bank.url });
  owner = await registerUser(ctx, 'Connect Owner');
  accountant = await registerUser(ctx, 'Connect Accountant');
  viewer = await registerUser(ctx, 'Connect Viewer');
  outsider = await registerUser(ctx, 'Connect Outsider');
  org = await createOrg(ctx, owner, { name: 'Connected Traders Ltd', countryCode: 'GB', functionalCurrency: 'GBP', fiscalYearStartMonth: 4 });
  other = await createOrg(ctx, outsider, { name: 'Other Connected Ltd', countryCode: 'GB', functionalCurrency: 'GBP', fiscalYearStartMonth: 4 });
  for (const [u, role] of [
    [accountant, 'ACCOUNTANT'],
    [viewer, 'VIEWER'],
  ] as const)
    await ctx.http().post(`${org.base}/members`).set(owner.auth).send({ email: u.email, role }).expect(201);
  const accounts = (await ctx.http().get(`${org.base}/banking/accounts`).set(owner.auth).expect(200)).body as { id: string }[];
  gbpBank = accounts[0].id;
});
afterAll(async () => {
  await ctx?.app.close();
  await bank?.close();
});

describe('provider keys', () => {
  it('start unset, and nothing can be connected without them', async () => {
    const s = (await ctx.http().get(P('/settings')).set(viewer.auth).expect(200)).body;
    expect(s).toMatchObject({ provider: 'GOCARDLESS', configured: false, enabled: false, secretHint: null, canManageProvider: false, canConnect: false });
    expect((await ctx.http().get(P('/institutions')).set(owner.auth).expect(409)).body.error).toBe('PROVIDER_NOT_SET_UP');
  });

  it('are entered by owners only, checked with the provider first, sealed and never returned', async () => {
    await ctx.http().put(P('/settings')).set(accountant.auth).send(keys()).expect(403);
    const bad = await ctx
      .http()
      .put(P('/settings'))
      .set(owner.auth)
      .send({ ...keys(), secretKey: 'wrong-secret-key-0000' })
      .expect(422);
    expect(bad.body.message).toContain('No active account found');
    expect((await ctx.http().get(P('/settings')).set(owner.auth).expect(200)).body.configured).toBe(false);
    const s = (await ctx.http().put(P('/settings')).set(owner.auth).send(keys()).expect(200)).body;
    expect(s).toMatchObject({ configured: true, enabled: true, secretId: bank.keys.secretId, canManageProvider: true, canConnect: true });
    expect(s.secretHint).toMatch(/0001$/);
    expect(JSON.stringify(s)).not.toContain(bank.keys.secretKey);
    const stored = await ctx.db.collection('bank_provider_settings').findOne({ orgId: org.orgId });
    expect(JSON.stringify(stored)).not.toContain(bank.keys.secretKey);
    // Saving again without a new key keeps the sealed one.
    await ctx.http().put(P('/settings')).set(owner.auth).send({ secretId: bank.keys.secretId, enabled: true }).expect(200);
    await ctx.http().put(P('/settings')).set(owner.auth).send({ secretId: 'x' }).expect(400);
  });
});

describe('connecting a bank', () => {
  it('lists the banks of the organisation’s country, or another one', async () => {
    await ctx.http().get(P('/institutions')).set(viewer.auth).expect(403);
    const gb = (await ctx.http().get(P('/institutions')).set(accountant.auth).expect(200)).body;
    expect(gb.country).toBe('GB');
    expect(gb.institutions.map((i: { id: string }) => i.id)).toEqual(['STANDIN_BANK_GB', 'STANDIN_BUILDING_SOCIETY_GB']);
    expect(gb.institutions[0]).toMatchObject({ name: 'Stand-in Bank', historyDays: 540, logo: 'https://example.com/logo.png' });
    expect(gb.institutions[1].logo).toBeNull();
    expect((await ctx.http().get(P('/institutions?country=in')).set(accountant.auth).expect(200)).body.institutions).toHaveLength(1);
    await ctx.http().get(P('/institutions?country=GBR')).set(accountant.auth).expect(400);
    await ctx.http().get(P('/institutions?country=GB&country=IN')).set(accountant.auth).expect(400);
  });

  it('starts a consent and gives the link for the account holder', async () => {
    await ctx.http().post(P('/connections')).set(viewer.auth).send({ institutionId: 'STANDIN_BANK_GB', institutionName: 'Stand-in Bank', historyDays: 365 }).expect(403);
    await ctx.http().post(P('/connections')).set(accountant.auth).send({ institutionId: 'STANDIN_BANK_GB', historyDays: 900 }).expect(400);
    await ctx.http().post(P('/connections')).set(accountant.auth).send({ institutionId: '../etc', historyDays: 90 }).expect(400);
    const refused = await ctx.http().post(P('/connections')).set(accountant.auth).send({ institutionId: 'NO_SUCH_BANK', historyDays: 90 }).expect(502);
    expect(refused.body.error).toBe('PROVIDER_REFUSED');
    const c = (await ctx.http().post(P('/connections')).set(accountant.auth).send({ institutionId: 'STANDIN_BANK_GB', institutionName: 'Stand-in Bank', historyDays: 365 }).expect(201)).body;
    connectionId = c.id;
    expect(c).toMatchObject({ institutionName: 'Stand-in Bank', state: 'WAITING_FOR_CONSENT', historyDays: 365, consentExpiresOn: null, accounts: [] });
    expect(c.link).toBe(`${bank.url}/consent/${[...bank.requisitions.keys()][0]}`);
    expect(c.reference).toMatch(/^T2T-[0-9a-f]{16}$/);
    const req = [...bank.requisitions.values()][0];
    expect(req.redirect).toContain(`/orgs/${org.orgId}/banking/connections?ref=${c.reference}`);
    const agreement = bank.agreements.get(req.agreement);
    expect(agreement).toMatchObject({ max_historical_days: 365, access_valid_for_days: 90, access_scope: ['balances', 'details', 'transactions'] });
  });

  it('cannot fetch transactions before consent', async () => {
    expect(
      (
        await ctx
          .http()
          .post(P(`/connections/${connectionId}/sync`))
          .set(accountant.auth)
          .expect(409)
      ).body.error,
    ).toBe('NOT_LINKED');
    const still = (
      await ctx
        .http()
        .post(P(`/connections/${connectionId}/refresh`))
        .set(accountant.auth)
        .expect(200)
    ).body;
    expect(still.state).toBe('WAITING_FOR_CONSENT');
  });

  it('reads the accounts once the account holder consents, showing only the last digits', async () => {
    bank.approve([...bank.requisitions.keys()][0]);
    const c = (
      await ctx
        .http()
        .post(P(`/connections/${connectionId}/refresh`))
        .set(accountant.auth)
        .expect(200)
    ).body;
    expect(c.state).toBe('LINKED');
    expect(c.link).toBeNull();
    expect(c.consentDaysLeft).toBe(90);
    expect(c.renewSoon).toBe(false);
    expect(c.accounts).toEqual([
      { providerAccountId: 'acc-gbp-1', name: 'Business Current Account', numberHint: '5555', currency: 'GBP', accountId: null, lastSyncedTo: null, account: null },
      { providerAccountId: 'acc-eur-1', name: 'Euro Account', numberHint: '3000', currency: 'EUR', accountId: null, lastSyncedTo: null, account: null },
    ]);
    expect(JSON.stringify(c)).not.toContain('GB33BUKB20201555555555');
    // Refreshing again does not add the accounts twice.
    expect(
      (
        await ctx
          .http()
          .post(P(`/connections/${connectionId}/refresh`))
          .set(accountant.auth)
          .expect(200)
      ).body.accounts,
    ).toHaveLength(2);
  });

  it('points each connected account at one of the organisation’s bank accounts, in the same currency', async () => {
    const link = (providerAccountId: string, accountId: string | null) =>
      ctx
        .http()
        .put(P(`/connections/${connectionId}/accounts`))
        .set(accountant.auth)
        .send({ providerAccountId, accountId });
    expect(
      (
        await ctx
          .http()
          .post(P(`/connections/${connectionId}/sync`))
          .set(accountant.auth)
          .expect(409)
      ).body.error,
    ).toBe('NO_ACCOUNTS_LINKED');
    expect((await link('acc-eur-1', gbpBank).expect(422)).body.error).toBe('CURRENCY_MISMATCH');
    await link('nope', gbpBank).expect(404);
    await ctx
      .http()
      .put(P(`/connections/${connectionId}/accounts`))
      .set(viewer.auth)
      .send({ providerAccountId: 'acc-gbp-1', accountId: gbpBank })
      .expect(403);
    const c = (await link('acc-gbp-1', gbpBank).expect(200)).body;
    expect(c.accounts[0].accountId).toBe(gbpBank);
    expect(c.accounts[0].account.id).toBe(gbpBank);
  });

  it('fetches booked transactions into the bank feed, and only new ones the next time', async () => {
    const before = (await lines()).length;
    const c = (
      await ctx
        .http()
        .post(P(`/connections/${connectionId}/sync`))
        .set(accountant.auth)
        .expect(200)
    ).body;
    expect(c.lastSyncResult).toEqual({ imported: 3, duplicates: 0, rejected: 0, error: null });
    expect(c.accounts[0].lastSyncedTo).toBeTruthy();
    const got = await lines();
    expect(got.length).toBe(before + 3);
    const byAmount = Object.fromEntries(got.map((l) => [l.amount, l]));
    expect(byAmount['-120.50']).toMatchObject({ description: 'Office Supplies Ltd: Invoice OS-77', reference: 'E2E-1001' });
    expect(byAmount['2400.00'].description).toBe('Acme Customer plc: INV-0042');
    expect(byAmount['-15.00'].description).toBe('Monthly account fee');
    // The first pull asked for the whole history consented to.
    const first = bank.requests.filter((r) => r.path.startsWith('/accounts/acc-gbp-1/transactions/'));
    expect(first[0].path).toContain(`date_from=${addDays(today(), -365)}`);
    // A new transaction arrives; pulling again brings only it.
    bank.accounts
      .get('acc-gbp-1')!
      .booked.push({ transactionId: 'tx-1004', bookingDate: bank.daysAgo(0), transactionAmount: { amount: '-42.00', currency: 'GBP' }, creditorName: 'Cloud Hosting Ltd' });
    const again = (
      await ctx
        .http()
        .post(P(`/connections/${connectionId}/sync`))
        .set(accountant.auth)
        .expect(200)
    ).body;
    expect(again.lastSyncResult.imported).toBe(1);
    expect(again.lastSyncResult.duplicates).toBeGreaterThanOrEqual(0);
    expect((await lines()).length).toBe(before + 4);
    const second = bank.requests.filter((r) => r.path.startsWith('/accounts/acc-gbp-1/transactions/'));
    expect(second[1].path).not.toContain(`date_from=${addDays(today(), -365)}`);
  });

  it('refuses a bank account another connection already feeds', async () => {
    const c2 = (
      await ctx.http().post(P('/connections')).set(accountant.auth).send({ institutionId: 'STANDIN_BUILDING_SOCIETY_GB', institutionName: 'Stand-in Building Society', historyDays: 90 }).expect(201)
    ).body;
    bank.approve([...bank.requisitions.keys()][1]);
    await ctx
      .http()
      .post(P(`/connections/${c2.id}/refresh`))
      .set(accountant.auth)
      .expect(200);
    const r = await ctx
      .http()
      .put(P(`/connections/${c2.id}/accounts`))
      .set(accountant.auth)
      .send({ providerAccountId: 'acc-gbp-1', accountId: gbpBank })
      .expect(409);
    expect(r.body.error).toBe('ACCOUNT_TAKEN');
    await ctx
      .http()
      .delete(P(`/connections/${c2.id}`))
      .set(viewer.auth)
      .expect(403);
    await ctx
      .http()
      .delete(P(`/connections/${c2.id}`))
      .set(accountant.auth)
      .expect(200);
  });

  it('is invisible to other organisations', async () => {
    const theirs = `${other.base}/banking/providers`;
    expect((await ctx.http().get(`${theirs}/connections`).set(outsider.auth).expect(200)).body).toEqual([]);
    expect((await ctx.http().get(`${theirs}/settings`).set(outsider.auth).expect(200)).body.configured).toBe(false);
    await ctx.http().post(`${theirs}/connections/${connectionId}/sync`).set(outsider.auth).expect(404);
    await ctx.http().get(P('/connections')).set(outsider.auth).expect(404);
  });

  it('lists connections for anyone who can see banking, and records every step in the audit trail', async () => {
    const list = (await ctx.http().get(P('/connections')).set(viewer.auth).expect(200)).body;
    expect(list).toHaveLength(1);
    expect(list[0].lastSyncResult.imported).toBe(1);
    const audit = await ctx.db
      .collection('audit_events')
      .find({ orgId: org.orgId, action: { $regex: '^bank_(provider|connection)\\.' } })
      .toArray();
    const actions = audit.map((a) => a.action as string);
    for (const a of [
      'bank_provider.added',
      'bank_provider.updated',
      'bank_connection.started',
      'bank_connection.refreshed',
      'bank_connection.account_linked',
      'bank_connection.synced',
      'bank_connection.removed',
    ])
      expect(actions).toContain(a);
    expect(JSON.stringify(audit)).not.toContain(bank.keys.secretKey);
  });
});
