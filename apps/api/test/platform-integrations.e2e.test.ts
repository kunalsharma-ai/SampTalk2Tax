import net from "node:net";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AdminService } from "../src/admin/admin.service";
import { bootApp, createOrg, Ctx, registerUser, TestUser } from "./helpers";

/**
 * Integration health for platform staff (ADMIN-014) against the real API and database: an
 * organisation whose own mail server refuses connections shows as failing with the reason, one that
 * has not tested its settings as untested, and only platform staff may look. No secrets, records or
 * settings are returned.
 */
let ctx: Ctx;
let admin: TestUser;
let owner: TestUser;
let failing: Awaited<ReturnType<typeof createOrg>>;
let untested: Awaited<ReturnType<typeof createOrg>>;
let closedPort = 0;
const TAG = randomUUID().slice(0, 8);
type Health = {
  totals: {
    connections: number;
    failing: number;
    organisationsAffected: number;
  };
  integrations: {
    integration: string;
    connections: number;
    failing: number;
    untested: number;
    health: string;
  }[];
  attention: {
    integration: string;
    orgId: string;
    organisation: string | null;
    problem: string;
    at: string | null;
  }[];
};

beforeAll(async () => {
  // A port with nothing listening: connections to it are refused.
  const probe = net.createServer();
  await new Promise<void>((r) => probe.listen(0, "127.0.0.1", r));
  closedPort = (probe.address() as net.AddressInfo).port;
  await new Promise<void>((r) => probe.close(() => r()));
  ctx = await bootApp();
  admin = await registerUser(ctx, `Health Admin ${TAG}`);
  owner = await registerUser(ctx, `Health Owner ${TAG}`);
  await ctx.app.get(AdminService).grant(admin.email, "SUPER_ADMIN");
  failing = await createOrg(ctx, owner, { name: `Broken Mail ${TAG}` });
  untested = await createOrg(ctx, owner, { name: `New Mail ${TAG}` });
  const mail = {
    host: "127.0.0.1",
    port: closedPort,
    security: "NONE",
    username: "mailer@health.test",
    password: "smtp-secret-pass-123",
    fromAddress: "accounts@health.test",
    enabled: true,
  };
  for (const o of [failing, untested])
    await ctx
      .http()
      .put(`${o.base}/integrations/email`)
      .set(owner.auth)
      .send(mail)
      .expect(200);
  const test = (
    await ctx
      .http()
      .post(`${failing.base}/integrations/email/test`)
      .set(owner.auth)
      .expect(200)
  ).body;
  expect(test.ok).toBe(false);
});
afterAll(async () => ctx?.app.close());

describe("platform integration health", () => {
  it("lets only platform staff look", async () => {
    await ctx
      .http()
      .get("/v1/admin/integrations/health")
      .set(owner.auth)
      .expect(403);
  });

  it("shows failing and untested connections with the reason, and nothing secret", async () => {
    const r = (
      await ctx
        .http()
        .get("/v1/admin/integrations/health")
        .set(admin.auth)
        .expect(200)
    ).body as Health;
    const email = r.integrations.find((i) => i.integration === "Email")!;
    expect(email.failing).toBeGreaterThanOrEqual(1);
    expect(email.untested).toBeGreaterThanOrEqual(1);
    expect(["DEGRADED", "DOWN"]).toContain(email.health);
    expect(r.integrations.map((i) => i.integration)).toEqual(
      expect.arrayContaining([
        "AI provider",
        "Bank connections",
        "Automation webhooks",
        "Automation API calls",
      ]),
    );
    const mine = r.attention.filter((a) => a.orgId === failing.orgId);
    expect(mine).toEqual([
      {
        integration: "Email",
        orgId: failing.orgId,
        organisation: `Broken Mail ${TAG}`,
        problem: expect.any(String),
        at: expect.any(String),
      },
    ]);
    expect(r.attention.some((a) => a.orgId === untested.orgId)).toBe(false);
    const text = JSON.stringify(r);
    expect(text).not.toContain("smtp-secret-pass-123");
    expect(text).not.toContain("mailer@health.test");
  });
});
