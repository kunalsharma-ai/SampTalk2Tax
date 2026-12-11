"use client";
import { useQuery } from "@tanstack/react-query";
import {
  Alert,
  Badge,
  Card,
  CardHeader,
  EmptyState,
  Field,
  Select,
  Stat,
  Table,
  Td,
  Th,
  Tr,
} from "@talk2tax/ui";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { ErrorAlert } from "@/components/budgets/error-alert";
import { Money } from "@/components/money";
import { PageHeader } from "@/components/shell";
import { api } from "@/lib/api";
import { date } from "@/lib/format";
import { useOrg } from "@/lib/org";
import { BUDGET_STATE, type Commitments } from "@/lib/requisitions";

export default function CommitmentsPage() {
  return (
    <Suspense fallback={<p className="text-sm text-fg-muted">Loading…</p>}>
      <CommitmentsView />
    </Suspense>
  );
}

function CommitmentsView() {
  const { org, orgId } = useOrg();
  const router = useRouter();
  const params = useSearchParams();
  const year = params.get("fiscalYear");
  const q = useQuery({
    queryKey: ["commitments", orgId, year],
    queryFn: () =>
      api<Commitments>(
        `/v1/orgs/${orgId}/procurement/commitments${year ? `?fiscalYear=${year}` : ""}`,
      ),
  });
  if (!org) return null;
  const c = q.data;
  const cur = org.functionalCurrency;
  return (
    <>
      <PageHeader
        title="Purchase commitments"
        description="Money promised before it is spent: issued purchase orders not yet billed and approved requisitions not yet ordered, against the approved budget for the year."
        actions={
          c ? (
            <Field label="Fiscal year">
              {(p) => (
                <Select
                  {...p}
                  value={String(c.fiscalYear)}
                  onChange={(e) =>
                    router.replace(
                      `/orgs/${orgId}/purchases/commitments?fiscalYear=${e.target.value}`,
                    )
                  }
                >
                  {c.years.map((y) => (
                    <option key={y} value={y}>
                      FY{y}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          ) : null
        }
      />
      <ErrorAlert title="Could not load commitments" error={q.error} />
      {c ? (
        <>
          {!c.budget ? (
            <div className="mb-4">
              <Alert
                tone="warning"
                title={`No approved budget for FY${c.fiscalYear}`}
              >
                Commitments are listed, but nothing is checked against a budget
                until one is approved under{" "}
                <Link
                  className="text-accent underline"
                  href={`/orgs/${orgId}/planning/budgets`}
                >
                  Planning, Budgets
                </Link>
                .
              </Alert>
            </div>
          ) : null}
          <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Stat
              label="Committed"
              value={<Money value={c.totals.committed} currency={cur} />}
              sub={`FY${c.fiscalYear}, ${date(c.from)} to ${date(c.to)}`}
              tone="accent"
            />
            <Stat
              label="On purchase orders"
              value={<Money value={c.totals.ordered} currency={cur} />}
              sub="Issued, still to bill, before tax"
            />
            <Stat
              label="Over or nearly over"
              value={`${c.totals.over} / ${c.totals.near}`}
              tone={
                c.totals.over
                  ? "negative"
                  : c.totals.near
                    ? "warning"
                    : "positive"
              }
              sub="Accounts over budget / nearly spent (90% or more)"
            />
          </div>
          <Card className="mb-4 overflow-x-auto">
            <div className="p-4 pb-0">
              <CardHeader
                title="Budget left by account"
                description={
                  c.budget
                    ? `Approved budget: ${c.budget.name} (version ${c.budget.version}).`
                    : undefined
                }
              />
            </div>
            {c.accounts.length ? (
              <Table aria-label="Budget left by account">
                <thead>
                  <tr>
                    <Th>Account</Th>
                    <Th numeric>Budget</Th>
                    <Th numeric>Posted</Th>
                    <Th numeric>Ordered</Th>
                    <Th numeric>Requisitioned</Th>
                    <Th numeric>Available</Th>
                    <Th numeric>Used</Th>
                    <Th>State</Th>
                  </tr>
                </thead>
                <tbody>
                  {c.accounts.map((a) => (
                    <Tr key={a.accountId}>
                      <Td className="text-sm">
                        {a.account.code} {a.account.name}
                      </Td>
                      <Td numeric>
                        {a.budget !== null ? (
                          <Money value={a.budget} currency={cur} />
                        ) : (
                          "—"
                        )}
                      </Td>
                      <Td numeric>
                        <Money value={a.actual} currency={cur} />
                      </Td>
                      <Td numeric>
                        <Money value={a.ordered} currency={cur} />
                      </Td>
                      <Td numeric>
                        <Money value={a.requisitioned} currency={cur} />
                      </Td>
                      <Td numeric className="font-medium">
                        {a.available !== null ? (
                          <Money value={a.available} currency={cur} />
                        ) : (
                          "—"
                        )}
                      </Td>
                      <Td numeric className="num">
                        {a.usedPercent !== null ? `${a.usedPercent}%` : "—"}
                      </Td>
                      <Td>
                        <Badge tone={BUDGET_STATE[a.state].tone}>
                          {BUDGET_STATE[a.state].label}
                        </Badge>
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            ) : (
              <EmptyState title="Nothing budgeted or committed">
                Approve a budget, issue purchase orders or approve requisitions
                to see them here.
              </EmptyState>
            )}
          </Card>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <Card className="overflow-x-auto">
              <div className="p-4 pb-0">
                <CardHeader
                  title="Still to bill on orders"
                  description="What is still to bill on issued orders, by account, before tax. Counted in the year of the expected delivery."
                />
              </div>
              {c.orders.length ? (
                <Table aria-label="Committed on purchase orders">
                  <thead>
                    <tr>
                      <Th>Order</Th>
                      <Th>Vendor</Th>
                      <Th>Account</Th>
                      <Th numeric>Still to bill</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {c.orders.map((o) => (
                      <Tr key={`${o.orderId}-${o.accountId}`}>
                        <Td>
                          <Link
                            className="text-accent hover:underline"
                            href={`/orgs/${orgId}/purchases/orders/${o.orderId}`}
                          >
                            {o.reference}
                          </Link>
                        </Td>
                        <Td className="text-sm">{o.vendor}</Td>
                        <Td className="text-sm">{o.account.code}</Td>
                        <Td numeric>
                          <Money value={o.amount} currency={cur} />
                        </Td>
                      </Tr>
                    ))}
                  </tbody>
                </Table>
              ) : (
                <p className="p-4 text-sm text-fg-muted">
                  No issued order has anything left to bill this year.
                </p>
              )}
            </Card>
            <Card className="overflow-x-auto">
              <div className="p-4 pb-0">
                <CardHeader
                  title="Approved requisitions"
                  description="Approved but not yet ordered, at their estimate. Counted in the year they are needed."
                />
              </div>
              {c.requisitions.length ? (
                <Table aria-label="Committed on requisitions">
                  <thead>
                    <tr>
                      <Th>Requisition</Th>
                      <Th>Needed by</Th>
                      <Th>Account</Th>
                      <Th numeric>Estimate</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {c.requisitions.map((r) => (
                      <Tr key={`${r.requisitionId}-${r.accountId}`}>
                        <Td>
                          <Link
                            className="text-accent hover:underline"
                            href={`/orgs/${orgId}/purchases/requisitions/${r.requisitionId}`}
                          >
                            {r.number} {r.title}
                          </Link>
                        </Td>
                        <Td className="whitespace-nowrap text-sm">
                          {date(r.date)}
                        </Td>
                        <Td className="text-sm">{r.account.code}</Td>
                        <Td numeric>
                          <Money value={r.amount} currency={cur} />
                        </Td>
                      </Tr>
                    ))}
                  </tbody>
                </Table>
              ) : (
                <p className="p-4 text-sm text-fg-muted">
                  No approved requisition is waiting to be ordered this year.
                </p>
              )}
            </Card>
          </div>
        </>
      ) : null}
    </>
  );
}
