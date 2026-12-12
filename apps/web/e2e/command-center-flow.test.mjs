/**
 * Browser end-to-end test for the CEO dashboard (CMD-001 to CMD-038): headline figures against the
 * period before, a figure explained down to its accounts and postings, and a department filter that
 * every card follows. Real Next.js app, API and MongoDB.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { chromium } from "playwright";

const WEB = process.env.WEB_URL ?? "http://localhost:3000";
const SHOTS = process.env.E2E_SCREENSHOTS;
let browser, owner;
const consoleErrors = [];
const T = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
const monthStart = (iso, back) => {
  const d = new Date(`${iso.slice(0, 7)}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - back);
  return d.toISOString().slice(0, 10);
};
const monthEnd = (iso) => {
  const d = new Date(`${iso.slice(0, 7)}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + 1);
  d.setUTCDate(0);
  return d.toISOString().slice(0, 10);
};
const M = monthStart(T, 1);
const P = monthStart(T, 2);
const day = (m, n) => `${m.slice(0, 8)}${String(n).padStart(2, "0")}`;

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
    await browser.newContext({ viewport: { width: 1440, height: 1000 } })
  ).newPage();
  owner.on(
    "console",
    (m) => m.type() === "error" && consoleErrors.push(m.text()),
  );
});
after(async () => {
  await browser?.close();
});

test("the CEO dashboard compares, explains and filters the figures", async () => {
  await register(
    owner,
    "Cara Chief",
    `e2e-command-center-${randomUUID()}@example.test`,
  );
  await owner.getByLabel("Organisation name").fill("E2E Command Co");
  await owner.getByRole("button", { name: "Create organisation" }).click();
  await owner.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const base = owner.url();
  const B = `/v1/orgs/${base.split("/orgs/")[1]}`;
  const y = Number(T.slice(0, 4));
  for (const fiscalYear of [y - 1, y, y + 1])
    await call(owner, `${B}/periods/fiscal-years`, { fiscalYear });
  const acc = Object.fromEntries(
    (await call(owner, `${B}/accounts`)).body.map((a) => [a.code, a.id]),
  );
  const dim = async (code, name) =>
    (
      await must(
        call(owner, `${B}/dimensions`, { type: "DEPARTMENT", code, name }),
      )
    ).id;
  const sales = await dim("SAL", "Sales team");
  const ops = await dim("OPS", "Operations team");
  const j = (date, lines) =>
    must(
      call(owner, `${B}/journals`, {
        date,
        memo: "CEO test",
        post: true,
        lines,
      }),
    );
  await j(day(P, 10), [
    { accountId: acc["1120"], debit: "100000" },
    { accountId: acc["4100"], credit: "100000", departmentId: sales },
  ]);
  await j(day(M, 5), [
    { accountId: acc["1120"], debit: "80000" },
    { accountId: acc["4100"], credit: "60000", departmentId: sales },
    { accountId: acc["4100"], credit: "20000", departmentId: ops },
  ]);
  await j(day(M, 7), [
    { accountId: acc["6200"], debit: "15000", departmentId: ops },
    { accountId: acc["1120"], credit: "15000" },
  ]);
  consoleErrors.length = 0;

  // The nav leads to the dashboard; a custom period is kept in the address.
  await owner.goto(base);
  await owner.getByRole("link", { name: "CEO dashboard", exact: true }).click();
  await owner
    .getByRole("heading", { name: "CEO dashboard", exact: true })
    .waitFor();
  await owner.goto(`${base}/command-center?from=${M}&to=${monthEnd(M)}`);
  const figures = owner.getByLabel("Key figures");
  const revenue = figures.getByLabel("Total revenue", { exact: true });
  await revenue.getByText("80,000").waitFor();
  assert.match(await revenue.innerText(), /100,000|20,000|20\.0/);
  await owner
    .getByRole("heading", { name: "Revenue, profit and forecast" })
    .waitFor();
  await owner.getByRole("heading", { name: "Department results" }).waitFor();

  // Why revenue fell: the account, the postings, what to look into.
  await owner.getByRole("button", { name: "Explain total revenue" }).click();
  const why = owner.getByLabel("Explanation");
  await why.getByRole("heading", { name: "Why the figure moved" }).waitFor();
  await why
    .getByRole("table", { name: "Contributing factors" })
    .getByText("4100")
    .first()
    .waitFor();
  await why.getByRole("table", { name: "Supporting transactions" }).waitFor();
  assert.ok(
    (await why.getByLabel("What to look into").locator("li").count()) > 0,
  );
  if (SHOTS)
    await owner.screenshot({
      path: `${SHOTS}/command-center-explain.png`,
      fullPage: true,
    });
  await why.getByRole("button", { name: "Close" }).click();

  // Filtering to a department changes every card and the address.
  await owner
    .getByRole("table", { name: "Department results" })
    .getByRole("button", { name: /Sales team/ })
    .click();
  await owner.waitForURL(new RegExp(`departmentId=${sales}`));
  await revenue.getByText("60,000").waitFor();
  await owner.reload();
  await owner
    .getByLabel("Key figures")
    .getByLabel("Total revenue", { exact: true })
    .getByText("60,000")
    .waitFor();
  await owner.getByRole("form", { name: "Ask about these figures" }).waitFor();
  if (SHOTS)
    await owner.screenshot({
      path: `${SHOTS}/command-center.png`,
      fullPage: true,
    });
  assert.deepEqual(consoleErrors, []);
});
