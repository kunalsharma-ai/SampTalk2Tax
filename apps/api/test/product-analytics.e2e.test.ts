import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AdminService } from "../src/admin/admin.service";
import { bootApp, createOrg, Ctx, registerUser, TestUser } from "./helpers";

/**
 * Product analytics for platform staff (ADMIN-016) against the real API and database: an organisation
 * that posts an invoice counts as active and as using Sales; staff actions are not product use; no
 * organisation is named; only platform staff may look.
 */
let ctx: Ctx;
let admin: TestUser;
let owner: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
const TAG = randomUUID().slice(0, 8);
const T = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
type Report = {
  days: number;
  organisations: { total: number; active: number; new: number };
  people: {
    activeLastDay: number;
    activeLast30Days: number;
    newInWindow: number;
  };
  areas: {
    area: string;
    organisations: number;
    share: string;
    actions: number;
  }[];
};
const report = async (q: Record<string, string> = {}) =>
  (
    await ctx
      .http()
      .get("/v1/admin/product-analytics")
      .query(q)
      .set(admin.auth)
      .expect(200)
  ).body as Report;

beforeAll(async () => {
  ctx = await bootApp();
  admin = await registerUser(ctx, `Analytics Admin ${TAG}`);
  owner = await registerUser(ctx, `Analytics Owner ${TAG}`);
  await ctx.app.get(AdminService).grant(admin.email, "SUPER_ADMIN");
  org = await createOrg(ctx, owner, { name: `Analysed Co ${TAG}` });
});
afterAll(async () => ctx?.app.close());

describe("product analytics", () => {
  it("lets only platform staff look, for 7, 30 or 90 days", async () => {
    await ctx
      .http()
      .get("/v1/admin/product-analytics")
      .set(owner.auth)
      .expect(403);
    await ctx
      .http()
      .get("/v1/admin/product-analytics")
      .query({ days: "5" })
      .set(admin.auth)
      .expect(400);
    expect((await report({ days: "7" })).days).toBe(7);
  });

  it("counts an organisation that invoices as active and using Sales, without naming it", async () => {
    const before = await report();
    const sales = (r: Report) => r.areas.find((a) => a.area === "Sales")!;
    const customer = (
      await ctx
        .http()
        .post(`${org.base}/contacts`)
        .set(owner.auth)
        .send({ name: `Buyer ${TAG}`, isCustomer: true })
        .expect(201)
    ).body.id;
    await ctx
      .http()
      .post(`${org.base}/sales/documents`)
      .set(owner.auth)
      .send({
        kind: "INVOICE",
        contactId: customer,
        issueDate: T,
        dueDate: T,
        post: true,
        lines: [
          { accountId: org.acc["4100"], quantity: "1", unitPrice: "750.00" },
        ],
      })
      .expect(201);
    const after = await report();
    expect(after.organisations.active).toBeGreaterThanOrEqual(1);
    expect(after.organisations.new).toBeGreaterThanOrEqual(1);
    expect(after.people.activeLastDay).toBeGreaterThanOrEqual(1);
    expect(sales(after).organisations).toBeGreaterThanOrEqual(1);
    expect(sales(after).actions).toBeGreaterThan(sales(before).actions);
    expect(after.areas).toHaveLength(14);
    const text = JSON.stringify(after);
    expect(text).not.toContain(TAG);
    expect(text).not.toContain("750");
    expect(text).not.toContain(org.orgId);
  });
});
