import { describe, expect, it } from "vitest";
import { D } from "../src/money";
import { stockByWarehouse, warehouseTransferIssues, warehouseValues } from "../src/warehouse-stock";

describe("warehouse stock", () => {
  it("adds up movements and transfers by warehouse, leaving out reversed and cancelled ones", () => {
    const held = stockByWarehouse(
      [
        { warehouseId: "a", quantity: "100", reversed: false },
        { warehouseId: null, quantity: "50", reversed: false },
        { warehouseId: "a", quantity: "-20", reversed: false },
        { warehouseId: "b", quantity: "9", reversed: true },
      ],
      [
        { fromWarehouseId: "a", toWarehouseId: "b", quantity: "30", cancelled: false },
        { fromWarehouseId: null, toWarehouseId: "b", quantity: "50", cancelled: false },
        { fromWarehouseId: "a", toWarehouseId: "b", quantity: "5", cancelled: true },
      ],
    );
    expect(Object.fromEntries([...held].map(([k, v]) => [k, v.toFixed()]))).toEqual({ a: "50", b: "80" });
  });

  it("splits the value so the shares add up to the item", () => {
    const rows = warehouseValues({ onHand: "3", value: "100.00" }, new Map([["a", new D(1)], ["b", new D(2)]]), 2);
    expect(rows.map((r) => [r.warehouseId, r.value.toFixed(2)])).toEqual([["a", "33.33"], ["b", "66.67"]]);
  });

  it("checks transfers", () => {
    expect(warehouseTransferIssues({ fromWarehouseId: "a", toWarehouseId: "a", quantity: "1", available: new D(5) })).toEqual(["Choose a different warehouse to move the stock to"]);
    expect(warehouseTransferIssues({ fromWarehouseId: null, toWarehouseId: "a", quantity: "6", available: new D(5) })).toEqual(["Only 5 is held there; you cannot move 6"]);
    expect(warehouseTransferIssues({ fromWarehouseId: "a", toWarehouseId: "b", quantity: "1.2345", available: new D(5) })).toEqual(["The quantity has more than 3 decimal places"]);
    expect(warehouseTransferIssues({ fromWarehouseId: "a", toWarehouseId: "b", quantity: "x", available: new D(5) })).toEqual(["The quantity must be a number like 12.5"]);
    expect(warehouseTransferIssues({ fromWarehouseId: "a", toWarehouseId: "b", quantity: "5", available: new D(5) })).toEqual([]);
  });
});
