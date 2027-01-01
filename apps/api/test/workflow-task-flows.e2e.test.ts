import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { tenantStorage } from "../src/common/tenant-context";
import { WorkflowRunnerService } from "../src/workflows/workflow-runner.service";
import { bootApp, createOrg, Ctx, registerUser, TestUser } from "./helpers";

/**
 * Parallel tasks and escalations in workflow automations (WFLOW-007, WFLOW-008), against the real
 * API and database with the runner ticked by hand: an invoice gives two people a task each at the
 * same time, and the task after is created only once both are done; a cancelled one stops the
 * group. A task still open after its escalation days gives the escalation role a task to chase it,
 * once; closing a task in time stops the watch.
 */
let ctx: Ctx;
let runner: WorkflowRunnerService;
let owner: TestUser;
let org: Awaited<ReturnType<typeof createOrg>>;
let customer = "";
const T = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
const inDays = (n: number) =>
  new Date(Date.parse(`${T}T06:30:00Z`) + n * 86_400_000);

const tick = (now?: Date) =>
  tenantStorage.run({}, () => runner.tick(now ? { now } : {}));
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
          { accountId: org.acc["4100"], quantity: "1", unitPrice: "1000" },
        ],
      })
      .expect(201)
  ).body;
type Task = {
  id: string;
  title: string;
  status: string;
  assignee: { role?: string | null } | null;
};
const tasks = async (): Promise<Task[]> =>
  (
    await ctx
      .http()
      .get(`${org.base}/tasks`)
      .query({ scope: "all", status: "ALL" })
      .set(owner.auth)
      .expect(200)
  ).body.tasks;
const byTitle = async (title: string) =>
  (await tasks()).filter((t) => t.title === title);
const close = (id: string, how: "complete" | "cancel") =>
  ctx
    .http()
    .post(`${org.base}/tasks/${id}/${how}`)
    .set(owner.auth)
    .send({})
    .expect(200);

beforeAll(async () => {
  ctx = await bootApp();
  runner = ctx.app.get(WorkflowRunnerService);
  owner = await registerUser(ctx, "Task Flows Owner");
  org = await createOrg(ctx, owner);
  customer = (
    await ctx
      .http()
      .post(`${org.base}/contacts`)
      .set(owner.auth)
      .send({ name: "Parallel Customer", isCustomer: true })
      .expect(201)
  ).body.id;
});
afterAll(async () => ctx?.app.close());

describe("parallel tasks and escalations", () => {
  it("checks the new actions", async () => {
    const bad = await ctx
      .http()
      .post(`${org.base}/workflows`)
      .set(owner.auth)
      .send({
        name: "Bad",
        trigger: "INVOICE_POSTED",
        conditions: [],
        actions: [
          {
            type: "PARALLEL_TASKS",
            tasks: [
              {
                title: "Only one",
                assignTo: { role: "OWNER" },
                dueInDays: null,
              },
            ],
          },
          {
            type: "CREATE_TASK",
            title: "x",
            assignTo: { role: "OWNER" },
            dueInDays: 1,
            escalate: { afterDays: 120, to: { role: "ADMIN" } },
          },
        ],
      })
      .expect(422);
    expect(bad.body.details.issues).toEqual([
      "Action 1: parallel tasks are 2 to 5 tasks",
      "Action 2: escalate after 1 to 90 days",
    ]);
  });

  it("creates parallel tasks, and the task after only once every one is done", async () => {
    const created = await ctx
      .http()
      .post(`${org.base}/workflows`)
      .set(owner.auth)
      .send({
        name: "Invoice sign-off",
        trigger: "INVOICE_POSTED",
        conditions: [],
        actions: [
          {
            type: "PARALLEL_TASKS",
            tasks: [
              {
                title: "Check {{number}}",
                assignTo: { role: "OWNER" },
                dueInDays: 1,
              },
              {
                title: "Confirm delivery for {{number}}",
                assignTo: { role: "ACCOUNTANT" },
                dueInDays: 1,
              },
            ],
            then: {
              title: "Send {{number}}",
              assignTo: { role: "OWNER" },
              dueInDays: 0,
            },
          },
          {
            type: "CREATE_TASK",
            title: "File {{number}}",
            assignTo: { role: "OWNER" },
            dueInDays: 0,
            escalate: { afterDays: 1, to: { role: "ADMIN" } },
          },
        ],
      })
      .expect(201);
    await ctx
      .http()
      .post(`${org.base}/workflows/${created.body.id}/turn-on`)
      .set(owner.auth)
      .expect(200);
    await tick();
    const inv = await invoice();
    await tick();
    const [check] = await byTitle(`Check ${inv.number}`);
    const [confirm] = await byTitle(`Confirm delivery for ${inv.number}`);
    expect(check!.status).toBe("OPEN");
    expect(confirm!.status).toBe("OPEN");
    await close(check!.id, "complete");
    expect(await byTitle(`Send ${inv.number}`)).toEqual([]);
    await close(confirm!.id, "complete");
    const [send] = await byTitle(`Send ${inv.number}`);
    expect(send).toMatchObject({ status: "OPEN" });

    // A second invoice: one task cancelled stops the group.
    const inv2 = await invoice();
    await tick();
    const [c2] = await byTitle(`Check ${inv2.number}`);
    const [d2] = await byTitle(`Confirm delivery for ${inv2.number}`);
    await close(c2!.id, "cancel");
    await close(d2!.id, "complete");
    expect(await byTitle(`Send ${inv2.number}`)).toEqual([]);
  });

  it("escalates a task still open after its escalation days, once, and not one closed in time", async () => {
    const all = await tasks();
    const files = all
      .filter((t) => t.title.startsWith("File "))
      .sort((a, b) => a.title.localeCompare(b.title));
    expect(files).toHaveLength(2);
    await close(files[1]!.id, "complete");
    await tick(inDays(0));
    expect(
      (await tasks()).filter((t) => t.title.startsWith("Escalated: ")),
    ).toEqual([]);
    await tick(inDays(1));
    await tick(inDays(2));
    const escalated = (await tasks()).filter((t) =>
      t.title.startsWith("Escalated: "),
    );
    expect(escalated.map((t) => t.title)).toEqual([
      `Escalated: ${files[0]!.title}`,
    ]);
    expect(escalated[0]!.assignee).toMatchObject({ role: "ADMIN" });
  });
});
