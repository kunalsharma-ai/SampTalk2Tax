import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  startBankVerifyStandIn,
  type BankVerifyStandIn,
} from "../../../test-support/bank-verify-stand-in.mjs";
import { bootApp, createOrg, Ctx, registerUser, TestUser } from "./helpers";

/**
 * INTG-005 bank account verification against the real API and database, with the real RazorpayX
 * client talking to the local stand-in: sealed provider keys (never returned), checking a vendor's
 * account with the bank and comparing the name the bank holds, an invalid account, a provider that
 * refuses, checks going out of date when the details change, the check never verifying the details
 * by itself, only the last four digits stored, permissions, tenants and the audit trail.
 */
let ctx: Ctx;
let bv: BankVerifyStandIn;
let owner: TestUser;
let approver: TestUser;
let viewer: TestUser;
let outsider: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
let other: Awaited<ReturnType<typeof createOrg>>;
let cedar: string;

const S = () => `${org.base}/bank-verification/settings`;
const C = (id = cedar) => `${org.base}/contacts/${id}/bank-details/checks`;
const details = (
  accountNumber: string,
  accountName = "Cedar Hardware Pvt Ltd",
) =>
  ctx
    .http()
    .put(`${org.base}/contacts/${cedar}/bank-details`)
    .set(owner.auth)
    .send({ accountName, accountNumber, ifsc: "HDFC0001234" })
    .expect(200);

beforeAll(async () => {
  bv = await startBankVerifyStandIn(0);
  bv.accounts.set("50100012345678", {
    status: "active",
    registeredName: "CEDAR HARDWARE PRIVATE LIMITED",
  });
  bv.accounts.set("50100099990000", {
    status: "active",
    registeredName: "ZENITH STEEL WORKS",
  });
  ctx = await bootApp({ BANK_VERIFY_API_URL: bv.url });
  owner = await registerUser(ctx, "Verify Owner");
  approver = await registerUser(ctx, "Verify Approver");
  viewer = await registerUser(ctx, "Verify Viewer");
  outsider = await registerUser(ctx, "Verify Outsider");
  org = await createOrg(ctx, owner, { name: "Verifying Traders Pvt Ltd" });
  other = await createOrg(ctx, outsider, { name: "Other Verifying Ltd" });
  for (const [u, role] of [
    [approver, "APPROVER"],
    [viewer, "VIEWER"],
  ] as const)
    await ctx
      .http()
      .post(`${org.base}/members`)
      .set(owner.auth)
      .send({ email: u.email, role })
      .expect(201);
  cedar = (
    await ctx
      .http()
      .post(`${org.base}/contacts`)
      .set(owner.auth)
      .send({ name: "Cedar Hardware", isVendor: true })
      .expect(201)
  ).body.id;
});
afterAll(async () => {
  await ctx?.app.close();
  await bv?.close();
});

