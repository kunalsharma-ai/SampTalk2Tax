import { addDays, fiscalYearForDate } from '@talk2tax/accounting-engine';
import { cisMonthOf } from '@talk2tax/tax-engine';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bootApp, createOrg, Ctx, registerUser, TestUser, today } from './helpers';

/**
 * UK Construction Industry Scheme (TAX-037) against the real API and database: setting up the
 * contractor's references, subcontractors at each verification status (UTR kept as its last 4
 * digits only), deductions taken from bills (a vendor credit to CIS deductions payable applied to
 * the bill), the monthly return that will not file while details are missing, filing it, and the
 * subcontractor's statement.
 */
const T = today();
const M = cisMonthOf(addDays(T, -35));
const BILL_DATE = addDays(M.from, 1);

let ctx: Ctx;
let owner: TestUser;
let viewer: TestUser;
let uk: Awaited<ReturnType<typeof createOrg>>;
const c: Record<string, string> = {};
const bill: Record<string, string> = {};
let C = '';

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, 'CIS Owner');
  viewer = await registerUser(ctx, 'CIS Viewer');
  uk = await createOrg(ctx, owner, { name: 'Synthetic Builders Ltd', countryCode: 'GB', functionalCurrency: 'GBP', fiscalYearStartMonth: 4 });
  C = `${uk.base}/tax/cis`;
  await ctx.http().post(`${uk.base}/members`).set(owner.auth).send({ email: viewer.email, role: 'VIEWER' }).expect(201);
  for (const fy of new Set([BILL_DATE, T].map((d) => fiscalYearForDate(d, 4)))) await ctx.http().post(`${uk.base}/periods/fiscal-years`).set(owner.auth).send({ fiscalYear: fy });
  for (const [name, isVendor] of [
    ['Bricks and Mortar Ltd', true],
    ['Amp Electrical', true],
    ['Gross Groundworks', true],
    ['A Customer', false],
  ] as const) {
    c[name] = (await ctx.http().post(`${uk.base}/contacts`).set(owner.auth).send({ name, isVendor, isCustomer: !isVendor }).expect(201)).body.id;
  }
  for (const [name, amount] of [
    ['Bricks and Mortar Ltd', '1000.00'],
    ['Amp Electrical', '200.00'],
    ['Gross Groundworks', '5000.00'],
  ] as const) {
    bill[name] = (
      await ctx
        .http()
        .post(`${uk.base}/purchases/documents`)
        .set(owner.auth)
        .send({
          kind: 'BILL',
          contactId: c[name],
          issueDate: BILL_DATE,
          dueDate: addDays(BILL_DATE, 30),
          post: true,
          lines: [{ accountId: uk.acc['6600'], description: 'Groundworks and labour', quantity: '1', unitPrice: amount }],
        })
        .expect(201)
    ).body.id;
  }
}, 120_000);
afterAll(async () => ctx?.app.close());

