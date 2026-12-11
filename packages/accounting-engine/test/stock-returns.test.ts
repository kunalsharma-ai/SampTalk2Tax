import { describe, expect, it } from "vitest";
import { stockReturnIssues, stockReturnValue } from "../src/stock-returns";

const issue = { kind: "ISSUE", quantity: "-6", unitCost: "1100", reversed: false };
const receipt = { kind: "RECEIPT", quantity: "10", unitCost: "1000", reversed: false };

describe("stock returns", () => {
  it("returns against the right movement, within what is left", () => {
    expect(stockReturnIssues({ kind: "CUSTOMER", source: receipt, returnedSoFar: "0", quantity: "1", onHand: "5" })).toEqual(["A customer return is made against an issue of the stock"]);
    expect(stockReturnIssues({ kind: "CUSTOMER", source: issue, returnedSoFar: "2", quantity: "5", onHand: "5" })).toEqual(["Only 4 of that movement is left to return"]);
    expect(stockReturnIssues({ kind: "CUSTOMER", source: { ...issue, reversed: true }, returnedSoFar: "0", quantity: "1", onHand: "5" })).toEqual(["That movement was reversed; nothing can be returned against it"]);
    expect(stockReturnIssues({ kind: "VENDOR", source: receipt, returnedSoFar: "0", quantity: "9", onHand: "8" })).toEqual(["Only 8 on hand; you cannot send back 9"]);
    expect(stockReturnIssues({ kind: "VENDOR", source: receipt, returnedSoFar: "0", quantity: "0", onHand: "8" })).toEqual(["The quantity must be more than zero"]);
    expect(stockReturnIssues({ kind: "VENDOR", source: receipt, returnedSoFar: "0", quantity: "3", onHand: "8" })).toEqual([]);
  });
  it("values returns at the original cost; the last stock takes all its value", () => {
    const c = stockReturnValue({ kind: "CUSTOMER", quantity: "2", unitCost: "1100", position: { onHand: "9", value: "9900" }, scale: 2 });
    expect([c.quantity, c.stock, c.counter, c.costOfSales].map((d) => d.toFixed(2))).toEqual(["2.00", "2200.00", "2200.00", "0.00"]);
    const v = stockReturnValue({ kind: "VENDOR", quantity: "3", unitCost: "1300", position: { onHand: "11", value: "12100" }, scale: 2 });
    expect([v.quantity, v.stock, v.counter, v.costOfSales].map((d) => d.toFixed(2))).toEqual(["-3.00", "-3900.00", "3900.00", "0.00"]);
    const last = stockReturnValue({ kind: "VENDOR", quantity: "8", unitCost: "1000", position: { onHand: "8", value: "8200" }, scale: 2 });
    expect([last.stock, last.counter, last.costOfSales].map((d) => d.toFixed(2))).toEqual(["-8200.00", "8000.00", "200.00"]);
    const capped = stockReturnValue({ kind: "VENDOR", quantity: "2", unitCost: "5000", position: { onHand: "3", value: "3000" }, scale: 2 });
    expect([capped.stock, capped.counter, capped.costOfSales].map((d) => d.toFixed(2))).toEqual(["-3000.00", "10000.00", "-7000.00"]);
  });
});
