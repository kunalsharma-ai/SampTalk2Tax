import { describe, expect, it } from "vitest";
import {
  budgetAvailability,
  openLineValue,
  requisitionBudgetCheck,
} from "../src/procurement-budget";

describe("budget availability", () => {
  const rows = budgetAvailability([
    {
      accountId: "it",
      budget: "500000",
      actual: "200000",
      ordered: "120000",
      requisitioned: "50000",
    },
    {
      accountId: "travel",
      budget: "100000",
      actual: "60000",
      ordered: "35000",
      requisitioned: "0",
    },
    {
      accountId: "rent",
      budget: "100000",
      actual: "90000",
      ordered: "20000",
      requisitioned: "0",
    },
    {
      accountId: "stock",
      budget: null,
      actual: "0",
      ordered: "80000",
      requisitioned: "0",
    },
  ]);

  it("takes posted spend and commitments off the budget", () => {
    expect(rows[0]).toMatchObject({
      committed: "170000.00",
      available: "130000.00",
      usedPercent: "74.0",
      state: "WITHIN",
    });
    expect(rows[1]).toMatchObject({
      available: "5000.00",
      usedPercent: "95.0",
      state: "NEAR",
    });
    expect(rows[2]).toMatchObject({ available: "-10000.00", state: "OVER" });
    expect(rows[3]).toMatchObject({
      budget: null,
      available: null,
      usedPercent: null,
      committed: "80000.00",
      state: "NO_BUDGET",
    });
  });

  it("a zero budget is over as soon as anything is spent or committed", () => {
    expect(
      budgetAvailability([
        {
          accountId: "x",
          budget: "0",
          actual: "0",
          ordered: "0",
          requisitioned: "0",
        },
      ])[0]!.state,
    ).toBe("WITHIN");
    expect(
      budgetAvailability([
        {
          accountId: "x",
          budget: "0",
          actual: "0",
          ordered: "1",
          requisitioned: "0",
        },
      ])[0]!.state,
    ).toBe("OVER");
  });

  it("values what is still to bill on an order line, net of tax", () => {
    expect(
      openLineValue({ quantity: "10", netAmount: "1000", billed: "4" }).toFixed(
        2,
      ),
    ).toBe("600.00");
    expect(
      openLineValue({ quantity: "3", netAmount: "100", billed: "1" })
        .toDecimalPlaces(2)
        .toFixed(2),
    ).toBe("66.67");
    expect(
      openLineValue({
        quantity: "10",
        netAmount: "1000",
        billed: "12",
      }).toFixed(2),
    ).toBe("0.00");
    expect(
      openLineValue({ quantity: "0", netAmount: "0", billed: "0" }).toFixed(2),
    ).toBe("0.00");
  });
});

describe("requisition budget check", () => {
  const avail = budgetAvailability([
    {
      accountId: "it",
      budget: "500000",
      actual: "200000",
      ordered: "120000",
      requisitioned: "50000",
    },
    {
      accountId: "travel",
      budget: "100000",
      actual: "60000",
      ordered: "35000",
      requisitioned: "0",
    },
  ]);

  it("fits when every budgeted account has room, grouping lines by account", () => {
    const c = requisitionBudgetCheck(
      2027,
      [
        { accountId: "it", amount: "60000" },
        { accountId: "it", amount: "40000" },
      ],
      avail,
    );
    expect(c.overBudget).toBe(false);
    expect(c.lines).toEqual([
      {
        accountId: "it",
        requested: "100000.00",
        availableBefore: "130000.00",
        availableAfter: "30000.00",
        state: "NEAR",
        overBy: null,
      },
    ]);
    expect(c.summary).toBe("Fits the FY2027 budget.");
  });

  it("flags an account it takes over budget, and by how much", () => {
    const c = requisitionBudgetCheck(
      2027,
      [
        { accountId: "travel", amount: "8000" },
        { accountId: "stock", amount: "1000" },
      ],
      avail,
    );
    expect(c.overBudget).toBe(true);
    expect(c.lines[0]).toMatchObject({
      state: "OVER",
      availableAfter: "-3000.00",
      overBy: "3000.00",
    });
    expect(c.lines[1]).toMatchObject({
      accountId: "stock",
      state: "NO_BUDGET",
      availableBefore: null,
    });
    expect(c.summary).toBe(
      "Takes one account over the FY2027 budget; approving needs a note saying why.",
    );
  });

  it("says when no budget covers the accounts, and when some are unbudgeted", () => {
    expect(
      requisitionBudgetCheck(2027, [{ accountId: "stock", amount: "1" }], avail)
        .summary,
    ).toBe("No approved FY2027 budget covers these accounts.");
    expect(
      requisitionBudgetCheck(
        2027,
        [
          { accountId: "it", amount: "1" },
          { accountId: "stock", amount: "1" },
        ],
        avail,
      ).summary,
    ).toBe("Fits the FY2027 budget; one account has no budget.");
    expect(
      requisitionBudgetCheck(
        2027,
        [{ accountId: "travel", amount: "4000" }],
        avail,
      ).lines[0]!.state,
    ).toBe("NEAR");
  });
});
