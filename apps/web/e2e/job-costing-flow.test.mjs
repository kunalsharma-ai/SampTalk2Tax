/**
 * Browser end-to-end test for job and contract costing (INV-017 to INV-020): a job cost sheet started from the
 * screen with stock issued to the job from the item page, and a contract sheet recognising revenue by
 * stage of completion. Real Next.js app, API and MongoDB.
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

test("a job sheet tracks budget against cost and a contract earns revenue by stage", async () => {
  await register(
    owner,
    "Jatin Jobs",
    `e2e-job-costing-${randomUUID()}@example.test`,
  );
  await owner.getByLabel("Organisation name").fill("E2E Fit-out Co");
  await owner.getByRole("button", { name: "Create organisation" }).click();
  await owner.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const base = owner.url();
  const B = `/v1/orgs/${base.split("/orgs/")[1]}`;
  const y = Number(T.slice(0, 4));
  for (const fiscalYear of [y - 1, y, y + 1])
    await call(owner, `${B}/periods/fiscal-years`, { fiscalYear });
  const acc = Object.fromEntries(
    (await must(call(owner, `${B}/accounts`))).map((a) => [a.code, a.id]),
  );
  const job = (
    await must(
      call(owner, `${B}/dimensions`, {
        type: "PROJECT",
        code: "KIT1",
        name: "Kitchen refit",
      }),
    )
  ).id;
  const con = (
    await must(
      call(owner, `${B}/dimensions`, {
        type: "PROJECT",
        code: "OFF1",
        name: "Office fit-out",
      }),
    )
  ).id;
  await must(
    call(owner, `${B}/accounts`, {
      code: "1210",
      name: "Contract Assets",
      type: "ASSET",
      subtype: "ACCOUNTS_RECEIVABLE",
    }),
  );
  const post = (lines) =>
    must(
      call(owner, `${B}/journals`, {
        date: T,
        memo: "Job cost",
        post: true,
        lines,
      }),
    );
  const cost = (projectId, code, amount) =>
    post([
      { accountId: acc[code], debit: amount, projectId },
      { accountId: acc["1120"], credit: amount },
    ]);
  const bill = (projectId, amount) =>
    post([
      { accountId: acc["1120"], debit: amount },
      { accountId: acc["4100"], credit: amount, projectId },
    ]);
  await cost(job, "6100", "3000");
  await bill(job, "12000");
  const tile = (
    await must(
      call(owner, `${B}/inventory/items`, {
        code: "TILE",
        name: "Floor tile",
        unit: "box",
        inventoryAccountId: acc["1300"],
        cogsAccountId: acc["5000"],
      }),
    )
  ).id;
  await must(
    call(owner, `${B}/inventory/items/${tile}/movements`, {
      kind: "RECEIPT",
      date: T,
      quantity: "100",
      unitCost: "40",
      counterAccountId: acc["2100"],
    }),
  );
  consoleErrors.length = 0; // the fiscal years that already exist log a 409

  // A job cost sheet from the screen.
  await owner.goto(`${base}/job-costing`);
  const start = owner.locator('form[aria-label="Start a cost sheet"]');
  await start
    .getByLabel("Project")
    .selectOption({ label: "KIT1 Kitchen refit" });
  await start.getByLabel("Materials budget (INR)").fill("5000");
  await start.getByLabel("Labour budget (INR)").fill("2500");
  await start.getByRole("button", { name: "Start cost sheet" }).click();
  await owner.waitForURL(/\/job-costing\/[0-9a-f-]{36}$/);
  const sheetUrl = owner.url();
  await owner
    .getByRole("heading", { name: "KIT1 Kitchen refit: cost sheet" })
    .waitFor();
  await owner
    .getByText("Labour have cost more than budgeted.", { exact: false })
    .waitFor();

  // Stock issued to the job from the item page.
  await owner.goto(`${base}/inventory/${tile}`);
  await owner.getByRole("tab", { name: "Issue" }).click();
  const rec = owner.locator('[aria-label="Record a movement"]');
  await rec.getByLabel("Quantity (box)").fill("100");
  await rec
    .getByLabel("Job or project")
    .selectOption({ label: "KIT1 Kitchen refit" });
  await rec.getByRole("button", { name: /^Record issue/ }).click();
  await owner
    .getByRole("table", { name: "Stock movements" })
    .locator("tbody tr")
    .nth(1)
    .waitFor();

  await owner.goto(sheetUrl);
  const table = owner.getByRole("table", { name: "Budget against actual" });
  await owner.getByRole("table", { name: "Stock issued to the job" }).waitFor();
  assert.match(
    await table.locator("tbody tr").first().innerText(),
    /Materials[\s\S]*₹5,000\.00[\s\S]*₹4,000\.00[\s\S]*₹1,000\.00[\s\S]*80\.0%/,
  );
  assert.match(
    await table.locator("tbody tr").nth(1).innerText(),
    /Labour[\s\S]*₹2,500\.00[\s\S]*₹3,000\.00[\s\S]*-₹500\.00/,
  );
  await owner.getByText("₹5,000.00", { exact: true }).first().waitFor(); // margin 12,000 − 7,000
  if (SHOTS)
    await owner.screenshot({
      path: `${SHOTS}/job-cost-sheet.png`,
      fullPage: true,
    });

  // A contract recognising revenue by stage of completion.
  await owner.goto(`${base}/job-costing`);
  await start
    .getByLabel("Project")
    .selectOption({ label: "OFF1 Office fit-out" });
  await start.getByLabel("Costing").selectOption("CONTRACT");
  await start.getByLabel("Subcontractors budget (INR)").fill("80000");
  await start.getByLabel("Contract value (INR)").fill("100000");
  await start
    .getByLabel("Revenue account")
    .selectOption({ label: "4200 Service Revenue" });
  await start
    .getByLabel("Contract asset account")
    .selectOption({ label: "1210 Contract Assets" });
  await start
    .getByLabel("Contract liability account")
    .selectOption({ label: "2350 Deferred Revenue" });
  await start.getByRole("button", { name: "Start cost sheet" }).click();
  await owner.waitForURL(/\/job-costing\/[0-9a-f-]{36}$/);
  await owner
    .getByRole("heading", { name: "OFF1 Office fit-out: cost sheet" })
    .waitFor();
  const contractUrl = owner.url();
  await cost(con, "6100", "20000");
  await bill(con, "10000");
  await owner.goto(contractUrl);
  await owner.getByText("25.00%", { exact: true }).waitFor();
  await owner
    .locator('form[aria-label="Recognise contract revenue"]')
    .getByRole("button", { name: "Recognise revenue" })
    .click();
  const recognised = owner.getByRole("table", { name: "Revenue recognised" });
  await recognised.waitFor();
  assert.match(
    await recognised.locator("tbody tr").first().innerText(),
    /25\.00%[\s\S]*₹25,000\.00[\s\S]*₹15,000\.00[\s\S]*₹15,000\.00[\s\S]*₹0\.00/,
  );
  if (SHOTS)
    await owner.screenshot({
      path: `${SHOTS}/job-costing-contract.png`,
      fullPage: true,
    });

  await owner.goto(`${base}/job-costing`);
  const sheets = owner.getByRole("table", { name: "Cost sheets" });
  await sheets.getByText("OFF1 Office fit-out").waitFor();
  assert.equal(await sheets.locator("tbody tr").count(), 2);
  assert.deepEqual(consoleErrors, []);
});
