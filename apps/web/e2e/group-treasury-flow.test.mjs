/**
 * Browser end-to-end test for TRS-007/008 group treasury: an owner of two group companies records
 * an intercompany loan, posts an advance in both companies, sees the balance owed and the cash
 * pool suggest a sweep to the company short of cash. Real Next.js app → real API → real MongoDB.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { after, before, test } from "node:test";
import { chromium } from "playwright";

const WEB = process.env.WEB_URL ?? "http://localhost:3000";
const SHOTS = process.env.SHOTS_DIR;
const T = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
const day = (n) =>
  new Date(Date.parse(`${T}T00:00:00Z`) - n * 86_400_000)
    .toISOString()
    .slice(0, 10);
let browser, page;
const consoleErrors = [];

async function call(path, body, method = body ? "POST" : "GET") {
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

before(async () => {
  browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on(
    "console",
    (m) => m.type() === "error" && consoleErrors.push(m.text()),
  );
});
after(async () => browser?.close());

test("an owner records a loan between group companies and reads the cash pool", async () => {
  await page.goto(`${WEB}/register`);
  await page.getByLabel("Full name").fill("Group Treasurer");
  await page
    .getByLabel("Email")
    .fill(`e2e-group-treasury-${randomUUID()}@example.test`);
  await page.getByLabel("Password").fill("e2e-very-long-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/onboarding|\/orgs/);
  await page.getByLabel("Organisation name").fill("GT Holding");
  await page.getByRole("button", { name: "Create organisation" }).click();
  await page.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const parentId = page.url().split("/").pop();
  const sub = (
    await call("/v1/orgs", {
      name: "GT Subsidiary",
      countryCode: "IN",
      functionalCurrency: "INR",
      fiscalYearStartMonth: 4,
    })
  ).body;
  for (const o of [parentId, sub.id]) {
    for (const [code, name, type] of [
      ["1265", "Loans to group companies", "ASSET"],
      ["2175", "Loans from group companies", "LIABILITY"],
      ["4415", "Interest from group companies", "REVENUE"],
      ["6415", "Interest to group companies", "EXPENSE"],
    ]) {
      assert.equal(
        (await call(`/v1/orgs/${o}/accounts`, { code, name, type })).status,
        201,
      );
    }
  }
  const acc = Object.fromEntries(
    (await call(`/v1/orgs/${parentId}/accounts`)).body.map((a) => [
      a.code,
      a.id,
    ]),
  );
  assert.equal(
    (
      await call(`/v1/orgs/${parentId}/journals`, {
        date: day(10),
        memo: "Capital",
        post: true,
        lines: [
          { accountId: acc["1120"], debit: "1000000.00" },
          { accountId: acc["3100"], credit: "1000000.00" },
        ],
      })
    ).status,
    201,
  );
  const G = `/v1/orgs/${parentId}/consolidation/groups`;
  const group = (await call(G, { name: "GT group" })).body;
  assert.equal(
    (await call(`${G}/${group.id}/members`, { orgId: sub.id })).status,
    201,
  );

  await page.goto(`${WEB}/orgs/${parentId}/consolidation/${group.id}`);
  await page.getByRole("link", { name: "Group treasury" }).click();
  await page.getByText("No intercompany loans yet").waitFor();

  // Record the loan and post an advance in both companies.
  await page.getByLabel("Lender", { exact: true }).selectOption(parentId);
  await page.getByLabel("Borrower", { exact: true }).selectOption(sub.id);
  await page.getByLabel("Loan amount").fill("500000");
  await page.getByLabel("Interest rate (% a year)").fill("9");
  await page.getByLabel("Starts").fill(day(5));
  await page.getByLabel("Due back").fill(day(-365));
  await page.getByLabel("Description", { exact: true }).fill("Working capital");
  await page.getByLabel("Lender: loan receivable").selectOption("1265");
  await page.getByLabel("Lender: pays from").selectOption("1120");
  await page.getByLabel("Lender: interest income").selectOption("4415");
  await page.getByLabel("Borrower: loan payable").selectOption("2175");
  await page.getByLabel("Borrower: paid into").selectOption("1120");
  await page.getByLabel("Borrower: interest expense").selectOption("6415");
  await page.getByRole("button", { name: "Record loan" }).click();
  const loan = page.getByRole("region", { name: "Loan ICL-0001" });
  await loan.getByText("Nothing has been advanced yet.").waitFor();
  await loan.getByLabel("On", { exact: true }).fill(day(5));
  await loan.getByLabel("Amount", { exact: true }).fill("300000");
  await loan.getByRole("button", { name: "Post in both companies" }).click();
  await loan
    .getByRole("table", { name: "Events of ICL-0001" })
    .getByText("Advance")
    .waitFor();
  // 300,000 at 9% for 5 days.
  await loan.getByText(`₹${((300000 * 0.09 * 5) / 365).toFixed(2)}`).waitFor();
  assert.match(await loan.innerText(), /Owed\s+₹3,00,000\.00/);

  // The pool: the subsidiary holds the 300,000 and the parent the rest.
  const cash = page.getByRole("table", { name: "Cash by company" });
  await cash
    .getByRole("row")
    .filter({ hasText: "GT Subsidiary" })
    .getByText("₹3,00,000.00")
    .first()
    .waitFor();
  await page.getByLabel("GT Subsidiary: keep (INR)").fill("400000");
  await page.getByLabel("GT Holding: keep (INR)").fill("200000");
  await page.getByRole("button", { name: "Save pool settings" }).click();
  const sweeps = page.getByLabel("Suggested sweeps");
  await sweeps.getByText("₹1,00,000.00").waitFor();
  assert.match(
    await sweeps.innerText(),
    /GT Holding to GT Subsidiary: ₹1,00,000\.00/,
  );

  const funding = page.getByRole("table", { name: "Funding by company" });
  await funding
    .getByRole("row")
    .filter({ hasText: "GT Subsidiary" })
    .getByText("-₹3,00,000.00")
    .waitFor();
  if (SHOTS) {
    mkdirSync(SHOTS, { recursive: true });
    await page.screenshot({
      path: `${SHOTS}/group-treasury.png`,
      fullPage: true,
    });
  }
  assert.deepEqual(
    consoleErrors.filter((e) => !/favicon|Failed to load resource/.test(e)),
    [],
  );
});
