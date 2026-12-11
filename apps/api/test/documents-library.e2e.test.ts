import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bootApp, createOrg, Ctx, registerUser, TestUser, today } from './helpers';

/** Documents library (NAV-034): every file in use, only on records the caller may see. */
let ctx: Ctx;
let owner: TestUser;
let employee: TestUser;
let outsider: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
let billId: string;
let invoiceId: string;

const pdf = (tag: string) => Buffer.from(`%PDF-1.4\n% ${tag}\n1 0 obj << /Type /Catalog >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF\n`);
const png = (tag: string) => Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from(`synthetic-png-${tag}`)]);

function upload(user: TestUser, entityType: string, entityId: string, body: Buffer, fileName: string, contentType: string) {
  return ctx
    .http()
    .post(`${org.base}/attachments?entityType=${entityType}&entityId=${entityId}&fileName=${encodeURIComponent(fileName)}`)
    .set(user.auth)
    .set('Content-Type', contentType)
    .send(body);
}
const library = (user: TestUser, query = '') => ctx.http().get(`${org.base}/attachments/library${query}`).set(user.auth);

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, 'Owner');
  employee = await registerUser(ctx, 'Employee');
  outsider = await registerUser(ctx, 'Outsider');
  org = await createOrg(ctx, owner);
  await ctx.http().post(`${org.base}/members`).set(owner.auth).send({ email: employee.email, role: 'EMPLOYEE' }).expect(201);
  await createOrg(ctx, outsider, { name: 'Other Co' });
  const vendorId = (await ctx.http().post(`${org.base}/contacts`).set(owner.auth).send({ name: 'Synthetic Paper Mills', isVendor: true }).expect(201)).body.id;
  const customerId = (await ctx.http().post(`${org.base}/contacts`).set(owner.auth).send({ name: 'Synthetic Retail', isCustomer: true }).expect(201)).body.id;
  billId = (
    await ctx
      .http()
      .post(`${org.base}/purchases/documents`)
      .set(owner.auth)
      .send({ kind: 'BILL', contactId: vendorId, issueDate: today(), reference: 'PM-77', lines: [{ accountId: org.acc['6600'], quantity: '1', unitPrice: '500' }] })
      .expect(201)
  ).body.id;
  invoiceId = (
    await ctx
      .http()
      .post(`${org.base}/sales/documents`)
      .set(owner.auth)
      .send({ kind: 'INVOICE', contactId: customerId, issueDate: today(), dueDate: today(), lines: [{ accountId: org.acc['4100'], quantity: '1', unitPrice: '900' }] })
      .expect(201)
  ).body.id;
});
afterAll(async () => {
  await ctx.app.close();
});

describe('documents library', () => {
  let scanId: string;

  it('lists files in use, newest first, with the record each belongs to', async () => {
    await upload(owner, 'DOCUMENT', billId, pdf('bill'), 'Paper mills bill.pdf', 'application/pdf').expect(201);
    scanId = (await upload(owner, 'DOCUMENT', invoiceId, png('signed'), 'Signed delivery note.png', 'image/png').expect(201)).body.id;
    const body = (await library(owner).expect(200)).body;
    expect(body.total).toBe(2);
    expect(body.items.map((f: { fileName: string }) => f.fileName)).toEqual(['Signed delivery note.png', 'Paper mills bill.pdf']);
    expect(body.items[1]).toMatchObject({
      contentType: 'application/pdf',
      entityType: 'DOCUMENT',
      entityId: billId,
      label: 'Bill (draft)',
      path: `purchases/bills/${billId}`,
      version: 1,
      uploadedBy: expect.any(String),
    });
    expect(body.items[0].content).toBeUndefined();
  });

  it('filters by words in the file or record name, by file type and by record type', async () => {
    expect((await library(owner, '?search=MILLS%20bill').expect(200)).body.items.map((f: { fileName: string }) => f.fileName)).toEqual(['Paper mills bill.pdf']);
    expect((await library(owner, '?search=invoice').expect(200)).body.items.map((f: { fileName: string }) => f.fileName)).toEqual(['Signed delivery note.png']);
    expect((await library(owner, '?search=.*').expect(200)).body.total).toBe(0);
    expect((await library(owner, '?fileType=image').expect(200)).body.items.map((f: { fileName: string }) => f.fileName)).toEqual(['Signed delivery note.png']);
    expect((await library(owner, '?fileType=pdf').expect(200)).body.items.map((f: { fileName: string }) => f.fileName)).toEqual(['Paper mills bill.pdf']);
    expect((await library(owner, '?recordType=PAYMENT').expect(200)).body.total).toBe(0);
    expect((await library(owner, '?limit=1').expect(200)).body).toMatchObject({ total: 2, items: [{ fileName: 'Signed delivery note.png' }] });
    expect((await library(owner, '?fileType=docx').expect(400)).body.error).toBeDefined();
  });

  it('shows only the newest version of a file, and leaves removed files out', async () => {
    const v2 = (
      await ctx
        .http()
        .post(`${org.base}/attachments/${scanId}/versions?fileName=${encodeURIComponent('Signed delivery note v2.png')}&note=${encodeURIComponent('clearer scan')}`)
        .set(owner.auth)
        .set('Content-Type', 'image/png')
        .send(png('signed-2'))
        .expect(201)
    ).body;
    let items = (await library(owner).expect(200)).body.items;
    expect(items.map((f: { fileName: string; version: number }) => [f.fileName, f.version])).toEqual([
      ['Signed delivery note v2.png', 2],
      ['Paper mills bill.pdf', 1],
    ]);
    await ctx.http().post(`${org.base}/attachments/${v2.id}/remove`).set(owner.auth).send({ reason: 'wrong customer' }).expect(200);
    items = (await library(owner).expect(200)).body.items;
    expect(items.map((f: { fileName: string }) => f.fileName)).toEqual(['Paper mills bill.pdf']);
  });

  it('never lists files on records the caller may not see, and is closed to other organisations', async () => {
    expect((await library(employee).expect(200)).body).toMatchObject({ total: 0, items: [] });
    await library(outsider).expect(404);
  });
});
