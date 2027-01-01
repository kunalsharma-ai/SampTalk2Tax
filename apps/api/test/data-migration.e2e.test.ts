import { fiscalYearForDate } from "@talk2tax/accounting-engine";
import { crc32 } from "node:zlib";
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
 * Data migration (MIGR-001..020) against the real API and database: a Tally trial balance, day
 * book and closing balances staged, mapped and previewed; a commit that only posts what was
 * previewed (opening balances plus one journal per voucher, a customer created); an Excel file
 * from Xero with an entry already brought in, blocked as a duplicate, and its tax code mapped,
 * then discarded; the migration reversed by reversing journals; the audit report; permissions
 * and tenants.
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
const dmy = (iso: string) =>
  `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
const D3 = `${M1.slice(0, 8)}03`;
const D9 = `${M1.slice(0, 8)}09`;
let ctx: Ctx;
let owner: TestUser;
let viewer: TestUser;
let outsider: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
let mid: string;
const R = () => `${org.base}/migrations`;
const upload = (
  id: string,
  kind: string,
  fileName: string,
  body: string | Buffer,
  who = owner,
) =>
  ctx
    .http()
    .post(`${R()}/${id}/files`)
    .query({ kind, fileName })
    .set(who.auth)
    .set("Content-Type", "application/octet-stream")
    .send(Buffer.isBuffer(body) ? body : Buffer.from(body));

/** A one-sheet .xlsx with inline strings and numbers, stored without compression. */
function xlsx(rows: (string | number)[][]): Buffer {
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const col = (i: number) => String.fromCharCode(65 + i);
  const sheet = `<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${rows
    .map(
      (r, ri) =>
        `<row r="${ri + 1}">${r.map((v, ci) => (typeof v === "number" ? `<c r="${col(ci)}${ri + 1}"><v>${v}</v></c>` : v === "" ? "" : `<c r="${col(ci)}${ri + 1}" t="inlineStr"><is><t>${esc(v)}</t></is></c>`)).join("")}</row>`,
    )
    .join("")}</sheetData></worksheet>`;
  const files: [string, string][] = [
    [
      "xl/workbook.xml",
      '<?xml version="1.0"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Journal" sheetId="1" r:id="rId1"/></sheets></workbook>',
    ],
    [
      "xl/_rels/workbook.xml.rels",
      '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
    ],
    ["xl/worksheets/sheet1.xml", sheet],
  ];
  const locals: Buffer[] = [];
  const central: Buffer[] = [];
  let offset = 0;
  for (const [name, text] of files) {
    const data = Buffer.from(text);
    const n = Buffer.from(name);
    const h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50, 0);
    h.writeUInt16LE(20, 4);
    h.writeUInt32LE(crc32(data), 14);
    h.writeUInt32LE(data.length, 18);
    h.writeUInt32LE(data.length, 22);
    h.writeUInt16LE(n.length, 26);
    locals.push(h, n, data);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0);
    c.writeUInt16LE(20, 4);
    c.writeUInt16LE(20, 6);
    c.writeUInt32LE(crc32(data), 16);
    c.writeUInt32LE(data.length, 20);
    c.writeUInt32LE(data.length, 24);
    c.writeUInt16LE(n.length, 28);
    c.writeUInt32LE(offset, 42);
    central.push(c, n);
    offset += 30 + n.length + data.length;
  }
  const dir = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(dir.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, dir, end]);
}
const serial = (iso: string) =>
  Math.round(
    (Date.parse(`${iso}T00:00:00Z`) - Date.UTC(1899, 11, 30)) / 86_400_000,
  );

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, "Migration Owner");
  viewer = await registerUser(ctx, "Migration Viewer");
  outsider = await registerUser(ctx, "Migration Outsider");
  org = await createOrg(ctx, owner, { name: "Moving Books Pvt Ltd" });
  await createOrg(ctx, outsider, { name: "Other Moving Ltd" });
  await ctx
    .http()
    .post(`${org.base}/members`)
    .set(owner.auth)
    .send({ email: viewer.email, role: "VIEWER" })
    .expect(201);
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

type Issue = { file: string; row: number; message: string };

describe("data migration", () => {
  it("stages Tally files, maps them and previews exactly what would be posted", async () => {
    const m = (
      await ctx
        .http()
        .post(R())
        .set(owner.auth)
        .send({ name: "From Tally", source: "TALLY" })
        .expect(201)
    ).body;
    mid = m.id;
    expect(m).toMatchObject({
      name: "From Tally",
      source: "TALLY",
      sourceLabel: "Tally",
      status: "DRAFT",
      dateOrder: "DMY",
      files: [],
    });

    await upload(
      mid,
      "OPENING",
      "trial-balance.csv",
      [
        "Trial Balance",
        "Particulars,Debit,Credit",
        'HDFC Bank,"1,50,000.00",',
        'Sundry Debtors,"20,000.00",',
        'Share Capital,,"1,70,000.00"',
        'Grand Total,"1,70,000.00","1,70,000.00"',
      ].join("\n"),
    ).expect(201);
    await upload(
      mid,
      "TRANSACTIONS",
      "day-book.csv",
      [
        "Date,Particulars,Vch Type,Vch No.,Debit Amount,Credit Amount,Narration",
        `${dmy(D3)},Rent,Payment,7,"25,000.00",,Office rent`,
        ',HDFC Bank,,,,"25,000.00",',
        `${dmy(D9)},HDFC Bank,Receipt,8,"10,000.00",,`,
        ',Sales Accounts,,,,"10,000.00",',
        `bad,Rent,Payment,9,1,,`,
      ].join("\n"),
    ).expect(201);
    await upload(
      mid,
      "CLOSING",
      "closing.csv",
      "Particulars,Debit,Credit\nHDFC Bank,135000,\nRent,25000,\nSales Accounts,,10000\nShare Capital,,170000",
    ).expect(201);
    // A file staged again replaces the earlier one of the same kind.
    let g = (
      await upload(
        mid,
        "TRANSACTIONS",
        "day-book.csv",
        [
          "Date,Particulars,Vch Type,Vch No.,Debit Amount,Credit Amount,Narration,Party",
          `${dmy(D3)},Rent,Payment,7,"25,000.00",,Office rent,`,
          ',HDFC Bank,,,,"25,000.00",,',
          `${dmy(D9)},HDFC Bank,Receipt,8,"10,000.00",,,Acme Traders`,
          ',Sales Accounts,,,,"10,000.00",,Acme Traders',
        ].join("\n"),
      ).expect(201)
    ).body;
    expect(
      g.files.map((f: { kind: string; lines: number; format: string }) => [
        f.kind,
        f.lines,
        f.format,
      ]),
    ).toEqual([
      ["OPENING", 3, "CSV"],
      ["CLOSING", 4, "CSV"],
      ["TRANSACTIONS", 4, "CSV"],
    ]);
    expect(
      g.files.find((f: { kind: string }) => f.kind === "TRANSACTIONS").sha256,
    ).toMatch(/^[0-9a-f]{64}$/);
    const map = Object.fromEntries(
      g.mapping.accounts.map(
        (a: { key: string; accountId: string | null; how: string | null }) => [
          a.key,
          [a.accountId, a.how],
        ],
      ),
    );
    expect(map).toMatchObject({
      Rent: [org.acc["6200"], "NAME"],
      "Share Capital": [org.acc["3100"], "NAME"],
      "HDFC Bank": [null, null],
      "Sales Accounts": [null, null],
    });
    expect(g.mapping.contacts).toEqual([
      {
        name: "Acme Traders",
        lines: 2,
        action: "NONE",
        contactId: null,
        chosen: false,
      },
    ]);
    expect(g.preview.ready).toBe(false);
    expect(g.preview.blocking.map((b: Issue) => b.message)).toEqual(
      expect.arrayContaining([
        '"HDFC Bank" is not mapped to an account.',
        "Choose the date the opening balances are on.",
      ]),
    );

    g = (
      await ctx
        .http()
        .put(`${R()}/${mid}/mapping`)
        .set(owner.auth)
        .send({
          accounts: [
            { key: "HDFC Bank", accountId: org.acc["1120"] },
            { key: "Sales Accounts", accountId: org.acc["4100"] },
            { key: "Sundry Debtors", accountId: org.acc["1200"] },
          ],
          contacts: [{ name: "Acme Traders", action: "CREATE_CUSTOMER" }],
          openingDate: OPEN,
        })
        .expect(200)
    ).body;
    expect(g.preview.blocking).toEqual([]);
    expect(g.preview.ready).toBe(true);
    expect(g.preview.warnings.map((w: Issue) => w.message)).toEqual([
      "1200 Accounts Receivable is a control account: bring its balance in as open invoices or bills. Until then it sits in Opening balance equity.",
    ]);
    expect(g.preview.opening).toMatchObject({
      date: OPEN,
      debit: "170000.00",
      credit: "170000.00",
      toOpeningEquity: "20000.00",
    });
    expect(
      g.preview.entries.map(
        (e: { date: string; reference: string; total: string }) => [
          e.date,
          e.reference,
          e.total,
        ],
      ),
    ).toEqual([
      [D3, "MIG 7", "25000.00"],
      [D9, "MIG 8", "10000.00"],
    ]);
    expect(
      g.preview.reconciliation.every(
        (r: { difference: string }) => r.difference === "0.00",
      ),
    ).toBe(true);
    expect(g.preview.summary).toMatchObject({
      entries: 2,
      lines: 4,
      total: "35000.00",
      contactsToCreate: [{ name: "Acme Traders", as: "CUSTOMER" }],
    });
    expect(g.preview.planHash).toMatch(/^[0-9a-f]{16}$/);

    // Mapping to a heading is refused at the preview, and a bad id at once.
    await ctx
      .http()
      .put(`${R()}/${mid}/mapping`)
      .set(owner.auth)
      .send({
        accounts: [
          { key: "Rent", accountId: "00000000-0000-4000-8000-000000000000" },
        ],
      })
      .expect(422);
  });

  it("posts only what was previewed: the opening balances, one journal per voucher and the new customer", async () => {
    const g = (
      await ctx.http().get(`${R()}/${mid}`).set(owner.auth).expect(200)
    ).body;
    expect(
      (
        await ctx
          .http()
          .post(`${R()}/${mid}/commit`)
          .set(owner.auth)
          .send({ planHash: "0123456789abcdef" })
          .expect(409)
      ).body.error,
    ).toBe("PLAN_CHANGED");
    await ctx
      .http()
      .post(`${R()}/${mid}/commit`)
      .set(viewer.auth)
      .send({ planHash: g.preview.planHash })
      .expect(403);
    const c = (
      await ctx
        .http()
        .post(`${R()}/${mid}/commit`)
        .set(owner.auth)
        .send({ planHash: g.preview.planHash })
        .expect(200)
    ).body;
    expect(c).toMatchObject({
      status: "COMMITTED",
      posted: { entries: 2, contactsCreated: 1 },
      preview: null,
    });
    expect(c.committed.journalIds).toHaveLength(2);

    const opening = (
      await ctx
        .http()
        .get(`${org.base}/opening-balances`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(opening.current).toMatchObject({
      journalId: c.committed.openingJournalId,
      date: OPEN,
      difference: { debit: "20000.00", credit: "0.00" },
    });
    const j = (
      await ctx
        .http()
        .get(`${org.base}/journals/${c.committed.journalIds[0]}`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(j).toMatchObject({
      source: "MIGRATION",
      status: "POSTED",
      date: D3,
      reference: "MIG 7",
      memo: "Migrated: Office rent",
    });
    const contacts = (
      await ctx
        .http()
        .get(`/v1/orgs/${org.orgId}/contacts`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(
      (contacts.contacts ?? contacts).filter(
        (x: { name: string; isCustomer: boolean }) =>
          x.name === "Acme Traders" && x.isCustomer,
      ),
    ).toHaveLength(1);

    // Nothing more can be staged or posted from it.
    await upload(
      mid,
      "CLOSING",
      "again.csv",
      "Particulars,Debit,Credit\nRent,1,",
    ).expect(409);
    expect(
      (
        await ctx
          .http()
          .post(`${R()}/${mid}/commit`)
          .set(owner.auth)
          .send({ planHash: g.preview.planHash })
          .expect(409)
      ).body.error,
    ).toBe("MIGRATION_NOT_DRAFT");
  });

  it("reads an Excel file, blocks an entry already brought in, needs taxes mapped, and discards", async () => {
    const m = (
      await ctx
        .http()
        .post(R())
        .set(owner.auth)
        .send({ name: "From Xero", source: "XERO" })
        .expect(201)
    ).body;
    const book = xlsx([
      ["Journal Report"],
      [
        "Date",
        "Reference",
        "Account Code",
        "Account",
        "Description",
        "Debit",
        "Credit",
        "Tax Rate",
      ],
      [serial(D3), "7", "6200", "Rent", "Office rent", 25000, "", ""],
      [serial(D3), "7", "1120", "Bank", "", "", 25000, ""],
      [serial(D9), "INV-9", "1120", "Bank", "Cash sale", 1180, "", ""],
      [
        serial(D9),
        "INV-9",
        "4100",
        "Sales Revenue",
        "",
        "",
        1000,
        "GST on Income",
      ],
      [serial(D9), "INV-9", "2300", "Output Tax Payable", "", "", 180, ""],
    ]);
    let g = (
      await upload(m.id, "TRANSACTIONS", "journal.xlsx", book).expect(201)
    ).body;
    expect(g.files[0]).toMatchObject({
      kind: "TRANSACTIONS",
      format: "XLSX",
      lines: 5,
      issues: [],
    });
    expect(
      g.mapping.accounts.every((a: { how: string }) => a.how === "CODE"),
    ).toBe(true);
    expect(g.mapping.taxes).toEqual([
      { code: "GST on Income", lines: 1, mapped: false, taxRateId: null },
    ]);
    expect(g.preview.blocking.map((b: Issue) => b.message)).toEqual(
      expect.arrayContaining([
        expect.stringMatching(
          /^Already in the books as JE-\d+ \(same date, total and reference\)\.$/,
        ),
        'Tax code "GST on Income" is not mapped: choose a tax rate or "No tax".',
      ]),
    );
    expect(g.preview.duplicates).toEqual([
      expect.objectContaining({ entry: "MIG 7", row: 3 }),
    ]);
    g = (
      await ctx
        .http()
        .put(`${R()}/${m.id}/mapping`)
        .set(owner.auth)
        .send({ taxes: [{ code: "GST on Income", taxRateId: null }] })
        .expect(200)
    ).body;
    expect(g.mapping.taxes[0]).toMatchObject({ mapped: true, taxRateId: null });
    expect(g.preview.blocking).toHaveLength(1);
    expect(
      g.preview.entries.find(
        (e: { reference: string }) => e.reference === "MIG INV-9",
      ).lines[1].description,
    ).toBe("; no tax");

    // Two changes saved at the same moment both stick: neither overwrites the other.
    const put = (body: Record<string, unknown>) => ctx.http().put(`${R()}/${m.id}/mapping`).set(owner.auth).send(body).expect(200);
    for (const [date, replace] of [["2026-03-31", true], ["2026-02-28", false], ["2026-01-31", true], ["2025-12-31", false]] as const) {
      await Promise.all([put({ openingDate: date }), put({ replaceOpening: replace })]);
      const now = (await ctx.http().get(`${R()}/${m.id}`).set(owner.auth).expect(200)).body;
      expect([now.openingDate, now.replaceOpening]).toEqual([date, replace]);
    }

    // Not a spreadsheet at all.
    expect(
      (
        await upload(
          m.id,
          "OPENING",
          "tb.xlsx",
          Buffer.from([0x50, 0x4b, 0x03, 0x04, 1, 2, 3]),
        ).expect(422)
      ).body.error,
    ).toBe("UNREADABLE_FILE");

    const d = (
      await ctx
        .http()
        .post(`${R()}/${m.id}/discard`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(d).toMatchObject({ status: "DISCARDED", preview: null });
    expect(d.files[0].lines).toBe(0);
    const list = (await ctx.http().get(R()).set(viewer.auth).expect(200)).body
      .migrations;
    expect(
      list.map((x: { name: string; status: string }) => [x.name, x.status]),
    ).toEqual([
      ["From Xero", "DISCARDED"],
      ["From Tally", "COMMITTED"],
    ]);
  });

  it("keeps an audit report, and takes a migration back only by reversing its journals", async () => {
    const r = (
      await ctx.http().get(`${R()}/${mid}/report`).set(viewer.auth).expect(200)
    ).body;
    expect(
      r.files.map((f: { kind: string; fileName: string }) => [
        f.kind,
        f.fileName,
      ]),
    ).toEqual([
      ["OPENING", "trial-balance.csv"],
      ["CLOSING", "closing.csv"],
      ["TRANSACTIONS", "day-book.csv"],
    ]);
    expect(r.mapping.accounts).toEqual(
      expect.arrayContaining([
        {
          source: "HDFC Bank",
          account: "1120 Operating Bank Account",
          how: "CHOSEN",
        },
      ]),
    );
    expect(r.posted).toHaveLength(3);
    expect(r.history.map((h: { action: string }) => h.action)).toEqual([
      "data_migration.created",
      "data_migration.file_added",
      "data_migration.file_added",
      "data_migration.file_added",
      "data_migration.file_added",
      "data_migration.mapped",
      "data_migration.committed",
    ]);
    expect(r.history[0].by).toBe("Migration Owner");
    const csv = await ctx
      .http()
      .get(`${R()}/${mid}/report.csv`)
      .set(owner.auth)
      .expect(200);
    expect(csv.headers["content-type"]).toMatch(/text\/csv/);
    expect(csv.text).toContain("HDFC Bank,1120 Operating Bank Account,CHOSEN");
    expect(csv.text).toMatch(/JE-\d+,/);

    const back = (
      await ctx.http().post(`${R()}/${mid}/reverse`).set(owner.auth).expect(200)
    ).body;
    expect(back.status).toBe("REVERSED");
    const j = (
      await ctx
        .http()
        .get(`${org.base}/journals/${back.committed.journalIds[0]}`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(j.status).toBe("POSTED");
    expect(
      (
        await ctx
          .http()
          .get(`${org.base}/opening-balances`)
          .set(owner.auth)
          .expect(200)
      ).body.current,
    ).toBeNull();
    expect(
      (
        await ctx
          .http()
          .post(`${R()}/${mid}/reverse`)
          .set(owner.auth)
          .expect(409)
      ).body.error,
    ).toBe("MIGRATION_NOT_COMMITTED");
  });

  it("keeps to people with journal access in the organisation", async () => {
    await ctx
      .http()
      .post(R())
      .set(viewer.auth)
      .send({ name: "Nope", source: "CSV" })
      .expect(403);
    const res = await ctx.http().get(R()).set(outsider.auth);
    expect([403, 404]).toContain(res.status);
    await ctx
      .http()
      .post(R())
      .set(owner.auth)
      .send({ name: "Bad", source: "SAGE" })
      .expect(400);
  });
});
