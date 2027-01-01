/**
 * Browser end-to-end test for AI-assisted recovery (RECOV-001): an owner with a recovery plan asks
 * for a written brief, sees the summary, the next steps linked to the plan's actions and the risks,
 * sees a part that quoted an invented figure left out, then changes an action and sees the brief
 * marked out of date. The AI is a scripted stand-in. Real Next.js app → real API → real MongoDB.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import { startAnthropicStandIn } from "../../../test-support/anthropic-stand-in.mjs";

const WEB = process.env.WEB_URL ?? "http://localhost:3000";
const STAND_IN_PORT = +(process.env.ANTHROPIC_STAND_IN_PORT ?? 4555);
let browser, page, standIn;
const consoleErrors = [];
const shift = (month, by) => {
  const m = +month.slice(5, 7) - 1 + by;
  const y = +month.slice(0, 4) + Math.floor(m / 12);
  return `${y}-${String((((m % 12) + 12) % 12) + 1).padStart(2, "0")}`;
};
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
  standIn = await startAnthropicStandIn(STAND_IN_PORT);
  browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.on(
    "console",
    (m) => m.type() === "error" && consoleErrors.push(m.text()),
  );
});
after(async () => {
  await browser?.close();
  await standIn?.close();
});

test("an owner reads an AI-written brief on a recovery plan, checked against its figures", async () => {
  await page.goto(`${WEB}/register`);
  await page.getByLabel("Full name").fill("Bina Brief");
  await page
    .getByLabel("Email")
    .fill(`e2e-recovery-brief-${randomUUID()}@example.test`);
  await page.getByLabel("Password").fill("e2e-very-long-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/onboarding|\/orgs/);
  await page.getByLabel("Organisation name").fill("E2E Recovery Brief Co");
  await page.getByRole("button", { name: "Create organisation" }).click();
  await page.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const orgUrl = page.url();
  const base = `/v1/orgs/${orgUrl.split("/").pop()}`;
  const accounts = Object.fromEntries(
    (await call(`${base}/accounts`)).body.map((a) => [a.code, a.id]),
  );
  const now = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 7);
  const last = shift(now, -1);
  const have = new Set(
    (await call(`${base}/periods`)).body.map((p) => p.fiscalYear),
  );
  for (const m of [last, now]) {
    const fy = +m.slice(0, 4) + (+m.slice(5, 7) >= 4 ? 1 : 0);
    if (!have.has(fy))
      (assert.equal(
        (await call(`${base}/periods/fiscal-years`, { fiscalYear: fy })).status,
        201,
      ),
        have.add(fy));
  }
  const acme = (
    await call(`${base}/contacts`, { name: "Acme Retail", isCustomer: true })
  ).body.id;
  assert.equal(
    (
      await call(`${base}/sales/documents`, {
        kind: "INVOICE",
        contactId: acme,
        issueDate: `${last}-01`,
        dueDate: `${last}-10`,
        post: true,
        lines: [
          {
            accountId: accounts["4100"],
            quantity: "1",
            unitPrice: "300000.00",
          },
        ],
      })
    ).status,
    201,
  );
  const post = async (debit, credit, amount) =>
    assert.equal(
      (
        await call(`${base}/journals`, {
          date: `${last}-15`,
          post: true,
          memo: "Setup",
          lines: [
            { accountId: accounts[debit], debit: amount },
            { accountId: accounts[credit], credit: amount },
          ],
        })
      ).status,
      201,
    );
  await post("1120", "3100", "500000.00");
  await post("6100", "1120", "300000.00");
  await post("6500", "1120", "20000.00");
  const plan = await call(`${base}/recovery/plans`, {
    name: "Keep the lights on",
    baselineMonths: 3,
    horizonMonths: 12,
  });
  assert.equal(plan.status, 201);
  const planId = plan.body.id;
  const action = (
    await call(`${base}/recovery/plans/${planId}/actions`, {
      optionKey: "COLLECT_OVERDUE",
    })
  ).body.id;
  assert.equal(
    (
      await call(`${base}/recovery/plans/${planId}/actions`, {
        optionKey: "CUT_6500",
      })
    ).status,
    201,
  );
  assert.equal(
    (await call(`${base}/copilot/settings`, { enabled: true }, "PUT")).status,
    200,
  );

  await page.goto(`${orgUrl}/planning/recovery/${planId}`);
  const card = page.getByLabel("Written recovery brief");
  await card
    .getByText("No brief yet. Ask for one when the plan has its actions.")
    .waitFor();

  let facts = "";
  standIn.accept = (body) => body.tool_choice?.name === "write_recovery_brief";
  standIn.script.push((body) => {
    facts =
      typeof body.system === "string"
        ? body.system
        : JSON.stringify(body.system);
    const closing =
      /With no action: cash at the end INR (-?[\d.]+)/.exec(facts)?.[1] ??
      "missing";
    return {
      content: [
        {
          type: "tool_use",
          id: "tu_brief_1",
          name: "write_recovery_brief",
          input: {
            summary: `With no action, cash ends the year at INR ${closing}.`,
            steps: [
              {
                text: "Chase Acme Retail for the overdue invoice this week.",
                actionId: "A1",
              },
              {
                text: "Sell the delivery van for INR 8800000.",
                optionKey: "CUT_6500",
              },
            ],
            risks: ["Acme Retail may pay late again."],
          },
        },
      ],
      stop_reason: "tool_use",
    };
  });
  await card.getByRole("button", { name: "Write a brief" }).click();
  await card
    .getByText("Chase Acme Retail for the overdue invoice this week.")
    .waitFor();
  assert.match(facts, /\[action A1\]/);
  assert.doesNotMatch(facts, new RegExp(action));
  const closing = /With no action: cash at the end INR (-?[\d.]+)/.exec(
    facts,
  )?.[1];
  await card
    .getByText(`With no action, cash ends the year at INR ${closing}.`)
    .waitFor();
  assert.match(
    await card.getByRole("list", { name: "Next steps" }).innerText(),
    /\(action: Chase overdue invoices\)/,
  );
  assert.equal(await card.getByText("Sell the delivery van").count(), 0);
  await card
    .getByText(/Left out: Step 2 quoted numbers not in the plan \(8800000\)/)
    .waitFor();
  await card.getByText("Acme Retail may pay late again.").waitFor();
  assert.equal(
    await card.getByRole("button", { name: "Write a new brief" }).count(),
    1,
  );

  // Changing an action marks the brief out of date.
  await page
    .getByRole("list", { name: "Plan actions" })
    .getByRole("listitem")
    .first()
    .getByLabel("Status")
    .selectOption("IN_PROGRESS");
  await card
    .getByText("The plan has changed since this brief was written.", {
      exact: false,
    })
    .waitFor();

  assert.deepEqual(consoleErrors, []);
});
