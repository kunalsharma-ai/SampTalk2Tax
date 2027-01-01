import { describe, expect, it } from "vitest";
import {
  describeRule,
  escalationDate,
  parallelGroupState,
  validateWorkflow,
  WorkflowError,
} from "../src";

const base = {
  trigger: "BILL_POSTED" as const,
  conditions: [],
  match: "ALL" as const,
};
const task = (title: string, role: "ACCOUNTANT" | "APPROVER" | "OWNER") => ({
  title,
  assignTo: { role },
  dueInDays: 2,
});

describe("parallel tasks and escalations (WFLOW-007, WFLOW-008)", () => {
  it("accepts parallel tasks with a task after, and an escalating task", () => {
    const def = validateWorkflow({
      ...base,
      actions: [
        {
          type: "PARALLEL_TASKS",
          tasks: [
            task(" Check the bill ", "ACCOUNTANT"),
            task("Approve {{number}}", "APPROVER"),
          ],
          then: task("Schedule payment", "OWNER"),
        },
        {
          type: "CREATE_TASK",
          title: "File the bill",
          assignTo: { role: "ACCOUNTANT" },
          dueInDays: 1,
          escalate: { afterDays: 2, to: { role: "OWNER" } },
        },
      ],
    });
    expect(def.actions[0]).toEqual({
      type: "PARALLEL_TASKS",
      tasks: [
        task("Check the bill", "ACCOUNTANT"),
        task("Approve {{number}}", "APPROVER"),
      ],
      then: task("Schedule payment", "OWNER"),
    });
    expect(def.actions[1]).toMatchObject({
      escalate: { afterDays: 2, to: { role: "OWNER" } },
    });
  });

  it("lists every problem", () => {
    try {
      validateWorkflow({
        ...base,
        actions: [
          {
            type: "PARALLEL_TASKS",
            tasks: [task("", "ACCOUNTANT")],
            then: null,
          },
          {
            type: "CREATE_TASK",
            title: "x",
            assignTo: { role: "ACCOUNTANT" },
            dueInDays: null,
            escalate: { afterDays: 0, to: { role: "NOBODY" as never } },
          },
        ],
      });
      throw new Error("should fail");
    } catch (e) {
      expect((e as WorkflowError).issues).toEqual([
        "Action 1: parallel tasks are 2 to 5 tasks",
        "Action 1, task 1: give the task a title",
        "Action 2: escalate after 1 to 90 days",
        "Action 2: choose who the escalation goes to",
      ]);
    }
  });

  it("works out escalation dates and where a group stands", () => {
    expect(escalationDate("2027-01-30", "2027-01-01", 3)).toBe("2027-02-02");
    expect(escalationDate(null, "2027-01-01", 5)).toBe("2027-01-06");
    expect(parallelGroupState(["OPEN", "DONE"])).toBe("OPEN");
    expect(parallelGroupState(["DONE", "DONE"])).toBe("ALL_DONE");
    expect(parallelGroupState(["DONE", "CANCELLED", "OPEN"])).toBe("STOPPED");
  });

  it("describes them in plain words", () => {
    const words = describeRule({
      trigger: "BILL_POSTED",
      triggerParams: {},
      conditions: [],
      match: "ALL",
      actions: [
        {
          type: "PARALLEL_TASKS",
          tasks: [task("Check", "ACCOUNTANT"), task("Approve", "APPROVER")],
          then: task("Pay", "OWNER"),
        },
        {
          type: "CREATE_TASK",
          title: "File",
          assignTo: { role: "ACCOUNTANT" },
          dueInDays: 1,
          escalate: { afterDays: 2, to: { role: "OWNER" } },
        },
      ],
    } as never);
    expect(words).toMatch(/at the same time, then .* "Pay" once all are done/);
    expect(words).toMatch(/escalated to .* if still open 2 days later/);
  });
});

describe('document generation action', () => {
  it('is checked like the others and only where the record can hold a file', async () => {
    const { validateWorkflow, documentFileName } = await import('../src/workflows');
    const ok = validateWorkflow({ trigger: 'INVOICE_POSTED', conditions: [], actions: [{ type: 'GENERATE_DOCUMENT', fileName: ' Note {{number}} ', title: 'Delivery note', body: 'For {{contactName}}' }] });
    expect(ok.actions[0]).toEqual({ type: 'GENERATE_DOCUMENT', fileName: 'Note {{number}}', title: 'Delivery note', body: 'For {{contactName}}' });
    expect(() => validateWorkflow({ trigger: 'ALERT_OPENED', conditions: [], actions: [{ type: 'GENERATE_DOCUMENT', fileName: 'x', title: '', body: '{{nope}}' }] })).toThrow(
      expect.objectContaining({ issues: ['Action 1: an alert opens has no record to attach a document to', 'Action 1: give the document a title', 'Action 1: {{nope}} is not available for an alert opens'] }),
    );
    expect(documentFileName('Note INV/0001: Acme')).toBe('Note INV-0001-Acme.pdf');
    expect(documentFileName('...')).toBe('document.pdf');
    expect(documentFileName('report.PDF')).toBe('report.pdf');
    expect(documentFileName('a' + ' '.repeat(50000) + '!')).toBe('a.pdf');
    expect(documentFileName('Q3  -  report')).toBe('Q3-report.pdf');
  });
});

describe('API call action', () => {
  it('checks method, address, headers and body, and fills values safely', async () => {
    const { validateWorkflow, renderApiUrl, renderApiBody } = await import('../src/workflows');
    const ok = validateWorkflow({
      trigger: 'INVOICE_POSTED',
      conditions: [],
      actions: [{ type: 'CALL_API', method: 'POST', url: 'https://erp.example.com/invoices/{{number}}', headers: [{ name: 'Authorization', value: 'Bearer {{secret}}' }], body: '{"number":"{{number}}","total":"{{total}}"}' }],
    });
    expect(ok.actions[0]).toMatchObject({ type: 'CALL_API', method: 'POST', headers: [{ name: 'Authorization', value: 'Bearer {{secret}}' }] });
    expect(() =>
      validateWorkflow({
        trigger: 'INVOICE_POSTED',
        conditions: [],
        actions: [{ type: 'CALL_API', method: 'GET', url: 'https://{{number}}.example.com/x', headers: [{ name: 'Host', value: 'a' }, { name: 'X-Key', value: '{{secret}}' }], body: '{"a":1}' }],
      }),
    ).toThrow(expect.objectContaining({ issues: ['Action 1: placeholders can go in the path or query, not the host', 'Action 1, header 1: Host is set by Talk2Tax', 'Action 1: GET requests have no body'] }));
    expect(() => validateWorkflow({ trigger: 'INVOICE_POSTED', conditions: [], actions: [{ type: 'CALL_API', method: 'POST', url: 'https://a.example.com', headers: [], body: '{"n": {{number}}}' }] })).toThrow(
      expect.objectContaining({ issues: ['Action 1: the body must be JSON, with placeholders inside strings'] }),
    );
    expect(renderApiUrl('https://a.example.com/c/{{contactName}}?n={{number}}', { contactName: 'A & B/C', number: 'INV-1' })).toBe('https://a.example.com/c/A%20%26%20B%2FC?n=INV-1');
    expect(JSON.parse(renderApiBody('{"name":"{{contactName}}"}', { contactName: 'Say "hi"\\' }))).toEqual({ name: 'Say "hi"\\' });
  });
});
