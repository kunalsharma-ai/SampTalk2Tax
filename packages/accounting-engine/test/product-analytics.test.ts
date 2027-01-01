import { describe, expect, it } from "vitest";
import {
  featureAdoption,
  productAreaOf,
  unmappedActions,
} from "../src/product-analytics";

describe("product analytics", () => {
  it("maps audit actions to product areas and leaves out staff actions", () => {
    expect(productAreaOf("document.posted")).toBe("Sales");
    expect(productAreaOf("payroll.run_posted")).toBe("Payroll");
    expect(productAreaOf("gst.return_filed")).toBe("Tax");
    expect(productAreaOf("platform.org_suspended")).toBeNull();
    expect(productAreaOf("support.access_granted")).toBeNull();
    expect(productAreaOf("mystery.thing")).toBeNull();
  });

  it("counts organisations per area against the window before", () => {
    const rows = featureAdoption(
      [
        { orgId: "a", action: "document.posted", count: 5 },
        { orgId: "b", action: "document.created", count: 2 },
        { orgId: "a", action: "payroll.run_posted", count: 1 },
        { orgId: "c", action: "platform.flag_changed", count: 9 },
      ],
      [
        { orgId: "a", action: "payroll.run_posted", count: 1 },
        { orgId: "b", action: "payroll.run_posted", count: 1 },
      ],
      4,
    );
    expect(rows[0]).toEqual({
      area: "Sales",
      organisations: 2,
      share: "50.0",
      actions: 7,
      previousOrganisations: 0,
      change: 2,
    });
    expect(rows[1]).toEqual({
      area: "Payroll",
      organisations: 1,
      share: "25.0",
      actions: 1,
      previousOrganisations: 2,
      change: -1,
    });
    expect(rows).toHaveLength(14);
    expect(featureAdoption([], [], 0).every((r) => r.share === "0.0")).toBe(
      true,
    );
  });

  it("lists actions no area claims", () => {
    expect(
      unmappedActions([
        { orgId: "a", action: "mystery.thing", count: 3 },
        { orgId: "a", action: "platform.x", count: 5 },
        { orgId: "a", action: "journal.posted", count: 1 },
      ]),
    ).toEqual([{ action: "mystery.thing", count: 3 }]);
  });
});
