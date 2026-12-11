import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addDays, DEMO_PROFILE_KEYS } from '@talk2tax/accounting-engine';
import { bootApp, createOrg, Ctx, registerUser, TestUser, today } from './helpers';

/**
 * DEMO-001 to DEMO-021 against the real API and database: each of the six made-up companies is
 * built through the ordinary services into an organisation the person owns, flagged isDemo and
 * named "(SYNTHETIC DATA)", with balanced books, open and settled documents, projects,
 * departments, payroll (India), a matched bank statement, tax set-up, a submitted budget and
 * the CFO's recommendations. Every name says synthetic; one person has at most three; other
 * people cannot read it; a real organisation has no demo summary.
 */
const T = today();
let ctx: Ctx;
let owner: TestUser;
let outsider: TestUser;
const built: Record<string, { organisation: { id: string; name: string }; status: string; counts: Record<string, number>; failure: string | null }> = {};

const create = async (user: TestUser, profile: string, status = 201) => (await ctx.http().post('/v1/demo-organisations').set(user.auth).send({ profile }).expect(status)).body;
const base = (profile: string) => `/v1/orgs/${built[profile]!.organisation.id}`;

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, 'Demo Explorer');
  outsider = await registerUser(ctx, 'Demo Outsider');
}, 120_000);
afterAll(async () => ctx?.app.close());

describe('demonstration profiles', () => {
  it('lists the six made-up companies to anyone signed in', async () => {
    const r = (await ctx.http().get('/v1/demo-organisations/profiles').set(outsider.auth).expect(200)).body;
    expect(r.perPerson).toBe(3);
    expect(r.profiles.map((p: { key: string }) => p.key)).toEqual([...DEMO_PROFILE_KEYS]);
    expect(r.profiles.map((p: { title: string }) => p.title)).toEqual([
      'Indian consulting SME',
      'US professional services company',
      'UK trading business',
      'UAE multinational subsidiary',
      'Global manufacturing group',
      'Market research agency',
    ]);
    expect(r.profiles.every((p: { orgName: string }) => p.orgName.endsWith('(SYNTHETIC DATA)'))).toBe(true);
    await ctx.http().get('/v1/demo-organisations/profiles').expect(401);
  });

  it('refuses an unknown profile', async () => {
    const r = await create(owner, 'REAL_COMPANY', 400);
    expect(r.error).toBe('VALIDATION_FAILED');
  });
});

