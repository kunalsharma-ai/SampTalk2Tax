"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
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
import { date, today } from "@/lib/format";
import type { ProjectPurchasing } from "@/lib/job-costing";
import { useOrg } from "@/lib/org";
import type { PurchaseOrderList } from "@/lib/purchase-orders";

const monthName = (m: string) =>
  new Date(`${m}-01T00:00:00Z`).toLocaleDateString("en-IN", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

/** Purchase orders, vendor bills and payments, contractors, cash flow and closure of a project (PROJ-005, 006, 011, 012, 019). */
export default function ProjectPurchasingPage() {
  const { org, orgId } = useOrg();
  const { sheetId } = useParams<{ sheetId: string }>();
  const base = `/v1/orgs/${orgId}/job-costing/sheets/${sheetId}/purchasing`;
  const key = ["project-purchasing", orgId, sheetId];
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: key,
    queryFn: () => api<ProjectPurchasing>(base),
  });
  const set = (r: ProjectPurchasing) => {
    qc.setQueryData(key, r);
    void qc.invalidateQueries({ queryKey: ["job-cost-sheet", orgId, sheetId] });
    void qc.invalidateQueries({
      queryKey: ["project-finance", orgId, sheetId],
    });
  };
  if (!org) return null;
  const cur = org.functionalCurrency;
  const p = q.data;
  return (
    <>
      <PageHeader
        title={
          p
            ? `${p.project.code} ${p.project.name}: purchasing, cash and closure`
            : "Purchasing, cash and closure"
        }
        description="Purchase orders bought for the project, vendor bills and payments for its share, contractors, the project's cash in and out by month, and closing the project once nothing is left undone."
        actions={
          <>
            <Link href={`/orgs/${orgId}/job-costing/${sheetId}`}>
              <Button variant="secondary">Cost sheet</Button>
            </Link>
            <Link href={`/orgs/${orgId}/job-costing/${sheetId}/finance`}>
              <Button variant="secondary">Time and billing</Button>
            </Link>
          </>
        }
      />
      <ErrorAlert title="Could not load the project" error={q.error} />
      {p ? (
        <>
          {p.status === "CLOSED" ? (
            <div className="mb-4">
              <Alert tone="neutral" title="This project is closed">
                Reopen it below to link orders or record more work.
              </Alert>
            </div>
          ) : null}
          <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat
              label="Committed on orders"
              value={<Money value={p.committed} currency={cur} />}
              sub="Still to be billed on linked purchase orders"
            />
            <Stat
              label="Paid to vendors"
              value={<Money value={p.cashFlow.paid} currency={cur} />}
            />
            <Stat
              label="Received from the customer"
              value={<Money value={p.cashFlow.received} currency={cur} />}
            />
            <Stat
              label="Project cash position"
              value={<Money value={p.cashFlow.position} currency={cur} />}
              tone={
                p.cashFlow.position.startsWith("-") ? "negative" : "positive"
              }
              sub={
                p.cashFlow.lowestMonth ? (
                  <>
                    Lowest <Money value={p.cashFlow.lowest} currency={cur} /> in{" "}
                    {monthName(p.cashFlow.lowestMonth)}
                  </>
                ) : undefined
              }
            />
          </div>
          <Orders p={p} base={base} orgId={orgId} cur={cur} onDone={set} />
          <Bills p={p} orgId={orgId} cur={cur} />
          <Contractors p={p} cur={cur} orgId={orgId} />
          <CashFlow p={p} cur={cur} />
          <Closure p={p} base={base} cur={cur} onDone={set} />
        </>
      ) : null}
    </>
  );
}

type Props = {
  p: ProjectPurchasing;
  base: string;
  orgId: string;
  cur: string;
  onDone: (r: ProjectPurchasing) => void;
};

