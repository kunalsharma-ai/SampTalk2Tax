import { describe, expect, it } from "vitest";
import {
  standardCostIssues,
  standardOutflow,
  standardReceipt,
  standardRevaluation,
  varianceSummary,
} from "../src/standard-costing";

describe("standard costing", () => {
  it("takes receipts in at standard and the difference as variance", () => {
    const adverse = standardReceipt("10", "105", "100", 2);
    expect(
      [adverse.stock, adverse.paid, adverse.variance].map((d) => d.toFixed(2)),
    ).toEqual(["1000.00", "1050.00", "50.00"]);
    const favourable = standardReceipt("4", "92.5", "100", 2);
    expect(favourable.variance.toFixed(2)).toBe("-30.00");
  });

  it("issues at standard and takes all the value with the last stock", () => {
    expect(
      standardOutflow(
        { onHand: "10", value: "1000.00" },
        "3",
        "100",
        2,
      ).toFixed(2),
    ).toBe("300.00");
    expect(
      standardOutflow({ onHand: "3", value: "300.01" }, "3", "100", 2).toFixed(
        2,
      ),
    ).toBe("300.01");
  });

  it("revalues the stock on hand to a new standard", () => {
    const up = standardRevaluation({ onHand: "7", value: "700.00" }, "110", 2);
    expect([up.value.toFixed(2), up.change.toFixed(2)]).toEqual([
      "770.00",
      "70.00",
    ]);
    expect(
      standardRevaluation(
        { onHand: "7", value: "700.00" },
        "95",
        2,
      ).change.toFixed(2),
    ).toBe("-35.00");
  });

  it("checks the standard cost and sums variances", () => {
    expect(standardCostIssues("", 2)).toEqual([
      "Give the standard cost of one unit",
    ]);
    expect(standardCostIssues("0", 2)).toEqual([
      "The standard cost must be more than zero",
    ]);
    expect(standardCostIssues("abc", 2)).toEqual([
      "The standard cost must be a number like 125.50",
    ]);
    expect(standardCostIssues("12.5", 2)).toEqual([]);
    expect(
      varianceSummary(
        [
          { date: "2026-04-01", kind: "RECEIPT", amount: "50" },
          { date: "2026-04-02", kind: "RECEIPT", amount: "-30" },
          { date: "2026-04-03", kind: "REVALUATION", amount: "-70" },
        ],
        2,
      ),
    ).toEqual({ adverse: "50.00", favourable: "100.00", net: "-50.00" });
  });
});
