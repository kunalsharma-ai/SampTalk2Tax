/**
 * Browser end-to-end test for the organisation switcher (DS-013): a person in two organisations
 * opens the switcher, finds the other one by its currency, switches with the keyboard and stays on
 * the same section, switches back with the mouse from a record (landing on the list, not the record),
 * and closes it with Escape. Real Next.js app → real API → real MongoDB.
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright';

const WEB = process.env.WEB_URL ?? 'http://localhost:3000';
let browser, page;
const consoleErrors = [];
const T = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
const call = (path, body, method = body ? 'POST' : 'GET') =>
  page.evaluate(
    async ([u, b, m]) => {
      const r = await fetch(`/api/t2t${u}`, { method: m, headers: { 'content-type': 'application/json', 'x-t2t-csrf': '1' }, body: b ? JSON.stringify(b) : undefined });
      return { status: r.status, body: await r.json().catch(() => null) };
    },
    [path, body, method],
  );
const ok = (r, what) => {
  assert.ok(r.status < 300, `${what}: ${r.status} ${JSON.stringify(r.body)}`);
  return r.body;
};

before(async () => {
  browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('console', (m) => m.type() === 'error' && consoleErrors.push(m.text()));
});
after(async () => {
  await browser?.close();
});

test('a person switches between their organisations and keeps their place', async () => {
  await page.goto(`${WEB}/register`);
  await page.getByLabel('Full name').fill('Sam Switch');
  await page.getByLabel('Email').fill(`e2e-switch-${randomUUID()}@example.test`);
  await page.getByLabel('Password').fill('e2e-very-long-password');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.waitForURL(/\/onboarding|\/orgs/);
  await page.getByLabel('Organisation name').fill('E2E Switch Alpha Traders');
  await page.getByRole('button', { name: 'Create organisation' }).click();
  await page.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const alpha = page.url().split('/').pop();
  const beta = ok(await call('/v1/orgs', { name: 'E2E Switch Beta GmbH', countryCode: 'DE', functionalCurrency: 'EUR', fiscalYearStartMonth: 1 }), 'beta').id;
  const acc = Object.fromEntries((await call(`/v1/orgs/${alpha}/accounts`)).body.map((a) => [a.code, a.id]));
  const customer = ok(await call(`/v1/orgs/${alpha}/contacts`, { name: 'Switch Customer', isCustomer: true }), 'customer').id;
  const invoice = ok(
    await call(`/v1/orgs/${alpha}/sales/documents`, { kind: 'INVOICE', contactId: customer, issueDate: T, dueDate: T, lines: [{ accountId: acc['4100'], quantity: '1', unitPrice: '100' }] }),
    'invoice',
  ).id;

  await page.goto(`${WEB}/orgs/${alpha}/sales/invoices`);
  await page.getByRole('heading', { level: 1 }).waitFor();
  const trigger = page.getByRole('button', { name: /^Organisation: E2E Switch Alpha Traders .*Switch organisation/ });
  await trigger.click();
  const panel = page.getByRole('dialog', { name: 'Switch organisation' });
  const options = panel.getByRole('option');
  assert.equal(await options.count(), 2);
  await panel.getByRole('option', { name: /E2E Switch Alpha Traders/, selected: true }).waitFor();

  // Find Beta by its currency, then switch with the keyboard.
  await panel.getByRole('combobox', { name: 'Find an organisation' }).fill('eur');
  assert.equal(await options.count(), 1);
  await panel.getByRole('option', { name: /E2E Switch Beta GmbH.*DE · EUR/ }).waitFor();
  await page.keyboard.press('Enter');
  await page.waitForURL(`${WEB}/orgs/${beta}/sales/invoices`);
  await page.getByRole('button', { name: /^Organisation: E2E Switch Beta GmbH / }).waitFor();

  // Nothing matches: the list says so; Escape closes and gives focus back.
  await page.getByRole('button', { name: /^Organisation: E2E Switch Beta GmbH / }).click();
  await panel.getByRole('combobox').fill('no such company');
  await panel.getByText('No organisation matches.', { exact: true }).waitFor();
  await page.keyboard.press('Escape');
  await panel.waitFor({ state: 'detached' });
  assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('aria-haspopup')), 'dialog');

  // From a record in Alpha, switching lands on Beta's list, never on Alpha's record id.
  await page.goto(`${WEB}/orgs/${alpha}/sales/invoices/${invoice}`);
  await page.getByRole('heading', { level: 1 }).waitFor();
  await page.getByRole('button', { name: /^Organisation: E2E Switch Alpha Traders / }).click();
  await panel.getByRole('option', { name: /E2E Switch Beta GmbH/ }).click();
  await page.waitForURL(`${WEB}/orgs/${beta}/sales/invoices`);

  // Arrow keys move the highlight; the other organisation is one step away.
  await page.getByRole('button', { name: /^Organisation: E2E Switch Beta GmbH / }).click();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  await page.waitForURL(`${WEB}/orgs/${alpha}/sales/invoices`);

  assert.deepEqual(consoleErrors, []);
});
