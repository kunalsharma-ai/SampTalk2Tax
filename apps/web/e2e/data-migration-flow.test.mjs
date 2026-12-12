/**
 * Browser end-to-end test for data migration (MIGR-001..020): an owner starts a migration from
 * Tally, adds the trial balance, day book and closing balances, maps the accounts the chart does
 * not match and a party to a new customer, sets the opening date, reads the checks and preview,
 * posts it, and then reverses it. Real Next.js app → real API → real MongoDB.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { chromium } from "playwright";

const WEB = process.env.WEB_URL ?? "http://localhost:3000";
const SHOTS = process.env.E2E_SCREENSHOTS;
let browser, page;
const consoleErrors = [];
const T = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
const addDays = (iso, n) =>
  new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000)
    .toISOString()
    .slice(0, 10);

async function call(path, body, method = body ? "POST" : "GET") {
  return page.evaluate(
    async ([u, b, m]) => {
      const r = await fetch(`/api/t2t${u}`, {
        method: m,
        headers: { "content-type": "application/json", "x-t2t-csrf": "1" },
        body: b ? JSON.stringify(b) : undefined,
      });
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
  browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on(
    "console",
    (m) => m.type() === "error" && consoleErrors.push(m.text()),
  );
});
after(async () => browser?.close());

const fyOf = (iso) =>
  Number(iso.slice(5, 7)) >= 4
    ? Number(iso.slice(0, 4)) + 1
    : Number(iso.slice(0, 4));
const monthStart = (back) => {
  const d = new Date(`${T.slice(0, 7)}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - back);
  return d.toISOString().slice(0, 10);
};
const dmy = (iso) =>
  `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

test("a Tally migration is staged, mapped, previewed, posted and reversed", async () => {
  await page.goto(`${WEB}/register`);
  await page.getByLabel("Full name").fill("Mira Migrator");
  await page
    .getByLabel("Email")
    .fill(`e2e-migration-${randomUUID()}@example.test`);
  await page.getByLabel("Password").fill("e2e-very-long-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/onboarding|\/orgs/);
  await page.getByLabel("Organisation name").fill("E2E Migration Co");
  await page.getByRole("button", { name: "Create organisation" }).click();
  await page.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const base = page.url();
  const orgId = base.split("/orgs/")[1];
  const M1 = monthStart(1);
  const OPEN = addDays(M1, -1);
  const D3 = `${M1.slice(0, 8)}03`;
  const D9 = `${M1.slice(0, 8)}09`;
  for (const fy of new Set([OPEN, M1, T].map(fyOf)))
    await call(`/v1/orgs/${orgId}/periods/fiscal-years`, { fiscalYear: fy });
  consoleErrors.length = 0;

  await page
    .getByRole("link", { name: "Data migration", exact: true })
    .first()
    .click();
  await page.waitForURL(/\/migrations$/);
  await page.getByText("No migrations yet").waitFor();
  await page.getByLabel("Name").fill("Books from Tally");
  await page.getByLabel("Coming from").selectOption("TALLY");
  await page.getByRole("button", { name: "Start" }).click();
  await page.waitForURL(/\/migrations\/[0-9a-f-]{36}$/);
  await page.getByRole("heading", { name: "Books from Tally" }).waitFor();

  const file = async (label, name, text) => {
    await page
      .getByLabel(label)
      .setInputFiles({ name, mimeType: "text/csv", buffer: Buffer.from(text) });
    await page
      .getByRole("table", { name: "Source files" })
      .getByText(name)
      .waitFor();
  };
  await file(
    "Opening trial balance file",
    "trial-balance.csv",
    [
      "Trial Balance",
      "Particulars,Debit,Credit",
      'HDFC Bank,"1,50,000.00",',
      'Share Capital,,"1,50,000.00"',
      'Grand Total,"1,50,000.00","1,50,000.00"',
    ].join("\n"),
  );
  await file(
    "Transactions file",
    "day-book.csv",
    [
      "Date,Particulars,Vch Type,Vch No.,Debit Amount,Credit Amount,Narration,Party",
      `${dmy(D3)},Rent,Payment,7,"25,000.00",,Office rent,`,
      ',HDFC Bank,,,,"25,000.00",,',
      `${dmy(D9)},HDFC Bank,Receipt,8,"10,000.00",,,Acme Traders`,
      ',Sales Accounts,,,,"10,000.00",,Acme Traders',
    ].join("\n"),
  );
  await file(
    "Closing trial balance file",
    "closing.csv",
    "Particulars,Debit,Credit\nHDFC Bank,135000,\nRent,25000,\nSales Accounts,,10000\nShare Capital,,150000",
  );

  const checks = page.getByLabel("Problems and warnings");
  await checks
    .getByText('"HDFC Bank" is not mapped to an account.')
    .first()
    .waitFor();
  assert.equal(
    await page.getByRole("button", { name: "Post the migration" }).isDisabled(),
    true,
  );
  const mapTo = async (key, text) => {
    const select = page.getByLabel(`Account for ${key}`);
    const value = await select
      .locator("option", { hasText: text })
      .getAttribute("value");
    await select.selectOption(value);
    await page.waitForFunction(
      ([k, v]) =>
        document.querySelector(`select[aria-label="Account for ${k}"]`)
          ?.value === v,
      [key, value],
    );
  };
  await mapTo("HDFC Bank", "1120 Operating Bank Account");
  await mapTo("Sales Accounts", "4100 Sales Revenue");
  await page
    .getByLabel("Action for Acme Traders")
    .selectOption("CREATE_CUSTOMER");
  await page.getByLabel("Opening balances on").fill(OPEN);
  await page.getByLabel("Opening balances on").blur();
  await page.getByText("No problems found").waitFor();
  const agree = page.getByRole("table", {
    name: "Agreement with the old system",
  });
  assert.equal(await agree.getByText("Agrees").count(), 4);
  const entries = await page
    .getByRole("table", { name: "Entries to post" })
    .locator("tbody tr")
    .allInnerTexts();
  assert.equal(entries.length, 2);
  assert.match(
    entries[0],
    /MIG 7[\s\S]*Migrated: Office rent[\s\S]*₹25,000\.00/,
  );
  await page
    .getByText("Contacts to create: Acme Traders (customer).")
    .waitFor();
  if (SHOTS)
    await page.screenshot({
      path: `${SHOTS}/data-migration.png`,
      fullPage: true,
    });

  await page.getByRole("button", { name: "Post the migration" }).click();
  const posted = page.getByText("2 transaction journals");
  await posted.waitFor();
  await page.getByText("1 contacts created").waitFor();
  await page.getByRole("button", { name: "Reverse…" }).click();
  await page.getByRole("button", { name: "Reverse the migration" }).click();
  await page
    .getByText(
      "Every journal it posted has been reversed; the originals stay in the ledger.",
    )
    .waitFor();

  await page.getByRole("link", { name: "All migrations" }).click();
  await page.waitForURL(/\/migrations$/);
  await page
    .getByRole("table", { name: "Migrations" })
    .getByText("Books from Tally")
    .waitFor();
  const list = await page
    .getByRole("table", { name: "Migrations" })
    .locator("tbody tr")
    .allInnerTexts();
  assert.match(list[0], /Books from Tally[\s\S]*Tally[\s\S]*Reversed[\s\S]*3/);
  assert.deepEqual(consoleErrors, []);
});
