/**
 * Browser end-to-end test for the financial calculators (DS-010): an owner opens
 * Planning → Financial calculators, reads the default loan instalment and schedule,
 * changes figures in each calculator and sees a warning for impossible figures.
 * Real Next.js app → real API → real MongoDB (nothing here writes to the books).
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright';

const WEB = process.env.WEB_URL ?? 'http://localhost:3000';
let browser, page;
const consoleErrors = [];

before(async () => {
  browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.on('console', (m) => m.type() === 'error' && consoleErrors.push(m.text()));
});
after(async () => {
  await browser?.close();
});

const value = (region, term) => region.locator('dt', { hasText: new RegExp(`^${term}$`) }).locator('xpath=following-sibling::dd[1]');

test('an owner works out a loan instalment, tax, margin and break-even', async () => {
  await page.goto(`${WEB}/register`);
  await page.getByLabel('Full name').fill('Chitra Calc');
  await page.getByLabel('Email').fill(`e2e-calc-${randomUUID()}@example.test`);
  await page.getByLabel('Password').fill('e2e-very-long-password');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.waitForURL(/\/onboarding|\/orgs/);
  await page.getByLabel('Organisation name').fill('E2E Calculator Traders');
  await page.getByRole('button', { name: 'Create organisation' }).click();
  await page.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);

  await page.getByRole('navigation').getByRole('link', { name: 'Financial calculators', exact: true }).click();
  await page.waitForURL(/\/planning\/calculators$/);
  await page.getByRole('heading', { level: 1, name: 'Financial calculators' }).waitFor();

  // Loan: 10,00,000 at 9% for 60 months.
  const loan = page.getByRole('region', { name: 'Loan instalments (EMI)' });
  await assert.doesNotReject(
    value(loan, 'Monthly instalment')
      .getByText(/20,758\.36/)
      .waitFor(),
  );
  const schedule = loan.getByRole('table', { name: 'Repayment schedule' });
  assert.equal(await schedule.locator('tbody tr').count(), 12);
  await loan.getByRole('button', { name: 'Show all 60 months' }).click();
  assert.equal(await schedule.locator('tbody tr').count(), 60);
  assert.match(await schedule.locator('tbody tr').last().locator('td').last().innerText(), /^[^1-9]*0(\.00)?$/);
  await loan.getByLabel('Term (months)').fill('0');
  await loan.getByText('Check the figures', { exact: true }).waitFor();
  await loan.getByLabel('Term (months)').fill('12');
  await assert.doesNotReject(
    value(loan, 'Monthly instalment')
      .getByText(/87,451\.48/)
      .waitFor(),
  );
  assert.equal(await loan.getByRole('button', { name: /Show all/ }).count(), 0);

  // Tax: 1,180 including 18% splits into 1,000 + 180; 1,000 before 18% becomes 1,180.
  const tax = page.getByRole('region', { name: 'Tax on a price' });
  await value(tax, 'Before tax')
    .getByText(/1,000\.00/)
    .waitFor();
  await value(tax, 'Tax')
    .getByText(/180\.00/)
    .waitFor();
  await tax.getByLabel('Amount', { exact: true }).fill('1000');
  await tax.getByLabel('The amount').selectOption('false');
  await value(tax, 'Including tax')
    .getByText(/1,180\.00/)
    .waitFor();

  // Margin: cost 80 at a 20% margin → price 100, markup 25%.
  const margin = page.getByRole('region', { name: 'Margin and markup' });
  await margin.getByLabel('Start from').selectOption('margin');
  await margin.getByLabel('Margin (%)').fill('20');
  await value(margin, 'Selling price')
    .getByText(/100\.00/)
    .waitFor();
  assert.equal(await value(margin, 'Markup').innerText(), '25.00%');
  await margin.getByLabel('Margin (%)').fill('100');
  await margin.getByText('Check the figures', { exact: true }).waitFor();

  // Break-even: 50,000 fixed, 250 price, 150 variable → 500 units.
  const be = page.getByRole('region', { name: 'Break-even' });
  assert.equal(await value(be, 'Units to break even').innerText(), '500');
  await be.getByLabel('Variable cost per unit').fill('260');
  await be.getByText('Check the figures', { exact: true }).waitFor();
  await be.getByLabel('Variable cost per unit').fill('170');
  assert.equal(await value(be, 'Units to break even').innerText(), '625');

  assert.deepEqual(consoleErrors, []);
});
