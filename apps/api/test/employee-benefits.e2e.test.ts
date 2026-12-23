import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  bootApp,
  createOrg,
  Ctx,
  registerUser,
  TestUser,
  today,
} from "./helpers";

// Employee benefits accounting (PAY-015): gratuity provision, an insurance premium spread over its
// cover, and a monthly benefit, accrued month by month in one journal each.
const t = today();
const FY =
  Number(t.slice(5, 7)) >= 4
    ? Number(t.slice(0, 4))
    : Number(t.slice(0, 4)) - 1;
const APR = `${FY}-04`;
const MAY = `${FY}-05`;

let ctx: Ctx;
let owner: TestUser;
let viewer: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
const emp: Record<string, string> = {};
type Line = {
  accountId: string;
  debit: string;
  credit: string;
  description: string;
};
const http = () => ctx.http();
const overview = async (period: string) =>
  (
    await http()
      .get(`${org.base}/payroll/benefits?period=${period}`)
      .set(owner.auth)
      .expect(200)
  ).body;
const journal = async (id: string) =>
  (await http().get(`${org.base}/journals/${id}`).set(owner.auth).expect(200))
    .body as { lines: Line[] };

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, "Benefits Owner");
  viewer = await registerUser(ctx, "Benefits Viewer");
  org = await createOrg(ctx, owner);
  await http()
    .post(`${org.base}/members`)
    .set(owner.auth)
    .send({ email: viewer.email, role: "VIEWER" })
    .expect(201);
  await http()
    .put(`${org.base}/payroll/settings`)
    .set(owner.auth)
    .send({})
    .expect(200);
  const add = async (
    code: string,
    name: string,
    joined: string,
    basic: string,
  ) =>
    (
      await http()
        .post(`${org.base}/payroll/employees`)
        .set(owner.auth)
        .send({
          code,
          name,
          dateOfJoining: joined,
          structure: {
            effectiveFrom: joined,
            components: [
              {
                code: "BASIC",
                name: "Basic",
                kind: "WAGES",
                monthlyAmount: basic,
              },
              {
                code: "HRA",
                name: "HRA",
                kind: "EXCLUDED",
                monthlyAmount: "10000",
              },
            ],
          },
        })
        .expect(201)
    ).body.id as string;
  emp.asha = await add("E001", "Asha Kulkarni", `${FY - 6}-04-01`, "26000");
  emp.ravi = await add("E002", "Ravi More", `${FY - 1}-10-01`, "20800");
});
afterAll(async () => {
  await ctx.app.close();
});

