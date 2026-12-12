import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { bootApp, createOrg, Ctx, registerUser, TestUser } from "./helpers";

/**
 * Investment tracking (TRS-012) against the real API and database: holdings with checked accounts,
 * purchases, income and a sale posted at weighted-average cost with the gain, recorded prices
 * (not posted) and the value not yet realised, reversals of the latest trade, the portfolio with
 * fixed deposits alongside, and who can do what.
 */
let ctx: Ctx;
let owner: TestUser;
let viewer: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
let I: string;
const T = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
const shift = (days: number) =>
  new Date(Date.parse(`${T}T00:00:00Z`) + days * 86_400_000)
    .toISOString()
    .slice(0, 10);
const acc: Record<string, string> = {};
const balance = async (code: string) => {
  const tb = (
    await ctx
      .http()
      .get(`${org.base}/reports/trial-balance`)
      .query({ asOf: T })
      .set(owner.auth)
      .expect(200)
  ).body;
  const row = tb.rows.find((r: { code: string }) => r.code === code);
  return row
    ? (Number(row.netDebit) - Number(row.netCredit)).toFixed(2)
    : "0.00";
};
type Inv = {
  id: string;
  number: string;
  position: Record<string, unknown>;
  flags: { kind: string }[];
  events: {
    id: string;
    kind: string;
    gain: string | null;
    entryId: string | null;
    canReverse: boolean;
    reversedOn: string | null;
  }[];
};
let fund: Inv;
const record = async (
  body: Record<string, unknown>,
  status = 201,
  who = owner,
) => {
  const r = await ctx
    .http()
    .post(`${I}/${fund.id}/events`)
    .set(who.auth)
    .send(body);
  if (r.status !== status)
    throw new Error(
      `expected ${status}, got ${r.status}: ${JSON.stringify(r.body)}`,
    );
  return r.body;
};

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, "Investment Owner");
  viewer = await registerUser(ctx, "Investment Viewer");
  org = await createOrg(ctx, owner, { name: "Investing Pvt Ltd" });
  I = `${org.base}/investments`;
  await ctx
    .http()
    .post(`${org.base}/members`)
    .set(owner.auth)
    .send({ email: viewer.email, role: "VIEWER" })
    .expect(201);
  acc.inv = (
    await ctx
      .http()
      .post(`${org.base}/accounts`)
      .set(owner.auth)
      .send({
        code: "1180",
        name: "Current investments",
        type: "ASSET",
        subtype: "OTHER_CURRENT_ASSET",
      })
      .expect(201)
  ).body.id;
  acc.gain = (
    await ctx
      .http()
      .post(`${org.base}/accounts`)
      .set(owner.auth)
      .send({
        code: "4910",
        name: "Gain or loss on investments",
        type: "REVENUE",
        subtype: "OTHER_INCOME",
      })
      .expect(201)
  ).body.id;
  const all = (
    await ctx.http().get(`${org.base}/accounts`).set(owner.auth).expect(200)
  ).body;
  const cap = all.find((a: { code: string }) => a.code === "3100").id;
  await ctx
    .http()
    .post(`${org.base}/journals`)
    .set(owner.auth)
    .send({
      date: shift(-90),
      memo: "Capital",
      post: true,
      lines: [
        { accountId: org.acc["1120"], debit: "500000.00" },
        { accountId: cap, credit: "500000.00" },
      ],
    })
    .expect(201);
});
afterAll(async () => {
  await ctx?.app.close();
});

const body = (o: Record<string, unknown> = {}) => ({
  name: "Liquid fund growth",
  kind: "MUTUAL_FUND",
  issuer: "Fund House A",
  identifier: "INF000A01",
  investmentAccountId: acc.inv,
  bankAccountId: org.acc["1120"],
  incomeAccountId: org.acc["4900"],
  gainAccountId: acc.gain,
  ...o,
});

