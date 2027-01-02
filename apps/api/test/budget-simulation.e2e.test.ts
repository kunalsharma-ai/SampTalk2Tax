import { fiscalYearForDate } from "@talk2tax/accounting-engine";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  bootApp,
  createOrg,
  Ctx,
  registerUser,
  TestUser,
  today,
} from "./helpers";

/**
 * Budget simulations (WAR-007) against the real API and database: a saved war-room scenario set
 * against the budget for the months it projects, the default budget and choosing another,
 * permissions, tenant isolation, and nothing posted.
 */
let ctx: Ctx;
let owner: TestUser;
let viewer: TestUser;
let outsider: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
let scenarioId: string;
let v1: string;
let v2: string;
let lastMonth: string;
let FY: number;

const shift = (ym: string, n: number) => {
  const [y, m] = ym.split("-").map(Number) as [number, number];
  const t = y * 12 + m - 1 + n;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`;
};
const twelve = (v: string) => Array.from({ length: 12 }, () => v);
const journal = (debit: string, credit: string, amount: string) =>
  ctx
    .http()
    .post(`${org.base}/journals`)
    .set(owner.auth)
    .send({
      date: `${lastMonth}-15`,
      post: true,
      memo: "Simulation test",
      lines: [
        { accountId: org.acc[debit], debit: amount },
        { accountId: org.acc[credit], credit: amount },
      ],
    })
    .expect(201);
const path = () => `${org.base}/twin/scenarios/${scenarioId}/budget-simulation`;

beforeAll(async () => {
  ctx = await bootApp();
  const T = today();
  lastMonth = shift(T.slice(0, 7), -1);
  FY = fiscalYearForDate(T, 4);
  owner = await registerUser(ctx, "Simulation Owner");
  viewer = await registerUser(ctx, "Simulation Viewer");
  outsider = await registerUser(ctx, "Simulation Outsider");
  org = await createOrg(ctx, owner, { name: "Simulation Co" });
  await createOrg(ctx, outsider, { name: "Elsewhere Co" });
  await ctx
    .http()
    .post(`${org.base}/members`)
    .set(owner.auth)
    .send({ email: viewer.email, role: "VIEWER" })
    .expect(201);
  await journal("1120", "3100", "1000000.00");
  await journal("1120", "4100", "300000.00");
  await journal("5000", "1120", "120000.00");
  await journal("6100", "1120", "90000.00");
  const hire = {
    kind: "HIRING",
    count: 1,
    monthlyCostPerHead: "30000",
    fromMonth: 2,
  };
  scenarioId = (
    await ctx
      .http()
      .post(`${org.base}/twin/scenarios`)
      .set(owner.auth)
      .send({
        name: "Hire one",
        baselineMonths: 3,
        horizonMonths: 6,
        drivers: [hire],
      })
      .expect(201)
  ).body.id;
});
afterAll(async () => {
  await ctx?.app.close();
});

describe("budget simulations", () => {
  it("says there is nothing to compare before a budget exists", async () => {
    const r = (await ctx.http().get(path()).set(viewer.auth).expect(200)).body;
    expect(r.projectedFrom).toBe(shift(lastMonth, 1));
    expect(r.projectedTo).toBe(shift(lastMonth, 6));
    expect(r).toMatchObject({
      budgets: [],
      budget: null,
      simulation: null,
      scenario: { id: scenarioId, name: "Hire one" },
    });
  });

  it("sets the scenario against the budget for every month both cover", async () => {
    v1 = (
      await ctx
        .http()
        .post(`${org.base}/budgets`)
        .set(owner.auth)
        .send({ basis: "EMPTY", fiscalYear: FY, name: "Plan" })
        .expect(201)
    ).body.budget.id;
    await ctx
      .http()
      .put(`${org.base}/budgets/${v1}/lines`)
      .set(owner.auth)
      .send({
        lines: [
          { accountId: org.acc["4100"], amounts: twelve("100000") },
          { accountId: org.acc["5000"], amounts: twelve("40000") },
          { accountId: org.acc["6100"], amounts: twelve("30000") },
        ],
      })
      .expect(200);
    const journalsBefore = (
      await ctx.http().get(`${org.base}/journals`).set(owner.auth).expect(200)
    ).body;
    const r = (await ctx.http().get(path()).set(viewer.auth).expect(200)).body;
    expect(r.budgets).toEqual([
      { id: v1, fiscalYear: FY, version: 1, name: "Plan", status: "DRAFT" },
    ]);
    expect(r.budget.id).toBe(v1);
    const s = r.simulation;
    const projected = Array.from({ length: 6 }, (_, i) =>
      shift(lastMonth, i + 1),
    );
    const fyEnd = `${FY}-03`;
    const inside = projected.filter((m) => m <= fyEnd);
    expect(s.months.map((m: { month: string }) => m.month)).toEqual(inside);
    expect(s.outsideBudget).toEqual(projected.filter((m) => m > fyEnd));
    // Month 1 is the no-change month: 100,000 revenue against 70,000 costs, as budgeted.
    expect(s.months[0]).toMatchObject({
      budget: { revenue: "100000.00", expenses: "70000.00", net: "30000.00" },
      scenario: { revenue: "100000.00", expenses: "70000.00", net: "30000.00" },
      noChange: { net: "30000.00" },
    });
    expect(s.months[0].net).toMatchObject({
      variance: "0.00",
      favourable: true,
    });
    if (inside.length > 1) {
      // From month 2 the hire costs 30,000 a month more than budgeted.
      expect(s.months[1].scenario).toEqual({
        revenue: "100000.00",
        expenses: "100000.00",
        net: "0.00",
      });
      expect(s.months[1].expenses).toMatchObject({
        variance: "30000.00",
        favourable: false,
      });
      expect(s.shortfalls[0]).toEqual({ month: inside[1], amount: "30000.00" });
      expect(s.netShortfall).toBe((30000 * (inside.length - 1)).toFixed(2));
    }
    // Reading posts nothing.
    expect(
      (await ctx.http().get(`${org.base}/journals`).set(owner.auth).expect(200))
        .body,
    ).toEqual(journalsBefore);
  });

  it("uses the newest version unless another budget is chosen", async () => {
    v2 = (
      await ctx
        .http()
        .post(`${org.base}/budgets`)
        .set(owner.auth)
        .send({
          basis: "COPY",
          sourceBudgetId: v1,
          fiscalYear: FY,
          name: "Plan with hire",
        })
        .expect(201)
    ).body.budget.id;
    await ctx
      .http()
      .put(`${org.base}/budgets/${v2}/lines`)
      .set(owner.auth)
      .send({
        lines: [{ accountId: org.acc["6100"], amounts: twelve("60000") }],
      })
      .expect(200);
    const r = (await ctx.http().get(path()).set(viewer.auth).expect(200)).body;
    expect(r.budgets.map((b: { id: string }) => b.id)).toEqual([v2, v1]);
    expect(r.budget.id).toBe(v2);
    expect(r.simulation.months[0].budget.net).toBe("0.00");
    const chosen = (
      await ctx
        .http()
        .get(path())
        .query({ budgetId: v1 })
        .set(viewer.auth)
        .expect(200)
    ).body;
    expect(chosen.budget.id).toBe(v1);
    expect(chosen.simulation.months[0].budget.net).toBe("30000.00");
    const missing = await ctx
      .http()
      .get(path())
      .query({ budgetId: "00000000-0000-4000-8000-000000000000" })
      .set(viewer.auth)
      .expect(404);
    expect(missing.body.message).toMatch(/does not cover any month/);
    await ctx
      .http()
      .get(path())
      .query({ budgetId: "nope" })
      .set(viewer.auth)
      .expect(400);
  });

  it("is private to the organisation", async () => {
    await ctx.http().get(path()).set(outsider.auth).expect(404);
  });
});
