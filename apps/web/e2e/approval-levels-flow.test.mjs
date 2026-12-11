/**
 * Browser end-to-end test for requisition approval levels (PROC-008): the owner sets a second-approver
 * level on Purchase requisitions; a requisition above it is approved by one approver, who then cannot
 * approve again, and by a second, different approver, after which it is approved. Real Next.js app,
 * API and MongoDB.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { chromium } from "playwright";

const WEB = process.env.WEB_URL ?? "http://localhost:3000";
const SHOTS = process.env.E2E_SCREENSHOTS;
let browser, owner, approver, second;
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
  approver = await (
    await browser.newContext({ viewport: { width: 1440, height: 900 } })
  ).newPage();
  second = await (
    await browser.newContext({ viewport: { width: 1440, height: 900 } })
  ).newPage();
  for (const p of [owner, approver, second])
    p.on(
      "console",
      (m) => m.type() === "error" && consoleErrors.push(m.text()),
    );
});
after(async () => {
  await browser?.close();
});

test("a requisition above the second-approver level needs two different approvers", async () => {
  await register(
    owner,
    "Leela Levels",
    `e2e-levels-owner-${randomUUID()}@example.test`,
  );
  await owner.getByLabel("Organisation name").fill("E2E Approval Levels Co");
  await owner.getByRole("button", { name: "Create organisation" }).click();
  await owner.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const base = owner.url();
  const B = `/v1/orgs/${base.split("/orgs/")[1]}`;
  const accounts = await must(call(owner, `${B}/accounts`));
  const acc = (code) =>
    (accounts.accounts ?? accounts).find((a) => a.code === code).id;
  for (const [page, name] of [
    [approver, "Arun First"],
    [second, "Bela Second"],
  ]) {
    const email = `e2e-levels-${randomUUID()}@example.test`;
    await register(page, name, email);
    assert.equal(
      (await call(owner, `${B}/members`, { email, role: "APPROVER" })).status,
      201,
    );
  }

  await owner.goto(`${base}/purchases/requisitions`);
  const levels = owner
    .locator("section, div")
    .filter({ has: owner.getByRole("heading", { name: "Approval levels" }) })
    .last();
  await owner.getByText("Second approver: never").waitFor();
  await owner.getByRole("button", { name: "Change levels" }).click();
  await owner
    .getByLabel("Second approver from (empty for never)")
    .fill("1,00,000");
  await owner.getByRole("button", { name: "Save levels" }).click();
  await owner.getByText(/Second approver from ₹1,00,000\.00/).waitFor();
  assert.ok(await levels.count());
  if (SHOTS)
    await owner.screenshot({
      path: `${SHOTS}/requisition-approval-levels.png`,
      fullPage: true,
    });

  const draft = await must(
    call(owner, `${B}/procurement/requisitions`, {
      title: "Monitors for the studio",
      neededBy: addDays(T, 15),
      lines: [
        {
          description: "27 inch monitor",
          quantity: "6",
          estimatedUnitPrice: "25000",
          accountId: acc("6400"),
        },
      ],
    }),
  );
  await must(
    call(owner, `${B}/procurement/requisitions/${draft.id}/submit`, {}),
  );

  await approver.goto(`${base}/purchases/requisitions/${draft.id}`);
  const given = approver.getByRole("list", { name: "Approvals given" });
  await given.waitFor();
  await approver.getByText("Needs two different approvers.").first().waitFor();
  await approver
    .getByLabel("Note", { exact: true })
    .fill("Needed for the new studio");
  await approver.getByRole("button", { name: "Approve", exact: true }).click();
  await approver
    .getByText(/First approval: Arun First, .*"Needed for the new studio"/)
    .waitFor();
  assert.match(
    await given.innerText(),
    /Given[\s\S]*First approval: Arun First[\s\S]*Waiting[\s\S]*Second approval/,
  );
  assert.equal(
    await approver
      .getByRole("button", { name: "Approve", exact: true })
      .count(),
    0,
    "nobody approves twice",
  );
  assert.match(
    await approver
      .getByText("Waiting for approval", { exact: true })
      .first()
      .innerText(),
    /Waiting for approval/,
  );

  await second.goto(`${base}/purchases/requisitions/${draft.id}`);
  await second.getByRole("button", { name: "Approve", exact: true }).click();
  await second.getByText(/Second approval: Bela Second/).waitFor();
  await second.getByText("Decided by Bela Second").waitFor();
  if (SHOTS)
    await second.screenshot({
      path: `${SHOTS}/requisition-two-approvals.png`,
      fullPage: true,
    });
  const r = await must(
    call(owner, `${B}/procurement/requisitions/${draft.id}`),
  );
  assert.equal(r.status, "APPROVED");
  assert.deepEqual(
    r.approval.given.map((g) => g.name),
    ["Arun First", "Bela Second"],
  );
  assert.deepEqual(consoleErrors, []);
});
