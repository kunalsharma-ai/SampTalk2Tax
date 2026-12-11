/**
 * Browser end-to-end test for landed costs (INV-009): freight posted on the Landed costs page and spread
 * over two receipts by value raises the items' stock value; the share of goods already sold goes
 * to cost of sales. Real Next.js app, API and MongoDB.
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

test("freight spread over receipts raises stock value", async () => {
  await register(
    owner,
    "Lata Landed",
    `e2e-landed-${randomUUID()}@example.test`,
  );
  await owner.getByLabel("Organisation name").fill("E2E Landed Co");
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
  const add = (code, name) =>
    must(
      call(owner, `${B}/inventory/items`, {
        code,
        name,
        unit: "pcs",
        inventoryAccountId: acc("1300"),
        cogsAccountId: acc("5000"),
      }),
    );
  const cement = await add("CEM", "Cement bag");
  const steel = await add("STL", "Steel rod");
  const receive = (id, quantity, unitCost) =>
    must(
      call(owner, `${B}/inventory/items/${id}/movements`, {
        kind: "RECEIPT",
        date: addDays(T, -6),
        quantity,
        unitCost,
        counterAccountId: acc("2100"),
        reference: `GRN ${id.slice(0, 4)}`,
      }),
    );
  const rc = await receive(cement.id, "100", "400");
  const rs = await receive(steel.id, "50", "1200");
  await must(
    call(owner, `${B}/inventory/items/${steel.id}/movements`, {
      kind: "ISSUE",
      date: addDays(T, -3),
      quantity: "25",
    }),
  );
  consoleErrors.length = 0; // the fiscal years that already exist log a 409

  await owner.goto(`${base}/inventory/landed-costs`);
  const form = owner.locator('form[aria-label="Post a landed cost"]');
  await form.getByLabel("What it is").fill("Freight");
  await form.getByLabel("Amount (INR)").fill("5000");
  await form.getByLabel("Reference (optional)").fill("LR-7781");
  const receipts = owner.getByRole("table", {
    name: "Receipts to spread over",
  });
  await receipts.getByLabel(`Spread over ${rc.number}`).check();
  await receipts.getByLabel(`Spread over ${rs.number}`).check();
  await form.getByRole("button", { name: "Post landed cost" }).click();
  await owner
    .getByRole("status")
    .filter({ hasText: /LC-\d{6} posted/ })
    .waitFor();
  const posted = owner.getByRole("table", { name: "Landed costs posted" });
  await posted.locator("tbody tr").first().waitFor();
  const row = await posted.locator("tbody tr").first().innerText();
  assert.match(row, /LC-\d{6} Freight[\s\S]*By value · LR-7781/);
  assert.match(row, /CEM SM-\d{6}: ₹2,000\.00/);
  assert.match(row, /STL SM-\d{6}: ₹3,000\.00/);
  assert.match(row, /₹5,000\.00\s*₹3,500\.00\s*₹1,500\.00/);
  if (SHOTS)
    await owner.screenshot({
      path: `${SHOTS}/inventory-landed-costs.png`,
      fullPage: true,
    });

  await posted.getByRole("link", { name: "STL" }).click();
  await owner.getByRole("heading", { name: "STL Steel rod" }).waitFor();
  const movements = owner.getByRole("table", { name: "Stock movements" });
  assert.match(
    await movements.locator("tbody tr").last().innerText(),
    /SM-\d{6} Landed cost[\s\S]*Freight[\s\S]*₹1,500\.00/,
  );
  const item = await must(call(owner, `${B}/inventory/items/${steel.id}`));
  assert.equal(item.value, "31500.00");
  assert.equal(item.averageCost, "1260.0000");
  assert.deepEqual(consoleErrors, []);
});
