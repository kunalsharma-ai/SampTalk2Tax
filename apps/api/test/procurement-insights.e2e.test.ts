import { fiscalYearForDate } from "@talk2tax/accounting-engine";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { bootApp, createOrg, Ctx, registerUser, TestUser } from "./helpers";

/**
 * Possible duplicate purchases and suggested vendors on a requisition (PROC-028, PROC-021) against
 * the real API and database: other requisitions, open purchase orders and posted bills of the same
 * item on the same account, and vendors ranked by what they supplied before and at what price.
 */
const T = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
const addDays = (iso: string, n: number) =>
  new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000)
    .toISOString()
    .slice(0, 10);

let ctx: Ctx;
let owner: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
let R: string;
const v: Record<string, string> = {};
let other: { id: string; number: string };
let po: { id: string; reference: string };

const bill = (
  vendor: string,
  daysAgo: number,
  lines: [string, string][],
  ref: string,
) =>
  ctx
    .http()
    .post(`${org.base}/purchases/documents`)
    .set(owner.auth)
    .send({
      kind: "BILL",
      contactId: v[vendor],
      issueDate: addDays(T, -daysAgo),
      dueDate: addDays(T, -daysAgo),
      reference: ref,
      post: true,
      lines: lines.map(([description, unitPrice]) => ({
        accountId: org.acc["6600"],
        description,
        quantity: "2",
        unitPrice,
      })),
    })
    .expect(201);

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, "Insight Owner");
  org = await createOrg(ctx, owner, { name: "Insights Test Pvt Ltd" });
  R = `${org.base}/procurement/requisitions`;
  for (const fy of new Set(
    [addDays(T, -200), T].map((d) => fiscalYearForDate(d, 4)),
  ))
    await ctx
      .http()
      .post(`${org.base}/periods/fiscal-years`)
      .set(owner.auth)
      .send({ fiscalYear: fy });
  for (const name of ["Acme Furniture", "Bharat Office", "Chandra Print"])
    v[name] = (
      await ctx
        .http()
        .post(`${org.base}/contacts`)
        .set(owner.auth)
        .send({ name, isVendor: true })
        .expect(201)
    ).body.id;
  await bill("Acme Furniture", 200, [["Ergonomic chairs", "4800"]], "AF-1");
  await bill(
    "Acme Furniture",
    30,
    [
      ["Ergonomic chair", "4700"],
      ["Standing desk", "9000"],
    ],
    "AF-2",
  );
  await bill("Bharat Office", 20, [["ergonomic chair black", "4500"]], "BO-1");
  await bill("Chandra Print", 10, [["Office printer", "20000"]], "CP-1");
  po = (
    await ctx
      .http()
      .post(`${org.base}/purchases/orders`)
      .set(owner.auth)
      .send({
        contactId: v["Acme Furniture"],
        orderDate: T,
        expectedDate: addDays(T, 7),
        lines: [
          {
            accountId: org.acc["6600"],
            description: "Ergonomic chairs for the new floor",
            quantity: "6",
            unitPrice: "4700",
          },
        ],
      })
      .expect(201)
  ).body;
  other = (
    await ctx
      .http()
      .post(R)
      .set(owner.auth)
      .send({
        title: "Reception",
        neededBy: addDays(T, 10),
        lines: [
          {
            description: "Ergonomic chair",
            quantity: "1",
            estimatedUnitPrice: "5000",
            accountId: org.acc["6600"],
          },
        ],
      })
      .expect(201)
  ).body;
}, 120_000);
afterAll(async () => {
  await ctx?.app.close();
});

