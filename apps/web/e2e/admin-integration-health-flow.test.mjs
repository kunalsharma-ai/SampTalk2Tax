/**
 * Browser end-to-end test for integration health (ADMIN-014): an organisation points its own email
 * settings at a mail server that refuses connections and tests them; a super admin opens Platform
 * admin → Integration health and sees Email failing and the organisation under Needs attention,
 * with no secret shown. Real Next.js app → real API → real MongoDB.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import net from "node:net";
import { fileURLToPath } from "node:url";
import { after, before, test } from "node:test";
import { chromium } from "playwright";

const WEB = process.env.WEB_URL ?? "http://localhost:3000";
const API_DIR = fileURLToPath(new URL("../../api", import.meta.url));
const SHOTS = process.env.E2E_SCREENSHOTS;
let browser;
const consoleErrors = [];
const grant = (email) =>
  execFileSync(
    process.execPath,
    [
      "--env-file-if-exists=../../.env",
      "dist/admin/grant-admin.js",
      "--email",
      email,
    ],
    { cwd: API_DIR, encoding: "utf8" },
  );

before(async () => {
  browser = await chromium.launch();
});
after(async () => browser?.close());

test("a super admin sees a failing email connection", async () => {
  const tag = randomUUID().slice(0, 8);
  const probe = net.createServer();
  await new Promise((r) => probe.listen(0, "127.0.0.1", r));
  const closedPort = probe.address().port;
  await new Promise((r) => probe.close(r));

  const email = `e2e-health-admin-${tag}@example.test`;
  const page = await (
    await browser.newContext({ viewport: { width: 1440, height: 900 } })
  ).newPage();
  page.on(
    "console",
    (m) => m.type() === "error" && consoleErrors.push(m.text()),
  );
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
  await page.goto(`${WEB}/register`);
  await page.getByLabel("Full name").fill(`Health Admin ${tag}`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("e2e-very-long-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/onboarding|\/orgs/);
  await page.getByLabel("Organisation name").fill(`Broken Mail ${tag}`);
  await page.getByRole("button", { name: "Create organisation" }).click();
  await page.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const orgId = page.url().split("/").pop();
  const saved = await call(
    `/v1/orgs/${orgId}/integrations/email`,
    {
      host: "127.0.0.1",
      port: closedPort,
      security: "NONE",
      username: "mailer@health.test",
      password: "e2e-smtp-secret-pass",
      fromAddress: "accounts@health.test",
      enabled: true,
    },
    "PUT",
  );
  assert.equal(saved.status, 200);
  const tested = await call(`/v1/orgs/${orgId}/integrations/email/test`, {});
  assert.equal(tested.body.ok, false);
  grant(email);

  await page.goto(`${WEB}/admin`);
  await page
    .getByRole("link", { name: "Integration health", exact: true })
    .click();
  await page.waitForURL(/\/admin\/integrations$/);
  const emailRow = page
    .getByRole("table", { name: "By integration" })
    .getByRole("row")
    .filter({ hasText: /^Email/ });
  await emailRow.getByText(/failing/i).waitFor();
  const mine = page
    .getByRole("table", { name: "Needs attention" })
    .getByRole("row")
    .filter({ hasText: `Broken Mail ${tag}` });
  await mine.getByText("Email", { exact: true }).waitFor();
  assert.equal(await page.getByText("e2e-smtp-secret-pass").count(), 0);
  if (SHOTS)
    await page.screenshot({
      path: `${SHOTS}/admin-integration-health.png`,
      fullPage: true,
    });
  assert.deepEqual(consoleErrors, []);
});
