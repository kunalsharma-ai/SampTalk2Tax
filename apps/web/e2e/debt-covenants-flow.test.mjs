/**
 * Browser end-to-end test for TRS-018/019/024 debt: an owner with a year of profit and a loan adds a
 * covenant on Debt and covenants, sees it tested against the books, records a test, compares two
 * financing offers and works out refinancing the loan. Real Next.js app → real API → real MongoDB.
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

test("debt: a covenant tested against the books, financing compared and refinancing worked out", async () => {
  await page.goto(`${WEB}/register`);
  await page.getByLabel("Full name").fill("Debt Owner");
  await page.getByLabel("Email").fill(`e2e-debt-${randomUUID()}@example.test`);
  await page.getByLabel("Password").fill("e2e-very-long-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/onboarding|\/orgs/);
  await page.getByLabel("Organisation name").fill("E2E Debt Co");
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
  const journal = async (date, memo, lines) =>
    assert.equal(
      (await call(`${api}/journals`, { date, memo, post: true, lines })).status,
      201,
      memo,
    );
  await journal(`${month(-7)}-05`, "Capital", [
    { accountId: acc["1120"], debit: "2000000.00" },
    { accountId: acc["3100"], credit: "2000000.00" },
  ]);
  for (const k of [-6, -5, -4, -3, -2, -1]) {
    await journal(`${month(k)}-10`, `Sales ${k}`, [
      { accountId: acc["1120"], debit: "300000.00" },
      { accountId: acc["4100"], credit: "300000.00" },
    ]);
    await journal(`${month(k)}-15`, `Software ${k}`, [
      { accountId: acc["6400"], debit: "150000.00" },
      { accountId: acc["1120"], credit: "150000.00" },
    ]);
  }
  const loan = await call(`${api}/loans`, {
    name: "Plant loan",
    method: "EMI",
    principal: "1200000.00",
    annualRate: "12",
    months: 24,
    disbursementDate: `${month(-1)}-20`,
    firstDueDate: `${month(1)}-01`,
    liabilityAccountId: acc["2700"],
    interestAccountId: acc["7100"],
    bankAccountId: acc["1120"],
    recordDisbursement: true,
  });
  assert.equal(loan.status, 201);
  consoleErrors.length = 0;

  await page.goto(`${base}/treasury/debt`);
  await page.getByRole("heading", { name: "Debt and covenants" }).waitFor();
  await page.getByText("No covenants").waitFor();
  await page.getByRole("button", { name: "Add covenant" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Covenant").selectOption("LEVERAGE");
  await dialog.getByLabel("Limit (times)").fill("3");
  await dialog.getByLabel("Loan").selectOption({ label: "LN-0001 Plant loan" });
  await dialog.getByLabel("Lender (optional)").fill("State Bank");
  await dialog.getByRole("button", { name: "Add covenant" }).click();
  const row = page
    .getByRole("table", { name: "Covenants" })
    .getByRole("row")
    .filter({ hasText: "Debt to EBITDA" });
  await row.getByText("1.33×").waitFor();
  await row.getByText("Met", { exact: true }).waitFor();
  await row
    .getByRole("button", { name: "Record test of Debt to EBITDA" })
    .click();
  await row.getByText(/^Recorded .*: Met$/).waitFor();

  await page.getByRole("button", { name: "Compare" }).click();
  const fin = page.getByRole("table", { name: "Financing comparison" });
  await fin.getByRole("row").filter({ hasText: "Option A" }).waitFor();
  await fin.getByText("Cheapest").waitFor();

  await page.getByLabel("New rate (%)").fill("9");
  await page.getByLabel("New term (months)").fill("24");
  await page.getByRole("button", { name: "Work it out" }).click();
  await page.getByText("Refinancing pays").waitFor();
  if (SHOTS) {
    mkdirSync(SHOTS, { recursive: true });
    await page.screenshot({
      path: `${SHOTS}/treasury-debt.png`,
      fullPage: true,
    });
  }
  assert.deepEqual(
    consoleErrors.filter((e) => !/favicon|Failed to load resource/.test(e)),
    [],
  );
});