describe("employee benefits accounting (PAY-015)", () => {
  let insurance: string;
  let meal: string;

  it("sets up gratuity, an insurance premium paid up front and a monthly benefit", async () => {
    await http()
      .post(`${org.base}/payroll/benefits/plans`)
      .set(owner.auth)
      .send({ name: "Gratuity", kind: "GRATUITY" })
      .expect(201);
    await http()
      .post(`${org.base}/payroll/benefits/plans`)
      .set(owner.auth)
      .send({ name: "Gratuity again", kind: "GRATUITY" })
      .expect(409);
    const bad = await http()
      .post(`${org.base}/payroll/benefits/plans`)
      .set(owner.auth)
      .send({
        name: "Health cover",
        kind: "INSURANCE",
        amount: "120000",
        startMonth: APR,
        coverMonths: 12,
      })
      .expect(422);
    expect(JSON.stringify(bad.body)).toContain(
      "Enter when the premium was paid",
    );
    insurance = (
      await http()
        .post(`${org.base}/payroll/benefits/plans`)
        .set(owner.auth)
        .send({
          name: "Group health cover",
          kind: "INSURANCE",
          amount: "120000",
          startMonth: APR,
          coverMonths: 12,
          paidOn: `${APR}-01`,
          bankAccountId: org.acc["1120"],
        })
        .expect(201)
    ).body.id;
    meal = (
      await http()
        .post(`${org.base}/payroll/benefits/plans`)
        .set(owner.auth)
        .send({
          name: "Meal card",
          kind: "MONTHLY",
          amount: "2200",
          startMonth: APR,
          employeeIds: [emp.ravi],
        })
        .expect(201)
    ).body.id;
    await http()
      .get(`${org.base}/payroll/benefits?period=${APR}`)
      .set(viewer.auth)
      .expect(403);
    const o = await overview(APR);
    const plan = o.plans.find((p: { id: string }) => p.id === insurance);
    expect(plan.thisMonth).toBe("10000.00");
    const premium = await journal(plan.paymentJournalEntryId);
    expect(
      premium.lines.find((l) => l.accountId === org.acc["1120"])!.credit,
    ).toBe("120000.00");
  });

  it("previews and posts a month: gratuity for service so far, a twelfth of the premium, the meal card", async () => {
    const o = await overview(APR);
    // Asha: 26,000 x 15/26 x 6 years = 90,000; Ravi: 20,800 x 15/26 x 0.5 years = 6,000.
    expect(o.preview.byKind).toEqual({
      GRATUITY: "96000.00",
      INSURANCE: "10000.00",
      MONTHLY: "2200.00",
    });
    const asha = o.gratuity.find(
      (g: { employeeId: string }) => g.employeeId === emp.asha,
    );
    expect(asha).toMatchObject({
      wages: "26000.00",
      provision: "90000.00",
      payableIfLeft: "90000.00",
      eligible: true,
      years: 6,
    });
    expect(
      o.gratuity.find((g: { employeeId: string }) => g.employeeId === emp.ravi),
    ).toMatchObject({ eligible: false, payableIfLeft: "0.00" });

    const posted = (
      await http()
        .post(`${org.base}/payroll/benefits/postings`)
        .set(owner.auth)
        .send({ period: APR })
        .expect(201)
    ).body;
    expect(posted.preview).toBeNull();
    expect(posted.posting.total).toBe("108200.00");
    const j = await journal(posted.posting.journalEntryId);
    const debits = j.lines
      .filter((l) => Number(l.debit) > 0)
      .map((l) => l.debit)
      .sort();
    expect(debits).toEqual(["10000.00", "2200.00", "96000.00"]);
    expect(j.lines.find((l) => l.credit === "10000.00")).toBeTruthy();
    await http()
      .post(`${org.base}/payroll/benefits/postings`)
      .set(owner.auth)
      .send({ period: APR })
      .expect(409);
  });

  it("accrues only the change in gratuity the next month, and stops an ended benefit", async () => {
    await http()
      .post(`${org.base}/payroll/benefits/plans/${meal}/end`)
      .set(owner.auth)
      .send({ endMonth: APR })
      .expect(200);
    const o = await overview(MAY);
    // Asha 6 years 1 month: 91,250 (+1,250); Ravi 7 months: 7,000 (+1,000).
    expect(o.preview.byKind).toEqual({
      GRATUITY: "2250.00",
      INSURANCE: "10000.00",
      MONTHLY: "0.00",
    });
    const may = (
      await http()
        .post(`${org.base}/payroll/benefits/postings`)
        .set(owner.auth)
        .send({ period: MAY })
        .expect(201)
    ).body;
    const apr = (await overview(APR)).posting;
    await http()
      .post(`${org.base}/payroll/benefits/postings/${apr.id}/void`)
      .set(owner.auth)
      .send({ reason: "x" })
      .expect(409);
    await http()
      .post(`${org.base}/payroll/benefits/postings/${may.posting.id}/void`)
      .set(owner.auth)
      .send({ reason: "Redo" })
      .expect(200);
    expect((await overview(MAY)).preview.total).toBe("12250.00");
    const events = await ctx.db
      .collection("audit_events")
      .find({ orgId: org.orgId, action: { $regex: "^payroll\\.benefit" } })
      .toArray();
    expect(events.length).toBe(7);
  });
});
