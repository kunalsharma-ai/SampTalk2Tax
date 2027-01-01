import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { todayIst } from "../src/cash-flow/cash-flow.service";
import { bootApp, createOrg, Ctx, registerUser, TestUser } from "./helpers";

/**
 * VCFO-001 thresholds against the real API and database: the virtual CFO judges with the
 * defaults until the organisation sets its own limits, then with those; bad limits are refused
 * with reasons; only members who manage budgets may change them; every change is audited.
 */
let ctx: Ctx;
let owner: TestUser;
let viewer: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
const shift = (ym: string, k: number) => {
  const [y, m] = ym.split("-").map(Number) as [number, number];
  const t = y * 12 + m - 1 + k;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`;
};
const L = shift(todayIst().slice(0, 7), -1);
const liquidity = async () => {
  const a = (
    await ctx
      .http()
      .get(`${org.base}/cfo/assessment`)
      .set(viewer.auth)
      .expect(200)
  ).body;
  return a.findings.find((f: { key: string }) => f.key === "LIQUIDITY");
};

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, "Threshold Owner");
  viewer = await registerUser(ctx, "Threshold Viewer");
  org = await createOrg(ctx, owner, { name: "Threshold Traders" });
  await ctx
    .http()
    .post(`${org.base}/members`)
    .set(owner.auth)
    .send({ email: viewer.email, role: "VIEWER" })
    .expect(201);
  const journal = (debit: string, credit: string, amount: string) =>
    ctx
      .http()
      .post(`${org.base}/journals`)
      .set(owner.auth)
      .send({
        date: `${L}-15`,
        post: true,
        memo: "Threshold test",
        lines: [
          { accountId: org.acc[debit], debit: amount },
          { accountId: org.acc[credit], credit: amount },
        ],
      })
      .expect(201);
  // Cash 700,000 against 200,000 of current liabilities: a current ratio of 3.5.
  await journal("1120", "3100", "500000.00");
  await journal("1120", "2200", "200000.00");
});

afterAll(async () => {
  await ctx?.app.close();
});

describe("virtual CFO thresholds (VCFO-001)", () => {
  it("lists every threshold with its default, none set yet", async () => {
    const r = (
      await ctx
        .http()
        .get(`${org.base}/cfo/thresholds`)
        .set(viewer.auth)
        .expect(200)
    ).body;
    const ratio = r.thresholds.find(
      (t: { key: string }) => t.key === "currentRatioWatch",
    );
    expect(ratio).toMatchObject({
      area: "LIQUIDITY",
      label: "Current ratio to watch below",
      default: 1.2,
      value: 1.2,
      custom: false,
      min: 0.5,
      max: 5,
    });
    expect(r.thresholds.every((t: { custom: boolean }) => !t.custom)).toBe(
      true,
    );
    const liq = await liquidity();
    expect(
      liq.figures.find((f: { label: string }) => f.label === "Current ratio")
        .value,
    ).toBe("3.50");
    expect(liq.verdict).toBe("GOOD");
  });

  it("judges with the organisation's own limit once set, and says so", async () => {
    const r = (
      await ctx
        .http()
        .put(`${org.base}/cfo/thresholds`)
        .set(owner.auth)
        .send({ thresholds: { currentRatioWatch: 4, runwayWatchMonths: 12 } })
        .expect(200)
    ).body;
    const ratio = r.thresholds.find(
      (t: { key: string }) => t.key === "currentRatioWatch",
    );
    expect(ratio).toMatchObject({ value: 4, custom: true });
    // Setting a value equal to the default does not store it.
    expect(
      r.thresholds.find((t: { key: string }) => t.key === "runwayWatchMonths")
        .custom,
    ).toBe(false);
    const liq = await liquidity();
    expect(liq.verdict).toBe("WATCH");
    expect(liq.assumptions).toContain(
      "Your threshold: current ratio to watch below 4 (default 1.2).",
    );
    const events = await ctx.prisma.auditEvent.findMany({
      where: { orgId: org.orgId, action: "cfo_thresholds.changed" },
    });
    expect(events).toHaveLength(1);
    expect(events[0].data).toMatchObject({
      before: {},
      after: { currentRatioWatch: 4 },
    });
  });

  it("refuses bad limits with the reasons and keeps the old ones", async () => {
    const bad = await ctx
      .http()
      .put(`${org.base}/cfo/thresholds`)
      .set(owner.auth)
      .send({ thresholds: { runwayActMonths: 20, currentRatioWatch: 9 } })
      .expect(422);
    expect(bad.body.error).toBe("INVALID_CFO_THRESHOLDS");
    expect(JSON.stringify(bad.body)).toContain(
      "Current ratio to watch below must be between 0.5 and 5",
    );
    const order = await ctx
      .http()
      .put(`${org.base}/cfo/thresholds`)
      .set(owner.auth)
      .send({ thresholds: { runwayActMonths: 20 } })
      .expect(422);
    expect(JSON.stringify(order.body)).toContain(
      "Runway to act below (20) must be below runway to watch below (12)",
    );
    await ctx
      .http()
      .put(`${org.base}/cfo/thresholds`)
      .set(owner.auth)
      .send({ thresholds: { nope: 1 } })
      .expect(422);
    expect((await liquidity()).verdict).toBe("WATCH");
  });

  it("lets only members who manage budgets change them", async () => {
    await ctx
      .http()
      .put(`${org.base}/cfo/thresholds`)
      .set(viewer.auth)
      .send({ thresholds: {} })
      .expect(403);
  });

  it("goes back to the defaults when the limits are cleared", async () => {
    const r = (
      await ctx
        .http()
        .put(`${org.base}/cfo/thresholds`)
        .set(owner.auth)
        .send({ thresholds: {} })
        .expect(200)
    ).body;
    expect(r.thresholds.every((t: { custom: boolean }) => !t.custom)).toBe(
      true,
    );
    expect((await liquidity()).verdict).toBe("GOOD");
  });
});
