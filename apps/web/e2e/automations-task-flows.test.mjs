/**
 * Browser end-to-end test for tasks side by side and escalation in automations (WFLOW-007,
 * WFLOW-008): an owner builds a workflow that gives two people a task each at the same time, with
 * a task once both are done, and a task that escalates if left open; the running API creates the
 * set on a posted invoice, and the task after appears once both tasks are done. Real Next.js app →
 * real API → real MongoDB → the API's own runner.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { chromium } from "playwright";

const WEB = process.env.WEB_URL ?? "http://localhost:3000";
const SHOTS = process.env.E2E_SCREENSHOTS;
let browser, page, orgId, base, accounts;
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
const tasks = async () =>
  (await call(`${base}/tasks?scope=all&status=ALL`)).body.tasks;

before(async () => {
  browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on(
    "console",
    (m) => m.type() === "error" && consoleErrors.push(m.text()),
  );
});
after(async () => browser?.close());

test("tasks side by side, a task once all are done, and an escalating task", async () => {
  await page.goto(`${WEB}/register`);
  await page.getByLabel("Full name").fill("Flow Owner");
  await page
    .getByLabel("Email")
    .fill(`e2e-task-flows-${randomUUID()}@example.test`);
  await page.getByLabel("Password").fill("e2e-very-long-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/onboarding|\/orgs/);
  await page.getByLabel("Organisation name").fill("E2E Task Flows Co");
  await page.getByRole("button", { name: "Create organisation" }).click();
  await page.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  orgId = page.url().split("/").pop();
  base = `/v1/orgs/${orgId}`;
  accounts = Object.fromEntries(
    (await call(`${base}/accounts`)).body.map((a) => [a.code, a.id]),
  );
  const customer = (
    await call(`${base}/contacts`, { name: "Side Customer", isCustomer: true })
  ).body;

  await page.goto(`${WEB}/orgs/${orgId}/automations/new`);
  await page.getByRole("heading", { name: "New workflow" }).waitFor();
  await page.getByLabel("Workflow name").fill("Invoice sign-off");
  await page
    .getByLabel("Trigger")
    .selectOption({ label: "An invoice is posted" });
  // The default first action is a task: make it escalate.
  const a1 = page.getByRole("group", { name: "Action 1" });
  await a1.getByLabel("Task title").fill("File {{number}}");
  await a1.getByLabel("For").selectOption({ label: "Flow Owner" });
  await a1.getByLabel("Escalate if it is still open").check();
  await a1.getByLabel("Days after it is due").fill("3");
  await a1.getByLabel("Escalate to").selectOption({ label: "Admins" });

  await page
    .getByRole("button", { name: "Add a set of tasks side by side" })
    .click();
  const a2 = page.getByRole("group", { name: "Action 2" });
  await a2.getByLabel("Task 1 task title").fill("Check {{number}}");
  await a2.getByLabel("Task 1 for").selectOption({ label: "Flow Owner" });
  await a2
    .getByLabel("Task 2 task title")
    .fill("Confirm delivery for {{number}}");
  await a2.getByLabel("Task 2 for").selectOption({ label: "Flow Owner" });
  await a2
    .getByRole("button", { name: "Add a task for when all are done" })
    .click();
  await a2.getByLabel("After task title").fill("Send {{number}}");
  await a2.getByLabel("After for").selectOption({ label: "Flow Owner" });
  await shot("task-flows-editor");
  await page.getByRole("button", { name: "Create workflow" }).click();
  await page.waitForURL(/\/automations\/[0-9a-f-]{36}$/);
  await page
    .getByText(/escalated to Admins if still open 3 days after it is due/)
    .waitFor();
  await page
    .getByText(
      /At the same time: “Check \{\{number\}\}” for Flow Owner, “Confirm delivery for \{\{number\}\}” for Flow Owner; once all are done, “Send \{\{number\}\}” for Flow Owner/,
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
        { accountId: accounts["4100"], quantity: "1", unitPrice: "1000" },
      ],
    })
  ).body;
  let list = [];
  for (let i = 0; i < 30; i++) {
    list = await tasks();
    if (list.length >= 3) break;
    await page.waitForTimeout(1000);
  }
  assert.deepEqual(
    list.map((t) => t.title).sort(),
    [
      `Check ${inv.number}`,
      `Confirm delivery for ${inv.number}`,
      `File ${inv.number}`,
    ].sort(),
  );

  // The run shows the set.
  const runs = page.getByRole("table", { name: "Runs" });
  await page.reload();
  await runs.getByRole("link", { name: `Invoice ${inv.number}` }).waitFor();
  await runs.getByText("Tasks side by side: done").waitFor();

  // Both done on the tasks page: the task after appears.
  await page.goto(`${WEB}/orgs/${orgId}/tasks`);
  for (const title of [
    `Check ${inv.number}`,
    `Confirm delivery for ${inv.number}`,
  ]) {
    const id = list.find((t) => t.title === title).id;
    assert.equal((await call(`${base}/tasks/${id}/complete`, {})).status, 200);
  }
  await page.reload();
  await page.getByText(`Send ${inv.number}`).waitFor();
  await shot("task-flows-tasks");
  assert.deepEqual(consoleErrors, []);
});
