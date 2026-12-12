/**
 * Browser end-to-end test for employee benefits (PAY-015): gratuity and an insurance premium are
 * set up, a month is previewed and posted to the ledger, and the gratuity register shows who would
 * be paid on leaving. Real Next.js app, API and MongoDB.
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

test("benefits are set up, accrued for a month and posted", async () => {
  await page.goto(`${WEB}/register`);
  await page.getByLabel("Full name").fill("Bea Benefits");
  await page
    .getByLabel("Email")
    .fill(`e2e-employee-benefits-${randomUUID()}@example.test`);
  await page.getByLabel("Password").fill("e2e-very-long-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/onboarding|\/orgs/);
  await page.getByLabel("Organisation name").fill("E2E Employee Benefits Co");
  await page.getByRole("button", { name: "Create organisation" }).click();
  await page.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const base = page.url();
  const B = `/v1/orgs/${base.split("/orgs/")[1]}`;
  const M = monthOf(1);
  for (const fy of new Set([monthOf(2), M, monthOf(0)].map(fiscalYear)))
    await call(`${B}/periods/fiscal-years`, { fiscalYear: fy });
  consoleErrors.length = 0;
  await must(call(`${B}/payroll/settings`, {}, "PUT"));
  // Joined six years before the month: gratuity 26,000 x 15/26 x 6 = 90,000.
  const joined = `${Number(M.slice(0, 4)) - 6}-${M.slice(5, 7)}-01`;
  await must(
    call(`${B}/payroll/employees`, {
      code: "E001",
      name: "Asha Kulkarni",
      dateOfJoining: joined,
      structure: {
        effectiveFrom: joined,
        components: [
          {
            code: "BASIC",
            name: "Basic",
            kind: "WAGES",
            monthlyAmount: "26000",
          },
          {
            code: "HRA",
            name: "HRA",
            kind: "EXCLUDED",
            monthlyAmount: "10000",
          },
        ],
      },
    }),
  );

  await page.goto(`${base}/payroll/benefits`);
  await page.getByRole("heading", { name: "Employee benefits" }).waitFor();
  await page.getByLabel("Month", { exact: true }).fill(M);
  const form = page.getByRole("form", { name: "Add a benefit" });
  await form.getByLabel("Name").fill("Group health cover");
  await form.getByLabel("Premium").fill("120000");
  await form.getByLabel("From month").fill(M);
  await form.getByLabel("Paid on").fill(`${M}-01`);
  await form.getByRole("button", { name: "Add benefit" }).click();
  const plans = page.getByRole("table", { name: "Benefit plans" });
  await plans.getByText("Group health cover").waitFor();
  assert.match(
    await plans.innerText(),
    /Insurance premium[\s\S]*1,20,000\.00[\s\S]*10,000\.00/,
  );
  await form.getByLabel("Kind").selectOption("GRATUITY");
  await form.getByLabel("Name").fill("Gratuity");
  await form.getByRole("button", { name: "Add benefit" }).click();
  await plans.getByText("Gratuity provision").waitFor();

  const register = page.getByRole("table", { name: "Gratuity register" });
  assert.match(
    await register.innerText(),
    /Asha Kulkarni[\s\S]*26,000\.00[\s\S]*90,000\.00[\s\S]*0\.00[\s\S]*90,000\.00/,
  );
  const preview = page.getByRole("table", { name: "Benefits to accrue" });
  assert.match(
    await preview.innerText(),
    /Group health cover[\s\S]*10,000\.00/,
  );
  if (SHOTS)
    await page.screenshot({
      path: `${SHOTS}/payroll-benefits.png`,
      fullPage: true,
    });

  await page.getByRole("button", { name: /^Post benefits for / }).click();
  const postings = page.getByRole("table", { name: "Benefit postings" });
  await postings.waitFor();
  assert.match(await postings.innerText(), /1,00,000\.00[\s\S]*Posted/);
  await page.getByRole("button", { name: "Void this month" }).waitFor();
  assert.deepEqual(consoleErrors, []);
});
