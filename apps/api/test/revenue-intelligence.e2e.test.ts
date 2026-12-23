import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { tenantStorage } from "../src/common/tenant-context";
import {
  bootApp,
  createOrg,
  Ctx,
  registerUser,
  TestUser,
  today,
} from "./helpers";
import { sqlWrite } from "./sql-writes";

/**
 * Revenue intelligence (LEAK-001..015) against the real API and database: findings from real
 * records (a rate billed below the customer's last price, a part payment left open, a draft
 * invoice never sent), each with its records and assumptions; reviews with a reason kept as
 * recorded; permissions and tenant isolation.
 */
const T = today();
const addDays = (d: string, n: number) =>
  new Date(Date.parse(d) + n * 86_400_000).toISOString().slice(0, 10);

let ctx: Ctx;
let owner: TestUser;
let viewer: TestUser;
let outsider: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
const ids: Record<string, string> = {};
const U = () => `${org.base}/revenue-intelligence`;
const raw = (sql: string, ...args: unknown[]) =>
  sqlWrite(ctx, sql, args, { bypass: true });
const line = (
  unitPrice: string,
  quantity = "1",
  description = "Audit retainer",
) => ({ accountId: org.acc["4100"], description, quantity, unitPrice });
type Finding = {
  key: string;
  category: string;
  affected: string;
  recoverable: string;
  sources: { kind: string; id: string }[];
  assumptions: string[];
  review: unknown;
};
const report = async () =>
  (await ctx.http().get(U()).set(viewer.auth).expect(200)).body as {
    findings: Finding[];
    totals: { currency: string; affected: string; recoverable: string }[];
    counts: { open: number; reviewed: number };
    categories: { category: string; checked: boolean }[];
    skipped: unknown[];
    can: { review: boolean };
  };
const invoice = async (
  contactId: string,
  issueDate: string,
  lines: ReturnType<typeof line>[],
) =>
  (
    await ctx
      .http()
      .post(`${org.base}/sales/documents`)
      .set(owner.auth)
      .send({ kind: "INVOICE", contactId, issueDate, lines, post: true })
      .expect(201)
  ).body;

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, "Leak Owner");
  viewer = await registerUser(ctx, "Leak Viewer");
  outsider = await registerUser(ctx, "Leak Outsider");
  org = await createOrg(ctx, owner, { name: "Sahyadri Advisors" });
  await createOrg(ctx, outsider, { name: "Other Org" });
  await ctx
    .http()
    .post(`${org.base}/members`)
    .set(owner.auth)
    .send({ email: viewer.email, role: "VIEWER" })
    .expect(201);
  const contact = async (name: string) =>
    (
      await ctx
        .http()
        .post(`${org.base}/contacts`)
        .set(owner.auth)
        .send({ name, isCustomer: true })
        .expect(201)
    ).body.id as string;
  ids.kulkarni = await contact("Kulkarni Exports");
  ids.joshi = await contact("Joshi Foods");

  // Billed 50,000 last time; 40,000 this time with no agreed change.
  ids.first = (
    await invoice(ids.kulkarni, addDays(T, -60), [line("50000.00")])
  ).id;
  ids.cheaper = (
    await invoice(ids.kulkarni, addDays(T, -20), [line("40000.00", "2")])
  ).id;
  // A 2% fall is within tolerance and not flagged.
  await invoice(ids.joshi, addDays(T, -50), [
    line("10000.00", "1", "Bookkeeping"),
  ]);
  ids.close = (
    await invoice(ids.joshi, addDays(T, -10), [
      line("9800.00", "1", "Bookkeeping"),
    ])
  ).id;

  // Part-paid 75 days ago, the rest never chased.
  const short = await invoice(ids.joshi, addDays(T, -90), [
    line("25000.00", "1", "Tax filing"),
  ]);
  ids.short = short.id;
  await ctx
    .http()
    .post(`${org.base}/sales/payments`)
    .set(owner.auth)
    .send({
      contactId: ids.joshi,
      date: addDays(T, -75),
      bankAccountId: org.acc["1120"],
      amount: "24000.00",
      allocations: [{ documentId: short.id, amount: "24000.00" }],
    })
    .expect(201);

  // A draft invoice dated 10 days ago, never sent.
  ids.draft = (
    await ctx
      .http()
      .post(`${org.base}/sales/documents`)
      .set(owner.auth)
      .send({
        kind: "INVOICE",
        contactId: ids.joshi,
        issueDate: addDays(T, -10),
        lines: [line("7500.00", "1", "Payroll run")],
      })
      .expect(201)
  ).body.id;
});
afterAll(async () => {
  await ctx?.app.close();
});

