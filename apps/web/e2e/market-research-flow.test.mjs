/**
 * Browser end-to-end test for the market research template (PROJ-020 to PROJ-033): applying the
 * optional accounts, quoting a study, drafting the client quotation, recording fieldwork, and the
 * cost per complete and supplier budgets against the quote. Real Next.js app, API and MongoDB.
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

test("a research study is quoted, tracked by complete and compared with its quote", async () => {
  await register(
    owner,
    "Rhea Research",
    `e2e-market-research-${randomUUID()}@example.test`,
  );
  await owner.getByLabel("Organisation name").fill("E2E Insight Co");
  await owner.getByRole("button", { name: "Create organisation" }).click();
  await owner.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const base = owner.url();
  const B = `/v1/orgs/${base.split("/orgs/")[1]}`;
  const y = Number(T.slice(0, 4));
  for (const fiscalYear of [y - 1, y, y + 1])
    await call(owner, `${B}/periods/fiscal-years`, { fiscalYear });
  const customer = (
    await must(
      call(owner, `${B}/contacts`, { name: "Globex Brands", isCustomer: true }),
    )
  ).id;
  const panelA = (
    await must(
      call(owner, `${B}/contacts`, { name: "Panel One", isVendor: true }),
    )
  ).id;
  await must(
    call(owner, `${B}/contacts`, { name: "Panel Two", isVendor: true }),
  );
  const project = (
    await must(
      call(owner, `${B}/dimensions`, {
        type: "PROJECT",
        code: "MR101",
        name: "Brand tracker",
        contactId: customer,
      }),
    )
  ).id;
  const sheet = (
    await must(
      call(owner, `${B}/job-costing/sheets`, {
        projectId: project,
        kind: "PROJECT",
        budget: {},
      }),
    )
  ).id;
  consoleErrors.length = 0; // the fiscal years that already exist log a 409

  // Apply the optional template.
  await owner.goto(`${base}/job-costing`);
  await owner.getByRole("button", { name: "Research studies" }).click();
  await owner.waitForURL(/\/job-costing\/research$/);
  await owner.getByRole("button", { name: "Apply the template" }).click();
  await owner.getByText("Added", { exact: true }).first().waitFor();
  assert.equal(await owner.getByText("Added", { exact: true }).count(), 4);

  // Quote the study.
  await owner.goto(`${base}/job-costing/${sheet}`);
  await owner.getByRole("button", { name: "Research study" }).click();
  await owner.waitForURL(/\/research$/);
  const form = owner.locator('form[aria-label="Research quotation"]');
  await form.getByLabel("Completes", { exact: true }).fill("400");
  await form.getByLabel("Incidence (%)").fill("25");
  await form.getByLabel("Interview length (minutes)").fill("15");
  await form
    .getByLabel("Supplier 1", { exact: true })
    .selectOption({ label: "Panel One" });
  await form.getByLabel("Supplier 1 completes").fill("300");
  await form.getByLabel("Supplier 1 cost per complete (INR)").fill("250");
  await form.getByRole("button", { name: "Add a supplier" }).click();
  await form
    .getByLabel("Supplier 2", { exact: true })
    .selectOption({ label: "Panel Two" });
  await form.getByLabel("Supplier 2 completes").fill("100");
  await form.getByLabel("Supplier 2 cost per complete (INR)").fill("400");
  await form.getByLabel("Incentive per complete (INR)").fill("50");
  await form.getByLabel("Survey programming (INR)").fill("15000");
  await form.getByLabel("Data processing (INR)").fill("10000");
  await form.getByLabel("Target margin (%)").fill("40");
  await form.getByRole("button", { name: "Save the quotation" }).click();
  const quoted = owner.getByRole("table", { name: "Quoted costs" });
  await quoted.waitFor();
  assert.match(
    await quoted.innerText(),
    /Total cost[\s\S]*₹1,76,000\.00[\s\S]*₹2,93,333\.33/,
  );
  await owner
    .getByRole("button", { name: "Draft the client quotation" })
    .click();
  await owner
    .getByRole("link", { name: "Open the client quotation" })
    .waitFor();

  // Fieldwork and a sample bill.
  const fw = owner.locator('form[aria-label="Record fieldwork"]');
  await fw.getByLabel("From supplier").selectOption({ label: "Panel One" });
  await fw.getByLabel("Interviews").fill("600");
  await fw.getByLabel("Completes").fill("150");
  await fw.getByRole("button", { name: "Record fieldwork" }).click();
  await owner
    .getByRole("table", { name: "Fieldwork" })
    .getByText("600")
    .waitFor();
  const acc = Object.fromEntries(
    (await must(call(owner, `${B}/accounts`))).map((a) => [a.code, a.id]),
  );
  await must(
    call(owner, `${B}/purchases/documents`, {
      kind: "BILL",
      contactId: panelA,
      issueDate: T,
      post: true,
      lines: [
        {
          accountId: acc["5310"],
          quantity: "150",
          unitPrice: "250",
          projectId: project,
        },
      ],
    }),
  );
  await owner.reload();
  const suppliers = owner.getByRole("table", { name: "Sample suppliers" });
  await suppliers.waitFor();
  assert.match(
    await suppliers.locator("tbody tr", { hasText: "Panel One" }).innerText(),
    /150 of 300[\s\S]*₹75,000\.00[\s\S]*₹37,500\.00/,
  );
  const vs = owner.getByRole("table", { name: "Cost against the quote" });
  assert.match(
    await vs.locator("tbody tr", { hasText: "Sample purchase" }).innerText(),
    /₹1,15,000\.00[\s\S]*₹37,500\.00[\s\S]*-₹77,500\.00/,
  );
  await owner.getByText("₹250.00").first().waitFor(); // cost per complete 37,500 / 150
  if (SHOTS)
    await owner.screenshot({
      path: `${SHOTS}/market-research-study.png`,
      fullPage: true,
    });

  await owner.getByRole("button", { name: "All studies" }).click();
  const studies = owner.getByRole("table", { name: "Research studies" });
  await studies.getByText("MR101 Brand tracker").waitFor();
  assert.match(
    await studies.locator("tbody tr").first().innerText(),
    /40\.0%[\s\S]*150 of 400/,
  );
  if (SHOTS)
    await owner.screenshot({
      path: `${SHOTS}/market-research-studies.png`,
      fullPage: true,
    });
  assert.deepEqual(consoleErrors, []);
});
