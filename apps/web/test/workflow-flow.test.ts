import { describe, expect, it } from "vitest";
import {
  actionLines,
  moveAction,
  triggerWords,
  workflowFlow,
} from "../src/lib/workflow-flow";
import type { Action, Catalogue, TriggerDef } from "../src/lib/workflows";

const cat = {
  schedule: {
    frequencies: ["DAILY", "WEEKLY", "MONTHLY"],
    weekdays: [{ value: 1, label: "Monday" }],
    timeZone: "Asia/Kolkata",
  },
  operators: {
    money: [{ op: "gte", label: "is at least" }],
    text: [],
    enum: [],
    date: [],
  },
  roles: [
    { role: "ACCOUNTANT", label: "Accountants" },
    { role: "OWNER", label: "Owners" },
  ],
  members: [],
} as unknown as Catalogue;
const invoice: TriggerDef = {
  key: "INVOICE_POSTED",
  label: "Invoice posted",
  description: "When an invoice is posted",
  kind: "event",
  emailsContact: true,
  facts: [{ key: "total", label: "Total", type: "money" }],
};
const task = (title: string): Action => ({
  type: "CREATE_TASK",
  title,
  assignTo: { role: "ACCOUNTANT" },
  dueInDays: 2,
});
const email: Action = {
  type: "SEND_EMAIL",
  to: { contact: true },
  subject: "Thanks",
  body: "Hi",
};
const cond = [{ fact: "total", op: "gte", value: "100000" }];

describe("the flow drawn from a workflow", () => {
  it("goes from the trigger through the conditions to both branches, in words", () => {
    const f = workflowFlow(
      {
        trigger: "INVOICE_POSTED",
        triggerParams: {},
        conditions: cond,
        match: "ALL",
        actions: [task("Check it"), email],
        otherwise: [task("File it")],
      },
      invoice,
      cat,
    );
    expect(f.trigger).toMatchObject({
      id: "wf-trigger",
      title: "Invoice posted",
      lines: ["When an invoice is posted"],
    });
    expect(f.conditions).toMatchObject({
      id: "wf-conditions",
      title: "Only if",
      lines: ["Total is at least 100000"],
    });
    expect(f.then.map((n) => [n.id, n.title, n.lines])).toEqual([
      [
        "wf-action-0",
        "1. Task",
        ["Check it", "For Accountants, due in 2 days"],
      ],
      ["wf-action-1", "2. Email", ["Thanks", "To The customer or vendor"]],
    ]);
    expect(f.otherwise.map((n) => n.id)).toEqual(["wf-otherwise-0"]);
    expect(f.thenLabel).toBe("When they hold");
  });

  it("has no branch without conditions, and names schedules and dates", () => {
    const f = workflowFlow(
      {
        trigger: "INVOICE_POSTED",
        triggerParams: {},
        conditions: [],
        match: "ANY",
        actions: [task("a")],
        otherwise: [task("ignored")],
      },
      invoice,
      cat,
    );
    expect([f.conditions, f.otherwise, f.branches, f.thenLabel]).toEqual([
      null,
      [],
      false,
      "Every time",
    ]);
    const sched = { ...invoice, key: "SCHEDULE", kind: "schedule" as const };
    expect(
      triggerWords(
        sched,
        { frequency: "WEEKLY", weekday: 1, time: "09:00" },
        cat,
      ),
    ).toBe("Every Monday at 09:00");
    expect(
      triggerWords(
        sched,
        { frequency: "MONTHLY", dayOfMonth: 22, time: "08:30" },
        cat,
      ),
    ).toBe("On the 22nd of every month at 08:30");
    expect(
      triggerWords(sched, { frequency: "DAILY", time: "07:00" }, cat),
    ).toBe("Every day at 07:00");
    expect(
      triggerWords({ ...invoice, key: "BILL_DUE_SOON" }, { days: 0 }, cat),
    ).toBe("When a bill is due today");
    expect(
      triggerWords({ ...invoice, key: "INVOICE_OVERDUE" }, { days: 1 }, cat),
    ).toBe("When an invoice is 1 day overdue");
    const two = workflowFlow(
      {
        trigger: "x",
        triggerParams: {},
        conditions: [...cond, ...cond],
        match: "ANY",
        actions: [task("a")],
        otherwise: [],
      },
      invoice,
      cat,
    );
    expect(two.conditions?.title).toBe("Only if any of 2 hold");
  });

  it("sums up every kind of action", () => {
    expect(
      actionLines({ type: "WEBHOOK", url: "https://x.test/h" }, cat),
    ).toEqual(["https://x.test/h"]);
    expect(
      actionLines(
        { type: "CALL_API", method: "POST", url: "", headers: [], body: null },
        cat,
      ),
    ).toEqual(["POST no address yet"]);
    expect(
      actionLines(
        {
          type: "GENERATE_DOCUMENT",
          fileName: "note",
          title: "Note",
          body: "",
        },
        cat,
      ),
    ).toEqual(["Note", "note.pdf"]);
    expect(
      actionLines(
        {
          type: "PARALLEL_TASKS",
          tasks: [
            { title: "A", assignTo: { role: "OWNER" }, dueInDays: null },
            { title: "B", assignTo: { role: "OWNER" }, dueInDays: null },
          ],
          then: null,
        },
        cat,
      ),
    ).toEqual(["2 tasks at once: A, B", "Nothing once all are done"]);
    expect(
      actionLines(
        {
          ...task("Chase"),
          escalate: { afterDays: 1, to: { role: "OWNER" } },
        } as Action,
        cat,
      ),
    ).toEqual([
      "Chase",
      "For Accountants, due in 2 days; chased by Owners after 1 day",
    ]);
  });
});

