/**
 * Browser end-to-end test for TRS-014/022 currency risk: an owner with a dollar bank account sees
 * the position valued at the latest rate, the 30-day move, what a 10% move would do, and a
 * warning once a limit is set. Real Next.js app → real API → real MongoDB.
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

test("currency risk values positions and warns over a limit", async () => {
  await page.goto(`${WEB}/register`);
  await page.getByLabel("Full name").fill("Currency Risk Owner");
  await page
    .getByLabel("Email")
    .fill(`e2e-fx-risk-${randomUUID()}@example.test`);
  await page.getByLabel("Password").fill("e2e-very-long-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/onboarding|\/orgs/);
  await page.getByLabel("Organisation name").fill("E2E Currency Risk Co");
  await page.getByRole("button", { name: "Create organisation" }).click();
  await page.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const base = page.url();
  const api = `/v1/orgs/${base.split("/orgs/")[1]}`;
  const acc = Object.fromEntries(
    (await call(`${api}/accounts`)).body.map((a) => [a.code, a.id]),
  );
  assert.equal(
    (
      await call(
        `${api}/fx/rates`,
        { currency: "USD", date: day(60), rate: "80" },
        "PUT",
      )
    ).status,
    200,
  );
  assert.equal(
    (
      await call(
        `${api}/fx/rates`,
        { currency: "USD", date: day(1), rate: "84" },
        "PUT",
      )
    ).status,
    200,
  );
  const usd = (
    await call(`${api}/accounts`, {
      code: "1130",
      name: "USD Account",
      type: "ASSET",
      subtype: "BANK",
    })
  ).body.id;
  assert.equal(
    (
      await call(
        `${api}/banking/accounts/${usd}/currency`,
        { currency: "USD" },
        "PUT",
      )
    ).status,
    200,
  );
  assert.equal(
    (
      await call(`${api}/journals`, {
        date: day(40),
        memo: "Dollar capital",
        post: true,
        lines: [
          { accountId: usd, currency: "USD", debit: "3000.00" },
          { accountId: acc["3100"], currency: "USD", credit: "3000.00" },
        ],
      })
    ).status,
    201,
  );

  await page.goto(`${base}/treasury/currency-risk`);
  const positions = page.getByRole("table", { name: "Currency positions" });
  const row = positions.getByRole("row").filter({ hasText: /^USD/ });
  await row.getByText("$3,000.00").waitFor();
  await row.getByText("₹2,52,000.00").waitFor();
  await row.getByText("₹12,000.00", { exact: true }).waitFor();
  const moves = page.getByRole("table", { name: "Rate movements" });
  await moves
    .getByRole("row")
    .filter({ hasText: /^USD/ })
    .getByText("+5.00%")
    .first()
    .waitFor();
  const sens = page.getByRole("table", { name: "Rate sensitivity" });
  await sens
    .getByRole("row")
    .filter({ hasText: "All together" })
    .getByText("-₹25,200.00")
    .waitFor();
  // The 5% move is over the 3% default, in favour of the dollar asset.
  const warnings = page.getByRole("list", { name: "Currency warnings" });
  await warnings.getByText("USD moved 5.00% in 30 days").waitFor();
  await warnings.getByText("The move is in favour of the position.").waitFor();

  await page.getByLabel("Open position limit (INR)").fill("150000");
  await page.getByRole("button", { name: "Check", exact: true }).click();
  const over = warnings
    .getByRole("listitem")
    .filter({ hasText: "USD position over the limit" });
  await over.getByText("Critical").waitFor();
  await over.getByText("₹1,02,000.00").waitFor();
  if (SHOTS) {
    mkdirSync(SHOTS, { recursive: true });
    await page.screenshot({
      path: `${SHOTS}/treasury-currency-risk.png`,
      fullPage: true,
    });
  }
  assert.deepEqual(
    consoleErrors.filter((e) => !/favicon|Failed to load resource/.test(e)),
    [],
  );
});
