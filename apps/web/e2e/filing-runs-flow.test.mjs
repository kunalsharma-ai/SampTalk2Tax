/**
 * Browser end-to-end test for filing runs (WFLOW-022): an owner starts last month's GSTR-1,
 * confirms the records; a second member (an accountant) reviews, prepares the package; the owner
 * authorises; the accountant stores the acknowledgement. Real Next.js app → real API → real MongoDB.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { chromium } from "playwright";

const WEB = process.env.WEB_URL ?? "http://localhost:3000";
const SHOTS = process.env.E2E_SCREENSHOTS;
let browser;
const consoleErrors = [];
const T = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
const monthOf = (back) => {
  const d = new Date(`${T.slice(0, 7)}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - back);
  return d.toISOString().slice(0, 7);
};
const LAST = monthOf(1);

// GSTIN check character (mod 36), as the tax engine works it out.
const CH = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const gstin = (body) => {
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const p = CH.indexOf(body[i]) * (i % 2 ? 2 : 1);
    sum += Math.floor(p / 36) + (p % 36);
  }
  return body + CH[(36 - (sum % 36)) % 36];
};

async function newUser(name) {
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  const page = await ctx.newPage();
  page.on(
    "console",
    (m) => m.type() === "error" && consoleErrors.push(m.text()),
  );
  const email = `e2e-filing-${randomUUID()}@example.test`;
  await page.goto(`${WEB}/register`);
  await page.getByLabel("Full name").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("e2e-very-long-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/onboarding|\/orgs/);
  return { page, email };
}
const call = (page, path, body, method = body ? "POST" : "GET") =>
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
});
after(async () => browser?.close());

test("a return goes from records to the stored acknowledgement", async () => {
  const owner = await newUser("Filing Owner");
  const accountant = await newUser("Filing Accountant");
  const page = owner.page;
  await page.getByLabel("Organisation name").fill("E2E Filing Co");
  await page.getByRole("button", { name: "Create organisation" }).click();
  await page.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const orgId = page.url().split("/").pop();
  const base = `/v1/orgs/${orgId}`;
  assert.equal(
    (
      await call(page, `${base}/members`, {
        email: accountant.email,
        role: "ACCOUNTANT",
      })
    ).status,
    201,
  );
  const fy = (m) =>
    Number(m.slice(5, 7)) >= 4
      ? `${m.slice(0, 4)}-${String(Number(m.slice(2, 4)) + 1).padStart(2, "0")}`
      : `${Number(m.slice(0, 4)) - 1}-${m.slice(2, 4)}`;
  for (const m of [monthOf(2), LAST])
    await call(page, `${base}/periods/fiscal-years`, { fiscalYear: fy(m) });
  const reg = await call(
    page,
    `${base}/gst/registration`,
    {
      gstin: gstin("29ZZZFE0001Z1Z"),
      legalName: "E2E Filing Co",
      effectiveFrom: `${monthOf(2)}-01`,
    },
    "PUT",
  );
  assert.equal(reg.status, 200, JSON.stringify(reg.body));

  const key = `GSTR1:${LAST}`;
  await page.goto(`${WEB}/orgs/${orgId}/tax/filing-runs`);
  await page.getByRole("heading", { name: "Filing runs" }).waitFor();
  await page
    .getByRole("table", { name: "Returns" })
    .getByRole("link", { name: /GSTR-1/ })
    .first()
    .waitFor();
  await page.goto(
    `${WEB}/orgs/${orgId}/tax/filing-runs/${encodeURIComponent(key)}`,
  );
  await page.getByRole("button", { name: "Start preparing" }).click();
  await page
    .getByRole("button", { name: "Confirm records are complete" })
    .click();
  const steps = page.getByRole("list", { name: "Filing steps" });
  await steps.getByText("Confirmed by Filing Owner").waitFor();
  await steps.getByText("GST reconciliation: no exceptions").waitFor();
  // The preparer cannot review.
  await page.getByRole("button", { name: "Mark reviewed" }).click();
  await page
    .getByText("The review must be by someone other than the preparer")
    .waitFor();
  consoleErrors.length = 0;

  const acc = accountant.page;
  await acc.goto(
    `${WEB}/orgs/${orgId}/tax/filing-runs/${encodeURIComponent(key)}`,
  );
  await acc
    .getByLabel("Review note (optional)")
    .fill("Checked the outward supplies");
  await acc.getByRole("button", { name: "Mark reviewed" }).click();
  await acc.getByRole("button", { name: "Prepare the filing package" }).click();
  await acc
    .getByText("Waiting for an owner or admin to authorise submission.")
    .waitFor();
  await acc.getByLabel("Package contents").waitFor();

  await page.reload();
  await page.getByRole("button", { name: "Authorise submission" }).click();
  await page.getByLabel("Acknowledgement number").waitFor();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/filing-run.png` });

  await acc.reload();
  await acc.getByLabel("Filed on").fill(T);
  await acc.getByLabel("Acknowledgement number").fill("AA2901270099999");
  await acc.getByRole("button", { name: "Store the confirmation" }).click();
  await acc
    .getByRole("list", { name: "Filing steps" })
    .getByText(`Filed ${T}, acknowledgement AA2901270099999`)
    .waitFor();

  await page.goto(`${WEB}/orgs/${orgId}/tax/filing-runs`);
  const row = page
    .getByRole("table", { name: "Returns" })
    .getByRole("row")
    .filter({ has: page.getByRole("link", { name: /GSTR-1/ }) })
    .filter({ hasText: LAST.slice(0, 4) });
  await row.getByText("Filed").first().waitFor();
  assert.deepEqual(consoleErrors, []);
});