describe("bank account verification", () => {
  it("needs the provider set up, by owners, with the key sealed and never returned", async () => {
    await details("50100012345678");
    expect(
      (await ctx.http().get(C()).set(viewer.auth).expect(200)).body,
    ).toMatchObject({ providerReady: false, canCheck: false, checks: [] });
    expect(
      (await ctx.http().post(C()).set(owner.auth).expect(409)).body.error,
    ).toBe("PROVIDER_NOT_SET_UP");
    await ctx.http().get(S()).set(approver.auth).expect(403);
    await ctx
      .http()
      .put(S())
      .set(approver.auth)
      .send({
        keyId: bv.keys.keyId,
        keySecret: bv.keys.keySecret,
        sourceAccount: bv.keys.sourceAccount,
        enabled: true,
      })
      .expect(403);
    expect(
      (
        await ctx
          .http()
          .put(S())
          .set(owner.auth)
          .send({
            keyId: bv.keys.keyId,
            keySecret: null,
            sourceAccount: bv.keys.sourceAccount,
            enabled: true,
          })
          .expect(422)
      ).body.message,
    ).toBe("Enter the key secret");
    const s = (
      await ctx
        .http()
        .put(S())
        .set(owner.auth)
        .send({
          keyId: bv.keys.keyId,
          keySecret: bv.keys.keySecret,
          sourceAccount: bv.keys.sourceAccount,
          enabled: true,
        })
        .expect(200)
    ).body;
    expect(s).toMatchObject({
      provider: "RAZORPAYX",
      configured: true,
      enabled: true,
      keyId: bv.keys.keyId,
      secretHint: expect.stringMatching(/0001$/),
      sourceAccountHint: "…0001",
      canManage: true,
    });
    expect(JSON.stringify(s)).not.toContain(bv.keys.keySecret);
    const stored = await ctx.db
      .collection("bank_verification_settings")
      .findOne({ orgId: org.orgId });
    expect(JSON.stringify(stored)).not.toContain(bv.keys.keySecret);
    // Saving again without the secret keeps the stored one.
    await ctx
      .http()
      .put(S())
      .set(owner.auth)
      .send({ keyId: bv.keys.keyId, enabled: true })
      .expect(200);
  });

  it("checks the account with the bank and compares the name it holds, without verifying the details", async () => {
    await ctx.http().post(C()).set(viewer.auth).expect(403);
    const r = (await ctx.http().post(C()).set(approver.auth).expect(200)).body;
    expect(r.checks).toHaveLength(1);
    expect(r.checks[0]).toMatchObject({
      status: "ACTIVE",
      accountLast4: "5678",
      ifsc: "HDFC0001234",
      registeredName: "CEDAR HARDWARE PRIVATE LIMITED",
      nameMatch: "MATCH",
      nameScore: 100,
      current: true,
      requestedBy: "Verify Approver",
    });
    expect(r.checks[0].summary).toMatch(
      /^RazorpayX account validation on \d{4}-\d{2}-\d{2}: the account is active and the bank holds it for "CEDAR HARDWARE PRIVATE LIMITED" \(name matches\)\.$/,
    );
    // What was sent: the real account number to the provider, paid from the organisation's account.
    const sent = JSON.parse(bv.requests.find((q) => q.method === "POST")!.body);
    expect(sent).toMatchObject({
      account_number: bv.keys.sourceAccount,
      amount: 100,
      currency: "INR",
      fund_account: {
        account_type: "bank_account",
        bank_account: {
          name: "Cedar Hardware Pvt Ltd",
          ifsc: "HDFC0001234",
          account_number: "50100012345678",
        },
      },
    });
    // Only the last four digits are stored.
    const stored = await ctx.db
      .collection("bank_account_verifications")
      .find({ orgId: org.orgId })
      .toArray();
    expect(JSON.stringify(stored)).not.toContain("50100012345678");
    // The details are still not verified: a person does that.
    expect(
      (
        await ctx
          .http()
          .get(`${org.base}/contacts/${cedar}/bank-details`)
          .set(owner.auth)
          .expect(200)
      ).body.details.verified,
    ).toBe(false);
  });

  it("reports a name that does not match, an invalid account and a provider that refuses", async () => {
    await details("50100099990000");
    let r = (await ctx.http().post(C()).set(owner.auth).expect(200)).body;
    expect(r.checks[0]).toMatchObject({
      status: "ACTIVE",
      nameMatch: "MISMATCH",
      registeredName: "ZENITH STEEL WORKS",
      current: true,
    });
    // The earlier check was of other details.
    expect(r.checks[1]).toMatchObject({ accountLast4: "5678", current: false });
    await details("11112222333344");
    r = (await ctx.http().post(C()).set(owner.auth).expect(200)).body;
    expect(r.checks[0]).toMatchObject({
      status: "INVALID",
      registeredName: null,
      nameMatch: null,
      summary: expect.stringMatching(/not valid/),
    });
    bv.keys.keySecret = "rotated-at-the-provider";
    r = (await ctx.http().post(C()).set(owner.auth).expect(200)).body;
    expect(r.checks[0]).toMatchObject({
      status: "FAILED",
      error:
        "The verification provider refused the request: The api key provided is invalid",
    });
    bv.keys.keySecret = "standin-key-secret-0001";
  });

  it("checks Indian accounts only, and is private to the organisation", async () => {
    await ctx
      .http()
      .put(`${org.base}/contacts/${cedar}/bank-details/international`)
      .set(owner.auth)
      .send({
        accountName: "Cedar Hardware",
        accountNumber: "GB33BUKB20201555555555",
        swiftBic: "BUKBGB22",
        bankCountry: "GB",
      })
      .expect(200);
    expect(
      (await ctx.http().post(C()).set(owner.auth).expect(409)).body.error,
    ).toBe("NOT_SUPPORTED");
    expect(
      (await ctx.http().get(C()).set(owner.auth).expect(200)).body.canCheck,
    ).toBe(false);
    await ctx.http().get(C()).set(outsider.auth).expect(404);
    await ctx
      .http()
      .get(`${other.base}/contacts/${cedar}/bank-details/checks`)
      .set(outsider.auth)
      .expect(404);
    expect(
      (
        await ctx
          .http()
          .get(`${other.base}/bank-verification/settings`)
          .set(outsider.auth)
          .expect(200)
      ).body.configured,
    ).toBe(false);
  });

  it("keeps an audit trail and can be switched off", async () => {
    const actions = (
      await ctx.db
        .collection("audit_events")
        .find({
          orgId: org.orgId,
          action: {
            $regex: "^(bank_verification|vendor_bank_details\\.check)",
          },
        })
        .toArray()
    ).map((e) => e.action);
    expect(actions).toEqual(
      expect.arrayContaining([
        "bank_verification.settings_added",
        "bank_verification.settings_updated",
        "vendor_bank_details.check_requested",
        "vendor_bank_details.checked",
      ]),
    );
    expect(
      JSON.stringify(
        await ctx.db
          .collection("audit_events")
          .find({
            orgId: org.orgId,
            action: "vendor_bank_details.check_requested",
          })
          .toArray(),
      ),
    ).not.toContain("50100012345678");
    expect(
      (await ctx.http().delete(S()).set(owner.auth).expect(200)).body
        .configured,
    ).toBe(false);
  });
});
