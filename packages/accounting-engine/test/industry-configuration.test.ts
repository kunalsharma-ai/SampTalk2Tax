import { describe, expect, it } from "vitest";
import { ACCOUNT_SUBTYPES } from "../src/accounts";
import {
  configurationStatus,
  hiddenAfter,
  INDUSTRY_PROFILES,
  industryConfiguration,
} from "../src/industry-configuration";
import { INDUSTRIES } from "../src/setup";

describe("industry configuration", () => {
  it("has a profile for every industry with valid accounts", () => {
    for (const { key } of INDUSTRIES) {
      const p = INDUSTRY_PROFILES[key];
      expect(p, key).toBeDefined();
      for (const a of p.accounts)
        expect(ACCOUNT_SUBTYPES[a.type], `${key} ${a.code}`).toContain(
          a.subtype,
        );
      if (p.costing === "STANDARD")
        expect(p.accounts.map((a) => a.code)).toContain(p.varianceAccountCode);
    }
  });

  it("fits the costing method and modules to the industry", () => {
    expect(industryConfiguration("HEALTHCARE", "IN", "SMALL").costing).toBe(
      "BATCH",
    );
    expect(industryConfiguration("WHOLESALE", "IN", "SMALL").costing).toBe(
      "FIFO",
    );
    const m = industryConfiguration("MANUFACTURING", "IN", "MEDIUM");
    expect(m.costing).toBe("STANDARD");
    expect(m.modulesOn.map((x) => x.key)).toEqual([
      "Inventory",
      "Purchases",
      "Planning",
    ]);
    const s = industryConfiguration("SOFTWARE", "GB", "MICRO");
    expect(s.modulesOff.map((x) => x.key)).toEqual([
      "Expenses",
      "Planning",
      "Inventory",
    ]);
    // A module the industry wants on is never also suggested off.
    const p = industryConfiguration("PROFESSIONAL_SERVICES", "IN", "MICRO");
    expect(p.modulesOn.map((x) => x.key)).toEqual(["Expenses"]);
    expect(p.modulesOff.map((x) => x.key)).toEqual([
      "Payroll",
      "Planning",
      "Inventory",
    ]);
  });

  it("reports what is applied and clashes, and works out the modules to hide", () => {
    const c = industryConfiguration("RETAIL", "IN", "SMALL");
    const before = configurationStatus(c, {
      accounts: new Map(),
      hidden: ["Inventory"],
      defaultCosting: "FIFO",
    });
    expect(before.applied).toBe(false);
    expect(before.accounts.map((a) => a.status)).toEqual(["MISSING"]);
    expect(before.modules.find((m) => m.key === "Inventory")).toMatchObject({
      on: true,
      applied: false,
    });
    const clash = configurationStatus(c, {
      accounts: new Map([
        ["5050", { name: "Something else", type: "EXPENSE" }],
      ]),
      hidden: [],
      defaultCosting: "AVERAGE",
    });
    expect(clash.accounts[0]).toMatchObject({
      status: "CODE_TAKEN",
      takenBy: "Something else",
    });
    const after = configurationStatus(c, {
      accounts: new Map([
        ["5050", { name: "Stock Shrinkage", type: "EXPENSE" }],
      ]),
      hidden: hiddenAfter(c, ["Inventory", "Payroll"]),
      defaultCosting: "AVERAGE",
    });
    expect(after.applied).toBe(true);
    expect(hiddenAfter(c, ["Inventory", "Payroll"])).toEqual(["Payroll"]);
  });
});
