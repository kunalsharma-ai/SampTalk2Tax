import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AdminService } from "../src/admin/admin.service";
import { AuditService } from "../src/audit/audit.service";
import { bootApp, createOrg, Ctx, registerUser, TestUser } from "./helpers";

/**
 * Audit log search for platform staff (ADMIN-013) against the real API and database: staff actions,
 * support access and security events are found by kind, action, person, organisation and day, a page
 * at a time; an organisation's bookkeeping events never show; details members caused are cut to a
 * safe few; only platform staff may search.
 */
let ctx: Ctx;
let admin: TestUser;
let support: TestUser;
let owner: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
const TAG = randomUUID().slice(0, 8);
type Event = {
  id: string;
  kind: string;
  action: string;
  actor: { email: string; staff: boolean } | null;
  organisation: { id: string; name: string | null } | null;
  details: Record<string, unknown>;
};
const search = async (q: Record<string, string>, who: TestUser = admin) =>
  (await ctx.http().get("/v1/admin/audit").query(q).set(who.auth).expect(200))
    .body as { events: Event[]; next: string | null };
const record = (data: Parameters<AuditService["append"]>[1]) =>
  ctx.prisma.$transaction((tx) => ctx.app.get(AuditService).append(tx, data));

beforeAll(async () => {
  ctx = await bootApp();
  admin = await registerUser(ctx, `Audit Admin ${TAG}`);
  support = await registerUser(ctx, `Audit Support ${TAG}`);
  owner = await registerUser(ctx, `Audit Owner ${TAG}`);
  await ctx.app.get(AdminService).grant(admin.email, "SUPER_ADMIN");
  await ctx.app.get(AdminService).grant(support.email, "SUPPORT");
  org = await createOrg(ctx, owner, { name: `Audited Co ${TAG}` });
  await record({
    orgId: org.orgId,
    actorId: admin.id,
    action: "platform.org_suspended",
    entityType: "organization",
    entityId: org.orgId,
    data: { reason: `Unpaid ${TAG}` },
  });
  await record({
    orgId: null,
    actorId: admin.id,
    action: "platform.flag_changed",
    entityType: "flag",
    entityId: "ai.copilot",
    data: { enabled: false },
  });
  await record({
    orgId: org.orgId,
    actorId: support.id,
    action: "support.access_granted",
    entityType: "organization",
    entityId: org.orgId,
    data: { hours: 4 },
  });
  await record({
    orgId: org.orgId,
    actorId: owner.id,
    action: "member.role_changed",
    entityType: "membership",
    entityId: owner.id,
    data: { role: "ADMIN", email: "someone@example.test", ip: "203.0.113.7" },
  });
  await record({
    orgId: org.orgId,
    actorId: owner.id,
    action: "journal.posted",
    entityType: "journal_entry",
    entityId: randomUUID(),
    data: { total: "99999.00" },
  });
});
afterAll(async () => ctx?.app.close());

describe("platform audit search", () => {
  it("lets only platform staff search", async () => {
    await ctx.http().get("/v1/admin/audit").set(owner.auth).expect(403);
    const r = await search({ orgId: org.orgId }, support);
    expect(r.events.length).toBeGreaterThan(0);
  });

  it("finds staff, support and security events but never the organisation's books", async () => {
    const r = await search({ orgId: org.orgId, limit: "200" });
    const actions = r.events.map((e) => e.action);
    expect(actions).toEqual(
      expect.arrayContaining([
        "platform.org_suspended",
        "support.access_granted",
        "member.role_changed",
      ]),
    );
    expect(actions).not.toContain("journal.posted");
    expect(JSON.stringify(r)).not.toContain("99999.00");
    const suspended = r.events.find(
      (e) => e.action === "platform.org_suspended",
    )!;
    expect(suspended).toMatchObject({
      kind: "staff",
      actor: { email: admin.email, staff: true },
      organisation: { id: org.orgId, name: `Audited Co ${TAG}` },
      details: { reason: `Unpaid ${TAG}` },
    });
    // What a member caused keeps only safe details.
    expect(
      r.events.find((e) => e.action === "member.role_changed"),
    ).toMatchObject({
      kind: "security",
      details: { role: "ADMIN", ip: "203.0.113.7" },
    });
    expect(JSON.stringify(r)).not.toContain("someone@example.test");
  });

  it("filters by kind, action, person and day, a page at a time", async () => {
    const staff = await search({ kind: "staff", actor: `Audit Admin ${TAG}` });
    expect(
      staff.events.every(
        (e) => e.kind === "staff" && e.actor?.email === admin.email,
      ),
    ).toBe(true);
    expect(staff.events.map((e) => e.action)).toEqual(
      expect.arrayContaining([
        "platform.org_suspended",
        "platform.flag_changed",
      ]),
    );
    const one = await search({
      action: "support.access_granted",
      orgId: org.orgId,
    });
    expect(one.events.map((e) => e.action)).toEqual(["support.access_granted"]);
    const nobody = await search({ actor: `no such person ${TAG}` });
    expect(nobody.events).toEqual([]);
    const tomorrow = new Date(Date.now() + 2 * 86_400_000)
      .toISOString()
      .slice(0, 10);
    expect((await search({ orgId: org.orgId, from: tomorrow })).events).toEqual(
      [],
    );
    const first = await search({ orgId: org.orgId, limit: "1" });
    expect(first.events).toHaveLength(1);
    expect(first.next).toBe(first.events[0]!.id);
    const second = await search({
      orgId: org.orgId,
      limit: "1",
      before: first.next!,
    });
    expect(BigInt(second.events[0]!.id)).toBeLessThan(
      BigInt(first.events[0]!.id),
    );
    await ctx
      .http()
      .get("/v1/admin/audit")
      .query({ kind: "books" })
      .set(admin.auth)
      .expect(400);
    const actions = (
      await ctx
        .http()
        .get("/v1/admin/audit/actions")
        .set(admin.auth)
        .expect(200)
    ).body as { action: string; kind: string }[];
    expect(actions.map((a) => a.action)).toContain("platform.flag_changed");
    expect(actions.map((a) => a.action)).not.toContain("journal.posted");
  });
});
