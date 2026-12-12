/**
 * Browser end-to-end test for project purchasing, cash flow and closure (PROJ-005, 006, 011, 012,
 * 019): a purchase order linked to the project, a bill and its payment, contractor costs, the cash
 * flow by month, and closing and reopening the project. Real Next.js app, API and MongoDB.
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

test("orders are committed, bills and payments split, cash flows and the project closes", async () => {
  await register(
    owner,
    "Pallavi Purchasing",
    `e2e-project-purchasing-${randomUUID()}@example.test`,
  );
  await owner.getByLabel("Organisation name").fill("E2E Shopfitters");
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
  const customer = (
    await must(
      call(owner, `${B}/contacts`, { name: "Lotus Retail", isCustomer: true }),
    )
  ).id;
  const vendor = (
    await must(
      call(owner, `${B}/contacts`, {
        name: "Bala Electricals",
        isVendor: true,
      }),
    )
  ).id;
  const project = (
    await must(
      call(owner, `${B}/dimensions`, {
        type: "PROJECT",
        code: "SHOP1",
        name: "Shop fit-out",
        contactId: customer,
      }),
    )
  ).id;
  const sheet = (
    await must(
      call(owner, `${B}/job-costing/sheets`, {
        projectId: project,
        kind: "PROJECT",
        budget: { SUBCONTRACT: "20000" },
        categoryAccounts: [{ accountId: acc["6600"], category: "SUBCONTRACT" }],
      }),
    )
  ).id;
  const po = await must(
    call(owner, `${B}/purchases/orders`, {
      contactId: vendor,
      orderDate: T,
      matchMode: "TWO_WAY",
      lines: [
        {
          accountId: acc["6600"],
          description: "Wiring",
          quantity: "1",
          unitPrice: "8000",
        },
      ],
    }),
  );
  await must(call(owner, `${B}/purchases/orders/${po.id}/issue`, {}));
  consoleErrors.length = 0; // the fiscal years that already exist log a 409

  await owner.goto(`${base}/job-costing/${sheet}`);
  await owner.getByRole("button", { name: "Purchasing and cash" }).click();
  await owner.waitForURL(/\/purchasing$/);
  await owner
    .getByRole("heading", {
      name: "SHOP1 Shop fit-out: purchasing, cash and closure",
    })
    .waitFor();

  // Link the order: it is committed.
  const link = owner.locator('form[aria-label="Link a purchase order"]');
  await link
    .getByLabel("Purchase order")
    .selectOption({ label: `${po.reference} Bala Electricals` });
  await link.getByRole("button", { name: "Link order" }).click();
  const orders = owner.getByRole("table", {
    name: "Purchase orders for the project",
  });
  await orders.getByText(po.reference).waitFor();
  await owner.getByText("₹8,000.00").first().waitFor();

  // The bill from the order, part paid, and a customer invoice, part paid.
  const bill = await must(
    call(owner, `${B}/purchases/documents`, {
      kind: "BILL",
      contactId: vendor,
      issueDate: T,
      dueDate: addDays(T, 30),
      purchaseOrderId: po.id,
      post: true,
      lines: [
        {
          accountId: acc["6600"],
          quantity: "1",
          unitPrice: "8000",
          projectId: project,
          purchaseOrderLineId: po.lines[0].id,
        },
      ],
    }),
  );
  await must(
    call(owner, `${B}/purchases/payments`, {
      contactId: vendor,
      date: T,
      bankAccountId: acc["1120"],
      amount: "5000",
      reference: "NEFT-1",
      allocations: [{ documentId: bill.id, amount: "5000" }],
    }),
  );
  const inv = await must(
    call(owner, `${B}/sales/documents`, {
      kind: "INVOICE",
      contactId: customer,
      issueDate: T,
      dueDate: addDays(T, 40),
      post: true,
      lines: [
        {
          accountId: acc["4200"],
          quantity: "1",
          unitPrice: "30000",
          projectId: project,
        },
      ],
    }),
  );
  await must(
    call(owner, `${B}/sales/payments`, {
      contactId: customer,
      date: T,
      bankAccountId: acc["1120"],
      amount: "12000",
      allocations: [{ documentId: inv.id, amount: "12000" }],
    }),
  );
  await owner.reload();
  const bills = owner.getByRole("table", { name: "Bills on the project" });
  await bills.locator("tbody tr").first().waitFor();
  assert.match(
    await bills.locator("tbody tr").first().innerText(),
    /Bala Electricals[\s\S]*₹8,000\.00[\s\S]*₹5,000\.00[\s\S]*₹3,000\.00/,
  );
  const contractors = owner.getByRole("table", { name: "Contractor costs" });
  assert.match(
    await contractors.locator("tbody tr").first().innerText(),
    /Bala Electricals[\s\S]*1[\s\S]*₹8,000\.00[\s\S]*₹5,000\.00[\s\S]*₹3,000\.00/,
  );
  const flow = owner.getByRole("table", { name: "Project cash flow" });
  const thisMonth = flow.locator("tbody tr", { hasText: "This month" });
  assert.match(await thisMonth.innerText(), /₹12,000\.00[\s\S]*₹5,000\.00/);
  if (SHOTS)
    await owner.screenshot({
      path: `${SHOTS}/project-purchasing.png`,
      fullPage: true,
    });

  // Close: only unpaid documents are left, so no note is needed. Then reopen.
  const checks = owner.getByRole("list", { name: "What is left" });
  await checks.getByText(/customer invoice is not fully paid/).waitFor();
  const close = owner.locator('form[aria-label="Close the project"]');
  await close.getByRole("button", { name: "Close the project" }).click();
  await owner.getByText("This project is closed").waitFor();
  await owner.getByText("Margin at closing", { exact: false }).waitFor();
  await owner.getByRole("button", { name: "Reopen the project" }).click();
  await owner.locator('form[aria-label="Close the project"]').waitFor();
  assert.deepEqual(consoleErrors, []);
});
