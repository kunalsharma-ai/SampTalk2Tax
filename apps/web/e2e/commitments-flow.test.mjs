/**
 * Browser end-to-end test for purchase commitments and budget checks (PROC-009/017/019/020): with an
 * approved software budget, a posted bill and an issued order, a requisition that takes the account
 * over budget shows the check to the approver, who cannot approve without a note and then does with
 * one; Purchase commitments shows what is left. Real Next.js app, API and MongoDB.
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

test("a requisition over budget needs a note to approve, and commitments show what is left", async () => {
  await register(
    owner,
    "Bina Budget",
    `e2e-commit-owner-${randomUUID()}@example.test`,
  );
  await owner.getByLabel("Organisation name").fill("E2E Commitments Co");
  await owner.getByRole("button", { name: "Create organisation" }).click();
  await owner.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const base = owner.url();
  const B = `/v1/orgs/${base.split("/orgs/")[1]}`;
  const accounts = await must(call(owner, `${B}/accounts`));
  const acc = (code) =>
    (accounts.accounts ?? accounts).find((a) => a.code === code).id;
  const approverEmail = `e2e-commit-approver-${randomUUID()}@example.test`;
  await register(approver, "Chetan Checker", approverEmail);
  assert.equal(
    (
      await call(owner, `${B}/members`, {
        email: approverEmail,
        role: "APPROVER",
      })
    ).status,
    201,
  );

  const years = await must(call(owner, `${B}/budgets`));
  const fy = years.currentFiscalYear;
  const fyEnd = years.years.find((y) => y.fiscalYear === fy).to;
  const neededBy = addDays(T, 20) < fyEnd ? addDays(T, 20) : fyEnd;
  const budget = (
    await must(
      call(owner, `${B}/budgets`, {
        fiscalYear: fy,
        name: "Plan",
        basis: "EMPTY",
      }),
    )
  ).budget;
  await must(
    call(
      owner,
      `${B}/budgets/${budget.id}/lines`,
      { lines: [{ accountId: acc("6400"), amounts: Array(12).fill("10000") }] },
      "PUT",
    ),
  );
  await must(call(owner, `${B}/budgets/${budget.id}/submit`, {}));
  await must(call(approver, `${B}/budgets/${budget.id}/approve`, {}));
  const vendor = await must(
    call(owner, `${B}/contacts`, { name: "Cloud Seats Ltd", isVendor: true }),
  );
  await must(
    call(owner, `${B}/purchases/documents`, {
      kind: "BILL",
      contactId: vendor.id,
      issueDate: T,
      dueDate: T,
      reference: "CS-1",
      post: true,
      lines: [{ accountId: acc("6400"), quantity: "1", unitPrice: "50000" }],
    }),
  );
  const po = await must(
    call(owner, `${B}/purchases/orders`, {
      contactId: vendor.id,
      orderDate: T,
      expectedDate: T,
      lines: [
        {
          accountId: acc("6400"),
          description: "Design seats",
          quantity: "10",
          unitPrice: "3000",
        },
      ],
    }),
  );
  await must(call(owner, `${B}/purchases/orders/${po.id}/issue`, {}));
  const draft = await must(
    call(owner, `${B}/procurement/requisitions`, {
      title: "Analytics licences",
      neededBy,
      lines: [
        {
          description: "Analytics seat",
          quantity: "10",
          estimatedUnitPrice: "5000",
          accountId: acc("6400"),
        },
      ],
    }),
  );
  await must(
    call(owner, `${B}/procurement/requisitions/${draft.id}/submit`, {}),
  );
  consoleErrors.length = 0;

  await approver.goto(`${base}/purchases/requisitions/${draft.id}`);
  const check = approver.getByRole("table", { name: "Budget check" });
  await check.waitFor();
  assert.match(
    await check.innerText(),
    /6400 Software and Subscriptions[\s\S]*50,000\.00[\s\S]*40,000\.00[\s\S]*-₹?10,000\.00[\s\S]*Over budget[\s\S]*by[\s\S]*10,000\.00/,
  );
  await approver
    .getByText(
      `Takes one account over the FY${fy} budget; approving needs a note saying why.`,
    )
    .waitFor();
  await approver.getByRole("button", { name: "Approve", exact: true }).click();
  const refused = approver
    .getByRole("alert")
    .filter({ hasText: "Not decided" });
  await refused.waitFor();
  assert.match(
    await refused.innerText(),
    /Add a note before approving|goes 10000\.00 over its budget/,
  );
  consoleErrors.length = 0; // the refused approval logs a 409; only errors after it count
  if (SHOTS)
    await approver.screenshot({
      path: `${SHOTS}/requisition-budget-check.png`,
      fullPage: true,
    });
  await approver
    .getByLabel("Note (needed to approve over budget)")
    .fill("Licences move from next quarter");
  await approver.getByRole("button", { name: "Approve", exact: true }).click();
  await approver.getByText("Approved over budget").waitFor();
  await approver
    .getByText(
      /Chetan Checker approved it although it takes an account over its budget: Licences move from next quarter/,
    )
    .waitFor();

  await owner.goto(`${base}/purchases/commitments`);
  const left = owner.getByRole("table", { name: "Budget left by account" });
  await left.waitFor();
  assert.match(
    await left.locator("tbody tr").first().innerText(),
    /6400 Software and Subscriptions[\s\S]*1,20,000\.00[\s\S]*50,000\.00[\s\S]*30,000\.00[\s\S]*50,000\.00[\s\S]*-₹?10,000\.00[\s\S]*108\.3%[\s\S]*Over budget/,
  );
  assert.match(
    await owner
      .getByRole("table", { name: "Committed on purchase orders" })
      .innerText(),
    /PO-[\s\S]*Cloud Seats Ltd[\s\S]*6400[\s\S]*30,000\.00/,
  );
  assert.match(
    await owner
      .getByRole("table", { name: "Committed on requisitions" })
      .innerText(),
    /PR-000001 Analytics licences[\s\S]*6400[\s\S]*50,000\.00/,
  );
  if (SHOTS)
    await owner.screenshot({
      path: `${SHOTS}/purchase-commitments.png`,
      fullPage: true,
    });
  await owner.getByLabel("Fiscal year").selectOption(String(fy + 1));
  await owner.getByText(`No approved budget for FY${fy + 1}`).waitFor();
  assert.deepEqual(consoleErrors, []);
});
