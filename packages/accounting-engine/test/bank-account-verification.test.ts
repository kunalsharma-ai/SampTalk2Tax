import { describe, expect, it } from "vitest";
import {
  registeredNameMatch,
  verificationStatus,
  verificationSummary,
} from "../src/bank-account-verification";

describe("bank account verification", () => {
  it("compares the name the bank holds with the one entered", () => {
    expect(
      registeredNameMatch(
        "Acme Traders Pvt Ltd",
        "ACME TRADERS PRIVATE LIMITED",
      ),
    ).toEqual({ match: "MATCH", score: 100 });
    expect(
      registeredNameMatch("M/s. Sharma & Sons", "SHARMA AND SONS"),
    ).toEqual({ match: "MATCH", score: 100 });
    expect(registeredNameMatch("Ravi Kumar Verma", "R K VERMA")).toEqual({
      match: "MATCH",
      score: 100,
    });
    expect(registeredNameMatch("Ravi Kumar Verma", "RAVI VERMA")).toEqual({
      match: "PARTIAL",
      score: 67,
    });
    expect(registeredNameMatch("Acme Traders", "Zenith Steel Works")).toEqual({
      match: "MISMATCH",
      score: 0,
    });
    expect(registeredNameMatch("Acme Traders", null)).toEqual({
      match: "MISMATCH",
      score: 0,
    });
    // A word in the bank's name counts once.
    expect(registeredNameMatch("Gupta Gupta", "GUPTA")).toEqual({
      match: "PARTIAL",
      score: 50,
    });
  });

  it("reads the provider's answer", () => {
    expect(verificationStatus("created", null)).toBe("PENDING");
    expect(verificationStatus("completed", "active")).toBe("ACTIVE");
    expect(verificationStatus("completed", "invalid")).toBe("INVALID");
    expect(verificationStatus("completed", null)).toBe("INVALID");
    expect(verificationStatus("failed", null)).toBe("FAILED");
    expect(verificationStatus("something new", null)).toBe("FAILED");
  });

  it("says what was found in a sentence", () => {
    expect(
      verificationSummary({
        status: "ACTIVE",
        registeredName: "ACME TRADERS",
        nameMatch: "MATCH",
        provider: "RAZORPAYX",
        checkedOn: "2027-01-01",
      }),
    ).toBe(
      'RazorpayX account validation on 2027-01-01: the account is active and the bank holds it for "ACME TRADERS" (name matches).',
    );
    expect(
      verificationSummary({
        status: "INVALID",
        registeredName: null,
        nameMatch: null,
        provider: "RAZORPAYX",
        checkedOn: "2027-01-01",
      }),
    ).toMatch(/not valid/);
  });
});
