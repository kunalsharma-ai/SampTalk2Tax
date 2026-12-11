"use client";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Field,
  Input,
  Select,
  Table,
  Td,
  Th,
  Tr,
} from "@talk2tax/ui";
import Link from "next/link";
import { useState } from "react";
import { ErrorAlert } from "@/components/budgets/error-alert";
import { Money } from "@/components/money";
import { api } from "@/lib/api";
import { date } from "@/lib/format";
import type { StockItemDetail, WarehouseList } from "@/lib/inventory";
import { today } from "@/lib/loans";

const LOOSE = "__none__";

/** The active warehouses, for the forms. */
export function useWarehouses(orgId: string) {
  return useQuery({
    queryKey: ["warehouses", orgId],
    queryFn: () => api<WarehouseList>(`/v1/orgs/${orgId}/inventory/warehouses`),
  });
}

/**
 * An item's stock by warehouse (INV-004), valued at its average cost, with a form to move stock
 * between warehouses and the transfers made so far.
 */
export function WarehouseStockCard({
  i,
  orgId,
  cur,
  onDone,
}: {
  i: StockItemDetail;
  orgId: string;
  cur: string;
  onDone: () => Promise<void> | void;
}) {
  const wh = useWarehouses(orgId);
  const active = (wh.data?.warehouses ?? []).filter(
    (w) => w.status === "ACTIVE",
  );
  const held = i.warehouses.filter((w) => Number(w.quantity) > 0);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [qty, setQty] = useState("");
  const [note, setNote] = useState("");
  const [on, setOn] = useState(today());
  const fromValue = held.some((h) => (h.warehouseId ?? LOOSE) === from)
    ? from
    : (held[0]?.warehouseId ?? (held[0] ? LOOSE : ""));
  const toValue = active.some((w) => w.id === to && w.id !== fromValue)
    ? to
    : (active.find((w) => w.id !== fromValue)?.id ?? "");
  const move = useMutation({
    mutationFn: () =>
      api(`/v1/orgs/${orgId}/inventory/items/${i.id}/transfers`, {
        method: "POST",
        body: {
          fromWarehouseId: fromValue === LOOSE ? null : fromValue,
          toWarehouseId: toValue,
          quantity: qty.trim(),
          date: on,
          note: note.trim() || null,
        },
      }),
    onSuccess: async () => {
      setQty("");
      setNote("");
      await onDone();
    },
  });
  const [cancelling, setCancelling] = useState<string | null>(null);
  const [why, setWhy] = useState("");
  const cancel = useMutation({
    mutationFn: (id: string) =>
      api(`/v1/orgs/${orgId}/inventory/items/${i.id}/transfers/${id}/cancel`, {
        method: "POST",
        body: { reason: why },
      }),
    onSuccess: async () => {
      setCancelling(null);
      setWhy("");
      await onDone();
    },
  });
  if (!active.length && !i.transfers.length) {
    return (
      <Card className="mt-4 p-4">
        <CardHeader
          title="Stock by warehouse"
          description="Add warehouses to see where this item's stock is held and move it between them."
        />
        <p className="p-4 text-sm">
          <Link
            className="text-accent hover:underline"
            href={`/orgs/${orgId}/inventory/warehouses`}
          >
            Set up warehouses
          </Link>
        </p>
      </Card>
    );
  }
  return (
    <Card className="mt-4 overflow-x-auto">
      <div className="p-4 pb-0">
        <CardHeader
          title="Stock by warehouse"
          description="Where the stock is held, valued at the item's average cost; the values add up to the stock value. Moving stock between warehouses changes no value, so nothing posts."
        />
      </div>
      <Table aria-label="Stock by warehouse">
        <thead>
          <tr>
            <Th>Warehouse</Th>
            <Th numeric>Quantity</Th>
            <Th numeric>Value</Th>
          </tr>
        </thead>
        <tbody>
          {held.map((h) => (
            <Tr key={h.warehouseId ?? LOOSE}>
              <Td>
                {h.warehouseId ? (
                  <Link
                    className="text-accent hover:underline"
                    href={`/orgs/${orgId}/inventory/warehouses/${h.warehouseId}`}
                  >
                    {h.warehouse}
                  </Link>
                ) : (
                  <span className="text-fg-muted">{h.warehouse}</span>
                )}
              </Td>
              <Td numeric className="num">
                {h.quantity} {i.unit}
              </Td>
              <Td numeric>
                <Money value={h.value} currency={cur} />
              </Td>
            </Tr>
          ))}
        </tbody>
      </Table>
      {!held.length ? (
        <p className="p-4 text-sm text-fg-muted">Nothing on hand.</p>
      ) : null}
      {i.can.move && i.status === "ACTIVE" && held.length && active.length ? (
        <form
          aria-label="Move stock"
          className="grid grid-cols-1 gap-3 border-t border-line p-4 md:grid-cols-3"
          onSubmit={(e) => {
            e.preventDefault();
            move.mutate();
          }}
        >
          <Field label="Move from">
            {(p) => (
              <Select
                {...p}
                value={fromValue}
                onChange={(e) => setFrom(e.target.value)}
              >
                {held.map((h) => (
                  <option
                    key={h.warehouseId ?? LOOSE}
                    value={h.warehouseId ?? LOOSE}
                  >
                    {h.warehouse} ({h.quantity})
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Move to">
            {(p) => (
              <Select
                {...p}
                value={toValue}
                onChange={(e) => setTo(e.target.value)}
              >
                {active
                  .filter((w) => w.id !== fromValue)
                  .map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.code} {w.name}
                    </option>
                  ))}
              </Select>
            )}
          </Field>
          <Field label={`Quantity to move (${i.unit})`}>
            {(p) => (
              <Input
                {...p}
                inputMode="decimal"
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                required
              />
            )}
          </Field>
          <Field label="Moved on">
            {(p) => (
              <Input
                {...p}
                type="date"
                value={on}
                max={today()}
                onChange={(e) => setOn(e.target.value)}
                required
              />
            )}
          </Field>
          <Field
            label="Transfer note (optional)"
            hint="Vehicle, challan or who carried it"
          >
            {(p) => (
              <Input
                {...p}
                value={note}
                maxLength={500}
                onChange={(e) => setNote(e.target.value)}
              />
            )}
          </Field>
          <div className="flex items-end">
            <Button type="submit" loading={move.isPending} disabled={!toValue}>
              Move stock
            </Button>
          </div>
          <div className="md:col-span-3">
            <ErrorAlert title="Not moved" error={move.error} />
          </div>
        </form>
      ) : null}
      {i.transfers.length ? (
        <Table aria-label="Transfers between warehouses">
          <thead>
            <tr>
              <Th>Transfer</Th>
              <Th>Date</Th>
              <Th>From</Th>
              <Th>To</Th>
              <Th numeric>Quantity</Th>
              <Th>
                <span className="sr-only">Actions</span>
              </Th>
            </tr>
          </thead>
          <tbody>
            {i.transfers.map((t) => (
              <Tr key={t.id}>
                <Td>
                  {t.number}
                  {t.cancelled ? (
                    <Badge tone="warning" className="ml-2">
                      Cancelled
                    </Badge>
                  ) : null}
                  {t.note || t.cancelReason ? (
                    <span className="block text-xs text-fg-faint">
                      {[t.note, t.cancelReason].filter(Boolean).join(" · ")}
                    </span>
                  ) : null}
                </Td>
                <Td className="whitespace-nowrap">{date(t.date)}</Td>
                <Td>{t.from.name}</Td>
                <Td>{t.to.name}</Td>
                <Td numeric className="num">
                  {t.quantity}
                </Td>
                <Td>
                  {i.can.move && !t.cancelled ? (
                    cancelling === t.id ? (
                      <form
                        className="flex items-center gap-2"
                        onSubmit={(e) => {
                          e.preventDefault();
                          cancel.mutate(t.id);
                        }}
                      >
                        <Input
                          aria-label={`Why cancel ${t.number}`}
                          value={why}
                          maxLength={500}
                          onChange={(e) => setWhy(e.target.value)}
                          required
                        />
                        <Button
                          size="sm"
                          variant="danger"
                          type="submit"
                          loading={cancel.isPending}
                        >
                          Cancel transfer
                        </Button>
                      </form>
                    ) : (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          cancel.reset();
                          setWhy("");
                          setCancelling(t.id);
                        }}
                      >
                        Cancel…
                      </Button>
                    )
                  ) : null}
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      ) : null}
      <div className="px-4 pb-4">
        <ErrorAlert title="Not cancelled" error={cancel.error} />
      </div>
    </Card>
  );
}
