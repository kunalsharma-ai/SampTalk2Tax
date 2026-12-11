/**
 * Browser end-to-end test for agent status indicators (DS-016): an owner sees every AI agent off
 * until AI is turned on, then ready; one agent switched off shows as off; each agent's own page
 * shows its status, and the strip links there. Real Next.js app → real API → real MongoDB.
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright';

const WEB = process.env.WEB_URL ?? 'http://localhost:3000';
let browser, page;
const consoleErrors = [];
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

test('an owner sees each AI agent’s status, in the control center and where each agent works', async () => {
  await page.goto(`${WEB}/register`);
  await page.getByLabel('Full name').fill('Asha Agents');
  await page.getByLabel('Email').fill(`e2e-agents-${randomUUID()}@example.test`);
  await page.getByLabel('Password').fill('e2e-very-long-password');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.waitForURL(/\/onboarding|\/orgs/);
  await page.getByLabel('Organisation name').fill('E2E Agent Status Co');
  await page.getByRole('button', { name: 'Create organisation' }).click();
  await page.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const orgId = page.url().split('/').pop();
  const base = `/v1/orgs/${orgId}`;

  await page.goto(`${WEB}/orgs/${orgId}/ai-control`);
  const strip = page.getByRole('list', { name: 'AI agents now' });
  await strip.getByRole('status', { name: /^Bank reconciliation agent: Off\. AI is off for this organisation\.$/ }).waitFor();
  assert.equal(await strip.getByRole('listitem').count(), 5);
  assert.equal(await strip.getByRole('status', { name: /: Off\./ }).count(), 5);

  ok(await call(`${base}/copilot/settings`, { enabled: true }, 'PUT'), 'AI on');
  ok(await call(`${base}/ai-control/agents/BANKING`, { enabled: false, monthlyTokenLimit: null }, 'PUT'), 'banking off');
  await page.reload();
  await strip.getByRole('status', { name: 'Collections agent: Ready. On and ready; nothing running or waiting.' }).waitFor();
  await strip.getByRole('status', { name: 'Bank reconciliation agent: Off. This agent is turned off in the AI control center.' }).waitFor();
  assert.equal(await strip.getByRole('status', { name: /: Ready\./ }).count(), 4);

  // Each agent's page carries its status; the strip links there.
  await strip.getByRole('link', { name: /Collections agent/ }).click();
  await page.waitForURL(/\/sales\/collections$/);
  await page
    .getByTestId('agent-status-COLLECTIONS')
    .getByRole('status', { name: /^Collections agent: Ready/ })
    .waitFor();
  await page.goto(`${WEB}/orgs/${orgId}/close`);
  await page
    .getByTestId('agent-status-CLOSE')
    .getByRole('status', { name: /^Month-end close agent: Ready/ })
    .waitFor();
  await page.goto(`${WEB}/orgs/${orgId}/copilot`);
  await page
    .getByTestId('agent-status-COPILOT')
    .getByRole('status', { name: /^Finance copilot: Ready/ })
    .waitFor();

  // The emergency stop turns every indicator off.
  ok(await call(`${base}/ai-control/stop`, { reason: 'Checking something' }), 'stop');
  await page.goto(`${WEB}/orgs/${orgId}/ai-control`);
  await strip.getByRole('status', { name: /^Virtual CFO: Off\./ }).waitFor();
  assert.equal(await strip.getByRole('status', { name: /: Off\./ }).count(), 5);

  assert.deepEqual(consoleErrors, []);
});
