import { fiscalYearForDate } from "@talk2tax/accounting-engine";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { bootApp, createOrg, Ctx, registerUser, TestUser } from "./helpers";

/**
 * The CEO command centre against the real API and database (CMD-001 to CMD-038): figures for a
 * period against the period before, sliced by department, project, business unit and customer
 * segment, in another currency, and a figure explained down to its postings.
 */
const T = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
const monthStart = (back: number) => {
  const d = new Date(
    Date.UTC(Number(T.slice(0, 4)), Number(T.slice(5, 7)) - 1 - back, 1),
  );
  return d.toISOString().slice(0, 10);
};
const monthEndOf = (start: string) => {
  const d = new Date(
    Date.UTC(Number(start.slice(0, 4)), Number(start.slice(5, 7)), 0),
  );
  return d.toISOString().slice(0, 10);
};
const M = monthStart(2);
const P = monthStart(3);
const day = (start: string, d: number) =>
  `${start.slice(0, 8)}${String(d).padStart(2, "0")}`;

let ctx: Ctx;
let owner: TestUser;
let viewer: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
let C: string;
let sales: string;
let ops: string;
let proj: string;
let q: string;

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, "Command Owner");
  viewer = await registerUser(ctx, "Command Viewer");
  org = await createOrg(ctx, owner, { name: "Command Co" });
  await ctx
    .http()
    .post(`${org.base}/members`)
    .set(owner.auth)
    .send({ email: viewer.email, role: "VIEWER" })
    .expect(201);
  const fy = fiscalYearForDate(T, 4);
  for (const y of [fy - 1, fy, fy + 1])
    await ctx
      .http()
      .post(`${org.base}/periods/fiscal-years`)
      .set(owner.auth)
      .send({ fiscalYear: y });
  const dim = async (type: string, code: string, name: string) =>
    (
      await ctx
        .http()
        .post(`${org.base}/dimensions`)
        .set(owner.auth)
        .send({ type, code, name })
        .expect(201)
    ).body.id as string;
  sales = await dim("DEPARTMENT", "SAL", "Sales");
  ops = await dim("DEPARTMENT", "OPS", "Operations");
  proj = await dim("PROJECT", "P1", "Launch");
  await ctx
    .http()
    .post(`${org.base}/financial-tags`)
    .set(owner.auth)
    .send({
      key: "business_unit",
      label: "Business unit",
      values: [
        { code: "RETAIL", name: "Retail" },
        { code: "B2B", name: "Wholesale" },
      ],
    })
    .expect(201);
  const j = (date: string, lines: Record<string, unknown>[]) =>
    ctx
      .http()
      .post(`${org.base}/journals`)
      .set(owner.auth)
      .send({ date, memo: "Command test", post: true, lines })
      .expect(201);
  const A = org.acc;
  // The month before: revenue 100,000 (sales), rent 10,000 (ops).
  await j(day(P, 10), [
    { accountId: A["1120"], debit: "100000" },
    {
      accountId: A["4100"],
      credit: "100000",
      departmentId: sales,
      dimensions: { business_unit: "RETAIL" },
    },
  ]);
  await j(day(P, 12), [
    { accountId: A["6200"], debit: "10000", departmentId: ops },
    { accountId: A["1120"], credit: "10000" },
  ]);
  // The month: revenue 80,000 (60,000 sales retail, 20,000 project wholesale), rent 15,000, salaries 20,000.
  await j(day(M, 5), [
    { accountId: A["1120"], debit: "80000" },
    {
      accountId: A["4100"],
      credit: "60000",
      departmentId: sales,
      dimensions: { business_unit: "RETAIL" },
    },
    {
      accountId: A["4100"],
      credit: "20000",
      projectId: proj,
      dimensions: { business_unit: "B2B" },
    },
  ]);
  await j(day(M, 7), [
    { accountId: A["6200"], debit: "15000", departmentId: ops },
    { accountId: A["6100"], debit: "20000", departmentId: ops },
    { accountId: A["1120"], credit: "35000" },
  ]);
  C = `${org.base}/command-center`;
  q = `from=${M}&to=${monthEndOf(M)}`;
});
afterAll(async () => {
  await ctx.app.close();
});

const tile = (d: { tiles: { key: string }[] }, key: string) =>
  d.tiles.find((t) => t.key === key) as Record<string, string>;

