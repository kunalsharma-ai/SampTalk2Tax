/**
 * Every page in the main navigation opens (NAV-003..045): an owner of a new Indian organisation and
 * an owner of a new UK organisation follow each link the sidebar shows them, and every page must
 * show its heading without an API failure, a failed request or a console error. Real Next.js app
 * → real API → real MongoDB, nothing stubbed. Pages a plan does not include show their upgrade
 * notice instead, which counts as opening.
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright';

const WEB = process.env.WEB_URL ?? 'http://localhost:3000';
let browser;

before(async () => {
  browser = await chromium.launch();
});
after(async () => browser?.close());

async function owner(country, name) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.goto(`${WEB}/register`);
  await page.getByLabel('Full name').fill(`${name} Owner`);
  await page.getByLabel('Email').fill(`e2e-sweep-${country.toLowerCase()}-${randomUUID()}@example.test`);
  await page.getByLabel('Password').fill('e2e-very-long-password');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.waitForURL(/\/onboarding|\/orgs/);
  if (country !== 'IN') await page.getByLabel('Country').selectOption(country);
  await page.getByLabel('Organisation name').fill(name);
  await page.getByRole('button', { name: 'Create organisation' }).click();
  await page.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  return page;
}

/** Opens each sidebar link and returns the problems found, one line per page. */
async function sweep(page) {
  const links = await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link')
    .evaluateAll((as) => as.map((a) => ({ href: a.getAttribute('href'), label: a.textContent.trim() })));
  const unique = [...new Map(links.filter((l) => l.href?.startsWith('/orgs/')).map((l) => [l.href, l])).values()];
  assert.ok(unique.length > 100, `expected the full menu, found ${unique.length} links`);
  const problems = [];
  let current = null;
  page.on('console', (m) => m.type() === 'error' && current && current.errors.push(`console: ${m.text().slice(0, 200)}`));
  page.on('pageerror', (e) => current && current.errors.push(`page error: ${e.message.slice(0, 200)}`));
  page.on('response', (r) => {
    if (!current || !r.url().includes('/api/t2t/')) return;
    if (r.status() >= 500 || r.status() === 404 || r.status() === 400 || r.status() === 422) current.errors.push(`${r.status()} ${new URL(r.url()).pathname.replace(/^\/api\/t2t/, '')}`);
  });
  for (const l of unique) {
    current = { errors: [] };
    const res = await page.goto(`${WEB}${l.href}`);
    if (!res || res.status() >= 400) current.errors.push(`page answered ${res?.status()}`);
    try {
      await page.locator('main h1').first().waitFor({ timeout: 15_000 });
      await page.waitForLoadState('networkidle', { timeout: 10_000 }).catch(() => {});
    } catch {
      current.errors.push('no heading');
    }
    const alerts = await page.locator('main [role="alert"]').allInnerTexts();
    for (const a of alerts) if (/could not|failed|went wrong/i.test(a)) current.errors.push(`alert: ${a.replace(/\s+/g, ' ').slice(0, 160)}`);
    if (current.errors.length) problems.push(`${l.label} (${l.href.replace(/^\/orgs\/[0-9a-f-]+/, '')}): ${[...new Set(current.errors)].join('; ')}`);
  }
  current = null;
  return { count: unique.length, problems };
}

test('every page in an Indian organisation’s menu opens cleanly', { timeout: 900_000 }, async () => {
  const page = await owner('IN', 'E2E Sweep Traders Pvt Ltd');
  const { count, problems } = await sweep(page);
  assert.deepEqual(problems, [], `${problems.length} of ${count} pages had problems:\n${problems.join('\n')}`);
});

test('every page in a UK organisation’s menu opens cleanly', { timeout: 900_000 }, async () => {
  const page = await owner('GB', 'E2E Sweep Trading Ltd');
  const { count, problems } = await sweep(page);
  assert.deepEqual(problems, [], `${problems.length} of ${count} pages had problems:\n${problems.join('\n')}`);
});
