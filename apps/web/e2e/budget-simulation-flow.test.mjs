/**
 * Browser end-to-end test for budget simulations (WAR-007): a war-room scenario with no budget
 * says so; once a budget covers its months, the scenario is set against it month by month with
 * the shortfall the hire causes, and another budget version can be chosen.
 * Real Next.js app → real API → real MongoDB.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { chromium } from "playwright";

const WEB = process.env.WEB_URL ?? "http://localhost:3000";
let browser, page;
const consoleErrors = [];
const shift = (month, by) => {
  const m = +month.slice(5, 7) - 1 + by;
  const y = +month.slice(0, 4) + Math.floor(m / 12);
  return `${y}-${String((((m % 12) + 12) % 12) + 1).padStart(2, "0")}`;
};
const label = (ym) =>
  new Date(
    Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7) - 1, 1),
  ).toLocaleDateString("en-GB", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
const twelve = (v) => Array.from({ length: 12 }, () => v);

const call = (path, body, method = body ? "POST" : "GET") =>
  page.evaluate(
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

before(async () => {
  browser = await chromium.launch();
  page = await (
    await browser.newContext({ viewport: { width: 1440, height: 1000 } })
  ).newPage();
  page.on(
    "console",
    (m) => m.type() === "error" && consoleErrors.push(m.text()),
  );
});
after(async () => browser?.close());

test("a scenario is set against the budget in the war room, and another version can be chosen", async () => {
  await page.goto(`${WEB}/register`);
  await page.getByLabel("Full name").fill("Bina Budget");
  await page
    .getByLabel("Email")
    .fill(`e2e-budget-sim-${randomUUID()}@example.test`);
  await page.getByLabel("Password").fill("e2e-very-long-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/onboarding|\/orgs/);
  await page.getByLabel("Organisation name").fill("E2E Budget Simulation Co");
  await page.getByRole("button", { name: "Create organisation" }).click();
  await page.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const orgId = page.url().split("/").pop();
  const base = `/v1/orgs/${orgId}`;
  const accounts = Object.fromEntries(
    (await call(`${base}/accounts`)).body.map((a) => [a.code, a.id]),
  );
  const now = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 7);
  const last = shift(now, -1);
  const fyOf = (m) => +m.slice(0, 4) + (+m.slice(5, 7) >= 4 ? 1 : 0);
  const have = new Set(
    (await call(`${base}/periods`)).body.map((p) => p.fiscalYear),
  );
  for (const m of [last, now]) {
    if (!have.has(fyOf(m)))
      (assert.equal(
        (await call(`${base}/periods/fiscal-years`, { fiscalYear: fyOf(m) }))
          .status,
        201,
      ),
        have.add(fyOf(m)));
  }
  const post = async (debit, credit, amount) =>
    assert.equal(
      (
        await call(`${base}/journals`, {
          date: `${last}-15`,
          post: true,
          memo: "Budget simulation",
          lines: [
            { accountId: accounts[debit], debit: amount },
            { accountId: accounts[credit], credit: amount },
          ],
        })
      ).status,
      201,
    );
  await post("1120", "3100", "500000.00");
  await post("1120", "4100", "300000.00");
  await post("5000", "1120", "120000.00");
  await post("6100", "1120", "90000.00");
  await post("6200", "1120", "30000.00");
  const created = await call(`${base}/twin/scenarios`, {
    name: "One more hire",
    baselineMonths: 3,
    horizonMonths: 6,
    drivers: [
      { kind: "HIRING", count: 1, monthlyCostPerHead: "30000", fromMonth: 2 },
    ],
  });
  assert.equal(created.status, 201);

  // No budget yet.
  await page.goto(`${WEB}/orgs/${orgId}/planning/twin/${created.body.id}`);
  const card = page.getByLabel("Against the budget", { exact: true });
  await card.getByText("No budget for these months").waitFor();
  await card.getByRole("link", { name: "Set up a budget" }).waitFor();

  // A budget that matches the no-change months: 100,000 revenue, 80,000 costs.
  const FY = fyOf(now);
  const v1 = (
    await call(`${base}/budgets`, {
      basis: "EMPTY",
      fiscalYear: FY,
      name: "Plan",
    })
  ).body.budget.id;
  const lines = [
    { accountId: accounts["4100"], amounts: twelve("100000") },
    { accountId: accounts["5000"], amounts: twelve("40000") },
    { accountId: accounts["6100"], amounts: twelve("30000") },
    { accountId: accounts["6200"], amounts: twelve("10000") },
  ];
  assert.equal(
    (await call(`${base}/budgets/${v1}/lines`, { lines }, "PUT")).status,
    200,
  );
  await page.reload();
  await card
    .getByText(`Compared with FY${FY} version 1, Plan (draft).`)
    .waitFor();
  const inside = Array.from({ length: 6 }, (_, i) => shift(now, i)).filter(
    (m) => fyOf(m) === FY,
  );
  const first = card.getByRole("row", { name: label(inside[0]) });
  await first.getByText("budget ₹20,000.00").waitFor();
  assert.match(await first.innerText(), /₹20,000\.00/);
  if (inside.length > 1) {
    // From the second month the hire costs 30,000 a month the budget does not have.
    const second = card.getByRole("row", { name: label(inside[1]) });
    assert.match(await second.innerText(), /-₹10,000\.00/);
    assert.match(await second.innerText(), /-₹30,000\.00/);
    const shortfall = (30000 * (inside.length - 1)).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
    });
    await card.getByText(`₹${shortfall}`, { exact: true }).waitFor();
    await card
      .getByText(`Largest in ${label(inside[1])}: ₹30,000.00`)
      .waitFor();
  }
  if (inside.length < 6) await card.getByText(/outside this budget/).waitFor();

  // A second version budgets for the hire; the newest is used, and the first can be chosen.
  const v2 = (
    await call(`${base}/budgets`, {
      basis: "COPY",
      sourceBudgetId: v1,
      fiscalYear: FY,
      name: "Plan with hire",
    })
  ).body.budget.id;
  assert.equal(
    (
      await call(
        `${base}/budgets/${v2}/lines`,
        { lines: [{ accountId: accounts["6100"], amounts: twelve("60000") }] },
        "PUT",
      )
    ).status,
    200,
  );
  await page.reload();
  await card
    .getByText(`Compared with FY${FY} version 2, Plan with hire (draft).`)
    .waitFor();
  await card.getByLabel("Budget").selectOption(v1);
  await card
    .getByText(`Compared with FY${FY} version 1, Plan (draft).`)
    .waitFor();

  assert.deepEqual(
    consoleErrors.filter((e) => !/Failed to load resource/.test(e)),
    [],
  );
});
