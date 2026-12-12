/**
 * Browser end-to-end test for risk checks (RISK-006/009/010/011): an owner sets bills of 50,000
 * or more to need approval, approves their own bill at once and posts another just under the
 * level, then opens Risk checks from Governance and sees the approval patterns, supplier
 * concentration and the first-digit test. Real Next.js app → real API → real MongoDB.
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

async function call(path, body, method = body ? 'POST' : 'GET') {
  return page.evaluate(
    async ([u, b, m]) => {
      const r = await fetch(`/api/t2t${u}`, { method: m, headers: { 'content-type': 'application/json', 'x-t2t-csrf': '1' }, body: b ? JSON.stringify(b) : undefined });
      return { status: r.status, body: await r.json().catch(() => null) };
    },
    [path, body, method],
  );
}
const must = async (p) => { const r = await p; assert.ok(r.status < 300, JSON.stringify(r)); return r.body; };

before(async () => {
  browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('console', (m) => m.type() === 'error' && consoleErrors.push(m.text()));
});
after(async () => browser?.close());

test('risk checks show approval patterns and supplier concentration', async () => {
  await page.goto(`${WEB}/register`);
  await page.getByLabel('Full name').fill('Rhea Riskwatch');
  await page.getByLabel('Email').fill(`e2e-risk-${randomUUID()}@example.test`);
  await page.getByLabel('Password').fill('e2e-very-long-password');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.waitForURL(/\/onboarding|\/orgs/);
  await page.getByLabel('Organisation name').fill('E2E Risk Co');
  await page.getByRole('button', { name: 'Create organisation' }).click();
  await page.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const base = page.url();
  const orgId = base.split('/orgs/')[1];
  const B = `/v1/orgs/${orgId}`;
  const accounts = (await call(`${B}/accounts`)).body;
  const acc = (code) => (accounts.accounts ?? accounts).find((a) => a.code === code).id;
  const vendor = (name) => must(call(`${B}/contacts`, { name, isVendor: true }));
  const bill = (who, amount, post = true) => must(call(`${B}/purchases/documents`, { kind: 'BILL', contactId: who.id, issueDate: addDays(T, -5), post, lines: [{ accountId: acc('6600'), quantity: '1', unitPrice: amount }] }));
  const banyan = await vendor('Banyan Traders');
  const cedar = await vendor('Cedar Co');
  await must(call(`${B}/approval-policies/BILL`, { minAmount: '50000', requireDifferentApprover: false }, 'PUT'));
  const big = await bill(banyan, '60000', false);
  const req = await must(call(`${B}/approvals`, { documentId: big.id }));
  await must(call(`${B}/approvals/${req.id}/approve`, { post: true }));
  await bill(banyan, '49000');
  await bill(cedar, '10000');

  await page.getByRole('link', { name: 'Risk checks', exact: true }).first().click();
  await page.waitForURL(/\/risk-checks$/);
  const approvals = page.getByRole('table', { name: 'Approval patterns' });
  await approvals.waitFor();
  const text = (await approvals.locator('tbody tr').allInnerTexts()).join('\n');
  assert.match(text, /Approved own request/);
  assert.match(text, /Approved by the person who asked for approval/);
  assert.match(text, /Rhea Riskwatch/);
  assert.match(text, /Approved very quickly/);
  assert.match(text, /Just under an approval level/);

  const suppliers = page.getByRole('table', { name: 'Largest suppliers' });
  const rows = await suppliers.locator('tbody tr').allInnerTexts();
  assert.match(rows[0], /Banyan Traders[\s\S]*₹1,09,000\.00[\s\S]*91\.6%/);
  assert.match(rows[1], /Cedar Co[\s\S]*8\.4%/);
  await page.getByText('Too few amounts').waitFor();
  assert.equal(await page.getByRole('table', { name: 'First digits of amounts' }).locator('tbody tr').count(), 9);
  await page.getByText('No payroll anomalies').waitFor();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/risk-checks.png`, fullPage: true });

  await suppliers.getByRole('link', { name: 'Cedar Co' }).click();
  await page.waitForURL(new RegExp(`/purchases/vendors/${cedar.id}`));
  assert.deepEqual(consoleErrors, []);
});
