"use client";
import { useQuery } from "@tanstack/react-query";
import {
  Badge,
  Card,
  CardHeader,
  EmptyState,
  Select,
  Stat,
  Table,
  Td,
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
import {
  RETURN_REASON_LABEL,
  type PurchaseReturnList,
} from "@/lib/purchase-returns";

/** Goods sent back to vendors from purchase orders, and the credits they need (PROC-012). */
export default function PurchaseReturnsPage() {
  const { org, orgId } = useOrg();
  const [status, setStatus] = useState<"RECORDED" | "CANCELLED" | "ALL">(
    "RECORDED",
  );
  const q = useQuery({
    queryKey: ["purchase-returns", orgId, "list", status],
    queryFn: () =>
      api<PurchaseReturnList>(
        `/v1/orgs/${orgId}/purchases/returns?status=${status}`,
      ),
  });
  if (!org) return null;
  const d = q.data;
  const cur = org.functionalCurrency;
  return (
    <>
      <PageHeader
        title="Purchase returns"
        description="Goods sent back to vendors from what purchase orders received. Record a return on the purchase order; goods already billed get a draft vendor credit at the order price."
      />
      <ErrorAlert title="Could not load the returns" error={q.error} />
      {d ? (
        <>
          <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Stat
              label="Returns standing"
              value={String(d.totals.count)}
              sub="Not cancelled"
            />
            <Stat
              label="Value returned"
              value={<Money value={d.totals.value} currency={cur} />}
              sub="At order prices, tax included"
            />
            <Stat
              label="Credits to post"
              value={String(
                d.totals.creditsInDraft + d.totals.billedWithoutCredit,
              )}
              tone={
                d.totals.creditsInDraft + d.totals.billedWithoutCredit
                  ? "warning"
                  : "neutral"
              }
              sub={`${d.totals.creditsInDraft} draft vendor ${d.totals.creditsInDraft === 1 ? "credit" : "credits"}; ${d.totals.billedWithoutCredit} billed without one`}
            />
          </div>
          <Card className="overflow-x-auto">
            <CardHeader
              title="Returns"
              description="Newest first."
              actions={
                <label className="flex items-center gap-2 text-sm text-fg-muted">
                  Show
                  <Select
                    aria-label="Show returns"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as typeof status)}
                  >
                    <option value="RECORDED">Standing</option>
                    <option value="CANCELLED">Cancelled</option>
                    <option value="ALL">All</option>
                  </Select>
                </label>
              }
            />
            {d.returns.length ? (
              <Table aria-label="Purchase returns">
                <thead>
                  <tr>
                    <Th>Return</Th>
                    <Th>Date</Th>
                    <Th>Vendor</Th>
                    <Th>Order</Th>
                    <Th>Why</Th>
                    <Th numeric>Value</Th>
                    <Th>Vendor credit</Th>
                  </tr>
                </thead>
                <tbody>
                  {d.returns.map((r) => (
                    <Tr key={r.id}>
                      <Td className="font-medium">
                        {r.reference}
                        {r.status === "CANCELLED" ? (
                          <Badge tone="negative" className="ml-2">
                            Cancelled
                          </Badge>
                        ) : null}
                      </Td>
                      <Td>{date(r.returnDate)}</Td>
                      <Td>{r.vendor.name ?? "—"}</Td>
                      <Td>
                        <Link
                          className="text-accent hover:underline"
                          href={`/orgs/${orgId}/purchases/orders/${r.order.id}`}
                        >
                          {r.order.reference ?? "Order"}
                        </Link>
                      </Td>
                      <Td>
                        {RETURN_REASON_LABEL[r.reason]}
                        {r.note ? (
                          <span className="block text-xs text-fg-muted">
                            {r.note}
                          </span>
                        ) : null}
                      </Td>
                      <Td numeric>
                        <Money value={r.value} currency={r.currency} />
                      </Td>
                      <Td>
                        {r.vendorCredit ? (
                          <Link
                            className="text-accent hover:underline"
                            href={`/orgs/${orgId}/purchases/bills/${r.vendorCredit.id}`}
                          >
                            {r.vendorCredit.number ?? "Draft vendor credit"}
                          </Link>
                        ) : r.credited ? (
                          <Badge tone="warning">Billed; no credit</Badge>
                        ) : (
                          <span className="text-sm text-fg-muted">
                            None needed
                          </span>
                        )}
                        {r.vendorCredit?.status === "DRAFT" ? (
                          <Badge tone="warning" className="ml-2">
                            To post
                          </Badge>
                        ) : null}
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            ) : (
              <EmptyState title="No returns">
                Goods sent back to a vendor are recorded on the purchase order
                they came on.
              </EmptyState>
            )}
          </Card>
        </>
      ) : null}
    </>
  );
}
