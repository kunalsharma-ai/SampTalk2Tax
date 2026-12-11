"use client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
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
import { useWarehouses } from "@/components/inventory/warehouse-stock";
import { Money } from "@/components/money";
import { PageHeader } from "@/components/shell";
import { api } from "@/lib/api";
import { useOrg } from "@/lib/org";

/** Warehouses and the stock each holds (INV-004). */
export default function WarehousesPage() {
  const { org, orgId } = useOrg();
  const q = useWarehouses(orgId);
  if (!org) return null;
  const d = q.data;
  const cur = org.functionalCurrency;
  return (
    <>
      <PageHeader
        title="Warehouses"
        description="Where stock is held, and its value at each item's average cost. Receipts, issues and counts name their warehouse; stock moves between warehouses from the item's page."
      />
      <ErrorAlert title="Could not load warehouses" error={q.error} />
      {d ? (
        <>
          <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Stat
              label="Stock value"
              value={<Money value={d.totalValue} currency={cur} />}
              tone="accent"
              sub="All warehouses and loose stock"
            />
            <Stat
              label="Warehouses"
              value={String(
                d.warehouses.filter((w) => w.status === "ACTIVE").length,
              )}
              sub="Active"
            />
            <Stat
              label="Not in a warehouse"
              value={<Money value={d.notInWarehouse.value} currency={cur} />}
              tone={d.notInWarehouse.items ? "warning" : "neutral"}
              sub={`${d.notInWarehouse.items} ${d.notInWarehouse.items === 1 ? "item" : "items"}; move them into a warehouse from the item`}
            />
          </div>
          {d.can.manage ? <NewWarehouse orgId={orgId} /> : null}
          <Card className="overflow-x-auto">
            <div className="p-4 pb-0">
              <CardHeader title="Warehouses and stock held" />
            </div>
            {d.warehouses.length ? (
              <Table aria-label="Warehouses">
                <thead>
                  <tr>
                    <Th>Warehouse</Th>
                    <Th>Address</Th>
                    <Th numeric>Items held</Th>
                    <Th numeric>Value</Th>
                    <Th>Status</Th>
                  </tr>
                </thead>
                <tbody>
                  {d.warehouses.map((w) => (
                    <Tr key={w.id}>
                      <Td>
                        <Link
                          className="font-medium text-accent hover:underline"
                          href={`/orgs/${orgId}/inventory/warehouses/${w.id}`}
                        >
                          {w.code} {w.name}
                        </Link>
                      </Td>
                      <Td className="text-sm text-fg-muted">
                        {w.address ?? "—"}
                      </Td>
                      <Td numeric className="num">
                        {w.items}
                      </Td>
                      <Td numeric>
                        <Money value={w.value} currency={cur} />
                      </Td>
                      <Td>
                        {w.status === "ARCHIVED" ? (
                          <Badge>Archived</Badge>
                        ) : (
                          <Badge tone="positive">Active</Badge>
                        )}
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            ) : (
              <EmptyState title="No warehouses yet">
                Add the places you hold stock: a godown, a shop, a depot.
              </EmptyState>
            )}
          </Card>
        </>
      ) : null}
    </>
  );
}

function NewWarehouse({ orgId }: { orgId: string }) {
  const qc = useQueryClient();
  const [f, setF] = useState({ code: "", name: "", address: "" });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) =>
    setF((x) => ({ ...x, [k]: e.target.value }));
  const m = useMutation({
    mutationFn: () =>
      api(`/v1/orgs/${orgId}/inventory/warehouses`, {
        method: "POST",
        body: { code: f.code, name: f.name, address: f.address || null },
      }),
    onSuccess: async () => {
      setF({ code: "", name: "", address: "" });
      await qc.invalidateQueries({ queryKey: ["warehouses", orgId] });
    },
  });
  return (
    <Card className="mb-4 p-4">
      <CardHeader title="Add a warehouse" />
      <form
        className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-4"
        onSubmit={(e) => {
          e.preventDefault();
          m.mutate();
        }}
      >
        <Field label="Warehouse code">
          {(p) => (
            <Input
              {...p}
              value={f.code}
              maxLength={40}
              onChange={set("code")}
              required
            />
          )}
        </Field>
        <Field label="Warehouse name">
          {(p) => (
            <Input
              {...p}
              value={f.name}
              maxLength={200}
              onChange={set("name")}
              required
            />
          )}
        </Field>
        <Field label="Address (optional)">
          {(p) => (
            <Input
              {...p}
              value={f.address}
              maxLength={500}
              onChange={set("address")}
            />
          )}
        </Field>
        <div className="flex items-end">
          <Button type="submit" loading={m.isPending}>
            Add warehouse
          </Button>
        </div>
        <div className="md:col-span-4">
          <ErrorAlert title="Not added" error={m.error} />
        </div>
      </form>
    </Card>
  );
}
