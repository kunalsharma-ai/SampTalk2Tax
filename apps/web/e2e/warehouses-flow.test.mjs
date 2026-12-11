/**
 * Browser end-to-end test for warehouse accounting (INV-004): warehouses added on the Warehouses
 * page, a receipt recorded into one from the item's page, stock moved to the other, and the stock
 * by warehouse adding up to the item's value. Real Next.js app, API and MongoDB.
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

test("stock is received into a warehouse and moved to another", async () => {
  await register(
    owner,
    "Gita Godown",
    `e2e-warehouse-${randomUUID()}@example.test`,
  );
  await owner.getByLabel("Organisation name").fill("E2E Godown Co");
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
  const item = await must(
    call(owner, `${B}/inventory/items`, {
      code: "CEM-50",
      name: "Cement bag 50kg",
      unit: "bag",
      inventoryAccountId: acc("1300"),
      cogsAccountId: acc("5000"),
    }),
  );
  consoleErrors.length = 0; // the fiscal years that already exist log a 409

  await owner.goto(`${base}/inventory/warehouses`);
  await owner.getByText("No warehouses yet").waitFor();
  const add = owner
    .locator("form")
    .filter({ has: owner.getByRole("button", { name: "Add warehouse" }) });
  const table = owner.getByRole("table", { name: "Warehouses" });
  for (const [code, name] of [
    ["PNQ", "Pune godown"],
    ["DEL", "Delhi depot"],
  ]) {
    await add.getByLabel("Warehouse code").fill(code);
    await add.getByLabel("Warehouse name").fill(name);
    await add.getByRole("button", { name: "Add warehouse" }).click();
    await table.getByRole("link", { name: `${code} ${name}` }).waitFor();
  }

  await owner.goto(`${base}/inventory/${item.id}`);
  const rec = owner.locator('[aria-label="Record a movement"]').first();
  await rec.getByRole("tab", { name: "Receipt" }).click();
  await rec.getByLabel("Quantity (bag)", { exact: true }).fill("100");
  await rec.getByLabel("Unit cost", { exact: true }).fill("400");
  await rec
    .getByLabel("Warehouse", { exact: true })
    .selectOption({ label: "PNQ Pune godown" });
  await rec.getByRole("button", { name: "Record receipt" }).click();
  const byWarehouse = owner.getByRole("table", { name: "Stock by warehouse" });
  await byWarehouse.getByRole("link", { name: "Pune godown" }).waitFor();
  assert.match(
    await byWarehouse.innerText(),
    /Pune godown\s*100 bag\s*₹40,000\.00/,
  );

  const form = owner.locator('form[aria-label="Move stock"]');
  await form.getByLabel("Move to").selectOption({ label: "DEL Delhi depot" });
  await form.getByLabel("Quantity to move (bag)").fill("30");
  await form.getByLabel("Transfer note (optional)").fill("Truck MH12 4411");
  await form.getByRole("button", { name: "Move stock" }).click();
  await byWarehouse.getByRole("link", { name: "Delhi depot" }).waitFor();
  const text = await byWarehouse.innerText();
  assert.match(text, /Pune godown\s*70 bag\s*₹28,000\.00/);
  assert.match(text, /Delhi depot\s*30 bag\s*₹12,000\.00/);
  assert.match(
    await owner
      .getByRole("table", { name: "Transfers between warehouses" })
      .innerText(),
    /ST-\d{6}[\s\S]*Truck MH12 4411[\s\S]*Pune godown\s*Delhi depot\s*30/,
  );
  if (SHOTS)
    await owner.screenshot({
      path: `${SHOTS}/inventory-warehouse-stock.png`,
      fullPage: true,
    });

  await owner.goto(`${base}/inventory/warehouses`);
  await table.waitFor();
  assert.match(
    await table.innerText(),
    /DEL Delhi depot[\s\S]*1\s*₹12,000\.00[\s\S]*PNQ Pune godown[\s\S]*1\s*₹28,000\.00/,
  );
  await table.getByRole("link", { name: "DEL Delhi depot" }).click();
  const held = owner.getByRole("table", { name: "Items held here" });
  await held.waitFor();
  assert.match(
    await held.innerText(),
    /CEM-50 Cement bag 50kg\s*30 bag\s*₹12,000\.00/,
  );
  if (SHOTS)
    await owner.screenshot({
      path: `${SHOTS}/inventory-warehouse.png`,
      fullPage: true,
    });
  assert.deepEqual(consoleErrors, []);
});
