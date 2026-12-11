/**
 * Browser end-to-end test for the UK Construction Industry Scheme (TAX-037): a UK contractor
 * enters its HMRC references, adds a registered subcontractor (only the last 4 digits of the UTR
 * are shown), takes the 20% deduction from the subcontractor's bill less materials when paying,
 * sees the bill's amount due drop, records last tax month's return as filed and opens the
 * subcontractor's statement. Real Next.js app → real API → real MongoDB.
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright';

const WEB = process.env.WEB_URL ?? 'http://localhost:3000';
const SHOTS = process.env.E2E_SCREENSHOTS;
let browser, page;
const consoleErrors = [];
const T = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
const addDays = (iso, n) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const fyOf = (iso) => (Number(iso.slice(5, 7)) >= 4 ? Number(iso.slice(0, 4)) + 1 : Number(iso.slice(0, 4)));
// The tax month (6th to 5th) 35 days back: its key is the month it ends in.
const back = addDays(T, -35);
const endKey = Number(back.slice(8, 10)) <= 5 ? back.slice(0, 7) : addDays(`${back.slice(0, 7)}-28`, 7).slice(0, 7);
const monthTo = `${endKey}-05`;
const billDate = addDays(monthTo, -20);

async function call(path, body, method = body ? 'POST' : 'GET') {
  return page.evaluate(
    async ([u, b, m]) => {
      const r = await fetch(`/api/t2t${u}`, { method: m, headers: { 'content-type': 'application/json', 'x-t2t-csrf': '1' }, body: b ? JSON.stringify(b) : undefined });
      return { status: r.status, body: await r.json().catch(() => null) };
    },
    [path, body, method],
  );
}
const must = async (p) => {
  const r = await p;
  assert.ok(r.status < 300, JSON.stringify(r));
  return r.body;
};

before(async () => {
  browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('console', (m) => m.type() === 'error' && consoleErrors.push(m.text()));
});
after(async () => browser?.close());

test('a UK contractor takes a CIS deduction from a subcontractor bill and files the monthly return', async () => {
  await page.goto(`${WEB}/register`);
  await page.getByLabel('Full name').fill('Colin Contractor');
  await page.getByLabel('Email').fill(`e2e-cis-${randomUUID()}@example.test`);
  await page.getByLabel('Password').fill('e2e-very-long-password');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.waitForURL(/\/onboarding|\/orgs/);
  await page.getByLabel('Country').selectOption('GB');
  await page.getByLabel('Organisation name').fill('E2E Builders Ltd');
  await page.getByRole('button', { name: 'Create organisation' }).click();
  await page.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const base = page.url();
  const B = `/v1/orgs/${base.split('/orgs/')[1]}`;
  if (fyOf(billDate) !== fyOf(T)) await call(`${B}/periods/fiscal-years`, { fiscalYear: fyOf(billDate) });
  const accounts = Object.fromEntries((await must(call(`${B}/accounts`))).map((a) => [a.code, a.id]));
  await must(call(`${B}/contacts`, { name: 'Brick Layers Ltd', isVendor: true }));
  consoleErrors.length = 0;

  await page.goto(base);
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Construction Industry Scheme', exact: true }).click();
  await page.getByRole('heading', { name: 'Construction Industry Scheme', exact: true }).waitFor();
  await page.getByLabel('Employer PAYE reference').fill('123/AB45678');
  await page.getByLabel('Accounts Office reference').fill('123PA00045678');
  await page.getByRole('button', { name: 'Set up CIS' }).click();
  await page.getByText('Deductions account: 2330 CIS deductions payable').waitFor();

  await page.getByLabel('Vendor', { exact: true }).selectOption({ label: 'Brick Layers Ltd' });
  await page.getByLabel('Verification status').selectOption('NET');
  await page.getByLabel('UTR (10 digits)').fill('98765 43210');
  await page.getByLabel('Verification number').fill('V1234567890');
  await page.getByRole('button', { name: 'Save subcontractor' }).click();
  const subs = page.getByRole('table', { name: 'CIS subcontractors' });
  await subs.getByText('•••••• 3210').waitFor();
  assert.doesNotMatch(await subs.innerText(), /9876543210/);

  const vendor = (await must(call(`${B}/contacts?role=vendor`))).find((v) => v.name === 'Brick Layers Ltd').id;
  const bill = await must(
    call(`${B}/purchases/documents`, {
      kind: 'BILL',
      contactId: vendor,
      issueDate: billDate,
      dueDate: addDays(billDate, 30),
      post: true,
      lines: [{ accountId: accounts['6600'], description: 'Brickwork labour and blocks', quantity: '1', unitPrice: '1000.00' }],
    }),
  );
  await page.getByLabel('Tax month').selectOption(endKey);
  const waiting = page.getByRole('table', { name: 'Bills waiting for a CIS deduction' });
  await waiting.waitFor();
  assert.match(await waiting.innerText(), /Brick Layers Ltd[\s\S]*1,000\.00[\s\S]*20%[\s\S]*200\.00/);
  await waiting.getByRole('button', { name: 'Take deduction' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Materials the subcontractor bought').fill('250');
  await dialog.getByLabel('Payment date').fill(monthTo);
  await dialog.getByText(/Deduction .*150\.00.*pay the subcontractor .*850\.00/).waitFor();
  await dialog.getByRole('button', { name: 'Take deduction' }).click();
  await dialog.waitFor({ state: 'hidden' });

  const ret = page.getByRole('table', { name: 'CIS monthly return' });
  await ret.waitFor();
  assert.match(await ret.innerText(), /Brick Layers Ltd[\s\S]*1,000\.00[\s\S]*250\.00[\s\S]*150\.00/);
  await page.getByRole('table', { name: 'CIS deductions in the month' }).getByText(bill.number).waitFor();
  const after = await must(call(`${B}/purchases/documents/${bill.id}`));
  assert.equal(after.amountDue, '850.00');

  await page.getByLabel('Filed with HMRC on').fill(T);
  await page.getByLabel('HMRC reference').fill('E2E-ACK-1');
  await page.getByRole('button', { name: 'Record as filed' }).click();
  await page.getByText(/Filed on .*reference E2E-ACK-1/).waitFor();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/cis.png`, fullPage: true });

  await ret.getByRole('button', { name: 'Statement' }).click();
  const st = page.getByRole('dialog');
  await st.getByText('E2E Builders Ltd', { exact: true }).waitFor();
  assert.match(await st.innerText(), /UTR ending 3210[\s\S]*Total[\s\S]*1,000\.00[\s\S]*250\.00[\s\S]*150\.00/);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/cis-statement.png` });
  assert.deepEqual(consoleErrors, []);
});
