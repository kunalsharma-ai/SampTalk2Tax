import { describe, expect, it } from "vitest";
import {
  classifyDocument,
  compareVersions,
  datesIn,
  expiryIn,
  expiryState,
  extractClauses,
  extractFields,
  extractObligations,
  gstinCheckCharacter,
  mergeExtraction,
  needsReview,
  searchDocuments,
  summariseDocument,
} from "../src";

const G = `27AAPFU0939F1Z${gstinCheckCharacter("27AAPFU0939F1Z")}`;
const INVOICE = `TAX INVOICE
Invoice No: INV/2026/0042
Invoice date: 05/11/2026
Due date: 05/12/2026
Supplier GSTIN: ${G}
HSN 9983 Taxable value ₹ 50,000.00
CGST 9% ₹ 4,500.00 SGST 9% ₹ 4,500.00
Grand total ₹ 59,000.00`;
const LOAN = `LOAN AGREEMENT
This agreement is made on 1 April 2026 between Lakshmi Bank (the Lender) and Acme Pvt Ltd (the Borrower).
The Lender sanctions a principal of ₹ 10,00,000 at an interest rate of 11% per annum.
The Borrower shall pay an EMI of ₹ 21,742 per month starting 01/05/2026.
Late payment: overdue amounts carry penal interest at 2% per month.
This agreement shall remain in force until 31/03/2031.
Either party may terminate this agreement by 30 days' written notice.
This agreement is governed by the laws of India.`;

