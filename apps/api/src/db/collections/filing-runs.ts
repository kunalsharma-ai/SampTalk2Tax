import { defineCollection, GuardViolation } from "@talk2tax/document-db";

/**
 * Filing runs (WFLOW-022): one return on its way from the deadline to the stored confirmation.
 * Each sign-off (records, exceptions, review, authorisation) says who, when and why; the package
 * keeps what it was prepared on. A sign-off, once given, never changes. One open run per return.
 * Never deleted: a run is cancelled with a reason.
 */
export interface FilingSignoffDoc {
  byId: string;
  at: Date;
  note: string | null;
}

export interface FilingRunDoc {
  id: string;
  orgId: string;
  /** The compliance calendar's key, such as "GSTR3B:2026-12". */
  obligationKey: string;
  kind: string;
  name: string;
  period: string;
  periodLabel: string;
  periodFrom: string;
  periodTo: string;
  dueDate: string;
  status: "OPEN" | "FILED" | "CANCELLED";
  records: FilingSignoffDoc | null;
  exceptionsNote: FilingSignoffDoc | null;
  review: FilingSignoffDoc | null;
  package: {
    byId: string;
    at: Date;
    fingerprint: string;
    contents: Record<string, unknown>;
  } | null;
  authorisation: FilingSignoffDoc | null;
  /** The compliance filing recorded as the confirmation. */
  filingId: string | null;
  cancelledReason: string | null;
  cancelledById: string | null;
  createdById: string;
  createdAt: Date;
  updatedAt: Date;
}

const signoff = {
  bsonType: ["object", "null"],
  required: ["byId", "at", "note"],
  properties: {
    byId: { bsonType: "string" },
    at: { bsonType: "date" },
    note: { bsonType: ["string", "null"], maxLength: 2000 },
  },
};
const SIGNOFFS = [
  "records",
  "exceptionsNote",
  "review",
  "authorisation",
] as const;

export const filingRuns = defineCollection<FilingRunDoc>({
  name: "filing_runs",
  scope: "tenant",
  schema: {
    bsonType: "object",
    required: [
      "orgId",
      "obligationKey",
      "kind",
      "name",
      "period",
      "periodLabel",
      "periodFrom",
      "periodTo",
      "dueDate",
      "status",
      "records",
      "exceptionsNote",
      "review",
      "package",
      "authorisation",
      "filingId",
      "createdById",
      "createdAt",
      "updatedAt",
    ],
    properties: {
      obligationKey: { bsonType: "string", minLength: 3, maxLength: 60 },
      dueDate: { bsonType: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$" },
      status: { enum: ["OPEN", "FILED", "CANCELLED"] },
      records: signoff,
      exceptionsNote: signoff,
      review: signoff,
      authorisation: signoff,
      package: {
        bsonType: ["object", "null"],
        required: ["byId", "at", "fingerprint", "contents"],
      },
      filingId: { bsonType: ["string", "null"] },
      cancelledReason: { bsonType: ["string", "null"], maxLength: 500 },
    },
  },
  indexes: [
    {
      key: { orgId: 1, obligationKey: 1 },
      name: "one_open_run_per_return",
      unique: true,
      partialFilterExpression: { status: "OPEN" },
    },
    { key: { orgId: 1, dueDate: 1 }, name: "by_due_date" },
  ],
  guards: {
    beforeInsert(r) {
      if (
        r.status !== "OPEN" ||
        SIGNOFFS.some((k) => r[k]) ||
        r.package ||
        r.filingId
      )
        throw new GuardViolation(
          "A filing run starts open with nothing signed",
        );
    },
    afterUpdate(before, after) {
      if (
        before.obligationKey !== after.obligationKey ||
        before.dueDate !== after.dueDate
      )
        throw new GuardViolation("A filing run keeps its return");
      if (before.status !== "OPEN")
        throw new GuardViolation("A filed or cancelled filing run is final");
      for (const k of SIGNOFFS)
        if (before[k] && JSON.stringify(before[k]) !== JSON.stringify(after[k]))
          throw new GuardViolation("A sign-off, once given, does not change");
      if (
        after.review &&
        after.records &&
        after.review.byId === after.records.byId
      )
        throw new GuardViolation(
          "The review must be by someone other than the preparer",
        );
      if (after.status === "FILED" && (!after.filingId || !after.authorisation))
        throw new GuardViolation(
          "A return is filed after authorisation, with its confirmation",
        );
      if (
        after.status === "CANCELLED" &&
        (!after.cancelledReason || !after.cancelledById)
      )
        throw new GuardViolation("Cancelling needs a reason and who");
    },
    beforeDelete() {
      throw new GuardViolation("Filing runs are kept as a record");
    },
  },
});
