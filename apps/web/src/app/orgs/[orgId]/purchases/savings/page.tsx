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
import { ErrorAlert } from "@/components/budgets/error-alert";
import { Money } from "@/components/money";
import { PageHeader } from "@/components/shell";
import { api } from "@/lib/api";
import { date } from "@/lib/format";
import { useOrg } from "@/lib/org";

interface Item {
  key: string;
  description: string;
  account: { code: string; name: string };
  purchases: number;
  quantity: string;
  spend: string;
  vendors: {
    vendorId: string;
    vendorName: string;
    purchases: number;
    quantity: string;
    averageUnitPrice: string;
    lastUnitPrice: string;
    lastDate: string;
  }[];
  bestUnitPrice: string;
  bestVendor: string;
  saving: string;
  repeat: {
    everyDays: number;
    nextExpected: string;
    typicalQuantity: string;
    overdue: boolean;
  } | null;
}
interface Savings {
  currency: string;
  from: string;
  to: string;
  summary: {
    saving: string;
    itemsWithSaving: number;
    repeatItems: number;
    dueSoon: number;
  };
  savings: Item[];
  repeats: Item[];
}

/** Savings from lower vendor prices and expected repeat purchases, from the last year's bills (PROC-026/027). */
export default function ProcurementSavingsPage() {
  const { org, orgId } = useOrg();
  const q = useQuery({
    queryKey: ["procurement-savings", orgId],
    queryFn: () => api<Savings>(`/v1/orgs/${orgId}/procurement/savings`),
  });
  if (!org) return null;
  const s = q.data;
  const cur = org.functionalCurrency;
  return (
    <>
      <PageHeader
        title="Procurement savings"
        description="What the same items cost from different vendors over the last year, what buying each at the lowest price would have saved, and which items are bought regularly. Worked out from posted bills, before tax; quality and terms can differ between vendors."
      />
      <ErrorAlert title="Could not load savings" error={q.error} />
      {s ? (
        <>
          <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Stat
              label="Could have saved"
              value={<Money value={s.summary.saving} currency={cur} />}
              tone={s.summary.itemsWithSaving ? "accent" : "neutral"}
              sub={`${s.summary.itemsWithSaving} ${s.summary.itemsWithSaving === 1 ? "item" : "items"} bought from more than one vendor at different prices`}
            />
            <Stat
              label="Bought regularly"
              value={String(s.summary.repeatItems)}
              sub="Three or more purchases on different days"
            />
            <Stat
              label="Due in the next 30 days"
              value={String(s.summary.dueSoon)}
              tone={s.summary.dueSoon ? "warning" : "neutral"}
              sub="Including any already overdue"
            />
          </div>
          <Card className="mb-4 overflow-x-auto">
            <div className="p-4 pb-0">
              <CardHeader
                title="Price differences between vendors"
                description={`Bills from ${date(s.from)} to ${date(s.to)}. The saving is what was paid above the lowest unit price for the same item.`}
              />
            </div>
            {s.savings.length ? (
              <Table aria-label="Price differences between vendors">
                <thead>
                  <tr>
                    <Th>Item</Th>
                    <Th>Vendors, average unit price</Th>
                    <Th numeric>Spend</Th>
                    <Th numeric>Saving</Th>
                  </tr>
                </thead>
                <tbody>
                  {s.savings.map((i) => (
                    <Tr key={i.key}>
                      <Td className="text-sm">
                        <span className="font-medium">{i.description}</span>
                        <span className="block text-fg-muted">
                          {i.account.code} {i.account.name} · {i.purchases}{" "}
                          purchases, {i.quantity} units
                        </span>
                      </Td>
                      <Td className="text-sm">
                        {i.vendors.map((x) => (
                          <span key={x.vendorId} className="block">
                            {x.vendorName}:{" "}
                            <Money value={x.averageUnitPrice} currency={cur} />{" "}
                            ({x.purchases}×)
                            {x.vendorName === i.bestVendor ? (
                              <Badge tone="positive" className="ml-2">
                                Lowest
                              </Badge>
                            ) : null}
                          </span>
                        ))}
                      </Td>
                      <Td numeric>
                        <Money value={i.spend} currency={cur} />
                      </Td>
                      <Td numeric className="font-medium">
                        <Money value={i.saving} currency={cur} />
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            ) : (
              <EmptyState title="No price differences">
                No item was bought from more than one vendor at different prices
                in the last year.
              </EmptyState>
            )}
          </Card>
          <Card className="overflow-x-auto">
            <div className="p-4 pb-0">
              <CardHeader
                title="Expected repeat purchases"
                description="Items bought at least three times, with the usual gap between purchases and when the next one is due."
              />
            </div>
            {s.repeats.length ? (
              <Table aria-label="Expected repeat purchases">
                <thead>
                  <tr>
                    <Th>Item</Th>
                    <Th numeric>Every</Th>
                    <Th numeric>Usual quantity</Th>
                    <Th>Next expected</Th>
                    <Th>Lowest price</Th>
                  </tr>
                </thead>
                <tbody>
                  {s.repeats.map((i) => (
                    <Tr key={i.key}>
                      <Td className="text-sm">
                        {i.description}
                        <span className="block text-fg-muted">
                          {i.account.code} {i.account.name}
                        </span>
                      </Td>
                      <Td numeric className="num">
                        {i.repeat!.everyDays} days
                      </Td>
                      <Td numeric className="num">
                        {i.repeat!.typicalQuantity}
                      </Td>
                      <Td className="whitespace-nowrap text-sm">
                        {date(i.repeat!.nextExpected)}{" "}
                        {i.repeat!.overdue ? (
                          <Badge tone="warning">Overdue</Badge>
                        ) : null}
                      </Td>
                      <Td className="text-sm">
                        <Money value={i.bestUnitPrice} currency={cur} /> from{" "}
                        {i.bestVendor}
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            ) : (
              <EmptyState title="Nothing bought regularly">
                Items bought three or more times in the last year show here.
              </EmptyState>
            )}
          </Card>
        </>
      ) : null}
    </>
  );
}
