import { describe, expect, it } from "vitest";
import {
  migrationAmount,
  migrationDate,
  migrationGrid,
  migrationPlanHash,
  planMigration,
  readMigrationFile,
  sourceAccounts,
  sourceTaxes,
  suggestAccountMapping,
  suggestContactMapping,
  type MigrationPlanInput,
} from "../src/migration";

const chart = [
  { id: "bank", code: "1120", name: "Bank", isPostable: true, isActive: true },
  {
    id: "ar",
    code: "1200",
    name: "Accounts receivable",
    isPostable: true,
    isActive: true,
  },
  {
    id: "cap",
    code: "3100",
    name: "Share capital",
    isPostable: true,
    isActive: true,
  },
  {
    id: "sales",
    code: "4000",
    name: "Sales",
    isPostable: true,
    isActive: true,
  },
  { id: "rent", code: "6400", name: "Rent", isPostable: true, isActive: true },
  {
    id: "gst",
    code: "2310",
    name: "GST payable",
    isPostable: true,
    isActive: true,
  },
  {
    id: "head",
    code: "6000",
    name: "Operating expenses",
    isPostable: false,
    isActive: true,
  },
];
const base = (over: Partial<MigrationPlanInput>): MigrationPlanInput => ({
  functionalCurrency: "INR",
  scale: 2,
  openingDate: "2026-03-31",
  opening: [],
  transactions: [],
  closing: [],
  accountMap: {},
  taxMap: {},
  taxNames: {},
  contactMap: {},
  accounts: chart,
  controlIds: ["ar"],
  existing: [],
  ...over,
});

describe("reading exports", () => {
  it("reads dates and amounts the way each system writes them", () => {
    expect(migrationDate("2026-04-05", "DMY")).toBe("2026-04-05");
    expect(migrationDate("05/04/2026", "DMY")).toBe("2026-04-05");
    expect(migrationDate("04/05/2026", "MDY")).toBe("2026-04-05");
    expect(migrationDate("5-Apr-26", "DMY")).toBe("2026-04-05");
    expect(migrationDate("Apr 5, 2026", "MDY")).toBe("2026-04-05");
    expect(migrationDate("46117", "DMY")).toBe("2026-04-05");
    expect(migrationDate("31/02/2026", "DMY")).toBeNull();
    expect(migrationAmount("1,25,000.50")!.toFixed()).toBe("125000.5");
    expect(migrationAmount("(2,000.00)")!.toFixed()).toBe("-2000");
    expect(migrationAmount("1,000.00 Cr")!.toFixed()).toBe("-1000");
    expect(migrationAmount("₹ 500 Dr")!.toFixed()).toBe("500");
    expect(migrationAmount("")).toBeNull();
    expect(() => migrationAmount("abc")).toThrow('"abc" is not an amount');
  });

  it("reads a Tally day book, carrying the date and voucher number down", () => {
    const csv = [
      "Day Book",
      "Date,Particulars,Vch Type,Vch No.,Debit Amount,Credit Amount",
      '1-Apr-2026,Rent,Payment,7,"25,000.00",',
      ',HDFC Bank,,,,"25,000.00"',
      '2-Apr-2026,HDFC Bank,Receipt,8,"10,000.00",',
      ',Sales,,,,"10,000.00"',
      'Grand Total,,,,"35,000.00","35,000.00"',
    ].join("\n");
    const r = readMigrationFile("TALLY", "TRANSACTIONS", migrationGrid(csv));
    expect(r.issues).toEqual([]);
    expect(
      r.lines.map((l) => [
        l.row,
        l.date,
        l.entry,
        l.account,
        l.debit,
        l.credit,
      ]),
    ).toEqual([
      [3, "2026-04-01", "7", "Rent", "25000", "0"],
      [4, "2026-04-01", "7", "HDFC Bank", "0", "25000"],
      [5, "2026-04-02", "8", "HDFC Bank", "10000", "0"],
      [6, "2026-04-02", "8", "Sales", "0", "10000"],
    ]);
  });

  it("reads a QuickBooks journal with month-first dates, and reports bad rows", () => {
    const csv = [
      "Date,Num,Name,Memo/Description,Account,Debit,Credit",
      "04/30/2026,J-1,Acme Ltd,April rent,Rent,500,",
      ",,,,Bank,,500",
      "13/30/2026,J-2,,,Rent,1,",
      "05/01/2026,J-3,,,Rent,5,5",
    ].join("\n");
    const r = readMigrationFile(
      "QUICKBOOKS",
      "TRANSACTIONS",
      migrationGrid(csv),
    );
    expect(
      r.lines
        .slice(0, 2)
        .map((l) => [l.date, l.entry, l.contact, l.description, l.account]),
    ).toEqual([
      ["2026-04-30", "J-1", "Acme Ltd", "April rent", "Rent"],
      ["2026-04-30", "J-1", null, null, "Bank"],
    ]);
    expect(r.issues.map((i) => [i.row, i.message])).toEqual([
      [4, '"13/30/2026" is not a date in the order chosen (MDY).'],
      [5, "Both a debit and a credit; split it into two lines."],
    ]);
    expect(
      readMigrationFile("CSV", "OPENING", migrationGrid("Code,Name\n1120,Bank"))
        .issues[0]!.message,
    ).toMatch(/^No amount column/);
  });
});

