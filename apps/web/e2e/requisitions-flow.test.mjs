/**
 * Browser end-to-end test for purchase requisitions (PROC-001..005): an owner asks to buy laptops
 * through the form; the owner cannot approve it; a second person with the approver role approves it;
 * the owner asks two vendors for quotes (one by email), records both quotes, sees the cheaper complete
 * quote recommended and awards it, which creates a draft purchase order. Real Next.js app, API and MongoDB.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import { startSmtpStandIn } from "../../../test-support/smtp-stand-in.mjs";

const WEB = process.env.WEB_URL ?? "http://localhost:3000";
const SHOTS = process.env.E2E_SCREENSHOTS;
let browser, owner, approver, smtp;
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
  smtp = await startSmtpStandIn(Number(process.env.SMTP_STAND_IN_PORT ?? 4556));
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
  await smtp?.close();
});

test("a requisition is approved by someone else, quoted by two vendors and ordered from the recommended one", async () => {
  await register(
    owner,
    "Rhea Requester",
    `e2e-req-owner-${randomUUID()}@example.test`,
  );
  await owner.getByLabel("Organisation name").fill("E2E Requisitions Co");
  await owner.getByRole("button", { name: "Create organisation" }).click();
  await owner.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const base = owner.url();
  const orgId = base.split("/orgs/")[1];
  const B = `/v1/orgs/${orgId}`;
  await must(
    call(owner, `${B}/contacts`, {
      name: "Nimbus Computers",
      isVendor: true,
      email: "sales@nimbus.example.test",
    }),
  );
  await must(
    call(owner, `${B}/contacts`, { name: "Orbit Traders", isVendor: true }),
  );

  await owner.goto(`${base}/purchases/requisitions`);
  await owner.getByText("No requisitions yet").waitFor();
  await owner.getByRole("button", { name: "Ask to buy", exact: true }).click();
  await owner
    .getByLabel("What is being bought")
    .fill("Laptops for the new analysts");
  await owner.getByLabel("Needed by").fill(addDays(T, 30));
  await owner.getByLabel("Why (optional)").fill("Two analysts join next month");
  const line = owner.getByRole("group", { name: "Line 1" });
  await line.getByLabel("Item or service").fill("Laptop 14 inch");
  await line.getByLabel("Quantity").fill("2");
  await line.getByLabel("Estimated unit price").fill("60000");
  if (SHOTS)
    await owner.screenshot({
      path: `${SHOTS}/requisition-new.png`,
      fullPage: true,
    });
  await owner.getByRole("button", { name: "Send for approval" }).click();
  await owner.waitForURL(/\/purchases\/requisitions\/[0-9a-f-]{24,36}$/);
  const url = owner.url();
  await owner
    .getByRole("heading", { name: "PR-000001 Laptops for the new analysts" })
    .waitFor();
  await owner
    .getByText(
      "Waiting for an approver. The person who asked cannot approve their own requisition.",
    )
    .waitFor();
  assert.equal(
    await owner.getByRole("button", { name: "Approve", exact: true }).count(),
    0,
  );
  assert.match(
    await owner.getByRole("table", { name: "Requisition lines" }).innerText(),
    /Laptop 14 inch[\s\S]*2[\s\S]*60,000\.00[\s\S]*1,20,000\.00/,
  );

  const approverEmail = `e2e-req-approver-${randomUUID()}@example.test`;
  await register(approver, "Arjun Approver", approverEmail);
  assert.equal(
    (
      await call(owner, `${B}/members`, {
        email: approverEmail,
        role: "APPROVER",
      })
    ).status,
    201,
  );
  await approver.goto(url);
  await approver.getByLabel("Note").fill("Within the hiring budget");
  await approver.getByRole("button", { name: "Approve", exact: true }).click();
  await approver
    .getByText("Decided by Arjun Approver: Within the hiring budget")
    .waitFor();
  assert.equal(
    await approver.getByRole("button", { name: "Request quotes" }).count(),
    0,
    "an approver cannot buy",
  );

  await owner.reload();
  const vendors = owner.getByRole("group", { name: "Vendors to ask" });
  await vendors.getByLabel("Nimbus Computers").check();
  await vendors.getByLabel("Orbit Traders").check();
  await owner.getByRole("button", { name: "Request quotes" }).click();
  const requested = owner.getByRole("table", { name: "Quotes requested" });
  await requested.waitFor();
  const reqText = await requested.innerText();
  assert.match(
    reqText,
    /Nimbus Computers[\s\S]*Emailed to sales@nimbus\.example\.test/,
  );
  assert.match(reqText, /Orbit Traders[\s\S]*No email address on the vendor/);
  const mail = smtp.messages.find((m) =>
    m.to.includes("sales@nimbus.example.test"),
  );
  assert.ok(mail, "the vendor with an email address got the request");
  assert.match(mail.text, /Laptop 14 inch/);

  const record = async (vendor, price, days) => {
    await owner
      .getByLabel("Vendor", { exact: true })
      .selectOption({ label: vendor });
    await owner.getByLabel("Delivery time (days)").fill(String(days));
    await owner.getByLabel("Unit price: Laptop 14 inch").fill(price);
    await owner.getByRole("button", { name: "Record quote" }).click();
    await owner
      .getByRole("table", { name: "Quote comparison" })
      .getByText(vendor)
      .waitFor();
  };
  await record("Nimbus Computers", "58500", 10);
  await record("Orbit Traders", "57000", 5);
  const comparison = owner.getByRole("table", { name: "Quote comparison" });
  const rows = comparison.locator("tbody tr");
  assert.match(
    await rows.nth(0).innerText(),
    /1[\s\S]*Orbit Traders[\s\S]*1,14,000\.00[\s\S]*-5[\s\S]*5 days[\s\S]*Complete, valid, in time/,
  );
  assert.match(
    await rows.nth(1).innerText(),
    /2[\s\S]*Nimbus Computers[\s\S]*1,17,000\.00/,
  );
  await owner.getByText("Recommended: Orbit Traders").waitFor();
  if (SHOTS)
    await owner.screenshot({
      path: `${SHOTS}/requisition-quotes.png`,
      fullPage: true,
    });

  await rows.nth(0).getByRole("button", { name: "Award" }).click();
  await owner.getByText(/^Ordered: purchase order /).waitFor();
  await owner.getByRole("link", { name: "Open the purchase order" }).click();
  await owner.waitForURL(/\/purchases\/orders\/[0-9a-f-]{24,36}$/);
  const req = await must(
    call(owner, `${B}/procurement/requisitions/${url.split("/").pop()}`),
  );
  assert.equal(req.status, "ORDERED");
  const po = await must(
    call(owner, `${B}/purchases/orders/${req.purchaseOrder.id}`),
  );
  assert.equal(po.status, "DRAFT");
  assert.match(po.total, /^114000(\.00)?$/);
  if (SHOTS)
    await owner.screenshot({
      path: `${SHOTS}/requisition-order.png`,
      fullPage: true,
    });

  await owner.goto(`${base}/purchases/requisitions`);
  assert.match(
    await owner.getByRole("table", { name: "Requisitions" }).innerText(),
    /PR-000001 Laptops for the new analysts[\s\S]*Rhea Requester[\s\S]*1,20,000\.00[\s\S]*Ordered/,
  );
  assert.deepEqual(consoleErrors, []);
});
