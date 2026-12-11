/**
 * Browser end-to-end test for stock returns (INV-006, INV-007): a customer return against the issue
 * it was sold on and a return to the vendor against its receipt, recorded from the item's page.
 * Real Next.js app, API and MongoDB.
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

test("customer and vendor returns are recorded against their movements", async () => {
  await register(
    owner,
    "Rohan Returns",
    `e2e-stock-returns-${randomUUID()}@example.test`,
  );
  await owner.getByLabel("Organisation name").fill("E2E Stock Returns Co");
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
      code: "PAINT-20L",
      name: "Wall paint 20 litre",
      unit: "tin",
      inventoryAccountId: acc("1300"),
      cogsAccountId: acc("5000"),
    }),
  );
  const mv = (b) =>
    must(call(owner, `${B}/inventory/items/${item.id}/movements`, b));
  await mv({
    kind: "RECEIPT",
    date: addDays(T, -9),
    quantity: "10",
    unitCost: "1000",
    counterAccountId: acc("2100"),
  });
  await mv({
    kind: "RECEIPT",
    date: addDays(T, -8),
    quantity: "5",
    unitCost: "1300",
    counterAccountId: acc("2100"),
  });
  const issue = await mv({
    kind: "ISSUE",
    date: addDays(T, -5),
    quantity: "6",
  });
  consoleErrors.length = 0; // the fiscal years that already exist log a 409

  await owner.goto(`${base}/inventory/${item.id}`);
  const form = owner.locator('form[aria-label="Record a return"]');
  const sold = await form
    .getByLabel("Sold on")
    .locator("option")
    .allInnerTexts();
  await form
    .getByLabel("Sold on")
    .selectOption({ label: sold.find((o) => o.startsWith(issue.number)) });
  await form.getByLabel("Quantity returned (tin)").fill("2");
  await form.getByLabel("Return reference (optional)").fill("CN-14");
  await form.getByRole("button", { name: "Record return" }).click();
  const movements = owner.getByRole("table", { name: "Stock movements" });
  await movements.getByText("Customer return").waitFor();
  assert.match(
    await movements.locator("tbody tr").nth(3).innerText(),
    /Customer return[\s\S]*CN-14[\s\S]*2[\s\S]*₹1,100\.00[\s\S]*₹2,200\.00[\s\S]*11/,
  );

  await form.getByLabel("Return", { exact: true }).selectOption("VENDOR");
  const received = await form
    .getByLabel("Received on")
    .locator("option")
    .allInnerTexts();
  assert.equal(received.length, 2);
  await form
    .getByLabel("Received on")
    .selectOption({ label: received.find((o) => /5 tin left/.test(o)) });
  await form.getByLabel("Quantity returned (tin)").fill("3");
  await form.getByRole("button", { name: "Record return" }).click();
  await movements.getByText("Return to vendor").waitFor();
  assert.match(
    await movements.locator("tbody tr").nth(4).innerText(),
    /Return to vendor[\s\S]*-3[\s\S]*₹1,300\.00[\s\S]*-₹3,900\.00[\s\S]*8/,
  );
  if (SHOTS)
    await owner.screenshot({
      path: `${SHOTS}/inventory-stock-returns.png`,
      fullPage: true,
    });
  const after = await must(call(owner, `${B}/inventory/items/${item.id}`));
  assert.equal(after.onHand, "8");
  assert.equal(after.value, "8200.00");
  assert.deepEqual(consoleErrors, []);
});
