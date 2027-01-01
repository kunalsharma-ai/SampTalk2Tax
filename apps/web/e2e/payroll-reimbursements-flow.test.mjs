/**
 * Browser end-to-end test for expense claims paid with salaries (PAY-009): an employee's approved
 * claim is added to a draft pay run on the run page, posting moves it into net salaries payable,
 * and paying net salaries marks the claim reimbursed. Real Next.js app → real API → real MongoDB.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { chromium } from "playwright";

const WEB = process.env.WEB_URL ?? "http://localhost:3000";
const SHOTS = process.env.E2E_SCREENSHOTS;
const T = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
const d = (n) =>
  new Date(Date.parse(`${T}T00:00:00Z`) - n * 86_400_000)
    .toISOString()
    .slice(0, 10);
const APR = `${Number(T.slice(0, 4)) - (T.slice(5, 7) < "04" ? 1 : 0)}-04`;
let browser, owner, vikram;
const consoleErrors = [];

async function call(page, path, body, method) {
  return page.evaluate(
    async ([p, b, m]) => {
      const r = await fetch(`/api/t2t${p}`, {
        method: m ?? (b ? "POST" : "GET"),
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
  await page.waitForURL(/\/onboarding/);
}

before(async () => {
  browser = await chromium.launch();
  owner = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  vikram = await (await browser.newContext()).newPage();
  for (const p of [owner, vikram])
    p.on(
      "console",
      (m) => m.type() === "error" && consoleErrors.push(m.text()),
    );
});
after(async () => browser?.close());

test("an approved claim is paid with the employee's salary", async () => {
  await register(
    owner,
    "Pallavi Payroll",
    `e2e-payroll-claims-owner-${randomUUID()}@example.test`,
  );
  await owner.getByLabel("Organisation name").fill("E2E Payroll Claims Co");
  await owner.getByRole("button", { name: "Create organisation" }).click();
  await owner.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const base = owner.url();
  const B = `/v1/orgs/${base.split("/orgs/")[1]}`;
  const acc = Object.fromEntries(
    (await call(owner, `${B}/accounts`)).body.map((a) => [a.code, a.id]),
  );
  const email = `e2e-payroll-claims-${randomUUID()}@example.test`;
  await register(vikram, "Vikram Field", email);
  await must(call(owner, `${B}/members`, { email, role: "EMPLOYEE" }));
  await must(call(owner, `${B}/payroll/settings`, {}, "PUT"));
  await must(
    call(owner, `${B}/payroll/rules-validation`, {
      action: "VALIDATED",
      validatedBy: "Test payroll reviewer",
      validatedOn: T,
      note: "Test organisation",
    }),
  );
  const structure = {
    effectiveFrom: `${APR}-01`,
    components: [
      { code: "BASIC", name: "Basic", kind: "WAGES", monthlyAmount: "30000" },
    ],
  };
  await must(
    call(owner, `${B}/payroll/employees`, {
      code: "E001",
      name: "Vikram F",
      email,
      dateOfJoining: `${APR}-01`,
      structure,
    }),
  );
  const c = await must(
    call(vikram, `${B}/expense-claims`, {
      title: "Pune client visit",
      lines: [
        {
          date: d(3),
          accountId: acc["6600"],
          merchant: "Synthetic Travels",
          amount: "2400.00",
        },
      ],
    }),
  );
  await must(call(vikram, `${B}/expense-claims/${c.id}/submit`, {}));
  const claim = await must(
    call(owner, `${B}/expense-claims/${c.id}/approve`, { date: d(2) }),
  );
  const run = await must(
    call(owner, `${B}/payroll/runs`, { period: APR, payDate: `${APR}-30` }),
  );
  const net = Number(
    run.liabilities.find((l) => l.liability === "NET_PAY").amount,
  );
  consoleErrors.length = 0;

  await owner.goto(`${base}/payroll/runs/${run.id}`);
  const card = owner.getByRole("table", { name: "Claims paid with salaries" });
  await card.getByText("Can be added").waitFor();
  await owner.getByRole("button", { name: `Add ${claim.number}` }).click();
  await card.getByText("In this draft").waitFor();
  await card.getByText("Added to net pay").waitFor();
  assert.match(await card.innerText(), /2,400\.00/);
  if (SHOTS)
    await owner.screenshot({
      path: `${SHOTS}/payroll-claims-draft.png`,
      fullPage: true,
    });

  await owner.getByRole("button", { name: "Post pay run" }).click();
  await card.getByText("Owed with salary").waitFor();
  const posted = await must(call(owner, `${B}/payroll/runs/${run.id}`));
  assert.equal(posted.reimbursements, "2400.00");
  assert.equal(
    posted.liabilities.find((l) => l.liability === "NET_PAY").amount,
    (net + 2400).toFixed(2),
  ); // not money

  await must(
    call(owner, `${B}/payroll/runs/${run.id}/payments`, {
      liability: "NET_PAY",
      date: T,
      bankAccountId: acc["1120"],
      reference: "SAL-E2E-1",
    }),
  );
  await owner.reload();
  await card.getByText("Reimbursed").waitFor();
  const after = await must(call(owner, `${B}/expense-claims/${claim.id}`));
  assert.equal(after.status, "REIMBURSED");
  if (SHOTS)
    await owner.screenshot({
      path: `${SHOTS}/payroll-claims-paid.png`,
      fullPage: true,
    });
  assert.deepEqual(consoleErrors, []);
});
