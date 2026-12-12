/**
 * Browser end-to-end test for project finance (PROJ-007 to PROJ-018): time recorded on a project, its labour
 * cost posted, billable time and a milestone invoiced to the customer, revenue leakage and the forecast.
 * Real Next.js app, API and MongoDB.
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

test("time is costed and billed, milestones are invoiced and leakage is shown", async () => {
  await register(
    owner,
    "Priya Projects",
    `e2e-project-finance-${randomUUID()}@example.test`,
  );
  await owner.getByLabel("Organisation name").fill("E2E Studio Co");
  await owner.getByRole("button", { name: "Create organisation" }).click();
  await owner.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const base = owner.url();
  const B = `/v1/orgs/${base.split("/orgs/")[1]}`;
  const y = Number(T.slice(0, 4));
  for (const fiscalYear of [y - 1, y, y + 1])
    await call(owner, `${B}/periods/fiscal-years`, { fiscalYear });
  const customer = (
    await must(
      call(owner, `${B}/contacts`, { name: "Asha Traders", isCustomer: true }),
    )
  ).id;
  const project = (
    await must(
      call(owner, `${B}/dimensions`, {
        type: "PROJECT",
        code: "WEB1",
        name: "Website build",
        contactId: customer,
        startDate: addDays(T, -60),
        endDate: addDays(T, 30),
      }),
    )
  ).id;
  const sheet = (
    await must(
      call(owner, `${B}/job-costing/sheets`, {
        projectId: project,
        kind: "PROJECT",
        budget: { LABOUR: "1100" },
      }),
    )
  ).id;
  consoleErrors.length = 0; // the fiscal years that already exist log a 409

  await owner.goto(`${base}/job-costing/${sheet}`);
  await owner.getByRole("button", { name: "Time and billing" }).click();
  await owner.waitForURL(/\/finance$/);
  await owner.getByRole("heading", { name: /Time and billing/ }).waitFor();

  // Record billable time.
  const rec = owner.locator('form[aria-label="Record time"]');
  await rec.getByLabel("Date", { exact: true }).fill(addDays(T, -40));
  await rec.getByLabel("Hours", { exact: true }).fill("10");
  await rec
    .getByLabel("What was done", { exact: true })
    .fill("Home page design");
  await rec.getByLabel("Cost an hour (INR)").fill("100");
  await rec.getByLabel("Billed an hour (INR)").fill("250");
  await rec.getByRole("button", { name: "Record time" }).click();
  const time = owner.getByRole("table", { name: "Time recorded" });
  await time.getByText("Home page design").waitFor();
  const leak = owner.locator("li", { hasText: "has not been invoiced" }).first();
  await leak.waitFor();

  // Post its labour cost; the budget warning follows (1,000 of 1,100).
  await owner.getByRole("button", { name: "Post labour cost" }).click();
  await time.getByText("Posted", { exact: true }).waitFor();
  await owner
    .getByText(/Labour/)
    .first()
    .waitFor();

  // Invoice the billable time as a draft invoice to the customer.
  await owner.getByRole("button", { name: "Invoice billable time" }).click();
  await owner.getByText("Draft invoice created.").waitFor();
  await time.getByRole("link", { name: "Draft invoice" }).waitFor();

  // A milestone, reached and invoiced.
  const ms = owner.locator('form[aria-label="Add a milestone"]');
  await ms.getByLabel("Milestone", { exact: true }).fill("Design approved");
  await ms.getByLabel("Amount (INR)").fill("5000");
  await ms.getByRole("button", { name: "Add milestone" }).click();
  const table = owner.getByRole("table", { name: "Billing milestones" });
  await table.getByText("Design approved").waitFor();
  await table.getByRole("button", { name: "Mark reached" }).click();
  await table.getByText("Reached", { exact: true }).waitFor();
  await owner.locator("li", { hasText: "has been reached but not invoiced" }).first().waitFor();
  await table.getByRole("button", { name: "Invoice it" }).click();
  await table.getByText("Invoiced", { exact: true }).waitFor();

  // The forecast takes the milestones in total as expected revenue.
  await owner.getByText(/Planned margin/).waitFor();
  if (SHOTS)
    await owner.screenshot({
      path: `${SHOTS}/project-finance.png`,
      fullPage: true,
    });

  const r = await must(call(owner, `${B}/job-costing/sheets/${sheet}/finance`));
  assert.equal(r.time.unbilled, "0.00");
  assert.equal(r.time.costToPost, "0.00");
  assert.equal(r.milestones[0].status, "INVOICED");
  assert.deepEqual(consoleErrors, []);
});
