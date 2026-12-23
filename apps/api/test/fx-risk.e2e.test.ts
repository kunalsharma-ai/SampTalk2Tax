import { addDays } from "@talk2tax/accounting-engine";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { bootApp, createOrg, Ctx, registerUser, TestUser } from "./helpers";

/**
 * Currency risk (TRS-014) and FX exposure alerts (TRS-022) against the real API and database: the
 * net USD position at the latest rate against what the books carry, the 30-day move, sensitivity,
 * findings against limits, the FX_EXPOSURE alert rule, permissions and tenant isolation.
 */
const T = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);

let ctx: Ctx;
let owner: TestUser;
let viewer: TestUser;
let outsider: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
let other: Awaited<ReturnType<typeof createOrg>>;
let usd: string;

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, "FX Risk Owner");
  viewer = await registerUser(ctx, "FX Risk Viewer");
  outsider = await registerUser(ctx, "FX Risk Outsider");
  org = await createOrg(ctx, owner, { name: "Currency Exposed Pvt Ltd" });
  other = await createOrg(ctx, outsider, { name: "Other FX Ltd" });
  await ctx
    .http()
    .post(`${org.base}/members`)
    .set(owner.auth)
    .send({ email: viewer.email, role: "VIEWER" })
    .expect(201);
  for (const [d, rate] of [
    [-40, "84.00"],
    [-31, "83.00"],
    [-1, "80.00"],
  ] as const)
    await ctx
      .http()
      .put(`${org.base}/fx/rates`)
      .set(owner.auth)
      .send({ currency: "USD", date: addDays(T, d), rate })
      .expect(200);
  usd = (
    await ctx
      .http()
      .post(`${org.base}/accounts`)
      .set(owner.auth)
      .send({
        code: "1130",
        name: "USD Account",
        type: "ASSET",
        subtype: "BANK",
      })
      .expect(201)
  ).body.id;
  await ctx
    .http()
    .put(`${org.base}/banking/accounts/${usd}/currency`)
    .set(owner.auth)
    .send({ currency: "USD" })
    .expect(200);
  // USD 10,000 received when the rate was 83: carried at 8,30,000.
  await ctx
    .http()
    .post(`${org.base}/journals`)
    .set(owner.auth)
    .send({
      date: addDays(T, -20),
      memo: "Dollar capital",
      post: true,
      lines: [
        { accountId: usd, currency: "USD", debit: "10000.00" },
        { accountId: org.acc["3100"], currency: "USD", credit: "10000.00" },
      ],
    })
    .expect(201);
});
afterAll(async () => {
  await ctx?.app.close();
});

describe("currency risk", () => {
  it("values the net position at the latest rate and measures the move", async () => {
    const r = (
      await ctx.http().get(`${org.base}/fx/risk`).set(viewer.auth).expect(200)
    ).body;
    const pos = r.positions.find(
      (p: { currency: string }) => p.currency === "USD",
    );
    expect(pos).toMatchObject({
      foreign: "10000.00",
      carried: "830000.00",
      rate: "80",
      atRate: "800000.00",
      unrealised: "-30000.00",
    });
    const move = r.moves.find(
      (m: { currency: string }) => m.currency === "USD",
    );
    expect(move).toMatchObject({ change30: "-3.61", ageDays: 1 });
    expect(r.sensitivity.totals).toEqual([
      { shock: "-10", change: "-80000.00" },
      { shock: "-5", change: "-40000.00" },
      { shock: "5", change: "40000.00" },
      { shock: "10", change: "80000.00" },
    ]);
    // Default: only the 3% move is checked.
    expect(r.findings.map((f: { kind: string }) => f.kind)).toEqual([
      "RATE_MOVED",
    ]);
    const strict = (
      await ctx
        .http()
        .get(`${org.base}/fx/risk`)
        .query({ maxOpen: "500000", lossAmount: "10000", movePercent: "5" })
        .set(viewer.auth)
        .expect(200)
    ).body;
    expect(
      strict.findings.map((f: { kind: string; amount: string | null }) => [
        f.kind,
        f.amount,
      ]),
    ).toEqual([
      ["OVER_LIMIT", "300000.00"],
      ["UNREALISED_LOSS", "30000.00"],
    ]);
    await ctx
      .http()
      .get(`${org.base}/fx/risk`)
      .query({ maxOpen: "lots" })
      .set(viewer.auth)
      .expect(400);
  });

  it("raises FX exposure alerts", async () => {
    await ctx
      .http()
      .put(`${org.base}/alert-rules/FX_EXPOSURE`)
      .set(viewer.auth)
      .send({
        enabled: true,
        params: { movePercent: "3", maxOpen: "500000", lossAmount: "0" },
      })
      .expect(403);
    await ctx
      .http()
      .put(`${org.base}/alert-rules/FX_EXPOSURE`)
      .set(owner.auth)
      .send({
        enabled: true,
        params: { movePercent: "3", maxOpen: "500000", lossAmount: "0" },
      })
      .expect(200);
    await ctx
      .http()
      .post(`${org.base}/alerts/scan`)
      .set(owner.auth)
      .expect(200);
    const list = (
      await ctx
        .http()
        .get(`${org.base}/alerts`)
        .query({ status: "ACTIVE" })
        .set(owner.auth)
        .expect(200)
    ).body;
    const fx = list.alerts.filter(
      (x: { rule: string }) => x.rule === "FX_EXPOSURE",
    );
    expect(
      fx
        .map((a: { title: string; severity: string }) => [a.title, a.severity])
        .sort(),
    ).toEqual([
      ["USD moved -3.61% in 30 days", "WARNING"],
      ["USD position over the limit", "CRITICAL"],
    ]);
  });

  it("stays inside the organisation", async () => {
    await ctx.http().get(`${org.base}/fx/risk`).set(outsider.auth).expect(404);
    const r = (
      await ctx
        .http()
        .get(`${other.base}/fx/risk`)
        .set(outsider.auth)
        .expect(200)
    ).body;
    expect(r.positions).toEqual([]);
    expect(r.findings).toEqual([]);
  });
});
