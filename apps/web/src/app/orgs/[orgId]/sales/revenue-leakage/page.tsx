"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  LEAK_CATEGORIES,
  LEAK_CATEGORY_LABEL,
  type LeakCategory,
  type LeakConfidence,
  type LeakSource,
  type LeakTotals,
} from "@talk2tax/accounting-engine";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  Dialog,
  EmptyState,
  Field,
  Input,
  Select,
  Table,
  Td,
  Textarea,
  Th,
  Tr,
} from "@talk2tax/ui";
import Link from "next/link";
import { useState } from "react";
import { ErrorAlert } from "@/components/budgets/error-alert";
import { Money } from "@/components/money";
import { PageHeader } from "@/components/shell";
import { api } from "@/lib/api";
import { date } from "@/lib/format";
import { useOrg } from "@/lib/org";

interface Review {
  action: "DISMISS" | "RECOVERED" | "REOPEN";
  reason: string;
  by: string | null;
  at: string;
  affected: string;
}
interface Finding {
  key: string;
  category: LeakCategory;
  categoryLabel: string;
  title: string;
  detail: string;
  currency: string;
  affected: string;
  recoverable: string;
  confidence: LeakConfidence;
  confidenceLabel: string;
  sources: LeakSource[];
  assumptions: string[];
  review: Review | null;
}
interface Report {
  asOf: string;
  currency: string;
  settings: {
    targetMarginPercent: string;
    lookbackDays: number;
    rateTolerancePercent: string;
    priceGapPercent: string;
    quietDays: number;
    expenseGraceDays: number;
  };
  categories: {
    category: LeakCategory;
    label: string;
    checked: boolean;
    open: number;
  }[];
  skipped: { categories: LeakCategory[]; labels: string[]; reason: string }[];
  totals: LeakTotals[];
  counts: { open: number; reviewed: number };
  findings: Finding[];
  can: { review: boolean };
}
const CONFIDENCE_TONE = {
  HIGH: "negative",
  MEDIUM: "warning",
  LOW: "neutral",
} as const;
const ACTION_LABEL = {
  DISMISS: "Dismissed",
  RECOVERED: "Recovered",
  REOPEN: "Reopened",
} as const;

/** Where a record is opened in the app. */
function sourcePath(s: LeakSource): string | null {
  if (s.path) return s.path;
  switch (s.kind) {
    case "INVOICE":
    case "CREDIT_NOTE":
      return `/sales/invoices/${s.id}`;
    case "BILL":
      return `/purchases/bills/${s.id}`;
    case "PAYMENT":
      return `/sales/receipts/${s.id}`;
    case "SALES_CONTRACT":
      return `/sales/contracts/${s.id}`;
    case "VENDOR_CONTRACT":
      return `/purchases/vendor-contracts/${s.id}`;
    case "ORDER":
      return `/sales/orders/${s.id}`;
    case "PROJECT":
      return `/job-costing/${s.id}`;
    case "CUSTOMER":
      return `/sales/customers/${s.id}`;
    case "SCHEDULE":
      return "/sales/revenue-recognition";
    case "ACCOUNT":
      return `/reports/general-ledger?accountId=${s.id}`;
    default:
      return null;
  }
}

