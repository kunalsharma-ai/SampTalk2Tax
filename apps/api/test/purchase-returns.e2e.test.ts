/**
 * PROC-012 purchase returns against the real API and database: goods sent back from what a
 * purchase order received lower what is kept (and so what is left to bill); billed goods get a
 * draft vendor credit at the order's price; unbilled goods need none; a posted bill keeps its
 * match; cancelling a return takes back its draft credit (a posted credit must be voided first);
 * a receipt whose goods were returned cannot be cancelled; checks, permissions and isolation.
 */
import { addDays } from '@talk2tax/accounting-engine';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bootApp, createOrg, Ctx, registerUser, TestUser, today } from './helpers';

let ctx: Ctx;
let owner: TestUser;
let viewer: TestUser;
let outsider: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
let other: Awaited<ReturnType<typeof createOrg>>;
const T = today();
let vendor: string;
let po: any;
let firstReturn: any;
const P = () => `${org.base}/purchases/orders`;
const doc = (id: string) => ctx.http().get(`${org.base}/purchases/documents/${id}`).set(owner.auth).expect(200).then((r) => r.body);
const returnsOf = (id: string) => ctx.http().get(`${P()}/${id}/returns`).set(owner.auth).expect(200).then((r) => r.body);

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, 'Return Owner');
  viewer = await registerUser(ctx, 'Return Viewer');
  outsider = await registerUser(ctx, 'Return Outsider');
  org = await createOrg(ctx, owner, { name: 'Returns Traders' });
  other = await createOrg(ctx, outsider, { name: 'Other Returns Org' });
  await ctx.http().post(`${org.base}/members`).set(owner.auth).send({ email: viewer.email, role: 'VIEWER' }).expect(201);
  vendor = (await ctx.http().post(`${org.base}/contacts`).set(owner.auth).send({ name: 'Osprey Cartons', isVendor: true }).expect(201)).body.id;
  po = (
    await ctx
      .http()
      .post(P())
      .set(owner.auth)
      .send({
        contactId: vendor,
        orderDate: addDays(T, -10),
        lines: [
          { accountId: org.acc['6600'], description: 'Packing cartons', quantity: '100', unitPrice: '40' },
          { accountId: org.acc['6600'], description: 'Stretch film rolls', quantity: '10', unitPrice: '250' },
        ],
      })
      .expect(201)
  ).body;
  po = (await ctx.http().post(`${P()}/${po.id}/issue`).set(owner.auth).expect(200)).body;
  po = (await ctx.http().post(`${P()}/${po.id}/receipts`).set(owner.auth).send({ receiptDate: addDays(T, -5), lines: [{ orderLineId: po.lines[0].id, quantity: '60' }, { orderLineId: po.lines[1].id, quantity: '10' }] }).expect(201)).body.order;
  const billed = (await ctx.http().post(`${P()}/${po.id}/bill`).set(owner.auth).send({ issueDate: addDays(T, -4), reference: 'OC/118' }).expect(201)).body;
  await ctx.http().post(`${org.base}/purchases/documents/${billed.documentId}/post`).set(owner.auth).send({}).expect(200);
  po = (await ctx.http().get(`${P()}/${po.id}`).set(owner.auth).expect(200)).body;
});
afterAll(async () => {
  await ctx.app.close();
});

