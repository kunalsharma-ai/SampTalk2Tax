/**
 * Browser end-to-end test for product analytics (ADMIN-016): an organisation posts an invoice; a super
 * admin opens Platform admin → Product analytics and sees active organisations and Sales in use, for
 * 30 and 7 days, with no organisation named. Real Next.js app → real API → real MongoDB.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { after, before, test } from "node:test";
import { chromium } from "playwright";

const WEB = process.env.WEB_URL ?? "http://localhost:3000";
const API_DIR = fileURLToPath(new URL("../../api", import.meta.url));
const SHOTS = process.env.E2E_SCREENSHOTS;
const T = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
let browser;
const consoleErrors = [];
const grant = (email) =>
  execFileSync(
    process.execPath,
    [
      "--env-file-if-exists=../../.env",
      "dist/admin/grant-admin.js",
      "--email",
      email,
    ],
    { cwd: API_DIR, encoding: "utf8" },
  );

before(async () => {
  browser = await chromium.launch();
});
after(async () => browser?.close());

test("a super admin sees which product areas organisations use", async () => {
  const tag = randomUUID().slice(0, 8);
  const email = `e2e-analytics-admin-${tag}@example.test`;
  const page = await (
    await browser.newContext({ viewport: { width: 1440, height: 900 } })
  ).newPage();
  page.on(
    "console",
    (m) => m.type() === "error" && consoleErrors.push(m.text()),
  );
  const call = (path, body, method = body ? "POST" : "GET") =>
    page.evaluate(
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
  await page.goto(`${WEB}/register`);
  await page.getByLabel("Full name").fill(`Analytics Admin ${tag}`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("e2e-very-long-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/onboarding|\/orgs/);
  await page.getByLabel("Organisation name").fill(`Analysed ${tag}`);
  await page.getByRole("button", { name: "Create organisation" }).click();
  await page.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const base = `/v1/orgs/${page.url().split("/").pop()}`;
  const accounts = Object.fromEntries(
    (await call(`${base}/accounts`)).body.map((a) => [a.code, a.id]),
  );
  const customer = (
    await call(`${base}/contacts`, { name: `Buyer ${tag}`, isCustomer: true })
  ).body;
  const inv = await call(`${base}/sales/documents`, {
    kind: "INVOICE",
    contactId: customer.id,
    issueDate: T,
    post: true,
    lines: [{ accountId: accounts["4100"], quantity: "1", unitPrice: "300" }],
  });
  assert.equal(inv.status, 201);
  grant(email);

  await page.goto(`${WEB}/admin`);
  await page
    .getByRole("link", { name: "Product analytics", exact: true })
    .click();
  await page.waitForURL(/\/admin\/product-analytics$/);
  const table = page.getByRole("table", { name: "Use by product area" });
  const sales = table.getByRole("row").filter({ hasText: /^Sales/ });
  await sales.waitFor();
  assert.ok(
    Number((await sales.getByRole("cell").nth(1).textContent()).trim()) >= 1,
  );
  await page.getByLabel("Period").selectOption("7");
  await page.getByText(/against the 7 days before/).waitFor();
  assert.equal(await page.getByText(`Analysed ${tag}`).count(), 0);
  if (SHOTS)
    await page.screenshot({
      path: `${SHOTS}/admin-product-analytics.png`,
      fullPage: true,
    });
  assert.deepEqual(consoleErrors, []);
});
