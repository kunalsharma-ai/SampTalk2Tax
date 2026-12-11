import { describe, expect, it } from "vitest";
import {
  applyStockMovement,
  averageUnitCost,
  inventoryValuation,
  replayStock,
  stockItemCodeIssue,
  stockMovementIssues,
  type StockPosition,
} from "../src";

const empty: StockPosition = { onHand: "0", value: "0" };
const after = (
  p: StockPosition,
  m: Parameters<typeof applyStockMovement>[1],
): StockPosition => {
  const r = applyStockMovement(p, m, 2);
  return { onHand: r.after.onHand.toFixed(), value: r.after.value.toFixed(2) };
};

describe("inventory at weighted average cost", () => {
  it("averages receipts at different costs and issues at the average", () => {
    let p = after(empty, { kind: "RECEIPT", quantity: "10", unitCost: "100" });
    p = after(p, { kind: "RECEIPT", quantity: "30", unitCost: "120" });
    expect(p).toEqual({ onHand: "40", value: "4600.00" });
    expect(averageUnitCost(p, 2).toFixed(4)).toBe("115.0000");
    const issue = applyStockMovement(p, { kind: "ISSUE", quantity: "15" }, 2);
    expect(issue.value.toFixed(2)).toBe("-1725.00");
    expect(issue.quantity.toFixed()).toBe("-15");
    expect(issue.after.value.toFixed(2)).toBe("2875.00");
  });

  it("takes out all the value with the last unit, leaving no rounding behind", () => {
    let p = after(empty, { kind: "RECEIPT", quantity: "3", unitCost: "10" });
    p = after(p, { kind: "RECEIPT", quantity: "0", unitCost: "0" });
    p = after(p, { kind: "RECEIPT", quantity: "3", unitCost: "10.01" });
    // 60.03 over 6 units: 10.005 each.
    p = after(p, { kind: "ISSUE", quantity: "1" });
    p = after(p, { kind: "ISSUE", quantity: "2" });
    const last = applyStockMovement(p, { kind: "WRITE_OFF", quantity: "3" }, 2);
    expect(last.after.onHand.isZero()).toBe(true);
    expect(last.after.value.toFixed(2)).toBe("0.00");
  });

  it("adjusts to a stock count: a shortfall at average cost, a surplus at average cost", () => {
    const p = after(empty, { kind: "RECEIPT", quantity: "20", unitCost: "50" });
    const short = applyStockMovement(
      p,
      { kind: "ADJUSTMENT", quantity: "18" },
      2,
    );
    expect([short.quantity.toFixed(), short.value.toFixed(2)]).toEqual([
      "-2",
      "-100.00",
    ]);
    const over = applyStockMovement(
      p,
      { kind: "ADJUSTMENT", quantity: "21.5" },
      2,
    );
    expect([over.quantity.toFixed(), over.value.toFixed(2)]).toEqual([
      "1.5",
      "75.00",
    ]);
  });

  it("values stock found on an empty item at the cost given", () => {
    expect(
      stockMovementIssues(empty, { kind: "ADJUSTMENT", quantity: "4" }, 2),
    ).toEqual([
      "Nothing is on hand to take a cost from: give the unit cost of the stock found",
    ]);
    const found = applyStockMovement(
      empty,
      { kind: "ADJUSTMENT", quantity: "4", unitCost: "12.5" },
      2,
    );
    expect(found.value.toFixed(2)).toBe("50.00");
  });

  it("refuses to take out more than is on hand, a zero quantity and bad numbers", () => {
    const p = { onHand: "5", value: "50" };
    expect(stockMovementIssues(p, { kind: "ISSUE", quantity: "6" }, 2)).toEqual(
      ["Only 5 on hand; you cannot take out 6"],
    );
    expect(
      stockMovementIssues(p, { kind: "WRITE_OFF", quantity: "0" }, 2),
    ).toEqual(["The quantity must be more than zero"]);
    expect(
      stockMovementIssues(
        p,
        { kind: "RECEIPT", quantity: "1.2345", unitCost: "1" },
        2,
      ),
    ).toEqual(["The quantity has more than 3 decimal places"]);
    expect(
      stockMovementIssues(
        p,
        { kind: "RECEIPT", quantity: "-1", unitCost: "1" },
        2,
      ),
    ).toEqual(["The quantity must be a number like 12.5"]);
    expect(
      stockMovementIssues(p, { kind: "ADJUSTMENT", quantity: "5" }, 2),
    ).toEqual(["The count matches the quantity on hand: nothing to adjust"]);
    expect(
      stockMovementIssues(p, { kind: "ADJUSTMENT", quantity: "0" }, 2),
    ).toEqual([]);
  });

  it("replays movements to the stored position", () => {
    expect(
      replayStock([
        { quantity: "10", value: "1000" },
        { quantity: "-4", value: "-400" },
      ]),
    ).toEqual({ onHand: expect.anything(), value: expect.anything() });
    const r = replayStock([
      { quantity: "10", value: "1000" },
      { quantity: "-4", value: "-400" },
    ]);
    expect([r.onHand.toFixed(), r.value.toFixed(2)]).toEqual(["6", "600.00"]);
  });

  it("sets stock value against the ledger by inventory account and flags low stock", () => {
    const v = inventoryValuation(
      [
        {
          id: "a",
          code: "A",
          name: "Bolts",
          inventoryAccountId: "inv",
          onHand: "10",
          value: "100",
          reorderLevel: "10",
        },
        {
          id: "b",
          code: "B",
          name: "Nuts",
          inventoryAccountId: "inv",
          onHand: "5",
          value: "25",
          reorderLevel: null,
        },
      ],
      new Map([
        ["inv", "140"],
        ["raw", "0"],
      ]),
      2,
    );
    expect(v.total).toBe("125.00");
    expect(v.items.map((i) => [i.code, i.averageCost, i.belowReorder])).toEqual(
      [
        ["A", "10.0000", true],
        ["B", "5.0000", false],
      ],
    );
    expect(v.accounts).toEqual([
      {
        accountId: "inv",
        stockValue: "125.00",
        workInProgress: "0.00",
        ledgerBalance: "140.00",
        difference: "15.00",
        agrees: false,
      },
      {
        accountId: "raw",
        stockValue: "0.00",
        workInProgress: "0.00",
        ledgerBalance: "0.00",
        difference: "0.00",
        agrees: true,
      },
    ]);
    expect(v.agrees).toBe(false);
  });

  it("checks item codes", () => {
    expect(stockItemCodeIssue("BOLT-M8/50")).toBeNull();
    expect(stockItemCodeIssue(" ")).toBe("Give the item a code (SKU)");
    expect(stockItemCodeIssue("-x")).toBe(
      "Use letters, digits, dots, dashes, slashes or underscores in the code",
    );
  });
});