describe("investments", () => {
  it("checks each account and records the holding", async () => {
    const choices = (
      await ctx.http().get(`${I}/accounts`).set(viewer.auth).expect(200)
    ).body;
    expect(choices.investment.map((a: { code: string }) => a.code)).toContain(
      "1180",
    );
    const wrong = await ctx
      .http()
      .post(I)
      .set(owner.auth)
      .send(body({ investmentAccountId: org.acc["1120"] }))
      .expect(422);
    expect(wrong.body.message).toContain("investment account");
    await ctx.http().post(I).set(viewer.auth).send(body()).expect(403);
    fund = (await ctx.http().post(I).set(owner.auth).send(body()).expect(201))
      .body;
    expect(fund.number).toBe("INV-000001");
  });

  it("posts purchases, income and a sale at weighted-average cost with the gain", async () => {
    await record(
      { kind: "SELL", date: shift(-60), units: "1", amount: "1" },
      422,
    );
    await record(
      { kind: "BUY", date: shift(-60), units: "100", amount: "10000" },
      201,
      owner,
    );
    await record(
      { kind: "BUY", date: shift(-61), units: "1", amount: "1" },
      422,
    );
    await record(
      { kind: "BUY", date: shift(-40), units: "50", amount: "6500" },
      403,
      viewer,
    );
    await record({
      kind: "BUY",
      date: shift(-40),
      units: "50",
      amount: "6500",
    });
    await record({ kind: "INCOME", date: shift(-30), amount: "300" }, 422);
    await record({
      kind: "INCOME",
      date: shift(-30),
      amount: "300",
      incomeKind: "DIVIDEND",
    });
    await record(
      { kind: "SELL", date: shift(-10), units: "151", amount: "1" },
      422,
    );
    fund = await record({
      kind: "SELL",
      date: shift(-10),
      units: "60",
      amount: "7800",
    });
    expect(fund.position).toMatchObject({
      units: "90",
      cost: "9900.00",
      averageCost: "110",
      realised: "1200.00",
      income: "300.00",
      marketValue: null,
    });
    expect(fund.events.at(-1)!.gain).toBe("1200.00");
    expect(await balance("1180")).toBe("9900.00");
    expect(await balance("4910")).toBe("-1200.00");
    expect(await balance("1120")).toBe(
      (500000 - 16500 + 300 + 7800).toFixed(2),
    );
    expect(fund.flags.map((f) => f.kind)).toEqual(["NO_PRICE"]);
  });

  it("records a price without posting and shows the value not yet realised", async () => {
    fund = await record({ kind: "PRICE", date: shift(-2), price: "125.5" });
    expect(fund.position).toMatchObject({
      marketValue: "11295.00",
      unrealised: "1395.00",
    });
    expect(fund.events.at(-1)!.entryId).toBeNull();
    expect(await balance("1180")).toBe("9900.00");
    await record({ kind: "PRICE", date: shift(1), price: "1" }, 422);
  });

  it("reverses only the latest trade, with its journal", async () => {
    const buy = fund.events.find((e) => e.kind === "BUY")!;
    expect(
      (
        await ctx
          .http()
          .post(`${I}/${fund.id}/events/${buy.id}/reverse`)
          .set(owner.auth)
          .send({ date: T })
          .expect(409)
      ).body.error,
    ).toBe("NOT_LATEST");
    const sale = fund.events.find((e) => e.kind === "SELL")!;
    expect(sale.canReverse).toBe(true);
    fund = (
      await ctx
        .http()
        .post(`${I}/${fund.id}/events/${sale.id}/reverse`)
        .set(owner.auth)
        .send({ date: T })
        .expect(200)
    ).body;
    expect(fund.position).toMatchObject({
      units: "150",
      cost: "16500.00",
      realised: "0.00",
    });
    expect(await balance("4910")).toBe("0.00");
    await ctx
      .http()
      .post(`${I}/${fund.id}/events/${sale.id}/reverse`)
      .set(owner.auth)
      .send({ date: T })
      .expect(409);
  });

  it("shows the portfolio with fixed deposits alongside, and audits", async () => {
    const fdAcc = (
      await ctx
        .http()
        .post(`${org.base}/accounts`)
        .set(owner.auth)
        .send({
          code: "1160",
          name: "Fixed Deposits",
          type: "ASSET",
          subtype: "OTHER_CURRENT_ASSET",
        })
        .expect(201)
    ).body.id;
    const accrued = (
      await ctx
        .http()
        .post(`${org.base}/accounts`)
        .set(owner.auth)
        .send({
          code: "1170",
          name: "Interest Accrued",
          type: "ASSET",
          subtype: "OTHER_CURRENT_ASSET",
        })
        .expect(201)
    ).body.id;
    await ctx
      .http()
      .post(`${org.base}/deposits`)
      .set(owner.auth)
      .send({
        name: "FD",
        institution: "Bank B",
        principal: "100000.00",
        annualRate: "7",
        compounding: "SIMPLE",
        startDate: T,
        maturityDate: shift(20),
        bankAccountId: org.acc["1120"],
        depositAccountId: fdAcc,
        accruedInterestAccountId: accrued,
        interestIncomeAccountId: org.acc["4900"],
      })
      .expect(201);
    const list = (await ctx.http().get(I).set(viewer.auth).expect(200)).body;
    expect(list.deposits).toBe(1);
    // The fund at 150 × 125.5 and the deposit at its principal.
    expect(list.portfolio).toMatchObject({
      cost: "116500.00",
      value: "118825.00",
      income12m: "300.00",
      noMaturity: "18825.00",
    });
    expect(list.portfolio.ladder[0]).toMatchObject({
      key: "UP_TO_30",
      value: "100000.00",
      count: 1,
    });
    expect(
      list.portfolio.byIssuer.map(
        (r: { key: string; concentrated: boolean }) => [r.key, r.concentrated],
      ),
    ).toEqual([
      ["Bank B", true],
      ["Fund House A", false],
    ]);
    const audit = (
      await ctx
        .http()
        .get(`${org.base}/audit-events?entityType=investment&limit=100`)
        .set(owner.auth)
        .expect(200)
    ).body;
    const actions = (Array.isArray(audit) ? audit : audit.items).map(
      (e: { action: string }) => e.action,
    );
    expect(actions).toEqual(
      expect.arrayContaining([
        "investment.created",
        "investment.trade_posted",
        "investment.price_recorded",
        "investment.event_reversed",
      ]),
    );
  });
});
