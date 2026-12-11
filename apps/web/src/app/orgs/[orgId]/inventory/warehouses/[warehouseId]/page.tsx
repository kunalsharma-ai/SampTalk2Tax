"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Badge,
  Button,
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
import { useParams } from "next/navigation";
import { ErrorAlert } from "@/components/budgets/error-alert";
import { Money } from "@/components/money";
import { PageHeader } from "@/components/shell";
import { api } from "@/lib/api";
import type { WarehouseDetail } from "@/lib/inventory";
import { useOrg } from "@/lib/org";

/** One warehouse with the items it holds (INV-004). */
export default function WarehousePage() {
  const { org, orgId } = useOrg();
  const { warehouseId } = useParams<{ warehouseId: string }>();
  const qc = useQueryClient();
  const key = ["warehouse", orgId, warehouseId];
  const q = useQuery({
    queryKey: key,
    queryFn: () =>
      api<WarehouseDetail>(
        `/v1/orgs/${orgId}/inventory/warehouses/${warehouseId}`,
      ),
  });
  const status = useMutation({
    mutationFn: (s: "ACTIVE" | "ARCHIVED") =>
      api<WarehouseDetail>(
        `/v1/orgs/${orgId}/inventory/warehouses/${warehouseId}`,
        { method: "PUT", body: { status: s } },
      ),
    onSuccess: async (w) => {
      qc.setQueryData(key, w);
      await qc.invalidateQueries({ queryKey: ["warehouses", orgId] });
    },
  });
  if (!org) return null;
  const w = q.data;
  const cur = org.functionalCurrency;
  return (
    <>
      <PageHeader
        title={w ? `${w.code} ${w.name}` : "Warehouse"}
        description={w?.address ?? undefined}
        actions={
          <>
            {w?.can.manage ? (
              <Button
                variant="ghost"
                loading={status.isPending}
                onClick={() =>
                  status.mutate(w.status === "ACTIVE" ? "ARCHIVED" : "ACTIVE")
                }
              >
                {w.status === "ACTIVE" ? "Archive" : "Restore"}
              </Button>
            ) : null}
            <Link href={`/orgs/${orgId}/inventory/warehouses`}>
              <Button variant="secondary">All warehouses</Button>
            </Link>
          </>
        }
      />
      <ErrorAlert title="Could not load the warehouse" error={q.error} />
      <ErrorAlert title="Not changed" error={status.error} />
      {w ? (
        <>
          <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Stat
              label="Stock value here"
              value={<Money value={w.value} currency={cur} />}
              tone="accent"
              sub="At each item's average cost"
            />
            <Stat
              label="Items held"
              value={String(w.items.length)}
              sub={
                w.status === "ARCHIVED" ? "Archived: no new stock" : "Active"
              }
            />
          </div>
          <Card className="overflow-x-auto">
            <div className="p-4 pb-0">
              <CardHeader title="Items held here" />
            </div>
            {w.items.length ? (
              <Table aria-label="Items held here">
                <thead>
                  <tr>
                    <Th>Item</Th>
                    <Th numeric>Quantity</Th>
                    <Th numeric>Value</Th>
                  </tr>
                </thead>
                <tbody>
                  {w.items.map((i) => (
                    <Tr key={i.itemId}>
                      <Td>
                        <Link
                          className="text-accent hover:underline"
                          href={`/orgs/${orgId}/inventory/${i.itemId}`}
                        >
                          {i.code} {i.name}
                        </Link>
                      </Td>
                      <Td numeric className="num">
                        {i.quantity} {i.unit}
                      </Td>
                      <Td numeric>
                        <Money value={i.value} currency={cur} />
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            ) : (
              <EmptyState title="Nothing held here">
                Record a receipt into this warehouse, or move stock here from an
                item&apos;s page.
              </EmptyState>
            )}
          </Card>
          {w.status === "ARCHIVED" ? (
            <p className="mt-3 text-sm text-fg-muted">
              <Badge>Archived</Badge> New stock cannot be recorded here until it
              is restored.
            </p>
          ) : null}
        </>
      ) : null}
    </>
  );
}
