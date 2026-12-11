import { describe, expect, it } from "vitest";
import { D } from "../src/money";
import { allocateLandedCost, landedCostIssues, landedCostSplit } from "../src/landed-costs";

describe("landed costs", () => {
  const receipts = [
    { key: "a", quantity: "100", value: "40000" },
    { key: "b", quantity: "50", value: "60000" },
  ];
  it("spreads by value or quantity, adding up to the amount", () => {
    expect(allocateLandedCost("5000", receipts, "VALUE", 2).map((s) => s.share.toFixed(2))).toEqual(["2000.00", "3000.00"]);
    expect(allocateLandedCost("100", receipts, "QUANTITY", 2).map((s) => s.share.toFixed(2))).toEqual(["66.67", "33.33"]);
    const odd = allocateLandedCost("10", [{ key: "x", quantity: "1", value: "1" }, { key: "y", quantity: "1", value: "1" }, { key: "z", quantity: "1", value: "1" }], "VALUE", 2);
    expect(odd.reduce((s, x) => s.plus(x.share), new D(0)).toFixed(2)).toBe("10.00");
  });
  it("sends the share of goods already sold to cost of sales", () => {
    const all = landedCostSplit(new D("3000"), "50", "60", 2);
    expect([all.toStock.toFixed(2), all.toCostOfSales.toFixed(2)]).toEqual(["3000.00", "0.00"]);
    const half = landedCostSplit(new D("3000"), "50", "25", 2);
    expect([half.toStock.toFixed(2), half.toCostOfSales.toFixed(2)]).toEqual(["1500.00", "1500.00"]);
    const none = landedCostSplit(new D("3000"), "50", "0", 2);
    expect([none.toStock.toFixed(2), none.toCostOfSales.toFixed(2)]).toEqual(["0.00", "3000.00"]);
  });
  it("checks the input", () => {
    expect(landedCostIssues({ amount: "abc", basis: "WEIGHT", receipts: 0, scale: 2 })).toEqual(["The amount must be a number like 1500 or 1500.50", "Spread it by value or by quantity", "Choose the receipts the cost relates to"]);
    expect(landedCostIssues({ amount: "1.234", basis: "VALUE", receipts: 1, scale: 2 })).toEqual(["The amount has more than 2 decimal places"]);
    expect(landedCostIssues({ amount: "100", basis: "QUANTITY", receipts: 2, scale: 2 })).toEqual([]);
  });
});
