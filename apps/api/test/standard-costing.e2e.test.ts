import { fiscalYearForDate } from "@talk2tax/accounting-engine";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { bootApp, createOrg, Ctx, registerUser, TestUser } from "./helpers";

/**
 * Standard costing against the real API and database (INV-011): stock carried at standard, the
 * price difference on receipts posted as a purchase price variance, issues at standard, revising
 * the standard revalues stock on hand (and reverses), landed costs and vendor returns on standard
 * items, variance totals, set-up checks and permissions.
 */
const T = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
const shift = (iso: string, days: number) =>
  new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000)
    .toISOString()
    .slice(0, 10);

let ctx: Ctx;
let owner: TestUser;
let viewer: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
let I: string;
let ppv: string;
const get = async (id: string) =>
  (await ctx.http().get(`${I}/items/${id}`).set(owner.auth).expect(200)).body;
const journal = async (id: string) =>
  (
    await ctx
      .http()
      .get(`${org.base}/journals/${id}`)
      .set(owner.auth)
      .expect(200)
  ).body;
const lines = (j: {
  lines: { accountId: string; debit: string; credit: string }[];
}) =>
  Object.fromEntries(
    j.lines.map((l) => [
      l.accountId,
      Number(l.debit) ? `Dr ${l.debit}` : `Cr ${l.credit}`,
    ]),
  );
const move = (id: string, b: Record<string, unknown>) =>
  ctx
    .http()
    .post(`${I}/items/${id}/movements`)
    .set(owner.auth)
    .send({ date: T, ...b });
const item = (b: Record<string, unknown>) =>
  ctx
    .http()
    .post(`${I}/items`)
    .set(owner.auth)
    .send({
      name: "Steel bracket",
      unit: "pcs",
      inventoryAccountId: org.acc["1300"],
      cogsAccountId: org.acc["5000"],
      ...b,
    });

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, "Standard Owner");
  viewer = await registerUser(ctx, "Standard Viewer");
  org = await createOrg(ctx, owner, { name: "Standard Cost Works" });
  I = `${org.base}/inventory`;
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
  ppv = (
    await ctx
      .http()
      .post(`${org.base}/accounts`)
      .set(owner.auth)
      .send({
        code: "5100",
        name: "Purchase Price Variance",
        type: "EXPENSE",
        subtype: "COST_OF_SALES",
      })
      .expect(201)
  ).body.id;
});
afterAll(async () => {
  await ctx?.app.close();
});

