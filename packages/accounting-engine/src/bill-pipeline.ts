/**
 * The bill pipeline (WFLOW-020): where each vendor bill stands on its way from arriving to being
 * paid, step by step. Pure; the API gathers the facts from the features that do each step (bill
 * reading, supplier checks, unusual bill checks, purchase order matching, GST checks, approvals,
 * posting and the payment schedule). Nothing here acts: it says which step is done, which needs
 * someone, which is waiting on an earlier one, and which does not apply to this bill.
 */

export const BILL_PIPELINE_STEPS = [
  "RECEIVED",
  "EXTRACTED",
  "SUPPLIER",
  "DUPLICATES",
  "PO_MATCH",
  "TAX",
  "APPROVAL",
  "POSTED",
  "PAYMENT",
] as const;
export type BillPipelineStep = (typeof BILL_PIPELINE_STEPS)[number];
export const BILL_PIPELINE_LABEL: Record<BillPipelineStep, string> = {
  RECEIVED: "Invoice received",
  EXTRACTED: "Document read",
  SUPPLIER: "Supplier checked",
  DUPLICATES: "Duplicate check",
  PO_MATCH: "Purchase order match",
  TAX: "Tax check",
  APPROVAL: "Approval",
  POSTED: "Posted to the ledger",
  PAYMENT: "Payment scheduled",
};

/** DONE; ATTENTION needs someone; WAITING on an earlier step; SKIPPED does not apply to this bill. */
export type BillPipelineState = "DONE" | "ATTENTION" | "WAITING" | "SKIPPED";

export interface BillPipelineIssue {
  severity: "HIGH" | "MEDIUM" | "LOW";
  message: string;
}

export interface BillPipelineFacts {
  status: "DRAFT" | "POSTED" | "VOID";
  /** The bill reading it was saved from, if it was read from a file or text. */
  reading: { number: string; status: string } | null;
  /** Null when the vendor is not registered for GST. */
  supplier: { registered: boolean; issues: BillPipelineIssue[] };
  /** Unusual bill findings; `reviewed` when a person reviewed exactly these findings. */
  checks: {
    duplicate: BillPipelineIssue[];
    other: BillPipelineIssue[];
    reviewed: boolean;
  };
  /** Null when the bill is not against a purchase order. */
  order: {
    reference: string;
    acceptable: boolean;
    differences: string[];
  } | null;
  /** GST issues about this bill in particular. */
  tax: BillPipelineIssue[];
  /** Null when no approval is needed for this bill. */
  approval: { status: "NONE" | "PENDING" | "APPROVED" | "REJECTED" } | null;
  payment: { due: string; paid: boolean; plannedFor: string | null };
}

export interface BillPipelineStepResult {
  step: BillPipelineStep;
  label: string;
  state: BillPipelineState;
  detail: string;
}

export interface BillPipelineResult {
  steps: BillPipelineStepResult[];
  /** The first step that needs someone or is waiting, else PAYMENT while unpaid; null once paid or void. */
  current: BillPipelineStep | null;
  /** DONE when paid, VOID when voided, ATTENTION when a step needs someone, else IN_PROGRESS. */
  overall: "DONE" | "VOID" | "ATTENTION" | "IN_PROGRESS";
}

const worst = (list: BillPipelineIssue[]) =>
  list.some((i) => i.severity === "HIGH")
    ? "HIGH"
    : list.some((i) => i.severity === "MEDIUM")
      ? "MEDIUM"
      : list.length
        ? "LOW"
        : null;
const words = (list: BillPipelineIssue[]) =>
  list.map((i) => i.message).join("; ");

