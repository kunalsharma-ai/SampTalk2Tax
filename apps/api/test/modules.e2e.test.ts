import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bootApp, createOrg, Ctx, TestUser, registerUser } from './helpers';

/**
 * NAV-048 against the real API and database: an owner turns optional modules off so the menu
 * shows only what the business uses; the books, reports and governance stay on; payroll is
 * offered only in India; the setup profile suggests what a very small business may not need;
 * a viewer can read the choice but not change it; changes are audited.
 */
let ctx: Ctx;
let owner: TestUser;
let viewer: TestUser;
let base: string;
let orgId: string;

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, 'Module Owner');
  const org = await createOrg(ctx, owner, { name: 'Modules Test Pvt Ltd' });
  base = org.base;
  orgId = org.orgId;
  const email = `viewer-${randomUUID()}@example.test`;
  const inv = await ctx.http().post(`${base}/invitations`).set(owner.auth).send({ email, role: 'VIEWER' }).expect(201);
  const res = await ctx.http().post('/v1/auth/register').send({ email, name: 'Module Viewer', password: 'a-very-long-test-password' }).expect(201);
  viewer = { id: res.body.user.id, email, token: res.body.accessToken, refreshToken: res.body.refreshToken, auth: { Authorization: `Bearer ${res.body.accessToken}` } };
  await ctx.http().post(`/v1/invitations/${inv.body.token}/accept`).set(viewer.auth).expect(200);
}, 120_000);
afterAll(async () => ctx?.app.close());

describe('modules an organisation uses (NAV-048)', () => {
  it('starts with every module on', async () => {
    const r = (await ctx.http().get(`${base}/modules`).set(owner.auth).expect(200)).body;
    expect(r.countryCode).toBe('IN');
    expect(r.canManage).toBe(true);
    expect(r.hidden).toEqual([]);
    expect(r.modules.map((m: { key: string }) => m.key)).toEqual(['Overview', 'Sales', 'Purchases', 'Inventory', 'Banking', 'Expenses', 'Payroll', 'Accounting', 'Reports', 'Tax', 'Planning', 'Governance']);
    expect(r.modules.every((m: { on: boolean }) => m.on)).toBe(true);
    expect(r.modules.filter((m: { required: boolean }) => m.required).map((m: { key: string }) => m.key)).toEqual(['Overview', 'Accounting', 'Reports', 'Governance']);
    expect(r.updatedAt).toBeNull();
  });

  it('turns optional modules off and on again, and audits each change', async () => {
    const r = (
      await ctx
        .http()
        .put(`${base}/modules`)
        .set(owner.auth)
        .send({ hidden: ['Planning', 'Payroll'] })
        .expect(200)
    ).body;
    expect(r.hidden).toEqual(['Payroll', 'Planning']);
    expect(r.modules.find((m: { key: string }) => m.key === 'Payroll').on).toBe(false);
    expect(r.updatedAt).not.toBeNull();
    const seen = (await ctx.http().get(`${base}/modules`).set(viewer.auth).expect(200)).body;
    expect(seen.hidden).toEqual(['Payroll', 'Planning']);
    expect(seen.canManage).toBe(false);
    const back = (
      await ctx
        .http()
        .put(`${base}/modules`)
        .set(owner.auth)
        .send({ hidden: ['Planning'] })
        .expect(200)
    ).body;
    expect(back.hidden).toEqual(['Planning']);
    const events = await ctx.prisma.auditEvent.findMany({ where: { orgId, action: 'org.modules_changed' }, orderBy: { createdAt: 'asc' } });
    expect(events.map((e) => e.data)).toEqual([
      { turnedOff: ['Payroll', 'Planning'], turnedOn: [], hidden: ['Payroll', 'Planning'] },
      { turnedOff: [], turnedOn: ['Payroll'], hidden: ['Planning'] },
    ]);
    // Saving the same choice again changes nothing and records nothing.
    await ctx
      .http()
      .put(`${base}/modules`)
      .set(owner.auth)
      .send({ hidden: ['Planning'] })
      .expect(200);
    expect(await ctx.prisma.auditEvent.count({ where: { orgId, action: 'org.modules_changed' } })).toBe(2);
  });

  it('keeps the books, reports and governance on, and refuses modules that do not exist here', async () => {
    const r = (
      await ctx
        .http()
        .put(`${base}/modules`)
        .set(owner.auth)
        .send({ hidden: ['Accounting'] })
        .expect(422)
    ).body;
    expect(r.message).toBe('Accounting is always on');
    expect(
      (
        await ctx
          .http()
          .put(`${base}/modules`)
          .set(owner.auth)
          .send({ hidden: ['Warehouse'] })
          .expect(422)
      ).body.message,
    ).toBe('There is no module called Warehouse');
    await ctx.http().put(`${base}/modules`).set(owner.auth).send({ hidden: 'Sales' }).expect(400);
    const uk = await createOrg(ctx, owner, { name: 'Modules UK Ltd', countryCode: 'GB', functionalCurrency: 'GBP', fiscalYearStartMonth: 4 });
    const ukModules = (await ctx.http().get(`${uk.base}/modules`).set(owner.auth).expect(200)).body;
    expect(ukModules.modules.map((m: { key: string }) => m.key)).not.toContain('Payroll');
    expect(
      (
        await ctx
          .http()
          .put(`${uk.base}/modules`)
          .set(owner.auth)
          .send({ hidden: ['Payroll'] })
          .expect(422)
      ).body.message,
    ).toBe('There is no module called Payroll');
  });

  it('lets only owners and admins change the choice', async () => {
    await ctx.http().put(`${base}/modules`).set(viewer.auth).send({ hidden: [] }).expect(403);
    const outsider = await registerUser(ctx, 'Module Outsider');
    await ctx.http().get(`${base}/modules`).set(outsider.auth).expect(404);
  });

  it('suggests what a very small business may not need, from the setup profile', async () => {
    await ctx.http().put(`${base}/setup/profile`).set(owner.auth).send({ industry: 'SOFTWARE', size: 'MICRO', framework: 'IND_AS', aiPreference: 'ADVISE' }).expect(200);
    const r = (await ctx.http().get(`${base}/modules`).set(owner.auth).expect(200)).body;
    expect(r.profileSet).toBe(true);
    // Planning is already off, so it is not suggested again.
    expect(r.suggestions.map((s: { key: string }) => s.key)).toEqual(['Payroll', 'Expenses', 'Inventory']);
  });
});
