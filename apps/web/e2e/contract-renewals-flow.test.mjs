/**
 * Browser end-to-end test for vendor contract renewals (PROC-015, PROC-030): a contract ending in
 * 20 days shows as due on Contract renewals; it is renewed with a 5% price change into a new
 * contract from the day after; a contract that ended without a decision is recorded as not
 * renewing. Real Next.js app, API and MongoDB.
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

test("a contract due for renewal is renewed with a price change, and a lapsed one is closed off", async () => {
  await page.goto(`${WEB}/register`);
  await page.getByLabel("Full name").fill("Ravi Renewals");
  await page
    .getByLabel("Email")
    .fill(`e2e-renewals-${randomUUID()}@example.test`);
  await page.getByLabel("Password").fill("e2e-very-long-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/onboarding|\/orgs/);
  await page.getByLabel("Organisation name").fill("E2E Renewals Co");
  await page.getByRole("button", { name: "Create organisation" }).click();
  await page.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const base = page.url();
  const B = `/v1/orgs/${base.split("/orgs/")[1]}`;
  const steel = await must(
    call(`${B}/contacts`, { name: "Asha Steel", isVendor: true }),
  );
  const freight = await must(
    call(`${B}/contacts`, { name: "Bharat Freight", isVendor: true }),
  );
  const due = await must(
    call(`${B}/purchases/vendor-contracts`, {
      contactId: steel.id,
      title: "Steel supply",
      startDate: addDays(T, -300),
      endDate: addDays(T, 20),
      paymentTermsDays: 30,
      prices: [
        { hsnCode: "7208", description: "Steel sheet 2mm", unitPrice: "50" },
      ],
    }),
  );
  const lapsed = await must(
    call(`${B}/purchases/vendor-contracts`, {
      contactId: freight.id,
      title: "Freight",
      startDate: addDays(T, -200),
      endDate: addDays(T, -5),
    }),
  );

  await page.goto(`${base}/purchases/vendor-contracts/renewals`);
  const table = page.getByRole("table", { name: "Contract renewals" });
  await table.waitFor();
  const rows = table.locator("tbody tr");
  assert.match(
    await rows.nth(0).innerText(),
    /VC-002 Freight[\s\S]*Bharat Freight[\s\S]*ended 5 days ago[\s\S]*Ended without renewal/,
  );
  assert.match(
    await rows.nth(1).innerText(),
    /VC-001 Steel supply[\s\S]*Asha Steel[\s\S]*ends in 20 days[\s\S]*1[\s\S]*Renewal due/,
  );
  if (SHOTS)
    await page.screenshot({
      path: `${SHOTS}/contract-renewals.png`,
      fullPage: true,
    });

  await rows.nth(1).getByRole("link").click();
  await page.waitForURL(new RegExp(`/purchases/vendor-contracts/${due.id}$`));
  await page.getByLabel("Renewal ends").fill(addDays(T, 385));
  await page.getByLabel("Price change (%)").fill("5");
  await page.getByRole("button", { name: "Renew", exact: true }).click();
  await page.waitForURL(
    (u) =>
      /\/purchases\/vendor-contracts\/[0-9a-f-]{24,36}$/.test(u.pathname) &&
      !u.pathname.endsWith(due.id),
  );
  await page.getByRole("heading", { name: "VC-003: Steel supply" }).waitFor();
  await page.getByText("Renews").waitFor();
  assert.match(
    await page.getByRole("table", { name: "Contract prices" }).innerText(),
    /7208[\s\S]*52\.50/,
  );
  if (SHOTS)
    await page.screenshot({
      path: `${SHOTS}/contract-renewed.png`,
      fullPage: true,
    });

  await page.goto(`${base}/purchases/vendor-contracts/${lapsed.id}`);
  await page
    .getByText("Bills are no longer checked against agreed prices")
    .waitFor();
  await page
    .getByLabel("Why it will not be renewed")
    .fill("Freight moved in-house");
  await page.getByRole("button", { name: "Not renewing", exact: true }).click();
  await page.getByText("Not renewing: Freight moved in-house").waitFor();

  await page.goto(`${base}/purchases/vendor-contracts/renewals`);
  await table.waitFor();
  assert.equal(await rows.count(), 1);
  assert.match(
    await rows.nth(0).innerText(),
    /VC-001 Steel supply[\s\S]*Renewed[\s\S]*by VC-003/,
  );
  assert.deepEqual(consoleErrors, []);
});
