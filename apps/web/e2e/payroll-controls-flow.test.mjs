/**
 * Browser end-to-end test for payroll controls (PAY-019 to PAY-032): an employee's cost split
 * across departments and projects, a pay run that needs approval by someone who did not prepare
 * it, checks before posting, cost by department after posting, and statutory payments due.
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

let browser, owner, admin;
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
  await page.waitForURL(/\/onboarding|\/orgs/);
}

before(async () => {
  browser = await chromium.launch();
  owner = await (
    await browser.newContext({ viewport: { width: 1440, height: 1000 } })
  ).newPage();
  admin = await (
    await browser.newContext({ viewport: { width: 1440, height: 1000 } })
  ).newPage();
  for (const p of [owner, admin])
    p.on(
      "console",
      (m) => m.type() === "error" && consoleErrors.push(m.text()),
    );
});
after(async () => browser?.close());

test("payroll cost is allocated, a pay run is approved by someone else, and compliance is tracked", async () => {
  await register(
    owner,
    "Pia Preparer",
    `e2e-payroll-controls-${randomUUID()}@example.test`,
  );
  await owner.getByLabel("Organisation name").fill("E2E Payroll Controls Co");
  await owner.getByRole("button", { name: "Create organisation" }).click();
  await owner.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const base = owner.url();
  const B = `/v1/orgs/${base.split("/orgs/")[1]}`;
  const M = monthOf(1);
  for (const fy of new Set([monthOf(2), M, monthOf(0)].map(fiscalYear)))
    await call(owner, `${B}/periods/fiscal-years`, { fiscalYear: fy });
  consoleErrors.length = 0; // refused fiscal years log a 409
  await must(call(owner, `${B}/payroll/settings`, {}, "PUT"));
  await must(call(owner, `${B}/payroll/rules-validation`, { action: "VALIDATED", validatedBy: "Test payroll reviewer", validatedOn: new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10), note: "Test organisation" }));
  for (const [type, code, name] of [
    ["DEPARTMENT", "D01", "Sales"],
    ["DEPARTMENT", "D02", "Operations"],
    ["PROJECT", "P01", "Warehouse build"],
  ])
    await must(call(owner, `${B}/dimensions`, { type, code, name }));
  const structure = (basic) => ({
    effectiveFrom: `${M}-01`,
    components: [
      { code: "BASIC", name: "Basic", kind: "WAGES", monthlyAmount: basic },
    ],
  });
  await must(
    call(owner, `${B}/payroll/employees`, {
      code: "E001",
      name: "Asha Kulkarni",
      pan: "ZZZPK1001Z",
      uan: "100200300400",
      dateOfJoining: `${M}-01`,
      structure: structure("50000"),
    }),
  );
  await must(
    call(owner, `${B}/payroll/employees`, {
      code: "E002",
      name: "Ravi More",
      dateOfJoining: `${M}-01`,
      structure: structure("20000"),
    }),
  );

  // Split Asha 60% Sales, 40% Operations on the warehouse project.
  await owner.goto(`${base}/payroll/allocation`);
  await owner
    .getByRole("heading", { name: "Payroll cost allocation" })
    .waitFor();
  await owner.getByRole("button", { name: "Split Asha Kulkarni" }).click();
  const form = owner.getByRole("form", {
    name: "Cost split for Asha Kulkarni",
  });
  await form.getByLabel("Split 1 department").selectOption({ label: "Sales" });
  await form.getByLabel("Split 1 share %").fill("60");
  await form.getByRole("button", { name: "Add a split" }).click();
  await form
    .getByLabel("Split 2 department")
    .selectOption({ label: "Operations" });
  await form
    .getByLabel("Split 2 project")
    .selectOption({ label: "Warehouse build" });
  await form.getByLabel("Split 2 share %").fill("30");
  await form.getByRole("button", { name: "Save split" }).click();
  await form.getByText("The shares add up to 90%, not 100%").waitFor();
  consoleErrors.length = 0;
  await form.getByLabel("Split 2 share %").fill("40");
  await form.getByRole("button", { name: "Save split" }).click();
  await owner.getByText("Operations / Warehouse build: 40%").waitFor();
  await owner.getByText("Sales: 60%").waitFor();

  // Require approval, then prepare the pay run.
  await owner.goto(`${base}/payroll/compliance`);
  const rule = owner.getByRole("form", { name: "Pay run approval" });
  await rule.getByLabel("Pay runs need approval before posting").check();
  await rule.getByRole("button", { name: "Save approval rule" }).click();
  await owner.getByText("Saved.").waitFor();
  const run = await must(
    call(owner, `${B}/payroll/runs`, { period: M, payDate: lastDay(M) }),
  );
  await owner.goto(`${base}/payroll/runs/${run.id}`);
  const checks = owner.getByRole("list", { name: "Pay run checks" });
  await checks.getByText(/Ravi More has no PAN/).waitFor();
  await owner.getByText("Needs approval", { exact: true }).waitFor();
  await owner.getByRole("button", { name: "Post pay run" }).click();
  await owner
    .getByText(/needs approving by someone who did not prepare it/)
    .waitFor();
  consoleErrors.length = 0;

  // Someone else approves.
  const adminEmail = `e2e-payroll-approver-${randomUUID()}@example.test`;
  await register(admin, "Adi Approver", adminEmail);
  await must(call(owner, `${B}/members`, { email: adminEmail, role: "ADMIN" }));
  await admin.goto(`${base}/payroll/runs/${run.id}`);
  const approve = admin.getByRole("form", { name: "Approve the pay run" });
  await approve.getByLabel("Approval note").fill("Matches the offer letters");
  await approve.getByRole("button", { name: "Approve payslips" }).click();
  await admin
    .getByText("These payslips are approved and can be posted.")
    .waitFor();
  await admin
    .getByText(/Adi Approver approved on .*: Matches the offer letters/)
    .waitFor();

  // The preparer posts.
  await owner.reload();
  await owner
    .getByText("These payslips are approved and can be posted.")
    .waitFor();
  await owner.getByRole("button", { name: "Post pay run" }).click();
  await owner.getByText("Posted", { exact: true }).first().waitFor();
  if (SHOTS)
    await owner.screenshot({
      path: `${SHOTS}/payroll-run-controls.png`,
      fullPage: true,
    });

  // Cost by department and by project.
  await owner.goto(`${base}/payroll/analysis`);
  await owner.getByLabel("From month").fill(M);
  const table = owner.getByRole("table", { name: "Payroll cost" });
  await table.getByRole("cell", { name: "Sales", exact: true }).waitFor();
  const text = await table.innerText();
  assert.match(text, /No department/);
  assert.match(text, /Operations/);
  await owner.getByLabel("Group by").selectOption("PROJECT");
  await table
    .getByRole("cell", { name: "Warehouse build", exact: true })
    .waitFor();
  if (SHOTS)
    await owner.screenshot({
      path: `${SHOTS}/payroll-analysis.png`,
      fullPage: true,
    });

  // Statutory payments due and record gaps.
  await owner.goto(`${base}/payroll/compliance`);
  const due = owner.getByRole("table", { name: "Statutory payments due" });
  await due.getByRole("cell", { name: "PF", exact: true }).waitFor();
  await owner
    .getByRole("list", { name: "Employee record gaps" })
    .getByText(/Ravi More has no PAN/)
    .waitFor();
  if (SHOTS)
    await owner.screenshot({
      path: `${SHOTS}/payroll-compliance.png`,
      fullPage: true,
    });
  assert.deepEqual(consoleErrors, []);
});
