import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AdminService } from "../src/admin/admin.service";
import { bootApp, createOrg, Ctx, registerUser, TestUser } from "./helpers";

/**
 * API usage plans (SUBS-022) against the real API and database: every plan has a monthly limit
 * of calls to the public API, each call with an API key counts, answers carry the quota headers,
 * calls past the limit are refused with 429 until the month turns (refusals counted apart),
 * refused or unauthorised calls do not use the quota, an enterprise contract sets its own limit,
 * and the usage pages show it.
 */
let ctx: Ctx;
let admin: TestUser;
let owner: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
let other: Awaited<ReturnType<typeof createOrg>>;
let key: string;
let otherKey: string;
const tag = randomUUID().slice(0, 6).toUpperCase();
const istDay = (offsetDays: number) =>
  new Date(Date.now() + 330 * 60_000 + offsetDays * 86_400_000)
    .toISOString()
    .slice(0, 10);
const call = (k: string) =>
  ctx.http().get("/v1/crm-api/me").set("Authorization", `Bearer ${k}`);

beforeAll(async () => {
  ctx = await bootApp({ BILLING_RUNNER_INTERVAL_SECONDS: "0" });
  admin = await registerUser(ctx, "API Usage Admin");
  owner = await registerUser(ctx, "API Usage Owner");
  await ctx.app.get(AdminService).grant(admin.email, "SUPER_ADMIN");
  org = await createOrg(ctx, owner, { name: "API Usage Traders Ltd" });
  other = await createOrg(ctx, owner, { name: "API Usage Other Ltd" });
  key = (
    await ctx
      .http()
      .post(`${org.base}/crm-connection/keys`)
      .set(owner.auth)
      .send({ name: "Website form", scopes: ["crm.read"] })
      .expect(201)
  ).body.key;
  otherKey = (
    await ctx
      .http()
      .post(`${other.base}/crm-connection/keys`)
      .set(owner.auth)
      .send({ name: "Website form", scopes: ["crm.read"] })
      .expect(201)
  ).body.key;
});
afterAll(async () => {
  await ctx?.app.close();
});

describe("API usage plans", () => {
  it("give every plan a monthly API limit, edited in Platform admin", async () => {
    const plans = (
      await ctx.http().get("/v1/admin/plans").set(admin.auth).expect(200)
    ).body as {
      code: string;
      limits: { apiRequestsPerMonth: number | null };
    }[];
    expect(
      Object.fromEntries(
        plans
          .filter((p) =>
            ["STARTER", "GROWTH", "PROFESSIONAL", "ENTERPRISE"].includes(
              p.code,
            ),
          )
          .map((p) => [p.code, p.limits.apiRequestsPerMonth]),
      ),
    ).toEqual({
      STARTER: 1000,
      GROWTH: 10000,
      PROFESSIONAL: 50000,
      ENTERPRISE: 250000,
    });
    const s = (
      await ctx
        .http()
        .get(`${org.base}/subscription`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(s.plan.limits.apiRequestsPerMonth).toBe(250000); // the trial runs on Enterprise
  });

  it("count each call with a key, and say how many are left", async () => {
    const r = await call(key).expect(200);
    expect(r.headers["x-api-quota-limit"]).toBe("250000");
    expect(r.headers["x-api-quota-remaining"]).toBe("249999");
    expect(new Date(r.headers["x-api-quota-reset"]).getTime()).toBeGreaterThan(
      Date.now(),
    );
    await call(key).expect(200);
    // A call with a wrong key, or without the scope, uses nothing.
    await call("t2t_abcdefgh_" + "Q".repeat(40)).expect(401);
    await ctx
      .http()
      .post("/v1/crm-api/leads")
      .set("Authorization", `Bearer ${key}`)
      .send({ name: "X" })
      .expect(403);
    const u = (
      await ctx.http().get(`${org.base}/usage`).set(owner.auth).expect(200)
    ).body;
    expect(u.api).toMatchObject({
      used: 2,
      limit: 250000,
      remaining: 249998,
      state: "OK",
      refused: 0,
    });
  });

  it("refuse calls past the limit until the month turns, under an enterprise contract’s own limit too", async () => {
    await ctx
      .http()
      .post(`/v1/admin/subscriptions/${org.orgId}/contract`)
      .set(admin.auth)
      .send({
        reference: `API/${tag}/1`,
        plan: "ENTERPRISE",
        interval: "ANNUAL",
        price: "100000",
        startsOn: istDay(0),
        endsOn: istDay(365),
        limits: { apiRequestsPerMonth: 4 },
        notes: "Four calls a month, for the test",
        activate: true,
      })
      .expect(201);
    const third = await call(key).expect(200);
    expect(third.headers["x-api-quota-remaining"]).toBe("1");
    await call(key).expect(200);
    const refused = (await call(key).expect(429)).body;
    expect(refused).toMatchObject({ error: "API_QUOTA_REACHED", limit: 4 });
    expect(refused.message).toMatch(
      /^The Enterprise plan includes 4 API requests a month, and this month's are used up\. They start again on \d{4}-\d{2}-01; a larger plan includes more\.$/,
    );
    await call(key).expect(429);
    // Many at once cannot pass the limit either.
    await Promise.all(Array.from({ length: 5 }, () => call(key).expect(429)));
    const u = (
      await ctx.http().get(`${org.base}/usage`).set(owner.auth).expect(200)
    ).body;
    expect(u.api).toMatchObject({
      used: 4,
      limit: 4,
      remaining: 0,
      state: "REACHED",
      refused: 7,
    });
    // Each organisation has its own count.
    expect(
      (await call(otherKey).expect(200)).headers["x-api-quota-remaining"],
    ).toBe("249999");
    // Next month the count starts again.
    const month = u.api.month as string;
    await ctx.db
      .collection("api_usage_months")
      .updateOne({ orgId: org.orgId, month }, { $set: { month: "2000-01" } });
    await call(key).expect(200);
  });

  it("show on the platform usage view", async () => {
    const p = (
      await ctx.http().get("/v1/admin/usage").set(admin.auth).expect(200)
    ).body;
    const row = p.organisations.find(
      (o: { org: { id: string } }) => o.org.id === other.orgId,
    );
    expect(row.api).toMatchObject({ used: 1, limit: 250000, refused: 0 });
    expect(p.totals.apiCalls).toBeGreaterThanOrEqual(2);
  });

  it("plans need an API limit (or none) when saved", async () => {
    const plans = (
      await ctx.http().get("/v1/admin/plans").set(admin.auth).expect(200)
    ).body as { code: string }[];
    const starter = plans.find((p) => p.code === "STARTER") as Record<
      string,
      unknown
    >;
    const { limits, ...rest } = starter as {
      limits: Record<string, number | null>;
      [k: string]: unknown;
    };
    const body = {
      name: rest.name,
      description: rest.description,
      prices: rest.prices,
      features: rest.features,
      isActive: rest.isActive,
      sortOrder: rest.sortOrder,
    };
    const without = {
      members: limits.members,
      aiCreditsPerMonth: limits.aiCreditsPerMonth,
      documentUploadsPerMonth: limits.documentUploadsPerMonth,
    };
    await ctx
      .http()
      .put("/v1/admin/plans/STARTER")
      .set(admin.auth)
      .send({ ...body, limits: without })
      .expect(400);
  });
});
