/**
 * Browser end-to-end test for manufacturing (INV-014/015/016): a bill of materials added from the
 * screen, a production order started from it, materials issued, labour and overhead applied and
 * goods finished in two parts at the cost built up. Real Next.js app, API and MongoDB.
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

test("a production order builds up work in progress and finishes goods at cost", async () => {
  await register(
    owner,
    "Meera Maker",
    `e2e-manufacturing-${randomUUID()}@example.test`,
  );
  await owner.getByLabel("Organisation name").fill("E2E Table Works");
  await owner.getByRole("button", { name: "Create organisation" }).click();
  await owner.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const base = owner.url();
  const B = `/v1/orgs/${base.split("/orgs/")[1]}`;
  const y = Number(T.slice(0, 4));
  for (const fiscalYear of [y - 1, y, y + 1])
    await call(owner, `${B}/periods/fiscal-years`, { fiscalYear });
  const acc = Object.fromEntries(
    (await must(call(owner, `${B}/accounts`))).map((a) => [a.code, a.id]),
  );
  await must(
    call(owner, `${B}/accounts`, {
      code: "1320",
      name: "Work in Progress",
      type: "ASSET",
      subtype: "INVENTORY",
    }),
  );
  const fg = (
    await must(
      call(owner, `${B}/accounts`, {
        code: "1330",
        name: "Finished Goods",
        type: "ASSET",
        subtype: "INVENTORY",
      }),
    )
  ).id;
  await must(
    call(owner, `${B}/accounts`, {
      code: "5150",
      name: "Production Variance",
      type: "EXPENSE",
      subtype: "COST_OF_SALES",
    }),
  );
  const item = async (code, name, inventoryAccountId = acc["1300"]) =>
    (
      await must(
        call(owner, `${B}/inventory/items`, {
          code,
          name,
          unit: "pcs",
          inventoryAccountId,
          cogsAccountId: acc["5000"],
        }),
      )
    ).id;
  const wood = await item("WOOD", "Oak plank");
  const screws = await item("SCREW", "Wood screw");
  await item("TABLE", "Oak table", fg);
  for (const [id, quantity, unitCost] of [
    [wood, "100", "12.5"],
    [screws, "500", "0.4"],
  ])
    await must(
      call(owner, `${B}/inventory/items/${id}/movements`, {
        kind: "RECEIPT",
        date: T,
        quantity,
        unitCost,
        counterAccountId: acc["2100"],
      }),
    );
  consoleErrors.length = 0; // the fiscal years that already exist log a 409

  // A bill of materials from the screen.
  await owner.goto(`${base}/inventory/boms`);
  const add = owner.locator('form[aria-label="Add a bill of materials"]');
  await add
    .getByLabel("Item it makes")
    .selectOption({ label: "TABLE Oak table" });
  await add.getByLabel("One batch makes").fill("10");
  await add
    .getByLabel("Component 1", { exact: true })
    .selectOption({ label: "WOOD Oak plank (pcs)" });
  await add.getByLabel("Quantity 1", { exact: true }).fill("20");
  await add.getByLabel("Scrap % 1", { exact: true }).fill("5");
  await add.getByRole("button", { name: "Add a component" }).click();
  await add
    .getByLabel("Component 2", { exact: true })
    .selectOption({ label: "SCREW Wood screw (pcs)" });
  await add.getByLabel("Quantity 2", { exact: true }).fill("80");
  await add.getByRole("button", { name: "Add labour or overhead" }).click();
  await add.getByLabel("Cost 1", { exact: true }).fill("Labour");
  await add
    .getByLabel("Absorbed from 1", { exact: true })
    .selectOption({ label: "6100 Salaries and Wages" });
  await add.getByLabel("Amount 1", { exact: true }).fill("750");
  await add.getByRole("button", { name: "Save bill" }).click();
  await add.getByText("Version 1 saved.").waitFor();
  const bills = owner.getByRole("table", {
    name: "Bills of materials on record",
  });
  await bills.getByText("TABLE Oak table").waitFor();
  // wood 21 × 12.5 + screws 80 × 0.4 + labour 750 = 1,044.50 for 10
  assert.match(
    await bills.locator("tbody tr").first().innerText(),
    /10 pcs[\s\S]*2[\s\S]*₹104\.45/,
  );
  await bills.getByRole("link", { name: "TABLE Oak table" }).click();
  await owner.waitForURL(/\/inventory\/boms\/[0-9a-f-]{36}$/);
  await owner.getByText("₹1,044.50", { exact: true }).waitFor();
  const scale = owner.locator('form[aria-label="Cost for a quantity"]');
  await scale.getByLabel("Cost for a quantity").fill("20");
  await scale.getByRole("button", { name: "Work it out" }).click();
  await owner.getByText("₹2,089.00", { exact: true }).waitFor();
  if (SHOTS)
    await owner.screenshot({
      path: `${SHOTS}/inventory-bill-of-materials.png`,
      fullPage: true,
    });

  // A production order started from the bill.
  await owner
    .getByRole("link", { name: "Start a production order from this bill" })
    .click();
  await owner.waitForURL(/\/inventory\/production\?bom=/);
  const start = owner.locator('form[aria-label="Start a production order"]');
  await start.getByLabel("Quantity to make").fill("10");
  await start.getByRole("button", { name: "Start order" }).click();
  await owner.waitForURL(/\/inventory\/production\/[0-9a-f-]{36}$/);
  await owner
    .getByRole("heading", { name: /^MO-\d{6}: TABLE Oak table$/ })
    .waitFor();

  const issue = owner.locator('form[aria-label="Issue materials"]');
  await issue.getByRole("button", { name: "Issue", exact: true }).click();
  const materials = owner.getByRole("table", {
    name: "Materials for this order",
  });
  await owner.getByRole("table", { name: "Production history" }).waitFor();
  assert.match(
    await materials.locator("tbody tr").first().innerText(),
    /WOOD[\s\S]*21[\s\S]*21[\s\S]*0[\s\S]*79/,
  );

  await owner.getByRole("tab", { name: "Apply labour and overhead" }).click();
  await owner
    .locator('form[aria-label="Apply labour and overhead"]')
    .getByRole("button", { name: "Apply" })
    .click();
  await owner.getByText("₹1,044.50", { exact: true }).first().waitFor();

  await owner.getByRole("tab", { name: "Finish goods" }).click();
  const finish = owner.locator('form[aria-label="Finish goods"]');
  await finish.getByLabel("Quantity finished").fill("4");
  await finish.getByRole("button", { name: "Finish" }).click();
  await owner.getByText("4 / 10").waitFor();
  await owner.getByText("₹626.70", { exact: true }).first().waitFor();
  await finish.getByLabel("Quantity finished").fill("6");
  await finish.getByLabel(/Last goods on this order/).check();
  await finish.getByRole("button", { name: "Finish" }).click();
  await owner.getByText("10 / 10").waitFor();
  await owner.getByText("Completed", { exact: true }).first().waitFor();
  const history = owner.getByRole("table", { name: "Production history" });
  assert.equal(await history.locator("tbody tr").count(), 5);
  assert.match(
    await history.locator("tbody tr").last().innerText(),
    /Goods finished[\s\S]*6[\s\S]*₹626\.70/,
  );
  if (SHOTS)
    await owner.screenshot({
      path: `${SHOTS}/inventory-production-order.png`,
      fullPage: true,
    });

  const table = await must(call(owner, `${B}/inventory/items`));
  const t = table.items.find((i) => i.code === "TABLE");
  assert.deepEqual([t.onHand, t.value], ["10", "1044.50"]);

  await owner.goto(`${base}/inventory/production`);
  const orders = owner.getByRole("table", { name: "Production orders" });
  assert.match(
    await orders.locator("tbody tr").first().innerText(),
    /MO-\d{6}[\s\S]*TABLE Oak table[\s\S]*10 of 10 pcs[\s\S]*₹0\.00[\s\S]*Completed/,
  );
  assert.deepEqual(consoleErrors, []);
});
