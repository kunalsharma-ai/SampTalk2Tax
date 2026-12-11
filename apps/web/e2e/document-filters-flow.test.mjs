/**
 * Browser end-to-end test for the advanced filters, date selector, sortable headings and the
 * loading, empty and error states (DS-007/008/011/025/026/027) on the invoice list: an owner
 * searches, picks a financial-year preset and a total range, removes filters by their chips,
 * sorts by total and sees an empty list and a failed load explained, with a way to try again.
 * Real Next.js app → real API → real MongoDB.
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright';

const WEB = process.env.WEB_URL ?? 'http://localhost:3000';
const SHOTS = process.env.E2E_SCREENSHOTS;
const T = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
const daysBefore = (n) => new Date(Date.parse(`${T}T00:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10);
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

before(async () => {
  browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('console', (m) => m.type() === 'error' && consoleErrors.push(m.text()));
});
after(async () => browser?.close());

test('an owner narrows the invoice list with filters and sorts it', async () => {
  await page.goto(`${WEB}/register`);
  await page.getByLabel('Full name').fill('Fiona Filters');
  await page.getByLabel('Email').fill(`e2e-filters-${randomUUID()}@example.test`);
  await page.getByLabel('Password').fill('e2e-very-long-password');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.waitForURL(/\/onboarding|\/orgs/);
  await page.getByLabel('Organisation name').fill('E2E Filter Traders');
  await page.getByRole('button', { name: 'Create organisation' }).click();
  await page.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const base = page.url();
  const B = `/v1/orgs/${base.split('/orgs/')[1]}`;
  const acc = Object.fromEntries((await call(`${B}/accounts`)).body.map((a) => [a.code, a.id]));
  const kapoor = (await call(`${B}/contacts`, { name: 'Kapoor Retail', isCustomer: true })).body.id;
  const mehta = (await call(`${B}/contacts`, { name: 'Mehta Exports', isCustomer: true })).body.id;
  for (const [contactId, issueDate, unitPrice, reference] of [
    [kapoor, daysBefore(3), '1200', 'PO-7781'],
    [kapoor, daysBefore(2), '25000', 'PO-7790'],
    [mehta, daysBefore(1), '4000', 'Export order 12'],
  ]) {
    const d = await call(`${B}/sales/documents`, { kind: 'INVOICE', contactId, issueDate, dueDate: T, reference, lines: [{ accountId: acc['4100'], description: 'Work', quantity: '1', unitPrice }] });
    assert.equal(d.status, 201, JSON.stringify(d.body));
    assert.equal((await call(`${B}/sales/documents/${d.body.id}/post`, {})).status, 200);
  }
  consoleErrors.length = 0;

  await page.goto(`${base}/sales/invoices`);
  const filters = page.getByRole('region', { name: 'Filter invoices and credit notes' });
  const rows = page.locator('main table tbody tr');
  await rows.nth(2).waitFor();
  assert.equal(await rows.count(), 3);

  // Search by customer, then by reference.
  await filters.getByRole('searchbox', { name: 'Search' }).fill('kapoor');
  await page.waitForURL(/q=kapoor/);
  await page.waitForFunction(() => document.querySelectorAll('main table tbody tr').length === 2);
  await filters.getByRole('searchbox', { name: 'Search' }).fill('PO-7790');
  await page.waitForFunction(() => document.querySelectorAll('main table tbody tr').length === 1);
  await page.locator('main table').getByText('PO-7790', { exact: true }).waitFor();
  await filters.getByRole('button', { name: 'Remove filter: Search: PO-7790' }).click();
  await page.waitForFunction(() => document.querySelectorAll('main table tbody tr').length === 3);
  assert.equal(await filters.getByRole('searchbox', { name: 'Search' }).inputValue(), '');

  // A total range, applied and then cleared by its chip.
  await filters.getByLabel('Total from', { exact: true }).fill('2000');
  await filters.getByLabel('Total up to', { exact: true }).fill('30000');
  await filters.getByRole('button', { name: 'Apply amounts' }).click();
  await page.waitForFunction(() => document.querySelectorAll('main table tbody tr').length === 2);
  await filters.getByRole('group', { name: 'Filters in use' }).getByText('Total from 2000').waitFor();

  // Sort by total: largest first, then smallest first.
  const total = page.getByRole('columnheader', { name: /Total/ });
  await total.getByRole('button').click();
  await page.waitForURL(/sort=total_desc/);
  assert.equal(await total.getAttribute('aria-sort'), 'descending');
  await page.waitForFunction(() => document.querySelector('main table tbody tr td')?.textContent?.trim() !== '');
  await page.locator('main table tbody tr').first().getByText('PO-7790').waitFor();
  await total.getByRole('button').click();
  await page.waitForURL(/sort=total_asc/);
  assert.equal(await total.getAttribute('aria-sort'), 'ascending');
  await page.locator('main table tbody tr').first().getByText('Export order 12').waitFor();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/document-filters.png`, fullPage: true });

  // A date preset: last financial year has none of these, so the list says so.
  await filters.getByLabel('Issue date', { exact: true }).selectOption('last_fiscal_year');
  await page.getByText('No invoices or credit notes match these filters.').waitFor();
  await filters.getByRole('button', { name: 'Clear all' }).click();
  await page.waitForFunction(() => document.querySelectorAll('main table tbody tr').length === 3);
  assert.equal(await filters.getByRole('group', { name: 'Filters in use' }).count(), 0);

  // This month (or the last 30 days) brings them back; the From and To fields show the range.
  await filters.getByLabel('Issue date', { exact: true }).selectOption('last_30_days');
  await page.waitForURL(/from=\d{4}-\d{2}-\d{2}&to=/);
  assert.equal(await filters.getByLabel('To date', { exact: true }).inputValue(), T);
  await page.waitForFunction(() => document.querySelectorAll('main table tbody tr').length === 3);
  assert.deepEqual(consoleErrors, []);

  // A filter the server refuses shows what failed and offers to try again.
  await page.goto(`${base}/sales/invoices?min=-5`);
  const failed = page.getByRole('alert').filter({ hasText: 'Could not load documents' });
  await failed.waitFor();
  await failed.getByRole('button', { name: 'Try again' }).waitFor();
});
