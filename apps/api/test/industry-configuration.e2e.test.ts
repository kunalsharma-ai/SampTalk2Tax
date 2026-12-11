import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { bootApp, createOrg, Ctx, registerUser, TestUser } from "./helpers";

/**
 * Industry configuration against the real API and database (INV-021): the configuration for the
 * industry in the setup profile, comparing another industry, applying costing, accounts and
 * modules part by part, new stock items taking the default costing method, a clash with an
 * account code already in use, and permissions.
 */
let ctx: Ctx;
let owner: TestUser;
let viewer: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
let C: string;

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, "Industry Owner");
  viewer = await registerUser(ctx, "Industry Viewer");
  org = await createOrg(ctx, owner, { name: "Industry Pharma Pvt Ltd" });
  C = `${org.base}/industry-configuration`;
  await ctx
    .http()
    .post(`${org.base}/members`)
    .set(owner.auth)
    .send({ email: viewer.email, role: "VIEWER" })
    .expect(201);
});
afterAll(async () => {
  await ctx?.app.close();
});

describe("industry configuration", () => {
  it("asks for an industry until the setup profile has one, and compares any industry", async () => {
    const none = (await ctx.http().get(C).set(viewer.auth).expect(200)).body;
    expect(none).toMatchObject({
      industry: null,
      configuration: null,
      defaultCosting: "AVERAGE",
      canManage: false,
    });
    expect(none.industries).toHaveLength(11);
    const w = (
      await ctx
        .http()
        .get(`${C}?industry=WHOLESALE`)
        .set(viewer.auth)
        .expect(200)
    ).body;
    expect(w.configuration).toMatchObject({
      industry: "WHOLESALE",
      costing: "FIFO",
    });
    await ctx.http().get(`${C}?industry=MINING`).set(viewer.auth).expect(422);
  });

  it("applies a healthcare configuration part by part", async () => {
    await ctx
      .http()
      .put(`${org.base}/setup/profile`)
      .set(owner.auth)
      .send({
        industry: "HEALTHCARE",
        size: "SMALL",
        framework: "INDIAN_GAAP",
        aiPreference: "ADVISE",
      })
      .expect(200);
    const before = (await ctx.http().get(C).set(owner.auth).expect(200)).body;
    expect(before).toMatchObject({
      industry: "HEALTHCARE",
      fromSetup: "HEALTHCARE",
      canManage: true,
    });
    expect(before.configuration.costing).toBe("BATCH");
    expect(before.status).toMatchObject({
      applied: false,
      costingApplied: false,
    });
    expect(
      before.status.accounts.map((a: { code: string; status: string }) => [
        a.code,
        a.status,
      ]),
    ).toEqual([["5080", "MISSING"]]);

    await ctx
      .http()
      .post(`${C}/apply`)
      .set(viewer.auth)
      .send({ industry: "HEALTHCARE", parts: ["costing"] })
      .expect(403);
    const r = (
      await ctx
        .http()
        .post(`${C}/apply`)
        .set(owner.auth)
        .send({
          industry: "HEALTHCARE",
          parts: ["costing", "accounts", "modules"],
        })
        .expect(200)
    ).body;
    expect(r).toMatchObject({
      defaultCosting: "BATCH",
      configuredFor: "HEALTHCARE",
      skipped: [],
    });
    expect(r.status.applied).toBe(true);
    const chart = (
      await ctx.http().get(`${org.base}/accounts`).set(owner.auth).expect(200)
    ).body;
    expect(
      (chart.accounts ?? chart).find(
        (a: { code: string }) => a.code === "5080",
      ),
    ).toMatchObject({ name: "Expired Stock Written Off", type: "EXPENSE" });

    // New items take the batch default; the inventory screens see it.
    const acc = (
      await ctx
        .http()
        .get(`${org.base}/inventory/accounts`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(acc.defaults).toEqual({
      costingMethod: "BATCH",
      varianceAccountId: null,
    });
    const item = (
      await ctx
        .http()
        .post(`${org.base}/inventory/items`)
        .set(owner.auth)
        .send({
          code: "AMOX-500",
          name: "Amoxicillin 500",
          unit: "strip",
          inventoryAccountId: org.acc["1300"],
          cogsAccountId: org.acc["5000"],
        })
        .expect(201)
    ).body;
    expect(item.costingMethod).toBe("BATCH");
  });

  it("sets up standard costing with its variance account, and reports a code already in use", async () => {
    await ctx
      .http()
      .post(`${org.base}/accounts`)
      .set(owner.auth)
      .send({
        code: "1310",
        name: "Stores and Spares",
        type: "ASSET",
        subtype: "INVENTORY",
      })
      .expect(201);
    const r = (
      await ctx
        .http()
        .post(`${C}/apply`)
        .set(owner.auth)
        .send({ industry: "MANUFACTURING", parts: ["costing", "accounts"] })
        .expect(200)
    ).body;
    expect(r.skipped).toEqual([
      '1310 is already used by "Stores and Spares"; Raw Materials was not added',
    ]);
    expect(
      r.status.accounts.map((a: { code: string; status: string }) => [
        a.code,
        a.status,
      ]),
    ).toEqual([
      ["1310", "CODE_TAKEN"],
      ["1320", "ADDED"],
      ["1330", "ADDED"],
      ["5100", "ADDED"],
    ]);
    const acc = (
      await ctx
        .http()
        .get(`${org.base}/inventory/accounts`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(acc.defaults.costingMethod).toBe("STANDARD");
    const ppv = acc.expense.find((a: { code: string }) => a.code === "5100").id;
    expect(acc.defaults.varianceAccountId).toBe(ppv);
    const item = (
      await ctx
        .http()
        .post(`${org.base}/inventory/items`)
        .set(owner.auth)
        .send({
          code: "GEAR-1",
          name: "Gear blank",
          unit: "pcs",
          inventoryAccountId: org.acc["1300"],
          cogsAccountId: org.acc["5000"],
          standardCost: "40",
        })
        .expect(201)
    ).body;
    expect(item).toMatchObject({
      costingMethod: "STANDARD",
      standardCost: "40",
      varianceAccountId: ppv,
    });
  });

  it("turns modules on and off for the industry", async () => {
    await ctx
      .http()
      .put(`${org.base}/modules`)
      .set(owner.auth)
      .send({ hidden: ["Inventory"] })
      .expect(200);
    await ctx
      .http()
      .put(`${org.base}/setup/profile`)
      .set(owner.auth)
      .send({
        industry: "SOFTWARE",
        size: "MICRO",
        framework: "INDIAN_GAAP",
        aiPreference: "ADVISE",
      })
      .expect(200);
    const r = (
      await ctx
        .http()
        .post(`${C}/apply`)
        .set(owner.auth)
        .send({ industry: "SOFTWARE", parts: ["modules"] })
        .expect(200)
    ).body;
    expect(
      r.status.modules.filter((m: { applied: boolean }) => !m.applied),
    ).toEqual([]);
    const mods = (
      await ctx.http().get(`${org.base}/modules`).set(owner.auth).expect(200)
    ).body;
    expect(mods.hidden).toEqual([
      "Inventory",
      "Expenses",
      "Payroll",
      "Planning",
    ]);
  });
});
