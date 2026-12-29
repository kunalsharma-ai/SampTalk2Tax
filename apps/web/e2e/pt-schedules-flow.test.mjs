/**
 * Browser end-to-end test for professional tax in other states (PAY-025): an owner sees that no
 * professional tax is deducted for an employee working in Karnataka, enters slabs for it under
 * Settings → Payroll, and the next pay run deducts them. The slabs are synthetic, not real rates.
 * Real Next.js app → real API → real MongoDB.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { chromium } from "playwright";

const WEB = process.env.WEB_URL ?? "http://localhost:3000";
const SHOTS = process.env.E2E_SCREENSHOTS;
const T = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
const APR = `${Number(T.slice(0, 4)) - (T.slice(5, 7) < "04" ? 1 : 0)}-04`;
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

test("slabs entered for another state are deducted by the pay run", async () => {
  await page.goto(`${WEB}/register`);
  await page.getByLabel("Full name").fill("Kiran Karnataka");
  await page
    .getByLabel("Email")
    .fill(`e2e-pt-schedules-${randomUUID()}@example.test`);
  await page.getByLabel("Password").fill("e2e-very-long-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/onboarding|\/orgs/);
  await page.getByLabel("Organisation name").fill("E2E PT Schedules Co");
  await page.getByRole("button", { name: "Create organisation" }).click();
  await page.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const base = page.url();
  const B = `/v1/orgs/${base.split("/orgs/")[1]}`;
  await must(call(`${B}/payroll/settings`, {}, "PUT"));
  await must(
    call(`${B}/payroll/rules-validation`, {
      action: "VALIDATED",
      validatedBy: "Test payroll reviewer",
      validatedOn: T,
      note: "Test organisation",
    }),
  );
  await must(
    call(`${B}/payroll/employees`, {
      code: "E001",
      name: "Kavya B",
      workStateCode: "29",
      dateOfJoining: `${APR}-01`,
      structure: {
        effectiveFrom: `${APR}-01`,
        components: [
          {
            code: "BASIC",
            name: "Basic",
            kind: "WAGES",
            monthlyAmount: "30000",
          },
        ],
      },
    }),
  );
  consoleErrors.length = 0;

  await page.goto(`${base}/settings/payroll`);
  await page
    .getByText("No professional tax is deducted in these states")
    .waitFor();
  assert.match(
    await page.getByText(/Karnataka \(1 employee\)/).innerText(),
    /Karnataka/,
  );
  await page.getByRole("button", { name: "Add a state" }).click();
  await page.getByLabel("State", { exact: true }).selectOption("29");
  await page.getByLabel("Applies from (month)").fill(APR);
  await page
    .getByLabel("Slabs", { exact: true })
    .fill("15000 150\n25000 200 300");
  await page.getByLabel("Source").fill("Test schedule, not real rates");
  await page.getByRole("button", { name: "Save schedule" }).click();
  const table = page.getByRole("table", { name: "Professional tax schedules" });
  await table.getByText("In use").waitFor();
  assert.match(
    await table.innerText(),
    /Karnataka[\s\S]*₹200\.00 above ₹25,000\.00 \(₹300\.00 in February\)/,
  );
  await page
    .getByText("No professional tax is deducted in these states")
    .waitFor({ state: "detached" });
  if (SHOTS)
    await page.screenshot({
      path: `${SHOTS}/pt-schedules.png`,
      fullPage: true,
    });

  const run = await must(
    call(`${B}/payroll/runs`, { period: APR, payDate: `${APR}-30` }),
  );
  assert.equal(run.payslips[0].pt.amount, "200.00");
  assert.deepEqual(consoleErrors, []);
});
