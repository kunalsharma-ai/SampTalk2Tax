import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { todayIst } from "../src/cash-flow/cash-flow.service";
import { bootApp, createOrg, Ctx, registerUser, TestUser } from "./helpers";

/**
 * VCFO-018 against the real API and database: the virtual CFO's "How do we compare with similar
 * businesses?" answer before joining benchmarking (how to join) and after (ratios against the
 * peer median of the narrowest group with enough peers). The pool is platform-wide, so this file
 * starts from an empty one.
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
const ask = async () =>
  (
    await ctx
      .http()
      .get(`${org.base}/cfo/questions/PEER_COMPARISON`)
      .set(viewer.auth)
      .expect(200)
  ).body;

beforeAll(async () => {
  ctx = await bootApp({ BENCHMARK_PRIVACY_EPSILON: "0" });
  await ctx.prisma.benchmarkContribution.deleteMany();
  owner = await registerUser(ctx, "Peer Owner");
  viewer = await registerUser(ctx, "Peer Viewer");
  org = await createOrg(ctx, owner, { name: "Peer Compare Traders" });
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
        memo: "Peer test",
        lines: [
          { accountId: org.acc[debit], debit: amount },
          { accountId: org.acc[credit], credit: amount },
        ],
      })
      .expect(201);
  await journal("1120", "3100", "500000.00");
  await journal("1120", "4100", "300000.00");
  await journal("5000", "1120", "120000.00");
  await journal("6200", "1120", "30000.00");
});
afterAll(async () => {
  await ctx?.prisma.benchmarkContribution.deleteMany();
  await ctx?.app.close();
});

describe("peer comparison in the virtual CFO (VCFO-018)", () => {
  it("is one of the questions, and says how to join before the organisation takes part", async () => {
    const list = (
      await ctx
        .http()
        .get(`${org.base}/cfo/assessment`)
        .set(viewer.auth)
        .expect(200)
    ).body;
    expect(list.questions.map((q: { key: string }) => q.key)).toContain(
      "PEER_COMPARISON",
    );
    const a = await ask();
    expect(a).toMatchObject({
      key: "PEER_COMPARISON",
      verdict: "NO_DATA",
      title: "Not comparing with peers yet",
    });
    expect(a.actions[0]).toMatchObject({ path: "/benchmarking" });
  });

  it("compares shared ratios with the peer median once it takes part", async () => {
    await ctx
      .http()
      .put(`${org.base}/benchmarking/participation`)
      .set(owner.auth)
      .send({
        industry: "RETAIL",
        sizeBand: "SMALL",
        headcount: 4,
        metrics: ["GROSS_MARGIN", "NET_MARGIN"],
        consent: true,
      })
      .expect(200);
    const thin = await ask();
    expect(thin.title).toBe("Not enough peers to compare yet");
    // Gross margin here is 60% (300,000 revenue, 120,000 cost of sales); peers are at 30% to 35%.
    for (const gm of ["30.0", "31.0", "32.0", "33.0", "34.0", "35.0"])
      await ctx.prisma.benchmarkContribution.create({
        data: {
          participantKey: randomUUID(),
          period: L,
          industry: "RETAIL",
          sizeBand: "SMALL",
          countryCode: "IN",
          currency: "INR",
          isSynthetic: false,
          metrics: { GROSS_MARGIN: gm, NET_MARGIN: "90.0" },
        },
      });
    const a = await ask();
    expect(a.title).toBe("1 of 2 ratios better than similar businesses");
    expect(a.table.rows.map((r: { ratio: string }) => r.ratio)).toEqual([
      "Gross margin",
      "Net margin",
    ]);
    expect(a.table.rows[0]).toMatchObject({
      you: "60.0%",
      median: "32.5%",
      group: "Retail, 11 to 50 people, IN",
    });
    expect(a.summary).toContain("stronger on gross margin");
    expect(a.summary).toContain("weaker on net margin");
    expect(a.actions[0].text).toContain("net margin");
  });
});
