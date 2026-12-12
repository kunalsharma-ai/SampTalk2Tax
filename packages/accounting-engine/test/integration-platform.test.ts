import { describe, expect, it } from "vitest";
import {
  CONNECTORS,
  DEFAULT_MAPPING,
  applyMapping,
  classifySyncError,
  connectorFor,
  mappedFingerprint,
  mappingIssues,
  rateLimitWait,
  reconcileSync,
  retryDelaySeconds,
  scopeIssues,
  syncRefusal,
} from "../src/integration-platform";

describe("integration platform", () => {
  it("lists each connector once and checks the scopes asked for", () => {
    expect(new Set(CONNECTORS.map((c) => c.key)).size).toBe(CONNECTORS.length);
    const xero = connectorFor("xero")!;
    expect(scopeIssues(xero, ["customers:read"])).toEqual([]);
    expect(scopeIssues(xero, [])).toEqual(["Grant at least one scope"]);
    expect(scopeIssues(xero, ["payroll:read"])).toEqual([
      "Xero cannot be granted payroll:read",
    ]);
    expect(syncRefusal(xero, ["customers:read"], "CUSTOMER")).toBeNull();
    expect(syncRefusal(xero, ["customers:read"], "VENDOR")).toBe(
      "The connection was not granted vendors:read",
    );
    expect(
      syncRefusal(connectorFor("slack")!, ["messages:send"], "CUSTOMER"),
    ).toBe("Slack does not bring in customers");
  });

  it("maps nested provider fields onto contact fields", () => {
    const mapping = [
      { from: "DisplayName", to: "name", transform: "TRIM" },
      { from: "Primary.Email", to: "email", transform: "LOWER" },
      { from: "Billing.Country", to: "countryCode", transform: "UPPER" },
      { from: "Phone", to: "phone", transform: "NONE" },
    ] as const;
    expect(mappingIssues([...mapping])).toEqual([]);
    const v = applyMapping(
      {
        DisplayName: "  Acme Ltd ",
        Primary: { Email: "AP@Acme.Test" },
        Billing: { Country: "in" },
        Phone: "",
      },
      [...mapping],
    );
    expect(v).toEqual({
      name: "Acme Ltd",
      email: "ap@acme.test",
      countryCode: "IN",
      phone: null,
    });
    expect(mappedFingerprint(v)).toBe(mappedFingerprint({ ...v }));
    expect(mappedFingerprint(v)).not.toBe(
      mappedFingerprint({ ...v, email: "x@acme.test" }),
    );
    expect(
      mappingIssues([{ from: "Email", to: "email", transform: "NONE" }]),
    ).toEqual(["Map a field to the contact name"]);
    expect(
      mappingIssues([
        ...DEFAULT_MAPPING,
        { from: "Other", to: "name", transform: "NONE" },
      ]),
    ).toEqual(["Two fields map to name"]);
    expect(
      mappingIssues([{ from: "a..b", to: "name", transform: "NONE" }])[0],
    ).toMatch(/not a field path/);
  });

  it("classifies failures and waits longer each time, or as the provider asks", () => {
    expect(classifySyncError({ status: 401 })).toMatchObject({
      kind: "AUTH",
      retry: false,
    });
    expect(classifySyncError({ status: 403 })).toMatchObject({
      kind: "PERMISSION",
      retry: false,
    });
    expect(classifySyncError({ status: 429 })).toMatchObject({
      kind: "RATE_LIMIT",
      retry: true,
    });
    expect(classifySyncError({ status: 503 })).toMatchObject({
      kind: "TRANSIENT",
      retry: true,
    });
    expect(classifySyncError({ code: "ECONNRESET" })).toMatchObject({
      kind: "TRANSIENT",
      retry: true,
    });
    expect(classifySyncError({ status: 422 })).toMatchObject({
      kind: "VALIDATION",
      retry: false,
    });
    expect(classifySyncError({ status: 404 })).toMatchObject({
      kind: "PERMANENT",
      retry: false,
    });
    expect([1, 2, 3, 4].map((a) => retryDelaySeconds(a))).toEqual([1, 2, 4, 8]);
    expect(retryDelaySeconds(9)).toBe(60);
    expect(retryDelaySeconds(1, 5)).toBe(5);
    expect(retryDelaySeconds(1, 600)).toBe(60);
  });

  it("waits out a per-minute limit", () => {
    const now = new Date("2026-12-01T10:00:00Z");
    const at = (s: number) => new Date(now.getTime() - s * 1000);
    expect(rateLimitWait([at(10), at(20)], 3, now)).toBe(0);
    expect(rateLimitWait([at(10), at(20), at(50)], 3, now)).toBe(10);
    expect(rateLimitWait([at(10), at(20), at(70)], 3, now)).toBe(0);
  });

  it("reconciles provider records with what was imported", () => {
    const rows = reconcileSync(
      [
        { externalId: "A", fingerprint: "a1" },
        { externalId: "B", fingerprint: "b2" },
        { externalId: "C", fingerprint: "c1" },
        { externalId: "D", fingerprint: "d2" },
        { externalId: "E", fingerprint: "e1" },
        { externalId: "F", fingerprint: "f1" },
      ],
      [
        {
          externalId: "A",
          internalId: "a",
          fingerprint: "a1",
          internalFingerprint: "a1-normalised",
        },
        { externalId: "B", internalId: "b", fingerprint: "b1" },
        { externalId: "C", internalId: "c", fingerprint: "c1" },
        { externalId: "D", internalId: "d", fingerprint: "d1" },
        { externalId: "E", internalId: "e", fingerprint: "e1" },
        { externalId: "G", internalId: "g", fingerprint: "g1" },
      ],
      [
        { id: "a", fingerprint: "a1-normalised", active: true },
        { id: "b", fingerprint: "b1", active: true },
        { id: "c", fingerprint: "c9", active: true },
        { id: "d", fingerprint: "d9", active: true },
        { id: "e", fingerprint: "e1", active: false },
        { id: "g", fingerprint: "g1", active: true },
      ],
    );
    expect(rows.map((r) => `${r.externalId}:${r.state}`)).toEqual([
      "A:MATCHED",
      "B:CHANGED_AT_PROVIDER",
      "C:CHANGED_HERE",
      "D:CHANGED_BOTH",
      "E:GONE_HERE",
      "F:NOT_IMPORTED",
      "G:GONE_AT_PROVIDER",
    ]);
  });
});
