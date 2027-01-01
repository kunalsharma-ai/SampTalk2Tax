import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AdminService } from "../src/admin/admin.service";
import { RenewalsRunnerService } from "../src/billing/payments/renewals-runner.service";
import { bootApp, createOrg, Ctx, registerUser, TestUser } from "./helpers";

/**
 * Multi-entity add-ons (SUBS-021) against the real API and database: Talk2Tax prices an extra
 * entity; an owner of two organisations puts one on the other's paid subscription, after which
 * the covered one runs on the paying one's plan and modules, is left out of its own renewals and
 * charged as a line on the paying one's renewal invoice, follows its renewal and cancellation,
 * and, once taken off, runs to the end of the period paid for and can choose its own plan.
 * Refusals (not the owner of both, a trial, twice, the limit), permissions and the audit trail.
 */
let ctx: Ctx;
let admin: TestUser;
let owner: TestUser;
let partner: TestUser;
let parent: Awaited<ReturnType<typeof createOrg>>;
let branch: Awaited<ReturnType<typeof createOrg>>;
let other: Awaited<ReturnType<typeof createOrg>>;
let notMine: Awaited<ReturnType<typeof createOrg>>;
const PRICES = {
  INR: { monthly: "499", annual: "4990" },
  USD: { monthly: "9", annual: "90" },
};
const E = (o: { base: string }, p = "") =>
  `${o.base}/subscription/entities${p}`;

beforeAll(async () => {
  ctx = await bootApp({ BILLING_RUNNER_INTERVAL_SECONDS: "0" });
  admin = await registerUser(ctx, "Entity Admin");
  owner = await registerUser(ctx, "Entity Owner");
  partner = await registerUser(ctx, "Entity Partner");
  await ctx.app.get(AdminService).grant(admin.email, "SUPER_ADMIN");
  // The price is platform-wide and the test database is kept between runs: start from none.
  await ctx.db.collection("entity_pricing").deleteMany({});
  await ctx
    .http()
    .put("/v1/admin/payments/profile")
    .set(admin.auth)
    .send({
      legalName: "Sampledge Technologies Pvt Ltd",
      address: "Pune, Maharashtra",
      countryCode: "IN",
      gstin: "27AAPFU0939F1ZV",
      email: "billing@sampledge.test",
      gstRate: "18",
      sacCode: "998314",
      invoicePrefix: "T2T",
    })
    .expect(200);
  parent = await createOrg(ctx, owner, { name: "Group Holdings Pvt Ltd" });
  branch = await createOrg(ctx, owner, { name: "Group Branch Pune Pvt Ltd" });
  other = await createOrg(ctx, owner, { name: "Group Branch Delhi Pvt Ltd" });
  notMine = await createOrg(ctx, partner, { name: "Partner Traders Pvt Ltd" });
  // The partner is an accountant in the parent, not an owner.
  await ctx
    .http()
    .post(`${parent.base}/members`)
    .set(owner.auth)
    .send({ email: partner.email, role: "ADMIN" })
    .expect(201);
});
afterAll(async () => {
  await ctx?.db.collection("entity_pricing").deleteMany({});
  await ctx?.app.close();
});

