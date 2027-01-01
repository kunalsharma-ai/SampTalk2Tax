/**
 * Browser end-to-end test for API usage plans (SUBS-022): an owner makes an API key, another
 * system calls the Talk2Tax API with it through the app's own address and is told how many of the
 * month's API requests are left, and Settings → Usage shows the calls against the plan's monthly
 * API requests, which the subscription page lists among the plan's limits. Real Next.js app →
 * real API → real MongoDB.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { chromium } from "playwright";

const WEB = process.env.WEB_URL ?? "http://localhost:3000";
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

test("an owner sees the month’s API requests against the plan", async () => {
  await page.goto(`${WEB}/register`);
  await page.getByLabel("Full name").fill("Api Owner");
  await page
    .getByLabel("Email")
    .fill(`e2e-api-usage-${randomUUID()}@example.test`);
  await page.getByLabel("Password").fill("e2e-very-long-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/onboarding/);
  await page.getByLabel("Organisation name").fill("E2E API Usage Traders");
  await page.getByRole("button", { name: "Create organisation" }).click();
  await page.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const orgId = page.url().split("/").pop();
  const key = (
    await call(`/v1/orgs/${orgId}/crm-connection/keys`, {
      name: "Website form",
      scopes: ["crm.read"],
    })
  ).body.key;

  // Another system calls the API three times, and is told what is left.
  let last;
  for (let i = 0; i < 3; i++)
    last = await fetch(`${WEB}/api/crm/me`, {
      headers: { authorization: `Bearer ${key}` },
    });
  assert.equal(last.status, 200);
  assert.equal(last.headers.get("x-api-quota-limit"), "250000");
  assert.equal(last.headers.get("x-api-quota-remaining"), "249997");

  await page.goto(`${WEB}/orgs/${orgId}/settings/usage`);
  const meter = page.locator('[aria-label="API requests"]');
  await meter.getByText("Within the plan").waitFor();
  assert.match(await meter.innerText(), /3\s+of 2,50,000 requests/);

  await page.goto(`${WEB}/orgs/${orgId}/settings/subscription`);
  await page.getByText("2,50,000 API requests a month").first().waitFor();

  assert.deepEqual(consoleErrors, []);
});
