import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { bootApp, createOrg, Ctx, registerUser, TestUser } from "./helpers";

/**
 * Three-statement financial models against the real API and database (FPA-005 to FPA-034):
 * opening from the books, a balanced projection, versions kept and compared, sensitivity, a
 * rolling forecast and unit economics.
 */
let ctx: Ctx;
let owner: TestUser;
let viewer: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
let F: string;
const T = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
const shift = (ym: string, n: number) => {
  const [y, m] = ym.split("-").map(Number) as [number, number];
  const t = y * 12 + m - 1 + n;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`;
};
const thisMonth = T.slice(0, 7);

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, "Model Owner");
  viewer = await registerUser(ctx, "Model Viewer");
  org = await createOrg(ctx, owner, { name: "Model Co" });
  await ctx
    .http()
    .post(`${org.base}/members`)
    .set(owner.auth)
    .send({ email: viewer.email, role: "VIEWER" })
    .expect(201);
  const y = Number(T.slice(0, 4));
  for (const fy of [y - 1, y, y + 1])
    await ctx
      .http()
      .post(`${org.base}/periods/fiscal-years`)
      .set(owner.auth)
      .send({ fiscalYear: fy });
  const A = org.acc;
  const j = (date: string, lines: Record<string, unknown>[]) =>
    ctx
      .http()
      .post(`${org.base}/journals`)
      .set(owner.auth)
      .send({ date, memo: "Model test", post: true, lines })
      .expect(201);
  // Capital in, then three months of trading before this month: revenue 90,000 a month, rent 30,000.
  await j(`${shift(thisMonth, -4)}-02`, [
    { accountId: A["1120"], debit: "500000" },
    { accountId: A["3100"], credit: "500000" },
  ]);
  for (const k of [3, 2, 1]) {
    await j(`${shift(thisMonth, -k)}-10`, [
      { accountId: A["1120"], debit: "90000" },
      { accountId: A["4100"], credit: "90000" },
    ]);
    await j(`${shift(thisMonth, -k)}-12`, [
      { accountId: A["6200"], debit: "30000" },
      { accountId: A["1120"], credit: "30000" },
    ]);
  }
  F = `${org.base}/financial-models`;
});
afterAll(async () => {
  await ctx.app.close();
});

describe("financial models", () => {
  it("suggests a start from the books and projects three balanced statements", async () => {
    const s = (
      await ctx.http().get(`${F}/suggestion`).set(viewer.auth).expect(200)
    ).body;
    expect(s.opening.cash).toBe("680000.00");
    expect(s.assumptions).toMatchObject({
      startMonth: thisMonth,
      monthlyRevenue: "90000.00",
      grossMarginPercent: "100.0",
    });
    expect(s.assumptions.opex[0].monthly).toBe("30000.00");
    await ctx
      .http()
      .post(F)
      .set(viewer.auth)
      .send({
        name: "x",
        scenario: "BASE",
        note: "x",
        assumptions: s.assumptions,
      })
      .expect(403);

    const a = {
      ...s.assumptions,
      months: 24,
      revenueGrowthPercent: "3",
      grossMarginPercent: "70",
      headcount: [
        {
          role: "Analysts",
          count: 2,
          monthlyCostPerHead: "20000",
          fromMonth: thisMonth,
          toMonth: null,
        },
      ],
      capex: [
        {
          name: "Laptops",
          amount: "60000",
          month: thisMonth,
          usefulLifeMonths: 36,
        },
      ],
      receivableDays: 30,
      payableDays: 15,
    };
    const bad = await ctx
      .http()
      .post(F)
      .set(owner.auth)
      .send({
        name: "Plan",
        scenario: "BASE",
        note: "",
        assumptions: { ...a, months: 90 },
      })
      .expect(422);
    expect(bad.body.message).toMatch(
      /Project 1 to 60 months; Say what this version is for/,
    );
    const m = (
      await ctx
        .http()
        .post(F)
        .set(owner.auth)
        .send({
          name: "Plan 2027",
          scenario: "BASE",
          note: "First plan",
          assumptions: a,
        })
        .expect(201)
    ).body;
    expect(m).toMatchObject({
      reference: "FM-001",
      balanced: true,
      versions: 1,
    });
    expect(m.version.openingAsOf).toBe(
      new Date(
        Date.UTC(
          Number(thisMonth.slice(0, 4)),
          Number(thisMonth.slice(5, 7)) - 1,
          0,
        ),
      )
        .toISOString()
        .slice(0, 10),
    );
    expect(m.openingEquity).toBe("680000.00");
    expect(m.months).toHaveLength(24);
    const m1 = m.months[0];
    expect(m1.income).toMatchObject({
      revenue: "90000.00",
      grossProfit: "63000.00",
      payroll: "40000.00",
    });
    expect(m1.balance.difference).toBe("0.00");
    expect(m1.cashFlow.investing).toBe("-60000.00");
    expect(m.years.length).toBeGreaterThanOrEqual(2);
    expect(m.quarters.length).toBeGreaterThanOrEqual(8);
  });

  it("keeps versions, compares them, stresses drivers and rolls forward", async () => {
    const list = (await ctx.http().get(F).set(viewer.auth).expect(200)).body;
    const id = list[0].id;
    const v1 = (await ctx.http().get(`${F}/${id}`).set(owner.auth).expect(200))
      .body;
    const up = { ...v1.version.assumptions, revenueGrowthPercent: "5" };
    const v2 = (
      await ctx
        .http()
        .post(`${F}/${id}/versions`)
        .set(owner.auth)
        .send({ scenario: "UPSIDE", note: "Faster growth", assumptions: up })
        .expect(201)
    ).body;
    expect(v2.version).toMatchObject({ version: 2, scenario: "UPSIDE" });
    expect(v2.history.map((h: { version: number }) => h.version)).toEqual([
      1, 2,
    ]);
    // Version 1 is unchanged.
    const again = (
      await ctx.http().get(`${F}/${id}?version=1`).set(owner.auth).expect(200)
    ).body;
    expect(again.version.assumptions.revenueGrowthPercent).toBe("3");
    const cmp = (
      await ctx
        .http()
        .get(`${F}/${id}/compare?a=1&b=2`)
        .set(viewer.auth)
        .expect(200)
    ).body;
    const rev = cmp.rows.find(
      (r: { metric: string }) => r.metric === "revenue",
    );
    expect(Number(rev.change)).toBeGreaterThan(0);
    const sens = (
      await ctx
        .http()
        .get(`${F}/${id}/sensitivity?step=20`)
        .set(viewer.auth)
        .expect(200)
    ).body;
    expect(sens.rows).toHaveLength(7);
    expect(
      sens.rows.find((r: { driver: string }) => r.driver === "receivableDays")
        .netIncomeSwing,
    ).toBe("0.00");
    // Already starts this month: nothing to roll.
    await ctx
      .http()
      .post(`${F}/${id}/roll-forward`)
      .set(owner.auth)
      .expect(409);
    // A model that started three months ago rolls forward to this month, opened from the books.
    const old = { ...v1.version.assumptions, startMonth: shift(thisMonth, -3) };
    const m2 = (
      await ctx
        .http()
        .post(F)
        .set(owner.auth)
        .send({
          name: "Old plan",
          scenario: "BASE",
          note: "Last quarter's plan",
          assumptions: old,
        })
        .expect(201)
    ).body;
    expect(m2.version.opening.cash).toBe("500000.00");
    const rolled = (
      await ctx
        .http()
        .post(`${F}/${m2.id}/roll-forward`)
        .set(owner.auth)
        .expect(201)
    ).body;
    expect(rolled.version).toMatchObject({
      version: 2,
      note: `Rolled forward to ${thisMonth}`,
    });
    expect(rolled.version.assumptions.startMonth).toBe(thisMonth);
    expect(rolled.version.opening.cash).toBe("680000.00");
    expect(rolled.balanced).toBe(true);
  });

  it("works out unit economics", async () => {
    const u = (
      await ctx
        .http()
        .post(`${F}/unit-economics`)
        .set(viewer.auth)
        .send({
          revenuePerCustomerMonthly: "2000",
          grossMarginPercent: "75",
          monthlyChurnPercent: "2.5",
          acquisitionCost: "15000",
        })
        .expect(200)
    ).body;
    expect(u).toEqual({
      contributionPerMonth: "1500.00",
      lifetimeMonths: "40.0",
      lifetimeValue: "60000.00",
      ltvToCac: "4.00",
      paybackMonths: "10.0",
      healthy: true,
    });
  });
});
