import { addDays } from '@talk2tax/accounting-engine';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bootApp, createOrg, Ctx, registerUser, TestUser, today } from './helpers';

/**
 * DS-019/DS-020 notification center against the real API and database: an owner sees an approval
 * waiting for them, the critical alert it raised and their tasks; an accountant sees only their own
 * task; a viewer sees nothing they cannot open. Marking as seen zeroes the unread count for that
 * person only, and a newer notice counts as unread again. Another organisation sees none of it.
 */
const T = today();
let ctx: Ctx;
let owner: TestUser;
let accountant: TestUser;
let viewer: TestUser;
let outsider: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
let other: Awaited<ReturnType<typeof createOrg>>;

type Center = {
  items: { kind: string; title: string; level: string; href: string; unread: boolean }[];
  unread: number;
  total: number;
  counts: Record<string, number>;
  critical: number;
  seenAt: string | null;
  sources: string[];
};
const center = async (u: TestUser, base = org.base) => (await ctx.http().get(`${base}/notifications`).set(u.auth).expect(200)).body as Center;

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, 'Bell Owner');
  accountant = await registerUser(ctx, 'Bell Accountant');
  viewer = await registerUser(ctx, 'Bell Viewer');
  outsider = await registerUser(ctx, 'Bell Outsider');
  org = await createOrg(ctx, owner, { name: 'Notified Traders Pvt Ltd' });
  other = await createOrg(ctx, outsider, { name: 'Other Bells Ltd' });
  for (const [u, role] of [
    [accountant, 'ACCOUNTANT'],
    [viewer, 'VIEWER'],
  ] as const)
    await ctx.http().post(`${org.base}/members`).set(owner.auth).send({ email: u.email, role }).expect(201);
  const vendorId = (await ctx.http().post(`${org.base}/contacts`).set(owner.auth).send({ name: 'Bell Supplies', isVendor: true }).expect(201)).body.id;
  await ctx.http().put(`${org.base}/approval-policies/BILL`).set(owner.auth).send({ minAmount: '5000', requireDifferentApprover: true }).expect(200);
  const bill = (
    await ctx
      .http()
      .post(`${org.base}/purchases/documents`)
      .set(accountant.auth)
      .send({ kind: 'BILL', contactId: vendorId, issueDate: T, reference: 'BELL-1', lines: [{ accountId: org.acc['6600'], quantity: '1', unitPrice: '42000' }] })
      .expect(201)
  ).body;
  const r = (await ctx.http().post(`${org.base}/approvals`).set(accountant.auth).send({ documentId: bill.id }).expect(201)).body;
  await ctx.db.collection('approval_requests').updateOne({ _id: r.id }, { $set: { requestedAt: new Date(Date.now() - 10 * 86_400_000) } });
  await ctx
    .http()
    .put(`${org.base}/alert-rules/APPROVAL_WAITING`)
    .set(owner.auth)
    .send({ enabled: true, params: { waitingDays: '3' } })
    .expect(200);
  await ctx.http().post(`${org.base}/alerts/scan`).set(owner.auth).expect(200);
  await ctx
    .http()
    .post(`${org.base}/tasks`)
    .set(owner.auth)
    .send({ title: 'Send the TDS certificates', assignTo: { userId: accountant.id }, dueDate: addDays(T, -1) })
    .expect(201);
});
afterAll(async () => ctx?.app.close());

describe('notification center', () => {
  it('shows an owner the approval they can give and the critical alert it raised, all unread', async () => {
    const c = await center(owner);
    expect(c.sources).toEqual(['TASK', 'APPROVAL', 'ALERT']);
    const approval = c.items.find((i) => i.kind === 'APPROVAL')!;
    expect(approval).toMatchObject({ title: 'Approve Bill (draft) for Bell Supplies', level: 'warning', unread: true });
    expect(approval.href).toMatch(/^\/purchases\/bills\/[0-9a-f-]{36}$/);
    const alert = c.items.find((i) => i.kind === 'ALERT')!;
    expect(alert).toMatchObject({ level: 'critical', unread: true });
    expect(alert.href).toMatch(/^\/alerts\?alert=/);
    expect(c.critical).toBeGreaterThanOrEqual(1);
    expect(c.unread).toBe(c.total);
    expect(c.seenAt).toBeNull();
  });

  it('shows the accountant their overdue task as critical, and no approval for their own bill', async () => {
    const c = await center(accountant);
    expect(c.items.filter((i) => i.kind === 'TASK').map((i) => [i.title, i.level])).toEqual([['Send the TDS certificates', 'critical']]);
    expect(c.counts.APPROVAL).toBe(0);
  });

  it('shows a viewer only what they may open', async () => {
    const c = await center(viewer);
    expect(c.sources).not.toContain('APPROVAL');
    expect(c.items.every((i) => i.kind !== 'APPROVAL')).toBe(true);
  });

  it('marks everything seen for that person only, and counts a newer notice as unread', async () => {
    const seen = (await ctx.http().post(`${org.base}/notifications/seen`).set(owner.auth).expect(200)).body as Center;
    expect(seen.unread).toBe(0);
    expect(seen.seenAt).toBeTruthy();
    expect(seen.items.every((i) => !i.unread)).toBe(true);
    expect((await center(accountant)).unread).toBeGreaterThan(0);
    // Seen again a moment later: the mark only moves forward.
    await ctx.http().post(`${org.base}/notifications/seen`).set(owner.auth).expect(200);
    await ctx
      .http()
      .post(`${org.base}/tasks`)
      .set(accountant.auth)
      .send({ title: 'Check the October GST return', assignTo: { userId: owner.id } })
      .expect(201);
    const after = await center(owner);
    expect(after.unread).toBe(1);
    expect(after.items[0]).toMatchObject({ kind: 'TASK', title: 'Check the October GST return', unread: true, level: 'info' });
  });

  it('is invisible to other organisations', async () => {
    const c = await center(outsider, other.base);
    expect(c.items.some((i) => /Bell|TDS|GST/.test(i.title))).toBe(false);
    await ctx.http().get(`${org.base}/notifications`).set(outsider.auth).expect(404);
  });
});
