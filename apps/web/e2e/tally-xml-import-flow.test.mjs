/**
 * Browser end-to-end test for Tally-compatible imports (INTG-015): an owner adds Tally's own XML
 * exports (UTF-16, as Tally writes them) to a data migration: ledger masters as the opening trial
 * balance and the Day Book as transactions. The files read as Tally XML, a cancelled voucher is
 * listed as left out, and once the bank is mapped the preview is ready to post.
 * Real Next.js app → real API → real MongoDB.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { chromium } from "playwright";

const WEB = process.env.WEB_URL ?? "http://localhost:3000";
let browser, page;
const consoleErrors = [];
const T = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
const fyOf = (iso) =>
  Number(iso.slice(5, 7)) >= 4
    ? Number(iso.slice(0, 4)) + 1
    : Number(iso.slice(0, 4));
const monthStart = (back) => {
  const d = new Date(`${T.slice(0, 7)}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - back);
  return d.toISOString().slice(0, 10);
};
const utf16 = (text) =>
  Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(text, "utf16le")]);
const envelope = (messages) =>
  `<ENVELOPE><HEADER><TALLYREQUEST>Import Data</TALLYREQUEST></HEADER><BODY><IMPORTDATA><REQUESTDATA>${messages}</REQUESTDATA></IMPORTDATA></BODY></ENVELOPE>`;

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

before(async () => {
  browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on(
    "console",
    (m) => m.type() === "error" && consoleErrors.push(m.text()),
  );
});
after(async () => browser?.close());

test("Tally's XML exports are staged in a migration and previewed", async () => {
  await page.goto(`${WEB}/register`);
  await page.getByLabel("Full name").fill("Tara Tally");
  await page
    .getByLabel("Email")
    .fill(`e2e-tally-xml-${randomUUID()}@example.test`);
  await page.getByLabel("Password").fill("e2e-very-long-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/onboarding|\/orgs/);
  await page.getByLabel("Organisation name").fill("E2E Tally XML Co");
  await page.getByRole("button", { name: "Create organisation" }).click();
  await page.waitForURL(/\/orgs\/[0-9a-f-]{36}$/);
  const orgId = page.url().split("/orgs/")[1];
  const M1 = monthStart(1);
  const OPEN = new Date(Date.parse(`${M1}T00:00:00Z`) - 86_400_000)
    .toISOString()
    .slice(0, 10);
  const D5 = `${M1.slice(0, 8)}05`;
  for (const fy of new Set([OPEN, M1, T].map(fyOf)))
    await call(`/v1/orgs/${orgId}/periods/fiscal-years`, { fiscalYear: fy });
  const created = await call(`/v1/orgs/${orgId}/migrations`, {
    name: "Books from Tally XML",
    source: "TALLY",
  });
  assert.equal(created.status, 201);
  consoleErrors.length = 0;

  await page.goto(`${WEB}/orgs/${orgId}/migrations/${created.body.id}`);
  await page.getByRole("heading", { name: "Books from Tally XML" }).waitFor();
  const files = page.getByRole("table", { name: "Source files" });
  await page.getByLabel("Opening trial balance file").setInputFiles({
    name: "Master.xml",
    mimeType: "text/xml",
    buffer: utf16(
      envelope(
        '<TALLYMESSAGE><LEDGER NAME="HDFC Bank"><OPENINGBALANCE>-50000.00</OPENINGBALANCE></LEDGER></TALLYMESSAGE>' +
          '<TALLYMESSAGE><LEDGER NAME="Share Capital"><OPENINGBALANCE>50000.00</OPENINGBALANCE></LEDGER></TALLYMESSAGE>',
      ),
    ),
  });
  const opening = files.getByRole("row").filter({ hasText: "Master.xml" });
  await opening.getByText("Tally XML").waitFor();
  await page.getByLabel("Transactions file").setInputFiles({
    name: "DayBook.xml",
    mimeType: "text/xml",
    buffer: utf16(
      envelope(
        `<TALLYMESSAGE><VOUCHER VCHTYPE="Payment"><DATE>${D5.replace(/-/g, "")}</DATE><VOUCHERNUMBER>1</VOUCHERNUMBER><NARRATION>Office rent</NARRATION>` +
          "<ALLLEDGERENTRIES.LIST><LEDGERNAME>Rent</LEDGERNAME><AMOUNT>-9000.00</AMOUNT></ALLLEDGERENTRIES.LIST>" +
          "<ALLLEDGERENTRIES.LIST><LEDGERNAME>HDFC Bank</LEDGERNAME><AMOUNT>9000.00</AMOUNT></ALLLEDGERENTRIES.LIST></VOUCHER></TALLYMESSAGE>" +
          `<TALLYMESSAGE><VOUCHER VCHTYPE="Payment"><DATE>${D5.replace(/-/g, "")}</DATE><VOUCHERNUMBER>2</VOUCHERNUMBER><ISCANCELLED>Yes</ISCANCELLED></VOUCHER></TALLYMESSAGE>`,
      ),
    ),
  });
  const day = files.getByRole("row").filter({ hasText: "DayBook.xml" });
  await day.getByText("Tally XML").waitFor();
  await day.getByText("Left out: Payment 2: cancelled").waitFor();

  // Map the bank and set the opening date through the API, then the preview shows the voucher.
  assert.equal(
    (
      await call(
        `/v1/orgs/${orgId}/migrations/${created.body.id}/mapping`,
        {
          accounts: [
            {
              key: "HDFC Bank",
              accountId: (await call(`/v1/orgs/${orgId}/accounts`)).body.find(
                (a) => a.code === "1120",
              ).id,
            },
          ],
          openingDate: OPEN,
        },
        "PUT",
      )
    ).status,
    200,
  );
  await page.reload();
  await page.getByText("MIG Payment 1").first().waitFor();
  assert.equal(
    await page.getByRole("button", { name: "Post the migration" }).isDisabled(),
    false,
  );
  assert.deepEqual(consoleErrors, []);
});
