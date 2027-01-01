/**
 * Browser end-to-end test for employee loans and advances (PAY-013, PAY-014): an advance paid
 * from the bank is recovered from net pay by the pay run, then repaid directly. Real Next.js app,
 * API and MongoDB.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { chromium } from "playwright";

const WEB = process.env.WEB_URL ?? "http://localhost:3000";
const SHOTS = process.env.E2E_SCREENSHOTS;
const T = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
const monthOf = (back) => {
  const d = new Date(`${T.slice(0, 7)}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - back);
  return d.toISOString().slice(0, 7);
};
const fiscalYear = (m) =>
  Number(m.slice(5, 7)) >= 4
    ? Number(m.slice(0, 4)) + 1
    : Number(m.slice(0, 4));
const lastDay = (m) =>
  new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5, 7)), 0))
    .toISOString()
    .slice(0, 10);

let browser, page;
const consoleErrors = [];
async function call(path, body, method) {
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

before(async () => {
  browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.on(
    "console",
    (m) => m.type() === "error" && consoleErrors.push(m.text()),
  );
});
after(async () => browser?.close());

test("an advance is paid, recovered by the pay run and repaid", async () => {
  await page.goto(`${WEB}/register`);
  await page.getByLabel("Full name").fill("Lina Loans");
  await page
    .getByLabel("Email")
    .fill(`e2e-employee-loans-${randomUUID()}@example.test`);
  await page.getByLabel("Password").fill("e2e-very-long-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/onboarding|\/orgs/);
  await page.getByLabel("Organisation name").fill("E2E Employee Loans Co");
  await page.getByRole("button", { name: "Create organisation" }).click();
  await page.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const base = page.url();
  const B = `/v1/orgs/${base.split("/orgs/")[1]}`;
  const M = monthOf(1);
  for (const fy of new Set([monthOf(2), M, monthOf(0)].map(fiscalYear)))
    await call(`${B}/periods/fiscal-years`, { fiscalYear: fy });
  consoleErrors.length = 0;
  await must(call(`${B}/payroll/settings`, {}, "PUT"));
  await must(call(`${B}/payroll/rules-validation`, { action: "VALIDATED", validatedBy: "Test payroll reviewer", validatedOn: new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10), note: "Test organisation" }));
  await must(
    call(`${B}/payroll/employees`, {
      code: "E001",
      name: "Asha Kulkarni",
      pan: "ZZZPK1001Z",
      dateOfJoining: `${M}-01`,
      structure: {
        effectiveFrom: `${M}-01`,
        components: [
          {
            code: "BASIC",
            name: "Basic",
            kind: "WAGES",
            monthlyAmount: "26000",
          },
        ],
      },
    }),
  );

  // Pay out an advance of 6,000, recovered at 3,000 a month from this month.
  await page.goto(`${base}/payroll/loans`);
  await page
    .getByRole("heading", { name: "Employee loans and advances" })
    .waitFor();
  const form = page.getByRole("form", { name: "Pay out a loan or advance" });
  await form.getByLabel("Amount").fill("6000");
  await form.getByLabel("Monthly recovery").fill("3000");
  await form.getByLabel("First recovery month").fill(M);
  await form.getByLabel("Paid on").fill(`${M}-02`);
  await form.getByLabel("Note").fill("Festival advance");
  await form.getByRole("button", { name: "Pay out" }).click();
  const table = page.getByRole("table", { name: "Loans and advances" });
  await table.getByRole("cell", { name: "Asha Kulkarni" }).waitFor();
  assert.match(
    await table.innerText(),
    /EL-0001[\s\S]*Salary advance[\s\S]*6,000\.00[\s\S]*Being recovered/,
  );

  // The pay run takes 3,000 out of net pay.
  const run = await must(
    call(`${B}/payroll/runs`, { period: M, payDate: lastDay(M) }),
  );
  assert.equal(run.loanRecoveries, "3000.00");
  await page.goto(`${base}/payroll/runs/${run.id}`);
  await page.getByText(/3,000\.00 of it recovers loans and advances/).waitFor();
  const posted = await must(call(`${B}/payroll/runs/${run.id}/post`, {}));
  const net = posted.liabilities.find((l) => l.liability === "NET_PAY");
  assert.equal(net.amount, (Number(posted.totals.net) - 3000).toFixed(2)); // not money
  await page.goto(
    `${base}/payroll/runs/${run.id}/payslips/${posted.payslips[0].employee.id}`,
  );
  await page.getByLabel("Loan recovery").waitFor();

  // The schedule shows what is left; a direct repayment pays it off.
  await page.goto(`${base}/payroll/loans`);
  await page.getByRole("button", { name: "EL-0001" }).click();
  const schedule = page.getByRole("table", {
    name: "Recoveries still to come",
  });
  await schedule.waitFor();
  assert.match(await schedule.innerText(), /3,000\.00[\s\S]*0\.00/);
  assert.match(
    await page.getByRole("list", { name: "Recovered so far" }).innerText(),
    /3,000\.00/,
  );
  if (SHOTS)
    await page.screenshot({
      path: `${SHOTS}/payroll-loans.png`,
      fullPage: true,
    });
  const repay = page.getByRole("form", { name: "Record a repayment" });
  await repay.getByLabel("Amount repaid").fill("3000");
  await repay.getByLabel("Reference").fill("UPI 4471");
  await repay.getByRole("button", { name: "Record repayment" }).click();
  await table.getByText("Paid off").waitFor();
  await page.getByText("Nothing left to recover.").waitFor();
  assert.deepEqual(consoleErrors, []);
});
