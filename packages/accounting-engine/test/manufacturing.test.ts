import { describe, expect, it } from "vitest";
import {
  bomIssues,
  bomRollup,
  completionIssues,
  completionValue,
  componentRequirement,
  usageVariances,
  wipPosition,
} from "../src/manufacturing";

const bom = {
  itemId: "table",
  outputQuantity: "10",
  components: [
    { itemId: "wood", quantity: "20", scrapPercent: "5" },
    { itemId: "screws", quantity: "80" },
  ],
  conversion: [
    { label: "Labour", accountId: "wages", amount: "500" },
    { label: "Overhead", accountId: "oh", amount: "250" },
  ],
};

describe("bills of materials", () => {
  it("checks a bill in plain words", () => {
    expect(bomIssues(bom)).toEqual([]);
    expect(
      bomIssues({
        itemId: "table",
        outputQuantity: "0",
        components: [
          { itemId: "table", quantity: "1" },
          { itemId: "wood", quantity: "0", scrapPercent: "120" },
        ],
        conversion: [{ label: "", accountId: "", amount: "x" }],
      }),
    ).toEqual([
      "Say how many units one batch makes, such as 100",
      "Component 1: an item cannot be made from itself",
      "Component 2: give a quantity above zero",
      "Component 2: scrap is a percentage from 0 to 100",
      "Conversion cost 1: name it, such as Labour",
      "Conversion cost 1: choose the account it is absorbed from",
      "Conversion cost 1: give an amount per batch above zero",
    ]);
  });

  it("scales components to the quantity with scrap", () => {
    expect(componentRequirement(bom, bom.components[0], "25").toFixed()).toBe(
      "52.5",
    );
    expect(componentRequirement(bom, bom.components[1], "25").toFixed()).toBe(
      "200",
    );
  });

  it("rolls up the expected cost", () => {
    const r = bomRollup(bom, { wood: "12.5", screws: "0.4" }, "10", 2);
    // wood 21 × 12.5 = 262.5; screws 80 × 0.4 = 32; conversion 750
    expect(r.material.toFixed(2)).toBe("294.50");
    expect(r.conversion.toFixed(2)).toBe("750.00");
    expect(r.unitCost.toFixed()).toBe("104.45");
    expect(r.unknown).toEqual([]);
    expect(
      bomRollup(bom, { wood: "12.5", screws: null }, "10", 2).unknown,
    ).toEqual(["screws"]);
  });
});

describe("work in progress", () => {
  const events = [
    { kind: "ISSUE" as const, itemId: "wood", quantity: "21", value: "262.50" },
    {
      kind: "ISSUE" as const,
      itemId: "screws",
      quantity: "90",
      value: "36.00",
    },
    { kind: "CONVERSION" as const, value: "750.00" },
  ];

  it("builds up and finishes in proportion, the last completion taking the rest", () => {
    let p = wipPosition(events);
    expect(p.balance.toFixed(2)).toBe("1048.50");
    const first = completionValue(p, "10", "4", false, 2);
    expect(first.toFixed(2)).toBe("419.40");
    p = wipPosition([
      ...events,
      {
        kind: "COMPLETION",
        itemId: "table",
        quantity: "4",
        value: first.toFixed(2),
      },
    ]);
    expect(completionValue(p, "10", "5", true, 2).toFixed(2)).toBe("629.10");
    expect(completionValue(p, "10", "6", false, 2).toFixed(2)).toBe("629.10");
    p = wipPosition([
      ...events,
      { kind: "COMPLETION", itemId: "table", quantity: "4", value: "419.40" },
      { kind: "CLOSE", value: "629.10" },
    ]);
    expect(p.balance.toFixed(2)).toBe("0.00");
  });

  it("measures usage against what the bill allows", () => {
    const p = wipPosition([
      ...events,
      { kind: "COMPLETION", itemId: "table", quantity: "10", value: "1048.50" },
    ]);
    const v = usageVariances(bom, p, { wood: "12.5", screws: "0.4" }, 2);
    expect(
      v.map((x) => [
        x.itemId,
        x.allowed.toFixed(),
        x.quantity.toFixed(),
        x.value?.toFixed(2),
      ]),
    ).toEqual([
      ["wood", "21", "0", "0.00"],
      ["screws", "80", "10", "4.00"],
    ]);
  });

  it("refuses finishing without materials or beyond the plan", () => {
    expect(completionIssues(wipPosition([]), "10", "2", false)).toEqual([
      "Issue materials to the order before finishing goods",
    ]);
    const p = wipPosition(events);
    expect(completionIssues(p, "10", "11", false)[0]).toMatch(
      /Only 10 more are planned/,
    );
    expect(completionIssues(p, "10", "11", true)).toEqual([]);
  });
});

describe("valuation with work in progress", () => {
  it("counts work in progress in its inventory account", async () => {
    const { inventoryValuation } = await import("../src/inventory");
    const v = inventoryValuation(
      [
        {
          id: "t",
          code: "T",
          name: "Table",
          inventoryAccountId: "fg",
          onHand: "4",
          value: "419.40",
          reorderLevel: null,
          status: "ACTIVE",
        },
      ],
      new Map([
        ["fg", "419.40"],
        ["wip", "629.10"],
      ]),
      2,
      new Map([["wip", "629.10"]]),
    );
    expect(v.agrees).toBe(true);
    expect(v.accounts.find((a) => a.accountId === "wip")).toMatchObject({
      stockValue: "629.10",
      workInProgress: "629.10",
    });
  });
});
