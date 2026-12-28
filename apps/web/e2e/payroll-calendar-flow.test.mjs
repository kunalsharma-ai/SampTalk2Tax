/**
 * Browser end-to-end test for payroll calendars (PAY-004): the calendar lists pay days and
 * statutory due dates with where each month stands, and a later pay day is flagged.
 * Real Next.js app, API and MongoDB.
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

test("the payroll calendar shows each month and flags a late pay day", async () => {
  await page.goto(`${WEB}/register`);
  await page.getByLabel("Full name").fill("Cal Calendar");
  await page
    .getByLabel("Email")
    .fill(`e2e-payroll-calendar-${randomUUID()}@example.test`);
  await page.getByLabel("Password").fill("e2e-very-long-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/onboarding|\/orgs/);
  await page.getByLabel("Organisation name").fill("E2E Payroll Calendar Co");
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
  const run = await must(
    call(`${B}/payroll/runs`, { period: M, payDate: lastDay(M) }),
  );
  await must(call(`${B}/payroll/runs/${run.id}/post`, {}));

  await page.goto(`${base}/payroll/calendar`);
  await page.getByRole("heading", { name: "Payroll calendar" }).waitFor();
  await page.getByLabel("From month").fill(M);
  const table = page.getByRole("table", { name: "Pay calendar" });
  const first = table.getByRole("row").nth(1);
  await first.getByText(run.number).waitFor();
  assert.match(await first.innerText(), /Salaries not paid/);
  assert.equal(await table.getByText("After the 7th").count(), 0);

  // Pay on the 10th of the next month: later than the Code on Wages allows.
  const rules = page.getByRole("form", { name: "Pay day rules" });
  await rules.getByLabel("Salaries are paid").selectOption("DAY_OF_NEXT_MONTH");
  await rules.getByLabel("Pay day of the month").fill("10");
  await rules.getByRole("button", { name: "Save pay day rules" }).click();
  await table
    .getByText(/After the 7th/)
    .first()
    .waitFor();
  if (SHOTS)
    await page.screenshot({
      path: `${SHOTS}/payroll-calendar.png`,
      fullPage: true,
    });
  assert.deepEqual(consoleErrors, []);
});
