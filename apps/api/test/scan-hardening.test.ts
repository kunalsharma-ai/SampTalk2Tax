import { describe, expect, it } from "vitest";
import { looksLikeEmail } from "../src/billing/payments/payment-settings.service";
import { normaliseIssuer } from "../src/sso/oidc";
import { brandedEmailHtml } from "../src/workflows/branded-email";

/**
 * Code-scanning findings fixed by checking text by hand instead of with regular expressions that
 * backtrack: each behaves as before and stays fast on hostile input.
 */
const fast = (f: () => unknown) => {
  const t = performance.now();
  f();
  return performance.now() - t;
};

describe("code-scanning hardening", () => {
  it("checks a billing email by hand", () => {
    for (const ok of ["billing@acme.in", "a.b+c@mail.example.co.uk"])
      expect(looksLikeEmail(ok)).toBe(true);
    for (const bad of [
      "acme.in",
      "@acme.in",
      "a@b@c.in",
      "a@acme",
      "a@acme.",
      "a@.acme",
      "a b@acme.in",
      `${"a".repeat(250)}@x.in`,
    ])
      expect(looksLikeEmail(bad)).toBe(false);
    expect(fast(() => looksLikeEmail("a@" + "a.".repeat(60000)))).toBeLessThan(
      200,
    );
  });

  it("drops trailing slashes from an issuer, quickly", () => {
    expect(normaliseIssuer(" https://login.example.com/tenant/ ")).toBe(
      "https://login.example.com/tenant",
    );
    expect(normaliseIssuer("https://login.example.com///")).toBe(
      "https://login.example.com",
    );
    expect(
      fast(() => normaliseIssuer("https://x" + "/".repeat(100000) + "y")),
    ).toBeLessThan(200);
  });

  it("keeps closing punctuation out of links in emails, quickly", () => {
    const html = brandedEmailHtml(
      "See https://app.talk2tax.test/orgs/o1?x=1). Thanks",
      "Hi",
    );
    expect(html).toContain(
      '<a href="https://app.talk2tax.test/orgs/o1?x=1" style="color:#0369a1;text-decoration:underline">https://app.talk2tax.test/orgs/o1?x=1</a>).',
    );
    expect(
      fast(() =>
        brandedEmailHtml(
          "https://a.test/" + "x".repeat(50000) + "!".repeat(50000) + "y",
          "Hi",
        ),
      ),
    ).toBeLessThan(500);
  });
});
