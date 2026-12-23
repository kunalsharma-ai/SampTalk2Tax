import {
  addDays,
  addMonth,
  fiscalYearForDate,
} from "@talk2tax/accounting-engine";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  ACTION_KINDS,
  NEVER_ASSISTANT_ACTIONS,
} from "../src/copilot/copilot.actions";
import { bootApp, createOrg, Ctx, registerUser, TestUser } from "./helpers";

/**
 * Bank relationships (TRS-017) and treasury risk (TRS-027) against the real API and database:
 * banks with linked accounts, loans and facilities whose use follows the books, renewals,
 * validation, permissions, archiving, the audit trail, risk ratings and tenant isolation; and the
 * assistant can never take treasury actions (TRS-028).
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
let od: string;
let loanId: string;
const ids: Record<string, string> = {};

const journal = (date: string, memo: string, lines: object[]) =>
  ctx
    .http()
    .post(`${org.base}/journals`)
    .set(owner.auth)
    .send({ date, memo, post: true, lines })
    .expect(201);

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, "Banks Owner");
  viewer = await registerUser(ctx, "Banks Viewer");
  outsider = await registerUser(ctx, "Banks Outsider");
  org = await createOrg(ctx, owner, { name: "Bankwise Pvt Ltd" });
  other = await createOrg(ctx, outsider, { name: "Other Bankwise Ltd" });
  base = `${org.base}/treasury`;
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
  od = (
    await ctx
      .http()
      .post(`${org.base}/accounts`)
      .set(owner.auth)
      .send({
        code: "1130",
        name: "HDFC Overdraft Account",
        type: "ASSET",
        subtype: "BANK",
      })
      .expect(201)
  ).body.id;
  await journal(addDays(T, -30), "Capital", [
    { accountId: org.acc["1120"], debit: "800000.00" },
    { accountId: org.acc["3100"], credit: "800000.00" },
  ]);
  await journal(addDays(T, -20), "Overdrawn", [
    { accountId: org.acc["6400"], debit: "150000.00" },
    { accountId: od, credit: "150000.00" },
  ]);
  loanId = (
    await ctx
      .http()
      .post(`${org.base}/loans`)
      .set(owner.auth)
      .send({
        name: "Term loan",
        lender: "HDFC Bank",
        method: "EMI",
        principal: "900000.00",
        annualRate: "10",
        months: 36,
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

const hdfc = () => ({
  name: "HDFC Bank",
  branch: "Andheri",
  managerName: "Meera Rao",
  managerEmail: "meera.rao@example.test",
  managerPhone: "+91 98200 00000",
  accountIds: [org.acc["1120"], od],
  loanIds: [loanId],
  facilities: [
    {
      kind: "OVERDRAFT",
      limit: "200000",
      annualRate: "11",
      renewalDate: addDays(T, 30),
    },
    {
      kind: "TERM_LOAN",
      limit: "1000000",
      annualRate: "10",
      renewalDate: null,
    },
    {
      kind: "BANK_GUARANTEE",
      limit: "100000",
      drawn: "90000",
      renewalDate: addDays(T, -5),
    },
  ],
  annualFees: "25000",
});

describe("bank relationships", () => {
  it("records a bank whose facility use follows the books", async () => {
    await ctx
      .http()
      .post(`${base}/banks`)
      .set(viewer.auth)
      .send(hdfc())
      .expect(403);
    const bad = (
      await ctx
        .http()
        .post(`${base}/banks`)
        .set(owner.auth)
        .send({
          ...hdfc(),
          facilities: [{ kind: "CARD", limit: "100", drawn: "150" }],
          accountIds: [org.acc["6400"]],
        })
        .expect(422)
    ).body;
    expect(bad.message).toContain(
      "Facility 1: The amount used cannot be more than the limit.",
    );
    expect(bad.message).toContain(
      "Link bank or cash accounts of this organisation only.",
    );
    ids.hdfc = (
      await ctx
        .http()
        .post(`${base}/banks`)
        .set(owner.auth)
        .send(hdfc())
        .expect(201)
    ).body.id;
    await ctx
      .http()
      .post(`${base}/banks`)
      .set(owner.auth)
      .send({ ...hdfc(), accountIds: [], loanIds: [], name: "hdfc bank" })
      .expect(409);
    expect(
      (
        await ctx
          .http()
          .post(`${base}/banks`)
          .set(owner.auth)
          .send({ name: "State Bank", accountIds: [od] })
          .expect(422)
      ).body.message,
    ).toBe("An account is already linked to another bank.");
    ids.sbi = (
      await ctx
        .http()
        .post(`${base}/banks`)
        .set(owner.auth)
        .send({
          name: "State Bank",
          facilities: [
            {
              kind: "CASH_CREDIT",
              limit: "500000",
              renewalDate: addDays(T, 200),
            },
          ],
        })
        .expect(201)
    ).body.id;

    const l = (
      await ctx.http().get(`${base}/banks`).set(viewer.auth).expect(200)
    ).body;
    expect(l.can.manage).toBe(false);
    const b = l.banks.find((x: { id: string }) => x.id === ids.hdfc);
    expect(b.manager).toEqual({
      name: "Meera Rao",
      email: "meera.rao@example.test",
      phone: "+91 98200 00000",
    });
    expect(b.loans).toEqual([
      { id: loanId, reference: "LN-0001", name: "Term loan" },
    ]);
    // 8,00,000 + 9,00,000 loan money in the main account; the overdraft account is 1,50,000 overdrawn.
    expect(b.position).toMatchObject({
      cash: "1700000.00",
      overdrawn: "150000.00",
      borrowed: "900000.00",
      limit: "1300000.00",
      drawn: "1140000.00",
      annualFees: "25000.00",
    });
    expect(
      b.position.facilities.map(
        (f: { kind: string; drawn: string; renewal: string | null }) => [
          f.kind,
          f.drawn,
          f.renewal,
        ],
      ),
    ).toEqual([
      ["OVERDRAFT", "150000.00", "DUE"],
      ["TERM_LOAN", "900000.00", null],
      ["BANK_GUARANTEE", "90000.00", "OVERDUE"],
    ]);
    expect(b.position.flags).toEqual([
      "RENEWAL_OVERDUE",
      "HIGH_UTILISATION",
      "CASH_CONCENTRATION",
    ]);
    expect(
      l.banks.find((x: { id: string }) => x.id === ids.sbi).position.flags,
    ).toEqual(["NO_ACCOUNTS"]);
    expect(l.totals).toMatchObject({
      limit: "1800000.00",
      renewalsDue: 2,
      fees: "25000.00",
    });
    expect(JSON.stringify(l)).not.toMatch(/accountNumber|TL-/);
  });

  it("rates the treasury risks", async () => {
    const r = (
      await ctx.http().get(`${base}/risk`).set(viewer.auth).expect(200)
    ).body;
    const level = (k: string) =>
      r.risks.find((x: { key: string }) => x.key === k).level;
    expect(level("FACILITY_RENEWALS")).toBe("HIGH");
    // 11,40,000 of 18,00,000 used: 63%.
    expect(level("FACILITY_HEADROOM")).toBe("LOW");
    expect(level("COVENANTS")).toBe("LOW");
    expect(level("FX_POSITION")).toBe("LOW");
    expect(r.overall).toBe("HIGH");
    expect(r.note).toMatch(/never borrows/);
  });

  it("changes and archives a bank, with an audit trail", async () => {
    await ctx
      .http()
      .put(`${base}/banks/${ids.hdfc}`)
      .set(owner.auth)
      .send({
        ...hdfc(),
        facilities: [
          { kind: "OVERDRAFT", limit: "300000", renewalDate: addDays(T, 300) },
        ],
      })
      .expect(200);
    await ctx
      .http()
      .post(`${base}/banks/${ids.sbi}/archive`)
      .set(owner.auth)
      .expect(201);
    await ctx
      .http()
      .put(`${base}/banks/${ids.sbi}`)
      .set(owner.auth)
      .send({ name: "State Bank" })
      .expect(422);
    const l = (
      await ctx.http().get(`${base}/banks`).set(owner.auth).expect(200)
    ).body;
    expect(l.banks.find((x: { id: string }) => x.id === ids.sbi)).toMatchObject(
      { active: false, position: null },
    );
    expect(l.totals.renewalsDue).toBe(0);
    const audit = JSON.stringify(
      (
        await ctx
          .http()
          .get(`${org.base}/audit-events?entityType=bank_relationship`)
          .set(owner.auth)
          .expect(200)
      ).body,
    );
    for (const a of [
      "bank_relationship.created",
      "bank_relationship.changed",
      "bank_relationship.archived",
    ])
      expect(audit).toContain(a);
  });

  it("never lets the assistant take treasury actions", () => {
    for (const k of [
      "PLACE_DEPOSIT",
      "TAKE_LOAN",
      "REPAY_LOAN",
      "DRAW_FACILITY",
      "INVEST_FUNDS",
      "BUY_CURRENCY",
      "TRANSFER_FUNDS",
    ]) {
      expect(NEVER_ASSISTANT_ACTIONS as readonly string[]).toContain(k);
      expect(ACTION_KINDS as readonly string[]).not.toContain(k);
    }
  });

  it("stays inside the organisation", async () => {
    await ctx.http().get(`${base}/banks`).set(outsider.auth).expect(404);
    await ctx
      .http()
      .post(`${other.base}/treasury/banks/${ids.hdfc}/archive`)
      .set(outsider.auth)
      .expect(404);
    expect(
      (
        await ctx
          .http()
          .post(`${other.base}/treasury/banks`)
          .set(outsider.auth)
          .send({ name: "X", accountIds: [org.acc["1120"]] })
          .expect(422)
      ).body.message,
    ).toBe("Link bank or cash accounts of this organisation only.");
    expect(
      (
        await ctx
          .http()
          .get(`${other.base}/treasury/banks`)
          .set(outsider.auth)
          .expect(200)
      ).body.banks,
    ).toEqual([]);
  });
});
