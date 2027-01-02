/**
 * Browser end-to-end test for pay inputs (PAY-008, PAY-010, PAY-012, PAY-029): overtime and
 * commission added for a month land on the draft payslip, attendance imported from a CSV adds
 * overtime and loss of pay, and posted overtime predicts next month's. Real Next.js app, API and
 * MongoDB.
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

test("variable pay and attendance reach the payslip, and overtime is predicted", async () => {
  await page.goto(`${WEB}/register`);
  await page.getByLabel("Full name").fill("Ina Inputs");
  await page
    .getByLabel("Email")
    .fill(`e2e-payroll-inputs-${randomUUID()}@example.test`);
  await page.getByLabel("Password").fill("e2e-very-long-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/onboarding|\/orgs/);
  await page.getByLabel("Organisation name").fill("E2E Pay Inputs Co");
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
  const structure = (basic) => ({
    effectiveFrom: `${M}-01`,
    components: [
      { code: "BASIC", name: "Basic", kind: "WAGES", monthlyAmount: basic },
    ],
  });
  await must(
    call(`${B}/payroll/employees`, {
      code: "E001",
      name: "Asha Kulkarni",
      pan: "ZZZPK1001Z",
      dateOfJoining: `${M}-01`,
      structure: structure("26000"),
    }),
  );
  await must(
    call(`${B}/payroll/employees`, {
      code: "E002",
      name: "Ravi More",
      dateOfJoining: `${M}-01`,
      structure: structure("20000"),
    }),
  );
  const run = await must(
    call(`${B}/payroll/runs`, { period: M, payDate: lastDay(M) }),
  );

  await page.goto(`${base}/payroll/inputs`);
  await page.getByRole("heading", { name: "Pay inputs" }).waitFor();
  await page.getByLabel("Month", { exact: true }).fill(M);
  await page.getByText("is a draft").waitFor();

  // Six hours of overtime at the rules' rate: 26,000 / (26 x 8) x 2 = 250 an hour.
  const add = page.getByRole("form", { name: "Add variable pay" });
  await add
    .getByLabel("Employee")
    .selectOption({ label: "Asha Kulkarni (E001)" });
  await add.getByLabel("What for").fill("Stock count");
  await add.getByLabel("Overtime hours").fill("6");
  await add.getByRole("button", { name: "Add to payslip" }).click();
  const table = page.getByRole("table", { name: "Variable pay" });
  await table.getByRole("cell", { name: "Stock count", exact: true }).waitFor();
  assert.match(await table.innerText(), /1,500\.00/);

  // Commission from sales at a rate.
  await add.getByLabel("Kind").selectOption("COMMISSION");
  await add.getByLabel("What for").fill("Sales this month");
  await add.getByLabel("Sales or collections").fill("100000");
  await add.getByLabel("Commission %").fill("3");
  await add.getByRole("button", { name: "Add to payslip" }).click();
  await table
    .getByRole("cell", { name: "Sales this month", exact: true })
    .waitFor();
  assert.match(await table.innerText(), /3,000\.00/);

  // Attendance from a CSV: two hours of overtime for Asha, two days unpaid absence for Ravi.
  await page
    .getByLabel("Attendance file")
    .setInputFiles({
      name: "attendance.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(
        "Employee code,Days present,Unpaid absence,Overtime hours\nE001,30,0,2\nE002,28,2,0\n",
      ),
    });
  await page
    .getByRole("status")
    .getByText(/Imported 2 employees; PAY-000001 worked out again/)
    .waitFor();
  const att = page.getByRole("table", { name: "Attendance" });
  await att.getByRole("cell", { name: "Ravi More" }).waitFor();
  await table.getByText("Attendance").waitFor();
  if (SHOTS)
    await page.screenshot({
      path: `${SHOTS}/payroll-inputs.png`,
      fullPage: true,
    });

  // The draft payslip has it all: 26,000 + 1,500 + 3,000 + 500.
  await page.goto(`${base}/payroll/runs/${run.id}`);
  const slips = page.getByRole("row", { name: /Asha Kulkarni/ });
  await slips.getByText("31,000.00").waitFor();
  assert.match(
    await page.getByRole("row", { name: /Ravi More/ }).innerText(),
    /2 unpaid leave/,
  );

  // Post it; the month closes and overtime is predicted for next month.
  await must(call(`${B}/payroll/runs/${run.id}/post`, {}));
  await page.goto(`${base}/payroll/inputs`);
  await page.getByLabel("Month", { exact: true }).fill(M);
  await page.getByText("is posted, so this month is closed").waitFor();
  assert.equal(
    await page.getByRole("form", { name: "Add variable pay" }).count(),
    0,
  );
  const ot = page.getByRole("table", { name: "Overtime next month" });
  await ot.getByRole("cell", { name: "Asha Kulkarni" }).waitFor();
  assert.match(await ot.innerText(), /8\.0[\s\S]*2,000\.00/);
  assert.deepEqual(consoleErrors, []);
});
