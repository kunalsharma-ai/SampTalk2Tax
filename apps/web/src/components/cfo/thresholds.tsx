"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge, Button, Card, CardHeader, Field, Input } from "@talk2tax/ui";
import { useState } from "react";
import { ErrorAlert } from "@/components/budgets/error-alert";
import { api } from "@/lib/api";

interface Threshold {
  key: string;
  area: string;
  label: string;
  unit: "MONTHS" | "RATIO" | "POINTS" | "DAYS" | "PERCENT";
  min: number;
  max: number;
  default: number;
  value: number;
  custom: boolean;
}

const AREA: Record<string, string> = {
  LIQUIDITY: "Liquidity",
  PROFITABILITY: "Profitability",
  WORKING_CAPITAL: "Working capital",
  GROWTH: "Growth",
  COSTS: "Costs",
  DEBT: "Debt",
};

/**
 * VCFO-001: the limits the virtual CFO judges against. Each shows its default; a changed one is
 * marked "Yours" and named in the analysis it affects. Saving replaces them all: a field put back
 * to its default stops being custom.
 */
export function CfoThresholdsCard({
  orgId,
  canManage,
}: {
  orgId: string;
  canManage: boolean;
}) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["cfo-thresholds", orgId],
    queryFn: () =>
      api<{ thresholds: Threshold[] }>(`/v1/orgs/${orgId}/cfo/thresholds`),
  });
  const [form, setForm] = useState<Record<string, string> | null>(null);
  const list = q.data?.thresholds ?? [];
  const v =
    form ?? Object.fromEntries(list.map((t) => [t.key, String(t.value)]));
  const save = useMutation({
    mutationFn: (values: Record<string, string>) =>
      api(`/v1/orgs/${orgId}/cfo/thresholds`, {
        method: "PUT",
        body: {
          thresholds: Object.fromEntries(
            list
              .filter(
                (t) =>
                  values[t.key]?.trim() && Number(values[t.key]) !== t.default,
              )
              .map((t) => [t.key, Number(values[t.key])]),
          ),
        },
      }),
    onSuccess: () => {
      setForm(null);
      void qc.invalidateQueries({ queryKey: ["cfo-thresholds", orgId] });
      void qc.invalidateQueries({ queryKey: ["cfo", orgId] });
    },
  });
  const areas = [...new Set(list.map((t) => t.area))];
  const customCount = list.filter((t) => t.custom).length;
  return (
    <Card className="p-4" role="region" aria-label="Alert thresholds">
      <CardHeader
        title="Alert thresholds"
        description={`The limits each analysis is judged against: past an act limit it needs action, past a watch limit it needs watching. ${customCount ? `${customCount} set by you; the rest are the defaults.` : "All are the defaults."}`}
      />
      <ErrorAlert
        title="Could not save the thresholds"
        error={q.error ?? save.error}
      />
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(v);
        }}
      >
        {areas.map((area) => (
          <fieldset key={area} className="space-y-2">
            <legend className="text-sm font-medium">
              {AREA[area] ?? area}
            </legend>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
              {list
                .filter((t) => t.area === area)
                .map((t) => (
                  <Field
                    key={t.key}
                    label={t.label}
                    hint={`Default ${t.default}; ${t.min} to ${t.max}`}
                  >
                    {(f) => (
                      <div className="flex items-center gap-2">
                        <Input
                          {...f}
                          inputMode="decimal"
                          className="num"
                          disabled={!canManage}
                          value={v[t.key] ?? ""}
                          onChange={(e) =>
                            setForm({ ...v, [t.key]: e.target.value })
                          }
                        />
                        {t.custom ? <Badge tone="accent">Yours</Badge> : null}
                      </div>
                    )}
                  </Field>
                ))}
            </div>
          </fieldset>
        ))}
        {canManage && list.length ? (
          <div className="flex gap-2">
            <Button type="submit" variant="secondary" loading={save.isPending}>
              Save thresholds
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={!customCount || save.isPending}
              onClick={() => save.mutate({})}
            >
              Use the defaults
            </Button>
          </div>
        ) : null}
      </form>
    </Card>
  );
}
