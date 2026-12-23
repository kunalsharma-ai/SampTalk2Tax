import {
  addMonth,
  D,
  fiscalYearForDate,
  testCovenant,
} from "@talk2tax/accounting-engine";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { bootApp, createOrg, Ctx, registerUser, TestUser } from "./helpers";

/**
 * Debt (TRS-018/019/024) against the real API and database: covenants tested against the books,
 * a recorded test kept for the lender, changing and retiring a covenant, financing options
 * compared, refinancing worked out, permissions, the audit trail and tenant isolation.
 */
const T = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
const M = T.slice(0, 7);

let ctx: Ctx;
let owner: TestUser;
let viewer: TestUser;
let outsider: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
let other: Awaited<ReturnType<typeof createOrg>>;
let base: string;
let loanId: string;
const ids: Record<string, string> = {};

const journal = (date: string, memo: string, lines: object[]) =>
  ctx
    .http()
    .post(`${org.base}/journals`)
    .set(owner.auth)
    .send({ date, memo, post: true, lines })
    .expect(201);
const covenant = (o: Record<string, unknown>) => ({
  loanId: null,
  warnPercent: 10,
  frequency: "QUARTERLY",
  lender: "State Bank",
  note: null,
  ...o,
});

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, "Debt Owner");
  viewer = await registerUser(ctx, "Debt Viewer");
  outsider = await registerUser(ctx, "Debt Outsider");
  org = await createOrg(ctx, owner, { name: "Covenant Works Pvt Ltd" });
  other = await createOrg(ctx, outsider, { name: "Other Debt Ltd" });
  base = `${org.base}/treasury/debt`;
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
  await journal(`${addMonth(M, -7)}-05`, "Capital", [
    { accountId: org.acc["1120"], debit: "2000000.00" },
    { accountId: org.acc["3100"], credit: "2000000.00" },
  ]);
  for (const k of [-6, -5, -4, -3, -2, -1]) {
    await journal(`${addMonth(M, k)}-10`, `Sales ${k}`, [
      { accountId: org.acc["1120"], debit: "300000.00" },
      { accountId: org.acc["4100"], credit: "300000.00" },
    ]);
    await journal(`${addMonth(M, k)}-15`, `Software ${k}`, [
      { accountId: org.acc["6400"], debit: "150000.00" },
      { accountId: org.acc["1120"], credit: "150000.00" },
    ]);
  }
  loanId = (
    await ctx
      .http()
      .post(`${org.base}/loans`)
      .set(owner.auth)
      .send({
        name: "Plant loan",
        method: "EMI",
        principal: "1200000.00",
        annualRate: "12",
        months: 24,
        disbursementDate: `${addMonth(M, -1)}-20`,
        firstDueDate: `${addMonth(M, 1)}-01`,
        liabilityAccountId: org.acc["2700"],
        interestAccountId: org.acc["7100"],
        bankAccountId: org.acc["1120"],
        recordDisbursement: true,
      })
      .expect(201)
  ).body.id;
});
afterAll(async () => {
  await ctx?.app.close();
});

