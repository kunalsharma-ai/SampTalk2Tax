import { describe, expect, it } from "vitest";
import {
  onVendorRenewalList,
  vendorRenewalIssues,
  renewalStart,
  vendorRenewalState,
  renewedPrices,
} from "../src/contract-renewals";

const c = {
  startDate: "2026-01-01",
  endDate: "2026-12-31",
  status: "ACTIVE" as const,
  notRenewing: false,
  renewedBy: null,
};

describe("renewal state", () => {
  it("is not due before the window, due inside it, and lapsed after the end", () => {
    expect(vendorRenewalState(c, "2026-10-31")).toEqual({
      state: "NOT_DUE",
      daysLeft: 61,
      dueFrom: "2026-11-01",
    });
    expect(vendorRenewalState(c, "2026-11-01")).toMatchObject({
      state: "DUE",
      daysLeft: 60,
    });
    expect(vendorRenewalState(c, "2026-12-31")).toMatchObject({
      state: "DUE",
      daysLeft: 0,
    });
    expect(vendorRenewalState(c, "2027-01-05")).toMatchObject({
      state: "LAPSED",
      daysLeft: -5,
    });
    expect(vendorRenewalState(c, "2026-12-01", 30)).toMatchObject({
      state: "DUE",
      dueFrom: "2026-12-01",
    });
  });

  it("a decision or a renewal settles it; a terminated contract is never due", () => {
    expect(
      vendorRenewalState({ ...c, notRenewing: true }, "2027-01-05").state,
    ).toBe("NOT_RENEWING");
    expect(
      vendorRenewalState(
        { ...c, renewedBy: { reference: "VC-002", startDate: "2027-01-01" } },
        "2026-12-01",
      ).state,
    ).toBe("RENEWED");
    expect(
      vendorRenewalState({ ...c, status: "TERMINATED" }, "2026-12-01").state,
    ).toBe("TERMINATED");
  });

  it("lists contracts in the window and for 90 days after they end", () => {
    expect(onVendorRenewalList(c, "2026-10-31")).toBe(false);
    expect(onVendorRenewalList(c, "2026-11-15")).toBe(true);
    expect(onVendorRenewalList(c, "2027-03-31")).toBe(true);
    expect(onVendorRenewalList(c, "2027-04-01")).toBe(false);
    expect(
      onVendorRenewalList({ ...c, status: "TERMINATED" }, "2026-12-01"),
    ).toBe(false);
  });
});

describe("renewing", () => {
  it("changes every price by the percentage, keeping the old one", () => {
    expect(
      renewedPrices(
        [
          { key: "a", unitPrice: "50" },
          { key: "b", unitPrice: "33.33" },
        ],
        "5",
      ),
    ).toEqual([
      { key: "a", unitPrice: "52.5", previousUnitPrice: "50" },
      { key: "b", unitPrice: "35", previousUnitPrice: "33.33" },
    ]);
    expect(renewedPrices([{ unitPrice: "100" }], "-2.5")[0]!.unitPrice).toBe(
      "97.5",
    );
  });

  it("starts the day after the end and refuses what cannot be renewed", () => {
    expect(renewalStart("2026-12-31")).toBe("2027-01-01");
    expect(
      vendorRenewalIssues(c, { endDate: "2027-12-31", changePercent: "5" }),
    ).toEqual([]);
    expect(
      vendorRenewalIssues(
        {
          ...c,
          status: "TERMINATED",
          renewedBy: { reference: "VC-002", startDate: "2027-01-01" },
        },
        { endDate: "2026-12-31", changePercent: "-100" },
      ),
    ).toEqual([
      "A terminated contract cannot be renewed; record a new one",
      "Already renewed by VC-002",
      "The renewal starts on 2027-01-01; it must end on or after that",
      "A price change must leave prices above zero",
    ]);
    expect(
      vendorRenewalIssues(c, { endDate: "2027-12-31", changePercent: "5%" }),
    ).toEqual(["Give the price change as a percentage such as 5 or -2.5"]);
  });
});
