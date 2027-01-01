/**
 * Filing runs (WFLOW-022): one return, from the deadline approaching to the filing confirmation
 * being stored. Records collected, reconciliation performed, exceptions highlighted, a tax
 * professional's review, the filing package, authorisation to submit and the stored confirmation.
 * Pure. Talk2Tax never submits a return itself: a person files on the portal once authorised, and
 * the acknowledgement number they record is the confirmation.
 */

export const FILING_RUN_STEPS = [
  "DEADLINE",
  "RECORDS",
  "RECONCILIATION",
  "EXCEPTIONS",
  "REVIEW",
  "PACKAGE",
  "AUTHORISED",
  "CONFIRMED",
] as const;
export type FilingRunStep = (typeof FILING_RUN_STEPS)[number];
export const FILING_RUN_LABEL: Record<FilingRunStep, string> = {
  DEADLINE: "Deadline",
  RECORDS: "Records collected",
  RECONCILIATION: "Reconciliation",
  EXCEPTIONS: "Exceptions cleared",
  REVIEW: "Professional review",
  PACKAGE: "Filing package",
  AUTHORISED: "Authorised to submit",
  CONFIRMED: "Confirmation stored",
};
export type FilingRunState = "DONE" | "ATTENTION" | "WAITING" | "SKIPPED";

/** A return is prepared this many days before it is due, at the latest; the deadline step warns from then. */
export const FILING_PREP_DAYS = 10;

export interface FilingException {
  severity: "HIGH" | "MEDIUM" | "LOW";
  message: string;
}

export interface FilingSignoff {
  byId: string;
  by: string;
  at: string;
  note: string | null;
}

export interface FilingRunFacts {
  name: string;
  periodLabel: string;
  dueDate: string;
  today: string;
  /** Null when no reconciliation is built for this kind of return. */
  reconciliation: { source: string; exceptions: FilingException[] } | null;
  records: FilingSignoff | null;
  exceptionsNote: FilingSignoff | null;
  review: FilingSignoff | null;
  /** The package as prepared, with the fingerprint of the exceptions it was prepared on. */
  package: { at: string; fingerprint: string } | null;
  authorisation: FilingSignoff | null;
  filing: { filedOn: string; reference: string } | null;
  cancelled: boolean;
}

export interface FilingRunResult {
  steps: {
    step: FilingRunStep;
    label: string;
    state: FilingRunState;
    detail: string;
  }[];
  current: FilingRunStep | null;
  /** Exceptions that need a note before review: medium and high. */
  blocking: number;
  /** The package no longer matches the books (exceptions changed since). */
  packageStale: boolean;
  fingerprint: string;
}