describe("mapping", () => {
  it("suggests accounts by code then name, never a heading, and keeps choices", () => {
    const src = sourceAccounts([
      {
        lines: readMigrationFile(
          "XERO",
          "OPENING",
          migrationGrid(
            "Account Code,Account,Debit,Credit\n1120,Bank,100,\n,Rent,50,\n999,Operating expenses,,\n7777,Odd,,150",
          ),
        ).lines,
      },
    ]);
    const m = suggestAccountMapping(src, chart, { "7777": "cap" });
    expect(m.map((x) => [x.key, x.accountId, x.how])).toEqual([
      ["1120", "bank", "CODE"],
      ["7777", "cap", "CHOSEN"],
      ["Rent", "rent", "NAME"],
    ]);
    const lines = readMigrationFile(
      "XERO",
      "TRANSACTIONS",
      migrationGrid(
        "Date,Reference,Contact,Account,Debit,Credit,Tax Rate\n2026-04-02,INV-1,acme ltd,Bank,118,,\n2026-04-02,INV-1,New Co,Sales,,100,GST 18%\n2026-04-02,INV-1,,GST payable,,18,",
      ),
    ).lines;
    expect(
      suggestContactMapping(lines, [{ id: "c1", name: "Acme Ltd" }], {}),
    ).toEqual([
      {
        name: "acme ltd",
        lines: 1,
        action: "MATCH",
        contactId: "c1",
        chosen: false,
      },
      {
        name: "New Co",
        lines: 1,
        action: "NONE",
        contactId: null,
        chosen: false,
      },
    ]);
    expect(sourceTaxes(lines, {})).toEqual([
      { code: "GST 18%", lines: 1, mapped: false, taxRateId: null },
    ]);
  });
});

