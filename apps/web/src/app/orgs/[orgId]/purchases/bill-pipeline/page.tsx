"use client";
import { useQuery } from "@tanstack/react-query";
import {
  BILL_PIPELINE_LABEL,
  BILL_PIPELINE_STEPS,
  type BillPipelineState,
  type BillPipelineStep,
} from "@talk2tax/accounting-engine";
import { Badge, Card, CardHeader, EmptyState, Stat } from "@talk2tax/ui";
import Link from "next/link";
import { useState } from "react";
import { ErrorAlert } from "@/components/budgets/error-alert";
import { Money } from "@/components/money";
import { PageHeader } from "@/components/shell";
import { api } from "@/lib/api";
import { date } from "@/lib/format";
import { useOrg } from "@/lib/org";

interface Row {
  id: string;
  number: string | null;
  reference: string | null;
  status: "DRAFT" | "POSTED" | "VOID";
  vendor: { id: string; name: string };
  issueDate: string;
  currency: string;
  total: string;
  readingId: string | null;
  purchaseOrderId: string | null;
  steps: {
    step: BillPipelineStep;
    label: string;
    state: BillPipelineState;
    detail: string;
  }[];
  current: BillPipelineStep | null;
  overall: "DONE" | "VOID" | "ATTENTION" | "IN_PROGRESS";
}
type Column = BillPipelineStep | "THROUGH";
interface Board {
  since: string;
  board: Record<Column, number>;
  summary: { bills: number; attention: number; through: number };
  items: Row[];
}

const STATE: Record<
  BillPipelineState,
  { label: string; tone: "positive" | "warning" | "neutral" | "accent" }
> = {
  DONE: { label: "Done", tone: "positive" },
  ATTENTION: { label: "Needs someone", tone: "warning" },
  WAITING: { label: "Waiting", tone: "neutral" },
  SKIPPED: { label: "Not needed", tone: "neutral" },
};
const OVERALL: Record<
  Row["overall"],
  { label: string; tone: "positive" | "warning" | "neutral" | "accent" }
> = {
  ATTENTION: { label: "Needs someone", tone: "warning" },
  IN_PROGRESS: { label: "On its way", tone: "accent" },
  DONE: { label: "Paid", tone: "positive" },
  VOID: { label: "Void", tone: "neutral" },
};

/** Where to go to do a step. */
function stepHref(orgId: string, b: Row, s: BillPipelineStep): string | null {
  const o = `/orgs/${orgId}`;
  switch (s) {
    case "EXTRACTED":
      return b.readingId ? `${o}/purchases/bill-reader/${b.readingId}` : null;
    case "SUPPLIER":
    case "TAX":
      return `${o}/purchases/supplier-tax`;
    case "DUPLICATES":
      return `${o}/purchases/bill-checks`;
    case "PO_MATCH":
      return b.purchaseOrderId ? `${o}/purchases/bill-exceptions` : null;
    case "APPROVAL":
      return `${o}/approvals`;
    case "POSTED":
      return `${o}/purchases/bills/${b.id}`;
    case "PAYMENT":
      return `${o}/purchases/payment-schedule`;
    default:
      return null;
  }
}

