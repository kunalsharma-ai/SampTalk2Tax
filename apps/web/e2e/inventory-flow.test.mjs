/**
 * Browser end-to-end test for inventory finance (NAV-025): an owner opens Inventory from the
 * menu, adds a stock item, receives stock at two costs, issues some at the weighted average,
 * counts the rest and sees the shortfall posted, reverses the count, and checks that the stock
 * valuation agrees with the inventory account in the ledger.
 * Real Next.js app → real API → real MongoDB.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { chromium } from "playwright";

const WEB = process.env.WEB_URL ?? "http://localhost:3000";
const SHOTS = process.env.SHOTS_DIR;
let browser, page;
const consoleErrors = [];
const T = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
const shift = (iso, days) =>
  new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000)
    .toISOString()
    .slice(0, 10);
const fyOf = (d) => (+d.slice(5, 7) >= 4 ? +d.slice(0, 4) + 1 : +d.slice(0, 4));
const D1 = shift(T, -10);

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
const shot = async (name) =>
  SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });

before(async () => {
  browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on(
    "console",
    (m) => m.type() === "error" && consoleErrors.push(m.text()),
  );
});
after(async () => {
  await browser?.close();
});

test("an owner keeps stock at average cost and the valuation agrees with the ledger", async () => {
  await page.goto(`${WEB}/register`);
  await page.getByLabel("Full name").fill("Stock Owner");
  await page
    .getByLabel("Email")
    .fill(`e2e-inventory-${randomUUID()}@example.test`);
  await page.getByLabel("Password").fill("e2e-very-long-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/onboarding|\/orgs/);
  await page.getByLabel("Organisation name").fill("E2E Stock Co");
  await page.getByRole("button", { name: "Create organisation" }).click();
  await page.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const orgId = page.url().split("/").pop();
  const base = `/v1/orgs/${orgId}`;
  const years = new Set(
    (await call(`${base}/periods`)).body.map((p) => p.fiscalYear),
  );
  for (const fy of new Set([fyOf(D1), fyOf(T)]))
    if (!years.has(fy))
      assert.equal(
        (await call(`${base}/periods/fiscal-years`, { fiscalYear: fy })).status,
        201,
      );

  const nav = page.getByRole("navigation").first();
  await nav.getByText("Inventory", { exact: true }).waitFor();
  await nav.getByRole("link", { name: "Stock items", exact: true }).click();
  await page
    .getByRole("heading", { name: "Stock items", exact: true })
    .waitFor();
  await page.getByText("No stock items yet").waitFor();

  const add = page
    .locator("form")
    .filter({ has: page.getByRole("button", { name: "Add item" }) });
  await add.getByLabel("Code (SKU)").fill("PAINT-20L");
  await add.getByLabel("Name", { exact: true }).fill("Wall paint 20 litre");
  await add.getByLabel("Unit").fill("tin");
  await add.getByLabel("Reorder level (optional)").fill("5");
  await add.getByRole("button", { name: "Add item" }).click();
  await page.waitForURL(new RegExp(`/orgs/${orgId}/inventory/[0-9a-f-]{36}$`));
  await page
    .getByRole("heading", { name: "PAINT-20L Wall paint 20 litre" })
    .waitFor();

  const rec = page
    .getByRole("region", { name: "Record a movement" })
    .or(page.locator('[aria-label="Record a movement"]'))
    .first();
  const movements = page.getByRole("table", { name: "Stock movements" });
  let recorded = 0;
  const record = async (kind, fields) => {
    await rec.getByRole("tab", { name: kind }).click();
    for (const [label, value] of fields)
      await rec.getByLabel(label, { exact: true }).fill(value);
    await rec
      .getByRole("button", { name: `Record ${kind.toLowerCase()}` })
      .click();
    recorded += 1;
    await movements
      .locator("tbody tr")
      .nth(recorded - 1)
      .waitFor();
  };
  // Receipts at 1,000 and 1,300 a tin: 15 tins worth 16,500, so 1,100 a tin on average.
  await record("Receipt", [
    ["Date", D1],
    ["Quantity (tin)", "10"],
    ["Unit cost", "1000"],
  ]);
  await record("Receipt", [
    ["Date", D1],
    ["Quantity (tin)", "5"],
    ["Unit cost", "1300"],
  ]);
  await movements.getByRole("row").filter({ hasText: "6,500.00" }).waitFor();
  // Issue 6 at the average: 6,600.00.
  await record("Issue", [
    ["Date", T],
    ["Quantity (tin)", "6"],
  ]);
  await movements.getByRole("row").filter({ hasText: "6,600.00" }).waitFor();
  // A count finds 8 of the 9 left: one tin short, at the average.
  await record("Stock count", [
    ["Date", T],
    ["Quantity counted (tin)", "8"],
  ]);
  const countRow = movements
    .getByRole("row")
    .filter({ hasText: "Stock count" });
  await countRow.getByText("Counted 8").waitFor();
  await countRow.getByText("1,100.00").first().waitFor();
  await shot("inventory-item");

  // The count was wrong: reverse it, and the item goes back to 9 tins.
  await page
    .getByPlaceholder("Why it is being reversed")
    .fill("Two tins were in the back store");
  await page.getByRole("button", { name: "Reverse", exact: true }).click();
  await countRow.getByText("Reversed").waitFor();
  await page.getByText("9 tin", { exact: true }).waitFor();

  await page.getByRole("link", { name: "All stock items" }).click();
  const items = page.getByRole("table", { name: "Stock items" });
  await items
    .getByRole("row")
    .filter({ hasText: "PAINT-20L" })
    .getByText("9,900.00")
    .waitFor();
  await nav.getByRole("link", { name: "Stock valuation", exact: true }).click();
  await page
    .getByRole("heading", { name: "Stock valuation", exact: true })
    .waitFor();
  const accounts = page.getByRole("table", {
    name: "Inventory accounts against the ledger",
  });
  const inv = accounts.getByRole("row").filter({ hasText: "1300 Inventory" });
  await inv.getByText("Agrees").waitFor();
  assert.equal(await inv.getByText("9,900.00").count(), 2);
  await page
    .getByRole("table", { name: "Stock by item" })
    .getByRole("row")
    .filter({ hasText: "PAINT-20L" })
    .waitFor();
  await shot("inventory-valuation");

  // Valued before the issue: 15 tins worth 16,500.
  await page.getByLabel("Value stock at").fill(D1);
  await page
    .getByRole("table", { name: "Stock by item" })
    .getByRole("row")
    .filter({ hasText: "16,500.00" })
    .waitFor();
  assert.deepEqual(consoleErrors, []);
});
