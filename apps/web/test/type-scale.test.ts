import { describe, expect, it } from "vitest";
import { cn } from "@talk2tax/ui";

/** DASH-022: the type-scale sizes below text-xs survive class merging next to colour classes. */
describe("type scale classes", () => {
  it("keeps text-caption and text-micro beside a text colour", () => {
    expect(cn("text-caption", "text-fg-muted")).toBe(
      "text-caption text-fg-muted",
    );
    expect(cn("text-micro font-semibold", "text-negative")).toBe(
      "text-micro font-semibold text-negative",
    );
  });

  it("lets a later size replace an earlier one", () => {
    expect(cn("text-caption", "text-sm")).toBe("text-sm");
    expect(cn("text-xs", "text-micro")).toBe("text-micro");
  });
});
