/**
 * Browser end-to-end test for standard costing (INV-011): a standard-costed item added from the
 * screen, a receipt above standard posting a variance, and revising the standard, which revalues
 * the stock on hand. Real Next.js app, API and MongoDB.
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

test("a standard-costed item posts variances and revalues on a new standard", async () => {
  await register(
    owner,
    "Sunil Standard",
    `e2e-standard-${randomUUID()}@example.test`,
  );
  await owner.getByLabel("Organisation name").fill("E2E Standard Cost Co");
  await owner.getByRole("button", { name: "Create organisation" }).click();
  await owner.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const base = owner.url();
  const B = `/v1/orgs/${base.split("/orgs/")[1]}`;
  const y = Number(T.slice(0, 4));
  for (const fiscalYear of [y - 1, y, y + 1])
    await call(owner, `${B}/periods/fiscal-years`, { fiscalYear });
  await must(
    call(owner, `${B}/accounts`, {
      code: "5100",
      name: "Purchase Price Variance",
      type: "EXPENSE",
      subtype: "COST_OF_SALES",
    }),
  );
  consoleErrors.length = 0; // the fiscal years that already exist log a 409

  await owner.goto(`${base}/inventory`);
  const add = owner
    .locator("form")
    .filter({ has: owner.getByRole("button", { name: "Add item" }) });
  await add.getByLabel("Code (SKU)").fill("BRK-10");
  await add.getByLabel("Name", { exact: true }).fill("Steel bracket");
  await add.getByLabel("Unit").fill("pcs");
  await add.getByLabel("Costing method").selectOption("STANDARD");
  await add.getByLabel("Standard cost per unit").fill("100");
  await add
    .getByLabel("Variance account")
    .selectOption({ label: "5100 Purchase Price Variance" });
  await add.getByRole("button", { name: "Add item" }).click();
  await owner.waitForURL(/\/inventory\/[0-9a-f-]{36}$/);
  await owner.getByRole("heading", { name: "BRK-10 Steel bracket" }).waitFor();

  const rec = owner.locator('[aria-label="Record a movement"]');
  const movements = owner.getByRole("table", { name: "Stock movements" });
  await rec.getByLabel("Quantity (pcs)").fill("10");
  await rec.getByLabel("Unit cost paid").fill("105");
  await rec.getByRole("button", { name: "Record receipt" }).click();
  await movements.locator("tbody tr").first().waitFor();
  assert.match(
    await movements.locator("tbody tr").first().innerText(),
    /Receipt[\s\S]*Paid 105 a unit · variance 50\.00[\s\S]*10[\s\S]*₹100\.00[\s\S]*₹1,000\.00/,
  );

  const card = owner.locator('[aria-label="Standard cost and variances"]');
  const revise = owner.locator('form[aria-label="Revise the standard cost"]');
  await revise.getByLabel("New standard cost").fill("110");
  await revise.getByLabel("Why it is changing").fill("New price list");
  await revise.getByRole("button", { name: "Revise standard" }).click();
  await movements.getByText("Standard cost revised").waitFor();
  assert.match(
    await movements.locator("tbody tr").nth(1).innerText(),
    /Standard cost revised[\s\S]*100 to 110[\s\S]*₹100\.00/,
  );
  await owner.getByText("₹1,100.00", { exact: true }).first().waitFor();
  assert.match(
    await card.innerText(),
    /Paid above standard[\s\S]*₹50\.00[\s\S]*Paid below standard[\s\S]*₹100\.00/i,
  );
  if (SHOTS)
    await owner.screenshot({
      path: `${SHOTS}/inventory-standard-costing.png`,
      fullPage: true,
    });
  const after = await must(
    call(owner, `${B}/inventory/items/${owner.url().split("/").pop()}`),
  );
  assert.equal(after.standardCost, "110");
  assert.equal(after.value, "1100.00");
  assert.deepEqual(consoleErrors, []);
});
