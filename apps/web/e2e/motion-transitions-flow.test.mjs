/**
 * Browser end-to-end test for motion that explains (DS-028..036): with motion allowed, a new risk
 * alert from a check run slides in and glows once while the ones already there stay still; a
 * scenario's figures count to their new values and tint the way they moved, settling on the exact
 * figure; a drill-down opens from the figure picked. On a device that asks for reduced motion the
 * same changes happen at once. Real Next.js app → real API → real MongoDB.
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright';

const WEB = process.env.WEB_URL ?? 'http://localhost:3000';
let browser, page;
const consoleErrors = [];
const T = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
const addDays = (iso, d) => new Date(Date.parse(`${iso}T00:00:00Z`) + d * 86_400_000).toISOString().slice(0, 10);
const shift = (month, by) => {
  const t = +month.slice(0, 4) * 12 + (+month.slice(5, 7) - 1) + by;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`;
};
const fyOf = (month) => +month.slice(0, 4) + (+month.slice(5, 7) >= 4 ? 1 : 0);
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
/** Records, from now on, whether any figure was caught counting (data-moving) and which tints were used. */
const watchMotion = () =>
  page.evaluate(() => {
    window.__moved = { counting: false, tints: [] };
    new MutationObserver((list) => {
      const look = (el) => {
        if (!(el instanceof HTMLElement)) return;
        for (const x of [el, ...el.querySelectorAll('[data-moving], .t2t-flash-up, .t2t-flash-down')]) {
          if (x.dataset.moving === 'true') window.__moved.counting = true;
          for (const c of ['t2t-flash-up', 't2t-flash-down']) if (x.classList.contains(c) && !window.__moved.tints.includes(c)) window.__moved.tints.push(c);
        }
      };
      for (const m of list) {
        look(m.target);
        for (const n of m.addedNodes) look(n);
      }
    }).observe(document.body, { subtree: true, attributes: true, childList: true, characterData: true });
  });
const moved = () => page.evaluate(() => window.__moved);

before(async () => {
  browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'no-preference' });
  page.on('console', (m) => m.type() === 'error' && consoleErrors.push(m.text()));
});
after(async () => {
  await browser?.close();
});

