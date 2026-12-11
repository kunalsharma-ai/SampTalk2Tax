import { describe, expect, it } from "vitest";
import { procurementSavings } from "../src/procurement-savings";

const l = (
  vendorId: string,
  date: string,
  description: string,
  quantity: string,
  unitPrice: string,
  accountId = "supplies",
) => ({
  billId: `${vendorId}-${date}`,
  vendorId,
  vendorName: vendorId.toUpperCase(),
  date,
  description,
  accountId,
  quantity,
  unitPrice,
});

describe("procurement savings", () => {
  const items = procurementSavings(
    [
      l("acme", "2026-03-01", "A4 paper ream", "10", "300"),
      l("acme", "2026-05-01", "A4 paper reams", "10", "310"),
      l("bharat", "2026-07-01", "Paper A4 ream", "20", "280"),
      l("acme", "2026-09-01", "A4 paper ream", "10", "320"),
      l("chandra", "2026-06-01", "Toner cartridge", "2", "4000"),
      l("chandra", "2026-06-01", "A4 paper ream", "5", "300", "other-account"),
      l("dev", "2026-06-01", "", "1", "1"),
    ],
    "2026-12-11",
  );

  it("groups the same item on the same account and saves on the lowest price", () => {
    expect(items.map((i) => [i.description, i.accountId, i.purchases])).toEqual(
      [
        ["A4 paper ream", "supplies", 4],
        ["Toner cartridge", "supplies", 1],
        ["A4 paper ream", "other-account", 1],
      ],
    );
    const paper = items[0]!;
    expect(paper).toMatchObject({
      quantity: "50",
      spend: "14900.00",
      bestUnitPrice: "280.00",
      bestVendor: "BHARAT",
      saving: "900.00",
    });
    expect(paper.vendors).toEqual([
      {
        vendorId: "bharat",
        vendorName: "BHARAT",
        purchases: 1,
        quantity: "20",
        averageUnitPrice: "280.00",
        lastUnitPrice: "280.00",
        lastDate: "2026-07-01",
      },
      {
        vendorId: "acme",
        vendorName: "ACME",
        purchases: 3,
        quantity: "30",
        averageUnitPrice: "310.00",
        lastUnitPrice: "320.00",
        lastDate: "2026-09-01",
      },
    ]);
    expect(items[1]!.saving).toBe("0.00");
  });

  it("works out the usual gap between purchases and when the next is due", () => {
    expect(items[0]!.repeat).toEqual({
      everyDays: 61,
      nextExpected: "2026-11-01",
      typicalQuantity: "10",
      overdue: true,
    });
    expect(items[1]!.repeat).toBeNull();
  });
});
