/**
 * Browser end-to-end test for TRS-012 investments: an owner adds a fund, records two purchases,
 * a dividend, a sale at weighted-average cost and a price, sees the gain posted and the value
 * not yet realised, and reverses the sale. Real Next.js app → real API → real MongoDB.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { after, before, test } from "node:test";
import { chromium } from "playwright";

const WEB = process.env.WEB_URL ?? "http://localhost:3000";
const SHOTS = process.env.SHOTS_DIR;
const T = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
const day = (n) =>
  new Date(Date.parse(`${T}T00:00:00Z`) - n * 86_400_000)
    .toISOString()
    .slice(0, 10);
let browser, page;
const consoleErrors = [];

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

test("an owner tracks a fund from purchase to sale", async () => {
  await page.goto(`${WEB}/register`);
  await page.getByLabel("Full name").fill("Investment Owner");
  await page
    .getByLabel("Email")
    .fill(`e2e-investments-${randomUUID()}@example.test`);
  await page.getByLabel("Password").fill("e2e-very-long-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/onboarding|\/orgs/);
  await page.getByLabel("Organisation name").fill("E2E Investments Co");
  await page.getByRole("button", { name: "Create organisation" }).click();
  await page.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const base = page.url();
  const api = `/v1/orgs/${base.split("/orgs/")[1]}`;
  const acc = Object.fromEntries(
    (await call(`${api}/accounts`)).body.map((a) => [a.code, a.id]),
  );
  assert.equal(
    (
      await call(`${api}/accounts`, {
        code: "1180",
        name: "Current investments",
        type: "ASSET",
        subtype: "OTHER_CURRENT_ASSET",
      })
    ).status,
    201,
  );
  assert.equal(
    (
      await call(`${api}/accounts`, {
        code: "4910",
        name: "Gain or loss on investments",
        type: "REVENUE",
        subtype: "OTHER_INCOME",
      })
    ).status,
    201,
  );
  assert.equal(
    (
      await call(`${api}/journals`, {
        date: day(60),
        memo: "Capital",
        post: true,
        lines: [
          { accountId: acc["1120"], debit: "500000.00" },
          { accountId: acc["3100"], credit: "500000.00" },
        ],
      })
    ).status,
    201,
  );

  await page.goto(`${base}/investments`);
  await page.getByText("No investments yet").waitFor();
  await page.getByRole("button", { name: "Add investment" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Liquid fund growth");
  await page.getByLabel("Issuer or fund house").fill("Fund House A");
  await page
    .getByLabel("Investment account")
    .selectOption({ label: "1180 Current investments" });
  await page
    .getByLabel("Gain or loss on sale account")
    .selectOption({ label: "4910 Gain or loss on investments" });
  await page.getByRole("button", { name: "Save investment" }).click();
  await page.waitForURL(/\/investments\/[0-9a-f-]{36}$/);

  let rows = 1;
  const rec = async (kind, d, fields) => {
    await page.getByLabel("What").selectOption(kind);
    await page.getByLabel("Date", { exact: true }).fill(d);
    for (const [label, v] of Object.entries(fields))
      await page.getByLabel(label, { exact: true }).fill(v);
    await page.getByRole("button", { name: "Record", exact: true }).click();
    rows += 1;
    await page
      .getByRole("table", { name: "Trades and prices" })
      .getByRole("row")
      .nth(rows - 1)
      .waitFor();
  };
  const table = page.getByRole("table", { name: "Trades and prices" });
  await rec("BUY", day(40), { Units: "100", "Total cost": "10000" });
  await rec("BUY", day(30), { Units: "50", "Total cost": "6500" });
  await rec("INCOME", day(20), { "Amount received": "300" });
  await rec("SELL", day(10), { Units: "60", "Net proceeds": "7800" });
  const sale = table.getByRole("row").filter({ hasText: "Sale" });
  await sale.getByText("₹6,600.00").waitFor();
  await sale.getByText("₹1,200.00").waitFor();
  await rec("PRICE", day(2), { "Price per unit": "125.5" });
  await page.getByText("Not yet realised ₹1,395.00").waitFor();

  // Back on the list, the portfolio values the 90 units at the price.
  await page.getByRole("button", { name: "All investments" }).click();
  const holdings = page.getByRole("table", { name: "Holdings" });
  await holdings
    .getByRole("row")
    .filter({ hasText: "Liquid fund growth" })
    .getByText("₹11,295.00")
    .waitFor();
  if (SHOTS) {
    mkdirSync(SHOTS, { recursive: true });
    await page.screenshot({ path: `${SHOTS}/investments.png`, fullPage: true });
  }

  // Reverse the sale: the gain goes and the units come back.
  await holdings.getByRole("link", { name: "Liquid fund growth" }).click();
  await page
    .getByRole("button", { name: `Reverse the sale on`, exact: false })
    .click();
  await sale.getByText(/Reversed/).waitFor();
  await page.getByText("Average cost 110 a unit").waitFor();
  assert.match(
    await page
      .getByText(/^Units held/)
      .locator("..")
      .innerText(),
    /150/,
  );
  assert.deepEqual(
    consoleErrors.filter((e) => !/favicon|Failed to load resource/.test(e)),
    [],
  );
});
