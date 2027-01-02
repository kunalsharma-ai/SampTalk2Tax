/**
 * Browser end-to-end test for the visual workflow builder (WFLOW-001): the new workflow is drawn
 * as a flow while it is built; clicking a step goes to its settings; an action is dragged before
 * another, moved to the otherwise branch with its button, and a move that would leave nothing to
 * do is refused with the reason. The saved workflow keeps the order and branch, and its page
 * draws the same flow. Real Next.js app → real API → real MongoDB.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { chromium } from "playwright";

const WEB = process.env.WEB_URL ?? "http://localhost:3000";
let browser, page;
const consoleErrors = [];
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

before(async () => {
  browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.on(
    "console",
    (m) => m.type() === "error" && consoleErrors.push(m.text()),
  );
});
after(async () => browser?.close());

test("an owner builds a workflow on the flow: drags, moves between branches, and saves it", async () => {
  await page.goto(`${WEB}/register`);
  await page.getByLabel("Full name").fill("Flow Builder");
  await page
    .getByLabel("Email")
    .fill(`e2e-flow-builder-${randomUUID()}@example.test`);
  await page.getByLabel("Password").fill("e2e-very-long-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/onboarding|\/orgs/);
  await page.getByLabel("Organisation name").fill("E2E Flow Builder Co");
  await page.getByRole("button", { name: "Create organisation" }).click();
  await page.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const orgId = page.url().split("/").pop();

  await page.goto(`${WEB}/orgs/${orgId}/automations/new`);
  await page.getByRole("heading", { name: "New workflow" }).waitFor();
  const flow = page.getByLabel("Flow", { exact: true });
  await page.getByLabel("Workflow name").fill("Big invoices");
  await page
    .getByLabel("Trigger")
    .selectOption({ label: "An invoice is posted" });
  await flow
    .getByRole("button", { name: "Edit An invoice is posted" })
    .waitFor();
  // No conditions yet: one branch that runs every time.
  const every = flow.getByRole("list", { name: "Flow: Every time" });
  await every.getByRole("listitem", { name: "1. Task" }).waitFor();
  assert.equal(
    await flow.getByRole("list", { name: "Flow: Otherwise" }).count(),
    0,
  );

  // A condition adds the branch.
  await page.getByRole("button", { name: "Add a condition" }).click();
  const cond = page.getByRole("group", { name: "Condition 1" });
  await cond.getByLabel("Condition 1 fact").selectOption({ label: "Total" });
  await cond
    .getByLabel("Condition 1 test")
    .selectOption({ label: "is at least" });
  await cond.getByLabel("Condition 1 value").fill("100000");
  await flow
    .getByRole("button", { name: "Edit Only if" })
    .getByText("Total is at least 100000")
    .waitFor();
  const yes = flow.getByRole("list", { name: "Flow: When they hold" });
  const no = flow.getByRole("list", { name: "Flow: Otherwise" });
  await no
    .getByText("Drag an action here to do it when the conditions do not hold")
    .waitFor();

  // Two actions, drawn as they are filled in.
  await page
    .getByRole("group", { name: "Action 1" })
    .getByLabel("Task title")
    .fill("Check {{number}}");
  await page.getByRole("button", { name: "Add a webhook" }).click();
  await page
    .getByRole("group", { name: "Action 2" })
    .getByLabel("Address")
    .fill("https://hooks.example.test/big");
  await yes
    .getByRole("listitem", { name: "1. Task" })
    .getByText("Check {{number}}")
    .waitFor();
  await yes
    .getByRole("listitem", { name: "2. Webhook" })
    .getByText("https://hooks.example.test/big")
    .waitFor();

  // Drag the webhook before the task: the form follows.
  await yes
    .getByRole("listitem", { name: "2. Webhook" })
    .locator('[draggable="true"]')
    .dragTo(yes.locator('[data-drop="THEN:0"]'));
  await yes.getByRole("listitem", { name: "1. Webhook" }).waitFor();
  assert.equal(
    await page
      .getByRole("group", { name: "Action 1" })
      .getByLabel("Address")
      .inputValue(),
    "https://hooks.example.test/big",
  );
  assert.equal(
    await page
      .getByRole("group", { name: "Action 2" })
      .getByLabel("Task title")
      .inputValue(),
    "Check {{number}}",
  );

  // Move the task to the otherwise branch with its button.
  await flow
    .getByRole("button", { name: "Move when they hold action 2 to otherwise" })
    .click();
  await no
    .getByRole("listitem", { name: "1. Task" })
    .getByText("Check {{number}}")
    .waitFor();
  assert.equal(
    await page
      .getByRole("group", { name: "Otherwise action 1" })
      .getByLabel("Task title")
      .inputValue(),
    "Check {{number}}",
  );
  // Moving the last action out of "when they hold" is refused, in words.
  await flow
    .getByRole("button", { name: "Move when they hold action 1 to otherwise" })
    .click();
  await flow
    .getByRole("status")
    .filter({
      hasText: "Keep at least one action for when the conditions hold",
    })
    .waitFor();
  await yes.getByRole("listitem", { name: "1. Webhook" }).waitFor();

  // Clicking a step goes to its settings.
  await flow.getByRole("button", { name: "Edit An invoice is posted" }).click();
  await page.waitForFunction(
    () => document.activeElement?.closest("#wf-trigger") !== null,
  );

  await page.getByRole("button", { name: "Create workflow" }).click();
  await page.waitForURL(/\/automations\/[0-9a-f-]{36}$/);
  const id = page.url().split("/").pop();
  const saved = (await call(`/v1/orgs/${orgId}/workflows/${id}`)).body;
  assert.deepEqual(
    saved.actions.map((a) => a.type),
    ["WEBHOOK"],
  );
  assert.deepEqual(
    saved.otherwise.map((a) => [a.type, a.title]),
    [["CREATE_TASK", "Check {{number}}"]],
  );

  // The workflow's page draws the same flow, read-only.
  const shown = page.getByLabel("Flow", { exact: true });
  await shown
    .getByRole("list", { name: "Flow: When they hold" })
    .getByRole("listitem", { name: "1. Webhook" })
    .waitFor();
  await shown
    .getByRole("list", { name: "Flow: Otherwise" })
    .getByRole("listitem", { name: "1. Task" })
    .waitFor();
  assert.equal(await shown.locator('[draggable="true"]').count(), 0);
  assert.equal(await shown.getByRole("button", { name: /^Move / }).count(), 0);

  assert.deepEqual(consoleErrors, []);
});
