import { describe, expect, it } from "vitest";
import {
  duplicateDiscounts,
  expiredPricing,
  incorrectRates,
  leakFindingIssues,
  leakStillClosed,
  leakTotals,
  lowMarginCustomers,
  medianPrice,
  recognitionMismatches,
  sortLeaks,
  uncollectedCharges,
  underpricedContracts,
  unprofitableProjects,
  unrecoveredExpenses,
  type ContractFact,
  type LeakFinding,
  type PricedLine,
} from "../src";

const line = (
  p: Partial<PricedLine> &
    Pick<
      PricedLine,
      "documentId" | "number" | "contactId" | "issueDate" | "unitPrice"
    >,
): PricedLine => ({
  customer: p.contactId === "c1" ? "Asha Traders" : `Customer ${p.contactId}`,
  currency: "INR",
  lineNo: 1,
  description: "Monthly bookkeeping",
  hsnCode: "998222",
  quantity: "1",
  ...p,
});

const opts = { gapPercent: "10", minInvoices: 2, scale: 2 };

describe("revenue intelligence", () => {
  it("every finding names its records and assumptions, and never recovers more than it affects", () => {
    const ok: LeakFinding = {
      category: "INCORRECT_RATE",
      key: "k",
      title: "t",
      detail: "d",
      currency: "INR",
      affected: "100.00",
      recoverable: "100.00",
      confidence: "HIGH",
      sources: [{ kind: "INVOICE", id: "i1", label: "INV-1" }],
      assumptions: ["a"],
    };
    expect(leakFindingIssues(ok)).toEqual([]);
    expect(
      leakFindingIssues({
        ...ok,
        sources: [],
        assumptions: [],
        recoverable: "150.00",
      }),
    ).toEqual([
      "names no source record",
      "states no assumption",
      "recovers more than it affects",
    ]);
  });

  it("median price takes the lower middle", () => {
    expect(medianPrice(["30", "10", "20"])!.toFixed()).toBe("20");
    expect(medianPrice(["40", "10", "30", "20"])!.toFixed()).toBe("20");
    expect(medianPrice([])).toBeNull();
  });

  it("finds a rate billed below the customer's last price, beyond the tolerance", () => {
    const lines = [
      line({
        documentId: "a",
        number: "INV-1",
        contactId: "c1",
        issueDate: "2026-01-05",
        unitPrice: "10000",
      }),
      line({
        documentId: "b",
        number: "INV-2",
        contactId: "c1",
        issueDate: "2026-02-05",
        unitPrice: "9900",
      }),
      line({
        documentId: "c",
        number: "INV-3",
        contactId: "c1",
        issueDate: "2026-03-05",
        unitPrice: "8000",
        quantity: "2",
      }),
      line({
        documentId: "d",
        number: "INV-4",
        contactId: "c2",
        issueDate: "2026-03-05",
        unitPrice: "5000",
      }),
    ];
    const found = incorrectRates(lines, { tolerancePercent: "5", scale: 2 });
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({
      key: "INCORRECT_RATE:c:1",
      affected: "3800.00",
      recoverable: "3800.00",
    });
    expect(found[0]!.sources.map((s) => s.label)).toEqual(["INV-3", "INV-2"]);
    expect(leakFindingIssues(found[0]!)).toEqual([]);
  });

  const contract: ContractFact = {
    id: "k1",
    number: "SC-0001",
    contactId: "c1",
    customer: "Asha Traders",
    status: "ACTIVE",
    currency: "INR",
    startDate: "2025-04-01",
    endDate: null,
    periodsPerYear: 12,
    lines: [
      {
        lineNo: 1,
        description: "Monthly bookkeeping",
        hsnCode: "998222",
        quantity: "1",
        unitPrice: "6000",
      },
    ],
  };
  const market = [
    line({
      documentId: "x",
      number: "INV-10",
      contactId: "c2",
      issueDate: "2026-01-05",
      unitPrice: "10000",
    }),
    line({
      documentId: "y",
      number: "INV-11",
      contactId: "c3",
      issueDate: "2026-01-05",
      unitPrice: "9000",
    }),
    line({
      documentId: "z",
      number: "INV-12",
      contactId: "c4",
      issueDate: "2026-01-05",
      unitPrice: "11000",
    }),
    line({
      documentId: "own",
      number: "INV-13",
      contactId: "c1",
      issueDate: "2026-01-05",
      unitPrice: "1",
    }),
  ];

  it("finds active contracts priced below what other customers pay, for a year", () => {
    const found = underpricedContracts([contract], market, opts);
    expect(found).toHaveLength(1);
    // Median of 9000, 10000, 11000 (the customer's own invoice is left out) = 10000; (10000 − 6000) × 12.
    expect(found[0]).toMatchObject({
      category: "UNDERPRICED_CONTRACT",
      affected: "48000.00",
      confidence: "LOW",
    });
    expect(
      underpricedContracts([{ ...contract, status: "ENDED" }], market, opts),
    ).toEqual([]);
    expect(underpricedContracts([contract], market.slice(0, 1), opts)).toEqual(
      [],
    );
  });

  it("finds invoices after an agreement ended that still charge the agreed price", () => {
    const ended = { ...contract, status: "ENDED", endDate: "2026-01-31" };
    const after = line({
      documentId: "late",
      number: "INV-20",
      contactId: "c1",
      issueDate: "2026-02-10",
      unitPrice: "6000",
    });
    const before = line({
      documentId: "early",
      number: "INV-19",
      contactId: "c1",
      issueDate: "2026-01-10",
      unitPrice: "6000",
    });
    const repriced = line({
      documentId: "new",
      number: "INV-21",
      contactId: "c1",
      issueDate: "2026-03-10",
      unitPrice: "10000",
    });
    const found = expiredPricing(
      [ended],
      [...market, after, before, repriced],
      opts,
    );
    expect(found.map((f) => f.key)).toEqual(["EXPIRED_PRICING:late:1"]);
    expect(found[0]!.affected).toBe("4000.00");
    expect(found[0]!.sources.map((s) => s.kind)).toEqual([
      "SALES_CONTRACT",
      "INVOICE",
    ]);
  });

  it("finds a discount entered twice on an invoice and a discount credit on a discounted invoice", () => {
    const found = duplicateDiscounts(
      [
        {
          id: "i1",
          number: "INV-30",
          kind: "INVOICE",
          contactId: "c1",
          customer: "Asha Traders",
          issueDate: "2026-02-01",
          currency: "INR",
          lines: [
            { lineNo: 1, description: "Consulting", netAmount: "50000" },
            { lineNo: 2, description: "Festive discount", netAmount: "-5000" },
            { lineNo: 3, description: "Festive  Discount", netAmount: "-2500" },
          ],
        },
        {
          id: "cn1",
          number: "CN-5",
          kind: "CREDIT_NOTE",
          contactId: "c1",
          customer: "Asha Traders",
          issueDate: "2026-02-15",
          currency: "INR",
          lines: [
            { lineNo: 1, description: "Volume discount", netAmount: "9000" },
          ],
          appliedTo: [{ invoiceId: "i1", amount: "9000" }],
        },
        {
          id: "cn2",
          number: "CN-6",
          kind: "CREDIT_NOTE",
          contactId: "c1",
          customer: "Asha Traders",
          issueDate: "2026-02-16",
          currency: "INR",
          lines: [
            {
              lineNo: 1,
              description: "Damaged goods returned",
              netAmount: "1000",
            },
          ],
          appliedTo: [{ invoiceId: "i1", amount: "1000" }],
        },
      ],
      2,
    );
    expect(found.map((f) => [f.key, f.affected])).toEqual([
      ["DUPLICATE_DISCOUNT:i1:3", "2500.00"],
      // The credit is 9000 but the invoice gave only 7500 of discount: the smaller is counted.
      ["DUPLICATE_DISCOUNT:cn1:i1", "7500.00"],
    ]);
  });

  it("finds part-paid invoices left open after the customer stopped paying", () => {
    const base = {
      number: "INV-40",
      customer: "Asha Traders",
      issueDate: "2026-01-01",
      currency: "INR",
      total: "100000",
      lastPaymentId: "p1",
    };
    const found = uncollectedCharges(
      [
        {
          ...base,
          id: "a",
          paid: "98000",
          open: "2000",
          lastPaymentDate: "2026-01-20",
        },
        {
          ...base,
          id: "b",
          paid: "50000",
          open: "50000",
          lastPaymentDate: "2026-03-20",
        },
        { ...base, id: "c", paid: "0", open: "100000", lastPaymentDate: null },
      ],
      { asOf: "2026-04-01", quietDays: 60, scale: 2 },
    );
    expect(found.map((f) => [f.key, f.affected, f.confidence])).toEqual([
      ["UNCOLLECTED_CHARGE:a", "2000.00", "MEDIUM"],
    ]);
  });

  it("finds project costs not followed by an invoice to the project", () => {
    const cost = {
      vendor: "Kiran Supplies",
      currency: "INR",
      project: "Website rebuild",
    };
    const found = unrecoveredExpenses(
      [
        {
          ...cost,
          billId: "b1",
          billNumber: "BILL-1",
          date: "2026-01-10",
          projectId: "p1",
          amount: "12000",
        },
        {
          ...cost,
          billId: "b2",
          billNumber: "BILL-2",
          date: "2026-02-10",
          projectId: "p1",
          amount: "3000",
        },
        {
          ...cost,
          billId: "b3",
          billNumber: "BILL-3",
          date: "2026-03-25",
          projectId: "p1",
          amount: "999",
        },
        {
          ...cost,
          billId: "b4",
          billNumber: "BILL-4",
          date: "2026-01-05",
          projectId: "p2",
          amount: "8000",
        },
      ],
      new Map([
        ["p1", "2026-01-31"],
        ["p2", "2026-02-01"],
      ]),
      { asOf: "2026-04-01", graceDays: 30, scale: 2 },
    );
    // b1 was billed on (invoice on 31 Jan), b3 is still within the grace period, p2 was invoiced since.
    expect(found.map((f) => [f.key, f.affected])).toEqual([
      ["UNRECOVERED_EXPENSE:p1:2026-02-10", "3000.00"],
    ]);
    expect(found[0]!.sources.map((s) => s.label)).toEqual([
      "Website rebuild",
      "BILL-2 (Kiran Supplies)",
    ]);
  });

  it("finds customers below the target margin and caps the recoverable value", () => {
    const found = lowMarginCustomers(
      [
        {
          contactId: "c1",
          name: "Asha Traders",
          revenue: "100000",
          cost: "95000",
          trailingRevenue: "60000",
        },
        {
          contactId: "c2",
          name: "Bright Co",
          revenue: "100000",
          cost: "50000",
          trailingRevenue: "100000",
        },
        {
          contactId: "c3",
          name: "No costs",
          revenue: "100000",
          cost: "0",
          trailingRevenue: "100000",
        },
      ],
      { targetPercent: "20", currency: "INR", scale: 2 },
    );
    // 5% margin: 15% short on 100000 = 15000 affected; a year at 60000 × 15% = 9000 recoverable.
    expect(found.map((f) => [f.key, f.affected, f.recoverable])).toEqual([
      ["LOW_MARGIN_CUSTOMER:c1", "15000.00", "9000.00"],
    ]);
  });

  it("counts a time-and-materials project's loss as recoverable, but not a fixed-price contract's", () => {
    const found = unprofitableProjects(
      [
        {
          sheetId: "s1",
          projectId: "p1",
          name: "Audit support",
          kind: "PROJECT",
          status: "OPEN",
          revenue: "40000",
          cost: "50000",
        },
        {
          sheetId: "s2",
          projectId: "p2",
          name: "Fit-out",
          kind: "CONTRACT",
          status: "OPEN",
          revenue: "100000",
          cost: "130000",
        },
        {
          sheetId: "s3",
          projectId: "p3",
          name: "Profitable",
          kind: "JOB",
          status: "OPEN",
          revenue: "100000",
          cost: "10000",
        },
      ],
      { currency: "INR", scale: 2 },
    );
    expect(found.map((f) => [f.key, f.affected, f.recoverable])).toEqual([
      ["UNPROFITABLE_PROJECT:s1", "10000.00", "10000.00"],
      ["UNPROFITABLE_PROJECT:s2", "30000.00", "0.00"],
    ]);
  });

  it("finds recognition schedules on voided invoices, ledger differences and period services taken at once", () => {
    const found = recognitionMismatches({
      currency: "INR",
      scale: 2,
      scheduled: [
        {
          documentId: "i1",
          invoice: "INV-50",
          invoiceStatus: "VOIDED",
          issueDate: "2026-01-01",
          lineNo: 1,
          scheduleId: "s1",
          scheduleRef: "DR-0001",
          scheduleStatus: "ACTIVE",
          deferred: "9000",
        },
        {
          documentId: "i2",
          invoice: "INV-51",
          invoiceStatus: "POSTED",
          issueDate: "2026-01-01",
          lineNo: 1,
          scheduleId: "s2",
          scheduleRef: "DR-0002",
          scheduleStatus: "ACTIVE",
          deferred: "11000",
        },
      ],
      unscheduled: [
        {
          documentId: "i3",
          invoice: "INV-52",
          issueDate: "2026-02-01",
          currency: "INR",
          lineNo: 1,
          description: "Annual maintenance contract",
          net: "24000",
        },
        {
          documentId: "i4",
          invoice: "INV-53",
          issueDate: "2026-02-01",
          currency: "INR",
          lineNo: 1,
          description: "Installation",
          net: "5000",
        },
      ],
      deferredAccount: {
        id: "acc",
        label: "2400 Deferred revenue",
        balance: "25000",
      },
    });
    expect(found.map((f) => [f.key, f.affected, f.recoverable])).toEqual([
      ["RECOGNITION_MISMATCH:void:s1", "9000.00", "0.00"],
      ["RECOGNITION_MISMATCH:balance:acc", "5000.00", "5000.00"],
      ["RECOGNITION_MISMATCH:upfront:i3:1", "24000.00", "0.00"],
    ]);
    for (const f of found) expect(leakFindingIssues(f)).toEqual([]);
  });

  it("totals by currency and category, keeps reviewed findings closed until they grow, and sorts repeatably", () => {
    const f = (
      key: string,
      affected: string,
      recoverable: string,
      currency = "INR",
    ): LeakFinding => ({
      category: key.startsWith("A") ? "UNBILLED_WORK" : "INCORRECT_RATE",
      key,
      title: key,
      detail: "",
      currency,
      affected,
      recoverable,
      confidence: "HIGH",
      sources: [{ kind: "INVOICE", id: key, label: key }],
      assumptions: ["x"],
    });
    const list = [
      f("B1", "10", "5"),
      f("A1", "100", "100"),
      f("A2", "50", "5"),
      f("B2", "1", "1", "USD"),
    ];
    const totals = leakTotals(list, () => 2);
    expect(
      totals.map((t) => [t.currency, t.affected, t.recoverable, t.count]),
    ).toEqual([
      ["INR", "160.00", "110.00", 3],
      ["USD", "1.00", "1.00", 1],
    ]);
    expect(totals[0]!.byCategory.UNBILLED_WORK).toEqual({
      count: 2,
      affected: "150.00",
      recoverable: "105.00",
    });
    expect(sortLeaks([...list]).map((x) => x.key)).toEqual([
      "A1",
      "A2",
      "B1",
      "B2",
    ]);
    expect(
      leakStillClosed(
        { affected: "100" },
        { action: "DISMISS", affected: "100" },
      ),
    ).toBe(true);
    expect(
      leakStillClosed(
        { affected: "120" },
        { action: "RECOVERED", affected: "100" },
      ),
    ).toBe(false);
    expect(
      leakStillClosed(
        { affected: "100" },
        { action: "REOPEN", affected: "100" },
      ),
    ).toBe(false);
    expect(leakStillClosed({ affected: "100" }, null)).toBe(false);
  });
});