const daysBetween = (a: string, b: string) =>
  Math.round(
    (Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000,
  );

/** A stable fingerprint of the exceptions, so a package or review can tell when they changed. */
export function filingFingerprint(
  exceptions: readonly FilingException[],
): string {
  const s = exceptions
    .map((e) => `${e.severity}:${e.message}`)
    .sort()
    .join("|");
  let h = 2166136261;
  for (let i = 0; i < s.length; i++)
    h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
  return `${exceptions.length}-${h.toString(16)}`;
}

export function filingRun(f: FilingRunFacts): FilingRunResult {
  const ex = f.reconciliation?.exceptions ?? [];
  const blocking = ex.filter((e) => e.severity !== "LOW").length;
  const fingerprint = filingFingerprint(ex);
  const packageStale =
    !!f.package && !f.filing && f.package.fingerprint !== fingerprint;
  const steps: FilingRunResult["steps"] = [];
  const add = (step: FilingRunStep, state: FilingRunState, detail: string) =>
    steps.push({ step, label: FILING_RUN_LABEL[step], state, detail });
  const signed = (s: FilingSignoff, what: string) =>
    `${what} by ${s.by}${s.note ? `: ${s.note}` : ""}`;

  const left = daysBetween(f.today, f.dueDate);
  if (f.filing)
    add(
      "DEADLINE",
      "DONE",
      `Due ${f.dueDate}; filed ${f.filing.filedOn}${f.filing.filedOn > f.dueDate ? ", late" : ""}`,
    );
  else
    add(
      "DEADLINE",
      left < 0 ? "ATTENTION" : left <= FILING_PREP_DAYS ? "ATTENTION" : "DONE",
      left < 0
        ? `${-left} day${left === -1 ? "" : "s"} overdue (due ${f.dueDate})`
        : left === 0
          ? `Due today`
          : `Due ${f.dueDate}, in ${left} day${left === 1 ? "" : "s"}`,
    );

  add(
    "RECORDS",
    f.records ? "DONE" : "ATTENTION",
    f.records
      ? signed(f.records, "Confirmed")
      : `Confirm every record for ${f.periodLabel} is in the books`,
  );

  if (!f.reconciliation)
    add(
      "RECONCILIATION",
      "SKIPPED",
      "No reconciliation is built for this return yet; check it by hand",
    );
  else
    add(
      "RECONCILIATION",
      f.records ? "DONE" : "WAITING",
      f.records
        ? `${f.reconciliation.source}: ${ex.length ? `${ex.length} exception${ex.length === 1 ? "" : "s"}` : "no exceptions"}`
        : "Runs once the records are confirmed",
    );

  if (!f.reconciliation || !blocking)
    add(
      "EXCEPTIONS",
      f.records ? "DONE" : "WAITING",
      ex.length ? "Only minor points, for information" : "Nothing to clear",
    );
  else if (f.exceptionsNote)
    add(
      "EXCEPTIONS",
      "DONE",
      signed(f.exceptionsNote, `${blocking} explained`),
    );
  else
    add(
      "EXCEPTIONS",
      f.records ? "ATTENTION" : "WAITING",
      `${blocking} to correct or explain: ${ex
        .filter((e) => e.severity !== "LOW")
        .map((e) => e.message)
        .slice(0, 3)
        .join("; ")}`,
    );

  if (f.review) add("REVIEW", "DONE", signed(f.review, "Reviewed"));
  else
    add(
      "REVIEW",
      !f.records || (blocking && !f.exceptionsNote) ? "WAITING" : "ATTENTION",
      "A tax professional, not the preparer, reviews the return",
    );

  if (f.package && !packageStale)
    add("PACKAGE", "DONE", `Prepared ${f.package.at.slice(0, 10)}`);
  else if (packageStale)
    add(
      "PACKAGE",
      "ATTENTION",
      "The exceptions changed after the package was prepared; prepare it again",
    );
  else
    add(
      "PACKAGE",
      f.review ? "ATTENTION" : "WAITING",
      "Prepared once the review is done",
    );

  const pkgOk = !!f.package && !packageStale;
  if (f.authorisation)
    add("AUTHORISED", "DONE", signed(f.authorisation, "Authorised"));
  else
    add(
      "AUTHORISED",
      pkgOk ? "ATTENTION" : "WAITING",
      "An owner or admin authorises submission on the portal",
    );

  if (f.filing)
    add(
      "CONFIRMED",
      "DONE",
      `Filed ${f.filing.filedOn}, acknowledgement ${f.filing.reference}`,
    );
  else
    add(
      "CONFIRMED",
      f.authorisation ? "ATTENTION" : "WAITING",
      "File on the portal, then record the acknowledgement number",
    );

  const open =
    f.cancelled || f.filing
      ? null
      : ((
          steps.find((s) => s.step !== "DEADLINE" && s.state === "ATTENTION") ??
          steps.find((s) => s.state === "WAITING")
        )?.step ?? null);
  return { steps, current: open, blocking, packageStale, fingerprint };
}

/** What may be done next, and why not: the service refuses with these words. */
export function filingRunRefusal(
  action:
    | "RECORDS"
    | "EXCEPTIONS"
    | "REVIEW"
    | "PACKAGE"
    | "AUTHORISE"
    | "CONFIRM",
  f: FilingRunFacts,
  actorId: string,
): string | null {
  if (f.cancelled) return "This filing run was cancelled";
  if (f.filing) return "This return is already filed";
  const r = filingRun(f);
  const preparer = f.records?.byId ?? null;
  switch (action) {
    case "RECORDS":
      return f.records ? "The records are already confirmed" : null;
    case "EXCEPTIONS":
      if (!f.records) return "Confirm the records first";
      if (!r.blocking) return "There are no exceptions to explain";
      return null;
    case "REVIEW":
      if (!f.records) return "Confirm the records first";
      if (r.blocking && !f.exceptionsNote)
        return "Correct or explain the exceptions first";
      if (f.review) return "The return is already reviewed";
      if (actorId === preparer)
        return "The review must be by someone other than the preparer";
      return null;
    case "PACKAGE":
      if (!f.review) return "The review comes first";
      if (f.package && !r.packageStale)
        return "The package is already prepared";
      return null;
    case "AUTHORISE":
      if (!f.package || r.packageStale)
        return "Prepare the filing package first";
      if (f.authorisation) return "Submission is already authorised";
      return null;
    case "CONFIRM":
      if (!f.authorisation) return "Submission must be authorised first";
      return null;
  }
}
