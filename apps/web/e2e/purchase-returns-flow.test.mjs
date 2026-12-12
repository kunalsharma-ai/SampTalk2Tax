/**
 * Browser end-to-end test for purchase returns (PROC-012): goods received and billed on a purchase
 * order are returned from the order page, which prepares a draft vendor credit; the return shows on
 * the order and on the purchase returns list, and is cancelled again. Real Next.js app, API and
 * MongoDB.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { chromium } from "playwright";

const WEB = process.env.WEB_URL ?? "http://localhost:3000";
const SHOTS = process.env.E2E_SCREENSHOTS;
let browser, owner, approver;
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
  approver = await (
    await browser.newContext({ viewport: { width: 1440, height: 900 } })
  ).newPage();
  for (const p of [owner, approver])
    p.on(
      "console",
      (m) => m.type() === "error" && consoleErrors.push(m.text()),
    );
});
after(async () => {
  await browser?.close();
});

test("returning billed goods from a purchase order prepares a vendor credit", async () => {
  await register(
    owner,
    "Rhea Returns",
    `e2e-returns-${randomUUID()}@example.test`,
  );
  await owner.getByLabel("Organisation name").fill("E2E Returns Co");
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
  const vendor = await must(
    call(owner, `${B}/contacts`, { name: "Osprey Cartons", isVendor: true }),
  );
  let po = await must(
    call(owner, `${B}/purchases/orders`, {
      contactId: vendor.id,
      orderDate: addDays(T, -10),
      lines: [
        {
          accountId: acc("6600"),
          description: "Packing cartons",
          quantity: "100",
          unitPrice: "40",
        },
      ],
    }),
  );
  await must(call(owner, `${B}/purchases/orders/${po.id}/issue`, {}));
  await must(
    call(owner, `${B}/purchases/orders/${po.id}/receipts`, {
      receiptDate: addDays(T, -5),
      lines: [{ orderLineId: po.lines[0].id, quantity: "60" }],
    }),
  );
  const billed = await must(
    call(owner, `${B}/purchases/orders/${po.id}/bill`, {
      issueDate: addDays(T, -4),
      reference: "OC/118",
    }),
  );
  await must(
    call(owner, `${B}/purchases/documents/${billed.documentId}/post`, {}),
  );
  consoleErrors.length = 0; // the fiscal years that already exist log a 409

  await owner.goto(`${base}/purchases/orders/${po.id}`);
  await owner.getByRole("button", { name: "Return goods…" }).click();
  const dialog = owner.getByRole("dialog");
  await dialog.getByLabel("Returning on line 1").fill("5");
  await dialog.getByLabel("Note").fill("Crushed in transit");
  await dialog.getByRole("button", { name: "Record return" }).click();
  await dialog.waitFor({ state: "hidden" });
  const returns = owner.getByRole("table", { name: "Returns to the vendor" });
  await returns.waitFor();
  const row = await returns.locator("tbody tr").first().innerText();
  assert.match(
    row,
    /RTN-\d{4}[\s\S]*Damaged[\s\S]*Crushed in transit[\s\S]*Line 1: 5 \(5 billed\)[\s\S]*₹200\.00[\s\S]*Draft vendor credit/,
  );
  // The order's lines refresh after the returns card.
  const lines = owner.getByRole("table", { name: "Lines" });
  await lines.getByText("5 returned").waitFor();
  assert.match(await lines.innerText(), /55\s*5 returned/);
  if (SHOTS)
    await owner.screenshot({
      path: `${SHOTS}/purchase-order-return.png`,
      fullPage: true,
    });

  await owner.goto(`${base}/purchases/returns`);
  const list = owner.getByRole("table", { name: "Purchase returns" });
  await list.waitFor();
  assert.match(
    await list.locator("tbody tr").first().innerText(),
    /RTN-\d{4}[\s\S]*Osprey Cartons[\s\S]*PO-\d{4}[\s\S]*Damaged[\s\S]*₹200\.00[\s\S]*Draft vendor credit[\s\S]*To post/,
  );
  assert.match(
    await owner.locator("main").innerText(),
    /Credits to post\s*1/i,
  );
  if (SHOTS)
    await owner.screenshot({
      path: `${SHOTS}/purchase-returns.png`,
      fullPage: true,
    });
  await list.getByRole("link", { name: "Draft vendor credit" }).click();
  await owner.waitForURL(/\/purchases\/bills\/[0-9a-f-]{36}$/);
  await owner.getByText("Packing cartons").first().waitFor();

  await owner.goto(`${base}/purchases/orders/${po.id}`);
  await owner
    .getByRole("table", { name: "Returns to the vendor" })
    .getByRole("button", { name: "Cancel…" })
    .click();
  const cancel = owner.getByRole("dialog");
  await cancel.getByLabel("Reason").fill("Vendor kept them after all");
  await cancel.getByRole("button", { name: "Cancel return" }).click();
  await cancel.waitFor({ state: "hidden" });
  await owner
    .getByRole("table", { name: "Returns to the vendor" })
    .getByText("Cancelled", { exact: true })
    .waitFor();
  po = await must(call(owner, `${B}/purchases/orders/${po.id}`));
  assert.equal(po.lines[0].received, "60");
  assert.equal(po.lines[0].returned, "0");
  assert.deepEqual(consoleErrors, []);
});