function Orders({ p, base, orgId, cur, onDone }: Props) {
  const [orderId, setOrderId] = useState("");
  const open = p.status === "OPEN";
  const list = useQuery({
    queryKey: ["purchase-orders", orgId, "open"],
    queryFn: () =>
      api<PurchaseOrderList>(`/v1/orgs/${orgId}/purchases/orders?view=open`),
    enabled: p.can.manage && open,
  });
  const linked = new Set(p.purchaseOrders.map((o) => o.id));
  const choices = (list.data?.orders ?? []).filter((o) => !linked.has(o.id));
  const link = useMutation({
    mutationFn: () =>
      api<ProjectPurchasing>(`${base}/orders`, {
        method: "POST",
        body: { purchaseOrderId: orderId },
      }),
    onSuccess: (r) => {
      onDone(r);
      setOrderId("");
    },
  });
  const unlink = useMutation({
    mutationFn: (id: string) =>
      api<ProjectPurchasing>(`${base}/orders/${id}`, { method: "DELETE" }),
    onSuccess: onDone,
  });
  return (
    <Card className="mb-4 overflow-x-auto p-4">
      <CardHeader title="Purchase orders for the project" />
      {p.purchaseOrders.length ? (
        <Table aria-label="Purchase orders for the project">
          <thead>
            <tr>
              <Th>Order</Th>
              <Th>Vendor</Th>
              <Th>Expected</Th>
              <Th numeric>Total</Th>
              <Th numeric>Still to bill</Th>
              <Th>
                <span className="sr-only">Actions</span>
              </Th>
            </tr>
          </thead>
          <tbody>
            {p.purchaseOrders.map((o) => (
              <Tr key={o.id}>
                <Td>
                  <Link
                    className="text-accent hover:underline"
                    href={`/orgs/${orgId}/purchases/orders/${o.id}`}
                  >
                    {o.reference}
                  </Link>
                </Td>
                <Td>{o.vendor?.name ?? ""}</Td>
                <Td className="whitespace-nowrap">
                  {o.expectedDate ? date(o.expectedDate) : ""}
                </Td>
                <Td numeric>
                  <Money value={o.total} currency={o.currency} />
                </Td>
                <Td numeric>
                  <Money value={o.toBill} currency={o.currency} />
                  {o.currency !== cur ? (
                    <span className="block text-xs text-fg-faint">
                      Not in the cash flow ({o.currency})
                    </span>
                  ) : null}
                </Td>
                <Td>
                  {p.can.manage && open ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => unlink.mutate(o.id)}
                      aria-label={`Unlink ${o.reference}`}
                    >
                      Unlink
                    </Button>
                  ) : null}
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      ) : (
        <p className="mt-2 text-sm text-fg-muted">
          No purchase orders linked. Link the orders placed for this project to
          see what is committed.
        </p>
      )}
      {p.untaggedBills.length ? (
        <div className="mt-3">
          <Alert tone="warning" title="Bills not tagged with the project">
            {p.untaggedBills
              .map((b) => `${b.number ?? "A draft bill"} from ${b.order}`)
              .join(", ")}{" "}
            {p.untaggedBills.length === 1 ? "does" : "do"} not carry the project
            on any line, so {p.untaggedBills.length === 1 ? "its" : "their"}{" "}
            cost is missing from the project. Tag the lines with the project.
          </Alert>
        </div>
      ) : null}
      {p.can.manage && open ? (
        <form
          aria-label="Link a purchase order"
          className="mt-3 flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            link.mutate();
          }}
        >
          <div className="min-w-64">
            <Field label="Purchase order">
              {(f) => (
                <Select
                  {...f}
                  value={orderId}
                  onChange={(e) => setOrderId(e.target.value)}
                  required
                >
                  <option value="">Choose an open order</option>
                  {choices.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.reference} {o.contact?.name ?? ""}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </div>
          <Button
            type="submit"
            variant="secondary"
            loading={link.isPending}
            disabled={!orderId}
          >
            Link order
          </Button>
        </form>
      ) : null}
      <ErrorAlert title="Not linked" error={link.error} />
      <ErrorAlert title="Not unlinked" error={unlink.error} />
    </Card>
  );
}

function Bills({
  p,
  orgId,
  cur,
}: {
  p: ProjectPurchasing;
  orgId: string;
  cur: string;
}) {
  return (
    <Card className="mb-4 overflow-x-auto p-4">
      <CardHeader title="Bills on the project" />
      {p.bills.length ? (
        <Table aria-label="Bills on the project">
          <thead>
            <tr>
              <Th>Bill</Th>
              <Th>Vendor</Th>
              <Th>Due</Th>
              <Th numeric>For the project</Th>
              <Th numeric>Paid</Th>
              <Th numeric>Outstanding</Th>
            </tr>
          </thead>
          <tbody>
            {p.bills.map((b) => (
              <Tr key={b.id}>
                <Td>
                  <Link
                    className="text-accent hover:underline"
                    href={`/orgs/${orgId}/purchases/bills/${b.id}`}
                  >
                    {b.number ?? "Bill"}
                  </Link>
                  {b.vendorInvoice ? (
                    <span className="block text-xs text-fg-faint">
                      {b.vendorInvoice}
                    </span>
                  ) : null}
                </Td>
                <Td>{b.vendor.name}</Td>
                <Td className="whitespace-nowrap">
                  {date(b.dueDate)}{" "}
                  {b.overdue ? <Badge tone="warning">Overdue</Badge> : null}
                </Td>
                <Td numeric>
                  <Money value={b.projectAmount} currency={cur} />
                  {b.sharePercent !== "100.0" ? (
                    <span className="block text-xs text-fg-faint">
                      {b.sharePercent}% of the bill
                    </span>
                  ) : null}
                </Td>
                <Td numeric>
                  <Money value={b.paid} currency={cur} />
                </Td>
                <Td numeric>
                  <Money value={b.outstanding} currency={cur} />
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      ) : (
        <EmptyState title="No bills on the project yet">
          Tag bill lines with the project and they show here with what has been
          paid.
        </EmptyState>
      )}
      {p.vendorPayments.length ? (
        <>
          <h3 className="mb-2 mt-4 text-sm font-semibold text-fg">
            Vendor payments
          </h3>
          <Table aria-label="Vendor payments for the project">
            <thead>
              <tr>
                <Th>Date</Th>
                <Th>Vendor</Th>
                <Th>Against</Th>
                <Th numeric>For the project</Th>
              </tr>
            </thead>
            <tbody>
              {p.vendorPayments.map((v, i) => (
                <Tr key={`${v.paymentId}${v.billId}${i}`}>
                  <Td className="whitespace-nowrap">{date(v.date)}</Td>
                  <Td>{v.vendor}</Td>
                  <Td>
                    <Link
                      className="text-accent hover:underline"
                      href={`/orgs/${orgId}/purchases/payments/${v.paymentId}`}
                    >
                      {v.billNumber ?? "Bill"}
                    </Link>
                  </Td>
                  <Td numeric>
                    <Money value={v.amount} currency={cur} />
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        </>
      ) : null}
    </Card>
  );
}

function Contractors({
  p,
  cur,
  orgId,
}: {
  p: ProjectPurchasing;
  cur: string;
  orgId: string;
}) {
  return (
    <Card className="mb-4 overflow-x-auto p-4">
      <CardHeader title="Contractor costs" />
      {p.contractors.length ? (
        <Table aria-label="Contractor costs">
          <thead>
            <tr>
              <Th>Contractor</Th>
              <Th numeric>Bills</Th>
              <Th numeric>Billed</Th>
              <Th numeric>Paid</Th>
              <Th numeric>Outstanding</Th>
            </tr>
          </thead>
          <tbody>
            {p.contractors.map((c) => (
              <Tr key={c.vendorId}>
                <Td>
                  <Link
                    className="text-accent hover:underline"
                    href={`/orgs/${orgId}/purchases/vendors/${c.vendorId}`}
                  >
                    {c.vendorName}
                  </Link>
                </Td>
                <Td numeric className="num">
                  {c.bills}
                </Td>
                <Td numeric>
                  <Money value={c.amount} currency={cur} />
                </Td>
                <Td numeric>
                  <Money value={c.paid} currency={cur} />
                </Td>
                <Td numeric>
                  <Money value={c.outstanding} currency={cur} />
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      ) : (
        <p className="mt-2 text-sm text-fg-muted">
          {p.subcontractAccounts
            ? "No subcontracted work billed to the project yet."
            : "Contractors show here once the cost sheet puts an account in the subcontractors category (revise the budget on the cost sheet)."}
        </p>
      )}
    </Card>
  );
}

function CashFlow({ p, cur }: { p: ProjectPurchasing; cur: string }) {
  const now = today().slice(0, 7);
  return (
    <Card className="mb-4 overflow-x-auto p-4">
      <CardHeader title="Project cash flow" />
      <p className="mt-2 text-sm text-fg-muted">
        Cash received and paid for the project, then what is expected: unpaid
        invoices and bills by their due date, milestones and billable time not
        yet invoiced, and orders still to be billed. Late amounts count in this
        month.
      </p>
      <Table aria-label="Project cash flow">
        <thead>
          <tr>
            <Th>Month</Th>
            <Th numeric>Received</Th>
            <Th numeric>Paid</Th>
            <Th numeric>Expected in</Th>
            <Th numeric>Expected out</Th>
            <Th numeric>Net</Th>
            <Th numeric>Position</Th>
          </tr>
        </thead>
        <tbody>
          {p.cashFlow.months.map((m) => (
            <Tr key={m.month}>
              <Td className="whitespace-nowrap">
                {monthName(m.month)}{" "}
                {m.month === now ? (
                  <Badge tone="accent">This month</Badge>
                ) : null}
              </Td>
              <Td numeric>
                <Money value={m.received} currency={cur} />
              </Td>
              <Td numeric>
                <Money value={m.paid} currency={cur} />
              </Td>
              <Td numeric>
                <Money value={m.expectedIn} currency={cur} />
              </Td>
              <Td numeric>
                <Money value={m.expectedOut} currency={cur} />
              </Td>
              <Td numeric>
                <Money value={m.net} currency={cur} />
              </Td>
              <Td numeric>
                <Money value={m.cumulative} currency={cur} />
              </Td>
            </Tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}

function Closure({ p, base, cur, onDone }: Omit<Props, "orgId">) {
  const [d, setD] = useState(today());
  const [note, setNote] = useState("");
  const blocking = p.closure.checks.filter((c) => c.blocking);
  const close = useMutation({
    mutationFn: () =>
      api<ProjectPurchasing>(`${base}/close`, {
        method: "POST",
        body: { date: d, note: note || null },
      }),
    onSuccess: (r) => {
      onDone(r);
      setNote("");
    },
  });
  const reopen = useMutation({
    mutationFn: () =>
      api<ProjectPurchasing>(`${base}/reopen`, { method: "POST" }),
    onSuccess: onDone,
  });
  const last = p.closure.history.at(-1);
  return (
    <Card className="mb-4 p-4">
      <CardHeader title="Project closure" />
      {p.status === "OPEN" ? (
        <>
          {p.closure.checks.length ? (
            <ul
              className="mt-3 flex flex-col gap-2 text-sm"
              aria-label="What is left"
            >
              {p.closure.checks.map((c) => (
                <li
                  key={c.key}
                  className="flex flex-wrap items-center justify-between gap-2"
                >
                  <span>
                    <Badge tone={c.blocking ? "warning" : "neutral"}>
                      {c.blocking ? "Settle first" : "For information"}
                    </Badge>{" "}
                    {c.detail}
                  </span>
                  <Money value={c.amount} currency={cur} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-positive">
              Nothing is left: the project can be closed.
            </p>
          )}
          {p.can.manage ? (
            <form
              aria-label="Close the project"
              className="mt-4 grid grid-cols-1 items-end gap-3 md:grid-cols-4"
              onSubmit={(e) => {
                e.preventDefault();
                close.mutate();
              }}
            >
              <Field label="Closed on">
                {(f) => (
                  <Input
                    {...f}
                    type="date"
                    value={d}
                    max={today()}
                    onChange={(e) => setD(e.target.value)}
                    required
                  />
                )}
              </Field>
              <div className="md:col-span-2">
                <Field
                  label={
                    blocking.length
                      ? "Why it closes with work left"
                      : "Note (optional)"
                  }
                  hint={
                    blocking.length
                      ? "Needed while anything above says settle first"
                      : undefined
                  }
                >
                  {(f) => (
                    <Input
                      {...f}
                      value={note}
                      maxLength={500}
                      onChange={(e) => setNote(e.target.value)}
                    />
                  )}
                </Field>
              </div>
              <Button type="submit" loading={close.isPending}>
                Close the project
              </Button>
            </form>
          ) : null}
          <ErrorAlert title="Not closed" error={close.error} />
        </>
      ) : last ? (
        <div className="mt-3 flex flex-col gap-3 text-sm">
          <p>
            Closed on {date(last.closedOn)}.{last.note ? ` ${last.note}` : ""}
          </p>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat
              label="Cost at closing"
              value={<Money value={last.snapshot.cost} currency={cur} />}
            />
            <Stat
              label="Revenue at closing"
              value={<Money value={last.snapshot.revenue} currency={cur} />}
            />
            <Stat
              label="Margin at closing"
              value={<Money value={last.snapshot.margin} currency={cur} />}
            />
            <Stat
              label="Cash at closing"
              value={
                <Money value={last.snapshot.cashPosition} currency={cur} />
              }
            />
          </div>
          {p.can.manage ? (
            <div>
              <Button
                variant="secondary"
                loading={reopen.isPending}
                onClick={() => reopen.mutate()}
              >
                Reopen the project
              </Button>
            </div>
          ) : null}
          <ErrorAlert title="Not reopened" error={reopen.error} />
        </div>
      ) : null}
    </Card>
  );
}
