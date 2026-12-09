/**
 * Browser end-to-end test for modules (NAV-048): a new owner of a small software business sees
 * the suggestion to leave payroll off, turns Payroll and Planning off, and the menu loses both
 * groups while the books stay; turning Planning back on brings it back.
 * Real Next.js app → real API → real MongoDB.
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright';

const WEB = process.env.WEB_URL ?? 'http://localhost:3000';
const SHOTS = process.env.E2E_SCREENSHOTS;
let browser, page;
const consoleErrors = [];

async function call(path, method = 'GET', body) {
  return page.evaluate(
    async ([u, m, b]) => {
      const r = await fetch(`/api/t2t${u}`, { method: m, headers: { 'x-t2t-csrf': '1', ...(b ? { 'content-type': 'application/json' } : {}) }, body: b ? JSON.stringify(b) : undefined });
      return { status: r.status, body: await r.json().catch(() => null) };
    },
    [path, method, body],
  );
}

before(async () => {
  browser = await chromium.launch();
  page = await (await browser.newContext({ viewport: { width: 1440, height: 1000 } })).newPage();
  page.on('console', (m) => m.type() === 'error' && consoleErrors.push(m.text()));
});
after(async () => browser?.close());

test('an owner turns off the modules the business does not use', async () => {
  await page.goto(`${WEB}/register`);
  await page.getByLabel('Full name').fill('Mira Modules');
  await page.getByLabel('Email').fill(`e2e-modules-${randomUUID()}@example.test`);
  await page.getByLabel('Password').fill('e2e-very-long-password');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.waitForURL(/\/onboarding/);
  await page.getByLabel('Organisation name').fill('E2E Modules Co');
  await page.getByRole('button', { name: 'Create organisation' }).click();
  await page.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const orgId = page.url().split('/').pop();
  const profile = await call(`/v1/orgs/${orgId}/setup/profile`, 'PUT', { industry: 'SOFTWARE', size: 'MICRO', framework: 'IND_AS', aiPreference: 'ADVISE' });
  assert.equal(profile.status, 200);

  const nav = page.getByRole('navigation').first();
  await nav.getByText('Payroll', { exact: true }).waitFor();
  await nav.getByRole('link', { name: 'Modules', exact: true }).click();
  await page.waitForURL(new RegExp(`/orgs/${orgId}/settings/modules$`));
  await page.getByRole('heading', { name: 'Modules', exact: true }).waitFor();
  const suggested = page.getByRole('region', { name: 'Suggested for your business' });
  await suggested.getByText('Turn off Payroll.', { exact: true }).waitFor();
  const list = page.getByRole('region', { name: 'Modules in the menu' });
  assert.equal(await list.getByText('Always on', { exact: true }).count(), 4);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/modules.png`, fullPage: true });

  await suggested.getByRole('button', { name: 'Turn off Payroll' }).click();
  await list.getByLabel('Show Planning in the menu').uncheck();
  await list.getByRole('button', { name: 'Save modules' }).click();
  await list.getByText(/^Last changed /).waitFor();
  await nav.getByText('Payroll', { exact: true }).waitFor({ state: 'detached' });
  assert.equal(await nav.getByText('Planning', { exact: true }).count(), 0);
  await nav.getByText('Accounting', { exact: true }).waitFor();
  assert.equal(await list.getByLabel('Show Payroll in the menu').isChecked(), false);

  // The pages still open by link, and turning Planning back on brings it back.
  await page.goto(`${WEB}/orgs/${orgId}/planning/budgets`);
  await page.getByRole('heading', { name: 'Budgets', exact: true }).waitFor();
  await page.goto(`${WEB}/orgs/${orgId}/settings/modules`);
  await page.getByRole('region', { name: 'Modules in the menu' }).getByLabel('Show Planning in the menu').check();
  await page.getByRole('region', { name: 'Modules in the menu' }).getByRole('button', { name: 'Save modules' }).click();
  await page.getByRole('navigation').first().getByText('Planning', { exact: true }).waitFor();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/modules-saved.png`, fullPage: true });
  const audit = await call(`/v1/orgs/${orgId}/audit-events?limit=20`);
  const items = Array.isArray(audit.body) ? audit.body : audit.body.items;
  assert.equal(items.filter((e) => e.action === 'org.modules_changed').length, 2);
  assert.deepEqual(consoleErrors, []);
});
