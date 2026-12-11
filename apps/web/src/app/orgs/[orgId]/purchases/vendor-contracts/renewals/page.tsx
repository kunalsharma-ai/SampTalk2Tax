"use client";
import { useQuery } from "@tanstack/react-query";
import {
  Badge,
  Card,
  CardHeader,
  EmptyState,
  Stat,
  Table,
  Td,
  Th,
  Tr,
} from "@talk2tax/ui";
import Link from "next/link";
import { ErrorAlert } from "@/components/budgets/error-alert";
import {
  daysWords,
  RENEWAL_LABEL,
  RENEWAL_TONE,
  type ContractRenewal,
} from "@/components/purchases/contract-renewal";
import { PageHeader } from "@/components/shell";
import { api } from "@/lib/api";
import { date } from "@/lib/format";
import { useOrg } from "@/lib/org";

interface Renewals {
  asOf: string;
  windowDays: number;
  summary: { due: number; lapsed: number; decided: number };
  items: {
    id: string;
    reference: string;
    title: string;
    vendor: { id: string; name: string };
    startDate: string;
    endDate: string;
    prices: number;
    spendCap: string | null;
    renewal: ContractRenewal;
  }[];
}

/** Vendor contracts due for a renewal decision, and those that ended without one (PROC-015/030). */
export default function ContractRenewalsPage() {
  const { org, orgId } = useOrg();
  const q = useQuery({
    queryKey: ["contract-renewals", orgId],
    queryFn: () =>
      api<Renewals>(`/v1/orgs/${orgId}/purchases/vendor-contracts/renewals`),
  });
  if (!org) return null;
  const r = q.data;
  return (
    <>
      <PageHeader
        title="Contract renewals"
        description="Vendor contracts ending in the next 60 days, and those that ended in the last 90 days with no renewal and no decision. Once a contract lapses, bills are no longer checked against agreed prices."
      />
      <ErrorAlert title="Could not load renewals" error={q.error} />
      {r ? (
        <>
          <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Stat
              label="Ended without renewal"
              value={String(r.summary.lapsed)}
              tone={r.summary.lapsed ? "negative" : "positive"}
              sub="Renew or record not renewing"
            />
            <Stat
              label="Renewal due"
              value={String(r.summary.due)}
              tone={r.summary.due ? "warning" : "positive"}
              sub={`Ending within ${r.windowDays} days`}
            />
            <Stat
              label="Decided"
              value={String(r.summary.decided)}
              sub="Renewed or not renewing, still running"
            />
          </div>
          <Card className="overflow-x-auto">
            <div className="p-4 pb-0">
              <CardHeader
                title="Contracts to decide"
                description="The Vendor contract renewal check in Alerts raises the same contracts."
              />
            </div>
            {r.items.length ? (
              <Table aria-label="Contract renewals">
                <thead>
                  <tr>
                    <Th>Contract</Th>
                    <Th>Vendor</Th>
                    <Th>Ends</Th>
                    <Th numeric>Prices</Th>
                    <Th>Renewal</Th>
                  </tr>
                </thead>
                <tbody>
                  {r.items.map((i) => (
                    <Tr key={i.id}>
                      <Td>
                        <Link
                          className="font-medium text-accent hover:underline"
                          href={`/orgs/${orgId}/purchases/vendor-contracts/${i.id}`}
                        >
                          {i.reference} {i.title}
                        </Link>
                      </Td>
                      <Td className="text-sm">{i.vendor.name}</Td>
                      <Td className="whitespace-nowrap text-sm">
                        {date(i.endDate)}{" "}
                        <span className="text-fg-muted">
                          ({daysWords(i.renewal.daysLeft)})
                        </span>
                      </Td>
                      <Td numeric className="num">
                        {i.prices}
                      </Td>
                      <Td>
                        <Badge tone={RENEWAL_TONE[i.renewal.state]}>
                          {RENEWAL_LABEL[i.renewal.state]}
                        </Badge>
                        {i.renewal.renewedBy ? (
                          <span className="ml-2 text-sm">
                            by {i.renewal.renewedBy.reference}
                          </span>
                        ) : null}
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            ) : (
              <EmptyState title="Nothing to decide">
                No vendor contract ends in the next {r.windowDays} days or
                lapsed in the last 90.
              </EmptyState>
            )}
          </Card>
        </>
      ) : null}
    </>
  );
}
