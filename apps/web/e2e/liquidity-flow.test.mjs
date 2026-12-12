/**
 * Browser end-to-end test for TRS-003/005/020/021/025/026 liquidity: an owner with cash, monthly costs and an
 * idle bank account opens Liquidity and sees the position, the reserve, bank visibility checks,
 * allocation suggestions and the plan, then raises the reserve and sees the warning. Real Next.js
 * app → real API → real MongoDB.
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

const month = (k) => {
  const y = Number(T.slice(0, 4));
  const m = Number(T.slice(5, 7)) - 1 + k;
  return `${y + Math.floor(m / 12)}-${String((((m % 12) + 12) % 12) + 1).padStart(2, "0")}`;
};

test("liquidity shows the reserve, bank checks and suggestions, and warns when the reserve rises", async () => {
  await page.goto(`${WEB}/register`);
  await page.getByLabel("Full name").fill("Liquidity Owner");
  await page
    .getByLabel("Email")
    .fill(`e2e-liquidity-${randomUUID()}@example.test`);
  await page.getByLabel("Password").fill("e2e-very-long-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/onboarding|\/orgs/);
  await page.getByLabel("Organisation name").fill("E2E Liquidity Co");
  await page.getByRole("button", { name: "Create organisation" }).click();
  await page.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const base = page.url();
  const api = `/v1/orgs/${base.split("/orgs/")[1]}`;
  const acc = Object.fromEntries(
    (await call(`${api}/accounts`)).body.map((a) => [a.code, a.id]),
  );
  const y = Number(T.slice(0, 4));
  for (const fy of [y - 1, y, y + 1])
    await call(`${api}/periods/fiscal-years`, { fiscalYear: fy });
  const idle = (
    await call(`${api}/accounts`, {
      code: "1130",
      name: "Old Current Account",
      type: "ASSET",
      subtype: "BANK",
    })
  ).body.id;
  const journal = async (date, memo, lines) =>
    assert.equal(
      (await call(`${api}/journals`, { date, memo, post: true, lines })).status,
      201,
      memo,
    );
  await journal(`${month(-4)}-05`, "Capital", [
    { accountId: acc["1120"], debit: "1000000.00" },
    { accountId: acc["3100"], credit: "1000000.00" },
  ]);
  await journal(day(200), "Old account", [
    { accountId: idle, debit: "20000.00" },
    { accountId: acc["3100"], credit: "20000.00" },
  ]);
  for (const k of [-3, -2, -1])
    await journal(`${month(k)}-15`, `Software ${k}`, [
      { accountId: acc["6400"], debit: "100000.00" },
      { accountId: acc["1120"], credit: "100000.00" },
    ]);
  consoleErrors.length = 0;

  await page.goto(`${base}/treasury/liquidity`);
  await page.getByRole("heading", { name: "Liquidity", exact: true }).waitFor();
  await page.getByText("Healthy").first().waitFor();
  const reserve = page.getByRole("table", { name: "Reserve" });
  await reserve
    .getByRole("row")
    .filter({ hasText: "3 months of cash costs" })
    .getByText("₹3,00,000.00")
    .waitFor();
  const banks = page.getByRole("table", { name: "Bank accounts" });
  await banks
    .getByRole("row")
    .filter({ hasText: "Old Current Account" })
    .getByText("No statement")
    .waitFor();
  const suggestions = page.getByRole("table", {
    name: "Allocation suggestions",
  });
  await suggestions
    .getByRole("row")
    .filter({ hasText: "Place surplus cash" })
    .getByText("₹4,00,000.00")
    .waitFor();
  await suggestions
    .getByRole("row")
    .filter({ hasText: "Idle account" })
    .getByText("Old Current Account")
    .waitFor();
  await page
    .getByText(/never moves money/)
    .first()
    .waitFor();
  if (SHOTS) {
    mkdirSync(SHOTS, { recursive: true });
    await page.screenshot({
      path: `${SHOTS}/treasury-liquidity.png`,
      fullPage: true,
    });
  }

  await page.getByLabel("Reserve (months)").fill("12");
  await page.getByRole("button", { name: "Save settings" }).click();
  await reserve
    .getByRole("row")
    .filter({ hasText: "12 months of cash costs" })
    .getByText("₹12,00,000.00")
    .waitFor();
  await page.getByText("Watch").first().waitFor();
  await page.getByText("Cash falls below the reserve").waitFor();
  await suggestions
    .getByRole("row")
    .filter({ hasText: "Rebuild the reserve" })
    .getByText("₹4,80,000.00")
    .waitFor();
  assert.deepEqual(
    consoleErrors.filter((e) => !/favicon|Failed to load resource/.test(e)),
    [],
  );
});
