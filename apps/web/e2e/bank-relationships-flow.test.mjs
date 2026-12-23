/**
 * Browser end-to-end test for TRS-017/027 bank relationships: an owner with a main account and an
 * overdrawn account adds a bank with both accounts and an overdraft facility, sees the overdraft use
 * follow the books and the renewal flagged, and sees treasury risks rated. Real Next.js app → real
 * API → real MongoDB.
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

test("bank relationships: a bank with an overdraft that follows the books, and treasury risks", async () => {
  await page.goto(`${WEB}/register`);
  await page.getByLabel("Full name").fill("Banks Owner");
  await page.getByLabel("Email").fill(`e2e-banks-${randomUUID()}@example.test`);
  await page.getByLabel("Password").fill("e2e-very-long-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/onboarding|\/orgs/);
  await page.getByLabel("Organisation name").fill("E2E Banks Co");
  await page.getByRole("button", { name: "Create organisation" }).click();
  await page.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const base = page.url();
  const api = `/v1/orgs/${base.split("/orgs/")[1]}`;
  const acc = Object.fromEntries(
    (await call(`${api}/accounts`)).body.map((a) => [a.code, a.id]),
  );
  const od = (
    await call(`${api}/accounts`, {
      code: "1130",
      name: "Overdraft Account",
      type: "ASSET",
      subtype: "BANK",
    })
  ).body.id;
  assert.equal(
    (
      await call(`${api}/journals`, {
        date: day(5),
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
  assert.equal(
    (
      await call(`${api}/journals`, {
        date: day(3),
        memo: "Overdrawn",
        post: true,
        lines: [
          { accountId: acc["6400"], debit: "80000.00" },
          { accountId: od, credit: "80000.00" },
        ],
      })
    ).status,
    201,
  );
  const renewal = new Date(Date.parse(`${T}T00:00:00Z`) + 20 * 86_400_000)
    .toISOString()
    .slice(0, 10);

  await page.goto(`${base}/treasury/banks`);
  await page.getByRole("heading", { name: "Bank relationships" }).waitFor();
  await page.getByText("No banks yet").waitFor();
  await page.getByRole("button", { name: "Add bank" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Bank name").fill("Axis Bank");
  await dialog.getByLabel("Relationship manager (optional)").fill("Ravi Menon");
  await dialog.getByLabel(/Operating Bank Account/).check();
  await dialog.getByLabel(/Overdraft Account/).check();
  await dialog.getByRole("button", { name: "Add facility" }).click();
  await dialog.getByLabel("Facility 1 limit").fill("100000");
  await dialog.getByLabel("Facility 1 rate (%)").fill("11");
  await dialog.getByLabel("Facility 1 renewal").fill(renewal);
  await dialog.getByRole("button", { name: "Add bank", exact: true }).click();
  await dialog.waitFor({ state: "detached" });
  const facilities = page.getByRole("table", {
    name: "Facilities at Axis Bank",
  });
  const row = facilities.getByRole("row").filter({ hasText: "Overdraft" });
  await row.getByText("₹80,000.00").waitFor();
  await row.getByText("80.0%").waitFor();
  await row.getByText("Due", { exact: true }).waitFor();
  await page.getByText("Ravi Menon").waitFor();
  const risks = page.getByRole("table", { name: "Treasury risks" });
  await risks
    .getByRole("row")
    .filter({ hasText: "Facility renewals" })
    .getByText("Medium")
    .waitFor();
  await risks
    .getByRole("row")
    .filter({ hasText: "Facility headroom" })
    .getByText("Medium")
    .waitFor();
  if (SHOTS) {
    mkdirSync(SHOTS, { recursive: true });
    await page.screenshot({
      path: `${SHOTS}/treasury-banks.png`,
      fullPage: true,
    });
  }
  assert.deepEqual(
    consoleErrors.filter((e) => !/favicon|Failed to load resource/.test(e)),
    [],
  );
});