describe("requisition insights (PROC-028, PROC-021)", () => {
  it("flags the same item on the same account asked for, ordered or billed in the last 90 days", async () => {
    const r = (
      await ctx
        .http()
        .post(R)
        .set(owner.auth)
        .send({
          title: "Chairs and desks",
          neededBy: addDays(T, 20),
          lines: [
            {
              description: "Ergonomic chair",
              quantity: "10",
              estimatedUnitPrice: "4500",
              accountId: org.acc["6600"],
            },
            {
              description: "Standing desks",
              quantity: "2",
              estimatedUnitPrice: "9000",
              accountId: org.acc["6600"],
            },
            {
              description: "Ergonomic chair",
              quantity: "1",
              estimatedUnitPrice: "100",
              accountId: org.acc["6200"],
            },
          ],
        })
        .expect(201)
    ).body;
    const d = r.insights.duplicates;
    const refs = d.matches
      .map(
        (m: { kind: string; reference: string; line: string }) =>
          `${m.kind} ${m.reference} ${m.line}`,
      )
      .sort();
    expect(refs).toEqual(
      [
        `BILL ${d.matches.find((m: { vendor: string; date: string }) => m.vendor === "Acme Furniture" && m.date === addDays(T, -30)).reference} Ergonomic chair`,
        `BILL ${d.matches.find((m: { vendor: string; date: string }) => m.vendor === "Acme Furniture" && m.date === addDays(T, -30)).reference} Standing desks`,
        `BILL ${d.matches.find((m: { vendor: string }) => m.vendor === "Bharat Office").reference} Ergonomic chair`,
        `ORDER ${po.reference} Ergonomic chair`,
        `REQUISITION ${other.number} Ergonomic chair`,
      ].sort(),
    );
    expect(
      d.matches.some((m: { date: string }) => m.date === addDays(T, -200)),
    ).toBe(false);
    expect(d.summary).toBe(
      "5 recent records look like the same purchase: check it is not bought twice.",
    );
    expect(
      d.matches.find((m: { kind: string }) => m.kind === "ORDER"),
    ).toMatchObject({
      vendor: "Acme Furniture",
      status: "DRAFT",
      quantity: "6",
      amount: "28200.00",
      words: `purchase order ${po.reference} from Acme Furniture on ${T}`,
    });
  });

  it("suggests vendors who supplied the items, most items first, then the lowest last price", async () => {
    const r = (
      await ctx
        .http()
        .post(R)
        .set(owner.auth)
        .send({
          title: "More chairs",
          neededBy: addDays(T, 20),
          lines: [
            {
              description: "Ergonomic chairs",
              quantity: "4",
              estimatedUnitPrice: "4500",
              accountId: org.acc["6300"],
            },
            {
              description: "Standing desk",
              quantity: "1",
              estimatedUnitPrice: "9000",
              accountId: org.acc["6300"],
            },
          ],
        })
        .expect(201)
    ).body;
    const s = r.insights.suggestedVendors;
    expect(s.map((x: { vendorName: string }) => x.vendorName)).toEqual([
      "Acme Furniture",
      "Bharat Office",
    ]);
    expect(s[0]).toMatchObject({
      reasons: [
        "Supplied 2 of the 2 items before",
        "Lowest last price on 1 of them",
        `Last billed on ${addDays(T, -30)}`,
      ],
    });
    expect(
      s[0].lastPrices.map((p: { line: string; unitPrice: string }) => [
        p.line,
        p.unitPrice,
      ]),
    ).toEqual([
      ["Ergonomic chairs", "4700"],
      ["Standing desk", "9000"],
    ]);
    expect(s[1]).toMatchObject({
      reasons: [
        "Supplied 1 of the 2 items before",
        "Lowest last price",
        `Last billed on ${addDays(T, -20)}`,
      ],
    });
    // A different account: no duplicates, but the vendors still apply.
    expect(r.insights.duplicates.matches).toEqual([]);
  });

  it("stops once the requisition is ordered, rejected or cancelled", async () => {
    const r = (
      await ctx
        .http()
        .post(`${R}/${other.id}/cancel`)
        .set(owner.auth)
        .send({ reason: "Not needed" })
        .expect(200)
    ).body;
    expect(r.insights).toBeNull();
  });
});