describe("debt covenants", () => {
  it("adds covenants and tests them against the books", async () => {
    await ctx
      .http()
      .post(`${base}/covenants`)
      .set(viewer.auth)
      .send(covenant({ kind: "LEVERAGE", threshold: "3" }))
      .expect(403);
    expect(
      (
        await ctx
          .http()
          .post(`${base}/covenants`)
          .set(owner.auth)
          .send(covenant({ kind: "DSCR", threshold: "0" }))
          .expect(422)
      ).body.message,
    ).toBe("A ratio limit must be more than zero.");
    expect(
      (
        await ctx
          .http()
          .post(`${base}/covenants`)
          .set(owner.auth)
          .send(
            covenant({
              kind: "DSCR",
              threshold: "1.2",
              loanId: "00000000-0000-4000-8000-000000000000",
            }),
          )
          .expect(422)
      ).body.message,
    ).toBe("That loan is not in this organisation.");
    ids.leverage = (
      await ctx
        .http()
        .post(`${base}/covenants`)
        .set(owner.auth)
        .send(covenant({ kind: "LEVERAGE", threshold: "3", loanId }))
        .expect(201)
    ).body.id;
    ids.dscr = (
      await ctx
        .http()
        .post(`${base}/covenants`)
        .set(owner.auth)
        .send(covenant({ kind: "DSCR", threshold: "1.25", loanId }))
        .expect(201)
    ).body.id;
    ids.cash = (
      await ctx
        .http()
        .post(`${base}/covenants`)
        .set(owner.auth)
        .send(
          covenant({
            kind: "MIN_CASH",
            threshold: "5000000",
            frequency: "ANNUAL",
          }),
        )
        .expect(201)
    ).body.id;

    const o = (await ctx.http().get(base).set(viewer.auth).expect(200)).body;
    expect(o.can.manage).toBe(false);
    expect(o.facts).toMatchObject({
      operatingProfit: "900000.00",
      ebitda: "900000.00",
      totalDebt: "1200000.00",
    });
    expect(new D(o.facts.debtService).greaterThan(600000)).toBe(true);
    // Cash: 20,00,000 + 6 × 1,50,000 + 12,00,000.
    expect(o.facts.cash).toBe("4100000.00");
    for (const c of o.covenants)
      expect(c.test).toEqual(
        testCovenant({
          kind: c.kind,
          threshold: c.threshold,
          facts: o.facts,
          warnPercent: 10,
        }),
      );
    const byId = (id: string) =>
      o.covenants.find((c: { id: string }) => c.id === id);
    expect(byId(ids.leverage)).toMatchObject({
      label: "Debt to EBITDA",
      loan: { reference: "LN-0001" },
      test: { value: "1.33", status: "MET" },
    });
    expect(byId(ids.cash).test).toMatchObject({
      status: "BREACHED",
      headroom: "-18.0",
    });
    expect(byId(ids.cash).nextTest).toMatch(/-03-31$/);
    expect(o.summary).toMatchObject({ active: 3, breached: 1 });
  });

  it("records a test for the lender, changes and retires a covenant", async () => {
    const t = (
      await ctx
        .http()
        .post(`${base}/covenants/${ids.leverage}/tests`)
        .set(owner.auth)
        .send({ note: "Q3 certificate" })
        .expect(201)
    ).body;
    expect(t).toMatchObject({
      asOf: T,
      value: "1.33",
      status: "MET",
      note: "Q3 certificate",
    });
    await ctx
      .http()
      .put(`${base}/covenants/${ids.cash}`)
      .set(owner.auth)
      .send(
        covenant({
          kind: "MIN_CASH",
          threshold: "3000000",
          frequency: "ANNUAL",
        }),
      )
      .expect(200);
    await ctx
      .http()
      .post(`${base}/covenants/${ids.dscr}/retire`)
      .set(owner.auth)
      .expect(201);
    await ctx
      .http()
      .post(`${base}/covenants/${ids.dscr}/tests`)
      .set(owner.auth)
      .send({})
      .expect(422);
    await ctx
      .http()
      .put(`${base}/covenants/${ids.dscr}`)
      .set(owner.auth)
      .send(covenant({ kind: "DSCR", threshold: "1.1" }))
      .expect(422);
    const o = (await ctx.http().get(base).set(owner.auth).expect(200)).body;
    const byId = (id: string) =>
      o.covenants.find((c: { id: string }) => c.id === id);
    expect(byId(ids.leverage).tests).toHaveLength(1);
    expect(byId(ids.leverage).lastTest.note).toBe("Q3 certificate");
    expect(byId(ids.cash).test.status).toBe("MET");
    expect(byId(ids.dscr)).toMatchObject({ active: false, nextTest: null });
    expect(o.summary).toMatchObject({ active: 2, breached: 0 });
    const audit = JSON.stringify(
      (
        await ctx
          .http()
          .get(`${org.base}/audit-events?entityType=debt_covenant`)
          .set(owner.auth)
          .expect(200)
      ).body,
    );
    for (const a of [
      "debt_covenant.created",
      "debt_covenant.tested",
      "debt_covenant.changed",
      "debt_covenant.retired",
    ])
      expect(audit).toContain(a);
  });
});