describe('Construction Industry Scheme', () => {
  it('is only for UK organisations keeping books in GBP', async () => {
    const india = await createOrg(ctx, owner, { name: 'Synthetic India Pvt Ltd' });
    const r = await ctx.http().get(`${india.base}/tax/cis/settings`).set(owner.auth).expect(409);
    expect(r.body.error).toBe('NOT_UK');
  });

  it('sets up the contractor references and the deductions account', async () => {
    expect((await ctx.http().get(`${C}/settings`).set(owner.auth).expect(200)).body.configured).toBe(false);
    await ctx.http().put(`${C}/settings`).set(owner.auth).send({ payeReference: '12345', accountsOfficeReference: '123PA00045678' }).expect(422);
    await ctx.http().put(`${C}/settings`).set(owner.auth).send({ payeReference: '123/AB45678', accountsOfficeReference: '123PA0004567' }).expect(422);
    await ctx.http().put(`${C}/settings`).set(viewer.auth).send({ payeReference: '123/AB45678', accountsOfficeReference: '123PA00045678' }).expect(403);
    const s = (await ctx.http().put(`${C}/settings`).set(owner.auth).send({ payeReference: '123/ab45678', accountsOfficeReference: '123 PA 00045678' }).expect(200)).body;
    expect(s).toMatchObject({ configured: true, payeReference: '123/AB45678', accountsOfficeReference: '123PA00045678', deductionsAccount: { code: '2330', name: 'CIS deductions payable' } });
    expect(s.rates.map((r: { rate: string }) => r.rate)).toEqual(['0', '20', '30']);
  });

  it('records subcontractors with their verification, keeping only the last 4 digits of the UTR', async () => {
    await ctx.http().put(`${C}/subcontractors/${c['A Customer']}`).set(owner.auth).send({ status: 'NET', utr: '1234567890', verification: 'V1234567890' }).expect(404);
    await ctx.http().put(`${C}/subcontractors/${c['Bricks and Mortar Ltd']}`).set(owner.auth).send({ status: 'NET', utr: '1234567890' }).expect(422);
    await ctx.http().put(`${C}/subcontractors/${c['Bricks and Mortar Ltd']}`).set(owner.auth).send({ status: 'NET', utr: '12345', verification: 'V1234567890' }).expect(422);
    await ctx.http().put(`${C}/subcontractors/${c['Bricks and Mortar Ltd']}`).set(owner.auth).send({ status: 'NET', utr: '12345 67890', verification: 'V1234567890AB' }).expect(422);
    const b = (
      await ctx
        .http()
        .put(`${C}/subcontractors/${c['Bricks and Mortar Ltd']}`)
        .set(owner.auth)
        .send({ status: 'NET', utr: '98765 43210', verification: 'v1234567890', verifiedOn: BILL_DATE })
        .expect(200)
    ).body;
    expect(b).toMatchObject({ name: 'Bricks and Mortar Ltd', status: 'NET', rate: '20', utrLast4: '3210', verification: 'V1234567890' });
    await ctx.http().put(`${C}/subcontractors/${c['Amp Electrical']}`).set(owner.auth).send({ status: 'UNMATCHED' }).expect(200);
    await ctx.http().put(`${C}/subcontractors/${c['Gross Groundworks']}`).set(owner.auth).send({ status: 'GROSS', utr: '1111122222' }).expect(200);
    const list = (await ctx.http().get(`${C}/subcontractors`).set(viewer.auth).expect(200)).body;
    expect(list.map((s: { name: string; status: string }) => [s.name, s.status])).toEqual([
      ['Amp Electrical', 'UNMATCHED'],
      ['Bricks and Mortar Ltd', 'NET'],
      ['Gross Groundworks', 'GROSS'],
    ]);
    // The full UTR is nowhere in the database: not in the record, not in the audit trail.
    const raw =
      JSON.stringify(await ctx.db.collection('cis_subcontractors').find({}).toArray()) +
      JSON.stringify(
        await ctx.db
          .collection('audit_events')
          .find({ action: { $regex: '^cis\\.' } })
          .toArray(),
      );
    expect(raw).not.toContain('9876543210');
    expect(raw).not.toContain('98765 43210');
  });

  it('takes deductions from bills on the amount less materials, moving them to CIS deductions payable', async () => {
    const month = (await ctx.http().get(`${C}/month?month=${M.key}`).set(owner.auth).expect(200)).body;
    expect(month.month).toMatchObject({ key: M.key, from: M.from, to: M.to });
    expect((await ctx.http().get(`${C}/month?month=${M.key}&month=${M.key}`).set(owner.auth)).status).toBeGreaterThanOrEqual(400);
    expect((await ctx.http().get(`${C}/month?month=2026-13`).set(owner.auth)).status).toBeGreaterThanOrEqual(400);
    expect(month.waiting.map((w: { name: string; deductionWithoutMaterials: string }) => [w.name, w.deductionWithoutMaterials]).sort()).toEqual([
      ['Amp Electrical', '60.00'],
      ['Bricks and Mortar Ltd', '200.00'],
      ['Gross Groundworks', '0.00'],
    ]);
    const D = (name: string) => `${C}/bills/${bill[name]}/deduction`;
    await ctx.http().post(D('Bricks and Mortar Ltd')).set(viewer.auth).send({ materials: '250', date: M.to }).expect(403);
    await ctx.http().post(D('Bricks and Mortar Ltd')).set(owner.auth).send({ materials: '1000.01', date: M.to }).expect(422);
    await ctx
      .http()
      .post(D('Bricks and Mortar Ltd'))
      .set(owner.auth)
      .send({ materials: '250', date: addDays(T, 1) })
      .expect(422);
    await ctx
      .http()
      .post(D('Bricks and Mortar Ltd'))
      .set(owner.auth)
      .send({ materials: '250', date: addDays(BILL_DATE, -1) })
      .expect(422);
    const d = (await ctx.http().post(D('Bricks and Mortar Ltd')).set(owner.auth).send({ materials: '250', date: M.to }).expect(201)).body;
    expect(d).toMatchObject({ taxMonth: M.key, gross: '1000.00', materials: '250.00', subject: '750.00', rate: '20', deduction: '150.00', net: '850.00' });
    expect((await ctx.http().post(D('Bricks and Mortar Ltd')).set(owner.auth).send({ materials: '0', date: M.to }).expect(409)).body.error).toBe('ALREADY_DEDUCTED');
    const b = (await ctx.http().get(`${uk.base}/purchases/documents/${bill['Bricks and Mortar Ltd']}`).set(owner.auth).expect(200)).body;
    expect(b.amountDue).toBe('850.00');
    const credit = (await ctx.http().get(`${uk.base}/purchases/documents/${d.vendorCreditId}`).set(owner.auth).expect(200)).body;
    expect(credit).toMatchObject({ kind: 'VENDOR_CREDIT', status: 'POSTED', total: '150.00' });
    const accounts = (await ctx.http().get(`${uk.base}/accounts`).set(owner.auth).expect(200)).body;
    const cisAccount = (accounts.accounts ?? accounts).find((a: { code: string }) => a.code === '2330');
    expect(credit.lines[0].accountId).toBe(cisAccount.id);
    expect((await ctx.http().post(D('Amp Electrical')).set(owner.auth).send({ date: M.to }).expect(201)).body.deduction).toBe('60.00');
    const g = (await ctx.http().post(D('Gross Groundworks')).set(owner.auth).send({ date: M.to }).expect(201)).body;
    expect(g).toMatchObject({ deduction: '0.00', vendorCreditId: null });
    // An ordinary vendor bill is not a subcontractor's.
    const other = (await ctx.http().post(`${uk.base}/contacts`).set(owner.auth).send({ name: 'Stationery Supplies', isVendor: true }).expect(201)).body.id;
    const ob = (
      await ctx
        .http()
        .post(`${uk.base}/purchases/documents`)
        .set(owner.auth)
        .send({ kind: 'BILL', contactId: other, issueDate: BILL_DATE, dueDate: BILL_DATE, post: true, lines: [{ accountId: uk.acc['6600'], quantity: '1', unitPrice: '50' }] })
        .expect(201)
    ).body.id;
    expect((await ctx.http().post(`${C}/bills/${ob}/deduction`).set(owner.auth).send({ date: M.to }).expect(409)).body.error).toBe('NOT_A_SUBCONTRACTOR');
  });

  it('prepares the monthly return, refuses to file it while details are missing, and records it as filed', async () => {
    const m = (await ctx.http().get(`${C}/month?month=${M.key}`).set(owner.auth).expect(200)).body;
    expect(m.return.lines.map((l: { name: string; gross: string; deduction: string }) => [l.name, l.gross, l.deduction])).toEqual([
      ['Amp Electrical', '200.00', '60.00'],
      ['Bricks and Mortar Ltd', '1000.00', '150.00'],
      ['Gross Groundworks', '5000.00', '0.00'],
    ]);
    expect(m.return.totals).toEqual({ gross: '6200.00', materials: '250.00', deduction: '210.00' });
    expect(m.return.issues).toEqual(['Amp Electrical has no UTR on file', 'Amp Electrical has no verification number on file']);
    expect(m.waiting).toEqual([]);
    expect(['DUE', 'LATE']).toContain(m.returnState);
    const filedOn = addDays(M.to, 1) > T ? T : addDays(M.to, 1);
    expect((await ctx.http().post(`${C}/returns/${M.key}/file`).set(owner.auth).send({ filedOn, reference: 'HMRC ack 1' }).expect(422)).body.error).toBe('RETURN_INCOMPLETE');
    await ctx.http().put(`${C}/subcontractors/${c['Amp Electrical']}`).set(owner.auth).send({ status: 'UNMATCHED', utr: '5555566666', verification: 'V0987654321/XY' }).expect(200);
    await ctx.http().post(`${C}/returns/${M.key}/file`).set(viewer.auth).send({ filedOn, reference: 'HMRC ack 1' }).expect(403);
    const filed = (await ctx.http().post(`${C}/returns/${M.key}/file`).set(owner.auth).send({ filedOn, reference: 'HMRC ack 1' }).expect(200)).body;
    expect(filed).toMatchObject({ returnState: 'FILED', filed: { filedOn, reference: 'HMRC ack 1', deduction: '210.00', nil: false } });
    expect((await ctx.http().post(`${C}/returns/${M.key}/file`).set(owner.auth).send({ filedOn, reference: 'again' }).expect(409)).body.error).toBe('ALREADY_FILED');
    const current = cisMonthOf(T);
    expect((await ctx.http().post(`${C}/returns/${current.key}/file`).set(owner.auth).send({ filedOn: T }).expect(409)).body.error).toBe('MONTH_OPEN');
    // A filed month takes no more deductions.
    const late = (
      await ctx
        .http()
        .post(`${uk.base}/purchases/documents`)
        .set(owner.auth)
        .send({ kind: 'BILL', contactId: c['Bricks and Mortar Ltd'], issueDate: BILL_DATE, dueDate: BILL_DATE, post: true, lines: [{ accountId: uk.acc['6600'], quantity: '1', unitPrice: '100' }] })
        .expect(201)
    ).body.id;
    expect((await ctx.http().post(`${C}/bills/${late}/deduction`).set(owner.auth).send({ date: M.to }).expect(409)).body.error).toBe('MONTH_FILED');
    expect((await ctx.http().post(`${C}/bills/${late}/deduction`).set(owner.auth).send({ date: T }).expect(201)).body).toMatchObject({ taxMonth: current.key, deduction: '20.00' });
  });

  it("gives each subcontractor a statement of the month's payments and deductions, and audits every step", async () => {
    const s = (await ctx.http().get(`${C}/statements/${M.key}/${c['Bricks and Mortar Ltd']}`).set(viewer.auth).expect(200)).body;
    expect(s).toMatchObject({
      contractor: { name: 'Synthetic Builders Ltd', payeReference: '123/AB45678' },
      subcontractor: { name: 'Bricks and Mortar Ltd', utrLast4: '3210', verification: 'V1234567890' },
      totals: { gross: '1000.00', materials: '250.00', deduction: '150.00' },
    });
    expect(s.payments).toHaveLength(1);
    const actions = (await ctx.prisma.auditEvent.findMany({ where: { orgId: uk.orgId, action: { startsWith: 'cis.' } } })).map((a) => a.action);
    for (const a of ['cis.configured', 'cis.subcontractor_added', 'cis.subcontractor_updated', 'cis.deduction_recorded', 'cis.return_filed']) expect(actions).toContain(a);
  });
});