describe("CEO command centre", () => {
  it("shows the period against the one before, with balances, trend and slices", async () => {
    const d = (await ctx.http().get(`${C}?${q}`).set(viewer.auth).expect(200))
      .body;
    expect(d.period.previous).toEqual({ from: P, to: monthEndOf(P) });
    expect(tile(d, "revenue")).toMatchObject({
      value: "80000.00",
      previous: "100000.00",
      change: "-20000.00",
      changePercent: "-20.0",
    });
    expect(tile(d, "netProfit")).toMatchObject({
      value: "45000.00",
      previous: "90000.00",
    });
    expect(tile(d, "operatingExpenses")).toMatchObject({
      value: "35000.00",
      better: "LOWER",
    });
    expect(tile(d, "cash")).toMatchObject({ value: "135000.00", scope: "ORG" });
    expect(d.margins).toEqual({ gross: "100.0", net: "56.2" });
    expect(
      d.departments.map((x: { code: string; profit: string }) => [
        x.code,
        x.profit,
      ]),
    ).toEqual([
      ["SAL", "60000.00"],
      ["OPS", "-35000.00"],
    ]);
    expect(d.projects).toEqual([
      expect.objectContaining({ code: "P1", revenue: "20000.00" }),
    ]);
    expect(d.businessUnits.tag.key).toBe("business_unit");
    expect(
      d.businessUnits.rows.map((r: { code: string; revenue: string }) => [
        r.code,
        r.revenue,
      ]),
    ).toEqual([
      ["RETAIL", "60000.00"],
      ["B2B", "20000.00"],
    ]);
    expect(d.trend).toEqual([
      {
        month: M.slice(0, 7),
        revenue: "80000.00",
        expenses: "35000.00",
        netProfit: "45000.00",
      },
    ]);
    expect(typeof d.health.score).toBe("number");
    expect(d.options.departments).toHaveLength(2);
    expect(d.options.organisations).toEqual([
      expect.objectContaining({ name: "Command Co" }),
    ]);
  });

  it("slices consistently by department and business unit, and says what is not split", async () => {
    const d = (
      await ctx
        .http()
        .get(`${C}?${q}&departmentId=${ops}`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(tile(d, "revenue").value).toBe("0.00");
    expect(tile(d, "netProfit").value).toBe("-35000.00");
    // The department table still lists every department so the slice can be changed.
    expect(d.departments).toHaveLength(2);
    expect(d.trend[0].expenses).toBe("35000.00");
    expect(d.notSplit[0]).toMatch(/whole organisation/);
    const u = (
      await ctx
        .http()
        .get(`${C}?${q}&tagKey=business_unit&tagValue=B2B`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(tile(u, "revenue").value).toBe("20000.00");
    expect(u.projects[0].revenue).toBe("20000.00");
  });

  it("shows figures in another currency at the latest rate, and refuses one without a rate", async () => {
    const bad = await ctx
      .http()
      .get(`${C}?${q}&currency=USD`)
      .set(owner.auth)
      .expect(422);
    expect(bad.body.error).toBe("NO_RATE");
    await ctx
      .http()
      .put(`${org.base}/fx/rates`)
      .set(owner.auth)
      .send({ currency: "USD", date: M, rate: "80" })
      .expect(200);
    const d = (
      await ctx.http().get(`${C}?${q}&currency=USD`).set(owner.auth).expect(200)
    ).body;
    expect(d.currency).toMatchObject({
      display: "USD",
      functional: "INR",
      rate: "80",
    });
    expect(tile(d, "revenue").value).toBe("1000.00");
    expect(d.options.currencies).toEqual(["INR", "USD"]);
  });

  it("explains a figure down to its postings", async () => {
    const e = (
      await ctx
        .http()
        .get(`${C}/explain/netProfit?${q}`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(e).toMatchObject({
      current: "45000.00",
      previous: "90000.00",
      change: "-45000.00",
      percent: "-50.0",
    });
    expect(
      e.contributors.map((c: { code: string; change: string }) => [
        c.code,
        c.change,
      ]),
    ).toEqual([
      ["4100", "-20000.00"],
      ["6100", "-20000.00"],
      ["6200", "-5000.00"],
    ]);
    expect(e.transactions.length).toBeGreaterThan(0);
    expect(e.transactions[0]).toMatchObject({
      amount: "60000.00",
      account: expect.objectContaining({ code: "4100" }),
    });
    expect(e.investigate.join(" ")).toMatch(/fell by 20000\.00/);
    expect(e.actions.length).toBeGreaterThan(0);
    await ctx.http().get(`${C}/explain/cash?${q}`).set(owner.auth).expect(400);
  });
});
