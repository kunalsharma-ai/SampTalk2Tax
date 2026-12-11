"use client";
import { useMutation } from "@tanstack/react-query";
import { Button, Card, CardHeader, Field, Input, Stat } from "@talk2tax/ui";
import { useState } from "react";
import { ErrorAlert } from "@/components/budgets/error-alert";
import { Money } from "@/components/money";
import { api } from "@/lib/api";
import { date } from "@/lib/format";
import type { StockItemDetail } from "@/lib/inventory";
import { today } from "@/lib/loans";

/**
 * Standard costing (INV-011): the standard the stock is carried at, the purchase price variances
 * posted so far, and revising the standard, which revalues the stock on hand.
 */
export function StandardCostCard({
  i,
  orgId,
  cur,
  onDone,
}: {
  i: StockItemDetail;
  orgId: string;
  cur: string;
  onDone: (i: StockItemDetail) => void;
}) {
  const [f, setF] = useState({
    standardCost: "",
    date:
      i.lastMovementDate && i.lastMovementDate > today()
        ? i.lastMovementDate
        : today(),
    reason: "",
  });
  const m = useMutation({
    mutationFn: () =>
      api<StockItemDetail>(
        `/v1/orgs/${orgId}/inventory/items/${i.id}/standard-cost`,
        {
          method: "POST",
          body: {
            standardCost: f.standardCost.trim(),
            date: f.date,
            reason: f.reason,
          },
        },
      ),
    onSuccess: (r) => {
      setF((x) => ({ ...x, standardCost: "", reason: "" }));
      onDone(r);
    },
  });
  if (i.costingMethod !== "STANDARD") return null;
  const onStandard = /^-?0(\.0+)?$/.test(i.variances.net);
  const below = i.variances.net.startsWith("-");
  return (
    <Card className="mt-4 p-4" aria-label="Standard cost and variances">
      <CardHeader
        title="Standard cost"
        description={`Stock is carried at the standard. Purchase price variances go to ${
          i.accounts.variance
            ? `${i.accounts.variance.code} ${i.accounts.variance.name}`
            : "the variance account"
        }.`}
      />
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-4">
        <Stat
          label="Standard per unit"
          value={<Money value={i.standardCost ?? "0"} currency={cur} />}
          sub={`Per ${i.unit}`}
        />
        <Stat
          label="Paid above standard"
          value={<Money value={i.variances.adverse} currency={cur} />}
          tone="warning"
          sub="Adverse variance"
        />
        <Stat
          label="Paid below standard"
          value={<Money value={i.variances.favourable} currency={cur} />}
          tone="positive"
          sub="Favourable variance"
        />
        <Stat
          label="Net variance"
          value={<Money value={i.variances.net} currency={cur} />}
          sub={
            onStandard
              ? "On standard"
              : below
                ? "Paid less than standard overall"
                : "Paid more than standard overall"
          }
        />
      </div>
      {i.can.move && i.status === "ACTIVE" ? (
        <form
          aria-label="Revise the standard cost"
          className="mt-4 grid grid-cols-1 gap-3 border-t border-line pt-4 md:grid-cols-4"
          onSubmit={(e) => {
            e.preventDefault();
            m.mutate();
          }}
        >
          <Field
            label="New standard cost"
            hint={`${i.onHand} ${i.unit} on hand will be revalued`}
          >
            {(p) => (
              <Input
                {...p}
                inputMode="decimal"
                value={f.standardCost}
                onChange={(e) => setF({ ...f, standardCost: e.target.value })}
                required
              />
            )}
          </Field>
          <Field
            label="Revise on"
            hint={
              i.lastMovementDate
                ? `On or after ${date(i.lastMovementDate)}`
                : undefined
            }
          >
            {(p) => (
              <Input
                {...p}
                type="date"
                value={f.date}
                min={i.lastMovementDate ?? undefined}
                max={today()}
                onChange={(e) => setF({ ...f, date: e.target.value })}
                required
              />
            )}
          </Field>
          <Field label="Why it is changing">
            {(p) => (
              <Input
                {...p}
                value={f.reason}
                maxLength={500}
                onChange={(e) => setF({ ...f, reason: e.target.value })}
                required
              />
            )}
          </Field>
          <div className="flex items-end">
            <Button type="submit" variant="secondary" loading={m.isPending}>
              Revise standard
            </Button>
          </div>
          <div className="md:col-span-4">
            <ErrorAlert title="Standard not revised" error={m.error} />
          </div>
        </form>
      ) : null}
    </Card>
  );
}
