/**
 * Browser end-to-end test for financial models (FPA-005 to FPA-034): a model started from the
 * books, assumptions saved as a new version that flows through all three statements, two versions
 * compared, sensitivity ranked, and unit economics worked out. Real Next.js app, API and MongoDB.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { chromium } from "playwright";

const WEB = process.env.WEB_URL ?? "http://localhost:3000";
const SHOTS = process.env.E2E_SCREENSHOTS;
let browser, owner;
const consoleErrors = [];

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
  owner.on(
    "console",
    (m) => m.type() === "error" && consoleErrors.push(m.text()),
  );
});
after(async () => {
  await browser?.close();
});

test("a financial model is started from the books, versioned, compared and tested for sensitivity", async () => {
  await register(
    owner,
    "Mona Model",
    `e2e-financial-models-${randomUUID()}@example.test`,
  );
  await owner.getByLabel("Organisation name").fill("E2E Model Co");
  await owner.getByRole("button", { name: "Create organisation" }).click();
  await owner.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const base = owner.url();

  // Reached from the navigation.
  await owner
    .getByRole("link", { name: "Financial models", exact: true })
    .first()
    .click();
  await owner.waitForURL(/\/planning\/models$/);
  await owner.getByRole("heading", { name: "Financial models" }).waitFor();
  await owner.getByText("No models yet.").waitFor();

  // Unit economics: 1,000 a month at 50% margin, 5% churn, 3,000 to win a customer.
  const unit = owner.getByRole("form", { name: "Unit economics" });
  await unit.getByLabel("Revenue per customer a month").fill("1000");
  await unit.getByLabel("Gross margin %").fill("50");
  await unit.getByLabel("Customers lost a month %").fill("5");
  await unit.getByLabel("Cost to win a customer").fill("3000");
  await unit.getByRole("button", { name: "Work it out" }).click();
  const result = owner.getByLabel("Unit economics result");
  await result.getByText("20.0 months").waitFor();
  await result.getByText("3.33x").waitFor();
  await result.getByText("6.0 months").waitFor();

  // Start a model from the books, three years ahead.
  const form = owner.getByRole("form", { name: "New model" });
  await form.getByLabel("Name").fill("Three-year plan");
  await form.getByLabel("Months to project").fill("36");
  await form.getByRole("button", { name: "Create model" }).click();
  await owner.waitForURL(/\/planning\/models\/[0-9a-f-]{36}$/);
  await owner.getByRole("heading", { name: "Three-year plan" }).waitFor();
  await owner.getByText("Balances every month").waitFor();

  // Change the drivers and save a new version.
  await owner.getByLabel("Revenue in the first month").fill("100000");
  await owner.getByLabel("Growth a month %").fill("2");
  await owner.getByLabel("Gross margin %").fill("40");
  await owner.getByRole("button", { name: "Add a cost" }).click();
  await owner
    .getByLabel(/^Cost \d+ name$/)
    .last()
    .fill("Rent");
  await owner
    .getByLabel(/^Cost \d+ a month$/)
    .last()
    .fill("15000");
  const save = owner.getByRole("form", { name: "Save as a new version" });
  await save.getByLabel("What changed").fill("Sales plan agreed");
  await save.getByRole("button", { name: /Save/ }).click();
  await owner.getByText(/version 2 \(base\): Sales plan agreed/).waitFor();
  await owner.getByText("Balances every month").waitFor();

  // Statements by year, by month (36 columns) and by quarter.
  const income = owner.getByRole("table", { name: "Income statement" });
  await income.getByRole("cell", { name: "Revenue", exact: true }).waitFor();
  // Years follow the fiscal year, so 36 months touch three or four of them.
  assert.ok([4, 5].includes(await income.locator("thead th").count()));
  await owner.getByLabel("Show by").selectOption("months");
  assert.equal(await income.locator("thead th").count(), 37);
  await owner.getByLabel("Show by").selectOption("quarters");
  assert.ok(
    [13, 14].includes(
      await owner
        .getByRole("table", { name: "Balance sheet" })
        .locator("thead th")
        .count(),
    ),
  );

  // Versions compared: revenue went up from version 1.
  const cmp = owner.getByRole("table", { name: "Version comparison" });
  await cmp.getByRole("cell", { name: "Revenue", exact: true }).waitFor();
  const revenueRow = await cmp
    .getByRole("row", { name: /^Revenue/ })
    .innerText();
  assert.match(revenueRow, /\d/);

  // Sensitivity ranks the drivers.
  const sens = owner.getByRole("table", { name: "Sensitivity" });
  await sens.getByRole("cell", { name: "Starting revenue" }).waitFor();
  assert.equal(await sens.locator("tbody tr").count(), 7);
  if (SHOTS)
    await owner.screenshot({
      path: `${SHOTS}/financial-model.png`,
      fullPage: true,
    });

  // Earlier version can be opened and is unchanged.
  await owner.getByRole("button", { name: "Version 1", exact: true }).click();
  await owner.getByText(/version 1 \(base\): Started from the books/).waitFor();

  // Listed on the models page.
  await owner.goto(`${base}/planning/models`);
  const list = owner.getByRole("table", { name: "Your models" });
  await list.getByRole("link", { name: "Three-year plan" }).waitFor();
  await list
    .getByRole("cell", { name: "36 months from", exact: false })
    .waitFor();

  if (SHOTS)
    await owner.screenshot({
      path: `${SHOTS}/financial-models.png`,
      fullPage: true,
    });
  assert.deepEqual(consoleErrors, []);
});
