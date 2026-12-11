/**
 * Browser end-to-end test for bank connections (UX-013): an owner adds the organisation's own
 * banking data provider keys, connects a bank, gives consent on the bank's page and comes back,
 * points the connected account at a bank account, fetches its transactions and sees them on the
 * bank account, unmatched. Real Next.js app → real API → real MongoDB → the real GoCardless Bank
 * Account Data client code against a local stand-in (port 4561). The API must run with
 * BANK_DATA_API_URL=http://127.0.0.1:4561.
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright';
import { startBankDataStandIn } from '../../../test-support/bank-data-stand-in.mjs';

const WEB = process.env.WEB_URL ?? 'http://localhost:3000';
const SHOTS = process.env.E2E_SCREENSHOTS;
let browser, page, bank;
const consoleErrors = [];

before(async () => {
  browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('console', (m) => m.type() === 'error' && consoleErrors.push(m.text()));
  bank = await startBankDataStandIn(4561);
});
after(async () => {
  await browser?.close();
  await bank?.close();
});

test('an owner connects a bank with consent and fetches its transactions', async () => {
  await page.goto(`${WEB}/register`);
  await page.getByLabel('Full name').fill('Connie Connect');
  await page.getByLabel('Email').fill(`e2e-connect-${randomUUID()}@example.test`);
  await page.getByLabel('Password').fill('e2e-very-long-password');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.waitForURL(/\/onboarding|\/orgs/);
  await page.getByLabel('Country').selectOption('GB');
  await page.getByLabel('Organisation name').fill('E2E Connected Shop Ltd');
  await page.getByRole('button', { name: 'Create organisation' }).click();
  await page.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const base = page.url();
  consoleErrors.length = 0;

  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Bank connections', exact: true }).click();
  await page.getByRole('heading', { name: 'Bank connections', exact: true }).waitFor();
  const provider = page.locator('[aria-label="Banking data provider"]');
  await provider.getByText('Not set up yet.').waitFor();
  await page.locator('[aria-label="Connected banks"]').getByText('No banks connected', { exact: true }).waitFor();

  // A wrong key is refused by the provider and not saved.
  await provider.getByLabel('Secret id').fill(bank.keys.secretId);
  await provider.getByLabel('Secret key').fill('wrong-secret-key-0000');
  await provider.getByRole('button', { name: 'Add keys' }).click();
  await provider.getByText(/No active account found/).waitFor();
  consoleErrors.length = 0;
  await provider.getByLabel('Secret key').fill(bank.keys.secretKey);
  await provider.getByRole('button', { name: 'Add keys' }).click();
  await provider.getByText(/key ending/).waitFor();
  assert.equal(await provider.getByLabel('Secret key').inputValue(), '');

  // Choose the bank and get the consent link.
  const connect = page.locator('[aria-label="Connect a bank"]');
  await connect.getByLabel('Bank').selectOption({ label: 'Stand-in Bank' });
  await connect.getByText('Stand-in Bank gives up to 540 days.').waitFor();
  await connect.getByLabel('History to fetch (days)').fill('180');
  await connect.getByRole('button', { name: 'Get consent link' }).click();
  await connect.getByRole('link', { name: 'Open the bank’s consent page' }).click();

  // At the bank: approve, and come back to Talk2Tax.
  await page.getByRole('heading', { name: 'Stand-in bank consent' }).waitFor();
  await page.getByRole('button', { name: 'Allow' }).click();
  await page.waitForURL(/\/banking\/connections\?ref=T2T-/);
  await page.getByText('Stand-in Bank is connected. Choose which of your bank accounts each of its accounts feeds.').waitFor();
  const row = page.locator('section[aria-label="Stand-in Bank"]');
  await row.getByText('Linked', { exact: true }).waitFor();
  await row.getByText('ending 5555', { exact: true }).waitFor();
  assert.equal(await page.getByText('GB33BUKB20201555555555').count(), 0);

  // Feed the GBP account into the first bank account and fetch.
  const feeds = row.getByLabel('Bank account fed by Business Current Account ending 5555');
  const first = await feeds.locator('option').nth(1).getAttribute('value');
  await feeds.selectOption(first);
  await row.getByRole('button', { name: 'Get transactions' }).click();
  await row.getByText(/3 new lines, 0 already there\./).waitFor();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/bank-connections.png`, fullPage: true });

  // Fetching again adds nothing twice.
  await row.getByRole('button', { name: 'Get transactions' }).click();
  await row.getByText(/0 new lines/).waitFor();

  // The lines are on the bank account, unmatched.
  await page.goto(`${base}/banking/${first}`);
  await page.getByText('Office Supplies Ltd: Invoice OS-77').first().waitFor();
  await page.getByText('Acme Customer plc: INV-0042').first().waitFor();
  assert.deepEqual(consoleErrors, []);
});
