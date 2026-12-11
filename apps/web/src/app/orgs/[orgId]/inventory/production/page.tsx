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
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { ErrorAlert } from "@/components/budgets/error-alert";
import { Money } from "@/components/money";
import { PageHeader } from "@/components/shell";
import { api } from "@/lib/api";
import { date } from "@/lib/format";
import { today } from "@/lib/loans";
import {
  ORDER_STATUS,
  type BomSummary,
  type ManufacturingAccounts,
  type OrderStatus,
  type OrderSummary,
} from "@/lib/manufacturing";
import { useOrg } from "@/lib/org";

/** Production orders (INV-014/015): making finished items, with their cost built up in work in progress. */
export default function ProductionPage() {
  const { org, orgId } = useOrg();
  const [status, setStatus] = useState<"" | OrderStatus>("");
  const list = useQuery({
    queryKey: ["production-orders", orgId, status],
    queryFn: () =>
      api<{
        orders: OrderSummary[];
        inProgress: string;
        can: { produce: boolean };
      }>(
        `/v1/orgs/${orgId}/manufacturing/orders${status ? `?status=${status}` : ""}`,
      ),
  });
  if (!org) return null;
  const cur = org.functionalCurrency;
  return (
    <>
      <PageHeader
        title="Production orders"
        description="Each order makes a quantity of an item from its bill of materials. Materials issued, labour and overhead build up in work in progress; finished goods come into stock at the cost built up, and closing an order sends anything left to the production variance account."
      />
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat
          label="Work in progress"
          value={<Money value={list.data?.inProgress ?? "0"} currency={cur} />}
          tone="accent"
          sub={status ? "on the orders shown" : "on all orders"}
        />
        <Stat
          label="Orders in progress"
          value={String(
            list.data?.orders.filter((o) => o.status === "OPEN").length ?? 0,
          )}
        />
      </div>
      {list.data?.can.produce ? <NewOrder orgId={orgId} /> : null}
      <ErrorAlert title="Could not load production orders" error={list.error} />
      <Card className="overflow-x-auto">
        <div className="flex flex-wrap items-end justify-between gap-3 p-4 pb-0">
          <CardHeader title="Production orders on record" />
          <Field label="Show">
            {(p) => (
              <Select
                {...p}
                value={status}
                onChange={(e) => setStatus(e.target.value as "" | OrderStatus)}
              >
                <option value="">All orders</option>
                {(Object.keys(ORDER_STATUS) as OrderStatus[]).map((s) => (
                  <option key={s} value={s}>
                    {ORDER_STATUS[s].label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
        {list.data?.orders.length ? (
          <Table aria-label="Production orders">
            <thead>
              <tr>
                <Th>Order</Th>
                <Th>Makes</Th>
                <Th>Started</Th>
                <Th numeric>Finished</Th>
                <Th numeric>In progress</Th>
                <Th>Status</Th>
              </tr>
            </thead>
            <tbody>
              {list.data.orders.map((o) => (
                <Tr key={o.id}>
                  <Td>
                    <Link
                      className="font-medium text-accent hover:underline"
                      href={`/orgs/${orgId}/inventory/production/${o.id}`}
                    >
                      {o.number}
                    </Link>
                  </Td>
                  <Td>
                    {o.item.code} {o.item.name}
                  </Td>
                  <Td className="whitespace-nowrap">{date(o.startDate)}</Td>
                  <Td numeric className="num">
                    {o.completedQuantity} of {o.plannedQuantity} {o.item.unit}
                  </Td>
                  <Td numeric>
                    <Money value={o.wip} currency={cur} />
                  </Td>
                  <Td>
                    <Badge tone={ORDER_STATUS[o.status].tone}>
                      {ORDER_STATUS[o.status].label}
                    </Badge>
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <EmptyState title="No production orders">
            Start one above from a bill of materials.
          </EmptyState>
        )}
      </Card>
    </>
  );
}

function NewOrder({ orgId }: { orgId: string }) {
  const qc = useQueryClient();
  const router = useRouter();
  const params = useSearchParams();
  const boms = useQuery({
    queryKey: ["boms", orgId],
    queryFn: () =>
      api<{ boms: BomSummary[] }>(`/v1/orgs/${orgId}/manufacturing/boms`),
  });
  const accounts = useQuery({
    queryKey: ["manufacturing-accounts", orgId],
    queryFn: () =>
      api<ManufacturingAccounts>(`/v1/orgs/${orgId}/manufacturing/accounts`),
  });
  const [f, setF] = useState({
    bomId: params.get("bom") ?? "",
    quantity: "",
    startDate: today(),
    wipAccountId: "",
    varianceAccountId: "",
    note: "",
  });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) =>
    setF((x) => ({ ...x, [k]: e.target.value }));
  const wips = accounts.data?.wip ?? [];
  const variances = accounts.data?.variance ?? [];
  const wip =
    f.wipAccountId ||
    (wips.find((a) => /progress/i.test(a.name)) ?? wips[0])?.id ||
    "";
  const variance =
    f.varianceAccountId ||
    (variances.find((a) => /variance/i.test(a.name)) ?? variances[0])?.id ||
    "";
  const m = useMutation({
    mutationFn: () =>
      api<{ id: string; number: string }>(
        `/v1/orgs/${orgId}/manufacturing/orders`,
        {
          method: "POST",
          body: {
            ...f,
            wipAccountId: wip,
            varianceAccountId: variance,
            note: f.note || null,
          },
        },
      ),
    onSuccess: async (r) => {
      await qc.invalidateQueries({ queryKey: ["production-orders", orgId] });
      router.push(`/orgs/${orgId}/inventory/production/${r.id}`);
    },
  });
  return (
    <Card className="mb-4 p-4">
      <CardHeader title="Start a production order" />
      <form
        aria-label="Start a production order"
        className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3"
        onSubmit={(e) => {
          e.preventDefault();
          m.mutate();
        }}
      >
        <Field label="Bill of materials">
          {(p) => (
            <Select {...p} value={f.bomId} onChange={set("bomId")} required>
              <option value="">Choose what to make</option>
              {(boms.data?.boms ?? []).map((b) => (
                <option key={b.id} value={b.id}>
                  {b.item.code} {b.item.name} (v{b.version})
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Quantity to make">
          {(p) => (
            <Input
              {...p}
              inputMode="decimal"
              value={f.quantity}
              onChange={set("quantity")}
              required
            />
          )}
        </Field>
        <Field label="Start date">
          {(p) => (
            <Input
              {...p}
              type="date"
              value={f.startDate}
              max={today()}
              onChange={set("startDate")}
              required
            />
          )}
        </Field>
        <Field
          label="Work-in-progress account"
          hint="An inventory account of its own, such as 1320 Work in Progress"
        >
          {(p) => (
            <Select {...p} value={wip} onChange={set("wipAccountId")}>
              {wips.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.code} {a.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field
          label="Production variance account"
          hint="Where anything left in work in progress goes when the order is closed"
        >
          {(p) => (
            <Select {...p} value={variance} onChange={set("varianceAccountId")}>
              {variances.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.code} {a.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Note (optional)">
          {(p) => (
            <Input
              {...p}
              value={f.note}
              maxLength={500}
              onChange={set("note")}
            />
          )}
        </Field>
        <div className="md:col-span-3">
          <ErrorAlert title="Not started" error={m.error} />
        </div>
        <div className="md:col-span-3">
          <Button type="submit" loading={m.isPending}>
            Start order
          </Button>
        </div>
      </form>
    </Card>
  );
}
