/**
 * Browser end-to-end test for the cash position (TRS-002): an owner puts capital in the bank, sets
 * up a bank feed, and the feed sends two transactions with running balances. Treasury → Cash
 * position shows the bank's balance, the difference from the books, and that the lines waiting to
 * be matched explain all of it. Real Next.js app → real API → real MongoDB.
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

test("cash position shows the bank's balance from a feed against the books", async () => {
  await page.goto(`${WEB}/register`);
  await page.getByLabel("Full name").fill("Kiran Cashwatch");
  await page.getByLabel("Email").fill(`e2e-cash-${randomUUID()}@example.test`);
  await page.getByLabel("Password").fill("e2e-very-long-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/onboarding|\/orgs/);
  await page.getByLabel("Organisation name").fill("E2E Cash Co");
  await page.getByRole("button", { name: "Create organisation" }).click();
  await page.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const orgId = page.url().split("/orgs/")[1];
  const B = `/v1/orgs/${orgId}`;
  const accounts = (await call(`${B}/accounts`)).body;
  const acc = (code) =>
    (accounts.accounts ?? accounts).find((a) => a.code === code).id;
  await must(
    call(`${B}/journals`, {
      date: addDays(T, -3),
      memo: "Capital",
      post: true,
      lines: [
        { accountId: acc("1120"), debit: "200000.00" },
        { accountId: acc("3100"), credit: "200000.00" },
      ],
    }),
  );
  const feed = await must(
    call(`${B}/banking/feeds`, {
      accountId: acc("1120"),
      name: "Host to host",
      kind: "TRANSACTIONS",
      expectEveryHours: 24,
    }),
  );
  const sent = await page.evaluate(
    async ([token, today]) => {
      const r = await fetch("/api/bank-feed/transactions", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          transactions: [
            {
              id: "A1",
              date: today,
              amount: "12000.00",
              description: "Customer receipt",
              balance: "212000.00",
            },
            {
              id: "A2",
              date: today,
              amount: "-2500.00",
              description: "Bank charges",
              balance: "209500.00",
            },
          ],
        }),
      });
      return { status: r.status, body: await r.json() };
    },
    [feed.token, T],
  );
  assert.equal(sent.status, 200, JSON.stringify(sent));

  await page
    .getByRole("link", { name: "Cash position", exact: true })
    .first()
    .click();
  await page.waitForURL(/\/treasury\/cash-position$/);
  const table = page.getByRole("table", { name: "Cash position by account" });
  await table.waitFor();
  const row = table.locator("tbody tr").filter({ hasText: "1120" });
  const text = await row.innerText();
  assert.match(text, /Current/);
  assert.match(text, /Bank feed dated/);
  assert.match(text, /2 lines to match/);
  assert.match(
    text,
    /₹2,00,000\.00[\s\S]*₹2,09,500\.00[\s\S]*₹9,500\.00[\s\S]*₹0\.00/,
  );
  if (SHOTS)
    await page.screenshot({
      path: `${SHOTS}/cash-position.png`,
      fullPage: true,
    });
  await row.getByRole("link", { name: "2 lines to match" }).click();
  await page.waitForURL(new RegExp(`/banking/${acc("1120")}`));
  assert.deepEqual(consoleErrors, []);
});
