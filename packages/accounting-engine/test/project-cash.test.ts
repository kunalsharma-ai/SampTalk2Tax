import { describe, expect, it } from "vitest";
import {
  contractorCosts,
  projectCashFlow,
  projectClosureChecks,
  projectClosureIssues,
  projectShare,
} from "../src";

describe("projectShare", () => {
  it("takes the tagged lines with their tax as a share of the document", () => {
    const s = projectShare(
      [
        { projectId: "p", netAmount: "300", taxAmount: "54" },
        { projectId: null, netAmount: "700", taxAmount: "126" },
      ],
      "p",
    );
    expect(s.projectGross.toFixed(2)).toBe("354.00");
    expect(s.share.toFixed(2)).toBe("0.30");
  });
  it("is zero for an empty document", () => {
    expect(projectShare([], "p").share.toFixed()).toBe("0");
  });
});

describe("contractorCosts", () => {
  it("groups subcontracted bills by vendor, largest first", () => {
    const c = contractorCosts([
      {
        vendorId: "a",
        vendorName: "Asha Builders",
        amount: "1000",
        paid: "1000",
      },
      { vendorId: "b", vendorName: "Bala Electric", amount: "5000", paid: "0" },
      {
        vendorId: "a",
        vendorName: "Asha Builders",
        amount: "2500",
        paid: "500",
      },
    ]);
    expect(c.map((x) => x.vendorName)).toEqual([
      "Bala Electric",
      "Asha Builders",
    ]);
    expect(c[1]!.bills).toBe(2);
    expect(c[1]!.amount.toFixed(2)).toBe("3500.00");
    expect(c[1]!.outstanding.toFixed(2)).toBe("2000.00");
  });
});

describe("projectCashFlow", () => {
  it("runs actual cash then expected cash month by month, late cash falling in this month", () => {
    const f = projectCashFlow({
      asOf: "2026-06-15",
      monthsAhead: 2,
      actual: [
        { date: "2026-04-10", direction: "OUT", amount: "4000" },
        { date: "2026-05-20", direction: "IN", amount: "3000" },
      ],
      expected: [
        {
          date: "2026-05-31",
          direction: "IN",
          amount: "2000",
          source: "INVOICE",
        },
        {
          date: "2026-07-05",
          direction: "OUT",
          amount: "1500",
          source: "BILL",
        },
        {
          date: "2026-08-01",
          direction: "IN",
          amount: "5000",
          source: "MILESTONE",
        },
      ],
    });
    expect(f.months.map((m) => m.month)).toEqual([
      "2026-04",
      "2026-05",
      "2026-06",
      "2026-07",
      "2026-08",
    ]);
    expect(f.months[2]!.expectedIn.toFixed(2)).toBe("2000.00");
    expect(f.months.map((m) => m.cumulative.toFixed(0))).toEqual([
      "-4000",
      "-1000",
      "1000",
      "-500",
      "4500",
    ]);
    expect(f.position.toFixed(2)).toBe("-1000.00");
    expect(f.lowest.toFixed(0)).toBe("-4000");
    expect(f.lowestMonth).toBe("2026-04");
  });
  it("shows today's month and the months ahead even with no cash", () => {
    const f = projectCashFlow({
      asOf: "2026-12-01",
      monthsAhead: 1,
      actual: [],
      expected: [],
    });
    expect(f.months.map((m) => m.month)).toEqual(["2026-12", "2027-01"]);
    expect(f.lowestMonth).toBeNull();
  });
});

describe("project closure", () => {
  const none = { count: 0, amount: "0" };
  it("blocks on unbilled work and open orders, and only shows unpaid documents", () => {
    const c = projectClosureChecks({
      unbilledTime: "2500",
      labourNotPosted: "0",
      milestonesNotInvoiced: none,
      draftInvoices: { count: 1, amount: "5000" },
      purchaseOrdersToBill: { count: 2, amount: "800" },
      contractUnrecognised: null,
      unpaidInvoices: { count: 1, amount: "5000" },
      unpaidBills: none,
    });
    expect(c.map((x) => [x.key, x.blocking])).toEqual([
      ["UNBILLED_TIME", true],
      ["DRAFT_INVOICES", true],
      ["OPEN_PURCHASE_ORDERS", true],
      ["UNPAID_INVOICES", false],
    ]);
    expect(c[2]!.detail).toMatch(/^2 purchase orders have/);
    expect(projectClosureIssues(c, null)).toHaveLength(1);
    expect(projectClosureIssues(c, "Customer agreed to waive")).toEqual([]);
  });
  it("closes freely when only unpaid documents are left", () => {
    const c = projectClosureChecks({
      unbilledTime: "0",
      labourNotPosted: "0",
      milestonesNotInvoiced: none,
      draftInvoices: none,
      purchaseOrdersToBill: none,
      contractUnrecognised: "0",
      unpaidInvoices: none,
      unpaidBills: { count: 1, amount: "100" },
    });
    expect(projectClosureIssues(c, "")).toEqual([]);
  });
});
