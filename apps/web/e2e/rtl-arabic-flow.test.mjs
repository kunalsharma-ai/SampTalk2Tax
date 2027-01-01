/**
 * Browser end-to-end test for right-to-left layout (I18N-012): a person switches the interface to
 * Arabic, the page direction becomes right to left, the navigation sits on the right and the
 * content to its left, amount columns line up at the end of the line, the words change and the
 * figures do not. Switching back to English restores left to right. Real Next.js app → real API
 * → real MongoDB.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { chromium } from "playwright";

const WEB = process.env.WEB_URL ?? "http://localhost:3000";
let browser, page;
const consoleErrors = [];
const T = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);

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

before(async () => {
  browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on(
    "console",
    (m) => m.type() === "error" && consoleErrors.push(m.text()),
  );
});
after(async () => browser?.close());

test("a person reads Talk2Tax in Arabic, laid out right to left, and switches back", async () => {
  await page.goto(`${WEB}/register`);
  await page.getByLabel("Full name").fill("Rtl Reader");
  await page.getByLabel("Email").fill(`e2e-rtl-${randomUUID()}@example.test`);
  await page.getByLabel("Password").fill("e2e-very-long-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/onboarding|\/orgs/);
  await page.getByLabel("Organisation name").fill("E2E RTL Co");
  await page.getByRole("button", { name: "Create organisation" }).click();
  await page.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const orgId = page.url().split("/").pop();
  const base = `/v1/orgs/${orgId}`;
  const accounts = Object.fromEntries(
    (await call(`${base}/accounts`)).body.map((a) => [a.code, a.id]),
  );
  const customer = (
    await call(`${base}/contacts`, { name: "Rtl Buyer", isCustomer: true })
  ).body;
  const inv = await call(`${base}/sales/documents`, {
    kind: "INVOICE",
    contactId: customer.id,
    issueDate: T,
    dueDate: T,
    post: true,
    lines: [
      { accountId: accounts["4100"], quantity: "1", unitPrice: "1234567.89" },
    ],
  });
  assert.equal(inv.status, 201);

  // English: left to right, navigation on the left.
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Dashboard", exact: true })
    .waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.dir), "ltr");
  const navBox = async (name) =>
    page.getByRole("navigation", { name }).boundingBox();
  assert.ok(
    (await navBox("Main")).x < 720,
    "the navigation starts on the left",
  );

  // Choose Arabic.
  await page.getByRole("link", { name: "Account", exact: true }).click();
  await page
    .getByRole("heading", { name: "Account and preferences" })
    .waitFor();
  const card = page.locator('[aria-label="Language and formats"]');
  await card.getByLabel("Language").selectOption("ar");
  await card.getByRole("button", { name: "Save" }).click();

  // Right to left: html says so, the navigation moves to the right, the words are Arabic.
  const nav = page.getByRole("navigation", { name: "الرئيسية" });
  await nav
    .getByRole("link", { name: "لوحة المعلومات", exact: true })
    .waitFor();
  await page.getByRole("heading", { name: "الحساب والتفضيلات" }).waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.dir), "rtl");
  assert.equal(await page.evaluate(() => document.documentElement.lang), "ar");
  const rtlNav = await navBox("الرئيسية");
  assert.ok(rtlNav.x + rtlNav.width > 720, "the navigation sits on the right");
  const main = await page.locator("main").first().boundingBox();
  assert.ok(
    main.x < rtlNav.x,
    "the page content is to the left of the navigation",
  );
  await page.getByRole("button", { name: "تسجيل الخروج" }).waitFor();
  assert.equal((await call("/v1/auth/me")).body.preferences.language, "ar");

  // The invoice list: Arabic headings, the same figures, amounts lined up at the end (the left).
  await nav.getByRole("link", { name: "الفواتير", exact: true }).click();
  await page
    .getByRole("columnheader", { name: "الحالة", exact: true })
    .waitFor();
  await page
    .getByRole("columnheader", { name: "العميل", exact: true })
    .waitFor();
  const amount = page.getByText("₹12,34,567.89").first();
  await amount.waitFor();
  const cell = page.getByRole("cell").filter({ has: amount }).first();
  assert.equal(
    await cell.evaluate((el) => getComputedStyle(el).textAlign),
    "end",
  );
  const cellBox = await cell.boundingBox();
  const textBox = await amount.boundingBox();
  assert.ok(
    textBox.x - cellBox.x <
      cellBox.x + cellBox.width - (textBox.x + textBox.width),
    "the amount hugs the left edge of its cell",
  );

  // Back to English: left to right again.
  await page.goto(`${WEB}/orgs/${orgId}/account`);
  await page
    .locator('[aria-label="اللغة والتنسيقات"]')
    .getByLabel("اللغة")
    .selectOption("en");
  await page
    .locator('[aria-label="اللغة والتنسيقات"]')
    .getByRole("button", { name: "حفظ" })
    .click();
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Dashboard", exact: true })
    .waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.dir), "ltr");
  assert.ok((await navBox("Main")).x < 720);

  assert.deepEqual(
    consoleErrors.filter((e) => !/favicon|Failed to load resource/.test(e)),
    [],
  );
});
