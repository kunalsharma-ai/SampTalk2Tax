import { describe, expect, it } from "vitest";
import {
  filingFingerprint,
  filingRun,
  filingRunRefusal,
  type FilingRunFacts,
} from "../src/india/filing-runs";

const who = (byId: string, note: string | null = null) => ({
  byId,
  by: byId === "u1" ? "Asha" : "Ravi",
  at: "2027-01-05T10:00:00.000Z",
  note,
});
const base: FilingRunFacts = {
  name: "GSTR-3B",
  periodLabel: "December 2026",
  dueDate: "2027-01-20",
  today: "2027-01-05",
  reconciliation: {
    source: "GST reconciliation",
    exceptions: [
      {
        severity: "HIGH",
        message: "Output tax in the books differs from the invoices by 1800.00",
      },
      { severity: "LOW", message: "Rounding of 0.40" },
    ],
  },
  records: null,
  exceptionsNote: null,
  review: null,
  package: null,
  authorisation: null,
  filing: null,
  cancelled: false,
};
const states = (f: FilingRunFacts) =>
  Object.fromEntries(filingRun(f).steps.map((s) => [s.step, s.state]));

describe("filing runs", () => {
  it("starts at the records; the rest waits", () => {
    const r = filingRun(base);
    expect(states(base)).toEqual({
      DEADLINE: "DONE",
      RECORDS: "ATTENTION",
      RECONCILIATION: "WAITING",
      EXCEPTIONS: "WAITING",
      REVIEW: "WAITING",
      PACKAGE: "WAITING",
      AUTHORISED: "WAITING",
      CONFIRMED: "WAITING",
    });
    expect(r).toMatchObject({ current: "RECORDS", blocking: 1 });
    expect(r.steps[0]!.detail).toBe("Due 2027-01-20, in 15 days");
    expect(states({ ...base, today: "2027-01-12" }).DEADLINE).toBe("ATTENTION");
    expect(filingRun({ ...base, today: "2027-01-22" }).steps[0]!.detail).toBe(
      "2 days overdue (due 2027-01-20)",
    );
  });

  it("holds at the exceptions until they are explained, and the review must be by someone else", () => {
    const f = { ...base, records: who("u1") };
    expect(filingRun(f).current).toBe("EXCEPTIONS");
    expect(filingRunRefusal("REVIEW", f, "u2")).toBe(
      "Correct or explain the exceptions first",
    );
    const g = {
      ...f,
      exceptionsNote: who("u1", "Credit note CN-4 is in January"),
    };
    expect(filingRun(g).current).toBe("REVIEW");
    expect(filingRunRefusal("REVIEW", g, "u1")).toBe(
      "The review must be by someone other than the preparer",
    );
    expect(filingRunRefusal("REVIEW", g, "u2")).toBeNull();
  });

  it("goes through package, authorisation and confirmation; a stale package must be prepared again", () => {
    const fp = filingFingerprint(base.reconciliation!.exceptions);
    const f: FilingRunFacts = {
      ...base,
      records: who("u1"),
      exceptionsNote: who("u1", "x"),
      review: who("u2"),
      package: { at: "2027-01-06T09:00:00.000Z", fingerprint: fp },
    };
    expect(filingRun(f).current).toBe("AUTHORISED");
    expect(filingRunRefusal("CONFIRM", f, "u1")).toBe(
      "Submission must be authorised first",
    );
    const stale = {
      ...f,
      reconciliation: {
        source: "GST reconciliation",
        exceptions: [base.reconciliation!.exceptions[0]!],
      },
    };
    expect(filingRun(stale)).toMatchObject({
      packageStale: true,
      current: "PACKAGE",
    });
    expect(filingRunRefusal("AUTHORISE", stale, "u1")).toBe(
      "Prepare the filing package first",
    );
    expect(filingRunRefusal("PACKAGE", stale, "u1")).toBeNull();
    const done = {
      ...f,
      authorisation: who("u1"),
      filing: { filedOn: "2027-01-18", reference: "AA2701180001234" },
    };
    expect(filingRun(done).current).toBeNull();
    expect(filingRun(done).steps.at(-1)!.detail).toBe(
      "Filed 2027-01-18, acknowledgement AA2701180001234",
    );
    expect(filingRunRefusal("RECORDS", done, "u1")).toBe(
      "This return is already filed",
    );
  });

  it("skips reconciliation where none is built, and clears exceptions with nothing to explain", () => {
    const f = { ...base, reconciliation: null, records: who("u1") };
    expect(states(f)).toMatchObject({
      RECONCILIATION: "SKIPPED",
      EXCEPTIONS: "DONE",
      REVIEW: "ATTENTION",
    });
    expect(filingRunRefusal("EXCEPTIONS", f, "u1")).toBe(
      "There are no exceptions to explain",
    );
  });
});