describe("document intelligence", () => {
  it("classifies documents from their words", () => {
    expect(classifyDocument(INVOICE)).toMatchObject({ kind: "INVOICE" });
    expect(classifyDocument(INVOICE).confidence).toBeGreaterThanOrEqual(0.8);
    expect(classifyDocument(LOAN).kind).toBe("LOAN_AGREEMENT");
    expect(
      classifyDocument(
        "Payslip for October. Basic 40,000 HRA 16,000 Net pay 52,000",
      ).kind,
    ).toBe("PAYROLL");
    expect(classifyDocument("hello world")).toMatchObject({
      kind: "OTHER",
      confidence: 0.3,
    });
  });

  it("reads dates in several forms", () => {
    expect(
      datesIn(
        "on 05/11/2026, 2026-12-01, 1st April 2026 and March 3, 2027",
      ).map((d) => d.iso),
    ).toEqual(["2026-11-05", "2026-12-01", "2026-04-01", "2027-03-03"]);
    expect(datesIn("11/05/2026", false)[0]!.iso).toBe("2026-11-05");
    expect(datesIn("31/02/2026")).toEqual([]);
  });

  it("extracts and validates invoice fields", () => {
    const f = Object.fromEntries(
      extractFields(INVOICE, { today: "2026-11-20" }).map((x) => [x.key, x]),
    );
    expect(f.gstin).toMatchObject({ value: G, issues: [] });
    expect(f.gstin!.confidence).toBeGreaterThan(0.9);
    expect(f.documentNumber!.value).toBe("INV/2026/0042");
    expect(f.totalAmount).toMatchObject({
      value: "59000.00",
      confidence: 0.88,
    });
    expect(f.currency!.value).toBe("INR");
    expect(f.documentDate!.value).toBe("2026-11-05");
    expect(f.dueDate!.value).toBe("2026-12-05");
    const bad = Object.fromEntries(
      extractFields(
        INVOICE.replace(
          G,
          "27AAPFU0939F1ZX".slice(0, 14) + (G[14] === "A" ? "B" : "A"),
        ),
        {},
      ).map((x) => [x.key, x]),
    );
    expect(bad.gstin!.issues[0]).toMatch(/check character/);
    expect(needsReview({ ...bad.gstin!, status: "SUGGESTED" })).toBe(true);
    const early = Object.fromEntries(
      extractFields(
        "Invoice date: 05/12/2026\nDue date: 01/12/2026\nTotal ₹ 10",
      ).map((x) => [x.key, x]),
    );
    expect(early.dueDate!.issues).toEqual([
      "The due date is before the document date",
    ]);
  });

  it("finds clauses, obligations and expiry in an agreement", () => {
    const types = extractClauses(LOAN).map((c) => c.type);
    expect(types).toEqual(
      expect.arrayContaining([
        "TERMINATION",
        "LATE_PAYMENT",
        "GOVERNING_LAW",
        "NOTICE",
      ]),
    );
    const o = extractObligations(LOAN);
    expect(o.find((x) => x.frequency === "MONTHLY")).toMatchObject({
      amount: "21742",
      currency: "INR",
      dueDate: "2026-05-01",
    });
    expect(
      extractObligations(
        "The Lessee shall pay a rent of Rs. 85,000 per month on the 5th.",
      )[0],
    ).toMatchObject({ amount: "85000", currency: "INR", frequency: "MONTHLY" });
    expect(expiryIn(LOAN)).toMatchObject({
      iso: "2031-03-31",
      confidence: 0.9,
    });
    expect(expiryState("2026-12-10", "2026-12-01")).toEqual({
      state: "EXPIRING",
      daysLeft: 9,
    });
    expect(expiryState("2026-11-30", "2026-12-01").state).toBe("EXPIRED");
    expect(expiryState(null, "2026-12-01").state).toBe("NO_EXPIRY");
  });

  it("summarises with sentences from the document and compares versions", () => {
    const s = summariseDocument(LOAN, 3);
    expect(s).toHaveLength(3);
    for (const x of s)
      expect(LOAN.replace(/\s+/g, " ")).toContain(x.replace(/[.;:]$/, ""));
    const v = compareVersions("a\nb\nc", "a\nc\nd");
    expect(v.lines).toEqual([
      { change: "SAME", text: "a" },
      { change: "REMOVED", text: "b" },
      { change: "SAME", text: "c" },
      { change: "ADDED", text: "d" },
    ]);
    expect([v.added, v.removed]).toEqual([1, 1]);
  });

  it("searches with financial synonyms and ranks title matches higher", () => {
    const docs = [
      {
        id: "1",
        title: "Supplier agreement",
        text: "The supplier shall deliver paper.",
      },
      {
        id: "2",
        title: "Office lease",
        text: "Rent is payable monthly. This contract renews yearly.",
      },
      { id: "3", title: "Bank sanction", text: "Loan facility of 10 lakh." },
    ];
    expect(
      searchDocuments("vendor contract", docs).map((r) => r.doc.id),
    ).toEqual(["1", "2"]);
    expect(searchDocuments("borrowing", docs)[0]!.doc.id).toBe("3");
    expect(searchDocuments("the", docs)).toEqual([]);
  });

  it("never overwrites a confirmed value; keeps a different reading as a conflict", () => {
    const stored = [
      {
        key: "totalAmount" as const,
        value: "59000.00",
        confidence: 0.88,
        source: "x",
        issues: [],
        status: "CONFIRMED" as const,
      },
      {
        key: "dueDate" as const,
        value: "2026-12-05",
        confidence: 0.88,
        source: "x",
        issues: [],
        status: "SUGGESTED" as const,
      },
    ];
    const fresh = [
      {
        key: "totalAmount" as const,
        value: "60000.00",
        confidence: 0.88,
        source: "Grand total ₹ 60,000.00",
        issues: [],
      },
      {
        key: "dueDate" as const,
        value: "2026-12-10",
        confidence: 0.88,
        source: "Due date: 10/12/2026",
        issues: [],
      },
    ];
    const r = mergeExtraction(stored, fresh);
    expect(r.fields.find((f) => f.key === "totalAmount")).toMatchObject({
      value: "59000.00",
      status: "CONFIRMED",
    });
    expect(r.fields.find((f) => f.key === "dueDate")).toMatchObject({
      value: "2026-12-10",
      status: "SUGGESTED",
    });
    expect(r.conflicts).toEqual([
      {
        key: "totalAmount",
        kept: "59000.00",
        read: "60000.00",
        source: "Grand total ₹ 60,000.00",
      },
    ]);
  });
});