describe('purchase returns', () => {
  it('checks a return before recording it', async () => {
    const [a] = po.lines;
    const send = (b: Record<string, unknown>, user = owner) => ctx.http().post(`${P()}/${po.id}/returns`).set(user.auth).send({ returnDate: T, reason: 'DAMAGED', lines: [{ orderLineId: a.id, quantity: '5' }], ...b });
    await send({}, viewer).expect(403);
    const over = (await send({ lines: [{ orderLineId: a.id, quantity: '61' }] }).expect(422)).body;
    expect(over.details.issues).toEqual(['Line 1: only 60 can be returned (received 60, returned already 0)']);
    expect((await send({ reason: 'OTHER' }).expect(422)).body.details.issues).toEqual(['Say why the goods are going back']);
    expect((await send({ returnDate: addDays(T, 1) }).expect(422)).body.details.issues).toEqual(['A return cannot be dated in the future']);
    expect((await send({ returnDate: addDays(T, -11) }).expect(422)).body.details.issues).toEqual(['Goods cannot be returned before the order date']);
    expect((await send({ lines: [{ orderLineId: a.id, quantity: '2' }, { orderLineId: a.id, quantity: '1' }] }).expect(422)).body.details.issues).toEqual(['Line 1 is entered twice']);
    expect(JSON.stringify((await send({ lines: [] }).expect(400)).body)).toMatch(/Enter what is going back/);
    expect(await returnsOf(po.id)).toEqual([]);
  });

  it('returns billed goods with a draft vendor credit at the order price', async () => {
    const [a] = po.lines;
    const r = (await ctx.http().post(`${P()}/${po.id}/returns`).set(owner.auth).send({ returnDate: T, reason: 'DAMAGED', note: 'Crushed in transit', lines: [{ orderLineId: a.id, quantity: '5' }] }).expect(201)).body;
    po = r.order;
    expect(po.lines[0]).toMatchObject({ received: '55', returned: '5', billed: '60', toBill: '0', toReceive: '45' });
    expect(po.state).toBe('PARTLY_RECEIVED');
    const [ret] = await returnsOf(po.id);
    firstReturn = ret;
    expect(ret).toMatchObject({ id: r.returnId, reason: 'DAMAGED', note: 'Crushed in transit', value: '200.00', status: 'RECORDED', credited: true, recordedBy: 'Return Owner' });
    expect(ret.reference).toMatch(/^RTN-\d{4}$/);
    expect(ret.lines).toEqual([{ orderLineId: a.id, lineNo: 1, quantity: '5', creditQuantity: '5' }]);
    expect(ret.vendorCredit).toMatchObject({ status: 'DRAFT', total: '200.00' });
    const credit = await doc(ret.vendorCredit.id);
    expect(credit).toMatchObject({ kind: 'VENDOR_CREDIT', status: 'DRAFT', reference: ret.reference, total: '200.00' });
    expect(credit.lines[0]).toMatchObject({ description: 'Packing cartons', quantity: '5', unitPrice: '40' });
    // The posted bill keeps the match it was posted with.
    expect(po.bills[0].match).toBe('MATCHED');
  });

  it('returns unbilled goods without a credit; what is left to bill falls', async () => {
    const [a] = po.lines;
    po = (await ctx.http().post(`${P()}/${po.id}/receipts`).set(owner.auth).send({ receiptDate: T, lines: [{ orderLineId: a.id, quantity: '40' }] }).expect(201)).body.order;
    expect(po.lines[0]).toMatchObject({ received: '95', toBill: '35' });
    const r = (await ctx.http().post(`${P()}/${po.id}/returns`).set(owner.auth).send({ returnDate: T, reason: 'WRONG_ITEM', lines: [{ orderLineId: a.id, quantity: '10' }] }).expect(201)).body;
    po = r.order;
    expect(po.lines[0]).toMatchObject({ received: '85', returned: '15', toBill: '25' });
    expect(po.toBill).toBe('1000.00');
    const ret = (await returnsOf(po.id)).find((x: any) => x.id === r.returnId);
    expect(ret).toMatchObject({ credited: false, vendorCredit: null, value: '400.00' });
    expect(ret.lines[0].creditQuantity).toBe('0');
    // Returned more than kept? Refused against what is kept now.
    const over = (await ctx.http().post(`${P()}/${po.id}/returns`).set(owner.auth).send({ returnDate: T, reason: 'EXCESS', lines: [{ orderLineId: a.id, quantity: '86' }] }).expect(422)).body;
    expect(over.details.issues).toEqual(['Line 1: only 85 can be returned (received 100, returned already 15)']);
    // Cancelling the later receipt would leave less kept than the posted bill bills.
    const latest = po.receipts[0];
    const blocked = (await ctx.http().post(`${P()}/${po.id}/receipts/${latest.id}/cancel`).set(owner.auth).send({ reason: 'Entered twice' }).expect(422)).body;
    expect(blocked.error).toBe('RECEIPT_BILLED');
  });

  it('cancels a return, taking back its draft credit; a posted credit must be voided first', async () => {
    const credit = firstReturn.vendorCredit.id;
    po = (await ctx.http().post(`${P()}/${po.id}/returns/${firstReturn.id}/cancel`).set(owner.auth).send({ reason: 'Vendor took them back as is' }).expect(200)).body;
    expect(po.lines[0]).toMatchObject({ received: '90', returned: '10' });
    await ctx.http().get(`${org.base}/purchases/documents/${credit}`).set(owner.auth).expect(404);
    const again = (await ctx.http().post(`${P()}/${po.id}/returns/${firstReturn.id}/cancel`).set(owner.auth).send({ reason: 'Twice' }).expect(422)).body;
    expect(again.error).toBe('RETURN_CANCELLED');

    // Rolls: all ten billed; return two and post the credit.
    const [, b] = po.lines;
    const r = (await ctx.http().post(`${P()}/${po.id}/returns`).set(owner.auth).send({ returnDate: T, reason: 'QUALITY', lines: [{ orderLineId: b.id, quantity: '2' }] }).expect(201)).body;
    const ret = (await returnsOf(po.id)).find((x: any) => x.id === r.returnId);
    expect(ret.vendorCredit.total).toBe('500.00');
    await ctx.http().post(`${org.base}/purchases/documents/${ret.vendorCredit.id}/post`).set(owner.auth).send({}).expect(200);
    const refused = (await ctx.http().post(`${P()}/${po.id}/returns/${r.returnId}/cancel`).set(owner.auth).send({ reason: 'Mistake' }).expect(422)).body;
    expect(refused.error).toBe('RETURN_CREDITED');
    expect(refused.message).toMatch(/is posted; void it first/);
  });

  it('lists returns for the organisation, read-only for viewers, and keeps them to the organisation', async () => {
    const list = (await ctx.http().get(`${org.base}/purchases/returns`).set(viewer.auth).expect(200)).body;
    expect(list.can.manage).toBe(false);
    expect(list.returns.map((r: any) => r.reason)).toEqual(['QUALITY', 'WRONG_ITEM']);
    expect(list.totals).toEqual({ count: 2, value: '900.00', creditsInDraft: 0, billedWithoutCredit: 0 });
    expect(list.returns[0].vendor.name).toBe('Osprey Cartons');
    expect(list.returns[0].order.reference).toBe(po.reference);
    const all = (await ctx.http().get(`${org.base}/purchases/returns?status=ALL`).set(owner.auth).expect(200)).body;
    expect(all.returns).toHaveLength(3);
    expect(all.returns.find((r: any) => r.status === 'CANCELLED').cancelReason).toBe('Vendor took them back as is');
    // Audit
    const audit = (await ctx.http().get(`${org.base}/audit-events?entityType=purchase_return`).set(owner.auth).expect(200)).body;
    const actions = (audit.events ?? audit.items ?? audit).map((e: any) => e.action);
    expect(actions).toEqual(expect.arrayContaining(['purchase_return.recorded', 'purchase_return.cancelled']));
    // Isolation
    await ctx.http().get(`${org.base}/purchases/returns`).set(outsider.auth).expect(404);
    const theirs = (await ctx.http().get(`${other.base}/purchases/returns`).set(outsider.auth).expect(200)).body;
    expect(theirs.returns).toEqual([]);
    await ctx.http().post(`${other.base}/purchases/orders/${po.id}/returns`).set(outsider.auth).send({ returnDate: T, reason: 'DAMAGED', lines: [{ orderLineId: po.lines[0].id, quantity: '1' }] }).expect(404);
  });
});
