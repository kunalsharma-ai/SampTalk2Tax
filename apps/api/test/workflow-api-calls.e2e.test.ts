import http from "node:http";
import { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { tenantStorage } from "../src/common/tenant-context";
import { WorkflowRunnerService } from "../src/workflows/workflow-runner.service";
import { bootApp, createOrg, Ctx, registerUser, TestUser } from "./helpers";

/**
 * API calls in automations (WFLOW-011), against the real API and database with the runner ticked by
 * hand and a local receiver: a posted invoice sends a PUT with the invoice's values URL-encoded in the
 * path and JSON-escaped in the body, and the API secret in the header that asks for it. The secret is
 * sealed, shown only by its last four characters, and never written into the run. Test runs never
 * call; a failing answer is tried again with the same delivery id; a missing secret fails at once.
 */
interface Received {
  method: string;
  url: string;
  headers: http.IncomingHttpHeaders;
  body: string;
}
const received: Received[] = [];
const replies: number[] = [];
let receiver: http.Server;
let base = "";
let ctx: Ctx;
let runner: WorkflowRunnerService;
let owner: TestUser;
let viewer: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
let customer = "";
const T = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
const tick = () => tenantStorage.run({}, () => runner.tick());
const SECRET = "sk_live_0123456789abcdWXYZ";
const invoice = async () =>
  (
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
          { accountId: org.acc["4100"], quantity: "1", unitPrice: "1500.00" },
        ],
      })
      .expect(201)
  ).body;
const runsOf = async (id: string) =>
  (
    await ctx
      .http()
      .get(`${org.base}/workflows/${id}/runs`)
      .set(owner.auth)
      .expect(200)
  ).body;

