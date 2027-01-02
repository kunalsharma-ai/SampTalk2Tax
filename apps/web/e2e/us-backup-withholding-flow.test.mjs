/**
 * Browser end-to-end test for US backup withholding (TAX-037): a US company with a contractor who
 * never sent a W-9 sees the contractor listed, withholds 24% from the contractor's bill, sees the
 * Form 945 total and 1099 box 4, then records an IRS notice on another vendor's W-9 and sees that
 * vendor listed too. Real Next.js app → real API → real MongoDB.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { chromium } from "playwright";

const WEB = process.env.WEB_URL ?? "http://localhost:3000";
let browser, page;
let consoleErrors = [];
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
const must = async (p) => {
  const r = await p;
  assert.ok(r.status < 300, JSON.stringify(r));
  return r.body;
};

before(async () => {
  browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.on(
    "console",
    (m) => m.type() === "error" && consoleErrors.push(m.text()),
  );
});
after(async () => browser?.close());

test("a US company withholds 24% from a contractor with no W-9", async () => {
  await page.goto(`${WEB}/register`);
  await page.getByLabel("Full name").fill("Bailey Backup");
  await page
    .getByLabel("Email")
    .fill(`e2e-usbackup-${randomUUID()}@example.test`);
  await page.getByLabel("Password").fill("e2e-very-long-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/onboarding|\/orgs/);
  await page.getByLabel("Country").selectOption("US");
  await page.getByLabel("Organisation name").fill("E2E Backup Inc");
  await page.getByRole("button", { name: "Create organisation" }).click();
  await page.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const orgId = page.url().split("/").pop();
  const B = `/v1/orgs/${orgId}`;
  const accounts = Object.fromEntries(
    (await must(call(`${B}/accounts`))).map((a) => [a.code, a.id]),
  );
  const T = (await must(call(`${B}/periods`))).length
    ? await page.evaluate(() => new Date().toISOString().slice(0, 10))
    : null;
  assert.ok(T);
  const vendor = async (name) =>
    (
      await must(
        call(`${B}/contacts`, { name, isVendor: true, countryCode: "US" }),
      )
    ).id;
  const contractor = await vendor("Synthetic Contractor");
  const noticed = await vendor("Synthetic Noticed");
  await must(
    call(
      `${B}/tax/us-reporting/vendors/${contractor}`,
      {
        classification: "INDIVIDUAL",
        tinType: "SSN",
        tinLast4: null,
        w9ReceivedOn: null,
        formKind: "NEC",
      },
      "PUT",
    ),
  );
  const bill = await must(
    call(`${B}/purchases/documents`, {
      kind: "BILL",
      contactId: contractor,
      issueDate: T,
      dueDate: T,
      reference: "SYN-BW-1",
      post: true,
      lines: [
        { accountId: accounts["6400"], quantity: "1", unitPrice: "1250.00" },
      ],
    }),
  );
  await must(
    call(`${B}/purchases/documents`, {
      kind: "BILL",
      contactId: noticed,
      issueDate: T,
      dueDate: T,
      reference: "SYN-BW-2",
      post: true,
      lines: [
        { accountId: accounts["6400"], quantity: "1", unitPrice: "500.00" },
      ],
    }),
  );
  consoleErrors = [];

  await page.goto(`${WEB}/orgs/${orgId}/tax/us-reporting`);
  const card = page.getByRole("region", { name: "Backup withholding" });
  await card
    .getByRole("list", { name: "Vendors to withhold from" })
    .getByText("Synthetic Contractor")
    .waitFor();
  assert.match(
    await card
      .getByRole("list", { name: "Vendors to withhold from" })
      .innerText(),
    /No W-9\s*Synthetic Contractor: No W-9 received/,
  );
  const waiting = card.getByRole("table", {
    name: "Bills waiting for backup withholding",
  });
  assert.match(
    await waiting.innerText(),
    /Synthetic Contractor[\s\S]*\$1,250\.00[\s\S]*\$300\.00/,
  );
  await waiting
    .getByRole("button", { name: `Withhold $300.00 from ${bill.number}` })
    .click();
  await card.getByText("No bills waiting").waitFor();
  assert.match(
    await card
      .getByRole("table", { name: "Backup withholding by payee" })
      .innerText(),
    /Synthetic Contractor\s*\$300\.00/,
  );
  await card
    .getByText("Under $2,500 for the year: the tax can be paid with Form 945.")
    .waitFor();
  const after = await must(call(`${B}/purchases/documents/${bill.id}`));
  assert.equal(after.amountDue, "950.00");

  // An IRS notice arrives for the other vendor: record it on its W-9 details.
  await page
    .getByRole("button", { name: "Add W-9 for Synthetic Noticed" })
    .click();
  const form = page.getByRole("form", { name: "W-9 details" });
  await form.getByLabel("Last 4 digits").fill("2468");
  await form.getByLabel("IRS notice received").fill(T);
  await form.getByRole("button", { name: "Save W-9" }).click();
  await card
    .getByRole("list", { name: "Vendors to withhold from" })
    .getByText("Synthetic Noticed")
    .waitFor();
  await waiting
    .getByRole("button", { name: /Withhold \$120\.00 from/ })
    .waitFor();

  assert.deepEqual(consoleErrors, []);
});
