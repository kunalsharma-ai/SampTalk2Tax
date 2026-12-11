"use client";
import { useQuery } from "@tanstack/react-query";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Field,
  Input,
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
import type { InventoryValuation } from "@/lib/inventory";
import { today } from "@/lib/loans";
import { useOrg } from "@/lib/org";

export default function StockValuationPage() {
  const { org, orgId } = useOrg();
  const [asOf, setAsOf] = useState(today());
  const q = useQuery({
    queryKey: ["stock-valuation", orgId, asOf],
    queryFn: () =>
      api<InventoryValuation>(
        `/v1/orgs/${orgId}/inventory/valuation?asOf=${asOf}`,
      ),
    enabled: /^\d{4}-\d{2}-\d{2}$/.test(asOf),
  });
  if (!org) return null;
  const cur = org.functionalCurrency;
  const v = q.data;
  const off = v?.accounts.filter((a) => !a.agrees) ?? [];
  return (
    <>
      <PageHeader
        title="Stock valuation"
        description="What the stock on hand was worth at a date, item by item at weighted average cost, set against the balance of each inventory account in the ledger."
        actions={
          <Link href={`/orgs/${orgId}/inventory`}>
            <Button variant="secondary">Stock items</Button>
          </Link>
        }
      />
      <Card className="mb-4 p-4">
        <Field label="Value stock at">
          {(p) => (
            <Input
              {...p}
              type="date"
              value={asOf}
              max={today()}
              onChange={(e) => setAsOf(e.target.value)}
              required
            />
          )}
        </Field>
      </Card>
      <ErrorAlert title="Could not value stock" error={q.error} />
      {v ? (
        <>
          <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Stat
              label="Stock value"
              value={<Money value={v.total} currency={cur} />}
              tone="accent"
              sub={`At ${date(v.asOf)}`}
            />
            <Stat
              label="Items"
              value={String(v.items.length)}
              sub={`${v.items.filter((i) => i.belowReorder).length} at or below reorder level`}
            />
            <Stat
              label="Ledger check"
              value={v.agrees ? "Agrees" : "Differs"}
              tone={v.agrees ? "positive" : "warning"}
              sub={
                v.agrees
                  ? "Stock value equals the inventory accounts"
                  : `${off.length} ${off.length === 1 ? "account differs" : "accounts differ"}`
              }
            />
          </div>
          {!v.agrees ? (
            <div className="mb-4">
              <Alert
                tone="warning"
                title="The ledger and the stock records differ"
              >
                Something other than stock movements was posted to an inventory
                account, such as a manual journal or a bill coded straight to
                inventory. Record it as a stock movement instead, or move it to
                the right account, so the books and the stock agree.
              </Alert>
            </div>
          ) : null}
          <Card className="mb-4 overflow-x-auto">
            <div className="p-4 pb-0">
              <CardHeader title="Inventory accounts against the ledger" />
            </div>
            <Table aria-label="Inventory accounts against the ledger">
              <thead>
                <tr>
                  <Th>Account</Th>
                  <Th numeric>Stock value</Th>
                  <Th numeric>Ledger balance</Th>
                  <Th numeric>Difference</Th>
                  <Th>Check</Th>
                </tr>
              </thead>
              <tbody>
                {v.accounts.map((a) => (
                  <Tr key={a.accountId}>
                    <Td>
                      <Link
                        className="text-accent hover:underline"
                        href={`/orgs/${orgId}/reports/general-ledger?accountId=${a.accountId}`}
                      >
                        {a.code} {a.name}
                      </Link>
                    </Td>
                    <Td numeric>
                      <Money value={a.stockValue} currency={cur} />
                      {a.workInProgress && !/^0(\.0+)?$/.test(a.workInProgress) ? (
                        <span className="block text-xs text-fg-faint">
                          incl. <Money value={a.workInProgress} currency={cur} /> work in progress
                        </span>
                      ) : null}
                    </Td>
                    <Td numeric>
                      <Money value={a.ledgerBalance} currency={cur} />
                    </Td>
                    <Td numeric className="font-medium">
                      <Money value={a.difference} currency={cur} />
                    </Td>
                    <Td>
                      {a.agrees ? (
                        <Badge tone="positive">Agrees</Badge>
                      ) : (
                        <Badge tone="warning">Differs</Badge>
                      )}
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </Card>
          <Card className="overflow-x-auto">
            <div className="p-4 pb-0">
              <CardHeader title="Stock by item" />
            </div>
            {v.items.length ? (
              <Table aria-label="Stock by item">
                <thead>
                  <tr>
                    <Th>Item</Th>
                    <Th numeric>On hand</Th>
                    <Th numeric>Average cost</Th>
                    <Th numeric>Value</Th>
                  </tr>
                </thead>
                <tbody>
                  {v.items.map((i) => (
                    <Tr key={i.id}>
                      <Td>
                        <Link
                          className="text-accent hover:underline"
                          href={`/orgs/${orgId}/inventory/${i.id}`}
                        >
                          {i.code} {i.name}
                        </Link>{" "}
                        {i.belowReorder ? (
                          <Badge tone="warning">Reorder</Badge>
                        ) : null}
                      </Td>
                      <Td numeric className="num">
                        {i.onHand}
                      </Td>
                      <Td numeric>
                        <Money value={i.averageCost} currency={cur} />
                      </Td>
                      <Td numeric className="font-medium">
                        <Money value={i.value} currency={cur} />
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            ) : (
              <EmptyState title="No stock at this date">
                Add stock items and record receipts to value stock here.
              </EmptyState>
            )}
          </Card>
        </>
      ) : null}
    </>
  );
}