describe("moving actions", () => {
  const d = {
    conditions: cond,
    actions: [task("a"), task("b"), task("c")],
    otherwise: [task("x")],
  };
  const titles = (r: ReturnType<typeof moveAction>) =>
    "refused" in r
      ? r.refused
      : [
          r.actions.map((a) => (a as { title: string }).title),
          r.otherwise.map((a) => (a as { title: string }).title),
        ];

  it("reorders within a list, dropping before the item aimed at", () => {
    expect(
      titles(
        moveAction(
          d,
          { lane: "THEN", index: 0 },
          { lane: "THEN", index: 2 },
          5,
        ),
      ),
    ).toEqual([["b", "a", "c"], ["x"]]);
    expect(
      titles(
        moveAction(
          d,
          { lane: "THEN", index: 0 },
          { lane: "THEN", index: 3 },
          5,
        ),
      ),
    ).toEqual([["b", "c", "a"], ["x"]]);
    expect(
      titles(
        moveAction(
          d,
          { lane: "THEN", index: 2 },
          { lane: "THEN", index: 0 },
          5,
        ),
      ),
    ).toEqual([["c", "a", "b"], ["x"]]);
  });

  it("moves between the branches", () => {
    expect(
      titles(
        moveAction(
          d,
          { lane: "THEN", index: 1 },
          { lane: "OTHERWISE", index: 0 },
          5,
        ),
      ),
    ).toEqual([
      ["a", "c"],
      ["b", "x"],
    ]);
    expect(
      titles(
        moveAction(
          d,
          { lane: "OTHERWISE", index: 0 },
          { lane: "THEN", index: 3 },
          5,
        ),
      ),
    ).toEqual([["a", "b", "c", "x"], []]);
  });

  it("refuses moves that would break the workflow, in words", () => {
    expect(
      titles(
        moveAction(
          { ...d, conditions: [] },
          { lane: "THEN", index: 0 },
          { lane: "OTHERWISE", index: 0 },
          5,
        ),
      ),
    ).toBe(
      "Add a condition first: otherwise actions run when the conditions do not hold",
    );
    expect(
      titles(
        moveAction(
          d,
          { lane: "OTHERWISE", index: 0 },
          { lane: "THEN", index: 0 },
          3,
        ),
      ),
    ).toBe(
      "When they hold already has 3 actions, the most a workflow can have there",
    );
    expect(
      titles(
        moveAction(
          { ...d, actions: [task("only")] },
          { lane: "THEN", index: 0 },
          { lane: "OTHERWISE", index: 1 },
          5,
        ),
      ),
    ).toBe("Keep at least one action for when the conditions hold");
    expect(
      titles(
        moveAction(
          d,
          { lane: "THEN", index: 9 },
          { lane: "THEN", index: 0 },
          5,
        ),
      ),
    ).toBe("That action is no longer there");
  });
});