describe("multi-entity add-ons", () => {
  it("are priced by Talk2Tax, and not offered until then", async () => {
    let r = (await ctx.http().get(E(parent)).set(owner.auth).expect(200)).body;
    expect(r).toMatchObject({
      offer: null,
      coveredBy: null,
      entities: [],
      canManage: true,
    });
    await ctx
      .http()
      .put("/v1/admin/entity-add-on")
      .set(owner.auth)
      .send({ prices: PRICES, isActive: true, maxEntities: 1 })
      .expect(403);
    expect(
      (
        await ctx
          .http()
          .put("/v1/admin/entity-add-on")
          .set(admin.auth)
          .send({
            prices: { ...PRICES, USD: { monthly: "0", annual: "90" } },
            isActive: true,
            maxEntities: 1,
          })
          .expect(422)
      ).body.message,
    ).toBe("USD monthly price must be more than zero, with at most 2 decimals");
    expect(
      (
        await ctx
          .http()
          .put("/v1/admin/entity-add-on")
          .set(admin.auth)
          .send({ prices: PRICES, isActive: true, maxEntities: 1 })
          .expect(200)
      ).body,
    ).toMatchObject({ prices: PRICES, isActive: true, maxEntities: 1 });
    r = (await ctx.http().get(E(parent)).set(owner.auth).expect(200)).body;
    expect(r.offer).toEqual({
      currency: "INR",
      monthly: "499",
      annual: "4990",
      maxEntities: 1,
    });
    // Both other organisations the owner owns are listed; on a trial, none can be added yet.
    expect(r.candidates.map((c: { name: string }) => c.name).sort()).toEqual([
      "Group Branch Delhi Pvt Ltd",
      "Group Branch Pune Pvt Ltd",
    ]);
    expect(r.candidates[0].refusal).toBe(
      "Extra entities go on a paid plan: choose a plan first",
    );
    expect(
      (
        await ctx
          .http()
          .post(E(parent))
          .set(owner.auth)
          .send({ orgId: branch.orgId })
          .expect(409)
      ).body.error,
    ).toBe("PAID_PLAN_REQUIRED");
  });

  it("put an organisation the owner also owns on a paid subscription, where it takes that plan", async () => {
    await ctx
      .http()
      .post(`/v1/admin/subscriptions/${parent.orgId}/activate`)
      .set(admin.auth)
      .send({
        plan: "GROWTH",
        interval: "MONTHLY",
        paymentReference: "NEFT UTR 9001",
      })
      .expect(201);
    // Only an owner of both, and only organisations they own.
    expect(
      (
        await ctx
          .http()
          .post(E(parent))
          .set(partner.auth)
          .send({ orgId: notMine.orgId })
          .expect(403)
      ).body.error,
    ).toBe("NOT_OWNER_OF_BOTH");
    expect(
      (
        await ctx
          .http()
          .post(E(parent))
          .set(owner.auth)
          .send({ orgId: notMine.orgId })
          .expect(403)
      ).body.error,
    ).toBe("NOT_OWNER_OF_BOTH");
    expect(
      (
        await ctx
          .http()
          .post(E(parent))
          .set(owner.auth)
          .send({ orgId: parent.orgId })
          .expect(409)
      ).body.error,
    ).toBe("SAME_ORGANISATION");
    const r = (
      await ctx
        .http()
        .post(E(parent))
        .set(owner.auth)
        .send({ orgId: branch.orgId })
        .expect(200)
    ).body;
    expect(r.entities).toEqual([
      expect.objectContaining({
        orgId: branch.orgId,
        name: "Group Branch Pune Pvt Ltd",
        addedBy: "Entity Owner",
        price: "499.00",
      }),
    ]);
    expect(r.renewalTotal).toBe("499.00");
    // The limit is one entity.
    expect(
      (
        await ctx
          .http()
          .post(E(parent))
          .set(owner.auth)
          .send({ orgId: other.orgId })
          .expect(409)
      ).body,
    ).toMatchObject({
      error: "ENTITY_LIMIT",
      message: "A subscription can cover at most 1 other organisation",
    });
    // The branch now runs on Growth: no foreign currencies, though its trial had them.
    const b = (
      await ctx
        .http()
        .get(`${branch.base}/subscription`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(b).toMatchObject({
      status: "ACTIVE",
      plan: { code: "GROWTH" },
      price: "0.00",
      access: { level: "FULL" },
    });
    expect(
      (
        await ctx
          .http()
          .put(`${branch.base}/fx/rates`)
          .set(owner.auth)
          .send({ currency: "USD", date: "2026-11-01", rate: "84" })
          .expect(403)
      ).body.error,
    ).toBe("FEATURE_NOT_IN_PLAN");
    expect(
      (await ctx.http().get(E(branch)).set(owner.auth).expect(200)).body,
    ).toMatchObject({
      coveredBy: { orgId: parent.orgId, name: "Group Holdings Pvt Ltd" },
      candidates: [],
    });
    // It cannot choose a plan of its own, nor cover others, while covered.
    expect(
      (
        await ctx
          .http()
          .post(`${branch.base}/subscription/request`)
          .set(owner.auth)
          .send({ plan: "PROFESSIONAL", interval: "MONTHLY" })
          .expect(409)
      ).body.error,
    ).toBe("COVERED_BY_ANOTHER");
    expect(
      (
        await ctx
          .http()
          .post(E(branch))
          .set(owner.auth)
          .send({ orgId: other.orgId })
          .expect(409)
      ).body.error,
    ).toBe("PARENT_IS_COVERED");
  });

  it("charge each entity on the paying organisation’s renewal, which the entity follows", async () => {
    const s = await ctx.prisma.subscription.findUniqueOrThrow({
      where: { orgId: parent.orgId },
    });
    const runner = ctx.app.get(RenewalsRunnerService);
    await runner.tick({
      orgIds: [parent.orgId, branch.orgId],
      now: new Date(s.currentPeriodEnd!.getTime() - 3 * 86_400_000),
    });
    const [renewal] = (
      await ctx
        .http()
        .get(`${parent.base}/subscription/invoices`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(renewal).toMatchObject({
      kind: "RENEWAL",
      status: "OPEN",
      listPrice: "1998.00",
      addOnLines: [
        {
          feature: "ENTITY",
          label: "Extra entity: Group Branch Pune Pvt Ltd",
          price: "499.00",
        },
      ],
    });
    // The branch gets no renewal of its own.
    expect(
      (
        await ctx
          .http()
          .get(`${branch.base}/subscription/invoices`)
          .set(owner.auth)
          .expect(200)
      ).body,
    ).toEqual([]);
    await ctx
      .http()
      .post(`/v1/admin/invoices/${renewal.id}/mark-paid`)
      .set(admin.auth)
      .send({ reference: "NEFT UTR 9002" })
      .expect(200);
    const [p, b] = [
      await ctx.prisma.subscription.findUniqueOrThrow({
        where: { orgId: parent.orgId },
      }),
      await ctx.prisma.subscription.findUniqueOrThrow({
        where: { orgId: branch.orgId },
      }),
    ];
    expect(p.currentPeriodEnd!.getTime()).toBeGreaterThan(
      s.currentPeriodEnd!.getTime(),
    );
    expect(b.currentPeriodEnd!.toISOString()).toBe(
      p.currentPeriodEnd!.toISOString(),
    );
    expect(b.paymentReference).toBe("Covered by Group Holdings Pvt Ltd");
  });

  it("are taken off to run to the end of the period paid for, then choose a plan of their own", async () => {
    await ctx
      .http()
      .delete(E(parent, `/${branch.orgId}`))
      .set(partner.auth)
      .expect(200); // an admin of the paying organisation may
    let b = (
      await ctx
        .http()
        .get(`${branch.base}/subscription`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(b).toMatchObject({ status: "CANCELLED", access: { level: "FULL" } });
    await ctx
      .http()
      .delete(E(parent, `/${branch.orgId}`))
      .set(owner.auth)
      .expect(404);
    await ctx
      .http()
      .post(`${branch.base}/subscription/request`)
      .set(owner.auth)
      .send({ plan: "PROFESSIONAL", interval: "MONTHLY" })
      .expect(201);
    // Put the other branch on instead; it leaves by itself.
    await ctx
      .http()
      .post(E(parent))
      .set(owner.auth)
      .send({ orgId: other.orgId })
      .expect(200);
    await ctx
      .http()
      .delete(`${other.base}/subscription/covered-by`)
      .set(owner.auth)
      .expect(200);
    await ctx
      .http()
      .delete(`${other.base}/subscription/covered-by`)
      .set(owner.auth)
      .expect(404);
    b = (
      await ctx
        .http()
        .get(`${branch.base}/subscription`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(b.history.map((h: { kind: string }) => h.kind).slice(0, 3)).toEqual([
      "PLAN_REQUESTED",
      "COVER_ENDED",
      "COVERED",
    ]);
  });

  it("follow the paying organisation when it is cancelled, and keep an audit trail", async () => {
    await ctx
      .http()
      .post(E(parent))
      .set(owner.auth)
      .send({ orgId: other.orgId })
      .expect(200);
    await ctx
      .http()
      .post(`/v1/admin/subscriptions/${parent.orgId}/cancel`)
      .set(admin.auth)
      .send({ reason: "Closing the group account" })
      .expect(201);
    expect(
      (
        await ctx.prisma.subscription.findUniqueOrThrow({
          where: { orgId: other.orgId },
        })
      ).status,
    ).toBe("CANCELLED");
    const actions = (
      await ctx.db
        .collection("audit_events")
        .find({
          orgId: { $in: [parent.orgId, branch.orgId, other.orgId] },
          action: { $regex: "^subscription\\.(entity|cover)" },
        })
        .toArray()
    ).map((e) => e.action);
    expect(actions).toEqual(
      expect.arrayContaining([
        "subscription.entity_added",
        "subscription.covered",
        "subscription.entity_removed",
        "subscription.cover_ended",
      ]),
    );
    expect(
      await ctx.db
        .collection("audit_events")
        .findOne({ action: "platform.entity_add_on_saved" }),
    ).not.toBeNull();
  });
});
