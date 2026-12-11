/**
 * Browser end-to-end test for industry configuration (INV-021): an owner of a healthcare business
 * sees its configuration, compares another industry, applies it all, and new stock items default
 * to batch costing. Real Next.js app, API and MongoDB.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { chromium } from "playwright";

const WEB = process.env.WEB_URL ?? "http://localhost:3000";
const SHOTS = process.env.E2E_SCREENSHOTS;
let browser, owner;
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
  for (const p of [owner])
    p.on(
      "console",
      (m) => m.type() === "error" && consoleErrors.push(m.text()),
    );
});
after(async () => {
  await browser?.close();
});

test("an owner applies the configuration for a healthcare business", async () => {
  await register(
    owner,
    "Hema Health",
    `e2e-industry-${randomUUID()}@example.test`,
  );
  await owner.getByLabel("Organisation name").fill("E2E Industry Clinic");
  await owner.getByRole("button", { name: "Create organisation" }).click();
  await owner.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const base = owner.url();
  const B = `/v1/orgs/${base.split("/orgs/")[1]}`;
  await must(
    call(
      owner,
      `${B}/setup/profile`,
      {
        industry: "HEALTHCARE",
        size: "SMALL",
        framework: "INDIAN_GAAP",
        aiPreference: "ADVISE",
      },
      "PUT",
    ),
  );
  await must(call(owner, `${B}/modules`, { hidden: ["Inventory"] }, "PUT"));

  await owner.goto(`${base}/settings/industry`);
  await owner
    .getByRole("heading", { name: "Industry configuration", exact: true })
    .waitFor();
  assert.equal(
    await owner.getByLabel("Industry", { exact: true }).inputValue(),
    "HEALTHCARE",
  );
  const accounts = owner.getByRole("table", { name: "Industry accounts" });
  assert.match(
    await accounts.getByRole("row").filter({ hasText: "5080" }).innerText(),
    /Expired Stock Written Off[\s\S]*Not added yet/,
  );
  await owner
    .getByText("Suggested: By batch (lot)", { exact: false })
    .waitFor();

  // Comparing another industry does not change the profile.
  await owner
    .getByLabel("Industry", { exact: true })
    .selectOption("MANUFACTURING");
  await owner.getByText("Comparing with Manufacturing").waitFor();
  await accounts
    .getByRole("row")
    .filter({ hasText: "Work in Progress" })
    .waitFor();
  await owner
    .getByLabel("Industry", { exact: true })
    .selectOption("HEALTHCARE");
  await accounts.getByRole("row").filter({ hasText: "5080" }).waitFor();

  await owner.getByRole("button", { name: "Apply all of it" }).click();
  await owner
    .getByRole("status")
    .filter({ hasText: "This organisation is configured for Healthcare." })
    .waitFor();
  assert.match(
    await accounts.getByRole("row").filter({ hasText: "5080" }).innerText(),
    /In your chart/,
  );
  if (SHOTS)
    await owner.screenshot({
      path: `${SHOTS}/industry-configuration.png`,
      fullPage: true,
    });

  // Inventory is back in the menu, and a new item is batch-costed by default.
  await owner.goto(`${base}/inventory`);
  const add = owner
    .locator("form")
    .filter({ has: owner.getByRole("button", { name: "Add item" }) });
  await add
    .getByText("Each receipt is a named batch", { exact: false })
    .waitFor();
  assert.equal(await add.getByLabel("Costing method").inputValue(), "BATCH");
  const mods = await must(call(owner, `${B}/modules`));
  assert.ok(!mods.hidden.includes("Inventory"));
  assert.deepEqual(consoleErrors, []);
});
