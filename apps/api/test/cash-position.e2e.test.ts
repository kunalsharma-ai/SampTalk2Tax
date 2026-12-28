import { addDays } from "@talk2tax/accounting-engine";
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
 * Cash positioning (TRS-002) against the real API and database: with no bank balance the position
 * is what the books carry; once a bank feed sends transactions with running balances (out of
 * order on the same day), the position is the bank's latest balance, and statement lines not yet
 * in the books explain the difference. Permissions and tenant isolation.
 */
const T = today();
let ctx: Ctx;
let owner: TestUser;
let viewer: TestUser;
let outsider: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
let bank: string;
const U = () => `${org.base}/treasury/cash-position`;
type Row = {
  id: string;
  position: string;
  positionFrom: string;
  freshness: string;
  book: string;
  difference: string | null;
  unexplained: string | null;
  bank: { source: string; balance: string; date: string } | null;
  unmatched: { count: number; moneyIn: string; moneyOut: string };
  notes: string[];
};
const get = async () =>
  (await ctx.http().get(U()).set(viewer.auth).expect(200)).body as {
    accounts: Row[];
    totals: {
      currency: string;
      book: string;
      position: string;
      fromBank: number;
    }[];
    counts: Record<string, number>;
  };

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, "Cash Owner");
  viewer = await registerUser(ctx, "Cash Viewer");
  outsider = await registerUser(ctx, "Cash Outsider");
  org = await createOrg(ctx, owner, { name: "Godavari Mills" });
  await createOrg(ctx, outsider, { name: "Other Org" });
  await ctx
    .http()
    .post(`${org.base}/members`)
    .set(owner.auth)
    .send({ email: viewer.email, role: "VIEWER" })
    .expect(201);
  bank = org.acc["1120"]!;
  await ctx
    .http()
    .post(`${org.base}/journals`)
    .set(owner.auth)
    .send({
      date: addDays(T, -10),
      memo: "Capital",
      post: true,
      lines: [
        { accountId: bank, debit: "100000.00" },
        { accountId: org.acc["3100"], credit: "100000.00" },
      ],
    })
    .expect(201);
});
afterAll(async () => ctx?.app.close());

describe("cash position", () => {
  it("uses the books while the bank has sent no balance", async () => {
    const r = await get();
    const b = r.accounts.find((a) => a.id === bank)!;
    expect(b).toMatchObject({
      book: "100000.00",
      position: "100000.00",
      positionFrom: "BOOKS",
      freshness: "NONE",
      bank: null,
      difference: null,
    });
    expect(b.notes[0]).toMatch(/No statement with a running balance/);
    await ctx.http().get(U()).set(outsider.auth).expect(404);
  });

  it("takes the bank's latest balance from a feed, and explains the gap", async () => {
    const f = (
      await ctx
        .http()
        .post(`${org.base}/banking/feeds`)
        .set(owner.auth)
        .send({
          accountId: bank,
          name: "Host to host",
          kind: "TRANSACTIONS",
          expectEveryHours: 24,
        })
        .expect(201)
    ).body;
    const auth = { Authorization: `Bearer ${f.token}` };
    // Sent out of order: 100000 + 5000 = 105000, then - 2000 = 103000.
    const d = (
      await ctx
        .http()
        .post("/v1/bank-feed/transactions")
        .set(auth)
        .send({
          transactions: [
            {
              id: "T2",
              date: T,
              amount: "-2000.00",
              description: "Courier charges",
              balance: "103000.00",
            },
            {
              id: "T1",
              date: T,
              amount: "5000.00",
              description: "Customer receipt",
              balance: "105000.00",
            },
          ],
        })
        .expect(200)
    ).body;
    expect(d).toMatchObject({ outcome: "IMPORTED", imported: 2 });

    const r = await get();
    const b = r.accounts.find((a) => a.id === bank)!;
    expect(b).toMatchObject({
      position: "103000.00",
      positionFrom: "BANK",
      freshness: "CURRENT",
      book: "100000.00",
      difference: "3000.00",
      unexplained: "0.00",
      bank: { source: "FEED", balance: "103000", date: T },
      unmatched: { count: 2, moneyIn: "5000.00", moneyOut: "2000.00" },
    });
    expect(b.notes).toEqual(["2 statement lines not yet in the books."]);
    expect(r.totals.find((t) => t.currency === "INR")).toMatchObject({
      fromBank: 1,
    });
    expect(r.counts).toMatchObject({ fromBank: 1, current: 1 });
  });
});