describe('building demonstration organisations', () => {
  it('builds the UK trading business with VAT, stock and cost of sales', async () => {
    const r = await create(owner, 'UK_TRADING');
    built.UK_TRADING = r;
    expect(r.failure).toBeNull();
    expect(r.status).toBe('READY');
    expect(r.organisation.name).toBe('Harbourside Trading Ltd (SYNTHETIC DATA)');
    expect(r.counts).toMatchObject({ customers: 4, vendors: 3, departments: 2, projects: 2, budgets: 1, taxRegistrations: 1, employees: 3 });
    expect(r.counts.invoices).toBeGreaterThanOrEqual(20);
    expect(r.counts.bills).toBe(18);
    const org = (await ctx.http().get(base('UK_TRADING')).set(owner.auth).expect(200)).body;
    expect(org).toMatchObject({ isDemo: true, countryCode: 'GB', functionalCurrency: 'GBP', role: 'OWNER', timeZone: 'Europe/London' });
    const vat = (
      await ctx
        .http()
        .get(`${base('UK_TRADING')}/tax/vat/settings`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(vat.settings.vrn).toMatch(/^GB\d{9}$/);
    const tb = (
      await ctx
        .http()
        .get(`${base('UK_TRADING')}/reports/trial-balance?asOf=${T}`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(tb.balanced).toBe(true);
    expect(JSON.stringify(tb)).toContain('Cost of Sales');
  }, 180_000);

  it('labels every name synthetic and leaves receivables open and overdue', async () => {
    const contacts = (
      await ctx
        .http()
        .get(`${base('UK_TRADING')}/contacts`)
        .set(owner.auth)
        .expect(200)
    ).body;
    const list = (Array.isArray(contacts) ? contacts : contacts.contacts) as { name: string }[];
    expect(list).toHaveLength(7);
    expect(list.every((c) => c.name.includes('(synthetic)'))).toBe(true);
    const dims = (
      await ctx
        .http()
        .get(`${base('UK_TRADING')}/dimensions`)
        .set(owner.auth)
        .expect(200)
    ).body.values as { name: string; type: string; lines: number }[];
    expect(dims.every((d) => d.name.includes('(synthetic)'))).toBe(true);
    expect(dims.filter((d) => d.type === 'PROJECT').every((d) => d.lines > 0)).toBe(true);
    expect(dims.filter((d) => d.type === 'DEPARTMENT').every((d) => d.lines > 0)).toBe(true);
    const ageing = (
      await ctx
        .http()
        .get(`${base('UK_TRADING')}/sales/ageing?asOf=${T}`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(JSON.stringify(ageing)).toContain('Severn Gift Co. (synthetic)');
  });

  it('matches a synthetic bank statement and submits a budget for approval', async () => {
    const r = built.UK_TRADING!;
    expect(r.counts.bankLines).toBeGreaterThan(2);
    expect(r.counts.bankMatched).toBeGreaterThan(0);
    const budgets = (
      await ctx
        .http()
        .get(`${base('UK_TRADING')}/budgets`)
        .set(owner.auth)
        .expect(200)
    ).body;
    const list = (Array.isArray(budgets) ? budgets : budgets.budgets) as { name: string; status: string }[];
    expect(list).toEqual([expect.objectContaining({ name: 'Plan (synthetic)', status: 'SUBMITTED' })]);
  });

  it('shows what was made, the synthetic notice and the CFO recommendations', async () => {
    const s = (
      await ctx
        .http()
        .get(`${base('UK_TRADING')}/demo-organisation`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(s.profile).toMatchObject({ key: 'UK_TRADING', title: 'UK trading business', countryCode: 'GB' });
    expect(s.status).toBe('READY');
    expect(s.synthetic).toContain('made up');
    expect(typeof s.headline).toBe('string');
    expect(Array.isArray(s.recommendations)).toBe(true);
    expect(s.counts.invoices).toBe(built.UK_TRADING!.counts.invoices);
  });

  it('builds the Indian consulting SME with GST, payroll and filed returns', async () => {
    const r = await create(owner, 'IN_CONSULTING');
    built.IN_CONSULTING = r;
    expect(r.failure).toBeNull();
    expect(r.status).toBe('READY');
    expect(r.counts).toMatchObject({ customers: 4, vendors: 4, employees: 4, projects: 3, departments: 2 });
    expect(r.counts.payRuns).toBe(5);
    expect(r.counts.filings).toBeGreaterThan(0);
    const gst = (
      await ctx
        .http()
        .get(`${base('IN_CONSULTING')}/gst/registration`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(JSON.stringify(gst)).toMatch(/27ZZZCD9001Z1Z/);
    const emps = (
      await ctx
        .http()
        .get(`${base('IN_CONSULTING')}/payroll/employees`)
        .set(owner.auth)
        .expect(200)
    ).body;
    const list = (Array.isArray(emps) ? emps : emps.employees) as { name: string }[];
    expect(list.map((e) => e.name).every((n) => n.endsWith('(synthetic)'))).toBe(true);
    const tb = (
      await ctx
        .http()
        .get(`${base('IN_CONSULTING')}/reports/trial-balance?asOf=${T}`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(tb.balanced).toBe(true);
  }, 180_000);

  it('allows three per person', async () => {
    const r = await create(owner, 'US_SERVICES');
    built.US_SERVICES = r;
    expect(r.status).toBe('READY');
    expect(r.counts.taxRegistrations ?? 0).toBe(0);
    const refused = await create(owner, 'AE_SUBSIDIARY', 409);
    expect(refused.error).toBe('DEMO_LIMIT');
  }, 180_000);

  it.each(['AE_SUBSIDIARY', 'MARKET_RESEARCH'])(
    'builds %s with balanced books',
    async (profile) => {
      const someone = await registerUser(ctx, `Demo ${profile}`);
      const r = await create(someone, profile);
      built[profile] = r;
      expect(r.failure).toBeNull();
      expect(r.status).toBe('READY');
      expect(r.organisation.name).toMatch(/\(SYNTHETIC DATA\)$/);
      const tb = (await ctx.http().get(`/v1/orgs/${r.organisation.id}/reports/trial-balance?asOf=${T}`).set(someone.auth).expect(200)).body;
      expect(tb.balanced).toBe(true);
    },
    180_000,
  );
});

describe('the demonstration group (DEMO-006)', () => {
  let group: TestUser;
  let parentId: string;
  let subId: string;
  let groupId: string;

  it('builds the German parent and its US subsidiary as two organisations, counted as one', async () => {
    group = await registerUser(ctx, 'Demo Group Explorer');
    const r = await create(group, 'GLOBAL_MANUFACTURING');
    expect(r.failure).toBeNull();
    expect(r.status).toBe('READY');
    expect(r.counts).toMatchObject({ groupCompanies: 2 });
    expect(r.counts.intercompanyCharges).toBe(6);
    expect(r.counts.intercompanySettlements).toBeGreaterThanOrEqual(4);
    expect(r.profile.group).toEqual({ name: 'Brennholz Group (synthetic)', companies: [{ orgName: 'Brennholz Precision Inc. (SYNTHETIC DATA)', countryCode: 'US', currency: 'USD', ownershipPercent: '100' }] });
    expect(r.group.name).toBe('Brennholz Group (synthetic)');
    parentId = r.organisation.id;
    groupId = r.group.id;
    const orgs = (await ctx.http().get('/v1/orgs').set(group.auth).expect(200)).body as { id: string; name: string; isDemo: boolean; functionalCurrency: string }[];
    const sub = orgs.find((o) => o.name === 'Brennholz Precision Inc. (SYNTHETIC DATA)')!;
    expect(sub).toMatchObject({ isDemo: true, functionalCurrency: 'USD' });
    subId = sub.id;
    const s = (await ctx.http().get(`/v1/orgs/${subId}/demo-organisation`).set(group.auth).expect(200)).body;
    expect(s.status).toBe('READY');
    expect(s.profile).toMatchObject({ key: 'GLOBAL_MANUFACTURING_US', countryCode: 'US' });
    expect(s.partOf).toEqual({ name: 'Brennholz Group (synthetic)', parent: 'Brennholz Precision Group GmbH (SYNTHETIC DATA)' });
    expect(s.group).toBeNull();
    for (const id of [parentId, subId]) {
      const tb = (await ctx.http().get(`/v1/orgs/${id}/reports/trial-balance?asOf=${T}`).set(group.auth).expect(200)).body;
      expect(tb.balanced).toBe(true);
    }
    // The subsidiary came with the group: two more top-level profiles are still allowed, not one.
    expect((await create(group, 'AE_SUBSIDIARY')).status).toBe('READY');
    expect((await create(group, 'MARKET_RESEARCH')).status).toBe('READY');
    expect((await create(group, 'UK_TRADING', 409)).error).toBe('DEMO_LIMIT');
  }, 360_000);

  it('consolidates the group with intercompany trade eliminated', async () => {
    const G = `/v1/orgs/${parentId}/consolidation/groups/${groupId}`;
    const detail = (await ctx.http().get(G).set(group.auth).expect(200)).body;
    expect(detail.members.map((m: { name: string }) => m.name).sort()).toEqual(['Brennholz Precision Group GmbH (SYNTHETIC DATA)', 'Brennholz Precision Inc. (SYNTHETIC DATA)']);
    const ic = (await ctx.http().get(`${G}/intercompany`).set(group.auth).expect(200)).body;
    const items = (Array.isArray(ic) ? ic : ic.items) as { kind: string; description: string; from: { currency: string }; to: { currency: string } }[];
    expect(items.filter((x) => x.kind === 'CHARGE')).toHaveLength(6);
    expect(items.every((x) => x.description.includes('(synthetic)') && x.from.currency === 'EUR' && x.to.currency === 'USD')).toBe(true);
    // The demo dates its rates in the group's own time zone, which can be a day behind India's
    // late in the evening UTC: report up to the latest rate date rather than India's today.
    const to = (detail.rates as { periodEnd: string }[]).map((x) => x.periodEnd).filter((d) => d <= T).sort().at(-1)!;
    expect([T, addDays(T, -1)]).toContain(to);
    const from = `${to.slice(0, 4)}-01-01`;
    const r = (await ctx.http().get(`${G}/report?from=${from}&to=${to}`).set(group.auth).expect(200)).body;
    expect(r.balanced).toBe(true);
    expect(r.balanceSheet.balanced).toBe(true);
    const ledger = r.eliminations.filter((e: { source: string }) => e.source === 'LEDGER');
    expect(ledger.length).toBe(2);
    expect(ledger.every((e: { matched: boolean }) => e.matched)).toBe(true);
    const row = (code: string) => r.rows.find((x: { code: string }) => x.code === code);
    expect(row('1260').consolidated).toBe('0.00');
    expect(row('4150').consolidated).toBe('0.00');
    // The other person cannot see either company.
    await ctx.http().get(G).set(outsider.auth).expect(404);
    await ctx.http().get(`/v1/orgs/${subId}/demo-organisation`).set(outsider.auth).expect(404);
  }, 120_000);
});

describe('isolation', () => {
  it('keeps a demonstration organisation to its owner, and real organisations have no demo summary', async () => {
    await ctx
      .http()
      .get(`${base('UK_TRADING')}/demo-organisation`)
      .set(outsider.auth)
      .expect(404);
    await ctx
      .http()
      .get(`${base('UK_TRADING')}/contacts`)
      .set(outsider.auth)
      .expect(404);
    const real = await createOrg(ctx, outsider, { name: 'Real Books Ltd' });
    const r = (await ctx.http().get(`${real.base}/demo-organisation`).set(outsider.auth).expect(404)).body;
    expect(r.error).toBe('NOT_DEMO');
    const orgs = (await ctx.http().get('/v1/orgs').set(owner.auth).expect(200)).body as { name: string; isDemo: boolean }[];
    expect(
      orgs
        .filter((o) => o.isDemo)
        .map((o) => o.name)
        .sort(),
    ).toEqual(['Harbourside Trading Ltd (SYNTHETIC DATA)', 'Juniper Ridge Consulting LLC (SYNTHETIC DATA)', 'Kestrel Advisory Partners (SYNTHETIC DATA)']);
  });
});
