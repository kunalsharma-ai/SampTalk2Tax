/**
 * Browser end-to-end test for the notification center (DS-019/DS-020): an owner given an overdue
 * task sees the bell count it in red, opens the panel, reads the task as critical, marks
 * everything seen and the count goes; a new task brings it back, and choosing a notice opens it.
 * Real Next.js app → real API → real MongoDB.
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright';

const WEB = process.env.WEB_URL ?? 'http://localhost:3000';
const SHOTS = process.env.E2E_SCREENSHOTS;
const T = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
const yesterday = new Date(Date.parse(`${T}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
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

test('an owner reads, clears and follows notifications from the bell', async () => {
  await page.goto(`${WEB}/register`);
  await page.getByLabel('Full name').fill('Nina Notices');
  await page.getByLabel('Email').fill(`e2e-bell-${randomUUID()}@example.test`);
  await page.getByLabel('Password').fill('e2e-very-long-password');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.waitForURL(/\/onboarding|\/orgs/);
  await page.getByLabel('Organisation name').fill('E2E Bell Traders');
  await page.getByRole('button', { name: 'Create organisation' }).click();
  await page.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const base = page.url();
  const B = `/v1/orgs/${base.split('/orgs/')[1]}`;
  const me = (await call('/v1/auth/me')).body;
  const userId = me.user?.id ?? me.id;
  assert.equal((await call(`${B}/tasks`, { title: 'File the TDS return', assignTo: { userId }, dueDate: yesterday })).status, 201);
  consoleErrors.length = 0;

  await page.reload();
  const bell = page.getByRole('button', { name: /^Notifications/ });
  await page.getByRole('button', { name: 'Notifications, 1 unread' }).waitFor();
  assert.match(await page.getByTestId('notification-count').getAttribute('class'), /bg-negative/);

  await bell.click();
  const panel = page.getByRole('dialog', { name: 'Notifications' });
  const task = panel.getByRole('link', { name: /File the TDS return/ });
  await task.waitFor();
  assert.match(await task.innerText(), /Task/);
  assert.match(await task.innerText(), /Due /);
  await panel.getByRole('img', { name: 'Unread' }).waitFor();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/notification-center.png` });

  await panel.getByRole('button', { name: 'Mark all as seen' }).click();
  await page.getByRole('button', { name: 'Notifications', exact: true }).waitFor();
  assert.equal(await page.getByTestId('notification-count').count(), 0);
  assert.equal(await panel.getByRole('img', { name: 'Unread' }).count(), 0);

  // Escape closes the panel and gives focus back to the bell.
  await page.keyboard.press('Escape');
  assert.equal(await panel.count(), 0);
  assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('aria-label')), 'Notifications');

  // A new task counts again, and choosing it opens it.
  assert.equal((await call(`${B}/tasks`, { title: 'Reply to the GST notice', assignTo: { userId } })).status, 201);
  await page.reload();
  await page.getByRole('button', { name: 'Notifications, 1 unread' }).click();
  await page
    .getByRole('dialog', { name: 'Notifications' })
    .getByRole('link', { name: /Reply to the GST notice/ })
    .click();
  await page.waitForURL(/\/tasks/);
  assert.equal(await page.getByRole('dialog', { name: 'Notifications' }).count(), 0);
  assert.deepEqual(consoleErrors, []);
});
