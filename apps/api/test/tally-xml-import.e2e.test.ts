import { fiscalYearForDate } from "@talk2tax/accounting-engine";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  bootApp,
  createOrg,
  Ctx,
  registerUser,
  TestUser,
  today,
} from "./helpers";

/**
 * Tally-compatible imports (INTG-015) against the real API and database: Tally's own XML exports
 * (UTF-16, as Tally writes them) staged in a data migration. Ledger masters give the opening
 * balances, vouchers give journals, cancelled and optional vouchers are left out and listed, and
 * what is previewed is what is posted. A broken file is refused in words.
 */
const T = today();
const monthStart = (back: number) => {
  const d = new Date(`${T.slice(0, 7)}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - back);
  return d.toISOString().slice(0, 10);
};
const M1 = monthStart(1);
const OPEN = new Date(Date.parse(`${M1}T00:00:00Z`) - 86_400_000)
  .toISOString()
  .slice(0, 10);
const tallyDate = (iso: string) => iso.replace(/-/g, "");
const D5 = `${M1.slice(0, 8)}05`;
const D6 = `${M1.slice(0, 8)}06`;
let ctx: Ctx;
let owner: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
let mid: string;
const R = () => `${org.base}/migrations`;
const utf16 = (text: string) =>
  Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(text, "utf16le")]);
const upload = (kind: string, fileName: string, body: Buffer) =>
  ctx
    .http()
    .post(`${R()}/${mid}/files`)
    .query({ kind, fileName })
    .set(owner.auth)
    .set("Content-Type", "application/octet-stream")
    .send(body);
const envelope = (messages: string) =>
  `<ENVELOPE><HEADER><TALLYREQUEST>Import Data</TALLYREQUEST></HEADER><BODY><IMPORTDATA><REQUESTDATA>${messages}</REQUESTDATA></IMPORTDATA></BODY></ENVELOPE>`;

const MASTERS = envelope(
  [
    '<TALLYMESSAGE><LEDGER NAME="HDFC Bank"><PARENT>Bank Accounts</PARENT><OPENINGBALANCE>-80000.00</OPENINGBALANCE></LEDGER></TALLYMESSAGE>',
    '<TALLYMESSAGE><LEDGER NAME="Share Capital"><PARENT>Capital Account</PARENT><OPENINGBALANCE>80000.00</OPENINGBALANCE></LEDGER></TALLYMESSAGE>',
    '<TALLYMESSAGE><LEDGER NAME="Rent"><PARENT>Indirect Expenses</PARENT></LEDGER></TALLYMESSAGE>',
  ].join(""),
);
const DAY_BOOK = envelope(
  [
    `<TALLYMESSAGE><VOUCHER VCHTYPE="Payment" ACTION="Create"><DATE>${tallyDate(D5)}</DATE><VOUCHERNUMBER>1</VOUCHERNUMBER><NARRATION>Office rent &amp; maintenance</NARRATION>`,
    "<ALLLEDGERENTRIES.LIST><LEDGERNAME>Rent</LEDGERNAME><AMOUNT>-12000.00</AMOUNT></ALLLEDGERENTRIES.LIST>",
    "<ALLLEDGERENTRIES.LIST><LEDGERNAME>HDFC Bank</LEDGERNAME><AMOUNT>12000.00</AMOUNT></ALLLEDGERENTRIES.LIST></VOUCHER></TALLYMESSAGE>",
    `<TALLYMESSAGE><VOUCHER VCHTYPE="Payment"><DATE>${tallyDate(D6)}</DATE><VOUCHERNUMBER>2</VOUCHERNUMBER><ISCANCELLED>Yes</ISCANCELLED></VOUCHER></TALLYMESSAGE>`,
  ].join(""),
);

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, "Tally Owner");
  org = await createOrg(ctx, owner, { name: "Tally XML Traders" });
  for (const fy of new Set([OPEN, M1, T].map((d) => fiscalYearForDate(d, 4))))
    await ctx
      .http()
      .post(`${org.base}/periods/fiscal-years`)
      .set(owner.auth)
      .send({ fiscalYear: fy });
});
afterAll(async () => {
  await ctx?.app.close();
});

describe("Tally XML imports", () => {
  it("reads Tally's XML exports into a migration and posts what was previewed", async () => {
    mid = (
      await ctx
        .http()
        .post(R())
        .set(owner.auth)
        .send({ name: "From Tally XML", source: "TALLY" })
        .expect(201)
    ).body.id;

    const broken = await upload(
      "OPENING",
      "masters.xml",
      utf16(MASTERS.slice(0, 60)),
    ).expect(422);
    expect(broken.body.message).toMatch(/^The Tally file could not be read: /);

    await upload("OPENING", "Master.xml", utf16(MASTERS)).expect(201);
    let g = (
      await upload("TRANSACTIONS", "DayBook.xml", utf16(DAY_BOOK)).expect(201)
    ).body;
    const files = Object.fromEntries(
      g.files.map(
        (f: {
          kind: string;
          format: string;
          lines: number;
          skipped: string[];
        }) => [f.kind, [f.format, f.lines, f.skipped]],
      ),
    );
    expect(files).toEqual({
      OPENING: ["TALLY_XML", 2, ["1 ledger with no opening balance"]],
      TRANSACTIONS: ["TALLY_XML", 2, ["Payment 2: cancelled"]],
    });

    g = (
      await ctx
        .http()
        .put(`${R()}/${mid}/mapping`)
        .set(owner.auth)
        .send({
          accounts: [{ key: "HDFC Bank", accountId: org.acc["1120"] }],
          openingDate: OPEN,
        })
        .expect(200)
    ).body;
    expect(g.preview.blocking).toEqual([]);
    expect(g.preview.opening).toMatchObject({
      date: OPEN,
      debit: "80000.00",
      credit: "80000.00",
    });
    expect(
      g.preview.entries.map(
        (e: { date: string; reference: string; total: string }) => [
          e.date,
          e.reference,
          e.total,
        ],
      ),
    ).toEqual([[D5, "MIG Payment 1", "12000.00"]]);

    const c = (
      await ctx
        .http()
        .post(`${R()}/${mid}/commit`)
        .set(owner.auth)
        .send({ planHash: g.preview.planHash })
        .expect(200)
    ).body;
    expect(c).toMatchObject({ status: "COMMITTED" });
    expect(c).toMatchObject({ posted: { entries: 1 } });
    expect(c.committed.journalIds).toHaveLength(1);
    expect(c.committed.openingJournalId).toBeTruthy();
    const j = (
      await ctx
        .http()
        .get(`${org.base}/journals/${c.committed.journalIds[0]}`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(j).toMatchObject({ reference: "MIG Payment 1", status: "POSTED" });
  });
});
