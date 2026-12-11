import { addDays } from '@talk2tax/accounting-engine';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bootApp, createOrg, Ctx, registerUser, TestUser, today } from './helpers';

/**
 * DS-007/008/011 advanced filters and ordering on invoice and bill lists, against the real API and
 * database: words in the number, reference or customer name, an issue-date range, a total range,
 * the orders, paging after filtering, validation, and that another organisation sees none of it.
 */
const T = today();
let ctx: Ctx;
let owner: TestUser;
let outsider: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
let other: Awaited<ReturnType<typeof createOrg>>;

const list = async (qs: string, as = owner, base = org.base) =>
  (await ctx.http().get(`${base}/sales/documents?${qs}`).set(as.auth).expect(200)).body as {
    total: number;
    items: { number: string | null; contact: { name: string }; total: string; issueDate: string; reference: string | null }[];
  };

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, 'Filter Owner');
  outsider = await registerUser(ctx, 'Filter Outsider');
  org = await createOrg(ctx, owner, { name: 'Filtering Traders Pvt Ltd' });
  other = await createOrg(ctx, outsider, { name: 'Other Filters Ltd' });
  const customer = async (name: string) => (await ctx.http().post(`${org.base}/contacts`).set(owner.auth).send({ name, isCustomer: true }).expect(201)).body.id as string;
  const kapoor = await customer('Kapoor Retail');
  const mehta = await customer('Mehta Exports');
  const make = async (contactId: string, issueDate: string, unitPrice: string, reference: string | null, post = true) => {
    const d = (
      await ctx
        .http()
        .post(`${org.base}/sales/documents`)
        .set(owner.auth)
        .send({ kind: 'INVOICE', contactId, issueDate, dueDate: addDays(issueDate, 30), reference, lines: [{ accountId: org.acc['4100'], description: 'Work', quantity: '1', unitPrice }] })
        .expect(201)
    ).body;
    if (post) await ctx.http().post(`${org.base}/sales/documents/${d.id}/post`).set(owner.auth).send({}).expect(200);
  };
  await make(kapoor, addDays(T, -20), '1000', 'PO-7781');
  await make(kapoor, addDays(T, -10), '25000', 'PO-7790');
  await make(mehta, addDays(T, -5), '4000', 'Export order 12');
  await make(mehta, T, '90000', null, false);
});
afterAll(async () => ctx?.app.close());

describe('invoice list filters', () => {
  it('finds words in the customer name, number or reference, all of them', async () => {
    expect((await list('search=kapoor')).items.map((d) => d.contact.name)).toEqual(['Kapoor Retail', 'Kapoor Retail']);
    expect((await list('search=PO-7790')).items.map((d) => d.reference)).toEqual(['PO-7790']);
    expect((await list('search=mehta%20export%20order')).total).toBe(1);
    expect((await list('search=kapoor%20export')).total).toBe(0);
    const numbered = (await list('search=kapoor')).items[0].number!;
    expect((await list(`search=${encodeURIComponent(numbered)}`)).items.map((d) => d.number)).toContain(numbered);
  });

  it('keeps an issue-date range, ends included', async () => {
    const r = await list(`from=${addDays(T, -10)}&to=${addDays(T, -5)}`);
    expect(r.items.map((d) => d.issueDate).sort()).toEqual([addDays(T, -10), addDays(T, -5)]);
  });

  it('keeps a total range', async () => {
    expect((await list('minTotal=4000&maxTotal=25000')).items.map((d) => d.total).sort()).toEqual(['25000.00', '4000.00']);
    expect((await list('minTotal=50000')).items.map((d) => d.total)).toEqual(['90000.00']);
  });

  it('orders by total, date, due date or number, and pages after filtering', async () => {
    expect((await list('sort=total_desc')).items.map((d) => d.total)).toEqual(['90000.00', '25000.00', '4000.00', '1000.00']);
    expect((await list('sort=total_asc&view=open')).items.map((d) => d.total)).toEqual(['1000.00', '25000.00', '4000.00'].sort((a, b) => Number(a) - Number(b)));
    expect((await list('sort=oldest')).items[0].issueDate).toBe(addDays(T, -20));
    expect((await list('sort=due_soonest')).items[0].issueDate).toBe(addDays(T, -20));
    const numbers = (await list('sort=number&view=open')).items.map((d) => d.number!);
    expect(numbers).toEqual([...numbers].sort((a, b) => a.localeCompare(b, 'en', { numeric: true })));
    const page = await list('sort=total_desc&limit=2&offset=1');
    expect(page.total).toBe(4);
    expect(page.items.map((d) => d.total)).toEqual(['25000.00', '4000.00']);
  });

  it('refuses filters that are not filters', async () => {
    for (const qs of ['from=yesterday', 'minTotal=-5', 'sort=random', `search=${'x'.repeat(101)}`, 'search=a&search=b'])
      await ctx.http().get(`${org.base}/sales/documents?${qs}`).set(owner.auth).expect(400);
  });

  it('shows another organisation nothing of these', async () => {
    expect((await list('search=kapoor', outsider, other.base)).total).toBe(0);
  });
});
