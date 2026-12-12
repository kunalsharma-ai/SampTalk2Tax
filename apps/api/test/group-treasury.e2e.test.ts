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
 * Group treasury against the real API and database: intercompany loans (TRS-008) checked against
 * each company's chart, advances, interest worked out to the day and repayments posted in both
 * companies at once, eliminated exactly in the consolidation, reversal of the latest event, rights
 * in both companies; and cash pooling (TRS-007) with each company's balance to keep.
 */
let ctx: Ctx;
let owner: TestUser;
let viewer: TestUser;
let parentOnly: TestUser;
type Org = Awaited<ReturnType<typeof createOrg>>;
let parent: Org;
let sub: Org;
let fze: Org;
let G: string;
let groupId: string;
const T = today();
const FROM = `${Number(T.slice(5, 7)) >= 4 ? T.slice(0, 4) : Number(T.slice(0, 4)) - 1}-04-01`;
const days = (a: string, b: string) =>
  Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
const ACCOUNTS = {
  lenderLoan: "1265",
  lenderBank: "1120",
  lenderIncome: "4415",
  borrowerLoan: "2175",
  borrowerBank: "1120",
  borrowerExpense: "6415",
};
type Loan = {
  id: string;
  reference: string;
  balance: {
    advanced: string;
    interest: string;
    repaid: string;
    outstanding: string;
  };
  interestDue: { amount: string; days: number };
  flags: { kind: string }[];
  events: {
    id: string;
    kind: string;
    amount: string;
    reversedOn: string | null;
  }[];
};
let loan: Loan;

const account = async (o: Org, code: string, name: string, type: string) => {
  o.acc[code] = (
    await ctx
      .http()
      .post(`${o.base}/accounts`)
      .set(owner.auth)
      .send({ code, name, type })
      .expect(201)
  ).body.id;
};
const balance = async (o: Org, code: string) => {
  const tb = (
    await ctx
      .http()
      .get(`${o.base}/reports/trial-balance?asOf=${T}`)
      .set(owner.auth)
      .expect(200)
  ).body;
  const r = tb.rows.find((x: { code: string }) => x.code === code);
  return r ? (Number(r.netDebit) - Number(r.netCredit)).toFixed(2) : "0.00";
};
const event = async (
  body: Record<string, unknown>,
  status = 201,
  who = owner,
) => {
  const r = await ctx
    .http()
    .post(`${G}/${groupId}/loans/${loan.id}/events`)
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
  owner = await registerUser(ctx, "GT Owner");
  viewer = await registerUser(ctx, "GT Viewer");
  parentOnly = await registerUser(ctx, "GT Parent Viewer");
  parent = await createOrg(ctx, owner, { name: "GT Holding Ltd" });
  sub = await createOrg(ctx, owner, { name: "GT Sub Pvt Ltd" });
  fze = await createOrg(ctx, owner, {
    name: "GT Trading FZE",
    countryCode: "AE",
    functionalCurrency: "AED",
    fiscalYearStartMonth: 4,
  });
  for (const o of [parent, sub])
    await ctx
      .http()
      .post(`${o.base}/members`)
      .set(owner.auth)
      .send({ email: viewer.email, role: "VIEWER" })
      .expect(201);
  await ctx
    .http()
    .post(`${parent.base}/members`)
    .set(owner.auth)
    .send({ email: parentOnly.email, role: "VIEWER" })
    .expect(201);
  for (const o of [parent, sub, fze]) {
    await account(o, "1265", "Loans to group companies", "ASSET");
    await account(o, "2175", "Loans from group companies", "LIABILITY");
    await account(o, "4415", "Interest from group companies", "REVENUE");
    await account(o, "6415", "Interest to group companies", "EXPENSE");
  }
  const acc = Object.fromEntries(
    (
      await ctx
        .http()
        .get(`${parent.base}/accounts`)
        .set(owner.auth)
        .expect(200)
    ).body.map((a: { code: string; id: string }) => [a.code, a.id]),
  );
  await ctx
    .http()
    .post(`${parent.base}/journals`)
    .set(owner.auth)
    .send({
      date: FROM,
      memo: "Capital",
      post: true,
      lines: [
        { accountId: acc["1120"], debit: "1000000.00" },
        { accountId: acc["3100"], credit: "1000000.00" },
      ],
    })
    .expect(201);
  G = `${parent.base}/consolidation/groups`;
  groupId = (
    await ctx
      .http()
      .post(G)
      .set(owner.auth)
      .send({ name: "GT group" })
      .expect(201)
  ).body.id;
  await ctx
    .http()
    .post(`${G}/${groupId}/members`)
    .set(owner.auth)
    .send({ orgId: sub.orgId })
    .expect(201);
  await ctx
    .http()
    .post(`${G}/${groupId}/members`)
    .set(owner.auth)
    .send({ orgId: fze.orgId })
    .expect(201);
  await ctx
    .http()
    .put(`${G}/${groupId}/rates`)
    .set(owner.auth)
    .send({
      memberOrgId: fze.orgId,
      periodEnd: T,
      closing: "23",
      average: "22.5",
      historical: "22",
    })
    .expect(200);
});
afterAll(async () => {
  await ctx?.app.close();
});