/** Sales → Revenue leakage (LEAK-001..015): money earned but not billed, billed too low, given away twice or not collected. */
export default function RevenueLeakagePage() {
  const { org, orgId } = useOrg();
  const qc = useQueryClient();
  const [target, setTarget] = useState("");
  const key = ["revenue-intelligence", orgId, target];
  const q = useQuery({
    queryKey: key,
    queryFn: () =>
      api<Report>(
        `/v1/orgs/${orgId}/revenue-intelligence${target ? `?targetMargin=${encodeURIComponent(target)}` : ""}`,
      ),
  });
  const [view, setView] = useState<"open" | "reviewed">("open");
  const [category, setCategory] = useState<LeakCategory | "">("");
  const [acting, setActing] = useState<{
    finding: Finding;
    action: Review["action"];
  } | null>(null);
  const [opened, setOpened] = useState<string | null>(null);
  if (!org) return null;
  const r = q.data;
  const rows = r
    ? r.findings.filter(
        (f) =>
          (view === "open" ? !f.review : !!f.review) &&
          (!category || f.category === category),
      )
    : [];
  const main = r?.totals.find((t) => t.currency === r.currency) ?? r?.totals[0];
  const zero = "0";
  return (
    <>
      <PageHeader
        title="Revenue leakage"
        description="Money the business earned but did not bill, billed too low, gave away twice or did not collect: unbilled work, missed milestones, contracts priced below market or on old prices, wrong rates, duplicate discounts, short payments, project costs not recharged, supplier overcharges, low-margin customers, loss-making projects and revenue recognised in the wrong period. Each finding names the records it rests on and what it assumes."
      />
      <ErrorAlert title="Could not check for revenue leakage" error={q.error} />
      {r ? (
        <div className="grid gap-4 sm:grid-cols-3">
          <Card className="p-4">
            <p className="text-sm text-fg-muted">Leakage found</p>
            <p className="mt-1 text-2xl font-semibold">
              <Money
                value={main?.affected ?? zero}
                currency={main?.currency ?? r.currency}
              />
            </p>
            <p className="text-xs text-fg-muted">
              {r.counts.open} open finding{r.counts.open === 1 ? "" : "s"}
              {r.totals.length > 1
                ? `, plus ${r.totals.length - 1} other currenc${r.totals.length === 2 ? "y" : "ies"}`
                : ""}
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-sm text-fg-muted">Estimated recoverable</p>
            <p className="mt-1 text-2xl font-semibold text-negative">
              <Money
                value={main?.recoverable ?? zero}
                currency={main?.currency ?? r.currency}
              />
            </p>
            <p className="text-xs text-fg-muted">
              What could still be billed or claimed back
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-sm text-fg-muted">Reviewed</p>
            <p className="mt-1 text-2xl font-semibold">{r.counts.reviewed}</p>
            <p className="text-xs text-fg-muted">
              Dismissed or recovered, with a reason
            </p>
          </Card>
        </div>
      ) : null}
      {r?.skipped.length ? (
        <div className="mt-4">
          <Alert title="Some checks did not run">
            {r.skipped
              .map((s) => `${s.labels.join(", ")}: ${s.reason}`)
              .join(". ")}
            .
          </Alert>
        </div>
      ) : null}
      {r ? (
        <Card className="mt-6" role="region" aria-label="Leakage checks">
          <CardHeader
            title="Leakage checks"
            description={`Invoices from the last ${r.settings.lookbackDays} days. A rate more than ${r.settings.rateTolerancePercent}% below the customer's last price, a contract more than ${r.settings.priceGapPercent}% below the market price, a balance quiet for ${r.settings.quietDays} days and project costs not billed within ${r.settings.expenseGraceDays} days are counted.`}
            actions={
              <div className="w-48">
                <Field label="Target customer margin (%)">
                  {(p) => (
                    <Input
                      {...p}
                      inputMode="decimal"
                      placeholder={r.settings.targetMarginPercent}
                      value={target}
                      onChange={(e) =>
                        setTarget(
                          e.target.value.replace(/[^\d.]/g, "").slice(0, 5),
                        )
                      }
                    />
                  )}
                </Field>
              </div>
            }
          />
          <ul className="grid gap-2 p-4 sm:grid-cols-3">
            {r.categories.map((c) => (
              <li
                key={c.category}
                className="flex items-center justify-between gap-2 text-sm"
              >
                <span>{c.label}</span>
                {c.checked ? (
                  <Badge tone={c.open ? "warning" : "positive"}>
                    {c.open ? `${c.open} open` : "Clear"}
                  </Badge>
                ) : (
                  <Badge tone="neutral">Not checked</Badge>
                )}
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
      {r ? (
        <Card className="mt-6" role="region" aria-label="Leakage findings">
          <CardHeader
            title="Leakage findings"
            description={`As of ${date(r.asOf)}. Amounts are before tax. Open one to see the records and assumptions behind it.`}
            actions={
              <div className="flex flex-wrap gap-2">
                <div className="w-56">
                  <Select
                    aria-label="Category"
                    value={category}
                    onChange={(e) =>
                      setCategory(e.target.value as LeakCategory | "")
                    }
                  >
                    <option value="">Every category</option>
                    {LEAK_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {LEAK_CATEGORY_LABEL[c]}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="w-40">
                  <Select
                    aria-label="Show"
                    value={view}
                    onChange={(e) =>
                      setView(e.target.value as "open" | "reviewed")
                    }
                  >
                    <option value="open">Open ({r.counts.open})</option>
                    <option value="reviewed">
                      Reviewed ({r.counts.reviewed})
                    </option>
                  </Select>
                </div>
              </div>
            }
          />
          {rows.length ? (
            <Table>
              <thead>
                <Tr>
                  <Th>Finding</Th>
                  <Th numeric>Affected</Th>
                  <Th numeric>Recoverable</Th>
                  <Th>
                    <span className="sr-only">Actions</span>
                  </Th>
                </Tr>
              </thead>
              <tbody>
                {rows.map((f) => (
                  <Tr key={f.key}>
                    <Td className="align-top">
                      <span className="flex flex-wrap items-center gap-2">
                        <Badge tone={CONFIDENCE_TONE[f.confidence]}>
                          {f.confidenceLabel}
                        </Badge>
                        <span className="text-xs text-fg-muted">
                          {f.categoryLabel}
                        </span>
                      </span>
                      <span className="mt-1 block font-medium">{f.title}</span>
                      <span className="block max-w-2xl text-sm text-fg-muted">
                        {f.detail}
                      </span>
                      {f.review ? (
                        <span className="mt-1 block text-xs">
                          {ACTION_LABEL[f.review.action]}{" "}
                          {date(f.review.at.slice(0, 10))}
                          {f.review.by ? ` by ${f.review.by}` : ""}:{" "}
                          {f.review.reason}
                        </span>
                      ) : null}
                      <Button
                        className="mt-1"
                        size="sm"
                        variant="ghost"
                        aria-expanded={opened === f.key}
                        onClick={() =>
                          setOpened(opened === f.key ? null : f.key)
                        }
                      >
                        {opened === f.key ? "Hide evidence" : "Show evidence"}
                      </Button>
                      {opened === f.key ? (
                        <div className="mt-2 grid gap-3 text-sm sm:grid-cols-2">
                          <div>
                            <p className="font-medium">Records</p>
                            <ul className="mt-1 list-disc pl-5">
                              {f.sources.map((s) => {
                                const path = sourcePath(s);
                                return (
                                  <li key={`${s.kind}:${s.id}`}>
                                    {path ? (
                                      <Link
                                        className="text-accent hover:underline"
                                        href={`/orgs/${orgId}${path}`}
                                      >
                                        {s.label}
                                      </Link>
                                    ) : (
                                      s.label
                                    )}
                                    {s.date ? ` (${date(s.date)})` : ""}
                                    {s.amount ? (
                                      <>
                                        :{" "}
                                        <Money
                                          value={s.amount}
                                          currency={f.currency}
                                        />
                                      </>
                                    ) : null}
                                  </li>
                                );
                              })}
                            </ul>
                          </div>
                          <div>
                            <p className="font-medium">Assumptions</p>
                            <ul className="mt-1 list-disc pl-5">
                              {f.assumptions.map((a) => (
                                <li key={a}>{a}</li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      ) : null}
                    </Td>
                    <Td numeric className="align-top">
                      <Money value={f.affected} currency={f.currency} />
                    </Td>
                    <Td numeric className="align-top">
                      <Money value={f.recoverable} currency={f.currency} />
                    </Td>
                    <Td className="align-top">
                      {r.can.review ? (
                        f.review ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              setActing({ finding: f, action: "REOPEN" })
                            }
                          >
                            Reopen
                          </Button>
                        ) : (
                          <div className="flex flex-col gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                setActing({ finding: f, action: "RECOVERED" })
                              }
                            >
                              Mark recovered
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                setActing({ finding: f, action: "DISMISS" })
                              }
                            >
                              Dismiss
                            </Button>
                          </div>
                        )
                      ) : null}
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          ) : (
            <EmptyState
              title={
                view === "open"
                  ? "No revenue leakage found"
                  : "Nothing reviewed yet"
              }
            >
              {view === "open"
                ? "Nothing in the checks above looks unbilled, underpriced or uncollected."
                : "Findings you dismiss or mark recovered show here with the reason."}
            </EmptyState>
          )}
        </Card>
      ) : null}
      {acting ? (
        <ReviewDialog
          orgId={orgId}
          finding={acting.finding}
          action={acting.action}
          onClose={() => setActing(null)}
          onDone={() => {
            void qc.invalidateQueries({
              queryKey: ["revenue-intelligence", orgId],
            });
            setActing(null);
          }}
        />
      ) : null}
    </>
  );
}

const DIALOG = {
  DISMISS: {
    title: "Dismiss",
    description:
      "Say why this is not leakage. If the amount grows later, it comes back by itself.",
    button: "Dismiss",
  },
  RECOVERED: {
    title: "Mark recovered",
    description:
      "Say how it was recovered, such as the invoice or debit note raised.",
    button: "Mark recovered",
  },
  REOPEN: {
    title: "Reopen",
    description: "It goes back on the open list.",
    button: "Reopen",
  },
} as const;

function ReviewDialog({
  orgId,
  finding,
  action,
  onClose,
  onDone,
}: {
  orgId: string;
  finding: Finding;
  action: Review["action"];
  onClose: () => void;
  onDone: () => void;
}) {
  const [reason, setReason] = useState("");
  const d = DIALOG[action];
  const save = useMutation({
    mutationFn: () =>
      api(`/v1/orgs/${orgId}/revenue-intelligence/reviews`, {
        method: "POST",
        body: { key: finding.key, action, reason },
      }),
    onSuccess: onDone,
  });
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={`${d.title}: ${finding.title}`}
      description={d.description}
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        {save.error ? (
          <Alert title="Could not save">{save.error.message}</Alert>
        ) : null}
        <Field label="Reason">
          {(p) => (
            <Textarea
              {...p}
              rows={2}
              maxLength={500}
              required
              minLength={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          )}
        </Field>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={save.isPending}>
            {d.button}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
