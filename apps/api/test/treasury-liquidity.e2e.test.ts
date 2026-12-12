import {
  addDays,
  addMonth,
  D,
  fiscalYearForDate,
} from "@talk2tax/accounting-engine";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { bootApp, createOrg, Ctx, registerUser, TestUser } from "./helpers";

/**
 * Treasury liquidity (TRS-003/005/006/020/021/025/026) against the real API and database: bank
 * account visibility, the reserve from cash costs and loan installments, the position and the
 * shortage the forecast predicts once installments are taken off, allocation suggestions, the
 * working capital plan, the settings with their permissions, and tenant isolation.
 */
const T = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
const M = T.slice(0, 7);

let ctx: Ctx;
let owner: TestUser;
let viewer: TestUser;
let outsider: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
let other: Awaited<ReturnType<typeof createOrg>>;
let idle: string;
let base: string;

const journal = (date: string, memo: string, lines: object[]) =>
  ctx
    .http()
    .post(`${org.base}/journals`)
    .set(owner.auth)
    .send({ date, memo, post: true, lines })
    .expect(201);

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, "Liquidity Owner");
  viewer = await registerUser(ctx, "Liquidity Viewer");
  outsider = await registerUser(ctx, "Liquidity Outsider");
  org = await createOrg(ctx, owner, { name: "Liquid Assets Pvt Ltd" });
  other = await createOrg(ctx, outsider, { name: "Other Liquidity Ltd" });
  base = `${org.base}/treasury/liquidity`;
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
  idle = (
    await ctx
      .http()
      .post(`${org.base}/accounts`)
      .set(owner.auth)
      .send({
        code: "1130",
        name: "Old Current Account",
        type: "ASSET",
        subtype: "BANK",
      })
      .expect(201)
  ).body.id;

  await journal(`${addMonth(M, -4)}-05`, "Capital", [
    { accountId: org.acc["1120"], debit: "1000000.00" },
    { accountId: org.acc["3100"], credit: "1000000.00" },
  ]);
  await journal(addDays(T, -200), "Old account", [
    { accountId: idle, debit: "20000.00" },
    { accountId: org.acc["3100"], credit: "20000.00" },
  ]);
  // Cash costs of 1,00,000 in each of the three complete months.
  for (const k of [-3, -2, -1])
    await journal(`${addMonth(M, k)}-15`, `Software ${k}`, [
      { accountId: org.acc["6400"], debit: "100000.00" },
      { accountId: org.acc["1120"], credit: "100000.00" },
    ]);
  // A loan whose installments fall in the next 90 days.
  await ctx
    .http()
    .post(`${org.base}/loans`)
    .set(owner.auth)
    .send({
      name: "Working capital loan",
      method: "EMI",
      principal: "1200000.00",
      annualRate: "12",
      months: 12,
      disbursementDate: `${addMonth(M, -1)}-20`,
      firstDueDate: `${addMonth(M, 1)}-01`,
      liabilityAccountId: org.acc["2700"],
      interestAccountId: org.acc["7100"],
      bankAccountId: org.acc["1120"],
      recordDisbursement: true,
    })
    .expect(201);
  // An invoice long overdue.
  const customer = (
    await ctx
      .http()
      .post(`${org.base}/contacts`)
      .set(owner.auth)
      .send({ name: "Slow Payer Ltd", isCustomer: true })
      .expect(201)
  ).body.id;
  await ctx
    .http()
    .post(`${org.base}/sales/documents`)
    .set(owner.auth)
    .send({
      kind: "INVOICE",
      contactId: customer,
      issueDate: addDays(T, -130),
      dueDate: addDays(T, -100),
      post: true,
      lines: [
        { accountId: org.acc["4100"], quantity: "1", unitPrice: "50000.00" },
      ],
    })
    .expect(201);
});
afterAll(async () => {
  await ctx?.app.close();
});

