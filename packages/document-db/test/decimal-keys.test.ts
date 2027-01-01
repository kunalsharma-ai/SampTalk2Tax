import { describe, expect, it } from "vitest";
import { Decimal128 } from "mongodb";
import { decodeDecimals } from "../src";

/** Decoding keeps every key as the document's own property, whatever its name. */
describe("decodeDecimals", () => {
  it("turns Decimal128 into strings, deep", () => {
    expect(
      decodeDecimals({
        a: Decimal128.fromString("1.50"),
        b: [{ c: Decimal128.fromString("2") }],
      }),
    ).toEqual({ a: "1.50", b: [{ c: "2" }] });
  });

  it("never writes to the prototype, even for a key named __proto__", () => {
    const raw = JSON.parse(
      '{"__proto__": {"polluted": true}, "x": 1}',
    ) as Record<string, unknown>;
    const out = decodeDecimals(raw) as Record<string, unknown>;
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.getPrototypeOf(out)).toBe(Object.prototype);
    expect(Object.prototype.hasOwnProperty.call(out, "__proto__")).toBe(true);
    expect(out.x).toBe(1);
  });
});
