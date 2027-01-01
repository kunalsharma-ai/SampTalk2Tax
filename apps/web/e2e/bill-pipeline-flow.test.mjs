/**
 * Browser end-to-end test for the bill pipeline (WFLOW-020): a draft bill stands at posting, a
 * posted one at payment; choosing a step lists only its bills, and a bill's steps link to the
 * pages that do them. Real Next.js app → real API → real MongoDB.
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
const shot = async (name) =>
  SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png` });

before(async () => {
  browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on(
    "console",
    (m) => m.type() === "error" && consoleErrors.push(m.text()),
  );
});
after(async () => browser?.close());

test("bills stand at the step that needs someone", async () => {
  await page.goto(`${WEB}/register`);
  await page.getByLabel("Full name").fill("Pipeline Owner");
  await page
    .getByLabel("Email")
    .fill(`e2e-bill-pipeline-${randomUUID()}@example.test`);
  await page.getByLabel("Password").fill("e2e-very-long-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/onboarding|\/orgs/);
  await page.getByLabel("Organisation name").fill("E2E Pipeline Co");
  await page.getByRole("button", { name: "Create organisation" }).click();
  await page.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const orgId = page.url().split("/").pop();
  const base = `/v1/orgs/${orgId}`;
  const accounts = Object.fromEntries(
    (await call(`${base}/accounts`)).body.map((a) => [a.code, a.id]),
  );
  const vendor = (
    await call(`${base}/contacts`, { name: "Paper Depot", isVendor: true })
  ).body;
  const bill = async (reference, post) =>
    (
      await call(`${base}/purchases/documents`, {
        kind: "BILL",
        contactId: vendor.id,
        issueDate: T,
        reference,
        post,
        lines: [
          {
            accountId: accounts["6600"],
            description: "Paper",
            quantity: "1",
            unitPrice: "1500",
          },
        ],
      })
    ).body;
  await bill("PD-1", false);
  const posted = await bill("PD-2", true);

  await page.goto(`${WEB}/orgs/${orgId}/purchases/bill-pipeline`);
  await page.getByRole("heading", { name: "Bill pipeline" }).waitFor();
  const steps = page.getByRole("group", { name: "Steps" });
  await steps
    .getByRole("button", { name: /Posted to the ledger\s*1/ })
    .waitFor();
  await steps.getByRole("button", { name: /Payment scheduled\s*1/ }).waitFor();
  const list = page.getByRole("list", { name: "Bills in the pipeline" });
  assert.equal(await list.locator(":scope > li").count(), 2);

  await steps.getByRole("button", { name: /Payment scheduled/ }).click();
  await page
    .getByRole("heading", { name: "Bills at: Payment scheduled" })
    .waitFor();
  assert.equal(await list.locator(":scope > li").count(), 1);
  await list.getByRole("link", { name: posted.number }).waitFor();
  await list
    .getByText(/Payment scheduled: Due .*; not on the payment schedule yet/)
    .waitFor();

  await list
    .getByRole("button", { name: `Steps for ${posted.number}` })
    .click();
  const detail = page.getByRole("list", { name: `Steps for ${posted.number}` });
  await detail.getByText("Entered by hand, not read from a file").waitFor();
  await detail.getByText("Not against a purchase order").waitFor();
  await shot("bill-pipeline");
  await detail.getByRole("link", { name: "Payment scheduled" }).click();
  await page.waitForURL(/\/purchases\/payment-schedule$/);
  assert.deepEqual(consoleErrors, []);
});
