/**
 * Browser end-to-end test for the live war room (WAR-001) and written briefs (WAR-016). An owner
 * and an admin open the same scenario in two browsers: each sees the other here, the admin sees
 * the owner editing, a note by one appears on the other's page without reloading, a saved version
 * loads by itself on a page with no unsaved edits and is announced with a choice on a page that
 * has them. The admin then asks the AI (a stand-in for Claude) for a brief: it is marked as AI,
 * names the tested suggestion, lists what was left out, and is marked out of date after a change.
 * Real Next.js app → real API → real MongoDB.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import { startAnthropicStandIn } from "../../../test-support/anthropic-stand-in.mjs";

const WEB = process.env.WEB_URL ?? "http://localhost:3000";
const STAND_IN_PORT = +(process.env.ANTHROPIC_STAND_IN_PORT ?? 4555);
let browser, owner, admin, standIn;
const consoleErrors = [];
const shift = (month, by) => {
  const m = +month.slice(5, 7) - 1 + by;
  const y = +month.slice(0, 4) + Math.floor(m / 12);
  return `${y}-${String((((m % 12) + 12) % 12) + 1).padStart(2, "0")}`;
};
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

async function register(page, name, email) {
  await page.goto(`${WEB}/register`);
  await page.getByLabel("Full name").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("e2e-very-long-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/onboarding|\/orgs/);
}
async function newPage() {
  const p = await (
    await browser.newContext({ viewport: { width: 1440, height: 1000 } })
  ).newPage();
  p.on("console", (m) => m.type() === "error" && consoleErrors.push(m.text()));
  p.on("dialog", (d) => d.accept());
  return p;
}

before(async () => {
  standIn = await startAnthropicStandIn(STAND_IN_PORT);
  browser = await chromium.launch();
  owner = await newPage();
  admin = await newPage();
});
after(async () => {
  await browser?.close();
  await standIn?.close();
});

test("two people work a scenario live, and the AI writes a brief", async () => {
  const adminEmail = `e2e-live-admin-${randomUUID()}@example.test`;
  await register(admin, "Asha Admin", adminEmail);
  await register(
    owner,
    "Omar Owner",
    `e2e-live-owner-${randomUUID()}@example.test`,
  );
  await owner.getByLabel("Organisation name").fill("E2E Live War Room Co");
  await owner.getByRole("button", { name: "Create organisation" }).click();
  await owner.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const orgId = owner.url().split("/").pop();
  const base = `/v1/orgs/${orgId}`;
  assert.equal(
    (await call(owner, `${base}/members`, { email: adminEmail, role: "ADMIN" }))
      .status,
    201,
  );
  const accounts = Object.fromEntries(
    (await call(owner, `${base}/accounts`)).body.map((a) => [a.code, a.id]),
  );
  const now = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 7);
  const last = shift(now, -1);
  const have = new Set(
    (await call(owner, `${base}/periods`)).body.map((p) => p.fiscalYear),
  );
  for (const m of [last, now]) {
    const fy = +m.slice(0, 4) + (+m.slice(5, 7) >= 4 ? 1 : 0);
    if (!have.has(fy))
      (assert.equal(
        (await call(owner, `${base}/periods/fiscal-years`, { fiscalYear: fy }))
          .status,
        201,
      ),
        have.add(fy));
  }
  const post = async (debit, credit, amount, memo) =>
    assert.equal(
      (
        await call(owner, `${base}/journals`, {
          date: `${last}-15`,
          post: true,
          memo,
          lines: [
            { accountId: accounts[debit], debit: amount },
            { accountId: accounts[credit], credit: amount },
          ],
        })
      ).status,
      201,
    );
  await post("1120", "3100", "100000.00", "Capital");
  await post("1120", "4100", "300000.00", "Sales");
  await post("6100", "1120", "150000.00", "Salaries");
  const hire = {
    kind: "HIRING",
    count: 4,
    monthlyCostPerHead: "90000",
    oneOffCostPerHead: "0",
    fromMonth: 1,
  };
  const created = await call(owner, `${base}/twin/scenarios`, {
    name: "Hire four",
    baselineMonths: 3,
    horizonMonths: 12,
    drivers: [hire],
  });
  assert.equal(created.status, 201);
  const id = created.body.scenario?.id ?? created.body.id;
  assert.equal(
    (await call(owner, `${base}/copilot/settings`, { enabled: true }, "PUT"))
      .status,
    200,
  );

  await owner.goto(`${WEB}/orgs/${orgId}/planning/twin/${id}`);
  await admin.goto(`${WEB}/orgs/${orgId}/planning/twin/${id}`);
  await owner.getByRole("heading", { name: "Hire four" }).waitFor();
  await admin.getByRole("heading", { name: "Hire four" }).waitFor();

  // Each sees the other here.
  const ownerHere = owner.getByRole("group", { name: "Here now" });
  const adminHere = admin.getByRole("group", { name: "Here now" });
  await ownerHere
    .getByText("Asha Admin", { exact: true })
    .waitFor({ timeout: 15000 });
  await adminHere
    .getByText("Omar Owner", { exact: true })
    .waitFor({ timeout: 15000 });
  await ownerHere.getByText("Omar Owner (you)").waitFor();

  // The owner starts editing: the admin sees it.
  await owner
    .getByRole("listitem", { name: "Change 1: Hiring" })
    .getByLabel("People")
    .fill("3");
  await adminHere.getByText("Omar Owner · editing").waitFor({ timeout: 15000 });
  await admin
    .getByRole("note")
    .filter({ hasText: "Omar Owner has unsaved changes" })
    .waitFor();

  // A note by the admin reaches the owner's page without a reload, and the owner's edit stays.
  const an = admin.getByLabel("Notes", { exact: true });
  await an.getByLabel("Add a note").fill("Four at once is a lot in month 1.");
  await an.getByRole("button", { name: "Add note" }).click();
  await an.getByText("Four at once is a lot in month 1.").waitFor();
  await owner
    .getByRole("status")
    .filter({ hasText: "Updated: Asha Admin added 1 note" })
    .waitFor({ timeout: 15000 });
  await owner
    .getByLabel("Notes", { exact: true })
    .getByText("Four at once is a lot in month 1.")
    .waitFor();
  assert.equal(
    await owner
      .getByRole("listitem", { name: "Change 1: Hiring" })
      .getByLabel("People")
      .inputValue(),
    "3",
  );

  // The admin saves a version while the owner still has unsaved edits: the owner is asked.
  const put = await call(
    admin,
    `${base}/twin/scenarios/${id}`,
    {
      name: "Hire four",
      baselineMonths: 3,
      horizonMonths: 12,
      drivers: [{ ...hire, count: 2 }],
    },
    "PUT",
  );
  assert.equal(put.status, 200);
  // Saved outside the page, so the admin's page reloads as the page itself would after saving.
  await admin.reload();
  const ask = owner
    .getByRole("status")
    .filter({ hasText: "Others changed this scenario while you were editing" });
  await ask.getByText("Asha Admin saved version 2").waitFor({ timeout: 15000 });
  assert.equal(
    await owner
      .getByRole("listitem", { name: "Change 1: Hiring" })
      .getByLabel("People")
      .inputValue(),
    "3",
  );
  await ask.getByRole("button", { name: "Load their changes" }).click();
  await owner
    .waitForFunction(
      () =>
        document.querySelector(
          '[aria-label="Change 1: Hiring"] input[aria-label="People"], [aria-label="Change 1: Hiring"] input',
        )?.value === "2",
      null,
      { timeout: 15000 },
    )
    .catch(() => undefined);
  assert.equal(
    await owner
      .getByRole("listitem", { name: "Change 1: Hiring" })
      .getByLabel("People")
      .inputValue(),
    "2",
  );
  await ask.waitFor({ state: "detached" });

  // The owner saves version 3; the admin's page, with nothing unsaved, loads it by itself.
  await owner
    .getByRole("listitem", { name: "Change 1: Hiring" })
    .getByLabel("People")
    .fill("1");
  await owner.getByRole("button", { name: "Save changes" }).click();
  await owner
    .getByLabel("Approval")
    .getByRole("status")
    .filter({ hasText: "Saved as version 3" })
    .waitFor();
  await admin
    .getByRole("status")
    .filter({ hasText: "Updated: Omar Owner saved version 3" })
    .waitFor({ timeout: 15000 });
  await admin.waitForFunction(
    () =>
      [
        ...document.querySelectorAll('[aria-label="Change 1: Hiring"] input'),
      ].some((i) => i.value === "1"),
    null,
    { timeout: 15000 },
  );

  // The admin asks for a written brief.
  const brief = admin.getByLabel("Written brief");
  await brief.getByText("No brief yet").waitFor();
  const detail = (await call(admin, `${base}/twin/scenarios/${id}`)).body;
  const net = detail.result.projection.totals.netProfit;
  const code = detail.result.insights.suggestions[0]?.code ?? null;
  standIn.script.push(() => ({
    content: [
      {
        type: "tool_use",
        id: "toolu_brief1",
        name: "write_brief",
        input: {
          summary: `One hire takes net profit over the period to INR ${net}.`,
          recommendations: [
            {
              text: "Try the first suggested move before deciding.",
              suggestion: code,
            },
            { text: "Cut rent by INR 4444444.", suggestion: null },
          ],
          risks: ["Payroll grows faster than revenue."],
        },
      },
    ],
    stop_reason: "tool_use",
    inputTokens: 1500,
    outputTokens: 200,
  }));
  await brief.getByRole("button", { name: "Write a brief" }).click();
  await brief.getByText("Written by AI").waitFor();
  await brief.getByText("For version 3").waitFor();
  await brief
    .getByText(`One hire takes net profit over the period to INR ${net}.`)
    .waitFor();
  if (code) await brief.getByText(/^Tested: /).waitFor();
  await brief.getByText("Payroll grows faster than revenue.").waitFor();
  await brief
    .getByText(
      "Recommendation 2 quoted numbers not in the scenario (4444444), so it was left out",
    )
    .waitFor();
  assert.equal(await brief.getByText("Cut rent by INR 4444444.").count(), 0);
  assert.match(
    JSON.stringify(standIn.requests.at(-1).body.system),
    /Scenario \\"Hire four\\"/,
  );

  // The owner sees the brief too, then a change makes it out of date.
  await owner.reload();
  await owner.getByLabel("Written brief").getByText("Written by AI").waitFor();
  await owner
    .getByRole("listitem", { name: "Change 1: Hiring" })
    .getByLabel("People")
    .fill("2");
  await owner.getByRole("button", { name: "Save changes" }).click();
  await owner
    .getByLabel("Approval")
    .getByRole("status")
    .filter({ hasText: "Saved as version 4" })
    .waitFor();
  await owner
    .getByLabel("Written brief")
    .getByText("Written for version 3; the scenario has changed since")
    .waitFor();

  // Leaving the page: the other no longer sees them.
  await admin.goto(`${WEB}/orgs/${orgId}/planning/twin`);
  await ownerHere
    .getByText("Only you have this scenario open.")
    .waitFor({ timeout: 20000 });

  assert.deepEqual(
    consoleErrors.filter((e) => !/409|Conflict/.test(e)),
    [],
  );
});
