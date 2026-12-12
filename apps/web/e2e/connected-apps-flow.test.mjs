/**
 * Browser end-to-end test for connected apps (INTG-001, INTG-038 to INTG-049): a sandbox
 * connection with granted scopes, a sync through the field mapping, a retried rate limit in the
 * history, and the reconciliation after a provider change. Real Next.js app, API and MongoDB.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { chromium } from "playwright";

const WEB = process.env.WEB_URL ?? "http://localhost:3000";
const SHOTS = process.env.E2E_SCREENSHOTS;
let browser, owner;
const consoleErrors = [];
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
    await browser.newContext({ viewport: { width: 1440, height: 1000 } })
  ).newPage();
  owner.on(
    "console",
    (m) => m.type() === "error" && consoleErrors.push(m.text()),
  );
});
after(async () => {
  await browser?.close();
});

test("a sandbox connection syncs customers, retries and reconciles", async () => {
  await register(
    owner,
    "Ira Integrator",
    `e2e-connected-apps-${randomUUID()}@example.test`,
  );
  await owner.getByLabel("Organisation name").fill("E2E Connected Co");
  await owner.getByRole("button", { name: "Create organisation" }).click();
  await owner.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const base = owner.url();
  consoleErrors.length = 0;

  await owner
    .getByRole("link", { name: "Connected apps", exact: true })
    .click();
  await owner
    .getByRole("heading", { name: "Connected apps", exact: true })
    .waitFor();
  await owner
    .getByRole("table", { name: "Connector catalogue" })
    .getByText("QuickBooks Online")
    .waitFor();
  const form = owner.getByRole("form", { name: "New connection" });
  await form.getByLabel("Connector").selectOption("quickbooks");
  assert.equal(
    await form.getByLabel("Name").inputValue(),
    "QuickBooks Online sandbox",
  );
  assert.ok(
    await form.getByRole("checkbox", { name: "customers:read" }).isChecked(),
  );
  await form.getByRole("checkbox", { name: "vendors:read" }).uncheck();
  await form.getByRole("button", { name: "Connect" }).click();
  await owner.waitForURL(/connected-apps\/[0-9a-f-]{36}$/);
  await owner
    .getByRole("heading", { name: "QuickBooks Online sandbox" })
    .waitFor();

  // A rate limit on the first call is waited out and the sync carries on.
  await owner
    .getByRole("button", { name: "Fail next call: rate limit" })
    .click();
  await owner.getByText("The next call will fail with rate limit.").waitFor();
  await owner.getByRole("button", { name: "Sync customers" }).click();
  await owner
    .getByRole("status")
    .filter({ hasText: "4 read, 4 created" })
    .waitFor({ timeout: 15_000 });
  const history = owner.getByRole("table", { name: "Sync history" });
  await history.getByText("rate limit, waited 1s").waitFor();
  await history.getByText("Answered").waitFor();

  // A change at the provider shows in the reconciliation, and the next sync brings it in.
  const sandbox = owner.getByRole("form", { name: "Change a sandbox record" });
  await sandbox.getByLabel("Record id").fill("quickbooks-C-2");
  await sandbox.getByLabel("Provider field").fill("displayName");
  await sandbox.getByLabel("New value").fill("Bluefin Analytics Pvt Ltd");
  await sandbox.getByRole("button", { name: "Change record" }).click();
  const rec = owner.getByRole("table", { name: "Sync reconciliation" });
  await rec
    .getByRole("row", { name: /quickbooks-C-2/ })
    .getByText("Changed at the provider")
    .waitFor();
  if (SHOTS)
    await owner.screenshot({
      path: `${SHOTS}/connected-apps-connection.png`,
      fullPage: true,
    });
  await owner.getByRole("button", { name: "Sync customers" }).click();
  await owner
    .getByRole("status")
    .filter({ hasText: "1 updated, 3 unchanged" })
    .waitFor();
  await rec
    .getByRole("row", { name: /quickbooks-C-2/ })
    .getByText("Matches")
    .waitFor();
  await rec.getByText("Bluefin Analytics Pvt Ltd").first().waitFor();

  // The imported customer is a real contact.
  await owner.goto(`${base}/sales/customers`);
  await owner.getByText("Bluefin Analytics Pvt Ltd").first().waitFor();
  await owner.goto(`${base}/settings/connected-apps`);
  await owner
    .getByRole("table", { name: "Your connections" })
    .getByRole("link", { name: "QuickBooks Online sandbox" })
    .waitFor();
  if (SHOTS)
    await owner.screenshot({
      path: `${SHOTS}/connected-apps.png`,
      fullPage: true,
    });
  assert.deepEqual(consoleErrors, []);
});