const terms = () => ({
  lenderOrgId: parent.orgId,
  borrowerOrgId: sub.orgId,
  principal: "600000",
  ratePercent: "10",
  startDate: FROM,
  maturityDate: `${Number(FROM.slice(0, 4)) + 2}-03-31`,
  description: "Working capital loan",
  accounts: ACCOUNTS,
});

describe("intercompany loans", () => {
  it("checks the companies, the currency and each account against its company chart", async () => {
    const fx = await ctx
      .http()
      .post(`${G}/${groupId}/loans`)
      .set(owner.auth)
      .send({ ...terms(), borrowerOrgId: fze.orgId })
      .expect(422);
    expect(fx.body.message).toContain("not supported yet");
    const wrong = await ctx
      .http()
      .post(`${G}/${groupId}/loans`)
      .set(owner.auth)
      .send({
        ...terms(),
        accounts: { ...ACCOUNTS, lenderLoan: "1120", borrowerExpense: "4415" },
      })
      .expect(422);
    expect(wrong.body.details.issues).toEqual([
      expect.stringMatching(
        /^GT Holding Ltd: 1120 .* cannot be the loan receivable$/,
      ),
      expect.stringMatching(
        /^GT Sub Pvt Ltd: 4415 .* cannot be the interest expense$/,
      ),
    ]);
    await ctx
      .http()
      .post(`${G}/${groupId}/loans`)
      .set(owner.auth)
      .send({ ...terms(), borrowerOrgId: parent.orgId })
      .expect(422);
    await ctx
      .http()
      .post(`${G}/${groupId}/loans`)
      .set(viewer.auth)
      .send(terms())
      .expect(403);
    loan = (
      await ctx
        .http()
        .post(`${G}/${groupId}/loans`)
        .set(owner.auth)
        .send(terms())
        .expect(201)
    ).body;
    expect(loan.reference).toBe("ICL-0001");
    expect(loan.flags.map((f) => f.kind)).toEqual(["NOT_DRAWN"]);
  });

  it("posts an advance, interest to the day and a repayment in both companies", async () => {
    await event({ kind: "REPAYMENT", date: FROM, amount: "10" }, 422);
    await event({ kind: "ADVANCE", date: FROM, amount: "700000" }, 422);
    await event({ kind: "ADVANCE", date: FROM, amount: "400000" }, 403, viewer);
    loan = await event({ kind: "ADVANCE", date: FROM, amount: "400000" });
    expect(await balance(parent, "1265")).toBe("400000.00");
    expect(await balance(parent, "1120")).toBe("600000.00");
    expect(await balance(sub, "2175")).toBe("-400000.00");
    expect(await balance(sub, "1120")).toBe("400000.00");
    const n = days(FROM, T);
    const expected = ((400000 * 10 * n) / 36500).toFixed(2);
    expect(loan.interestDue.amount).toBe(expected);
    if (n === 0) return;
    loan = await event({ kind: "INTEREST", date: T });
    expect(loan.balance.interest).toBe(expected);
    expect(await balance(parent, "4415")).toBe((-Number(expected)).toFixed(2));
    expect(await balance(sub, "6415")).toBe(expected);
    await event(
      {
        kind: "REPAYMENT",
        date: T,
        amount: (400000 + Number(expected) + 1).toFixed(2),
      },
      422,
    );
    loan = await event({ kind: "REPAYMENT", date: T, amount: "100000" });
    expect(loan.balance.outstanding).toBe(
      (300000 + Number(expected)).toFixed(2),
    );
    expect(await balance(sub, "1120")).toBe("300000.00");
  });

  it("refuses future dates and shows loans only to people who can read both companies", async () => {
    const next = new Date(Date.parse(`${T}T00:00:00Z`) + 86_400_000)
      .toISOString()
      .slice(0, 10);
    expect(
      (await event({ kind: "ADVANCE", date: next, amount: "1" }, 422)).message,
    ).toContain("future");
    expect(
      (
        await ctx
          .http()
          .get(`${G}/${groupId}/loans`)
          .set(viewer.auth)
          .expect(200)
      ).body.items,
    ).toHaveLength(1);
    const p = (
      await ctx
        .http()
        .get(`${G}/${groupId}/loans`)
        .set(parentOnly.auth)
        .expect(200)
    ).body;
    expect(p.items).toHaveLength(0);
    expect(p.hidden).toBe(1);
    const all = (
      await ctx.http().get(`${G}/${groupId}/loans`).set(owner.auth).expect(200)
    ).body;
    const byName = Object.fromEntries(
      all.byCompany.map((c: { name: string; net: string }) => [c.name, c.net]),
    );
    expect(byName["GT Holding Ltd"]).toBe(loan.balance.outstanding);
    expect(byName["GT Sub Pvt Ltd"]).toBe(
      (-Number(loan.balance.outstanding)).toFixed(2),
    );
  });

  it("eliminates the loan and its interest exactly in the consolidation and keeps rules off its accounts", async () => {
    const r = (
      await ctx
        .http()
        .get(`${G}/${groupId}/report?from=${FROM}&to=${T}`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(r.balanced).toBe(true);
    const row = (code: string) =>
      r.rows.find((x: { code: string }) => x.code === code);
    expect(row("1265").consolidated).toBe("0.00");
    expect(row("2175").consolidated).toBe("0.00");
    if (row("4415")) expect(row("4415").consolidated).toBe("0.00");
    const rule = await ctx
      .http()
      .post(`${G}/${groupId}/rules`)
      .set(owner.auth)
      .send({
        name: "Loans",
        left: { orgId: parent.orgId, code: "1265" },
        right: { orgId: sub.orgId, code: "2175" },
      })
      .expect(422);
    expect(rule.body.message).toContain("ICL-0001");
  });

  it("reverses only the latest event, in both companies", async () => {
    const [first, ...rest] = loan.events;
    const last = rest.at(-1) ?? first!;
    if (rest.length)
      expect(
        (
          await ctx
            .http()
            .post(
              `${G}/${groupId}/loans/${loan.id}/events/${first!.id}/reverse`,
            )
            .set(owner.auth)
            .send({ date: T })
            .expect(409)
        ).body.error,
      ).toBe("NOT_LATEST");
    const before = await balance(sub, "1120");
    loan = (
      await ctx
        .http()
        .post(`${G}/${groupId}/loans/${loan.id}/events/${last.id}/reverse`)
        .set(owner.auth)
        .send({ date: T })
        .expect(200)
    ).body;
    expect(loan.events.find((e) => e.id === last.id)!.reversedOn).toBe(T);
    expect(await balance(sub, "1120")).not.toBe(before);
    expect(
      (
        await ctx
          .http()
          .post(`${G}/${groupId}/loans/${loan.id}/events/${last.id}/reverse`)
          .set(owner.auth)
          .send({ date: T })
          .expect(409)
      ).body.error,
    ).toBe("ALREADY_REVERSED");
  });

  it("keeps the companies in the group while loans exist, and audits", async () => {
    expect(
      (
        await ctx
          .http()
          .delete(`${G}/${groupId}/members/${sub.orgId}`)
          .set(owner.auth)
          .expect(409)
      ).body.message,
    ).toContain("loans");
    expect(
      (await ctx.http().delete(`${G}/${groupId}`).set(owner.auth).expect(409))
        .body.error,
    ).toBe("GROUP_IN_USE");
    const audit = (
      await ctx
        .http()
        .get(
          `${parent.base}/audit-events?entityType=intercompany_loan&limit=100`,
        )
        .set(owner.auth)
        .expect(200)
    ).body;
    const actions = (Array.isArray(audit) ? audit : audit.items).map(
      (e: { action: string }) => e.action,
    );
    expect(actions).toContain("intercompany_loan.created");
    expect(actions).toContain("intercompany_loan.event_posted");
    expect(actions).toContain("intercompany_loan.event_reversed");
  });
});

describe("cash pooling", () => {
  it("shows each company against its balance to keep and suggests sweeps in the same currency", async () => {
    const before = (
      await ctx
        .http()
        .get(`${G}/${groupId}/cash-pool`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(before.policy).toEqual({ creditRate: "3", debitRate: "10" });
    await ctx
      .http()
      .put(`${G}/${groupId}/cash-pool`)
      .set(owner.auth)
      .send({ creditRate: "3", debitRate: "x", targets: {} })
      .expect(400);
    await ctx
      .http()
      .put(`${G}/${groupId}/cash-pool`)
      .set(owner.auth)
      .send({ creditRate: "3", debitRate: "11", targets: { [viewer.id]: "1" } })
      .expect(422);
    await ctx
      .http()
      .put(`${G}/${groupId}/cash-pool`)
      .set(viewer.auth)
      .send({ creditRate: "3", debitRate: "11", targets: {} })
      .expect(403);
    const subCash = Number(await balance(sub, "1120"));
    const p = (
      await ctx
        .http()
        .put(`${G}/${groupId}/cash-pool`)
        .set(owner.auth)
        .send({
          creditRate: "3",
          debitRate: "11",
          targets: {
            [parent.orgId]: "100000",
            [sub.orgId]: (subCash + 50000).toFixed(2),
            [fze.orgId]: "1000",
          },
        })
        .expect(200)
    ).body;
    const m = Object.fromEntries(
      p.members.map((x: { entityId: string }) => [x.entityId, x]),
    );
    expect(m[sub.orgId].shortfall).toBe("50000.00");
    expect(m[fze.orgId]).toMatchObject({
      currency: "AED",
      cash: "0.00",
      shortfall: "1000.00",
      inGroupCurrency: "0.00",
    });
    expect(p.sweeps).toEqual([
      {
        fromEntityId: parent.orgId,
        toEntityId: sub.orgId,
        currency: "INR",
        amount: "50000.00",
      },
    ]);
    expect(p.uncovered).toEqual([
      { entityId: fze.orgId, currency: "AED", amount: "1000.00" },
    ]);
    expect(p.interestSaving).toBe("4000.00");
    // Someone who cannot read every company's reports does not see the pool.
    await ctx
      .http()
      .get(`${G}/${groupId}/cash-pool`)
      .set(viewer.auth)
      .expect(403);
  });
});