export function billPipeline(f: BillPipelineFacts): BillPipelineResult {
  const posted = f.status === "POSTED";
  const steps: BillPipelineStepResult[] = [];
  const add = (
    step: BillPipelineStep,
    state: BillPipelineState,
    detail: string,
  ) => steps.push({ step, label: BILL_PIPELINE_LABEL[step], state, detail });

  add("RECEIVED", "DONE", "Entered as a bill");
  add(
    "EXTRACTED",
    f.reading ? "DONE" : "SKIPPED",
    f.reading
      ? `Read as ${f.reading.number}`
      : "Entered by hand, not read from a file",
  );

  // Supplier: LOW findings (such as a check falling due) do not hold a bill up.
  const sw = worst(f.supplier.issues);
  add(
    "SUPPLIER",
    sw === "HIGH" || sw === "MEDIUM" ? "ATTENTION" : "DONE",
    f.supplier.issues.length
      ? words(f.supplier.issues)
      : f.supplier.registered
        ? "GSTIN and PAN checks passed"
        : "Not registered for GST; nothing to check on the portal",
  );

  const dup = f.checks.duplicate.length > 0 && !f.checks.reviewed;
  add(
    "DUPLICATES",
    dup ? "ATTENTION" : "DONE",
    f.checks.duplicate.length
      ? f.checks.reviewed
        ? `Reviewed: ${words(f.checks.duplicate)}`
        : words(f.checks.duplicate)
      : "No earlier bill with the same vendor invoice number",
  );

  if (!f.order) add("PO_MATCH", "SKIPPED", "Not against a purchase order");
  else
    add(
      "PO_MATCH",
      f.order.acceptable ? "DONE" : "ATTENTION",
      f.order.acceptable
        ? `Matches ${f.order.reference}`
        : `${f.order.reference}: ${f.order.differences.join("; ") || "does not match"}`,
    );

  const tw = worst(f.tax);
  add(
    "TAX",
    tw === "HIGH" || tw === "MEDIUM" ? "ATTENTION" : "DONE",
    f.tax.length ? words(f.tax) : "GST on the bill agrees with the vendor",
  );

  const blockedBefore = () => steps.some((s) => s.state === "ATTENTION");
  if (!f.approval)
    add("APPROVAL", "SKIPPED", "No approval needed for this amount");
  else if (f.approval.status === "APPROVED")
    add("APPROVAL", "DONE", "Approved");
  else if (f.approval.status === "REJECTED")
    add("APPROVAL", "ATTENTION", "Rejected; change the bill and ask again");
  else if (f.approval.status === "PENDING")
    add("APPROVAL", "ATTENTION", "Waiting for an approver");
  else
    add(
      "APPROVAL",
      posted ? "DONE" : blockedBefore() ? "WAITING" : "ATTENTION",
      posted ? "Posted before approval was needed" : "Ask for approval",
    );

  if (f.status === "VOID") add("POSTED", "SKIPPED", "Voided");
  else if (posted) add("POSTED", "DONE", "Posted");
  else
    add(
      "POSTED",
      steps.some((s) => s.state === "ATTENTION" || s.state === "WAITING")
        ? "WAITING"
        : "ATTENTION",
      "A draft: post it when the checks are done",
    );

  if (f.status === "VOID") add("PAYMENT", "SKIPPED", "Voided");
  else if (f.payment.paid) add("PAYMENT", "DONE", "Paid");
  else if (!posted) add("PAYMENT", "WAITING", "Scheduled once posted");
  else if (f.payment.plannedFor)
    add("PAYMENT", "DONE", `Planned for ${f.payment.plannedFor}`);
  else
    add(
      "PAYMENT",
      "ATTENTION",
      `Due ${f.payment.due}; not on the payment schedule yet`,
    );

  const open =
    steps.find((s) => s.state === "ATTENTION") ??
    steps.find((s) => s.state === "WAITING");
  const overall =
    f.status === "VOID"
      ? "VOID"
      : f.payment.paid
        ? "DONE"
        : steps.some((s) => s.state === "ATTENTION")
          ? "ATTENTION"
          : "IN_PROGRESS";
  return {
    steps,
    current:
      f.status === "VOID" || f.payment.paid ? null : (open?.step ?? "PAYMENT"),
    overall,
  };
}

/** Counts of bills by the step they stand at, for the board. */
export function billPipelineBoard(
  results: BillPipelineResult[],
): Record<BillPipelineStep | "THROUGH", number> {
  const out = Object.fromEntries(
    [...BILL_PIPELINE_STEPS, "THROUGH"].map((s) => [s, 0]),
  ) as Record<BillPipelineStep | "THROUGH", number>;
  for (const r of results) out[r.current ?? "THROUGH"] += 1;
  return out;
}
