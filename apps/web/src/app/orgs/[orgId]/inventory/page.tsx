"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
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
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ErrorAlert } from "@/components/budgets/error-alert";
import { Money } from "@/components/money";
import { PageHeader } from "@/components/shell";
import { api } from "@/lib/api";
import { date } from "@/lib/format";
import {
  COSTING_HELP,
  COSTING_LABEL,
  type CostingMethod,
  type InventoryAccounts,
  type StockItemDetail,
  type StockItemList,
} from "@/lib/inventory";
import { useOrg } from "@/lib/org";

export default function InventoryPage() {
  const { org, orgId } = useOrg();
  const [archived, setArchived] = useState(false);
  const q = useQuery({
    queryKey: ["stock-items", orgId, archived],
    queryFn: () =>
      api<StockItemList>(
        `/v1/orgs/${orgId}/inventory/items${archived ? "?archived=true" : ""}`,
      ),
  });
  if (!org) return null;
  const cur = org.functionalCurrency;
  const r = q.data;
  return (
    <>
      <PageHeader
        title="Stock items"
        description="Goods you hold for sale or use, valued at weighted average cost. Every receipt, issue, write-off and stock count updates the quantity and value on hand and posts the same value to the ledger."
        actions={
          <Link href={`/orgs/${orgId}/inventory/valuation`}>
            <Button variant="secondary">Stock valuation</Button>
          </Link>
        }
      />
      <ErrorAlert title="Could not load stock items" error={q.error} />
      {r ? (
        <>
          <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Stat
              label="Stock value"
              value={<Money value={r.totals.value} currency={cur} />}
              tone="accent"
              sub="At weighted average cost"
            />
            <Stat
              label="Items"
              value={String(r.totals.count)}
              sub={archived ? "Including archived items" : "Active items"}
            />
            <Stat
              label="At or below reorder level"
              value={String(r.totals.belowReorder)}
              tone={r.totals.belowReorder ? "warning" : "neutral"}
              sub="Time to buy more"
            />
          </div>
          {r.can.manageItems ? <NewItem orgId={orgId} /> : null}
          <Card className="overflow-x-auto">
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 pb-0">
              <CardHeader title="Items on hand" />
              <label className="flex items-center gap-2 text-sm text-fg-muted">
                <input
                  type="checkbox"
                  checked={archived}
                  onChange={(e) => setArchived(e.target.checked)}
                />{" "}
                Show archived
              </label>
            </div>
            {r.items.length ? (
              <Table aria-label="Stock items">
                <thead>
                  <tr>
                    <Th>Item</Th>
                    <Th numeric>On hand</Th>
                    <Th numeric>Average cost</Th>
                    <Th numeric>Value</Th>
                    <Th>Last movement</Th>
                    <Th>Status</Th>
                  </tr>
                </thead>
                <tbody>
                  {r.items.map((i) => (
                    <Tr key={i.id}>
                      <Td>
                        <Link
                          className="font-medium text-accent hover:underline"
                          href={`/orgs/${orgId}/inventory/${i.id}`}
                        >
                          {i.code} {i.name}
                        </Link>
                      </Td>
                      <Td numeric className="num">
                        {i.onHand} {i.unit}
                      </Td>
                      <Td numeric>
                        <Money value={i.averageCost} currency={cur} />
                      </Td>
                      <Td numeric className="font-medium">
                        <Money value={i.value} currency={cur} />
                      </Td>
                      <Td className="whitespace-nowrap text-sm">
                        {i.lastMovementDate ? date(i.lastMovementDate) : "—"}
                      </Td>
                      <Td>
                        {i.status === "ARCHIVED" ? (
                          <Badge>Archived</Badge>
                        ) : i.belowReorder ? (
                          <Badge tone="warning">Reorder</Badge>
                        ) : (
                          <Badge tone="positive">In stock</Badge>
                        )}
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            ) : (
              <EmptyState title="No stock items yet">
                Add an item with its inventory and cost of sales accounts, then
                record the stock you receive.
              </EmptyState>
            )}
          </Card>
        </>
      ) : null}
    </>
  );
}

function NewItem({ orgId }: { orgId: string }) {
  const router = useRouter();
  const qc = useQueryClient();
  const accounts = useQuery({
    queryKey: ["inventory-accounts", orgId],
    queryFn: () =>
      api<InventoryAccounts>(`/v1/orgs/${orgId}/inventory/accounts`),
  });
  const [f, setF] = useState({
    code: "",
    name: "",
    unit: "pcs",
    reorderLevel: "",
    inventoryAccountId: "",
    cogsAccountId: "",
    costingMethod: "",
    standardCost: "",
    varianceAccountId: "",
  });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) =>
    setF((x) => ({ ...x, [k]: e.target.value }));
  const inv = f.inventoryAccountId || accounts.data?.inventory[0]?.id || "";
  const cogs = f.cogsAccountId || accounts.data?.cogs[0]?.id || "";
  const expense = accounts.data?.expense ?? [];
  const method = (f.costingMethod || accounts.data?.defaults.costingMethod || "AVERAGE") as CostingMethod;
  const variance =
    f.varianceAccountId ||
    accounts.data?.defaults.varianceAccountId ||
    (expense.find((a) => /variance/i.test(a.name)) ?? expense[0])?.id ||
    "";
  const m = useMutation({
    mutationFn: () =>
      api<StockItemDetail>(`/v1/orgs/${orgId}/inventory/items`, {
        method: "POST",
        body: {
          code: f.code,
          name: f.name,
          unit: f.unit,
          reorderLevel: f.reorderLevel || null,
          inventoryAccountId: inv,
          cogsAccountId: cogs,
          costingMethod: method,
          ...(method === "STANDARD"
            ? { standardCost: f.standardCost.trim() || null, varianceAccountId: variance || null }
            : {}),
        },
      }),
    onSuccess: (i) => {
      void qc.invalidateQueries({ queryKey: ["stock-items", orgId] });
      router.push(`/orgs/${orgId}/inventory/${i.id}`);
    },
  });
  return (
    <Card className="mb-4 p-4">
      <CardHeader
        title="Add a stock item"
        description="Nothing is on hand until you record a receipt or a stock count."
      />
      <form
        className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3"
        onSubmit={(e) => {
          e.preventDefault();
          m.mutate();
        }}
      >
        <Field label="Code (SKU)">
          {(p) => (
            <Input
              {...p}
              value={f.code}
              onChange={set("code")}
              maxLength={40}
              required
            />
          )}
        </Field>
        <Field label="Name">
          {(p) => (
            <Input
              {...p}
              value={f.name}
              onChange={set("name")}
              maxLength={200}
              required
            />
          )}
        </Field>
        <Field label="Unit" hint="pcs, kg, litre, box">
          {(p) => (
            <Input
              {...p}
              value={f.unit}
              onChange={set("unit")}
              maxLength={20}
              required
            />
          )}
        </Field>
        <Field label="Inventory account">
          {(p) => (
            <Select {...p} value={inv} onChange={set("inventoryAccountId")}>
              {(accounts.data?.inventory ?? []).map((a) => (
                <option key={a.id} value={a.id}>
                  {a.code} {a.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Cost of sales account">
          {(p) => (
            <Select {...p} value={cogs} onChange={set("cogsAccountId")}>
              {(accounts.data?.cogs ?? []).map((a) => (
                <option key={a.id} value={a.id}>
                  {a.code} {a.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Reorder level (optional)">
          {(p) => (
            <Input
              {...p}
              inputMode="decimal"
              value={f.reorderLevel}
              onChange={set("reorderLevel")}
            />
          )}
        </Field>
        <Field
          label="Costing method"
          hint={COSTING_HELP[method]}
        >
          {(p) => (
            <Select
              {...p}
              value={method}
              onChange={set("costingMethod")}
            >
              {(Object.keys(COSTING_LABEL) as CostingMethod[]).map((k) => (
                <option key={k} value={k}>
                  {COSTING_LABEL[k]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        {method === "STANDARD" ? (
          <>
            <Field label="Standard cost per unit">
              {(p) => <Input {...p} inputMode="decimal" value={f.standardCost} onChange={set("standardCost")} required />}
            </Field>
            <Field label="Variance account" hint="Where paying above or below standard is posted">
              {(p) => (
                <Select {...p} value={variance} onChange={set("varianceAccountId")}>
                  {expense.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.code} {a.name}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </>
        ) : null}
        <div className="md:col-span-3">
          <ErrorAlert title="Item not added" error={m.error} />
        </div>
        <div>
          <Button type="submit" loading={m.isPending}>
            Add item
          </Button>
        </div>
      </form>
    </Card>
  );
}
