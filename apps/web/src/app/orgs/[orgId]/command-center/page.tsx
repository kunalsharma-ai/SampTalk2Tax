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
  Stat,
  Table,
  Td,
  Textarea,
  Th,
  Tr,
} from "@talk2tax/ui";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { ErrorAlert } from "@/components/budgets/error-alert";
import { HealthCard, Recommendations } from "@/components/cfo/finding";
import { CommandTrendChart } from "@/components/command-center/trend-chart";
import { Markdown } from "@/components/copilot/markdown";
import { Money } from "@/components/money";
import { PageHeader } from "@/components/shell";
import { api } from "@/lib/api";
import {
  type CommandCenter,
  type CommandTile,
  EXPLAINABLE,
  type Explanation,
  type Metric,
  type Segment,
  SEGMENT_LABEL,
} from "@/lib/command-center";
import type { CopilotConversation } from "@/lib/copilot";
import { date, today } from "@/lib/format";
import { useOrg } from "@/lib/org";

export default function CommandCenterPage() {
  return (
    <Suspense>
      <CommandCenterView />
    </Suspense>
  );
}

const FILTER_KEYS = [
  "from",
  "to",
  "departmentId",
  "projectId",
  "tagKey",
  "tagValue",
  "segment",
  "currency",
] as const;

const iso = (d: Date) => d.toISOString().slice(0, 10);
function presets(t: string, fyStartMonth: number) {
  const y = Number(t.slice(0, 4)); // not money
  const m = Number(t.slice(5, 7)); // not money
  const start = (yy: number, mm: number) =>
    iso(new Date(Date.UTC(yy, mm - 1, 1)));
  const end = (yy: number, mm: number) => iso(new Date(Date.UTC(yy, mm, 0)));
  const q0 = Math.floor((m - 1) / 3) * 3 + 1;
  const fyYear = m >= fyStartMonth ? y : y - 1;
  return [
    { key: "month", label: "This month", from: start(y, m), to: t },
    {
      key: "last-month",
      label: "Last month",
      from: start(y, m - 1),
      to: end(y, m - 1),
    },
    { key: "quarter", label: "This quarter", from: start(y, q0), to: t },
    {
      key: "fytd",
      label: "Fiscal year to date",
      from: start(fyYear, fyStartMonth),
      to: t,
    },
    { key: "12m", label: "Last 12 months", from: start(y, m - 11), to: t },
  ];
}

/**
 * The CEO dashboard (CMD-001 to CMD-038): one set of filters drives every figure, chart and table
 * on the page, so they always agree. Any profit and loss figure can be explained down to the
 * accounts and postings behind it, and questions about the figures go to the copilot.
 */
