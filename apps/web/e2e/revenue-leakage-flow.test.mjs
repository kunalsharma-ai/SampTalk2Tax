/**
 * Browser end-to-end test for revenue leakage (LEAK-001..015): an owner bills a customer twice,
 * the second time below the last price, then opens Revenue leakage from Sales, reads the
 * finding's records and assumptions, follows a record to its invoice, and marks the finding
 * recovered with a reason. Real Next.js app → real API → real MongoDB.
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

test("revenue leakage shows a rate billed too low with its evidence, and records the recovery", async () => {
  await page.goto(`${WEB}/register`);
  await page.getByLabel("Full name").fill("Leela Leakwatch");
  await page.getByLabel("Email").fill(`e2e-leak-${randomUUID()}@example.test`);
  await page.getByLabel("Password").fill("e2e-very-long-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/onboarding|\/orgs/);
  await page.getByLabel("Organisation name").fill("E2E Leakage Co");
  await page.getByRole("button", { name: "Create organisation" }).click();
  await page.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const base = page.url();
  const orgId = base.split("/orgs/")[1];
  const B = `/v1/orgs/${orgId}`;
  const accounts = (await call(`${B}/accounts`)).body;
  const acc = (code) =>
    (accounts.accounts ?? accounts).find((a) => a.code === code).id;
  const customer = await must(
    call(`${B}/contacts`, { name: "Kaveri Textiles", isCustomer: true }),
  );
  const invoice = (date, price) =>
    must(
      call(`${B}/sales/documents`, {
        kind: "INVOICE",
        contactId: customer.id,
        issueDate: date,
        post: true,
        lines: [
          {
            accountId: acc("4100"),
            description: "Monthly bookkeeping",
            quantity: "1",
            unitPrice: price,
          },
        ],
      }),
    );
  await invoice(addDays(T, -40), "30000.00");
  const low = await invoice(addDays(T, -5), "24000.00");

  await page
    .getByRole("link", { name: "Revenue leakage", exact: true })
    .first()
    .click();
  await page.waitForURL(/\/sales\/revenue-leakage$/);
  const findings = page.getByRole("region", { name: "Leakage findings" });
  await findings.waitFor();
  const row = findings
    .locator("tbody tr")
    .filter({ hasText: "billed below Kaveri Textiles" });
  await row.waitFor();
  assert.match(
    await row.innerText(),
    /Incorrect invoice rates[\s\S]*₹6,000\.00[\s\S]*₹6,000\.00/,
  );
  const checks = page.getByRole("region", { name: "Leakage checks" });
  assert.match(await checks.innerText(), /Incorrect invoice rates\s*1 open/);

  await row.getByRole("button", { name: "Show evidence" }).click();
  await row
    .getByText("The earlier price of 30000.00 still applied", { exact: false })
    .waitFor();
  if (SHOTS)
    await page.screenshot({
      path: `${SHOTS}/revenue-leakage.png`,
      fullPage: true,
    });

  await row.getByRole("button", { name: "Mark recovered" }).click();
  const dialog = page.getByRole("dialog");
  await dialog
    .getByLabel("Reason")
    .fill("Debit note raised for the difference");
  await dialog.getByRole("button", { name: "Mark recovered" }).click();
  await dialog.waitFor({ state: "detached" });
  await findings.getByText("No revenue leakage found").waitFor();
  await page.getByRole("combobox", { name: "Show" }).selectOption("reviewed");
  await findings
    .getByText(
      /Recovered .* by Leela Leakwatch: Debit note raised for the difference/,
    )
    .waitFor();

  const reviewed = findings.locator("tbody tr").first();
  // The evidence stays open from before.
  await reviewed.getByRole("button", { name: "Hide evidence" }).waitFor();
  await reviewed.getByRole("link", { name: low.number }).click();
  await page.waitForURL(new RegExp(`/sales/invoices/${low.id}`));
  assert.deepEqual(consoleErrors, []);
});
