/**
 * Browser end-to-end test for audit log search (ADMIN-013): a super admin sets a feature flag for one
 * organisation, then finds that staff action under Platform admin → Audit log search by kind and
 * person, with the organisation and the reason; the organisation's own bookkeeping never shows.
 * Real Next.js app → real API → real MongoDB.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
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

test("a super admin finds a staff action in the audit log", async () => {
  const tag = randomUUID().slice(0, 8);
  const email = `e2e-audit-admin-${tag}@example.test`;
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
  await page.getByLabel("Full name").fill(`Audit Admin ${tag}`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("e2e-very-long-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/onboarding|\/orgs/);
  await page.getByLabel("Organisation name").fill(`Audited Flags ${tag}`);
  await page.getByRole("button", { name: "Create organisation" }).click();
  await page.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const orgId = page.url().split("/").pop();
  grant(email);
  const set = await call(
    `/v1/admin/flags/benchmarking/organisations/${orgId}`,
    { enabled: false, reason: `Pilot opt-out ${tag}` },
    "PUT",
  );
  assert.equal(set.status, 200);

  await page.goto(`${WEB}/admin`);
  await page
    .getByRole("link", { name: "Audit log search", exact: true })
    .click();
  await page.waitForURL(/\/admin\/audit$/);
  await page.getByLabel("Kind").selectOption("staff");
  await page.getByLabel("Person").fill(email);
  await page.getByRole("button", { name: "Search", exact: true }).click();
  const table = page.getByRole("table", { name: "Audit events" });
  const row = table
    .getByRole("row")
    .filter({ hasText: "platform.flag_override_set" });
  await row.getByText(`Audited Flags ${tag}`).waitFor();
  await row
    .getByText(`reason: Pilot opt-out ${tag}`, { exact: false })
    .waitFor();
  assert.equal(await table.getByText("journal.", { exact: false }).count(), 0);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/admin-audit-search.png` });
  assert.deepEqual(consoleErrors, []);
});
