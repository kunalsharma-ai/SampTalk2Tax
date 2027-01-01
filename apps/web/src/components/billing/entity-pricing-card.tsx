"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Card, CardHeader, Field, Input } from "@talk2tax/ui";
import { useEffect, useState } from "react";
import { ErrorAlert } from "@/components/budgets/error-alert";
import { api } from "@/lib/api";

type Prices = {
  INR: { monthly: string; annual: string };
  USD: { monthly: string; annual: string };
};
interface EntityPricing {
  prices: Prices | null;
  isActive: boolean;
  maxEntities: number;
  covered: number;
}
const noPrices: Prices = {
  INR: { monthly: "", annual: "" },
  USD: { monthly: "", annual: "" },
};

/** Multi-entity add-ons (SUBS-021): the price of each extra organisation on a subscription. */
export function EntityPricingCard({ manage }: { manage: boolean }) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["admin-entity-add-on"],
    queryFn: () => api<EntityPricing>("/v1/admin/entity-add-on"),
  });
  const [prices, setPrices] = useState<Prices>(noPrices);
  const [active, setActive] = useState(true);
  const [max, setMax] = useState("10");
  useEffect(() => {
    if (!q.data) return;
    setPrices(q.data.prices ?? noPrices);
    setActive(q.data.prices ? q.data.isActive : true);
    setMax(String(q.data.maxEntities));
  }, [q.data]);
  const save = useMutation({
    mutationFn: () =>
      api<EntityPricing>("/v1/admin/entity-add-on", {
        method: "PUT",
        body: {
          prices,
          isActive: active,
          maxEntities: Number.parseInt(max, 10) || 0,
        },
      }),
    onSuccess: (r) => qc.setQueryData(["admin-entity-add-on"], r),
  });
  const d = q.data;
  return (
    <Card className="mt-6" aria-label="Extra entities">
      <CardHeader
        title="Extra entities"
        description="An owner of several organisations can put the others on one paid subscription. Each uses that plan and its add-on modules, and is charged this price on the paying organisation's renewal invoices."
      />
      <ErrorAlert
        title="Could not load the extra-entity price"
        error={q.error}
      />
      {d ? (
        <form
          className="flex flex-wrap items-end gap-3 px-5 py-4"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
        >
          <p className="basis-full text-xs text-fg-muted">
            {d.prices
              ? d.isActive
                ? "Offered"
                : "Not offered to new subscriptions"
              : "No price yet: not offered"}{" "}
            · {d.covered} organisation{d.covered === 1 ? "" : "s"} covered
          </p>
          {(["INR", "USD"] as const).flatMap((c) =>
            (["monthly", "annual"] as const).map((k) => (
              <Field key={`${c}-${k}`} label={`${c} ${k}`}>
                {(p) => (
                  <Input
                    {...p}
                    className="num w-28"
                    inputMode="decimal"
                    disabled={!manage}
                    value={prices[c][k]}
                    onChange={(e) =>
                      setPrices({
                        ...prices,
                        [c]: { ...prices[c], [k]: e.target.value },
                      })
                    }
                  />
                )}
              </Field>
            )),
          )}
          <Field label="Most per subscription">
            {(p) => (
              <Input
                {...p}
                className="num w-24"
                inputMode="numeric"
                disabled={!manage}
                value={max}
                onChange={(e) => setMax(e.target.value)}
              />
            )}
          </Field>
          <label className="inline-flex items-center gap-2 pb-2 text-sm">
            <input
              type="checkbox"
              checked={active}
              disabled={!manage}
              onChange={(e) => setActive(e.target.checked)}
            />{" "}
            Offered
          </label>
          {manage ? (
            <Button type="submit" size="sm" loading={save.isPending}>
              Save
            </Button>
          ) : null}
          {save.isSuccess ? (
            <span role="status" className="pb-2 text-sm text-positive">
              Saved
            </span>
          ) : null}
          <div className="basis-full">
            <ErrorAlert title="Not saved" error={save.error} />
          </div>
        </form>
      ) : null}
    </Card>
  );
}