test('new alerts arrive, scenario figures count to their new values, drill-downs open from their figure, and all of it keeps still when asked', async () => {
  await page.goto(`${WEB}/register`);
  await page.getByLabel('Full name').fill('Mira Motion');
  await page.getByLabel('Email').fill(`e2e-motion2-${randomUUID()}@example.test`);
  await page.getByLabel('Password').fill('e2e-very-long-password');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.waitForURL(/\/onboarding|\/orgs/);
  await page.getByLabel('Organisation name').fill('E2E Motion Explains Co');
  await page.getByRole('button', { name: 'Create organisation' }).click();
  await page.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const orgId = page.url().split('/').pop();
  const base = `/v1/orgs/${orgId}`;
  assert.equal(await page.evaluate(() => document.documentElement.dataset.motion), 'full');
  const acc = Object.fromEntries((await call(`${base}/accounts`)).body.map((a) => [a.code, a.id]));
  const last = shift(T.slice(0, 7), -1);
  const have = new Set((await call(`${base}/periods`)).body.map((p) => p.fiscalYear));
  for (const fy of new Set([fyOf(last), fyOf(T.slice(0, 7)), fyOf(addDays(T, -20).slice(0, 7))])) if (!have.has(fy)) ok(await call(`${base}/periods/fiscal-years`, { fiscalYear: fy }), 'fiscal year');
  ok(
    await call(`${base}/journals`, {
      date: `${last}-15`,
      post: true,
      memo: 'Capital',
      lines: [
        { accountId: acc['1120'], debit: '1000000.00' },
        { accountId: acc['3100'], credit: '1000000.00' },
      ],
    }),
    'capital',
  );
  ok(
    await call(`${base}/journals`, {
      date: `${last}-16`,
      post: true,
      memo: 'Sales',
      lines: [
        { accountId: acc['1120'], debit: '300000.00' },
        { accountId: acc['4100'], credit: '300000.00' },
      ],
    }),
    'sales',
  );
  ok(
    await call(`${base}/journals`, {
      date: `${last}-17`,
      post: true,
      memo: 'Rent',
      lines: [
        { accountId: acc['6200'], debit: '30000.00' },
        { accountId: acc['1120'], credit: '30000.00' },
      ],
    }),
    'rent',
  );

  // DS-031: a duplicate bill found by a check run slides in; nothing was there before.
  await page.goto(`${WEB}/orgs/${orgId}/alerts`);
  await page.getByText('Nothing needs attention', { exact: true }).waitFor();
  const vendor = ok(await call(`${base}/contacts`, { name: 'Cedar Hardware', isVendor: true }), 'vendor').id;
  for (const [d, ref] of [
    [-4, 'CH-881'],
    [-2, 'CH-882'],
  ])
    ok(
      await call(`${base}/purchases/documents`, {
        kind: 'BILL',
        contactId: vendor,
        issueDate: addDays(T, d),
        reference: ref,
        post: true,
        lines: [{ accountId: acc['6400'], quantity: '1', unitPrice: '23600.00' }],
      }),
      'bill',
    );
  await page.getByRole('button', { name: 'Run checks now' }).click();
  const fresh = page.getByRole('list', { name: 'Alerts' }).locator('li[data-new="true"]');
  await fresh.first().waitFor();
  assert.match(await fresh.first().getAttribute('class'), /t2t-alert-new/);
  const names = await fresh.first().evaluate((li) => li.getAnimations().map((a) => a.animationName));
  assert.deepEqual(names.sort(), ['t2t-arrive', 't2t-glow']);
  // Opening the page again shows the same alerts without the arrival.
  await page.reload();
  await page.getByRole('list', { name: 'Alerts' }).getByRole('listitem').first().waitFor();
  assert.equal(await page.locator('li[data-new="true"]').count(), 0);

  // DS-034: a scenario's figures count to their new values and tint the way they moved.
  await page.goto(`${WEB}/orgs/${orgId}/planning/twin`);
  const hire = page.getByRole('list', { name: 'Templates' }).getByRole('listitem').filter({ hasText: 'Hire a team' });
  await hire.getByRole('link', { name: 'Use this template' }).click();
  const change = page.getByRole('listitem', { name: 'Change 1: Hiring' });
  await change.getByLabel('People').waitFor();
  const table = page.getByRole('table', { name: 'Projection by month' });
  await table.locator('tbody tr').first().waitFor();
  const endCash = page.getByText('Cash at the end', { exact: true }).locator('xpath=..');
  const before5 = await endCash.locator('.num').innerText();
  await watchMotion();
  await change.getByLabel('People').fill('9');
  await page.waitForFunction((b) => {
    const el = [...document.querySelectorAll('p,span,div')].find((x) => x.textContent === 'Cash at the end')?.parentElement?.querySelector('.num');
    return el && el.textContent !== b && !el.closest('[data-moving]') && el.getAttribute('data-moving') !== 'true';
  }, before5);
  await page.waitForTimeout(900);
  const m1 = await moved();
  assert.equal(m1.counting, true, 'the figure counted to its new value');
  assert.ok(m1.tints.includes('t2t-flash-down'), 'more people leaves less cash: tinted down');
  // It settles on the exact figure the twin worked out.
  const settled = await endCash.locator('.num').innerText();
  await page.waitForTimeout(400);
  assert.equal(await endCash.locator('.num').innerText(), settled);
  assert.match(settled, /^-?₹[\d,]+\.\d{2}$/);

  // DS-035: the accounts behind a waterfall figure open from it.
  await page.goto(`${WEB}/orgs/${orgId}/reports/visuals`);
  const steps = page.getByRole('table', { name: 'Waterfall steps' });
  await steps.getByRole('button').first().click();
  const drill = page.getByRole('region', { name: 'Accounts behind the figure' });
  await drill.waitFor();
  assert.match(await drill.getAttribute('class'), /t2t-drill-in/);

  // Reduced motion: the same change happens at once, with nothing counting.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(`${WEB}/orgs/${orgId}/planning/twin`);
  await hire.getByRole('link', { name: 'Use this template' }).click();
  await change.getByLabel('People').waitFor();
  await table.locator('tbody tr').first().waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.dataset.motion), 'reduced');
  await watchMotion();
  const b2 = await endCash.locator('.num').innerText();
  await change.getByLabel('People').fill('9');
  await page.waitForFunction((b) => [...document.querySelectorAll('p,span,div')].find((x) => x.textContent === 'Cash at the end')?.parentElement?.querySelector('.num')?.textContent !== b, b2);
  await page.waitForTimeout(500);
  assert.equal((await moved()).counting, false, 'nothing counts under reduced motion');
  assert.equal(await endCash.locator('.num').innerText(), settled);

  assert.deepEqual(consoleErrors, []);
});
