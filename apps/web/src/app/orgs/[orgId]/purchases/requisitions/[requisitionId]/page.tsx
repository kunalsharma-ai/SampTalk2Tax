"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  Field,
  Input,
  Select,
  Stat,
  Table,
  Td,
  Th,
  Tr,
} from "@talk2tax/ui";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { ErrorAlert } from "@/components/budgets/error-alert";
import { Money } from "@/components/money";
import { PageHeader } from "@/components/shell";
import { api } from "@/lib/api";
import { date } from "@/lib/format";
import { today } from "@/lib/loans";
import { useOrg } from "@/lib/org";
import {
  BUDGET_STATE,
  REQUISITION_STATUS,
  type RequisitionBudgetCheck,
  type RequisitionInsights,
  type RequisitionDetail,
} from "@/lib/requisitions";

type Done = (r: RequisitionDetail) => void;
const plusDays = (iso: string, n: number) =>
  new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000)
    .toISOString()
    .slice(0, 10);
const earlier = (a: string, b: string) => (a < b ? a : b);

export default function RequisitionPage() {
  const { org, orgId } = useOrg();
  const { requisitionId } = useParams<{ requisitionId: string }>();
  const qc = useQueryClient();
  const key = ["requisition", orgId, requisitionId];
  const q = useQuery({
    queryKey: key,
    queryFn: () =>
      api<RequisitionDetail>(
        `/v1/orgs/${orgId}/procurement/requisitions/${requisitionId}`,
      ),
  });
  const done: Done = (r) => {
    qc.setQueryData(key, r);
    void qc.invalidateQueries({ queryKey: ["requisitions", orgId] });
  };
  if (!org) return null;
  const r = q.data;
  const cur = org.functionalCurrency;
  const base = `/v1/orgs/${orgId}/procurement/requisitions/${requisitionId}`;
  return (
    <>
      <PageHeader
        title={r ? `${r.number} ${r.title}` : "Requisition"}
        description={
          r
            ? [
                r.requestedBy ? `Asked by ${r.requestedBy}` : null,
                `needed by ${date(r.neededBy)}`,
                r.justification,
              ]
                .filter(Boolean)
                .join(" · ")
            : undefined
        }
        actions={
          <Link href={`/orgs/${orgId}/purchases/requisitions`}>
            <Button variant="secondary">All requisitions</Button>
          </Link>
        }
      />
      <ErrorAlert title="Could not load the requisition" error={q.error} />
      {r ? (
        <>
          <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Stat
              label="Status"
              value={REQUISITION_STATUS[r.status].label}
              tone={REQUISITION_STATUS[r.status].tone}
              sub={
                r.decidedBy
                  ? `Decided by ${r.decidedBy}${r.decisionNote ? `: ${r.decisionNote}` : ""}`
                  : r.cancelReason
                    ? `Cancelled: ${r.cancelReason}`
                    : undefined
              }
            />
            <Stat
              label="Estimate"
              value={<Money value={r.estimatedTotal} currency={cur} />}
              sub={`${r.lines.length} ${r.lines.length === 1 ? "line" : "lines"}`}
            />
            <Stat
              label="Quotes"
              value={String(r.quotes.length)}
              tone={r.quotes.length >= 3 ? "positive" : "neutral"}
              sub={
                r.respondBy
                  ? `Replies asked by ${date(r.respondBy)}`
                  : "None requested yet"
              }
            />
          </div>
          {r.purchaseOrder ? (
            <div className="mb-4">
              <Alert
                tone="positive"
                title={`Ordered: purchase order ${r.purchaseOrder.reference}`}
              >
                The order is a draft with the quoted prices.{" "}
                <Link
                  className="text-accent underline"
                  href={`/orgs/${orgId}/purchases/orders/${r.purchaseOrder.id}`}
                >
                  Open the purchase order
                </Link>{" "}
                to check and issue it.
              </Alert>
            </div>
          ) : null}
          <Card className="mb-4 overflow-x-auto">
            <div className="p-4 pb-0">
              <CardHeader title="What is asked for" />
            </div>
            <Table aria-label="Requisition lines">
              <thead>
                <tr>
                  <Th>Item or service</Th>
                  <Th numeric>Quantity</Th>
                  <Th numeric>Estimated unit price</Th>
                  <Th numeric>Estimate</Th>
                  <Th>Charge to</Th>
                </tr>
              </thead>
              <tbody>
                {r.lines.map((l) => (
                  <Tr key={l.id}>
                    <Td>{l.description}</Td>
                    <Td numeric className="num">
                      {l.quantity}
                      {l.unit ? ` ${l.unit}` : ""}
                    </Td>
                    <Td numeric>
                      <Money value={l.estimatedUnitPrice} currency={cur} />
                    </Td>
                    <Td numeric>
                      <Money value={l.estimate} currency={cur} />
                    </Td>
                    <Td className="text-sm">
                      {l.account ? `${l.account.code} ${l.account.name}` : "—"}
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </Card>
          {r.insights ? <Insights r={r} cur={cur} /> : null}
          {r.budgetCheck ? (
            <BudgetCheck check={r.budgetCheck} cur={cur} />
          ) : null}
          {r.overBudgetApproved ? (
            <div className="mb-4">
              <Alert tone="warning" title="Approved over budget">
                {r.decidedBy ?? "The approver"} approved it although it takes an
                account over its budget
                {r.decisionNote ? `: ${r.decisionNote}` : "."}
              </Alert>
            </div>
          ) : null}
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {r.status === "DRAFT" && r.can.edit ? (
              <Submit base={base} onDone={done} />
            ) : null}
            {r.can.decide ? (
              <Decide
                base={base}
                onDone={done}
                overBudget={!!r.budgetCheck?.overBudget}
              />
            ) : null}
            {r.status === "SUBMITTED" && !r.can.decide ? (
              <Card className="p-4">
                <p className="text-sm text-fg-muted">
                  Waiting for an approver. The person who asked cannot approve
                  their own requisition.
                </p>
              </Card>
            ) : null}
            {r.status !== "DRAFT" ? <Approvals r={r} /> : null}
            {r.can.buy ? (
              <RequestQuotes r={r} base={base} onDone={done} />
            ) : null}
            {r.can.buy ? <RecordQuote r={r} base={base} onDone={done} /> : null}
          </div>
          {r.quoteRequests.length ? (
            <Card className="mt-4 overflow-x-auto">
              <div className="p-4 pb-0">
                <CardHeader title="Quotes requested" />
              </div>
              <Table aria-label="Quotes requested">
                <thead>
                  <tr>
                    <Th>Vendor</Th>
                    <Th>Request</Th>
                    <Th>Quote</Th>
                  </tr>
                </thead>
                <tbody>
                  {r.quoteRequests.map((x) => (
                    <Tr key={x.vendorId}>
                      <Td>{x.vendorName}</Td>
                      <Td className="text-sm">
                        {x.emailedTo ? (
                          `Emailed to ${x.emailedTo}`
                        ) : (
                          <span className="text-warning">{x.emailError}</span>
                        )}
                      </Td>
                      <Td>
                        {x.quoted ? (
                          <Badge tone="positive">Received</Badge>
                        ) : (
                          <Badge>Waiting</Badge>
                        )}
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            </Card>
          ) : null}
          {r.quotes.length ? (
            <Comparison r={r} base={base} cur={cur} onDone={done} />
          ) : null}
          {r.can.cancel ? <Cancel base={base} onDone={done} /> : null}
        </>
      ) : null}
    </>
  );
}

function Submit({ base, onDone }: { base: string; onDone: Done }) {
  const m = useMutation({
    mutationFn: () =>
      api<RequisitionDetail>(`${base}/submit`, { method: "POST" }),
    onSuccess: onDone,
  });
  return (
    <Card className="p-4">
      <CardHeader
        title="Send for approval"
        description="This requisition is a draft."
      />
      <div className="mt-3">
        <Button onClick={() => m.mutate()} loading={m.isPending}>
          Send for approval
        </Button>
      </div>
      <div className="mt-3">
        <ErrorAlert title="Not sent" error={m.error} />
      </div>
    </Card>
  );
}

function Decide({
  base,
  onDone,
  overBudget,
}: {
  base: string;
  onDone: Done;
  overBudget: boolean;
}) {
  const [note, setNote] = useState("");
  const m = useMutation({
    mutationFn: (decision: "APPROVE" | "REJECT") =>
      api<RequisitionDetail>(`${base}/decide`, {
        method: "POST",
        body: { decision, note: note || null },
      }),
    onSuccess: onDone,
  });
  return (
    <Card className="p-4">
      <CardHeader
        title="Approve or reject"
        description={
          overBudget
            ? "This takes an account over its budget: say why it should still be bought before approving."
            : "Approving lets a buyer ask vendors for quotes and order. Say why when you reject it."
        }
      />
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <Field
          label={overBudget ? "Note (needed to approve over budget)" : "Note"}
        >
          {(p) => (
            <Input
              {...p}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={1000}
            />
          )}
        </Field>
        <Button
          onClick={() => m.mutate("APPROVE")}
          loading={m.isPending && m.variables === "APPROVE"}
        >
          Approve
        </Button>
        <Button
          variant="secondary"
          onClick={() => m.mutate("REJECT")}
          loading={m.isPending && m.variables === "REJECT"}
        >
          Reject
        </Button>
      </div>
      <div className="mt-3">
        <ErrorAlert title="Not decided" error={m.error} />
      </div>
    </Card>
  );
}

function RequestQuotes({
  r,
  base,
  onDone,
}: {
  r: RequisitionDetail;
  base: string;
  onDone: Done;
}) {
  const { orgId } = useOrg();
  const vendors = useQuery({
    queryKey: ["contacts", orgId, "vendors"],
    queryFn: () =>
      api<{ id: string; name: string; email?: string | null }[]>(
        `/v1/orgs/${orgId}/contacts?role=vendor`,
      ),
  });
  const asked = new Set(r.quoteRequests.map((x) => x.vendorId));
  const [picked, setPicked] = useState<string[]>([]);
  const [respondBy, setRespondBy] = useState(
    earlier(plusDays(today(), 7), r.neededBy),
  );
  const [message, setMessage] = useState("");
  const m = useMutation({
    mutationFn: () =>
      api<RequisitionDetail>(`${base}/quote-requests`, {
        method: "POST",
        body: { vendorIds: picked, respondBy, message: message || null },
      }),
    onSuccess: (x) => {
      setPicked([]);
      onDone(x);
    },
  });
  const open = (vendors.data ?? []).filter((v) => !asked.has(v.id));
  return (
    <Card className="p-4">
      <CardHeader
        title="Ask vendors for quotes"
        description="Vendors with an email address get the request by email; for the others, send it yourself."
      />
      <form
        className="mt-3 flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          m.mutate();
        }}
      >
        <fieldset
          className="flex max-h-48 flex-col gap-1 overflow-y-auto"
          aria-label="Vendors to ask"
        >
          {open.length ? (
            open.map((v) => (
              <label key={v.id} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={picked.includes(v.id)}
                  onChange={(e) =>
                    setPicked((p) =>
                      e.target.checked
                        ? [...p, v.id]
                        : p.filter((x) => x !== v.id),
                    )
                  }
                />{" "}
                {v.name}
              </label>
            ))
          ) : (
            <p className="text-sm text-fg-muted">
              Every vendor has been asked. Add vendors under Purchases →
              Vendors.
            </p>
          )}
        </fieldset>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <Field label="Reply by">
            {(p) => (
              <Input
                {...p}
                type="date"
                value={respondBy}
                min={today()}
                max={r.neededBy}
                onChange={(e) => setRespondBy(e.target.value)}
                required
              />
            )}
          </Field>
          <Field label="Message (optional)">
            {(p) => (
              <Input
                {...p}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                maxLength={2000}
              />
            )}
          </Field>
        </div>
        <ErrorAlert title="Not requested" error={m.error} />
        <div>
          <Button type="submit" loading={m.isPending} disabled={!picked.length}>
            Request quotes
          </Button>
        </div>
      </form>
    </Card>
  );
}

function RecordQuote({
  r,
  base,
  onDone,
}: {
  r: RequisitionDetail;
  base: string;
  onDone: Done;
}) {
  const { orgId } = useOrg();
  const vendors = useQuery({
    queryKey: ["contacts", orgId, "vendors"],
    queryFn: () =>
      api<{ id: string; name: string }[]>(
        `/v1/orgs/${orgId}/contacts?role=vendor`,
      ),
  });
  const quoted = new Set(r.quotes.map((x) => x.vendorId));
  const choices = (vendors.data ?? []).filter((v) => !quoted.has(v.id));
  const [vendorId, setVendorId] = useState("");
  const [f, setF] = useState({
    receivedOn: today(),
    validUntil: plusDays(today(), 30),
    leadTimeDays: "7",
    reference: "",
  });
  const [prices, setPrices] = useState<Record<string, string>>({});
  const vid = choices.some((v) => v.id === vendorId)
    ? vendorId
    : (choices[0]?.id ?? "");
  const m = useMutation({
    mutationFn: () =>
      api<RequisitionDetail>(`${base}/quotes`, {
        method: "POST",
        body: {
          vendorId: vid,
          receivedOn: f.receivedOn,
          validUntil: f.validUntil,
          leadTimeDays: Number.parseInt(f.leadTimeDays || "0", 10),
          reference: f.reference || null,
          lines: r.lines
            .map((l) => ({
              lineId: l.id,
              unitPrice: (prices[l.id] ?? "").replace(/,/g, "").trim(),
            }))
            .filter((l) => l.unitPrice),
        },
      }),
    onSuccess: (x) => {
      setPrices({});
      onDone(x);
    },
  });
  return (
    <Card className="p-4">
      <CardHeader
        title="Record a quote"
        description="Enter the unit price the vendor quoted for each line. Leave a line empty if they did not quote it."
      />
      {choices.length ? (
        <form
          className="mt-3 flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            m.mutate();
          }}
        >
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <Field label="Vendor">
              {(p) => (
                <Select
                  {...p}
                  value={vid}
                  onChange={(e) => setVendorId(e.target.value)}
                >
                  {choices.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="Quote reference (optional)">
              {(p) => (
                <Input
                  {...p}
                  value={f.reference}
                  onChange={(e) => setF({ ...f, reference: e.target.value })}
                  maxLength={60}
                />
              )}
            </Field>
            <Field label="Received on">
              {(p) => (
                <Input
                  {...p}
                  type="date"
                  value={f.receivedOn}
                  max={today()}
                  onChange={(e) => setF({ ...f, receivedOn: e.target.value })}
                  required
                />
              )}
            </Field>
            <Field label="Valid until">
              {(p) => (
                <Input
                  {...p}
                  type="date"
                  value={f.validUntil}
                  onChange={(e) => setF({ ...f, validUntil: e.target.value })}
                  required
                />
              )}
            </Field>
            <Field label="Delivery time (days)">
              {(p) => (
                <Input
                  {...p}
                  inputMode="numeric"
                  value={f.leadTimeDays}
                  onChange={(e) => setF({ ...f, leadTimeDays: e.target.value })}
                  required
                />
              )}
            </Field>
          </div>
          {r.lines.map((l) => (
            <Field key={l.id} label={`Unit price: ${l.description}`}>
              {(p) => (
                <Input
                  {...p}
                  inputMode="decimal"
                  value={prices[l.id] ?? ""}
                  onChange={(e) =>
                    setPrices((x) => ({ ...x, [l.id]: e.target.value }))
                  }
                />
              )}
            </Field>
          ))}
          <ErrorAlert title="Quote not recorded" error={m.error} />
          <div>
            <Button type="submit" loading={m.isPending} disabled={!vid}>
              Record quote
            </Button>
          </div>
        </form>
      ) : (
        <p className="mt-3 text-sm text-fg-muted">
          Every vendor has a quote recorded. Remove a quote to record it again.
        </p>
      )}
    </Card>
  );
}

function Comparison({
  r,
  base,
  cur,
  onDone,
}: {
  r: RequisitionDetail;
  base: string;
  cur: string;
  onDone: Done;
}) {
  const c = r.comparison;
  const [reason, setReason] = useState("");
  const award = useMutation({
    mutationFn: (quoteId: string) =>
      api<RequisitionDetail>(`${base}/award`, {
        method: "POST",
        body: { quoteId, reason: reason || null },
      }),
    onSuccess: onDone,
  });
  const remove = useMutation({
    mutationFn: (quoteId: string) =>
      api<RequisitionDetail>(`${base}/quotes/${quoteId}`, { method: "DELETE" }),
    onSuccess: onDone,
  });
  const byId = new Map(r.quotes.map((x) => [x.id, x]));
  const lineName = new Map(r.lines.map((l) => [l.id, l.description]));
  return (
    <Card className="mt-4 overflow-x-auto">
      <div className="p-4 pb-0">
        <CardHeader
          title="Quote comparison"
          description="Complete, valid quotes that arrive in time come first, then the lowest total, then the shortest delivery."
        />
      </div>
      {c.reasons.length ? (
        <div className="px-4 pt-3">
          <Alert
            tone={c.recommendedId ? "positive" : "warning"}
            title={
              c.recommendedId
                ? `Recommended: ${byId.get(c.recommendedId)?.vendorName}`
                : "No recommendation yet"
            }
          >
            <ul className="list-disc pl-5">
              {c.reasons.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </Alert>
        </div>
      ) : null}
      <Table aria-label="Quote comparison">
        <thead>
          <tr>
            <Th numeric>Rank</Th>
            <Th>Vendor</Th>
            <Th numeric>Total</Th>
            <Th numeric>Against estimate</Th>
            <Th numeric>Delivery</Th>
            <Th>Checks</Th>
            <Th>Action</Th>
          </tr>
        </thead>
        <tbody>
          {c.quotes.map((x) => (
            <Tr key={x.id}>
              <Td numeric className="num">
                {x.rank}
              </Td>
              <Td>
                {x.vendorName}{" "}
                {r.awardedQuoteId === x.id ? (
                  <Badge tone="positive">Awarded</Badge>
                ) : null}
              </Td>
              <Td numeric className="font-medium">
                <Money value={x.total} currency={cur} />
              </Td>
              <Td numeric className="num">
                {x.versusEstimatePercent != null
                  ? `${x.versusEstimatePercent}%`
                  : "—"}
              </Td>
              <Td numeric className="num">
                {x.leadTimeDays} days
              </Td>
              <Td className="text-sm">
                {!x.complete ? (
                  <span className="block text-warning">
                    Does not price{" "}
                    {x.missingLines.map((id) => lineName.get(id)).join(", ")}
                  </span>
                ) : null}
                {x.expired ? (
                  <span className="block text-warning">Expired</span>
                ) : null}
                {!x.onTime ? (
                  <span className="block text-warning">
                    Arrives after the date needed
                  </span>
                ) : null}
                {x.complete && !x.expired && x.onTime ? (
                  <span className="text-positive">
                    Complete, valid, in time
                  </span>
                ) : null}
              </Td>
              <Td className="whitespace-nowrap">
                {r.can.buy ? (
                  <>
                    <Button
                      size="sm"
                      variant={
                        c.recommendedId === x.id ? "primary" : "secondary"
                      }
                      onClick={() => award.mutate(x.id)}
                      loading={award.isPending && award.variables === x.id}
                      disabled={!x.complete || x.expired}
                    >
                      Award
                    </Button>{" "}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => remove.mutate(x.id)}
                    >
                      Remove
                    </Button>
                  </>
                ) : null}
              </Td>
            </Tr>
          ))}
        </tbody>
      </Table>
      {r.can.buy ? (
        <div className="border-t border-line p-4">
          <Field label="Reason, if you award a quote other than the recommended one">
            {(p) => (
              <Input
                {...p}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                maxLength={500}
              />
            )}
          </Field>
          <div className="mt-3">
            <ErrorAlert
              title="Not awarded"
              error={award.error ?? remove.error}
            />
          </div>
        </div>
      ) : null}
      {c.bestByLine.length ? (
        <p className="px-4 pb-4 text-xs text-fg-muted">
          Best price per line:{" "}
          {c.bestByLine
            .map(
              (b) =>
                `${lineName.get(b.lineId)} ${b.unitPrice} (${b.vendorName})`,
            )
            .join("; ")}
          .
        </p>
      ) : null}
    </Card>
  );
}

function Cancel({ base, onDone }: { base: string; onDone: Done }) {
  const [reason, setReason] = useState("");
  const m = useMutation({
    mutationFn: () =>
      api<RequisitionDetail>(`${base}/cancel`, {
        method: "POST",
        body: { reason },
      }),
    onSuccess: onDone,
  });
  return (
    <form
      className="mt-4 flex flex-wrap items-end gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        m.mutate();
      }}
    >
      <Field label="Cancel this requisition">
        {(p) => (
          <Input
            {...p}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Why it is no longer needed"
            maxLength={500}
            required
          />
        )}
      </Field>
      <Button type="submit" variant="ghost" loading={m.isPending}>
        Cancel requisition
      </Button>
      <div className="basis-full">
        <ErrorAlert title="Not cancelled" error={m.error} />
      </div>
    </form>
  );
}

function BudgetCheck({
  check,
  cur,
}: {
  check: RequisitionBudgetCheck;
  cur: string;
}) {
  const { orgId } = useOrg();
  return (
    <Card className="mb-4 overflow-x-auto">
      <div className="p-4 pb-0">
        <CardHeader
          title="Budget check"
          description={`Against the approved FY${check.fiscalYear} budget${check.budget ? ` (${check.budget.name})` : ""}, after what is posted, ordered and already approved.`}
        />
      </div>
      <div className="px-4 pt-3">
        <Alert
          tone={
            check.overBudget
              ? "warning"
              : check.lines.every((l) => l.state === "NO_BUDGET")
                ? "neutral"
                : "positive"
          }
          title={check.summary}
        >
          <Link
            className="text-accent underline"
            href={`/orgs/${orgId}/purchases/commitments?fiscalYear=${check.fiscalYear}`}
          >
            See every commitment for FY{check.fiscalYear}
          </Link>
        </Alert>
      </div>
      <Table aria-label="Budget check">
        <thead>
          <tr>
            <Th>Account</Th>
            <Th numeric>This requisition</Th>
            <Th numeric>Available before</Th>
            <Th numeric>Available after</Th>
            <Th>Budget</Th>
          </tr>
        </thead>
        <tbody>
          {check.lines.map((l) => (
            <Tr key={l.accountId}>
              <Td className="text-sm">
                {l.account ? `${l.account.code} ${l.account.name}` : "Account"}
              </Td>
              <Td numeric>
                <Money value={l.requested} currency={cur} />
              </Td>
              <Td numeric>
                {l.availableBefore !== null ? (
                  <Money value={l.availableBefore} currency={cur} />
                ) : (
                  "—"
                )}
              </Td>
              <Td numeric>
                {l.availableAfter !== null ? (
                  <Money value={l.availableAfter} currency={cur} />
                ) : (
                  "—"
                )}
              </Td>
              <Td>
                <Badge tone={BUDGET_STATE[l.state].tone}>
                  {BUDGET_STATE[l.state].label}
                </Badge>
                {l.overBy ? (
                  <span className="ml-2 text-sm text-negative">
                    by <Money value={l.overBy} currency={cur} />
                  </span>
                ) : null}
              </Td>
            </Tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}

function Approvals({ r }: { r: RequisitionDetail }) {
  const a = r.approval;
  return (
    <Card className="p-4">
      <CardHeader
        title="Approvals on this requisition"
        description={a.summary}
      />
      <ol
        className="mt-3 flex flex-col gap-2 text-sm"
        aria-label="Approvals given"
      >
        {Array.from({ length: a.needed }, (_, i) => {
          const g = a.given[i];
          const label =
            a.needed > 1
              ? i === 0
                ? "First approval"
                : `Second approval${a.seniorNeeded ? " (owner or admin)" : ""}`
              : `Approval${a.seniorNeeded ? " (owner or admin)" : ""}`;
          return (
            <li key={i} className="flex flex-wrap items-center gap-2">
              <Badge tone={g ? "positive" : "neutral"}>
                {g
                  ? "Given"
                  : r.status === "SUBMITTED"
                    ? "Waiting"
                    : "Not given"}
              </Badge>
              <span>
                {label}
                {g
                  ? `: ${g.name}, ${date(g.at.slice(0, 10))}${g.note ? `, "${g.note}"` : ""}`
                  : ""}
              </span>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

const KIND_LABEL = {
  REQUISITION: "Requisition",
  ORDER: "Purchase order",
  BILL: "Bill",
} as const;

function Insights({ r, cur }: { r: RequisitionDetail; cur: string }) {
  const { orgId } = useOrg();
  const i = r.insights as RequisitionInsights;
  const href = (m: RequisitionInsights["duplicates"]["matches"][number]) =>
    m.kind === "REQUISITION"
      ? `/orgs/${orgId}/purchases/requisitions/${m.id}`
      : m.kind === "ORDER"
        ? `/orgs/${orgId}/purchases/orders/${m.id}`
        : `/orgs/${orgId}/purchases/bills/${m.id}`;
  return (
    <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
      <Card className="overflow-x-auto">
        <div className="p-4 pb-0">
          <CardHeader
            title="Possible duplicates"
            description={i.duplicates.summary}
          />
        </div>
        {i.duplicates.matches.length ? (
          <Table aria-label="Possible duplicates">
            <thead>
              <tr>
                <Th>Line</Th>
                <Th>Already on</Th>
                <Th numeric>Quantity</Th>
                <Th numeric>Amount</Th>
              </tr>
            </thead>
            <tbody>
              {i.duplicates.matches.map((m) => (
                <Tr key={`${m.kind}-${m.id}-${m.line}-${m.description}`}>
                  <Td className="text-sm">{m.line}</Td>
                  <Td className="text-sm">
                    {KIND_LABEL[m.kind]}{" "}
                    <Link
                      className="text-accent hover:underline"
                      href={href(m)}
                    >
                      {m.reference}
                    </Link>
                    {m.vendor ? `, ${m.vendor}` : ""}, {date(m.date)}
                    <span className="block text-fg-muted">{m.description}</span>
                  </Td>
                  <Td numeric className="num">
                    {m.quantity}
                  </Td>
                  <Td numeric>
                    <Money value={m.amount} currency={cur} />
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        ) : null}
      </Card>
      <Card className="p-4">
        <CardHeader
          title="Suggested vendors"
          description="Vendors who billed these items in the last year, most items first, then the lowest last price. Worked out from your bills; ask them for quotes below."
        />
        {i.suggestedVendors.length ? (
          <ol
            className="mt-3 flex flex-col gap-3 text-sm"
            aria-label="Suggested vendors"
          >
            {i.suggestedVendors.map((s) => (
              <li key={s.vendorId}>
                <span className="font-medium">{s.vendorName}</span>
                <span className="block text-fg-muted">
                  {s.reasons.join(" · ")}
                </span>
                <span className="block">
                  {s.lastPrices.map((p) => (
                    <span key={p.lineId} className="mr-3">
                      {p.line}: <Money value={p.unitPrice} currency={cur} />
                    </span>
                  ))}
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-3 text-sm text-fg-muted">
            No vendor has billed anything like these items in the last year.
          </p>
        )}
      </Card>
    </div>
  );
}
