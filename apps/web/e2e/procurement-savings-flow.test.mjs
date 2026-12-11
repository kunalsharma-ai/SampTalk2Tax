/**
 * Browser end-to-end test for procurement savings and repeat purchases (PROC-026, PROC-027): paper
 * billed by two vendors at different prices shows the saving at the lowest price, and as a regular
 * purchase with its next expected date. Real Next.js app, API and MongoDB.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { chromium } from "playwright";

const WEB = process.env.WEB_URL ?? "http://localhost:3000";
const SHOTS = process.env.E2E_SCREENSHOTS;
let browser, owner, approver;
const consoleErrors = [];
const T = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
const addDays = (iso, n) =>
  new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000)
    .toISOString()
    .slice(0, 10);

async function call(page, path, body, method = body ? "POST" : "GET") {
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

async function register(page, name, email) {
  await page.goto(`${WEB}/register`);
  await page.getByLabel("Full name").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("e2e-very-long-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/onboarding|\/orgs/);
}

before(async () => {
  browser = await chromium.launch();
  owner = await (
    await browser.newContext({ viewport: { width: 1440, height: 900 } })
  ).newPage();
  approver = await (
    await browser.newContext({ viewport: { width: 1440, height: 900 } })
  ).newPage();
  for (const p of [owner, approver])
    p.on(
      "console",
      (m) => m.type() === "error" && consoleErrors.push(m.text()),
    );
});
after(async () => {
  await browser?.close();
});

test("procurement savings show the lowest vendor price and the next repeat purchase", async () => {
  await register(
    owner,
    "Sana Savings",
    `e2e-savings-${randomUUID()}@example.test`,
  );
  await owner.getByLabel("Organisation name").fill("E2E Savings Co");
  await owner.getByRole("button", { name: "Create organisation" }).click();
  await owner.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const base = owner.url();
  const B = `/v1/orgs/${base.split("/orgs/")[1]}`;
  const accounts = await must(call(owner, `${B}/accounts`));
  const acc = (code) =>
    (accounts.accounts ?? accounts).find((a) => a.code === code).id;
  const y = Number(T.slice(0, 4));
  for (const fiscalYear of [y - 1, y, y + 1])
    await call(owner, `${B}/periods/fiscal-years`, { fiscalYear });
  const acme = await must(
    call(owner, `${B}/contacts`, { name: "Acme Stationers", isVendor: true }),
  );
  const bharat = await must(
    call(owner, `${B}/contacts`, { name: "Bharat Paper", isVendor: true }),
  );
  const bill = (vendor, daysAgo, quantity, unitPrice, reference) =>
    must(
      call(owner, `${B}/purchases/documents`, {
        kind: "BILL",
        contactId: vendor.id,
        issueDate: addDays(T, -daysAgo),
        dueDate: addDays(T, -daysAgo),
        reference,
        post: true,
        lines: [
          {
            accountId: acc("6600"),
            description: "A4 paper ream",
            quantity,
            unitPrice,
          },
        ],
      }),
    );
  await bill(acme, 150, "10", "300", "AS-1");
  await bill(acme, 120, "10", "310", "AS-2");
  await bill(bharat, 90, "20", "280", "BP-1");
  await bill(acme, 60, "10", "320", "AS-3");
  consoleErrors.length = 0; // the fiscal years that already exist log a 409

  await owner.goto(`${base}/purchases/savings`);
  const diffs = owner.getByRole("table", {
    name: "Price differences between vendors",
  });
  await diffs.waitFor();
  assert.match(
    await diffs.locator("tbody tr").first().innerText(),
    /A4 paper ream[\s\S]*6600 Professional Fees · 4 purchases, 50 units[\s\S]*Bharat Paper: ₹280\.00 \(1×\)[\s\S]*Lowest[\s\S]*Acme Stationers: ₹310\.00 \(3×\)[\s\S]*₹14,900\.00[\s\S]*₹900\.00/,
  );
  const repeats = owner.getByRole("table", {
    name: "Expected repeat purchases",
  });
  assert.match(
    await repeats.locator("tbody tr").first().innerText(),
    /A4 paper ream[\s\S]*30 days[\s\S]*10[\s\S]*Overdue[\s\S]*₹280\.00 from Bharat Paper/,
  );
  if (SHOTS)
    await owner.screenshot({
      path: `${SHOTS}/procurement-savings.png`,
      fullPage: true,
    });
  assert.deepEqual(consoleErrors, []);
});
