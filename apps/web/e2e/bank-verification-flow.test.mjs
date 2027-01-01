/**
 * Browser end-to-end test for bank account verification (INTG-005): an owner sets up the
 * organisation's own RazorpayX keys under Connected apps, adds a vendor's Indian bank account,
 * checks it with the bank and sees the name the bank holds; a name that does not match warns
 * before verifying, and the check never marks the details verified. Real Next.js app → real API →
 * real MongoDB → the real RazorpayX client against a local stand-in (port 4562). The API must run
 * with BANK_VERIFY_API_URL=http://127.0.0.1:4562/v1.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import { startBankVerifyStandIn } from "../../../test-support/bank-verify-stand-in.mjs";

const WEB = process.env.WEB_URL ?? "http://localhost:3000";
let browser, page, bv;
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
  bv = await startBankVerifyStandIn(4562);
  bv.accounts.set("50100012345678", {
    status: "active",
    registeredName: "KESTREL TOOLS PRIVATE LIMITED",
  });
  bv.accounts.set("50100099990000", {
    status: "active",
    registeredName: "ZENITH STEEL WORKS",
  });
});
after(async () => {
  await browser?.close();
  await bv?.close();
});

test("an owner checks a vendor’s bank account with the bank before verifying it", async () => {
  await page.goto(`${WEB}/register`);
  await page.getByLabel("Full name").fill("Vera Verify");
  await page
    .getByLabel("Email")
    .fill(`e2e-bank-verify-${randomUUID()}@example.test`);
  await page.getByLabel("Password").fill("e2e-very-long-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/onboarding/);
  await page.getByLabel("Organisation name").fill("E2E Bank Verify Traders");
  await page.getByRole("button", { name: "Create organisation" }).click();
  await page.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const orgId = page.url().split("/").pop();
  const O = `${WEB}/orgs/${orgId}`;
  const vendor = (
    await call(`/v1/orgs/${orgId}/contacts`, {
      name: "Kestrel Tools",
      isVendor: true,
    })
  ).body;

  // Without a provider the vendor's card says where to set it up.
  await page.goto(`${O}/purchases/vendors/${vendor.id}`);
  await page.getByRole("button", { name: "Add bank details" }).click();
  let dlg = page.getByRole("dialog");
  await dlg.getByLabel("Account holder name").fill("Kestrel Tools Pvt Ltd");
  await dlg.getByLabel("Account number").fill("50100012345678");
  await dlg.getByLabel("IFSC").fill("HDFC0001234");
  await dlg.getByRole("button", { name: "Save bank details" }).click();
  await dlg.waitFor({ state: "hidden" });
  const checks = page.locator('[aria-label="Checks with the bank"]');
  await checks
    .getByText(/Set up RazorpayX account validation under Settings/)
    .waitFor();
  assert.equal(
    await checks
      .getByRole("button", { name: "Check with the bank" })
      .isDisabled(),
    true,
  );

  // The owner sets up the provider; the secret is not shown again.
  await page.goto(`${O}/settings/connected-apps`);
  const card = page.locator('[aria-label="Bank account verification"]');
  await card.getByText("Not set up yet.").waitFor();
  await card.getByLabel("Key id").fill(bv.keys.keyId);
  await card.getByLabel("Key secret").fill(bv.keys.keySecret);
  await card.getByLabel("RazorpayX account number").fill(bv.keys.sourceAccount);
  await card.getByRole("button", { name: "Set up" }).click();
  await card
    .getByText(/secret ending .*0001, paid from account …0001/)
    .waitFor();
  assert.equal(await card.getByLabel("Key secret").inputValue(), "");
  assert.equal((await page.content()).includes(bv.keys.keySecret), false);

  // Checking the account: active, and the name matches.
  await page.goto(`${O}/purchases/vendors/${vendor.id}`);
  await checks.getByRole("button", { name: "Check with the bank" }).click();
  await checks.getByText("Name matches", { exact: true }).waitFor();
  await checks
    .getByText(/the bank holds it for "KESTREL TOOLS PRIVATE LIMITED"/)
    .waitFor();
  // Still not verified: a person does that.
  await page.getByText("Not verified", { exact: true }).waitFor();

  // New details whose name the bank holds differently: a warning, and the older check is marked.
  await page.getByRole("button", { name: "Change…" }).click();
  dlg = page.getByRole("dialog");
  await dlg.getByLabel("Account number").fill("50100099990000");
  await dlg.getByRole("button", { name: "Save bank details" }).click();
  await dlg.waitFor({ state: "hidden" });
  await checks.getByRole("button", { name: "Check with the bank" }).click();
  await checks
    .getByText(/The bank holds this account for “ZENITH STEEL WORKS”/)
    .waitFor();
  await checks.getByText("(earlier details)").waitFor();
  assert.equal(bv.requests.filter((r) => r.method === "POST").length, 2);

  assert.deepEqual(consoleErrors, []);
});
