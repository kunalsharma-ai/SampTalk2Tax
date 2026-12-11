/**
 * Browser end-to-end test for requisition insights (PROC-028, PROC-021): with laptops billed by two
 * vendors and an open purchase order, a new requisition for laptops shows the order and the recent
 * bill as possible duplicates and suggests both vendors, the one with the lower price first.
 * Real Next.js app, API and MongoDB.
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

test("a requisition shows possible duplicates and vendors who supplied the item", async () => {
  await register(
    owner,
    "Ira Insight",
    `e2e-insight-${randomUUID()}@example.test`,
  );
  await owner.getByLabel("Organisation name").fill("E2E Insights Co");
  await owner.getByRole("button", { name: "Create organisation" }).click();
  await owner.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const base = owner.url();
  const B = `/v1/orgs/${base.split("/orgs/")[1]}`;
  const accounts = await must(call(owner, `${B}/accounts`));
  const acc = (code) =>
    (accounts.accounts ?? accounts).find((a) => a.code === code).id;
  const nimbus = await must(
    call(owner, `${B}/contacts`, { name: "Nimbus Computers", isVendor: true }),
  );
  const orbit = await must(
    call(owner, `${B}/contacts`, { name: "Orbit Traders", isVendor: true }),
  );
  const bill = (vendor, daysAgo, unitPrice, reference) =>
    must(
      call(owner, `${B}/purchases/documents`, {
        kind: "BILL",
        contactId: vendor.id,
        issueDate: addDays(T, -daysAgo),
        dueDate: addDays(T, -daysAgo),
        reference,
        post: true,
        lines: [
          {
            accountId: acc("6400"),
            description: "Laptop 14 inch",
            quantity: "1",
            unitPrice,
          },
        ],
      }),
    );
  await bill(nimbus, 25, "61000", "NC-1");
  await bill(orbit, 5, "58000", "OT-1");
  const po = await must(
    call(owner, `${B}/purchases/orders`, {
      contactId: nimbus.id,
      orderDate: T,
      expectedDate: addDays(T, 5),
      lines: [
        {
          accountId: acc("6400"),
          description: "Laptops 14 inch for sales",
          quantity: "2",
          unitPrice: "60000",
        },
      ],
    }),
  );
  const r = await must(
    call(owner, `${B}/procurement/requisitions`, {
      title: "Laptops for analysts",
      neededBy: addDays(T, 20),
      lines: [
        {
          description: "Laptop 14 inch",
          quantity: "2",
          estimatedUnitPrice: "60000",
          accountId: acc("6400"),
        },
      ],
    }),
  );
  consoleErrors.length = 0;

  await owner.goto(`${base}/purchases/requisitions/${r.id}`);
  const dups = owner.getByRole("table", { name: "Possible duplicates" });
  await dups.waitFor();
  await owner
    .getByText(
      "3 recent records look like the same purchase: check it is not bought twice.",
    )
    .waitFor();
  const text = await dups.innerText();
  assert.match(
    text,
    new RegExp(`Purchase order ${po.reference}, Nimbus Computers`),
  );
  assert.match(text, /Bill [^\n]*, Orbit Traders/);
  assert.match(text, /Bill [^\n]*, Nimbus Computers/);
  const suggested = owner.getByRole("list", { name: "Suggested vendors" });
  assert.match(
    await suggested.locator("li").nth(0).innerText(),
    /Orbit Traders[\s\S]*Supplied this before · Lowest last price · Last billed on[\s\S]*Laptop 14 inch: ₹58,000\.00/,
  );
  assert.match(
    await suggested.locator("li").nth(1).innerText(),
    /Nimbus Computers[\s\S]*Laptop 14 inch: ₹61,000\.00/,
  );
  if (SHOTS)
    await owner.screenshot({
      path: `${SHOTS}/requisition-insights.png`,
      fullPage: true,
    });
  await owner.getByRole("link", { name: po.reference }).click();
  await owner.waitForURL(new RegExp(`/purchases/orders/${po.id}$`));
  assert.deepEqual(consoleErrors, []);
});
