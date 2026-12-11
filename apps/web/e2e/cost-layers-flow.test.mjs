/**
 * Browser end-to-end test for FIFO and batch costing (INV-013, INV-010): a batch-costed item added
 * from the screen, receipts naming batches, an issue from a chosen batch at its own cost, and a
 * FIFO issue crossing from the oldest receipt into the next. Real Next.js app, API and MongoDB.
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

test("batch and FIFO items issue at their layers' cost", async () => {
  await register(
    owner,
    "Lata Layers",
    `e2e-cost-layers-${randomUUID()}@example.test`,
  );
  await owner.getByLabel("Organisation name").fill("E2E Cost Layers Co");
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
  consoleErrors.length = 0; // the fiscal years that already exist log a 409

  // A batch-costed item added from the screen.
  await owner.goto(`${base}/inventory`);
  const add = owner
    .locator("form")
    .filter({ has: owner.getByRole("button", { name: "Add item" }) });
  await add.getByLabel("Code (SKU)").fill("MED-500");
  await add.getByLabel("Name", { exact: true }).fill("Syrup 500 ml");
  await add.getByLabel("Unit").fill("btl");
  await add.getByLabel("Costing method").selectOption("BATCH");
  await add.getByRole("button", { name: "Add item" }).click();
  await owner.waitForURL(/\/inventory\/[0-9a-f-]{36}$/);
  await owner.getByRole("heading", { name: "MED-500 Syrup 500 ml" }).waitFor();

  const rec = owner.locator('[aria-label="Record a movement"]');
  const movements = owner.getByRole("table", { name: "Stock movements" });
  const record = async (kind, fields, rows) => {
    await rec.getByRole("tab", { name: kind }).click();
    for (const [label, value, how] of fields)
      if (how === "select")
        await rec
          .getByLabel(label, { exact: true })
          .selectOption({ label: value });
      else await rec.getByLabel(label, { exact: true }).fill(value);
    await rec
      .getByRole("button", { name: `Record ${kind.toLowerCase()}` })
      .click();
    await movements
      .locator("tbody tr")
      .nth(rows - 1)
      .waitFor();
  };
  await record(
    "Receipt",
    [
      ["Quantity (btl)", "20"],
      ["Unit cost", "40"],
      ["Batch (lot)", "LOT-A1"],
    ],
    1,
  );
  await record(
    "Receipt",
    [
      ["Quantity (btl)", "10"],
      ["Unit cost", "55"],
      ["Batch (lot)", "LOT-B2"],
    ],
    2,
  );
  await record(
    "Issue",
    [
      ["Quantity (btl)", "4"],
      ["Batch", "LOT-B2 (10 btl left)", "select"],
    ],
    3,
  );
  assert.match(
    await movements.locator("tbody tr").nth(2).innerText(),
    /Issue[\s\S]*Batch LOT-B2[\s\S]*-4[\s\S]*₹55\.00[\s\S]*-₹220\.00/,
  );
  const batches = owner.getByRole("table", { name: "Batches on hand" });
  await batches
    .getByRole("row")
    .filter({ hasText: "LOT-B2" })
    .filter({ hasText: "330.00" })
    .waitFor();
  assert.match(
    await batches.getByRole("row").filter({ hasText: "LOT-A1" }).innerText(),
    /20 btl[\s\S]*₹40\.00[\s\S]*₹800\.00/,
  );
  const card = owner.getByRole("table", { name: "Cost layers" });
  assert.equal(await card.locator("tbody tr").count(), 2);
  await owner.getByText("Agrees with the item").waitFor();
  if (SHOTS)
    await owner.screenshot({
      path: `${SHOTS}/inventory-batch-costing.png`,
      fullPage: true,
    });

  // A FIFO item: the issue crosses from the oldest receipt into the next.
  const fifo = await must(
    call(owner, `${B}/inventory/items`, {
      code: "OIL-1L",
      name: "Oil 1 litre",
      unit: "can",
      inventoryAccountId: acc("1300"),
      cogsAccountId: acc("5000"),
      costingMethod: "FIFO",
    }),
  );
  const mv = (b) =>
    must(call(owner, `${B}/inventory/items/${fifo.id}/movements`, b));
  const r1 = await mv({
    kind: "RECEIPT",
    date: addDays(T, -3),
    quantity: "10",
    unitCost: "100",
    counterAccountId: acc("2100"),
  });
  const r2 = await mv({
    kind: "RECEIPT",
    date: addDays(T, -2),
    quantity: "10",
    unitCost: "130",
    counterAccountId: acc("2100"),
  });
  await owner.goto(`${base}/inventory/${fifo.id}`);
  await owner.getByRole("heading", { name: "OIL-1L Oil 1 litre" }).waitFor();
  await rec.getByRole("tab", { name: "Issue" }).click();
  await rec.getByLabel("At layer cost").waitFor();
  assert.equal(
    await rec.getByLabel("At layer cost").inputValue(),
    "Oldest stock first",
  );
  await record("Issue", [["Quantity (can)", "12"]], 3);
  assert.match(
    await movements.locator("tbody tr").nth(2).innerText(),
    new RegExp(
      `Issue[\\s\\S]*From ${r1.number} \\(10\\), ${r2.number} \\(2\\)[\\s\\S]*-12[\\s\\S]*-₹1,260\\.00`,
    ),
  );
  await owner
    .getByRole("table", { name: "Cost layers" })
    .getByRole("row")
    .filter({ hasText: r2.number })
    .filter({ hasText: "1,040.00" })
    .waitFor();
  if (SHOTS)
    await owner.screenshot({
      path: `${SHOTS}/inventory-fifo-costing.png`,
      fullPage: true,
    });
  assert.deepEqual(consoleErrors, []);
});