beforeAll(async () => {
  receiver = http.createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on("data", (b: Buffer) => chunks.push(b));
    req.on("end", () => {
      received.push({
        method: req.method ?? "",
        url: req.url ?? "",
        headers: req.headers,
        body: Buffer.concat(chunks).toString("utf8"),
      });
      const status = replies.shift() ?? 200;
      res
        .writeHead(status, { "content-type": "application/json" })
        .end(status === 200 ? '{"ok":true}' : '{"error":"busy"}');
    });
  });
  await new Promise<void>((r) => receiver.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${(receiver.address() as AddressInfo).port}`;
  ctx = await bootApp();
  runner = ctx.app.get(WorkflowRunnerService);
  owner = await registerUser(ctx, "Api Owner");
  viewer = await registerUser(ctx, "Api Viewer");
  org = await createOrg(ctx, owner, { name: "Api Automation Co" });
  await ctx
    .http()
    .post(`${org.base}/members`)
    .set(owner.auth)
    .send({ email: viewer.email, role: "VIEWER" })
    .expect(201);
  customer = (
    await ctx
      .http()
      .post(`${org.base}/contacts`)
      .set(owner.auth)
      .send({ name: 'Rao & "Sons"/West', isCustomer: true })
      .expect(201)
  ).body.id;
});
afterAll(async () => {
  await ctx?.app.close();
  receiver?.close();
});

describe("API calls", () => {
  it("refuses unsafe requests when the workflow is saved", async () => {
    const r = await ctx
      .http()
      .post(`${org.base}/workflows`)
      .set(owner.auth)
      .send({
        name: "Bad",
        trigger: "INVOICE_POSTED",
        conditions: [],
        actions: [
          {
            type: "CALL_API",
            method: "POST",
            url: "https://{{number}}.example.com/x",
            headers: [{ name: "Cookie", value: "a=1" }],
            body: '{"secret":"{{secret}}"}',
          },
        ],
      })
      .expect(422);
    expect(r.body.details.issues).toEqual([
      "Action 1: placeholders can go in the path or query, not the host",
      "Action 1, header 1: Cookie is set by Talk2Tax",
      "Action 1: the secret can go in a header only",
    ]);
  });

  it("sends the request with the invoice's values and the sealed secret, and retries", async () => {
    const created = await ctx
      .http()
      .post(`${org.base}/workflows`)
      .set(owner.auth)
      .send({
        name: "Push to ERP",
        trigger: "INVOICE_POSTED",
        conditions: [],
        actions: [
          {
            type: "CALL_API",
            method: "PUT",
            url: `${base}/erp/invoices/{{number}}?customer={{contactName}}`,
            headers: [
              { name: "Authorization", value: "Bearer {{secret}}" },
              { name: "X-Source", value: "talk2tax {{number}}" },
            ],
            body: '{"number":"{{number}}","customer":"{{contactName}}","total":"{{total}}"}',
          },
        ],
      })
      .expect(201);
    const id = created.body.id;
    // Only managers set the secret; it is shown by its last four characters only.
    await ctx
      .http()
      .put(`${org.base}/workflows/${id}/api-secret`)
      .set(viewer.auth)
      .send({ secret: SECRET })
      .expect(403);
    await ctx
      .http()
      .put(`${org.base}/workflows/${id}/api-secret`)
      .set(owner.auth)
      .send({ secret: "short" })
      .expect(422);
    const set = (
      await ctx
        .http()
        .put(`${org.base}/workflows/${id}/api-secret`)
        .set(owner.auth)
        .send({ secret: SECRET })
        .expect(200)
    ).body;
    expect(set.apiSecret).toMatchObject({ hint: "…WXYZ" });
    expect(JSON.stringify(set)).not.toContain(SECRET);
    const stored = await ctx.db
      .collection("workflow_api_secrets")
      .findOne({ workflowId: id });
    expect(stored?.secretCipher).toBeTruthy();
    expect(JSON.stringify(stored)).not.toContain(SECRET);

    const first = await invoice();
    // A test run shows the request and never sends it.
    const test = (
      await ctx
        .http()
        .post(`${org.base}/workflows/${id}/test`)
        .set(owner.auth)
        .send({ sendWebhooks: true })
        .expect(200)
    ).body;
    expect(test.run.actions[0]).toMatchObject({
      type: "CALL_API",
      status: "SKIPPED",
      input: {
        method: "PUT",
        url: `${base}/erp/invoices/${first.number}?customer=Rao%20%26%20%22Sons%22%2FWest`,
        headers: [
          { name: "Authorization", value: "Bearer {{secret}}" },
          { name: "X-Source", value: `talk2tax ${first.number}` },
        ],
        problem: null,
      },
    });
    expect(received).toEqual([]);

    await ctx
      .http()
      .post(`${org.base}/workflows/${id}/turn-on`)
      .set(owner.auth)
      .expect(200);
    await tick();
    replies.push(503);
    const inv = await invoice();
    await tick();
    expect(received).toHaveLength(1);
    const [call] = received;
    expect(call.method).toBe("PUT");
    expect(decodeURIComponent(call.url)).toBe(
      `/erp/invoices/${inv.number}?customer=Rao & "Sons"/West`,
    );
    expect(call.headers.authorization).toBe(`Bearer ${SECRET}`);
    expect(call.headers["content-type"]).toBe("application/json");
    expect(call.headers["t2t-attempt"]).toBe("1");
    expect(JSON.parse(call.body)).toEqual({
      number: inv.number,
      customer: 'Rao & "Sons"/West',
      total: "1500.00",
    });
    let runs = (await runsOf(id)).filter(
      (r: { facts: { key: string; value: string }[] }) =>
        r.facts.find((f) => f.key === "number")?.value === inv.number,
    );
    expect(runs[0]).toMatchObject({ status: "RUNNING" });
    // The next try is due later; bring it forward and tick again.
    await ctx.db
      .collection("workflow_action_runs")
      .updateMany(
        { status: "PENDING", type: "CALL_API" },
        { $set: { nextAttemptAt: new Date(Date.now() - 1000) } },
      );
    await tick();
    expect(received).toHaveLength(2);
    expect(received[1].headers["t2t-delivery"]).toBe(
      call.headers["t2t-delivery"],
    );
    expect(received[1].headers["t2t-attempt"]).toBe("2");
    const run = (
      await ctx
        .http()
        .get(`${org.base}/workflow-runs/${runs[0].id}`)
        .set(owner.auth)
        .expect(200)
    ).body;
    expect(run).toMatchObject({ status: "SUCCEEDED" });
    expect(run.actions[0]).toMatchObject({
      type: "CALL_API",
      status: "SUCCEEDED",
      attempts: 2,
    });
    expect(JSON.stringify(run)).not.toContain(SECRET);

    // Without the secret, the call fails at once and nothing is sent.
    await ctx
      .http()
      .delete(`${org.base}/workflows/${id}/api-secret`)
      .set(owner.auth)
      .expect(200);
    const third = await invoice();
    await tick();
    expect(received).toHaveLength(2);
    runs = (await runsOf(id)).filter(
      (r: { facts: { key: string; value: string }[] }) =>
        r.facts.find((f) => f.key === "number")?.value === third.number,
    );
    expect(runs[0]).toMatchObject({
      status: "FAILED",
      error: "Action 1: Set the API secret of this automation first",
    });
  });
});
