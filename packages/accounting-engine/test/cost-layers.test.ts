import { describe, expect, it } from "vitest";
import {
  batchBalances,
  batchNumberIssue,
  costingMethodChangeIssues,
  costLayers,
  drawFromLayers,
  landedCostLayerSplit,
  layersAgree,
} from "../src/cost-layers";
import { D } from "../src/money";

const r1 = {
  id: "r1",
  date: "2026-04-01",
  quantity: "10",
  value: "1000.00",
  batch: "LOT-A",
};
const r2 = {
  id: "r2",
  date: "2026-04-05",
  quantity: "10",
  value: "1200.00",
  batch: "LOT-B",
};

describe("cost layers", () => {
  it("issues FIFO from the oldest layer, crossing into the next", () => {
    const layers = costLayers([r1, r2]);
    const d = drawFromLayers(layers, "12", 2, { method: "FIFO" });
    expect(d.issues).toEqual([]);
    expect(d.draws).toEqual([
      { layerId: "r1", quantity: "10", value: "1000.00" },
      { layerId: "r2", quantity: "2", value: "240.00" },
    ]);
    expect(d.value.toFixed(2)).toBe("1240.00");
    const after = costLayers([
      r1,
      r2,
      {
        id: "i1",
        date: "2026-04-06",
        quantity: "-12",
        value: "-1240.00",
        draws: d.draws,
      },
    ]);
    expect(
      after.map((l) => [l.id, l.quantity.toFixed(), l.value.toFixed(2)]),
    ).toEqual([["r2", "8", "960.00"]]);
    expect(layersAgree(after, { onHand: "8", value: "960.00" })).toBe(true);
  });

  it("issues a named batch at its own cost and refuses more than the batch holds", () => {
    const layers = costLayers([r1, r2]);
    const d = drawFromLayers(layers, "3", 2, {
      method: "BATCH",
      batch: "LOT-B",
    });
    expect(d.value.toFixed(2)).toBe("360.00");
    expect(
      drawFromLayers(layers, "11", 2, { method: "BATCH", batch: "LOT-A" })
        .issues,
    ).toEqual(["Only 10 left in batch LOT-A; you cannot take out 11"]);
    expect(batchBalances(layers, 2)).toEqual([
      {
        batch: "LOT-A",
        quantity: "10",
        value: "1000.00",
        unitCost: "100.0000",
      },
      {
        batch: "LOT-B",
        quantity: "10",
        value: "1200.00",
        unitCost: "120.0000",
      },
    ]);
  });

  it("empties a layer with all its value, so no rounding is left", () => {
    const layers = costLayers([
      { id: "r", date: "2026-04-01", quantity: "3", value: "100.00" },
    ]);
    const a = drawFromLayers(layers, "1", 2, { method: "FIFO" });
    expect(a.value.toFixed(2)).toBe("33.33");
    const after = costLayers([
      { id: "r", date: "2026-04-01", quantity: "3", value: "100.00" },
      {
        id: "i",
        date: "2026-04-02",
        quantity: "-1",
        value: "-33.33",
        draws: a.draws,
      },
    ]);
    expect(
      drawFromLayers(after, "2", 2, { method: "FIFO" }).value.toFixed(2),
    ).toBe("66.67");
  });

  it("adds landed costs to the receipt's layer and opens layers for returns", () => {
    const layers = costLayers([
      r1,
      {
        id: "lc",
        date: "2026-04-02",
        quantity: "0",
        value: "50.00",
        addsTo: "r1",
      },
      {
        id: "cr",
        date: "2026-04-03",
        quantity: "2",
        value: "210.00",
        batch: "LOT-A",
      },
    ]);
    expect(
      layers.map((l) => [l.id, l.quantity.toFixed(), l.value.toFixed(2)]),
    ).toEqual([
      ["r1", "10", "1050.00"],
      ["cr", "2", "210.00"],
    ]);
    expect(
      drawFromLayers(layers, "4", 2, {
        method: "LAYER",
        layerId: "r1",
      }).value.toFixed(2),
    ).toBe("420.00");
    expect(
      drawFromLayers(layers, "11", 2, { method: "LAYER", layerId: "r1" })
        .issues,
    ).toEqual(["Only 10 left of that receipt; you cannot take out 11"]);
  });

  it("keeps the landed cost share of goods already gone out of stock", () => {
    const s = landedCostLayerSplit(
      new D("100"),
      { received: new D(10), quantity: new D(4) },
      2,
    );
    expect([s.toStock.toFixed(2), s.toCostOfSales.toFixed(2)]).toEqual([
      "40.00",
      "60.00",
    ]);
    expect(
      landedCostLayerSplit(new D("100"), null, 2).toCostOfSales.toFixed(2),
    ).toBe("100.00");
  });

  it("checks batch numbers and method changes", () => {
    expect(batchNumberIssue("")).toBe("Give the batch (lot) number");
    expect(batchNumberIssue("LOT 1")).toBe(
      "Use letters, digits, dots, dashes, slashes or underscores in the batch number",
    );
    expect(batchNumberIssue("2026/04-A")).toBeNull();
    expect(costingMethodChangeIssues("AVERAGE", "FIFO", "5")).toEqual([
      "Change the costing method only while nothing is on hand: issue or count out the stock first",
    ]);
    expect(costingMethodChangeIssues("AVERAGE", "FIFO", "0")).toEqual([]);
    expect(costingMethodChangeIssues("AVERAGE", "LIFO", "0")).toEqual([
      "Choose average, FIFO, batch or standard costing",
    ]);
  });
});
