import { addDays, fiscalYearForDate } from "@talk2tax/accounting-engine";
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
 * VCFO-020 client profitability against the real API and database: projects linked to a customer,
 * or mostly billed to one, carry their costs to that client; shared projects count for nobody;
 * clients with no project of their own show revenue only; tenant isolation.
 */
const T = today();
let ctx: Ctx;
let owner: TestUser;
let outsider: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
let other: Awaited<ReturnType<typeof createOrg>>;
const c: Record<string, string> = {};
const p: Record<string, string> = {};

const invoice = (who: string, amount: string, projectId?: string) =>
  ctx
    .http()
    .post(`${org.base}/sales/documents`)
    .set(owner.auth)
    .send({
      kind: "INVOICE",
      contactId: c[who],
      issueDate: addDays(T, -30),
      dueDate: addDays(T, 30),
      post: true,
      lines: [
        {
          accountId: org.acc["4100"],
          quantity: "1",
          unitPrice: amount,
          ...(projectId ? { projectId } : {}),
        },
      ],
    })
    .expect(201);
const cost = (account: string, amount: string, projectId: string) =>
  ctx
    .http()
    .post(`${org.base}/journals`)
    .set(owner.auth)
    .send({
      date: addDays(T, -20),
      memo: "Project cost",
      post: true,
      lines: [
        { accountId: org.acc[account], debit: amount, projectId },
        { accountId: org.acc["1120"], credit: amount },
      ],
    })
    .expect(201);
const ask = async (base = org.base, who = owner) =>
  (
    await ctx
      .http()
      .get(`${base}/cfo/questions/CLIENT_PROFITABILITY`)
      .set(who.auth)
      .expect(200)
  ).body;

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, "Client Profit Owner");
  outsider = await registerUser(ctx, "Client Profit Outsider");
  org = await createOrg(ctx, owner, { name: "Client Profit Co" });
  other = await createOrg(ctx, outsider, { name: "Other Client Profit Co" });
  const fy = fiscalYearForDate(addDays(T, -30), 4);
  await ctx
    .http()
    .post(`${org.base}/periods/fiscal-years`)
    .set(owner.auth)
    .send({ fiscalYear: fy });
  for (const name of ["Acme Retail", "Bluebird", "Cobalt"])
    c[name] = (
      await ctx
        .http()
        .post(`${org.base}/contacts`)
        .set(owner.auth)
        .send({ name, isCustomer: true })
        .expect(201)
    ).body.id;
  const project = async (code: string, contactId?: string) =>
    (p[code] = (
      await ctx
        .http()
        .post(`${org.base}/dimensions`)
        .set(owner.auth)
        .send({
          type: "PROJECT",
          code,
          name: `Project ${code}`,
          ...(contactId ? { contactId } : {}),
        })
        .expect(201)
    ).body.id);
  await project("ACME");
  await project("BLUE", c["Bluebird"]);
  await project("SHARED");
});
afterAll(async () => {
  await ctx?.app.close();
});

describe("client profitability (VCFO-020)", () => {
  it("shows revenue only until clients have projects with costs", async () => {
    await invoice("Acme Retail", "50000.00");
    const r = await ask();
    expect(r.title).toBe("Clients by revenue and payment");
    expect(r.confidence).toBe("LOW");
    expect(r.table.columns.map((x: { key: string }) => x.key)).not.toContain(
      "contribution",
    );
  });

  it("charges each client with its own projects' costs, and shared projects to nobody", async () => {
    // Acme owns ACME by revenue (all of it); Bluebird owns BLUE by link; SHARED is split 50/50.
    await invoice("Acme Retail", "100000.00", p.ACME);
    await cost("6100", "40000.00", p.ACME!);
    await invoice("Bluebird", "60000.00");
    await cost("6400", "80000.00", p.BLUE!);
    await invoice("Acme Retail", "30000.00", p.SHARED);
    await invoice("Cobalt", "30000.00", p.SHARED);
    await cost("6400", "10000.00", p.SHARED!);
    const r = await ask();
    expect(r.title).toBe("Clients by profit, revenue and payment");
    expect(r.verdict).toBe("WATCH");
    expect(r.confidence).toBe("HIGH");
    expect(r.table.rows).toEqual([
      expect.objectContaining({
        client: "Acme Retail",
        revenue: "180000.00",
        costs: "40000.00",
        contribution: "140000.00",
        margin: "77.8",
      }),
      expect.objectContaining({
        client: "Bluebird",
        revenue: "60000.00",
        costs: "80000.00",
        contribution: "-20000.00",
        margin: "-33.3",
      }),
      expect.objectContaining({
        client: "Cobalt",
        revenue: "30000.00",
        costs: null,
        contribution: null,
      }),
    ]);
    expect(r.figures).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          label: "Revenue with costs known",
          value: "88.9",
        }),
      ]),
    );
    expect(r.summary).toContain("Bluebird cost more than it brought in");
  });

  it("keeps each organisation to its own books", async () => {
    await ctx
      .http()
      .get(`${other.base}/cfo/questions/CLIENT_PROFITABILITY`)
      .set(owner.auth)
      .expect(404);
    const theirs = await ask(other.base, outsider);
    expect(theirs.verdict).toBe("NO_DATA");
  });
});
