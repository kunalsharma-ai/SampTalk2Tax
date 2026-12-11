/**
 * Browser end-to-end test for KPI cards (DS-005/DS-006) on the dashboard: with sales and bills
 * last month and this month, each card shows this month's figure, the move against last month
 * (good news green, bad news red, written out for screen readers) and a line of the year so far.
 * Real Next.js app → real API → real MongoDB.
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright';

const WEB = process.env.WEB_URL ?? 'http://localhost:3000';
const SHOTS = process.env.E2E_SCREENSHOTS;
const T = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
const month = Number(T.slice(5, 7));
const lastMonthDay = (() => {
  const d = new Date(Date.UTC(Number(T.slice(0, 4)), month - 2, 10));
  return d.toISOString().slice(0, 10);
})();
// A financial year that began at least a month ago, so last month is in the same year.
const fyStart = month === 1 ? 4 : 1;
let browser, page;
const consoleErrors = [];

async function call(path, body) {
  return page.evaluate(
    async ([u, b]) => {
      const r = await fetch(`/api/t2t${u}`, { method: b ? 'POST' : 'GET', headers: { 'content-type': 'application/json', 'x-t2t-csrf': '1' }, body: b ? JSON.stringify(b) : undefined });
      return { status: r.status, body: await r.json().catch(() => null) };
    },
    [path, body],
  );
}
const must = async (p) => {
  const r = await p;
  assert.ok(r.status < 300, JSON.stringify(r));
  return r.body;
};

before(async () => {
  browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  page.on('console', (m) => m.type() === 'error' && consoleErrors.push(m.text()));
});
after(async () => browser?.close());

test('the dashboard compares this month with last month on KPI cards', async () => {
  await page.goto(`${WEB}/register`);
  await page.getByLabel('Full name').fill('Kavya KPIs');
  await page.getByLabel('Email').fill(`e2e-kpi-${randomUUID()}@example.test`);
  await page.getByLabel('Password').fill('e2e-very-long-password');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.waitForURL(/\/onboarding|\/orgs/);
  const org = await must(call('/v1/orgs', { name: 'E2E KPI Traders Pvt Ltd', countryCode: 'IN', functionalCurrency: 'INR', fiscalYearStartMonth: fyStart }));
  const B = `/v1/orgs/${org.id}`;
  const acc = Object.fromEntries((await must(call(`${B}/accounts`))).map((a) => [a.code, a.id]));
  const customer = (await must(call(`${B}/contacts`, { name: 'Kapoor Retail', isCustomer: true }))).id;
  const vendor = (await must(call(`${B}/contacts`, { name: 'Office Supplies Co', isVendor: true }))).id;
  const sale = (issueDate, unitPrice) =>
    must(
      call(`${B}/sales/documents`, {
        kind: 'INVOICE',
        contactId: customer,
        issueDate,
        dueDate: issueDate,
        post: true,
        lines: [{ accountId: acc['4100'], description: 'Work', quantity: '1', unitPrice }],
      }),
    );
  const bill = (issueDate, unitPrice) =>
    must(
      call(`${B}/purchases/documents`, {
        kind: 'BILL',
        contactId: vendor,
        issueDate,
        dueDate: issueDate,
        post: true,
        lines: [{ accountId: acc['6600'], description: 'Supplies', quantity: '1', unitPrice }],
      }),
    );
  await sale(lastMonthDay, '10000');
  await sale(T, '15000');
  await bill(lastMonthDay, '4000');
  await bill(T, '3000');
  consoleErrors.length = 0;

  await page.goto(`${WEB}/orgs/${org.id}`);
  const row = page.getByRole('region', { name: 'This month' });
  const revenue = row.getByRole('group', { name: 'Revenue this month' });
  await revenue.getByTestId('kpi-change').waitFor();
  assert.match(await revenue.innerText(), /15,000\.00/);
  assert.match(await revenue.getByTestId('kpi-change').innerText(), /Up 50\.0% vs /);
  assert.match(await revenue.getByTestId('kpi-change').getAttribute('class'), /text-positive/);

  // Expenses fell: down is good news here.
  const expenses = row.getByRole('group', { name: 'Expenses this month' });
  assert.match(await expenses.getByTestId('kpi-change').innerText(), /Down 25\.0% vs /);
  assert.match(await expenses.getByTestId('kpi-change').getAttribute('class'), /text-positive/);

  // Net income went from 6,000 to 12,000.
  const net = row.getByRole('group', { name: 'Net income this month' });
  assert.match(await net.innerText(), /12,000\.00/);
  assert.match(await net.getByTestId('kpi-change').innerText(), /Up 100\.0%/);
  assert.equal(await row.locator('svg path').count(), 4);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/kpi-cards.png`, fullPage: true });
  assert.deepEqual(consoleErrors, []);
});
