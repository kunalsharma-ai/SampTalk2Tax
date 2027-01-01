/**
 * Browser end-to-end test for document generation in automations (WFLOW-010): an owner adds a
 * "Make a document" action to a workflow on posted invoices, turns it on, and the running API
 * attaches the PDF to the next invoice, where it shows among the invoice's files. Real Next.js app
 * → real API → real MongoDB → the API's own runner.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { chromium } from "playwright";

const WEB = process.env.WEB_URL ?? "http://localhost:3000";
const SHOTS = process.env.E2E_SCREENSHOTS;
let browser, page;
const consoleErrors = [];
const T = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);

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

test("an automation makes a PDF and attaches it to the invoice", async () => {
  await page.goto(`${WEB}/register`);
  await page.getByLabel("Full name").fill("Docs Owner");
  await page
    .getByLabel("Email")
    .fill(`e2e-wf-docs-${randomUUID()}@example.test`);
  await page.getByLabel("Password").fill("e2e-very-long-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/onboarding|\/orgs/);
  await page.getByLabel("Organisation name").fill("E2E Docs Automation Co");
  await page.getByRole("button", { name: "Create organisation" }).click();
  await page.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const orgId = page.url().split("/").pop();
  const base = `/v1/orgs/${orgId}`;
  const accounts = Object.fromEntries(
    (await call(`${base}/accounts`)).body.map((a) => [a.code, a.id]),
  );
  const customer = (
    await call(`${base}/contacts`, { name: "Acme Retail", isCustomer: true })
  ).body;

  await page.goto(`${WEB}/orgs/${orgId}/automations/new`);
  await page.getByRole("heading", { name: "New workflow" }).waitFor();
  await page.getByLabel("Workflow name").fill("Delivery notes");
  // No document on a trigger without a record.
  await page.getByLabel("Trigger").selectOption({ label: "An alert opens" });
  assert.equal(
    await page.getByRole("button", { name: "Add a document" }).count(),
    0,
  );
  await page
    .getByLabel("Trigger")
    .selectOption({ label: "An invoice is posted" });
  await page
    .getByRole("group", { name: "Action 1" })
    .getByRole("button", { name: "Remove" })
    .click();
  await page.getByRole("button", { name: "Add a document" }).click();
  const a1 = page.getByRole("group", { name: "Action 1" });
  await a1.getByLabel("File name").fill("Delivery note {{number}}");
  await a1.getByLabel("Document title").fill("Delivery note for {{number}}");
  await a1
    .getByLabel("Document text")
    .fill("Dear {{contactName}},\n\nYour goods were delivered.");
  if (SHOTS)
    await page.screenshot({ path: `${SHOTS}/automation-document-editor.png` });
  await page.getByRole("button", { name: "Create workflow" }).click();
  await page.waitForURL(/\/automations\/[0-9a-f-]{36}$/);
  await page
    .getByText(
      "Document “Delivery note for {{number}}” as Delivery note {{number}}.pdf, attached to the record",
    )
    .waitFor();
  await page.getByRole("button", { name: "Turn on" }).click();
  await page.getByRole("button", { name: "Turn off" }).waitFor();

  const inv = (
    await call(`${base}/sales/documents`, {
      kind: "INVOICE",
      contactId: customer.id,
      issueDate: T,
      post: true,
      lines: [
        { accountId: accounts["4100"], quantity: "1", unitPrice: "1200" },
      ],
    })
  ).body;
  let files = [];
  for (let i = 0; i < 30 && !files.length; i++) {
    files = (
      await call(`${base}/attachments?entityType=DOCUMENT&entityId=${inv.id}`)
    ).body;
    if (!files.length) await page.waitForTimeout(1000);
  }
  assert.equal(files[0]?.fileName, `Delivery note ${inv.number}.pdf`);
  await page.goto(`${WEB}/orgs/${orgId}/sales/invoices/${inv.id}`);
  await page.getByText(`Delivery note ${inv.number}.pdf`).first().waitFor();
  if (SHOTS)
    await page.screenshot({
      path: `${SHOTS}/automation-document-attached.png`,
    });
  assert.deepEqual(consoleErrors, []);
});