describe("revenue intelligence", () => {
  it("finds leakage from the real records, each with its records and assumptions", async () => {
    const r = await report();
    const rate = r.findings.find(
      (f) => f.key === `INCORRECT_RATE:${ids.cheaper}:1`,
    )!;
    expect(rate).toMatchObject({
      category: "INCORRECT_RATE",
      affected: "20000.00",
      recoverable: "20000.00",
      confidence: "MEDIUM",
      review: null,
    });
    expect(rate.sources.map((s) => s.id)).toEqual([ids.cheaper, ids.first]);
    expect(
      r.findings.find((f) => f.key === `INCORRECT_RATE:${ids.close}:1`),
    ).toBeUndefined();

    const owed = r.findings.find(
      (f) => f.key === `UNCOLLECTED_CHARGE:${ids.short}`,
    )!;
    expect(owed).toMatchObject({
      category: "UNCOLLECTED_CHARGE",
      affected: "1000.00",
      recoverable: "1000.00",
      confidence: "MEDIUM",
    });
    expect(owed.sources[0]).toMatchObject({ kind: "INVOICE", id: ids.short });
    expect(owed.sources[1]).toMatchObject({ kind: "PAYMENT" });

    const draft = r.findings.find(
      (f) =>
        f.category === "UNBILLED_WORK" &&
        f.sources.some((s) => s.id === ids.draft),
    )!;
    expect(draft).toMatchObject({
      affected: "7500.00",
      recoverable: "7500.00",
    });

    for (const f of r.findings) {
      expect(f.sources.length).toBeGreaterThan(0);
      expect(f.assumptions.length).toBeGreaterThan(0);
    }
    expect(r.counts).toEqual({ open: r.findings.length, reviewed: 0 });
    expect(r.totals).toHaveLength(1);
    expect(r.totals[0]).toMatchObject({
      currency: "INR",
      count: r.findings.length,
    });
    expect(r.categories).toHaveLength(12);
    // A part the reader may not see is listed as not checked, never silently dropped.
    for (const c of r.categories)
      expect(c.checked).toBe(
        !(r.skipped as { categories: string[] }[]).some((x) =>
          x.categories.includes(c.category),
        ),
      );
    expect(r.can.review).toBe(false);
    const own = (await ctx.http().get(U()).set(owner.auth).expect(200)).body;
    expect(own.skipped).toEqual([]);
    expect(own.can.review).toBe(true);
    await ctx.http().get(U()).set(outsider.auth).expect(404);
  });

  it("shows one finding with its review history", async () => {
    const key = `INCORRECT_RATE:${ids.cheaper}:1`;
    const one = (
      await ctx
        .http()
        .get(`${U()}/findings/${encodeURIComponent(key)}`)
        .set(viewer.auth)
        .expect(200)
    ).body;
    expect(one.finding.key).toBe(key);
    expect(one.history).toEqual([]);
    await ctx
      .http()
      .get(`${U()}/findings/${encodeURIComponent("INCORRECT_RATE:nothing:1")}`)
      .set(viewer.auth)
      .expect(404);
  });

  it("reviews with a reason, kept as recorded", async () => {
    const R = `${U()}/reviews`;
    const key = `UNCOLLECTED_CHARGE:${ids.short}`;
    await ctx
      .http()
      .post(R)
      .set(viewer.auth)
      .send({ key, action: "DISMISS", reason: "Bank charges" })
      .expect(403);
    await ctx
      .http()
      .post(R)
      .set(owner.auth)
      .send({ key, action: "DISMISS", reason: "no" })
      .expect(400);
    await ctx
      .http()
      .post(R)
      .set(owner.auth)
      .send({ key, action: "REOPEN", reason: "Back again" })
      .expect(409);
    await ctx
      .http()
      .post(R)
      .set(owner.auth)
      .send({
        key: "UNCOLLECTED_CHARGE:nothing",
        action: "DISMISS",
        reason: "Bank charges",
      })
      .expect(404);
    await ctx
      .http()
      .post(R)
      .set(owner.auth)
      .send({
        key,
        action: "DISMISS",
        reason: "Bank charges the customer's bank took",
      })
      .expect(200);
    await ctx
      .http()
      .post(R)
      .set(owner.auth)
      .send({ key, action: "RECOVERED", reason: "Twice" })
      .expect(409);

    let r = await report();
    expect(r.findings.find((f) => f.key === key)!.review).toMatchObject({
      action: "DISMISS",
      reason: "Bank charges the customer's bank took",
      by: "Leak Owner",
      affected: "1000.00",
    });
    expect(r.counts.reviewed).toBe(1);
    expect(r.counts.open).toBe(r.findings.length - 1);

    await expect(
      raw(
        `UPDATE revenue_leak_reviews SET reason = 'x' WHERE org_id = $1::uuid`,
        org.orgId,
      ),
    ).rejects.toThrow();
    await expect(
      raw(
        `DELETE FROM revenue_leak_reviews WHERE org_id = $1::uuid`,
        org.orgId,
      ),
    ).rejects.toThrow();

    await ctx
      .http()
      .post(R)
      .set(owner.auth)
      .send({
        key,
        action: "REOPEN",
        reason: "Customer agreed to pay the balance",
      })
      .expect(200);
    const rateKey = `INCORRECT_RATE:${ids.cheaper}:1`;
    await ctx
      .http()
      .post(R)
      .set(owner.auth)
      .send({
        key: rateKey,
        action: "RECOVERED",
        reason: "Debit note DN-1 raised",
      })
      .expect(200);
    r = await report();
    expect(r.findings.find((f) => f.key === key)!.review).toBeNull();
    expect(r.findings.find((f) => f.key === rateKey)!.review).toMatchObject({
      action: "RECOVERED",
    });
    const one = (
      await ctx
        .http()
        .get(`${U()}/findings/${encodeURIComponent(key)}`)
        .set(viewer.auth)
        .expect(200)
    ).body;
    expect(one.history.map((h: { action: string }) => h.action)).toEqual([
      "REOPEN",
      "DISMISS",
    ]);

    const audit = await tenantStorage.run(
      { bypass: true },
      async () =>
        await ctx.prisma.auditEvent.findMany({
          where: { orgId: org.orgId, action: { startsWith: "revenue_leak." } },
          orderBy: { createdAt: "asc" },
        }),
    );
    expect(audit.map((a) => a.action)).toEqual([
      "revenue_leak.dismiss",
      "revenue_leak.reopen",
      "revenue_leak.recovered",
    ]);
  });

  it("drops a finding once it is billed", async () => {
    await ctx
      .http()
      .post(`${org.base}/sales/documents/${ids.draft}/post`)
      .set(owner.auth)
      .send({})
      .expect(200);
    expect(
      (await report()).findings.find(
        (f) =>
          f.sources.some((s) => s.id === ids.draft) &&
          f.category === "UNBILLED_WORK",
      ),
    ).toBeUndefined();
  });
});
