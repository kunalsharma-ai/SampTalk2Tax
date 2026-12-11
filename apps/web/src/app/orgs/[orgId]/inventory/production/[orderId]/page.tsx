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
import { useParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { ErrorAlert } from "@/components/budgets/error-alert";
import { useWarehouses } from "@/components/inventory/warehouse-stock";
import { Money } from "@/components/money";
import { PageHeader } from "@/components/shell";
import { api } from "@/lib/api";
import { date } from "@/lib/format";
import { today } from "@/lib/loans";
import {
  EVENT_LABEL,
  ORDER_STATUS,
  type OrderDetail,
} from "@/lib/manufacturing";
import { useOrg } from "@/lib/org";

/** One production order: materials, labour and overhead in work in progress, and the goods finished (INV-014/015). */
export default function ProductionOrderPage() {
  const { org, orgId } = useOrg();
  const { orderId } = useParams<{ orderId: string }>();
  const q = useQuery({
    queryKey: ["production-order", orgId, orderId],
    queryFn: () =>
      api<OrderDetail>(`/v1/orgs/${orgId}/manufacturing/orders/${orderId}`),
  });
  if (!org) return null;
  const cur = org.functionalCurrency;
  const o = q.data;
  return (
    <>
      <PageHeader
        title={
          o ? `${o.number}: ${o.item.code} ${o.item.name}` : "Production order"
        }
        description="Issue the materials, absorb labour and overhead, then bring the finished goods into stock. Each step posts to the ledger through the work-in-progress account."
      />
      <ErrorAlert title="Could not load the order" error={q.error} />
      {o ? (
        <>
          <p className="mb-4 flex flex-wrap items-center gap-2 text-sm text-fg-muted">
            <Badge tone={ORDER_STATUS[o.status].tone}>
              {ORDER_STATUS[o.status].label}
            </Badge>
            <span>
              Making {o.plannedQuantity} {o.item.unit} from{" "}
              <Link
                className="text-accent hover:underline"
                href={`/orgs/${orgId}/inventory/boms/${o.bom.id}`}
              >
                bill version {o.bom.version}
              </Link>
              , started {date(o.startDate)}. Work in progress:{" "}
              {o.accounts.wip.code} {o.accounts.wip.name}.
            </span>
          </p>
          <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat
              label="In work in progress"
              value={<Money value={o.position.balance} currency={cur} />}
              tone="accent"
            />
            <Stat
              label="Materials issued"
              value={<Money value={o.position.material} currency={cur} />}
              sub={
                <>
                  Expected <Money value={o.expected.material} currency={cur} />
                </>
              }
            />
            <Stat
              label="Labour and overhead absorbed"
              value={<Money value={o.position.conversion} currency={cur} />}
              sub={
                <>
                  Expected{" "}
                  <Money value={o.expected.conversion} currency={cur} />
                </>
              }
            />
            <Stat
              label="Finished"
              value={`${o.position.completedQuantity} / ${o.plannedQuantity}`}
              sub={
                o.position.unitCost ? (
                  <>
                    At <Money value={o.position.unitCost} currency={cur} /> each
                    (expected{" "}
                    <Money value={o.expected.unitCost} currency={cur} />)
                  </>
                ) : undefined
              }
            />
          </div>
          <Card className="mb-4 overflow-x-auto">
            <div className="p-4 pb-0">
              <CardHeader title="Materials for this order" />
            </div>
            <Table aria-label="Materials for this order">
              <thead>
                <tr>
                  <Th>Component</Th>
                  <Th numeric>Needed for the order</Th>
                  <Th numeric>Issued</Th>
                  <Th numeric>Still to issue</Th>
                  <Th numeric>On hand</Th>
                  <Th numeric>Used beyond the bill</Th>
                </tr>
              </thead>
              <tbody>
                {o.materials.map((m) => (
                  <Tr key={m.item.id}>
                    <Td>
                      <Link
                        className="text-accent hover:underline"
                        href={`/orgs/${orgId}/inventory/${m.item.id}`}
                      >
                        {m.item.code}
                      </Link>{" "}
                      {m.item.name}
                    </Td>
                    <Td numeric className="num">
                      {m.required}
                    </Td>
                    <Td numeric className="num">
                      {m.issued}
                    </Td>
                    <Td numeric className="num">
                      {m.toIssue}
                    </Td>
                    <Td numeric className="num">
                      {m.onHand}
                    </Td>
                    <Td numeric>
                      {Number(o.position.completedQuantity) > 0 ? ( // not money
                        <span
                          className={
                            m.usage.quantity.startsWith("-")
                              ? "text-positive"
                              : m.usage.quantity === "0"
                                ? undefined
                                : "text-warning"
                          }
                        >
                          {m.usage.quantity} {m.item.unit}
                          {m.usage.value ? (
                            <>
                              {" "}
                              (<Money value={m.usage.value} currency={cur} />)
                            </>
                          ) : null}
                        </span>
                      ) : (
                        <span className="text-fg-faint">
                          After goods are finished
                        </span>
                      )}
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </Card>
          {o.can.act ? <Actions o={o} orgId={orgId} /> : null}
          <Card className="overflow-x-auto">
            <div className="p-4 pb-0">
              <CardHeader title="Production history" />
            </div>
            {o.events.length ? (
              <Table aria-label="Production history">
                <thead>
                  <tr>
                    <Th>Date</Th>
                    <Th>Step</Th>
                    <Th>Detail</Th>
                    <Th numeric>Quantity</Th>
                    <Th numeric>Value</Th>
                  </tr>
                </thead>
                <tbody>
                  {o.events.map((e, i) => (
                    <Tr key={i}>
                      <Td className="whitespace-nowrap">{date(e.date)}</Td>
                      <Td>{EVENT_LABEL[e.kind]}</Td>
                      <Td>
                        {e.item ? (
                          <Link
                            className="text-accent hover:underline"
                            href={`/orgs/${orgId}/inventory/${e.item.id}`}
                          >
                            {e.item.code}
                          </Link>
                        ) : null}{" "}
                        {e.label}
                      </Td>
                      <Td numeric className="num">
                        {e.quantity ?? ""}
                      </Td>
                      <Td numeric>
                        <Money value={e.value} currency={cur} />
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            ) : (
              <EmptyState title="Nothing recorded yet">
                Issue the materials to begin.
              </EmptyState>
            )}
          </Card>
        </>
      ) : null}
    </>
  );
}

function Actions({ o, orgId }: { o: OrderDetail; orgId: string }) {
  const qc = useQueryClient();
  const warehouses = (useWarehouses(orgId).data?.warehouses ?? []).filter(
    (w) => w.status === "ACTIVE",
  );
  const [tab, setTab] = useState<"issue" | "conversion" | "finish" | "close">(
    "issue",
  );
  const [f, setF] = useState({
    date: today(),
    itemId: "",
    quantity: "",
    final: false,
    warehouseId: "",
    reason: "",
  });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) =>
    setF((x) => ({ ...x, [k]: e.target.value }));
  const remaining = Math.max(
    Number(o.plannedQuantity) - Number(o.position.completedQuantity),
    0,
  ); // not money
  const m = useMutation({
    mutationFn: () => {
      const base = `/v1/orgs/${orgId}/manufacturing/orders/${o.id}`;
      const wh = f.warehouseId || null;
      if (tab === "issue")
        return api<OrderDetail>(`${base}/issue`, {
          method: "POST",
          body: {
            date: f.date,
            warehouseId: wh,
            ...(f.itemId
              ? { lines: [{ itemId: f.itemId, quantity: f.quantity }] }
              : {}),
          },
        });
      if (tab === "conversion")
        return api<OrderDetail>(`${base}/conversion`, {
          method: "POST",
          body: { date: f.date, quantity: f.quantity || null },
        });
      if (tab === "finish")
        return api<OrderDetail>(`${base}/finish`, {
          method: "POST",
          body: {
            date: f.date,
            quantity: f.quantity,
            final: f.final,
            warehouseId: wh,
          },
        });
      return api<OrderDetail>(`${base}/close`, {
        method: "POST",
        body: { date: f.date, reason: f.reason },
      });
    },
    onSuccess: async (r) => {
      qc.setQueryData(["production-order", orgId, o.id], r);
      setF((x) => ({
        ...x,
        itemId: "",
        quantity: "",
        final: false,
        reason: "",
      }));
      for (const k of [
        "production-orders",
        "stock-items",
        "stock-item",
        "stock-valuation",
      ])
        await qc.invalidateQueries({ queryKey: [k, orgId] });
    },
  });
  const cancel = useMutation({
    mutationFn: () =>
      api<OrderDetail>(
        `/v1/orgs/${orgId}/manufacturing/orders/${o.id}/cancel`,
        { method: "POST" },
      ),
    onSuccess: (r) => qc.setQueryData(["production-order", orgId, o.id], r),
  });
  const TABS = [
    ["issue", "Issue materials"],
    ["conversion", "Apply labour and overhead"],
    ["finish", "Finish goods"],
    ["close", "Close the order"],
  ] as const;
  const whField: ReactNode = warehouses.length ? (
    <Field label="Warehouse">
      {(p) => (
        <Select {...p} value={f.warehouseId} onChange={set("warehouseId")}>
          <option value="">Not in a warehouse</option>
          {warehouses.map((w) => (
            <option key={w.id} value={w.id}>
              {w.name}
            </option>
          ))}
        </Select>
      )}
    </Field>
  ) : null;
  return (
    <Card className="mb-4 p-4">
      <CardHeader title="Record production" />
      <div
        role="tablist"
        aria-label="Production step"
        className="mt-3 flex flex-wrap gap-2"
      >
        {TABS.map(([k, label]) => (
          <Button
            key={k}
            type="button"
            role="tab"
            aria-selected={tab === k}
            size="sm"
            variant={tab === k ? "primary" : "secondary"}
            onClick={() => {
              setTab(k);
              m.reset();
            }}
          >
            {label}
          </Button>
        ))}
      </div>
      <form
        aria-label={TABS.find(([k]) => k === tab)![1]}
        className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3"
        onSubmit={(e) => {
          e.preventDefault();
          m.mutate();
        }}
      >
        <Field label="Date">
          {(p) => (
            <Input
              {...p}
              type="date"
              value={f.date}
              min={o.startDate}
              max={today()}
              onChange={set("date")}
              required
            />
          )}
        </Field>
        {tab === "issue" ? (
          <>
            <Field
              label="Component"
              hint="Leave as everything still to issue, or pick one to issue extra"
            >
              {(p) => (
                <Select {...p} value={f.itemId} onChange={set("itemId")}>
                  <option value="">Everything still to issue</option>
                  {o.materials.map((x) => (
                    <option key={x.item.id} value={x.item.id}>
                      {x.item.code} {x.item.name}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            {f.itemId ? (
              <Field label="Quantity to issue">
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
            ) : null}
            {whField}
          </>
        ) : null}
        {tab === "conversion" ? (
          <Field
            label="For how many units"
            hint={`Applied so far for ${o.conversionAppliedFor}; leave empty for the rest of the plan`}
          >
            {(p) => (
              <Input
                {...p}
                inputMode="decimal"
                value={f.quantity}
                onChange={set("quantity")}
              />
            )}
          </Field>
        ) : null}
        {tab === "finish" ? (
          <>
            <Field
              label="Quantity finished"
              hint={`${remaining} still planned`}
            >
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
            {whField}
            <label className="flex items-center gap-2 self-end pb-2 text-sm text-fg">
              <input
                type="checkbox"
                checked={f.final}
                onChange={(e) =>
                  setF((x) => ({ ...x, final: e.target.checked }))
                }
              />
              Last goods on this order: take all that is left in work in
              progress
            </label>
          </>
        ) : null}
        {tab === "close" ? (
          <Field
            label="Why close it"
            hint={`What is left in work in progress goes to ${o.accounts.variance.code} ${o.accounts.variance.name}`}
          >
            {(p) => (
              <Input
                {...p}
                value={f.reason}
                maxLength={500}
                onChange={set("reason")}
                required
              />
            )}
          </Field>
        ) : null}
        <div className="md:col-span-3">
          <ErrorAlert title="Not recorded" error={m.error} />
          <ErrorAlert title="Not cancelled" error={cancel.error} />
        </div>
        <div className="flex flex-wrap items-center gap-3 md:col-span-3">
          <Button
            type="submit"
            loading={m.isPending}
            variant={tab === "close" ? "danger" : "primary"}
          >
            {tab === "issue"
              ? "Issue"
              : tab === "conversion"
                ? "Apply"
                : tab === "finish"
                  ? "Finish"
                  : "Close order"}
          </Button>
          {o.events.length === 0 ? (
            <Button
              type="button"
              variant="ghost"
              loading={cancel.isPending}
              onClick={() => cancel.mutate()}
            >
              Cancel this order
            </Button>
          ) : null}
        </div>
      </form>
    </Card>
  );
}
