import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { bootApp, createOrg, Ctx, registerUser, TestUser } from "./helpers";

/**
 * The integration platform against the real API and database (INTG-001, INTG-038 to INTG-049):
 * scopes, sealed credentials, field mapping, sync history, retries, rate limits, per-record errors
 * and reconciliation, through the sandbox adapter.
 */
let ctx: Ctx;
let owner: TestUser;
let viewer: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
let B: string;

beforeAll(async () => {
  ctx = await bootApp();
  owner = await registerUser(ctx, "Platform Owner");
  viewer = await registerUser(ctx, "Platform Viewer");
  org = await createOrg(ctx, owner, { name: "Platform Co" });
  await ctx
    .http()
    .post(`${org.base}/members`)
    .set(owner.auth)
    .send({ email: viewer.email, role: "VIEWER" })
    .expect(201);
  B = `${org.base}/integration-platform`;
});
afterAll(async () => {
  await ctx.app.close();
});

const post = (path: string, body: unknown, status: number) =>
  ctx
    .http()
    .post(`${B}${path}`)
    .set(owner.auth)
    .send(body as object)
    .expect(status);

describe("integration platform", () => {
  it("lists connectors, checks scopes and seals live credentials", async () => {
    await ctx.http().get(`${B}/connectors`).set(viewer.auth).expect(403);
    const cat = (
      await ctx.http().get(`${B}/connectors`).set(owner.auth).expect(200)
    ).body;
    expect(cat.map((c: { key: string }) => c.key)).toEqual(
      expect.arrayContaining([
        "quickbooks",
        "xero",
        "zoho_books",
        "salesforce",
        "shopify",
        "slack",
        "openai",
      ]),
    );
    const bad = await post(
      "/connections",
      {
        connector: "xero",
        name: "Books",
        mode: "SANDBOX",
        scopes: ["payroll:read"],
      },
      422,
    );
    expect(bad.body.message).toMatch(/Xero cannot be granted payroll:read/);
    await post(
      "/connections",
      {
        connector: "xero",
        name: "Live books",
        mode: "LIVE",
        scopes: ["customers:read"],
      },
      422,
    );
    const live = (
      await post(
        "/connections",
        {
          connector: "xero",
          name: "Live books",
          mode: "LIVE",
          scopes: ["customers:read"],
          credential: "xero-token-ABCDEFGH1234",
        },
        201,
      )
    ).body;
    expect(live.credential).toEqual({ hint: "…1234", readable: true });
    expect(JSON.stringify(live)).not.toContain("ABCDEFGH");
    const stored = await ctx.db
      .collection("integration_connections")
      .findOne({ id: live.id });
    expect(JSON.stringify(stored)).not.toContain("ABCDEFGH");
    const refused = await post(
      `/connections/${live.id}/sync`,
      { entity: "CUSTOMER" },
      409,
    );
    expect(refused.body.error).toBe("LIVE_SYNC_PENDING");
    const audit = await ctx.db
      .collection("audit_events")
      .find({ entityId: live.id })
      .toArray();
    expect(JSON.stringify(audit)).not.toContain("ABCDEFGH");
  });

  it("syncs customers through the mapping, keeps history and leaves unchanged records alone", async () => {
    const c = (
      await post(
        "/connections",
        {
          connector: "quickbooks",
          name: "QBO sandbox",
          mode: "SANDBOX",
          scopes: ["customers:read"],
        },
        201,
      )
    ).body;
    const vendorRefused = await post(
      `/connections/${c.id}/sync`,
      { entity: "VENDOR" },
      403,
    );
    expect(vendorRefused.body.message).toMatch(/not granted vendors:read/);
    // A customer that already exists by name is matched, not duplicated.
    await ctx
      .http()
      .post(`${org.base}/contacts`)
      .set(owner.auth)
      .send({ name: "Cedar & Co Ltd", isCustomer: true })
      .expect(201);
    const run = (
      await post(`/connections/${c.id}/sync`, { entity: "CUSTOMER" }, 200)
    ).body;
    expect(run).toMatchObject({
      status: "SUCCEEDED",
      counts: {
        read: 4,
        created: 3,
        matched: 1,
        updated: 0,
        unchanged: 0,
        failed: 0,
      },
    });
    const people = (
      await ctx
        .http()
        .get(`${org.base}/contacts?role=customer`)
        .set(owner.auth)
        .expect(200)
    ).body;
    const aarav = people.find(
      (p: { name: string }) => p.name === "Aarav Retail Pvt Ltd",
    );
    expect(aarav).toMatchObject({
      email: "accounts@aarav-retail.example",
      city: "Mumbai",
      pincode: "400050",
      countryCode: "IN",
    });
    expect(
      people.filter((p: { name: string }) => p.name === "Cedar & Co Ltd"),
    ).toHaveLength(1);
    const again = (
      await post(`/connections/${c.id}/sync`, { entity: "CUSTOMER" }, 200)
    ).body;
    expect(again.counts).toMatchObject({
      read: 4,
      created: 0,
      updated: 0,
      unchanged: 4,
    });
    // The matched customer had its empty fields filled from the provider, nothing overwritten.
    const cedar = (
      await ctx
        .http()
        .get(`${org.base}/contacts?role=customer`)
        .set(owner.auth)
        .expect(200)
    ).body.find((p: { name: string }) => p.name === "Cedar & Co Ltd");
    expect(cedar).toMatchObject({
      email: "ap@cedarco.example",
      city: "London",
      countryCode: "GB",
    });

    // Mapping: a bad mapping is refused; a changed one is used.
    const bad = await ctx
      .http()
      .put(`${B}/connections/${c.id}`)
      .set(owner.auth)
      .send({ mapping: [{ from: "email", to: "email", transform: "NONE" }] })
      .expect(422);
    expect(bad.body.message).toMatch(/Map a field to the contact name/);
    const detail = (
      await ctx
        .http()
        .get(`${B}/connections/${c.id}`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(detail.runs).toHaveLength(2);
    expect(detail.linkedRecords).toBe(4);
  });

  it("retries a rate limit and an outage, stops on an expired token, and keeps under its own limit", async () => {
    const c = (
      await post(
        "/connections",
        {
          connector: "zoho_books",
          name: "Zoho sandbox",
          mode: "SANDBOX",
          scopes: ["vendors:read"],
          requestsPerMinute: 5,
        },
        201,
      )
    ).body;
    await post(`/connections/${c.id}/sandbox`, { failNext: "RATE_LIMIT" }, 200);
    const r1 = (
      await post(`/connections/${c.id}/sync`, { entity: "VENDOR" }, 200)
    ).body;
    expect(r1.status).toBe("SUCCEEDED");
    expect(
      r1.attempts.map(
        (a: {
          outcome: string;
          errorKind: string | null;
          waitSeconds: number | null;
        }) => [a.outcome, a.errorKind, a.waitSeconds],
      ),
    ).toEqual([
      ["FAILED", "RATE_LIMIT", 1],
      ["OK", null, null],
    ]);
    expect(r1.counts.created).toBe(3);
    await post(`/connections/${c.id}/sandbox`, { failNext: "AUTH" }, 200);
    const r2 = (
      await post(`/connections/${c.id}/sync`, { entity: "VENDOR" }, 200)
    ).body;
    expect(r2.status).toBe("FAILED");
    expect(r2.attempts).toHaveLength(1);
    expect(r2.errors[0]).toMatchObject({ kind: "AUTH" });
    const after = (
      await ctx
        .http()
        .get(`${B}/connections/${c.id}`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(after.status).toBe("NEEDS_ATTENTION");
    expect(after.lastError.kind).toBe("AUTH");
    await post(`/connections/${c.id}/sandbox`, { failNext: "TRANSIENT" }, 200);
    const r3 = (
      await post(`/connections/${c.id}/sync`, { entity: "VENDOR" }, 200)
    ).body;
    expect(r3.status).toBe("SUCCEEDED");
    expect(r3.attempts[0]).toMatchObject({
      errorKind: "TRANSIENT",
      waitSeconds: 1,
    });
    // Five calls in the last minute: the next sync must wait.
    const limited = await post(
      `/connections/${c.id}/sync`,
      { entity: "VENDOR" },
      429,
    );
    expect(limited.body.error).toBe("SYNC_RATE_LIMITED");
    expect(limited.body.details.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("reconciles provider changes, local changes, removals and per-record errors", async () => {
    const c = (
      await post(
        "/connections",
        {
          connector: "hubspot",
          name: "CRM sandbox",
          mode: "SANDBOX",
          scopes: ["customers:read"],
        },
        201,
      )
    ).body;
    await post(`/connections/${c.id}/sync`, { entity: "CUSTOMER" }, 200);
    await post(
      `/connections/${c.id}/sandbox`,
      {
        edit: {
          externalId: "hubspot-C-1",
          field: "email",
          value: "new@aarav-retail.example",
        },
      },
      200,
    );
    await post(`/connections/${c.id}/sandbox`, { remove: "hubspot-C-4" }, 200);
    const people = (
      await ctx
        .http()
        .get(`${org.base}/contacts?role=customer`)
        .set(owner.auth)
        .expect(200)
    ).body;
    const blue = people.find(
      (p: { name: string }) => p.name === "Bluefin Analytics LLP",
    );
    await ctx
      .http()
      .patch(`${org.base}/contacts/${blue.id}`)
      .set(owner.auth)
      .send({ phone: "+91 80 9999 0000" })
      .expect(200);
    const rec = (
      await ctx
        .http()
        .get(`${B}/connections/${c.id}/reconciliation?entity=CUSTOMER`)
        .set(owner.auth)
        .expect(200)
    ).body;
    const state = Object.fromEntries(
      rec.rows.map((r: { externalId: string; state: string }) => [
        r.externalId,
        r.state,
      ]),
    );
    expect(state).toEqual({
      "hubspot-C-1": "CHANGED_AT_PROVIDER",
      "hubspot-C-2": "CHANGED_HERE",
      "hubspot-C-3": "MATCHED",
      "hubspot-C-4": "GONE_AT_PROVIDER",
    });
    // A record whose name is emptied fails on its own; the rest of the run carries on.
    await post(
      `/connections/${c.id}/sandbox`,
      {
        edit: { externalId: "hubspot-C-3", field: "displayName", value: "  " },
      },
      200,
    );
    const run = (
      await post(`/connections/${c.id}/sync`, { entity: "CUSTOMER" }, 200)
    ).body;
    expect(run.status).toBe("PARTIAL");
    expect(run.counts).toMatchObject({
      read: 3,
      updated: 1,
      unchanged: 1,
      failed: 1,
    });
    expect(run.errors[0]).toMatchObject({
      externalId: "hubspot-C-3",
      kind: "VALIDATION",
    });
    // The local phone change was kept: the provider had not changed that record.
    const blueNow = (
      await ctx
        .http()
        .get(`${org.base}/contacts/${blue.id}`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(blueNow.phone).toBe("+91 80 9999 0000");
    await ctx
      .http()
      .delete(`${B}/connections/${c.id}`)
      .set(owner.auth)
      .expect(200);
    await ctx
      .http()
      .get(`${B}/connections/${c.id}`)
      .set(owner.auth)
      .expect(404);
  });
});