/** The bill pipeline (WFLOW-020): each bill from arriving to being paid, and what holds it up. */
export default function BillPipelinePage() {
  const { org, orgId } = useOrg();
  const [column, setColumn] = useState<Column | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const q = useQuery({
    queryKey: ["bill-pipeline", orgId],
    queryFn: () => api<Board>(`/v1/orgs/${orgId}/purchases/bill-pipeline`),
  });
  if (!org) return null;
  const r = q.data;
  const name = (b: Row) =>
    b.number ?? `Draft bill${b.reference ? ` ${b.reference}` : ""}`;
  const items = r
    ? column
      ? r.items.filter((b) => (b.current ?? "THROUGH") === column)
      : r.items
    : [];
  const columns: Column[] = [
    ...BILL_PIPELINE_STEPS.filter((s) => s !== "RECEIVED"),
    "THROUGH",
  ];
  return (
    <>
      <PageHeader
        title="Bill pipeline"
        description="Every bill from the last 120 days on its way from arriving to being paid: read from the document, supplier checked, duplicate check, purchase order match, tax check, approval, posting and payment. Each bill stands at the first step that needs someone. Steps are done on their own pages; this page only shows where each bill is."
        actions={
          <Link
            className="text-sm text-accent hover:underline"
            href={`/orgs/${orgId}/purchases/bills`}
          >
            Bills
          </Link>
        }
      />
      <ErrorAlert
        title="Could not load the bill pipeline"
        error={q.error as Error | null}
      />
      {r ? (
        <div className="mb-4 grid gap-4 sm:grid-cols-3">
          <Stat
            label="Bills"
            value={String(r.summary.bills)}
            sub={`Dated since ${date(r.since)}`}
          />
          <Stat
            label="Need someone"
            value={String(r.summary.attention)}
            tone={r.summary.attention ? "warning" : "positive"}
            sub="Held at a step"
          />
          <Stat
            label="Paid"
            value={String(r.summary.through)}
            tone="positive"
            sub="Through every step"
          />
        </div>
      ) : null}
      {r ? (
        <Card className="mb-4">
          <CardHeader
            title="Where bills stand"
            description="How many bills stand at each step. Choose a step to list only those bills."
          />
          <div
            className="flex flex-wrap gap-2 p-4 pt-0"
            role="group"
            aria-label="Steps"
          >
            {columns.map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={column === c}
                onClick={() => setColumn(column === c ? null : c)}
                className={`rounded-[var(--t2t-radius-md)] border px-3 py-2 text-start text-sm ${column === c ? "border-accent bg-surface-hover" : "border-line"}`}
              >
                <span className="block text-xs text-fg-muted">
                  {c === "THROUGH" ? "Paid" : BILL_PIPELINE_LABEL[c]}
                </span>
                <span className="text-lg font-medium tabular-nums">
                  {r.board[c]}
                </span>
              </button>
            ))}
          </div>
        </Card>
      ) : null}
      <Card>
        <CardHeader
          title={
            column
              ? `Bills at: ${column === "THROUGH" ? "Paid" : BILL_PIPELINE_LABEL[column]}`
              : "Bills"
          }
          description="Bills that need someone first, then by step. Open a bill to see every step."
        />
        {r && !items.length ? (
          <EmptyState title="No bills here">
            {column
              ? "No bill stands at this step."
              : "No draft or posted bills in the last 120 days."}
          </EmptyState>
        ) : null}
        <ul
          aria-label="Bills in the pipeline"
          className="divide-y divide-border"
        >
          {items.map((b) => {
            const cur = b.steps.find((s) => s.step === b.current);
            return (
              <li key={b.id} className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <Link
                      className="font-medium text-accent hover:underline"
                      href={`/orgs/${orgId}/purchases/bills/${b.id}`}
                    >
                      {name(b)}
                    </Link>
                    <span className="text-fg-muted">
                      {" "}
                      · {b.vendor.name} ·{" "}
                      <Money value={b.total} currency={b.currency} />
                    </span>
                    <div className="text-xs text-fg-muted">
                      Dated {date(b.issueDate)}
                    </div>
                    {cur && cur.state !== "DONE" ? (
                      <p className="mt-1 text-sm">
                        {cur.label}: {cur.detail}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={OVERALL[b.overall].tone}>
                      {OVERALL[b.overall].label}
                    </Badge>
                    <button
                      type="button"
                      className="text-sm text-accent hover:underline"
                      aria-expanded={open === b.id}
                      onClick={() => setOpen(open === b.id ? null : b.id)}
                    >
                      {open === b.id ? "Hide steps" : "Steps"}
                      <span className="sr-only"> for {name(b)}</span>
                    </button>
                  </div>
                </div>
                {open === b.id ? (
                  <ol
                    className="mt-3 grid gap-2 md:grid-cols-3"
                    aria-label={`Steps for ${name(b)}`}
                  >
                    {b.steps.map((s) => {
                      const href = stepHref(orgId, b, s.step);
                      return (
                        <li
                          key={s.step}
                          className={`rounded-md border p-3 text-sm ${s.step === b.current ? "border-accent" : "border-border"}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium">
                              {href ? (
                                <Link
                                  className="text-accent hover:underline"
                                  href={href}
                                >
                                  {s.label}
                                </Link>
                              ) : (
                                s.label
                              )}
                            </span>
                            <Badge tone={STATE[s.state].tone}>
                              {STATE[s.state].label}
                            </Badge>
                          </div>
                          <p className="mt-1 text-fg-muted">{s.detail}</p>
                        </li>
                      );
                    })}
                  </ol>
                ) : null}
              </li>
            );
          })}
        </ul>
      </Card>
    </>
  );
}
