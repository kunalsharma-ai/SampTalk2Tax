/**
 * Browser end-to-end test for the AI workforce (AGENT-042..051, AGENT-055..059): an owner with
 * an overdue customer writes a request in their own words, it is routed to the accounts
 * receivable agent and run in the background, the task page shows the finding, a low-risk
 * follow-up waiting at level 1 and a high-risk credit-hold decision; the owner approves the
 * follow-up and reads the history. Real Next.js app → real API → real MongoDB.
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
const addDays = (iso, n) =>
  new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000)
    .toISOString()
    .slice(0, 10);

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
const must = async (p) => {
  const r = await p;
  assert.ok(r.status < 300, JSON.stringify(r));
  return r.body;
};

before(async () => {
  browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on(
    "console",
    (m) => m.type() === "error" && consoleErrors.push(m.text()),
  );
});
after(async () => browser?.close());

test("a request goes to the right agent, runs in the background and its proposal is approved", async () => {
  await page.goto(`${WEB}/register`);
  await page.getByLabel("Full name").fill("Asha Agentwatch");
  await page
    .getByLabel("Email")
    .fill(`e2e-workforce-${randomUUID()}@example.test`);
  await page.getByLabel("Password").fill("e2e-very-long-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/onboarding|\/orgs/);
  await page.getByLabel("Organisation name").fill("E2E Workforce Co");
  await page.getByRole("button", { name: "Create organisation" }).click();
  await page.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const base = page.url();
  const orgId = base.split("/orgs/")[1];
  const B = `/v1/orgs/${orgId}`;
  const [y, m] = T.split("-").map(Number);
  await call(`${B}/periods/fiscal-years`, {
    fiscalYear: (m >= 4 ? y + 1 : y) - 1,
  });
  const accounts = (await call(`${B}/accounts`)).body;
  const acc = (code) =>
    (accounts.accounts ?? accounts).find((a) => a.code === code).id;
  const contact = (name) =>
    must(
      call(`${B}/contacts`, {
        name,
        isCustomer: true,
        email: `ap@${name.split(" ")[0].toLowerCase()}.test`,
      }),
    );
  const invoice = (contactId, issueDate, amount) =>
    must(
      call(`${B}/sales/documents`, {
        kind: "INVOICE",
        contactId,
        issueDate,
        dueDate: addDays(issueDate, 30),
        post: true,
        lines: [{ accountId: acc("4100"), quantity: "1", unitPrice: amount }],
      }),
    );
  // Payment history the late-payment predictions learn from, then one customer far overdue.
  const elm = await contact("Elm Stores");
  for (let k = 0; k < 3; k++) {
    const issued = addDays(T, -200 - k * 30);
    const inv = await invoice(elm.id, issued, "1000.00");
    await must(
      call(`${B}/sales/payments`, {
        contactId: elm.id,
        date: addDays(issued, 70),
        bankAccountId: acc("1120"),
        amount: "1000.00",
        allocations: [{ documentId: inv.id, amount: "1000.00" }],
      }),
    );
  }
  const kaveri = await contact("Kaveri Textiles");
  await invoice(kaveri.id, addDays(T, -110), "75000.00");

  await page.goto(`${base}/ai-workforce`);
  const give = page.getByRole("region", { name: "Give an agent a task" });
  await give
    .getByLabel("What should be checked?")
    .fill("Which overdue customers should we call first?");
  await give.getByRole("button", { name: "Give it the task" }).click();
  await page.waitForURL(/\/ai-workforce\/[0-9a-f-]{36}$/);
  await page
    .getByText('routed there because the request mentions "overdue"', {
      exact: false,
    })
    .waitFor();

  const found = page.getByRole("region", { name: "What the agent found" });
  await found.waitFor({ timeout: 30_000 });
  assert.match(await found.innerText(), /Kaveri Textiles[\s\S]*75000\.00/);
  const proposals = page.getByRole("region", {
    name: "What the agent proposes",
  });
  const follow = proposals
    .locator("tbody tr")
    .filter({ hasText: "Create a follow-up task" });
  const hold = proposals
    .locator("tbody tr")
    .filter({ hasText: "Decide on a credit hold for Kaveri Textiles" });
  assert.match(
    await follow.innerText(),
    /Level 1: the agent drafts recommendations for a person to approve[\s\S]*Waiting for a person/,
  );
  assert.match(
    await hold.innerText(),
    /High risk[\s\S]*High-risk actions always need a person/,
  );
  if (SHOTS)
    await page.screenshot({
      path: `${SHOTS}/ai-workforce-task.png`,
      fullPage: true,
    });

  await follow.getByRole("button", { name: /^Approve:/ }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Note (optional)").fill("Please call them this week");
  await dialog.getByRole("button", { name: "Approve" }).click();
  await dialog.waitFor({ state: "detached" });
  await follow.getByText("Task created for accountants").waitFor();
  assert.match(await follow.innerText(), /Done[\s\S]*Asha Agentwatch/);
  const history = page.getByRole("region", { name: "Task history" });
  await history.getByText(/Asha Agentwatch: Approved/).waitFor();

  await page.getByRole("link", { name: "All tasks" }).click();
  await page.waitForURL(/\/ai-workforce$/);
  const tasks = page.getByRole("region", { name: "Agent tasks" });
  await tasks.getByText("Done", { exact: true }).waitFor();
  assert.match(
    await tasks.innerText(),
    /AT-0001[\s\S]*Accounts receivable agent[\s\S]*Done/,
  );
  assert.match(
    await page.getByRole("region", { name: "Agents and levels" }).innerText(),
    /Accounts receivable agent[\s\S]*Level 1/,
  );
  if (SHOTS)
    await page.screenshot({
      path: `${SHOTS}/ai-workforce.png`,
      fullPage: true,
    });
  assert.deepEqual(consoleErrors, []);
});