describe("planning a migration", () => {
  const opening = readMigrationFile(
    "CSV",
    "OPENING",
    migrationGrid(
      "Code,Name,Debit,Credit\n1120,Bank,150000,\n1200,Receivables,20000,\n3100,Share capital,,170000",
    ),
  ).lines;
  const tx = readMigrationFile(
    "ZOHO_BOOKS",
    "TRANSACTIONS",
    migrationGrid(
      [
        "Journal Date,Journal Number,Account,Debit,Credit,Tax Name,Currency Code,Exchange Rate,Description",
        "05/04/2026,JN-1,Rent,25000,,,,,April rent",
        "05/04/2026,JN-1,Bank,,25000,,,,",
        "10/04/2026,JN-2,Bank,100,,,USD,83,Export",
        "10/04/2026,JN-2,Sales,,100,GST 0%,USD,83,",
        "12/04/2026,JN-3,Rent,25000,,,,,April rent",
        "12/04/2026,JN-3,Bank,,25000,,,,",
      ].join("\n"),
    ),
  ).lines;
  const closing = readMigrationFile(
    "CSV",
    "CLOSING",
    migrationGrid(
      "Code,Name,Debit,Credit\n1120,Bank,108300,\n6400,Rent,50000,\n4000,Sales,,8300\n3100,Share capital,,170000",
    ),
  ).lines;
  const accountMap = {
    "1120": "bank",
    "1200": "ar",
    "3100": "cap",
    "4000": "sales",
    "6400": "rent",
    Rent: "rent",
    Bank: "bank",
    Sales: "sales",
  };

  it("plans the opening journal and one balanced journal per entry, and reconciles to the closing balances", () => {
    const p = planMigration(
      base({
        opening,
        transactions: tx,
        closing,
        accountMap,
        taxMap: { "GST 0%": null },
      }),
    );
    expect(p.blocking).toEqual([]);
    expect(p.ready).toBe(true);
    expect(p.opening).toMatchObject({
      date: "2026-03-31",
      debit: "170000.00",
      credit: "170000.00",
      difference: "0.00",
      toOpeningEquity: "20000.00",
    });
    expect(p.opening!.lines.map((l) => l.accountId)).toEqual(["bank", "cap"]);
    expect(p.warnings.map((w) => w.message)).toEqual([
      "1200 Accounts receivable is a control account: bring its balance in as open invoices or bills. Until then it sits in Opening balance equity.",
    ]);
    expect(p.entries.map((e) => [e.date, e.reference, e.total])).toEqual([
      ["2026-04-05", "MIG JN-1", "25000.00"],
      ["2026-04-10", "MIG JN-2", "8300.00"],
      ["2026-04-12", "MIG JN-3", "25000.00"],
    ]);
    expect(p.entries[1]!.lines[1]).toMatchObject({
      currency: "USD",
      exchangeRate: "83",
      credit: "100",
      functionalCredit: "8300.00",
      description: "; no tax",
    });
    expect(p.reconciliation!.every((r) => r.difference === "0.00")).toBe(true);
    expect(p.summary).toMatchObject({
      entries: 3,
      lines: 6,
      from: "2026-04-05",
      to: "2026-04-12",
      total: "58300.00",
      byMonth: [{ month: "2026-04", entries: 3, total: "58300.00" }],
      blocking: 0,
    });
    expect(migrationPlanHash(p)).toMatch(/^[0-9a-f]{16}$/);
    expect(migrationPlanHash(p)).toBe(
      migrationPlanHash(
        planMigration(
          base({
            opening,
            transactions: tx,
            closing,
            accountMap,
            taxMap: { "GST 0%": null },
          }),
        ),
      ),
    );
  });

  it("blocks what cannot be posted safely", () => {
    const p = planMigration(
      base({
        opening: opening.slice(0, 2),
        transactions: tx,
        accountMap: { ...accountMap, Rent: "head", Sales: "ar" },
        existing: [
          {
            date: "2026-04-12",
            total: "25000.00",
            reference: "MIG JN-3",
            entryNumber: 41,
          },
        ],
      }),
    );
    expect(p.ready).toBe(false);
    const msgs = p.blocking.map((b) => b.message);
    expect(msgs).toContain(
      "The opening trial balance does not balance: debits and credits differ. Fix the file in the old system.",
    );
    expect(msgs).toContain(
      '"Rent" is mapped to an account that is a heading or inactive.',
    );
    expect(msgs).toContain(
      '1200 Accounts receivable is a control account; only invoices, bills and payments post to it. Map "Sales" to another account, such as a clearing account.',
    );
    expect(
      planMigration(base({ transactions: tx, accountMap })).blocking.map(
        (b) => b.message,
      ),
    ).toEqual([
      'Tax code "GST 0%" is not mapped: choose a tax rate or "No tax".',
    ]);
    const later = planMigration(
      base({
        transactions: tx,
        accountMap,
        taxMap: { "GST 0%": null },
        existing: [
          {
            date: "2026-04-12",
            total: "25000.00",
            reference: "MIG JN-3",
            entryNumber: 41,
          },
        ],
        openingDate: "2026-04-05",
      }),
    );
    expect(later.blocking.map((b) => b.message)).toEqual([
      "Entry JN-1 is dated on or before the opening balances; its amounts are already in them.",
      "Already in the books as JE-41 (same date, total and reference).",
    ]);
    expect(later.duplicates).toEqual([
      { entry: "MIG JN-3", row: 6, of: "JE-41" },
    ]);
  });

  it("checks currencies and balance, and warns about entries in the file twice", () => {
    const csv = [
      "Date,Entry,Account,Debit,Credit,Currency,Exchange rate",
      "2026-04-02,A,Bank,100,,USD,",
      "2026-04-02,A,Sales,,100,USD,",
      "2026-04-03,B,Bank,100,,INR,2",
      "2026-04-03,B,Sales,,100,,",
      "2026-04-04,C,Bank,100,,,",
      "2026-04-04,C,Sales,,90,,",
      "2026-04-05,D,Rent,10,,,",
      "2026-04-05,D,Bank,,10,,",
      "2026-04-05,E,Rent,10,,,",
      "2026-04-05,E,Bank,,10,,",
    ].join("\n");
    const p = planMigration(
      base({
        transactions: readMigrationFile(
          "CSV",
          "TRANSACTIONS",
          migrationGrid(csv),
        ).lines,
        accountMap,
        openingDate: null,
      }),
    );
    expect(p.blocking.map((b) => [b.row, b.message])).toEqual([
      [2, "A USD line needs an exchange rate."],
      [3, "A USD line needs an exchange rate."],
      [4, "A INR line must have an exchange rate of 1."],
      [6, "Entry C on 2026-04-04 does not balance in INR."],
    ]);
    expect(p.warnings.map((w) => [w.row, w.message])).toEqual([
      [
        10,
        "Same date and lines as the entry on row 8. Check it is not in the file twice.",
      ],
    ]);
    expect(p.entries.map((e) => e.reference)).toEqual(["MIG D", "MIG E"]);
  });
});