describe("treasury liquidity", () => {
  it("works out the reserve, the position, the banks and the plan", async () => {
    const l = (await ctx.http().get(base).set(viewer.auth).expect(200)).body;
    expect(l.currency).toBe("INR");
    expect(l.policy).toMatchObject({ reserveMonths: 3, saved: false });
    expect(l.workingCapital.monthlyCashCosts).toBe("100000.00");
    expect(l.workingCapital.months).toEqual([
      addMonth(M, -3),
      addMonth(M, -2),
      addMonth(M, -1),
    ]);

    // Reserve: three months of costs plus the installments of the next 90 days.
    const installments = l.shortage.installments as {
      total: string;
      reference: string;
      dueDate: string;
    }[];
    expect(installments.length).toBeGreaterThanOrEqual(2);
    expect(
      installments.every(
        (i) => i.reference === "LN-0001" && i.dueDate <= addDays(T, 90),
      ),
    ).toBe(true);
    const debt = installments.reduce((t, i) => t.plus(i.total), new D(0));
    expect(l.reserve.components).toEqual([
      { label: "3 months of cash costs", amount: "300000.00" },
      {
        label: "Loan installments due in the next 90 days",
        amount: debt.toFixed(2),
      },
    ]);
    expect(l.reserve.recommended).toBe(debt.plus(300000).toFixed(2));
    expect(l.shortage.extraOutflows).toBe(debt.toFixed(2));

    // Cash: 10,00,000 + 12,00,000 loan − 3,00,000 costs + 20,000 in the old account.
    expect(l.banks.total).toBe("1920000.00");
    expect(l.position).toMatchObject({
      status: "HEALTHY",
      cash: "1920000.00",
      coverMonths: "19.2",
    });
    const main = l.banks.accounts.find(
      (a: { code: string }) => a.code === "1120",
    );
    expect(main.flags).toEqual(["NO_STATEMENT", "NEVER_RECONCILED"]);
    expect(l.banks.currentShare).toBe("0.0");

    const kinds = l.allocation.suggestions.map((s: { kind: string }) => s.kind);
    expect(kinds).toEqual(["PLACE_SURPLUS", "SPREAD_BANKS", "IDLE_ACCOUNT"]);
    const place = l.allocation.suggestions[0];
    expect(place.from.name).toBe(main.name);
    expect(new D(place.amount).mod(100000).isZero()).toBe(true);
    expect(new D(place.amount).lessThanOrEqualTo(l.allocation.surplus)).toBe(
      true,
    );
    expect(l.allocation.suggestions[2]).toMatchObject({
      from: { id: idle },
      amount: "20000.00",
    });

    expect(
      l.plan.actions.find(
        (a: { kind: string }) => a.kind === "CHASE_OLD_RECEIVABLES",
      ),
    ).toMatchObject({ cashReleased: "50000.00" });
    expect(l.note).toMatch(/never moves money/);
  });

  it("warns once the reserve is more than the cash, and suggests rebuilding it", async () => {
    await ctx
      .http()
      .put(`${base}/policy`)
      .set(viewer.auth)
      .send({
        reserveMonths: 24,
        targetDso: 45,
        targetDpo: 30,
        targetDio: 60,
        staleStatementDays: 7,
        depositStep: "100000",
      })
      .expect(403);
    await ctx
      .http()
      .put(`${base}/policy`)
      .set(owner.auth)
      .send({
        reserveMonths: 0,
        targetDso: 45,
        targetDpo: 30,
        targetDio: 60,
        staleStatementDays: 7,
        depositStep: "100000",
      })
      .expect(400);
    await ctx
      .http()
      .put(`${base}/policy`)
      .set(owner.auth)
      .send({
        reserveMonths: 3,
        targetDso: 45,
        targetDpo: 30,
        targetDio: 60,
        staleStatementDays: 7,
        depositStep: "0",
      })
      .expect(422);
    const p = (
      await ctx
        .http()
        .put(`${base}/policy`)
        .set(owner.auth)
        .send({
          reserveMonths: 24,
          targetDso: 45,
          targetDpo: 30,
          targetDio: 60,
          staleStatementDays: 7,
          depositStep: "50000",
        })
        .expect(200)
    ).body;
    expect(p).toMatchObject({
      reserveMonths: 24,
      depositStep: "50000",
      saved: true,
      can: { manage: true },
    });
    expect(
      (await ctx.http().get(`${base}/policy`).set(viewer.auth).expect(200))
        .body,
    ).toMatchObject({ reserveMonths: 24, can: { manage: false } });

    const l = (await ctx.http().get(base).set(owner.auth).expect(200)).body;
    expect(l.position.status).toBe("WATCH");
    expect(new D(l.position.headroom).isNegative()).toBe(true);
    expect(l.shortage.belowReserve.base).not.toBeNull();
    expect(new D(l.shortage.shortfall).greaterThan(0)).toBe(true);
    expect(
      l.allocation.suggestions.map((s: { kind: string }) => s.kind),
    ).toContain("BUILD_RESERVE");
    expect(
      l.allocation.suggestions.map((s: { kind: string }) => s.kind),
    ).not.toContain("PLACE_SURPLUS");

    const audit = (
      await ctx
        .http()
        .get(`${org.base}/audit-events?entityType=treasury_policy`)
        .set(owner.auth)
        .expect(200)
    ).body;
    const rows = audit.events ?? audit.items ?? audit;
    expect(JSON.stringify(rows)).toContain("treasury_policy.changed");
  });

  it("stays inside the organisation", async () => {
    await ctx.http().get(base).set(outsider.auth).expect(404);
    const l = (
      await ctx
        .http()
        .get(`${other.base}/treasury/liquidity`)
        .set(outsider.auth)
        .expect(200)
    ).body;
    expect(l.banks.total).toBe("0.00");
    expect(l.policy.saved).toBe(false);
    expect(l.allocation.suggestions).toEqual([]);
  });
});