describe("standard costing", () => {
  it("needs a standard cost and an expense variance account", async () => {
    expect(
      (await item({ code: "STD-X", costingMethod: "STANDARD" }).expect(422))
        .body.details.issues,
    ).toEqual([
      "Give the standard cost of one unit",
      "Choose the expense account purchase price variances go to",
    ]);
    expect(
      (
        await item({
          code: "STD-X",
          costingMethod: "STANDARD",
          standardCost: "0",
          varianceAccountId: org.acc["1300"],
        }).expect(422)
      ).body.details.issues,
    ).toEqual([
      "The standard cost must be more than zero",
      "Post variances to an expense account",
    ]);
  });

  it("takes receipts in at standard and posts the price difference as a variance", async () => {
    const s = (
      await item({
        code: "STD-1",
        costingMethod: "STANDARD",
        standardCost: "100",
        varianceAccountId: ppv,
      }).expect(201)
    ).body;
    expect(s).toMatchObject({
      costingMethod: "STANDARD",
      standardCost: "100",
      accounts: { variance: { id: ppv } },
    });
    await move(s.id, {
      kind: "RECEIPT",
      date: shift(T, -5),
      quantity: "10",
      unitCost: "105",
      counterAccountId: org.acc["2100"],
    }).expect(201);
    let i = await get(s.id);
    const r1 = i.movements.at(-1);
    expect(r1).toMatchObject({
      value: "1000.00",
      unitCost: "100.0000",
      variance: "50.00",
      paidUnitCost: "105",
    });
    expect(lines(await journal(r1.entryId))).toEqual({
      [org.acc["1300"]]: "Dr 1000.00",
      [ppv]: "Dr 50.00",
      [org.acc["2100"]]: "Cr 1050.00",
    });
    await move(s.id, {
      kind: "RECEIPT",
      date: shift(T, -4),
      quantity: "5",
      unitCost: "96",
      counterAccountId: org.acc["2100"],
    }).expect(201);
    i = await get(s.id);
    expect(lines(await journal(i.movements.at(-1).entryId))).toEqual({
      [org.acc["1300"]]: "Dr 500.00",
      [ppv]: "Cr 20.00",
      [org.acc["2100"]]: "Cr 480.00",
    });
    // Issues leave at standard.
    await move(s.id, {
      kind: "ISSUE",
      date: shift(T, -3),
      quantity: "4",
    }).expect(201);
    i = await get(s.id);
    expect(i.movements.at(-1)).toMatchObject({
      value: "-400.00",
      unitCost: "100.0000",
    });
    expect(i).toMatchObject({
      onHand: "11",
      value: "1100.00",
      variances: { adverse: "50.00", favourable: "20.00", net: "30.00" },
    });
    // A count that finds more takes it in at standard, with no cost needed.
    await move(s.id, {
      kind: "ADJUSTMENT",
      date: shift(T, -3),
      quantity: "12",
      counterAccountId: org.acc["6900"],
    }).expect(201);
    expect(await get(s.id)).toMatchObject({ onHand: "12", value: "1200.00" });
  });

  it("revises the standard, revaluing stock on hand, and reverses the revision", async () => {
    const s = (
      await item({
        code: "STD-2",
        costingMethod: "STANDARD",
        standardCost: "50",
        varianceAccountId: ppv,
      }).expect(201)
    ).body;
    await move(s.id, {
      kind: "RECEIPT",
      date: shift(T, -3),
      quantity: "8",
      unitCost: "50",
      counterAccountId: org.acc["2100"],
    }).expect(201);
    const revise = (b: Record<string, unknown>, user = owner) =>
      ctx
        .http()
        .post(`${I}/items/${s.id}/standard-cost`)
        .set(user.auth)
        .send({ date: T, ...b });
    await revise(
      { standardCost: "55", reason: "New supplier price list" },
      viewer,
    ).expect(403);
    expect(
      (await revise({ standardCost: "50", reason: "x" }).expect(422)).body
        .details.issues,
    ).toEqual(["That is already the standard cost"]);
    const r = (
      await revise({
        standardCost: "55",
        reason: "New supplier price list",
      }).expect(200)
    ).body;
    expect(r).toMatchObject({ standardCost: "55", value: "440.00" });
    const m = r.movements.at(-1);
    expect(m).toMatchObject({
      kind: "REVALUATION",
      quantity: "0",
      value: "40.00",
      variance: "-40.00",
      revaluation: { from: "50", to: "55" },
    });
    expect(lines(await journal(m.entryId))).toEqual({
      [org.acc["1300"]]: "Dr 40.00",
      [ppv]: "Cr 40.00",
    });
    // A standard cannot be set through the item while stock is on hand.
    expect(
      (
        await ctx
          .http()
          .put(`${I}/items/${s.id}`)
          .set(owner.auth)
          .send({ standardCost: "60" })
          .expect(422)
      ).body.details.issues,
    ).toEqual([
      "Stock is on hand: revise the standard cost instead, which revalues it",
    ]);
    const back = (
      await ctx
        .http()
        .post(`${I}/items/${s.id}/reverse`)
        .set(owner.auth)
        .send({ date: T, reason: "Price list withdrawn" })
        .expect(200)
    ).body;
    expect(back).toMatchObject({ standardCost: "50", value: "400.00" });
    const v = (
      await ctx.http().get(`${I}/valuation`).set(viewer.auth).expect(200)
    ).body;
    expect(v.agrees).toBe(true);
  });

  it("puts landed costs and vendor return differences to the variance account", async () => {
    const s = (
      await item({
        code: "STD-3",
        costingMethod: "STANDARD",
        standardCost: "20",
        varianceAccountId: ppv,
      }).expect(201)
    ).body;
    const rec = (
      await move(s.id, {
        kind: "RECEIPT",
        date: shift(T, -3),
        quantity: "10",
        unitCost: "22",
        counterAccountId: org.acc["2100"],
      }).expect(201)
    ).body.movementId;
    await ctx
      .http()
      .post(`${I}/landed-costs`)
      .set(owner.auth)
      .send({
        date: shift(T, -2),
        description: "Freight",
        amount: "30",
        basis: "VALUE",
        counterAccountId: org.acc["2100"],
        receiptIds: [rec],
      })
      .expect(201);
    let i = await get(s.id);
    const lc = i.movements.at(-1);
    expect(lc).toMatchObject({
      kind: "LANDED_COST",
      value: "0.00",
      variance: "30.00",
    });
    expect(lines(await journal(lc.entryId))).toEqual({
      [ppv]: "Dr 30.00",
      [org.acc["2100"]]: "Cr 30.00",
    });
    await ctx
      .http()
      .post(`${I}/items/${s.id}/returns`)
      .set(owner.auth)
      .send({ date: T, kind: "VENDOR", movementId: rec, quantity: "2" })
      .expect(201);
    i = await get(s.id);
    const ret = i.movements.at(-1);
    // Back to the vendor at the 22 paid; stock leaves at the standard 20.
    expect(ret).toMatchObject({ value: "-40.00", variance: "-4.00" });
    expect(lines(await journal(ret.entryId))).toEqual({
      [org.acc["2100"]]: "Dr 44.00",
      [ppv]: "Cr 4.00",
      [org.acc["1300"]]: "Cr 40.00",
    });
    expect(i).toMatchObject({
      onHand: "8",
      value: "160.00",
      variances: { net: "46.00" },
    });
  });

  it("switches an empty item to standard and keeps batches off it", async () => {
    const a = (await item({ code: "AVG-STD" }).expect(201)).body;
    const put = (b: Record<string, unknown>) =>
      ctx.http().put(`${I}/items/${a.id}`).set(owner.auth).send(b);
    expect(
      (await put({ costingMethod: "STANDARD" }).expect(422)).body.details
        .issues,
    ).toEqual([
      "Give the standard cost of one unit",
      "Choose the expense account purchase price variances go to",
    ]);
    expect(
      (
        await put({
          costingMethod: "STANDARD",
          standardCost: "12.5",
          varianceAccountId: ppv,
        }).expect(200)
      ).body,
    ).toMatchObject({ costingMethod: "STANDARD", standardCost: "12.5" });
    expect(
      (
        await move(a.id, {
          kind: "RECEIPT",
          quantity: "2",
          unitCost: "12",
          counterAccountId: org.acc["2100"],
          batch: "L1",
        }).expect(422)
      ).body.details.issues,
    ).toEqual([
      "This item is costed at standard cost; batches are kept only for batch-costed items",
    ]);
  });
});
