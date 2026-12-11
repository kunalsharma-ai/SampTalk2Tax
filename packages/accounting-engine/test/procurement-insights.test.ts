import { describe, expect, it } from "vitest";
import {
  itemSimilarity,
  itemWords,
  possibleDuplicates,
  sameItem,
  suggestVendors,
} from "../src/procurement-insights";

describe("item matching", () => {
  it("compares the describing words, ignoring case, filler and plurals", () => {
    expect([...itemWords("Ergonomic Chairs (set of 10)")]).toEqual([
      "ergonomic",
      "chair",
      "10",
    ]);
    expect(itemSimilarity("Ergonomic chair", "ergonomic chairs")).toBe(1);
    expect(sameItem("Laptop 14 inch", "14 inch laptop for analyst")).toBe(true);
    expect(sameItem("Laptop 14 inch", "Laptop bag")).toBe(false);
    expect(itemSimilarity("", "chair")).toBe(0);
  });
});

describe("possible duplicates", () => {
  const lines = [
    { lineId: "l1", description: "Ergonomic chair", accountId: "furniture" },
  ];
  const rec = (
    o: Partial<Parameters<typeof possibleDuplicates>[1][number]>,
  ) => ({
    kind: "ORDER" as const,
    id: "x",
    reference: "PO-0001",
    date: "2026-12-01",
    status: "ISSUED",
    description: "Ergonomic chairs",
    accountId: "furniture",
    quantity: "10",
    amount: "45000",
    vendor: "Acme",
    ...o,
  });

  it("finds the same item on the same account within the window", () => {
    const r = possibleDuplicates(
      lines,
      [
        rec({}),
        rec({ id: "y", kind: "BILL", reference: "BILL-9", date: "2026-08-01" }),
        rec({ id: "z", accountId: "office" }),
        rec({ id: "w", description: "Standing desk" }),
      ],
      "2026-12-11",
    );
    expect(r.matches.map((m) => [m.id, m.lineId, m.similarity])).toEqual([
      ["x", "l1", 1],
    ]);
    expect(r.summary).toBe(
      "One recent record looks like the same purchase: check it is not bought twice.",
    );
    expect(r.describe(r.matches[0]!)).toBe(
      "purchase order PO-0001 from Acme on 2026-12-01",
    );
  });

  it("says when nothing matches", () => {
    expect(possibleDuplicates(lines, [], "2026-12-11").summary).toBe(
      "Nothing like this was asked for, ordered or billed in the last 90 days.",
    );
  });
});

describe("suggested vendors", () => {
  const lines = [
    { lineId: "chair", description: "Ergonomic chair", accountId: "f" },
    { lineId: "desk", description: "Standing desk", accountId: "f" },
  ];
  const h = (
    vendorId: string,
    description: string,
    unitPrice: string,
    date: string,
  ) => ({
    vendorId,
    vendorName: vendorId.toUpperCase(),
    description,
    unitPrice,
    date,
    accountId: "f",
  });

  it("ranks by items supplied, then lowest last price, then recency", () => {
    const s = suggestVendors(lines, [
      h("acme", "Ergonomic chairs", "4800", "2026-06-01"),
      h("acme", "Ergonomic chair", "4700", "2026-09-01"),
      h("acme", "Standing desk", "9000", "2026-09-01"),
      h("bharat", "ergonomic chair black", "4500", "2026-10-01"),
      h("chandra", "Office printer", "20000", "2026-10-01"),
    ]);
    expect(s.map((v) => v.vendorId)).toEqual(["acme", "bharat"]);
    expect(s[0]).toMatchObject({
      lineIds: ["chair", "desk"],
      lastSupplied: "2026-09-01",
      reasons: [
        "Supplied 2 of the 2 items before",
        "Lowest last price on 1 of them",
        "Last billed on 2026-09-01",
      ],
    });
    expect(s[0]!.lastPrices.find((p) => p.lineId === "chair")!.unitPrice).toBe(
      "4700",
    );
    expect(s[1]).toMatchObject({
      reasons: [
        "Supplied 1 of the 2 items before",
        "Lowest last price",
        "Last billed on 2026-10-01",
      ],
    });
  });

  it("suggests nobody without history", () => {
    expect(suggestVendors(lines, [])).toEqual([]);
  });
});
