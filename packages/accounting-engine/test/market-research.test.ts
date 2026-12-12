import { describe, expect, it } from "vitest";
import {
  currencyExposure,
  fieldworkIssues,
  researchActuals,
  researchQuote,
  researchQuoteIssues,
  supplierBudgets,
  type ResearchQuoteInput,
} from "../src";

const quote: ResearchQuoteInput = {
  completes: "400",
  incidencePercent: "25",
  lengthMinutes: "15",
  suppliers: [
    { vendorId: "a", completes: "300", costPerComplete: "250" },
    { vendorId: "b", completes: "100", costPerComplete: "400" },
  ],
  incentivePerComplete: "50",
  programming: "15000",
  dataProcessing: "10000",
  otherCosts: "0",
  managementPercent: "10",
  marginPercent: "40",
};

describe("researchQuote", () => {
  it("builds the price bottom-up to the target margin", () => {
    expect(researchQuoteIssues(quote)).toEqual([]);
    const q = researchQuote(quote);
    expect(q.costs.SAMPLE.toFixed(2)).toBe("115000.00");
    expect(q.costs.INCENTIVES.toFixed(2)).toBe("20000.00");
    expect(q.costs.MANAGEMENT.toFixed(2)).toBe("16000.00");
    expect(q.totalCost.toFixed(2)).toBe("176000.00");
    expect(q.price.toFixed(2)).toBe("293333.33");
    expect(q.costPerComplete.toFixed(2)).toBe("440.00");
    expect(q.interviewsNeeded).toBe(1600);
    expect(q.blendedSampleCost.toFixed(2)).toBe("287.50");
  });
  it("refuses suppliers that do not cover the completes and odd numbers", () => {
    expect(researchQuoteIssues({ ...quote, completes: "500" })).toEqual([
      "The suppliers' completes do not cover the completes quoted",
    ]);
    expect(
      researchQuoteIssues({
        ...quote,
        marginPercent: "100",
        incidencePercent: "0",
      }),
    ).toHaveLength(2);
  });
});

describe("researchActuals", () => {
  it("gives cost per interview and per complete against the quote", () => {
    const q = researchQuote(quote);
    const a = researchActuals({
      costs: { SAMPLE: "60000", INCENTIVES: "9000", PROGRAMMING: "15000" },
      otherProjectCost: "6000",
      revenue: "146666.67",
      interviews: "900",
      completes: "200",
      quote: q,
      quotedCompletes: "400",
    });
    expect(a.totalCost.toFixed(2)).toBe("90000.00");
    expect(a.costPerInterview!.toFixed(2)).toBe("100.00");
    expect(a.costPerComplete!.toFixed(2)).toBe("450.00");
    expect(a.completesLeft!.toFixed()).toBe("200");
    expect(a.lines[0]).toMatchObject({ costType: "SAMPLE" });
    expect(a.lines[0]!.variance!.toFixed(2)).toBe("-55000.00");
    expect(a.marginPercent!.toFixed(1)).toBe("38.6");
    expect(a.quotedMarginPercent!.toFixed(1)).toBe("40.0");
  });
});

describe("supplierBudgets", () => {
  it("sets each supplier's budget against completes, bills and payments", () => {
    const rows = supplierBudgets(quote.suppliers, [
      { vendorId: "a", completes: "320", billed: "80000", paid: "50000" },
      { vendorId: "c", completes: "10", billed: "3000", paid: "0" },
    ]);
    expect(rows.map((r) => r.vendorId)).toEqual(["a", "b", "c"]);
    expect(rows[0]!.budget.toFixed(2)).toBe("75000.00");
    expect(rows[0]!.over).toBe(true);
    expect(rows[0]!.outstanding.toFixed(2)).toBe("30000.00");
    expect(rows[0]!.toBill.toFixed(2)).toBe("0.00");
    expect(rows[1]!.remaining.toFixed(2)).toBe("40000.00");
    expect(rows[2]!.budget.toFixed(2)).toBe("0.00");
  });
});

describe("currencyExposure", () => {
  it("values open foreign amounts at booked and current rates", () => {
    const e = currencyExposure(
      [
        {
          currency: "USD",
          direction: "RECEIVABLE",
          open: "1000",
          bookedRate: "83",
        },
        {
          currency: "USD",
          direction: "PAYABLE",
          open: "400",
          bookedRate: "84",
        },
        {
          currency: "GBP",
          direction: "PAYABLE",
          open: "100",
          bookedRate: "105",
        },
      ],
      new Map([["USD", "85"]]),
    );
    expect(e.map((x) => x.currency)).toEqual(["GBP", "USD"]);
    const usd = e[1]!;
    expect(usd.net.toFixed()).toBe("600");
    expect(usd.booked.toFixed(2)).toBe("49400.00");
    expect(usd.current!.toFixed(2)).toBe("51000.00");
    expect(usd.unrealised!.toFixed(2)).toBe("1600.00");
    expect(e[0]!.current).toBeNull();
  });
});

describe("fieldworkIssues", () => {
  it("keeps completes within interviews", () => {
    expect(
      fieldworkIssues(
        { date: "2026-05-01", interviews: "100", completes: "20" },
        "2026-05-02",
      ),
    ).toEqual([]);
    expect(
      fieldworkIssues(
        { date: "2026-05-01", interviews: "10", completes: "20" },
        "2026-05-02",
      ),
    ).toEqual(["Completes cannot be more than the interviews they came from"]);
    expect(
      fieldworkIssues(
        { date: "2026-05-03", interviews: "1", completes: "0" },
        "2026-05-02",
      ),
    ).toHaveLength(1);
  });
});
