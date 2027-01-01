/**
 * Browser end-to-end test for multi-entity add-ons (SUBS-021): a platform administrator prices an
 * extra entity under Platform admin → Plans; the owner of a group's holding company (on a paid
 * plan) puts the group's branch on the holding company's subscription from Settings →
 * Subscription, the branch's page says whose subscription it is on, and the owner takes it off
 * again. Real Next.js app → real API → real MongoDB.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { after, before, test } from "node:test";
import { chromium } from "playwright";

const WEB = process.env.WEB_URL ?? "http://localhost:3000";
const API_DIR = fileURLToPath(new URL("../../api", import.meta.url));
let browser;
let admin;
const consoleErrors = [];

async function register(name, email) {
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  const page = await ctx.newPage();
  page.on(
    "console",
    (m) => m.type() === "error" && consoleErrors.push(m.text()),
  );
  await page.goto(`${WEB}/register`);
  await page.getByLabel("Full name").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("e2e-very-long-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/onboarding|\/orgs/);
  return page;
}

const call = (page, path, body, method = body ? "POST" : "GET") =>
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

before(async () => {
  browser = await chromium.launch();
});
after(async () => {
  // Leave the extra entity not on offer for the other browser tests.
  if (admin) {
    const p = (await call(admin, "/v1/admin/entity-add-on")).body;
    if (p?.prices)
      await call(
        admin,
        "/v1/admin/entity-add-on",
        { prices: p.prices, isActive: false, maxEntities: p.maxEntities },
        "PUT",
      );
  }
  await browser?.close();
});

test("an owner puts the group’s branch on the holding company’s subscription and takes it off", async () => {
  const tag = randomUUID().slice(0, 8);
  const adminEmail = `e2e-entity-admin-${tag}@example.test`;
  admin = await register("Entity Admin", adminEmail);
  execFileSync(
    process.execPath,
    [
      "--env-file-if-exists=../../.env",
      "dist/admin/grant-admin.js",
      "--email",
      adminEmail,
    ],
    { cwd: API_DIR, encoding: "utf8" },
  );

  // The extra entity priced in Platform admin.
  await admin.goto(`${WEB}/admin/plans`);
  const pricing = admin.locator('[aria-label="Extra entities"]');
  await pricing.getByLabel("INR monthly").fill("499");
  await pricing.getByLabel("INR annual").fill("4990");
  await pricing.getByLabel("USD monthly").fill("9");
  await pricing.getByLabel("USD annual").fill("90");
  await pricing.getByLabel("Most per subscription").fill("3");
  await pricing.getByRole("button", { name: "Save" }).click();
  await pricing.getByRole("status").getByText("Saved").waitFor();

  // The owner's holding company and branch; the holding company on a paid plan.
  const owner = await register(
    "Group Owner",
    `e2e-entity-owner-${tag}@example.test`,
  );
  await owner.getByLabel("Organisation name").fill(`E2E Group Holdings ${tag}`);
  await owner.getByRole("button", { name: "Create organisation" }).click();
  await owner.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const holding = owner.url().split("/").pop();
  const branch = (
    await call(owner, "/v1/orgs", {
      name: `E2E Group Branch ${tag}`,
      countryCode: "IN",
      functionalCurrency: "INR",
      fiscalYearStartMonth: 4,
    })
  ).body.id;
  assert.equal(
    (
      await call(admin, `/v1/admin/subscriptions/${holding}/activate`, {
        plan: "GROWTH",
        interval: "MONTHLY",
        paymentReference: "NEFT UTR E2E-1",
      })
    ).status,
    201,
  );

  await owner.goto(`${WEB}/orgs/${holding}/settings/subscription`);
  const card = owner.locator('[aria-label="Other entities"]');
  await card.getByText(/for INR 499 a month or 4990 a year each/).waitFor();
  await card
    .getByText("No other organisations on this subscription.")
    .waitFor();
  await card
    .getByLabel("Organisation to add")
    .selectOption({ label: `E2E Group Branch ${tag}` });
  await card.getByRole("button", { name: "Add to this subscription" }).click();
  await card.getByRole("cell", { name: `E2E Group Branch ${tag}` }).waitFor();
  await card.getByText(/Added to each renewal:/).waitFor();
  assert.match(await card.innerText(), /₹\s?499\.00/);

  // The branch is on the holding company's plan now.
  await owner.goto(`${WEB}/orgs/${branch}/settings/subscription`);
  const branchCard = owner.locator('[aria-label="Other entities"]');
  await branchCard
    .getByText(`On E2E Group Holdings ${tag}’s subscription`)
    .waitFor();
  await owner.getByText("Growth plan", { exact: true }).waitFor();

  // Taken off again from the holding company.
  await owner.goto(`${WEB}/orgs/${holding}/settings/subscription`);
  await card.getByRole("button", { name: "Take off" }).click();
  await card
    .getByText("No other organisations on this subscription.")
    .waitFor();
  await owner
    .locator('[aria-label="Subscription history"]')
    .getByText("Entity taken off")
    .waitFor();

  assert.deepEqual(consoleErrors, []);
});
