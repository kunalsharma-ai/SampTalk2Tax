import { describe, expect, it } from "vitest";
import {
  compareQuotations,
  requisitionDeciderIssue,
  requisitionEstimate,
  requisitionIssues,
  requisitionRefusal,
  type QuoteForComparison,
} from "../src";

const T = "2026-12-01";
const lines = [
  { id: "chairs", quantity: "10" },
  { id: "desks", quantity: "4" },
];
const quote = (
  id: string,
  prices: Record<string, string>,
  o: Partial<QuoteForComparison> = {},
): QuoteForComparison => ({
  id,
  vendorId: `v-${id}`,
  vendorName: id,
  receivedOn: T,
  validUntil: "2026-12-31",
  leadTimeDays: 7,
  prices,
  ...o,
});

describe("purchase requisitions", () => {
  it("checks the content of a requisition", () => {
    expect(
      requisitionIssues(
        {
          title: "Office chairs",
          neededBy: "2026-12-20",
          lines: [
            {
              description: "Chair",
              quantity: "10",
              estimatedUnitPrice: "4500",
              accountId: "a",
            },
          ],
        },
        T,
      ),
    ).toEqual([]);
    expect(
      requisitionIssues(
        {
          title: " ",
          neededBy: "2026-11-01",
          lines: [
            {
              description: "",
              quantity: "0",
              estimatedUnitPrice: "4,500",
              accountId: "",
            },
          ],
        },
        T,
      ),
    ).toEqual([
      "Say what is being bought",
      "The date it is needed by has passed",
      "Line 1: describe the item or service",
      "Line 1: give a quantity above zero, up to three decimals",
      "Line 1: give an estimated unit price like 250.00",
      "Line 1: choose the account it will be charged to",
    ]);
  });

  it("estimates line by line and in all", () => {
    const e = requisitionEstimate(
      [
        { quantity: "10", estimatedUnitPrice: "4500" },
        { quantity: "2.5", estimatedUnitPrice: "99.99" },
      ],
      2,
    );
    expect(e.lines.map((x) => x.toFixed(2))).toEqual(["45000.00", "249.98"]);
    expect(e.total.toFixed(2)).toBe("45249.98");
  });

  it("moves through its statuses and keeps the asker from approving", () => {
    expect(requisitionRefusal("DRAFT", "SUBMIT")).toBeNull();
    expect(requisitionRefusal("SUBMITTED", "EDIT")).toBe(
      "This requisition is waiting for approval",
    );
    expect(requisitionRefusal("ORDERED", "CANCEL")).toBe(
      "This requisition is already ordered",
    );
    expect(requisitionRefusal("APPROVED", "AWARD")).toBeNull();
    expect(requisitionDeciderIssue("u1", "u1")).toBe(
      "Someone other than the person who asked must approve or reject it",
    );
    expect(requisitionDeciderIssue("u1", "u2")).toBeNull();
  });
});

describe("quotation comparison", () => {
  it("recommends the lowest complete, valid quote that arrives in time, with reasons", () => {
    const c = compareQuotations(
      lines,
      "60000",
      "2026-12-15",
      [
        quote("Acme", { chairs: "4400", desks: "4000" }),
        quote(
          "Bharat",
          { chairs: "4200", desks: "3900" },
          { leadTimeDays: 30 },
        ),
        quote("Chandra", { chairs: "4300" }),
        quote("Delta", { chairs: "4450", desks: "4100" }),
      ],
      T,
      2,
    );
    expect(c.quotes.map((q) => [q.vendorName, q.total, q.rank])).toEqual([
      ["Acme", "60000.00", 1],
      ["Delta", "60900.00", 2],
      ["Bharat", "57600.00", 3],
      ["Chandra", "43000.00", 4],
    ]);
    expect(c.quotes.find((q) => q.vendorName === "Chandra")).toMatchObject({
      complete: false,
      missingLines: ["desks"],
      versusEstimatePercent: null,
    });
    expect(c.quotes.find((q) => q.vendorName === "Bharat")?.onTime).toBe(false);
    expect(c.recommendedId).toBe("Acme");
    expect(c.reasons).toEqual([
      "Acme is the lowest complete, valid quote that arrives in time",
      "900.00 less than Delta",
    ]);
    expect(c.bestByLine).toEqual([
      { lineId: "chairs", unitPrice: "4200", vendorName: "Bharat" },
      { lineId: "desks", unitPrice: "3900", vendorName: "Bharat" },
    ]);
    expect(c.quotes[0].versusEstimatePercent).toBe("0.0");
  });

  it("recommends nothing when no quote is complete and valid, and warns about few quotes and a high price", () => {
    const none = compareQuotations(
      lines,
      "60000",
      "2026-12-31",
      [
        quote("Acme", { chairs: "4400" }),
        quote(
          "Delta",
          { chairs: "1", desks: "1" },
          { validUntil: "2026-11-30" },
        ),
      ],
      T,
      2,
    );
    expect(none.recommendedId).toBeNull();
    expect(none.reasons).toEqual([
      "No quote prices every line and is still valid: ask for complete or renewed quotes",
    ]);
    const dear = compareQuotations(
      lines,
      "50000",
      "2026-12-31",
      [quote("Acme", { chairs: "4400", desks: "4000" })],
      T,
      2,
    );
    expect(dear.recommendedId).toBe("Acme");
    expect(dear.reasons).toEqual([
      "Acme is the only complete, valid quote",
      "20.0% above the estimate: check the budget before ordering",
      "Only 1 quote: three are usual for a fair comparison",
    ]);
    expect(compareQuotations(lines, "1", T, [], T, 2).reasons).toEqual([
      "No quotes recorded yet",
    ]);
  });
});
