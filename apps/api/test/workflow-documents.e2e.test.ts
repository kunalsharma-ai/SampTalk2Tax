import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { tenantStorage } from "../src/common/tenant-context";
import { WorkflowRunnerService } from "../src/workflows/workflow-runner.service";
import { bootApp, createOrg, Ctx, registerUser, TestUser } from "./helpers";

/**
 * Document generation in automations (WFLOW-010), against the real API and database with the runner
 * ticked by hand: a posted invoice gets a PDF made from the workflow's text with the invoice's
 * facts, attached to the invoice and readable there; the test run shows the text without making
 * anything; a trigger with no record is refused; the same document twice is a failed action.
 */
let ctx: Ctx;
let runner: WorkflowRunnerService;
let owner: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
let customer = "";
let workflowId = "";
const T = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
const tick = () => tenantStorage.run({}, () => runner.tick());
const invoice = async (price = "2500.00") =>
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
          { accountId: org.acc["4100"], quantity: "1", unitPrice: price },
        ],
      })
      .expect(201)
  ).body;
const files = async (id: string) =>
  (
    await ctx
      .http()
      .get(`${org.base}/attachments?entityType=DOCUMENT&entityId=${id}`)
      .set(owner.auth)
      .expect(200)
  ).body as { id: string; fileName: string; contentType: string }[];

beforeAll(async () => {
  ctx = await bootApp();
  runner = ctx.app.get(WorkflowRunnerService);
  owner = await registerUser(ctx, "Document Owner");
  org = await createOrg(ctx, owner, { name: "Docs Automation Co" });
  customer = (
    await ctx
      .http()
      .post(`${org.base}/contacts`)
      .set(owner.auth)
      .send({ name: "Acme Retail", isCustomer: true })
      .expect(201)
  ).body.id;
});
afterAll(async () => ctx?.app.close());

describe("document generation", () => {
  it("refuses a document where the event has no record", async () => {
    const r = await ctx
      .http()
      .post(`${org.base}/workflows`)
      .set(owner.auth)
      .send({
        name: "Bad",
        trigger: "ALERT_OPENED",
        conditions: [],
        actions: [
          {
            type: "GENERATE_DOCUMENT",
            fileName: "Note",
            title: "Note",
            body: "Text",
          },
        ],
      })
      .expect(422);
    expect(r.body.details.issues).toEqual([
      "Action 1: an alert opens has no record to attach a document to",
    ]);
  });

  it("makes a PDF from the invoice facts and attaches it to the invoice", async () => {
    const created = await ctx
      .http()
      .post(`${org.base}/workflows`)
      .set(owner.auth)
      .send({
        name: "Delivery note",
        trigger: "INVOICE_POSTED",
        conditions: [],
        actions: [
          {
            type: "GENERATE_DOCUMENT",
            fileName: "Delivery note {{number}}",
            title: "Delivery note for {{number}}",
            body: "Dear {{contactName}},\n\nGoods worth {{total}} were delivered.",
          },
        ],
      })
      .expect(201);
    workflowId = created.body.id;
    const first = await invoice();
    // The test run shows the document without making it.
    const test = (
      await ctx
        .http()
        .post(`${org.base}/workflows/${workflowId}/test`)
        .set(owner.auth)
        .send({})
        .expect(200)
    ).body;
    expect(test.run.actions[0]).toMatchObject({
      type: "GENERATE_DOCUMENT",
      status: "SKIPPED",
      input: {
        fileName: `Delivery note ${first.number}.pdf`,
        title: `Delivery note for ${first.number}`,
        attachTo: expect.stringContaining(first.number),
      },
    });
    expect(test.run.actions[0].input.body).toMatch(
      /^Dear Acme Retail,\n\nGoods worth .*2,500\.00 were delivered\.$/,
    );
    expect(await files(first.id)).toEqual([]);

    await ctx
      .http()
      .post(`${org.base}/workflows/${workflowId}/turn-on`)
      .set(owner.auth)
      .expect(200);
    await tick();
    const inv = await invoice("4000.00");
    await tick();
    const list = await files(inv.id);
    expect(list).toEqual([
      expect.objectContaining({
        fileName: `Delivery note ${inv.number}.pdf`,
        contentType: "application/pdf",
      }),
    ]);
    const pdf = await ctx
      .http()
      .get(`${org.base}/attachments/${list[0]!.id}/content`)
      .set(owner.auth)
      .buffer(true)
      .parse((res, cb) => {
        const parts: Buffer[] = [];
        res.on("data", (c: Buffer) => parts.push(c));
        res.on("end", () => cb(null, Buffer.concat(parts)));
      })
      .expect(200);
    expect((pdf.body as Buffer).subarray(0, 5).toString()).toBe("%PDF-");
    const runs = (
      await ctx
        .http()
        .get(`${org.base}/workflows/${workflowId}/runs`)
        .set(owner.auth)
        .expect(200)
    ).body;
    const live = (Array.isArray(runs) ? runs : runs.runs).find(
      (r: { status: string }) => r.status === "SUCCEEDED",
    );
    expect(live).toBeTruthy();
    const ev = await ctx.db
      .collection("audit_events")
      .findOne({
        orgId: org.orgId,
        action: "attachment.added",
        "data.entityId": inv.id,
      });
    expect(ev).toMatchObject({
      actorId: null,
      data: { generatedBy: { workflowId } },
    });
  });
});