function CommandCenterView() {
  const { org, orgId } = useOrg();
  const router = useRouter();
  const params = useSearchParams();
  const f = Object.fromEntries(
    FILTER_KEYS.flatMap((k) => (params.get(k) ? [[k, params.get(k)!]] : [])),
  ) as Partial<Record<(typeof FILTER_KEYS)[number], string>>;
  const query = new URLSearchParams(f).toString();
  const [metric, setMetric] = useState<Metric | null>(null);
  const [countryFilter, setCountryFilter] = useState("");
  const q = useQuery({
    queryKey: ["command-center", orgId, query],
    queryFn: () =>
      api<CommandCenter>(
        `/v1/orgs/${orgId}/command-center${query ? `?${query}` : ""}`,
      ),
  });
  const set = (
    changes: Partial<Record<(typeof FILTER_KEYS)[number], string | null>>,
  ) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    router.replace(
      `/orgs/${orgId}/command-center${next.toString() ? `?${next}` : ""}`,
    );
  };
  if (!org) return null;
  const d = q.data;
  const cur = d?.currency.display ?? org.functionalCurrency;
  const p = presets(today(), org.fiscalYearStartMonth ?? 4);
  const preset = d
    ? (p.find((x) => x.from === d.period.from && x.to === d.period.to)?.key ??
      "custom")
    : "fytd";
  const tagOptions = d?.options.tags ?? [];
  const orgs = (d?.options.organisations ?? []).filter(
    (o) => !countryFilter || o.countryCode === countryFilter,
  );
  const countries = [
    ...new Set((d?.options.organisations ?? []).map((o) => o.countryCode)),
  ].sort();
  return (
    <>
      <PageHeader
        title="CEO dashboard"
        description="Revenue, profit, cash and what is owed both ways for any period and any part of the business, with the trend, a forecast, the health score, risks and what to do next. Every filter updates every figure on the page."
        actions={
          <Link href={`/orgs/${orgId}/cfo`}>
            <Button variant="secondary">Virtual CFO</Button>
          </Link>
        }
      />
      <Card className="mb-4 p-4">
        <form
          aria-label="Dashboard filters"
          className="grid grid-cols-1 gap-3 md:grid-cols-4"
          onSubmit={(e) => e.preventDefault()}
        >
          <Field label="Country">
            {(x) => (
              <Select
                {...x}
                value={countryFilter}
                onChange={(e) => setCountryFilter(e.target.value)}
              >
                <option value="">Every country</option>
                {countries.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Organisation">
            {(x) => (
              <Select
                {...x}
                value={orgId}
                onChange={(e) =>
                  router.push(`/orgs/${e.target.value}/command-center`)
                }
              >
                {orgs.some((o) => o.id === orgId) ? null : (
                  <option value={orgId}>{org.name}</option>
                )}
                {orgs.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name} ({o.countryCode}, {o.currency})
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Period">
            {(x) => (
              <Select
                {...x}
                value={preset}
                onChange={(e) => {
                  const pr = p.find((y) => y.key === e.target.value);
                  if (pr) set({ from: pr.from, to: pr.to });
                }}
              >
                {p.map((y) => (
                  <option key={y.key} value={y.key}>
                    {y.label}
                  </option>
                ))}
                <option value="custom" disabled>
                  Custom dates
                </option>
              </Select>
            )}
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="From">
              {(x) => (
                <Input
                  {...x}
                  type="date"
                  value={d?.period.from ?? ""}
                  onChange={(e) =>
                    e.target.value && set({ from: e.target.value })
                  }
                />
              )}
            </Field>
            <Field label="To">
              {(x) => (
                <Input
                  {...x}
                  type="date"
                  value={d?.period.to ?? ""}
                  max={today()}
                  onChange={(e) =>
                    e.target.value && set({ to: e.target.value })
                  }
                />
              )}
            </Field>
          </div>
          <Field label="Department">
            {(x) => (
              <Select
                {...x}
                value={f.departmentId ?? ""}
                onChange={(e) => set({ departmentId: e.target.value })}
              >
                <option value="">Every department</option>
                {(d?.options.departments ?? []).map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.code} {o.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Project">
            {(x) => (
              <Select
                {...x}
                value={f.projectId ?? ""}
                onChange={(e) => set({ projectId: e.target.value })}
              >
                <option value="">Every project</option>
                {(d?.options.projects ?? []).map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.code} {o.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field
            label="Business unit"
            hint={
              tagOptions.length
                ? undefined
                : "Add a financial tag such as business unit to slice by it"
            }
          >
            {(x) => (
              <Select
                {...x}
                value={
                  f.tagKey && f.tagValue ? `${f.tagKey}:${f.tagValue}` : ""
                }
                onChange={(e) => {
                  const [k, v] = e.target.value.split(":");
                  set({ tagKey: k || null, tagValue: v || null });
                }}
              >
                <option value="">Every business unit</option>
                {tagOptions.flatMap((t) =>
                  t.values.map((v) => (
                    <option
                      key={`${t.key}:${v.code}`}
                      value={`${t.key}:${v.code}`}
                    >
                      {t.label}: {v.name}
                    </option>
                  )),
                )}
              </Select>
            )}
          </Field>
          <div className="contents">
            <Field label="Customer segment">
              {(x) => (
                <Select
                  {...x}
                  value={f.segment ?? ""}
                  onChange={(e) => set({ segment: e.target.value })}
                >
                  <option value="">Every customer</option>
                  {(d?.options.segments ?? []).map((s) => (
                    <option key={s} value={s}>
                      {SEGMENT_LABEL[s]}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="Currency">
              {(x) => (
                <Select
                  {...x}
                  value={f.currency ?? org.functionalCurrency}
                  onChange={(e) =>
                    set({
                      currency:
                        e.target.value === org.functionalCurrency
                          ? null
                          : e.target.value,
                    })
                  }
                >
                  {(d?.options.currencies ?? [org.functionalCurrency]).map(
                    (c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ),
                  )}
                </Select>
              )}
            </Field>
          </div>
        </form>
        {Object.keys(f).length ? (
          <div className="mt-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.replace(`/orgs/${orgId}/command-center`)}
            >
              Clear filters
            </Button>
          </div>
        ) : null}
      </Card>
      <ErrorAlert title="Could not load the dashboard" error={q.error} />
      {d ? (
        <>
          <p className="mb-2 text-sm text-fg-muted" role="status">
            {date(d.period.from)} to {date(d.period.to)}, against{" "}
            {date(d.period.previous.from)} to {date(d.period.previous.to)}.
            {d.currency.rate
              ? ` Shown in ${d.currency.display} at ${d.currency.rate} ${d.currency.functional} per ${d.currency.display} (rate of ${date(d.currency.rateDate!)}).`
              : ""}
          </p>
          <ul className="mb-4 list-disc ps-5 text-xs text-fg-faint">
            {d.notSplit.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
          <div
            className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-5"
            aria-label="Key figures"
          >
            {d.tiles.map((t) => (
              <TileCard
                key={t.key}
                t={t}
                cur={cur}
                onExplain={
                  EXPLAINABLE.includes(t.key)
                    ? () => setMetric(t.key as Metric)
                    : undefined
                }
              />
            ))}
          </div>
          {metric ? (
            <ExplainPanel
              orgId={orgId}
              metric={metric}
              query={query}
              cur={cur}
              onClose={() => setMetric(null)}
            />
          ) : null}
          <div className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card className="p-4 lg:col-span-2">
              <CardHeader title="Revenue, profit and forecast" />
              <CommandTrendChart
                currency={cur}
                data={[
                  ...d.trend,
                  ...d.forecast.months.map((x) => ({
                    month: x.month,
                    revenue: x.revenue,
                    expenses: null,
                    netProfit: x.netProfit,
                    forecast: true,
                  })),
                ]}
              />
              <p className="mt-2 text-xs text-fg-faint">
                {d.forecast.months.length
                  ? d.forecast.method
                  : "A forecast needs at least two complete months in the period."}
              </p>
              <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
                <Stat
                  label="Cash runway"
                  value={
                    d.runway.months
                      ? `${d.runway.months} months`
                      : "Cash is not falling"
                  }
                  sub={d.runway.basis}
                />
                <Stat
                  label="Gross margin"
                  value={d.margins.gross ? `${d.margins.gross}%` : "No revenue"}
                />
                <Stat
                  label="Net margin"
                  value={d.margins.net ? `${d.margins.net}%` : "No revenue"}
                />
                {d.forecast.months[0] ? (
                  <Stat
                    label="Forecast revenue next month"
                    value={
                      <Money
                        value={d.forecast.months[0].revenue!}
                        currency={cur}
                      />
                    }
                    sub={
                      <>
                        Profit{" "}
                        <Money
                          value={d.forecast.months[0].netProfit!}
                          currency={cur}
                        />
                      </>
                    }
                  />
                ) : null}
              </div>
            </Card>
            <div className="contents">
              <HealthCard health={d.health} headline={d.health.headline} />
              <Card className="p-4">
                <CardHeader title="Risk alerts" />
                {d.alerts.top.length ? (
                  <ul
                    className="mt-2 flex flex-col gap-2 text-sm"
                    aria-label="Risk alerts"
                  >
                    {d.alerts.top.map((a) => (
                      <li
                        key={a.id}
                        className="flex flex-wrap items-center gap-2"
                      >
                        <Badge
                          tone={
                            a.severity === "CRITICAL"
                              ? "negative"
                              : a.severity === "WARNING"
                                ? "warning"
                                : "neutral"
                          }
                        >
                          {a.severity.toLowerCase()}
                        </Badge>
                        <Link
                          className="text-accent hover:underline"
                          href={`/orgs/${orgId}/alerts`}
                        >
                          {a.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm text-fg-muted">No open alerts.</p>
                )}
              </Card>
            </div>
          </div>
          <Card className="mb-4 p-4">
            <CardHeader title="AI recommendations" />
            <div className="mt-2">
              <Recommendations items={d.recommendations} orgId={orgId} />
            </div>
          </Card>
          <div className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <SliceCard
              title="Department results"
              rows={d.departments}
              cur={cur}
              selected={f.departmentId}
              onPick={(id) =>
                set({ departmentId: id === f.departmentId ? null : id })
              }
            />
            <SliceCard
              title="Project profitability"
              rows={d.projects}
              cur={cur}
              selected={f.projectId}
              onPick={(id) =>
                set({ projectId: id === f.projectId ? null : id })
              }
            />
          </div>
          {d.businessUnits ? (
            <SliceCard
              title="Business unit performance"
              rows={d.businessUnits.rows.map((r) => ({
                ...r,
                id: r.code,
                marginPercent: null,
              }))}
              cur={cur}
              selected={
                f.tagKey === d.businessUnits.tag.key ? f.tagValue : undefined
              }
              onPick={(code) =>
                set(
                  f.tagValue === code
                    ? { tagKey: null, tagValue: null }
                    : { tagKey: d.businessUnits!.tag.key, tagValue: code },
                )
              }
            />
          ) : null}
          <div className="my-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card className="overflow-x-auto p-4">
              <CardHeader title="Top customers" />
              {d.customers.top.length ? (
                <Table aria-label="Top customers">
                  <thead>
                    <tr>
                      <Th>Customer</Th>
                      <Th>Segment</Th>
                      <Th numeric>Revenue</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.customers.top.map((c) => (
                      <Tr key={c.id}>
                        <Td>
                          <Link
                            className="text-accent hover:underline"
                            href={`/orgs/${orgId}/sales/customers/${c.id}`}
                          >
                            {c.name}
                          </Link>
                        </Td>
                        <Td className="text-xs text-fg-muted">
                          {c.segments
                            .map(
                              (s: Segment) => SEGMENT_LABEL[s].split(" (")[0],
                            )
                            .join(", ")}
                        </Td>
                        <Td numeric>
                          <Money value={c.revenue} currency={cur} />
                        </Td>
                      </Tr>
                    ))}
                  </tbody>
                </Table>
              ) : (
                <p className="mt-2 text-sm text-fg-muted">
                  No invoiced revenue in this period.
                </p>
              )}
            </Card>
            <Card className="overflow-x-auto p-4">
              <CardHeader title="Top vendors" />
              {d.vendors.top.length ? (
                <Table aria-label="Top vendors">
                  <thead>
                    <tr>
                      <Th>Vendor</Th>
                      <Th numeric>Spend</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.vendors.top.map((v) => (
                      <Tr key={v.id}>
                        <Td>
                          <Link
                            className="text-accent hover:underline"
                            href={`/orgs/${orgId}/purchases/vendors/${v.id}`}
                          >
                            {v.name}
                          </Link>
                        </Td>
                        <Td numeric>
                          <Money value={v.amount} currency={cur} />
                        </Td>
                      </Tr>
                    ))}
                  </tbody>
                </Table>
              ) : (
                <p className="mt-2 text-sm text-fg-muted">
                  No posted bills in this period.
                </p>
              )}
            </Card>
          </div>
          <AskPanel orgId={orgId} d={d} cur={cur} />
        </>
      ) : null}
    </>
  );
}

function TileCard({
  t,
  cur,
  onExplain,
}: {
  t: CommandTile;
  cur: string;
  onExplain?: () => void;
}) {
  const up = t.change
    ? !t.change.startsWith("-") && t.change !== "0.00"
    : false;
  const good =
    t.change && t.change !== "0.00" ? (t.better === "HIGHER" ? up : !up) : null;
  return (
    <Card className="flex flex-col gap-1 p-3" aria-label={t.label}>
      <span className="text-caption uppercase tracking-wide text-fg-muted">
        {t.label}
      </span>
      <span className="num text-lg font-semibold text-fg">
        <Money value={t.value} currency={cur} />
      </span>
      {t.changePercent !== null && t.change ? (
        <span
          className={`text-xs ${good === null ? "text-fg-faint" : good ? "text-positive" : "text-negative"}`}
        >
          {up ? "Up" : "Down"} {t.changePercent.replace("-", "")}% on the period
          before
        </span>
      ) : t.previous && t.change ? (
        <span className="text-xs text-fg-faint">
          Before: <Money value={t.previous} currency={cur} />
        </span>
      ) : (
        <span className="text-xs text-fg-faint">
          {t.scope === "ORG"
            ? "Whole organisation, at the period end"
            : (t.note ?? "")}
        </span>
      )}
      {onExplain ? (
        <Button
          size="sm"
          variant="ghost"
          onClick={onExplain}
          aria-label={`Explain ${t.label.toLowerCase()}`}
        >
          Explain
        </Button>
      ) : null}
    </Card>
  );
}

function SliceCard({
  title,
  rows,
  cur,
  selected,
  onPick,
}: {
  title: string;
  rows: {
    id: string;
    code: string;
    name: string;
    revenue: string;
    expenses: string;
    profit: string;
    marginPercent: string | null;
  }[];
  cur: string;
  selected?: string;
  onPick: (id: string) => void;
}) {
  return (
    <Card className="overflow-x-auto p-4">
      <CardHeader title={title} />
      {rows.length ? (
        <Table aria-label={title}>
          <thead>
            <tr>
              <Th>Name</Th>
              <Th numeric>Revenue</Th>
              <Th numeric>Costs</Th>
              <Th numeric>Profit</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <Tr key={r.id}>
                <Td>
                  <button
                    type="button"
                    className="text-start text-accent hover:underline"
                    onClick={() => onPick(r.id)}
                    aria-pressed={selected === r.id}
                  >
                    {r.code} {r.name}
                  </button>{" "}
                  {selected === r.id ? (
                    <Badge tone="accent">Filtered</Badge>
                  ) : null}
                </Td>
                <Td numeric>
                  <Money value={r.revenue} currency={cur} />
                </Td>
                <Td numeric>
                  <Money value={r.expenses} currency={cur} />
                </Td>
                <Td numeric>
                  <Money value={r.profit} currency={cur} />
                  {r.marginPercent ? (
                    <span className="block text-xs text-fg-faint">
                      {r.marginPercent}%
                    </span>
                  ) : null}
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      ) : (
        <p className="mt-2 text-sm text-fg-muted">
          Nothing tagged in this period.
        </p>
      )}
    </Card>
  );
}

function ExplainPanel({
  orgId,
  metric,
  query,
  cur,
  onClose,
}: {
  orgId: string;
  metric: Metric;
  query: string;
  cur: string;
  onClose: () => void;
}) {
  const e = useQuery({
    queryKey: ["command-center-explain", orgId, metric, query],
    queryFn: () =>
      api<Explanation>(
        `/v1/orgs/${orgId}/command-center/explain/${metric}${query ? `?${query}` : ""}`,
      ),
  });
  const x = e.data;
  return (
    <Card className="mb-4 p-4" aria-label="Explanation">
      <CardHeader
        title="Why the figure moved"
        actions={
          <Button size="sm" variant="ghost" onClick={onClose}>
            Close
          </Button>
        }
      />
      <ErrorAlert title="Could not explain the figure" error={e.error} />
      {x ? (
        <div className="mt-3 flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat
              label="This period"
              value={<Money value={x.current} currency={cur} />}
            />
            <Stat
              label="Period before"
              value={<Money value={x.previous} currency={cur} />}
            />
            <Stat
              label="Change"
              value={<Money value={x.change} currency={cur} />}
              sub={x.percent ? `${x.percent}%` : undefined}
            />
          </div>
          <div className="overflow-x-auto">
            <h3 className="mb-2 text-sm font-semibold text-fg">
              Contributing factors
            </h3>
            <Table aria-label="Contributing factors">
              <thead>
                <tr>
                  <Th>Account</Th>
                  <Th numeric>Before</Th>
                  <Th numeric>Now</Th>
                  <Th numeric>Effect</Th>
                </tr>
              </thead>
              <tbody>
                {x.contributors.map((c) => (
                  <Tr key={c.accountId}>
                    <Td>
                      {c.code} {c.name}
                    </Td>
                    <Td numeric>
                      <Money value={c.previous} currency={cur} />
                    </Td>
                    <Td numeric>
                      <Money value={c.current} currency={cur} />
                    </Td>
                    <Td numeric>
                      <Money value={c.change} currency={cur} />
                      {c.share ? (
                        <span className="block text-xs text-fg-faint">
                          {c.share}% of the change
                        </span>
                      ) : null}
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </div>
          {x.transactions.length ? (
            <div className="overflow-x-auto">
              <h3 className="mb-2 text-sm font-semibold text-fg">
                Supporting transactions
              </h3>
              <Table aria-label="Supporting transactions">
                <thead>
                  <tr>
                    <Th>Date</Th>
                    <Th>Entry</Th>
                    <Th>Account</Th>
                    <Th numeric>Amount</Th>
                  </tr>
                </thead>
                <tbody>
                  {x.transactions.map((t, i) => (
                    <Tr key={`${t.entryId}${i}`}>
                      <Td className="whitespace-nowrap">{date(t.date)}</Td>
                      <Td>
                        <Link
                          className="text-accent hover:underline"
                          href={`/orgs/${orgId}/journals/${t.entryId}`}
                        >
                          {t.entryNumber ? `JE-${t.entryNumber}` : "Entry"}
                        </Link>{" "}
                        <span className="text-fg-muted">{t.memo ?? ""}</span>
                      </Td>
                      <Td>
                        {t.account.code} {t.account.name}
                      </Td>
                      <Td numeric>
                        <Money value={t.amount} currency={cur} />
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            </div>
          ) : null}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <h3 className="mb-2 text-sm font-semibold text-fg">
                What to look into
              </h3>
              <ul
                className="list-disc ps-5 text-sm"
                aria-label="What to look into"
              >
                {x.investigate.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="mb-2 text-sm font-semibold text-fg">
                What could be done
              </h3>
              {x.actions.length ? (
                <ul
                  className="list-disc ps-5 text-sm"
                  aria-label="What could be done"
                >
                  {x.actions.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-fg-muted">
                  Nothing needs correcting.
                </p>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </Card>
  );
}

function AskPanel({
  orgId,
  d,
  cur,
}: {
  orgId: string;
  d: CommandCenter;
  cur: string;
}) {
  const [text, setText] = useState("");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const context = () => {
    const t = (k: string) => d.tiles.find((x) => x.key === k)?.value ?? "";
    return `On my CEO dashboard for ${d.period.from} to ${d.period.to}${d.filters.departmentId || d.filters.projectId || d.filters.tagValue || d.filters.segment ? " (filtered)" : ""}, in ${cur}: revenue ${t("revenue")}, net profit ${t("netProfit")}, cash ${t("cash")}. `;
  };
  const ask = useMutation({
    mutationFn: () =>
      api<CopilotConversation>(`/v1/orgs/${orgId}/copilot/conversations`, {
        method: "POST",
        body: {
          question: `${context()}${text}`.slice(0, 2000),
          channel: "TEXT",
        },
      }),
    onSuccess: (c) => {
      setConversationId(c.id);
      setText("");
    },
  });
  const conv = useQuery({
    queryKey: ["copilot-conversation", orgId, conversationId],
    enabled: !!conversationId,
    queryFn: () =>
      api<CopilotConversation>(
        `/v1/orgs/${orgId}/copilot/conversations/${conversationId}`,
      ),
    refetchInterval: (x) =>
      x.state.data?.messages.some((m) => m.status === "PENDING") ? 1500 : false,
  });
  const answer = conv.data?.messages
    .filter((m) => m.role === "ASSISTANT")
    .at(-1);
  return (
    <Card className="mb-4 p-4">
      <CardHeader title="Ask about these figures" />
      <form
        aria-label="Ask about these figures"
        className="mt-3 flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) ask.mutate();
        }}
      >
        <Field
          label="Your question"
          hint="The period, filters and headline figures go with it."
        >
          {(x) => (
            <Textarea
              {...x}
              rows={2}
              value={text}
              maxLength={1500}
              onChange={(e) => setText(e.target.value)}
              placeholder="Why did profit fall this quarter?"
            />
          )}
        </Field>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" loading={ask.isPending} disabled={!text.trim()}>
            Ask
          </Button>
          {conversationId ? (
            <Link
              className="text-sm text-accent hover:underline"
              href={`/orgs/${orgId}/copilot`}
            >
              Continue in Copilot
            </Link>
          ) : null}
        </div>
      </form>
      <ErrorAlert title="The question was not sent" error={ask.error} />
      {answer ? (
        <div className="mt-3 text-sm" aria-live="polite">
          {answer.status === "PENDING" ? (
            <p className="text-fg-muted">Working on the answer…</p>
          ) : (
            <Markdown text={answer.text ?? ""} />
          )}
        </div>
      ) : null}
    </Card>
  );
}
