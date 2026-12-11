"use client";
import { useMutation } from "@tanstack/react-query";
import { Button, Card, CardHeader, Field, Input, Select } from "@talk2tax/ui";
import { useState } from "react";
import { ErrorAlert } from "@/components/budgets/error-alert";
import { api } from "@/lib/api";
import { date } from "@/lib/format";
import type { StockItemDetail } from "@/lib/inventory";
import { today } from "@/lib/loans";

/**
 * Customer returns and returns to vendors (INV-006, INV-007): goods come back at the cost they
 * were issued at, or go back at the cost they came in at, against the original movement.
 */
export function StockReturnCard({
  i,
  orgId,
  onDone,
}: {
  i: StockItemDetail;
  orgId: string;
  onDone: () => Promise<void> | void;
}) {
  const [kind, setKind] = useState<"CUSTOMER" | "VENDOR">("CUSTOMER");
  const [source, setSource] = useState("");
  const [qty, setQty] = useState("");
  const [on, setOn] = useState(today());
  const [reference, setReference] = useState("");
  const returned = new Map<string, number>();
  for (const m of i.movements)
    if (m.returnOf && !m.reversed)
      returned.set(
        m.returnOf,
        (returned.get(m.returnOf) ?? 0) + Math.abs(Number(m.quantity)), // not money
      );
  const sources = i.movements
    .filter(
      (m) =>
        !m.reversed && m.kind === (kind === "CUSTOMER" ? "ISSUE" : "RECEIPT"),
    )
    .map((m) => ({
      ...m,
      left: Math.abs(Number(m.quantity)) - (returned.get(m.id) ?? 0), // not money
    }))
    .filter((m) => m.left > 0)
    .reverse();
  const chosen = sources.some((m) => m.id === source)
    ? source
    : (sources[0]?.id ?? "");
  const m = useMutation({
    mutationFn: () =>
      api(`/v1/orgs/${orgId}/inventory/items/${i.id}/returns`, {
        method: "POST",
        body: {
          kind,
          movementId: chosen,
          quantity: qty.trim(),
          date: on,
          reference: reference.trim() || null,
        },
      }),
    onSuccess: async () => {
      setQty("");
      setReference("");
      await onDone();
    },
  });
  return (
    <Card className="mt-4 p-4">
      <CardHeader
        title="Stock returns"
        description="A customer return brings goods back at the cost they were sold at and reverses that cost of sales. A return to the vendor sends goods back at the cost they came in at and reduces what is owed."
      />
      <form
        aria-label="Record a return"
        className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3"
        onSubmit={(e) => {
          e.preventDefault();
          m.mutate();
        }}
      >
        <Field label="Return">
          {(p) => (
            <Select
              {...p}
              value={kind}
              onChange={(e) => setKind(e.target.value as typeof kind)}
            >
              <option value="CUSTOMER">From a customer</option>
              <option value="VENDOR">To the vendor</option>
            </Select>
          )}
        </Field>
        <Field label={kind === "CUSTOMER" ? "Sold on" : "Received on"}>
          {(p) => (
            <Select
              {...p}
              value={chosen}
              onChange={(e) => setSource(e.target.value)}
            >
              {sources.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.number} · {date(s.date)} · {s.left} {i.unit} left
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label={`Quantity returned (${i.unit})`}>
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
        <Field label="Returned on">
          {(p) => (
            <Input
              {...p}
              type="date"
              value={on}
              min={i.lastMovementDate ?? undefined}
              max={today()}
              onChange={(e) => setOn(e.target.value)}
              required
            />
          )}
        </Field>
        <Field
          label="Return reference (optional)"
          hint="Credit note or return challan"
        >
          {(p) => (
            <Input
              {...p}
              value={reference}
              maxLength={60}
              onChange={(e) => setReference(e.target.value)}
            />
          )}
        </Field>
        <div className="flex items-end">
          <Button type="submit" loading={m.isPending} disabled={!chosen}>
            Record return
          </Button>
        </div>
        <div className="md:col-span-3">
          {!sources.length ? (
            <p className="text-sm text-fg-muted">
              {kind === "CUSTOMER"
                ? "No issues left to return against."
                : "No receipts left to return against."}
            </p>
          ) : null}
          <ErrorAlert title="Not recorded" error={m.error} />
        </div>
      </form>
    </Card>
  );
}
