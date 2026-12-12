/**
 * Browser end-to-end test for workforce planning (PAY-028, PAY-030, PAY-034): the salary cost
 * forecast by month, a scenario of a hire and an increment simulated against a budget and saved.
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

test("salary cost is forecast and a scenario is simulated against a budget", async () => {
  await page.goto(`${WEB}/register`);
  await page.getByLabel("Full name").fill("Wes Workforce");
  await page
    .getByLabel("Email")
    .fill(`e2e-workforce-${randomUUID()}@example.test`);
  await page.getByLabel("Password").fill("e2e-very-long-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/onboarding|\/orgs/);
  await page.getByLabel("Organisation name").fill("E2E Workforce Co");
  await page.getByRole("button", { name: "Create organisation" }).click();
  await page.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const base = page.url();
  const B = `/v1/orgs/${base.split("/orgs/")[1]}`;
  const M = monthOf(1);
  consoleErrors.length = 0;
  await must(call(`${B}/payroll/settings`, {}, "PUT"));
  const ops = await must(
    call(`${B}/dimensions`, {
      type: "DEPARTMENT",
      code: "D01",
      name: "Operations",
    }),
  );
  for (const [code, name, basic] of [
    ["E001", "Asha Kulkarni", "60000"],
    ["E002", "Ravi More", "30000"],
  ]) {
    const e = await must(
      call(`${B}/payroll/employees`, {
        code,
        name,
        dateOfJoining: `${M}-01`,
        structure: {
          effectiveFrom: `${M}-01`,
          components: [
            {
              code: "BASIC",
              name: "Basic",
              kind: "WAGES",
              monthlyAmount: basic,
            },
          ],
        },
      }),
    );
    await must(
      call(
        `${B}/payroll/allocations/${e.id}`,
        { splits: [{ departmentId: ops.id, projectId: null, percent: "100" }] },
        "PUT",
      ),
    );
  }

  await page.goto(`${base}/payroll/workforce`);
  await page.getByRole("heading", { name: "Workforce planning" }).waitFor();
  await page.getByLabel("Months", { exact: true }).fill("3");
  const table = page.getByRole("table", { name: "Salary cost by month" });
  await table.getByRole("row").nth(3).waitFor();
  assert.match(await table.innerText(), /2\s+₹90,000\.00[\s\S]*Operations/);
  await page.getByText("Post pay runs to get suggestions.").waitFor();

  // A hire of two analysts from the second month, against a budget of 3,00,000.
  await page.getByLabel("Scenario name").fill("Two analysts");
  await page.getByLabel("Budget for the period").fill("300000");
  const change = page.getByRole("form", { name: "Add a change" });
  await change.getByLabel("Role").fill("Analyst");
  await change.getByLabel("Monthly gross").fill("20000");
  await change.getByLabel("How many").fill("2");
  await change.getByLabel("Department").selectOption({ label: "Operations" });
  const second = await page.evaluate(() => {
    const d = new Date();
    d.setUTCDate(1);
    d.setUTCMonth(d.getUTCMonth() + 2);
    return d.toISOString().slice(0, 7);
  });
  await change.getByLabel("Starting").fill(second);
  await change.getByRole("button", { name: "Add change" }).click();
  await page
    .getByRole("list", { name: "Changes in this scenario" })
    .getByText(/Hire 2 × Analyst \(Operations\)/)
    .waitFor();
  await page.getByRole("button", { name: "Simulate" }).click();
  const result = page.getByRole("table", { name: "Scenario by month" });
  await result.waitFor();
  // Plan 2,70,000; scenario adds 40,000 in each of two months: 3,50,000, 50,000 over.
  assert.match(
    await page.locator("main").innerText(),
    /SCENARIO COST\s*₹3,50,000\.00[\s\S]*Over budget/i,
  );
  if (SHOTS)
    await page.screenshot({
      path: `${SHOTS}/payroll-workforce.png`,
      fullPage: true,
    });
  await page.getByRole("button", { name: "Save scenario" }).click();
  const saved = page.getByRole("table", { name: "Workforce scenarios" });
  await saved.getByRole("button", { name: "Two analysts" }).waitFor();
  assert.deepEqual(consoleErrors, []);
});
