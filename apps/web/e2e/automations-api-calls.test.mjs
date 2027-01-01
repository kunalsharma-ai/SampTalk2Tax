/**
 * Browser end-to-end test for API calls in automations (WFLOW-011): an owner adds a "Call an API"
 * action with a header that uses the API secret and a JSON body, saves the secret on the
 * automation's page (shown only by its last four characters), turns it on, and the running API
 * calls a receiver run here when an invoice is posted. Needs WEBHOOK_ALLOW_PRIVATE_NETWORKS=true.
 * Real Next.js app → real API → real MongoDB → the API's own runner.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import http from "node:http";
import { after, before, test } from "node:test";
import { chromium } from "playwright";

const WEB = process.env.WEB_URL ?? "http://localhost:3000";
const SHOTS = process.env.E2E_SCREENSHOTS;
const SECRET = "e2e-api-key-5678WXYZ";
let browser, page, receiver, apiBase;
const consoleErrors = [];
const received = [];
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
  receiver = http.createServer((req, res) => {
    const chunks = [];
    req.on("data", (b) => chunks.push(b));
    req.on("end", () => {
      received.push({
        method: req.method,
        url: req.url,
        headers: req.headers,
        body: Buffer.concat(chunks).toString("utf8"),
      });
      res
        .writeHead(201, { "content-type": "application/json" })
        .end('{"id":"erp-1"}');
    });
  });
  await new Promise((r) => receiver.listen(0, "127.0.0.1", r));
  apiBase = `http://127.0.0.1:${receiver.address().port}`;
  browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on(
    "console",
    (m) => m.type() === "error" && consoleErrors.push(m.text()),
  );
});
after(async () => {
  await browser?.close();
  await new Promise((r) => receiver?.close(r));
});

test("an automation calls another system's API with the saved secret", async () => {
  await page.goto(`${WEB}/register`);
  await page.getByLabel("Full name").fill("Api Owner");
  await page
    .getByLabel("Email")
    .fill(`e2e-wf-api-${randomUUID()}@example.test`);
  await page.getByLabel("Password").fill("e2e-very-long-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/onboarding|\/orgs/);
  await page.getByLabel("Organisation name").fill("E2E Api Automation Co");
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
  await page.getByLabel("Workflow name").fill("Push invoices to ERP");
  await page
    .getByLabel("Trigger")
    .selectOption({ label: "An invoice is posted" });
  await page
    .getByRole("group", { name: "Action 1" })
    .getByRole("button", { name: "Remove" })
    .click();
  await page.getByRole("button", { name: "Add an API call" }).click();
  const a1 = page.getByRole("group", { name: "Action 1" });
  await a1.getByLabel("Method").selectOption("POST");
  await a1
    .getByLabel("API address")
    .fill(`${apiBase}/erp/invoices?ref={{number}}`);
  await a1.getByRole("button", { name: "Add a header" }).click();
  await a1.getByLabel("Header 1 name").fill("Authorization");
  await a1.getByLabel("Header 1 value").fill("Bearer {{secret}}");
  await a1
    .getByLabel("JSON body")
    .fill(
      '{"number":"{{number}}","customer":"{{contactName}}","total":"{{total}}"}',
    );
  if (SHOTS)
    await page.screenshot({ path: `${SHOTS}/automation-api-call-editor.png` });
  await page.getByRole("button", { name: "Create workflow" }).click();
  await page.waitForURL(/\/automations\/[0-9a-f-]{36}$/);
  await page
    .getByText(`${apiBase}/erp/invoices?ref={{number}}`)
    .first()
    .waitFor();

  // The secret: not set, then saved and shown only by its last four characters.
  const status = page.getByLabel("API secret status");
  await status.getByText("Not set").waitFor();
  await page.getByLabel("API secret", { exact: true }).fill(SECRET);
  await page.getByRole("button", { name: "Save secret" }).click();
  await status.getByText("Set, ending WXYZ").waitFor();
  assert.equal(await page.getByText(SECRET).count(), 0);
  if (SHOTS)
    await page.screenshot({
      path: `${SHOTS}/automation-api-secret.png`,
      fullPage: true,
    });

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
  for (let i = 0; i < 30 && !received.length; i++)
    await page.waitForTimeout(1000);
  assert.equal(received.length, 1);
  const [req] = received;
  assert.equal(req.method, "POST");
  assert.equal(req.url, `/erp/invoices?ref=${encodeURIComponent(inv.number)}`);
  assert.equal(req.headers.authorization, `Bearer ${SECRET}`);
  assert.deepEqual(JSON.parse(req.body), {
    number: inv.number,
    customer: "Acme Retail",
    total: "1200.00",
  });
  assert.ok(req.headers["t2t-delivery"]);
  assert.deepEqual(consoleErrors, []);
});