describe("financing and refinancing", () => {
  it("compares financing options", async () => {
    const r = (
      await ctx
        .http()
        .post(`${base}/financing`)
        .set(viewer.auth)
        .send({
          options: [
            {
              name: "Bank",
              principal: "1000000",
              annualRate: "10",
              months: 36,
              method: "EMI",
              feePercent: "1",
              fixedFees: "0",
            },
            {
              name: "NBFC",
              principal: "1000000",
              annualRate: "9.5",
              months: 36,
              method: "EMI",
              feePercent: "3",
              fixedFees: "5000",
            },
          ],
        })
        .expect(201)
    ).body;
    expect(r.cheapest).toBe("Bank");
    expect(r.options[0]).toMatchObject({
      fees: "10000.00",
      leverageAfter: new D(2200000)
        .dividedBy(900000)
        .toDecimalPlaces(2, D.ROUND_HALF_UP)
        .toFixed(2),
    });
    await ctx
      .http()
      .post(`${base}/financing`)
      .set(viewer.auth)
      .send({ options: [] })
      .expect(400);
  });

  it("works out refinancing an active loan", async () => {
    const r = (
      await ctx
        .http()
        .post(`${base}/refinancing`)
        .set(viewer.auth)
        .send({
          loanId,
          newRate: "9",
          newMonths: 24,
          method: "EMI",
          prepaymentPercent: "1",
          fees: "5000",
        })
        .expect(201)
    ).body;
    expect(r.loan).toMatchObject({
      reference: "LN-0001",
      balance: "1200000.00",
    });
    expect(r.recommendation).toBe("REFINANCE");
    expect(r.costs).toBe("17000.00");
    expect(r.breakEvenMonth).toBeGreaterThan(0);
    const worse = (
      await ctx
        .http()
        .post(`${base}/refinancing`)
        .set(viewer.auth)
        .send({
          loanId,
          newRate: "11.5",
          newMonths: 60,
          method: "EMI",
          prepaymentPercent: "2",
          fees: "5000",
        })
        .expect(201)
    ).body;
    expect(worse.recommendation).toBe("KEEP");
    await ctx
      .http()
      .post(`${base}/refinancing`)
      .set(viewer.auth)
      .send({
        loanId,
        newRate: "9",
        newMonths: 24,
        method: "EMI",
        prepaymentPercent: "50",
        fees: "0",
      })
      .expect(422);
    await ctx
      .http()
      .post(`${base}/refinancing`)
      .set(viewer.auth)
      .send({
        loanId: "00000000-0000-4000-8000-000000000000",
        newRate: "9",
        newMonths: 24,
        method: "EMI",
        prepaymentPercent: "1",
        fees: "0",
      })
      .expect(404);
  });

  it("stays inside the organisation", async () => {
    await ctx.http().get(base).set(outsider.auth).expect(404);
    await ctx
      .http()
      .post(`${other.base}/treasury/debt/covenants/${ids.leverage}/tests`)
      .set(outsider.auth)
      .send({})
      .expect(404);
    await ctx
      .http()
      .post(`${other.base}/treasury/debt/refinancing`)
      .set(outsider.auth)
      .send({
        loanId,
        newRate: "9",
        newMonths: 24,
        method: "EMI",
        prepaymentPercent: "1",
        fees: "0",
      })
      .expect(404);
    expect(
      (
        await ctx
          .http()
          .get(`${other.base}/treasury/debt`)
          .set(outsider.auth)
          .expect(200)
      ).body.covenants,
    ).toEqual([]);
  });
});
