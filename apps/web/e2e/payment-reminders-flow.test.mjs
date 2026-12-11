/**
 * Browser end-to-end test for payment reminder sequences (AR-024): an owner has two customers
 * with overdue invoices (20 and 4 days), changes the first stage's subject, turns the sequence
 * on, sends the reminders due now and the emails arrive (firm for the older, friendly for the
 * newer); sending again sends nothing; the owner records a promise to pay, which shows as open.
 * Real Next.js app → real API → real MongoDB → nodemailer → a local SMTP server run here
 * (test-support/smtp-stand-in.mjs). The API must run with SMTP_URL=smtp://127.0.0.1:4556 and
 * EMAIL_FROM set, as in CI.
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright';
import { startSmtpStandIn } from '../../../test-support/smtp-stand-in.mjs';

const WEB = process.env.WEB_URL ?? 'http://localhost:3000';
const SHOTS = process.env.E2E_SCREENSHOTS;
const SMTP_PORT = Number(process.env.SMTP_STAND_IN_PORT ?? 4556);
let browser, page, smtp;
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
const must = async (p) => {
  const r = await p;
  assert.ok(r.status < 300, JSON.stringify(r));
  return r.body;
};

before(async () => {
  smtp = await startSmtpStandIn(SMTP_PORT);
  browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('console', (m) => m.type() === 'error' && consoleErrors.push(m.text()));
});
after(async () => {
  await browser?.close();
  await smtp?.close();
});

test('an owner turns on payment reminders, sends them, and records a promise to pay', async () => {
  await page.goto(`${WEB}/register`);
  await page.getByLabel('Full name').fill('Rekha Reminders');
  await page.getByLabel('Email').fill(`e2e-reminders-${randomUUID()}@example.test`);
  await page.getByLabel('Password').fill('e2e-very-long-password');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.waitForURL(/\/onboarding|\/orgs/);
  await page.getByLabel('Organisation name').fill('E2E Reminders Co');
  await page.getByRole('button', { name: 'Create organisation' }).click();
  await page.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const base = page.url();
  const B = `/v1/orgs/${base.split('/orgs/')[1]}`;
  const accounts = (await call(`${B}/accounts`)).body;
  const acc = (code) => (accounts.accounts ?? accounts).find((a) => a.code === code).id;
  const fy = await must(call(`${B}/periods`));
  if (!fy.some((p) => p.startDate <= addDays(T, -60))) await call(`${B}/periods/fiscal-years`, { fiscalYear: Number(fy[0].startDate.slice(0, 4)) - 1 });
  const tag = randomUUID().slice(0, 8);
  const anand = await must(call(`${B}/contacts`, { name: 'Anand Traders', isCustomer: true, email: `pay-${tag}@anand.test` }));
  const bose = await must(call(`${B}/contacts`, { name: 'Bose Retail', isCustomer: true, email: `ap-${tag}@bose.test` }));
  const invoice = (contactId, dueDate, amount) =>
    must(call(`${B}/sales/documents`, { kind: 'INVOICE', contactId, issueDate: addDays(dueDate, -30), dueDate, post: true, lines: [{ accountId: acc('4100'), quantity: '1', unitPrice: amount }] }));
  await invoice(anand.id, addDays(T, -20), '25000');
  await invoice(bose.id, addDays(T, -4), '8000');
  consoleErrors.length = 0;

  await page.goto(`${base}/sales/payment-reminders`);
  const due = page.getByRole('table', { name: 'Customers due a reminder' });
  await due.waitFor();
  const rows = due.locator('tbody tr');
  assert.equal(await rows.count(), 2);
  assert.match(await rows.nth(0).innerText(), /Anand Traders[\s\S]*2\. Firm[\s\S]*25,000\.00/);
  assert.match(await rows.nth(1).innerText(), /Bose Retail[\s\S]*1\. Friendly[\s\S]*8,000\.00/);

  await page.getByLabel('Stage 1 subject').fill('A gentle note: {currency} {total} is overdue');
  await page.getByLabel('Send reminders automatically every hour').check();
  await page.getByRole('button', { name: 'Save sequence' }).click();
  await page.getByText('Sequence saved.').waitFor();
  await page.getByText('Sent every hour in the background').waitFor();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/payment-reminders-due.png`, fullPage: true });

  const before = smtp.messages.length;
  await page.getByRole('button', { name: 'Send now' }).click();
  await page.getByText('Sent 2, failed 0, skipped 0.').waitFor();
  const mails = smtp.messages.slice(before);
  const toAnand = mails.find((m) => m.to[0] === `pay-${tag}@anand.test`);
  const toBose = mails.find((m) => m.to[0] === `ap-${tag}@bose.test`);
  assert.equal(toAnand?.subject, 'Second reminder: INR 25000.00 overdue');
  assert.equal(toBose?.subject, 'A gentle note: INR 8000.00 is overdue');
  assert.match(toBose.text, /Dear Bose Retail/);
  assert.match(toBose.text, /4 days overdue/);
  await page.getByText('No reminders due').waitFor();
  const history = page.getByRole('table', { name: 'Reminders sent' });
  assert.equal(await history.locator('tbody tr').count(), 2);
  await history.getByText('Second reminder: INR 25000.00 overdue').click();
  await history.getByText(`To pay-${tag}@anand.test`).waitFor();

  // Sending again sends nothing: each stage goes once per invoice.
  assert.ok(await page.getByRole('button', { name: 'Send now' }).isDisabled());
  assert.equal(smtp.messages.length, before + 2);

  await page.getByLabel('Customer replying').selectOption({ label: 'Anand Traders' });
  await page.getByLabel('What kind of reply').selectOption('PROMISED_TO_PAY');
  await page.getByLabel('Promised to pay by').fill(addDays(T, 7));
  await page.getByLabel('What they said').fill('Mr Anand will pay next week');
  await page.getByRole('button', { name: 'Record reply' }).click();
  const replies = page.getByRole('table', { name: 'Customer replies' });
  await replies.getByText('Promise open', { exact: true }).waitFor();
  assert.match(await replies.locator('tbody tr').first().innerText(), /Anand Traders[\s\S]*Promised to pay[\s\S]*Mr Anand will pay next week/);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/payment-reminders.png`, fullPage: true });
  assert.deepEqual(consoleErrors, []);
});
