"use client";
import { useQuery } from "@tanstack/react-query";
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
import { Money } from "@/components/money";
import { PageHeader } from "@/components/shell";
import { api } from "@/lib/api";
import { date } from "@/lib/format";
import type { FxRisk } from "@/lib/fx-risk";
import { useOrg } from "@/lib/org";

const DEFAULTS = { movePercent: "3", maxOpen: "0", lossAmount: "0" };

function pct(v: string | null) {
  if (v === null) return <span className="text-fg-faint">—</span>;
  const n = Number(v); // not money
  return (
    <span className={n > 0 ? "text-positive" : n < 0 ? "text-negative" : ""}>
      {n > 0 ? "+" : ""}
      {v}%
    </span>
  );
}

export default function CurrencyRiskPage() {
  const { org, orgId } = useOrg();
  const [draft, setDraft] = useState(DEFAULTS);
  const [limits, setLimits] = useState(DEFAULTS);
  const q = useQuery({
    queryKey: ["fx-risk", orgId, limits],
    queryFn: () =>
      api<FxRisk>(
        `/v1/orgs/${orgId}/fx/risk?movePercent=${encodeURIComponent(limits.movePercent)}&maxOpen=${encodeURIComponent(limits.maxOpen)}&lossAmount=${encodeURIComponent(limits.lossAmount)}`,
      ),
  });
  if (!org) return null;
  const cur = org.functionalCurrency;
  const r = q.data;
  const critical =
    r?.findings.filter((f) => f.severity === "CRITICAL").length ?? 0;
  return (
    <>
      <PageHeader
        title="Currency risk"
        description={`What the business holds and owes in other currencies, valued in ${cur} at the latest rates, how those rates moved, and what a 5% or 10% move would do to the books. Talk2Tax watches and warns: it never buys, sells or hedges currency.`}
        actions={
          <Link href={`/orgs/${orgId}/fx`}>
            <Button variant="secondary">Exchange rates</Button>
          </Link>
        }
      />
      <ErrorAlert title="Could not load the currency risk" error={q.error} />
      {r ? (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
            <Stat
              label="Net position"
              value={<Money value={r.totals.net} currency={cur} signed />}
              tone="accent"
              sub={`${r.totals.open} ${r.totals.open === 1 ? "currency" : "currencies"} open on ${date(r.asOf)}`}
            />
            <Stat
              label="Unrealised gain or loss"
              value={
                <Money value={r.totals.unrealised} currency={cur} signed />
              }
              tone={Number(r.totals.unrealised) < 0 ? "negative" : "positive"}
              sub="Latest rates against what the books carry"
            />
            <Stat
              label="A 10% fall would change"
              value={
                <Money
                  value={
                    r.sensitivity.totals.find((t) => t.shock === "-10")
                      ?.change ?? "0"
                  }
                  currency={cur}
                  signed
                />
              }
              tone="violet"
              sub="Every currency moving together"
            />
            <Stat
              label="Warnings"
              value={String(r.findings.length)}
              tone={
                critical
                  ? "negative"
                  : r.findings.length
                    ? "warning"
                    : "positive"
              }
              sub={
                critical ? `${critical} critical` : "Against the limits below"
              }
            />
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <Card className="overflow-x-auto xl:col-span-2">
              <div className="p-4 pb-0">
                <CardHeader
                  title="Positions by currency"
                  description="Foreign-currency balances in the books. Assets less liabilities; a negative position means more is owed than held."
                />
              </div>
              {r.positions.length ? (
                <Table aria-label="Currency positions">
                  <thead>
                    <tr>
                      <Th>Currency</Th>
                      <Th numeric>Net in currency</Th>
                      <Th numeric>Rate</Th>
                      <Th numeric>At the rate</Th>
                      <Th numeric>In the books</Th>
                      <Th numeric>Difference</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.positions.map((p) => (
                      <Tr key={p.currency}>
                        <Td>
                          {p.currency}{" "}
                          <span className="text-xs text-fg-faint">
                            {p.accounts}{" "}
                            {p.accounts === 1 ? "account" : "accounts"}
                          </span>
                        </Td>
                        <Td numeric>
                          <Money
                            value={p.foreign}
                            currency={p.currency}
                            signed
                          />
                        </Td>
                        <Td numeric className="num">
                          {p.rate ?? (
                            <span className="text-fg-faint">No rate</span>
                          )}
                          {p.rateDate ? (
                            <span className="block whitespace-nowrap text-xs text-fg-faint">
                              {date(p.rateDate)}
                            </span>
                          ) : null}
                        </Td>
                        <Td numeric>
                          {p.atRate === null ? (
                            "—"
                          ) : (
                            <Money value={p.atRate} currency={cur} signed />
                          )}
                        </Td>
                        <Td numeric>
                          <Money value={p.carried} currency={cur} signed />
                        </Td>
                        <Td numeric>
                          {p.unrealised === null ? (
                            "—"
                          ) : (
                            <Money value={p.unrealised} currency={cur} signed />
                          )}
                        </Td>
                      </Tr>
                    ))}
                  </tbody>
                </Table>
              ) : (
                <EmptyState title="No foreign-currency balances">
                  Post journals with lines in another currency, such as a USD
                  bank account or an invoice in EUR, and the position appears
                  here.
                </EmptyState>
              )}
            </Card>

            <Card className="overflow-x-auto xl:col-span-2">
              <div className="p-4 pb-0">
                <CardHeader
                  title="If rates move"
                  description={`Change in ${cur} value of each position if its rate moved by the percentage shown.`}
                />
              </div>
              {r.sensitivity.rows.length ? (
                <Table aria-label="Rate sensitivity">
                  <thead>
                    <tr>
                      <Th>Currency</Th>
                      {r.sensitivity.totals.map((t) => (
                        <Th key={t.shock} numeric>
                          {Number(t.shock) > 0 ? "+" : ""}
                          {t.shock}%
                        </Th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {r.sensitivity.rows.map((row) => (
                      <Tr key={row.currency}>
                        <Td>{row.currency}</Td>
                        {row.effects.map((e) => (
                          <Td key={e.shock} numeric>
                            <Money value={e.change} currency={cur} signed />
                          </Td>
                        ))}
                      </Tr>
                    ))}
                    <tr className="border-t border-line">
                      <Td className="font-semibold">All together</Td>
                      {r.sensitivity.totals.map((t) => (
                        <Td key={t.shock} numeric className="font-semibold">
                          <Money value={t.change} currency={cur} signed />
                        </Td>
                      ))}
                    </tr>
                  </tbody>
                </Table>
              ) : (
                <EmptyState title="Nothing to move">
                  Positions need a recorded rate before their sensitivity can be
                  worked out.
                </EmptyState>
              )}
            </Card>

            <Card className="overflow-x-auto">
              <div className="p-4 pb-0">
                <CardHeader
                  title="Rate movements"
                  description={`Rates are ${cur} per one unit. Change of the latest rate against the rate 30 and 90 days before it.`}
                />
              </div>
              {r.moves.length ? (
                <Table aria-label="Rate movements">
                  <thead>
                    <tr>
                      <Th>Currency</Th>
                      <Th numeric>Latest</Th>
                      <Th numeric>30 days</Th>
                      <Th numeric>90 days</Th>
                      <Th numeric>90-day range</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.moves.map((m) => (
                      <Tr key={m.currency}>
                        <Td>{m.currency}</Td>
                        <Td numeric className="num">
                          {m.latest ? (
                            <>
                              {m.latest.rate}
                              <span className="block text-xs text-fg-faint">
                                {m.ageDays === 0
                                  ? "Today"
                                  : `${m.ageDays} ${m.ageDays === 1 ? "day" : "days"} old`}
                              </span>
                            </>
                          ) : (
                            <span className="text-fg-faint">No rate</span>
                          )}
                        </Td>
                        <Td numeric>{pct(m.change30)}</Td>
                        <Td numeric>{pct(m.change90)}</Td>
                        <Td numeric className="num">
                          {m.low90 && m.high90
                            ? `${m.low90} – ${m.high90}`
                            : "—"}
                        </Td>
                      </Tr>
                    ))}
                  </tbody>
                </Table>
              ) : (
                <EmptyState title="No rates yet">
                  Record exchange rates to follow how they move.
                </EmptyState>
              )}
            </Card>

            <Card>
              <div className="p-4 pb-0">
                <CardHeader
                  title="Currency warnings"
                  description="Open positions over the limit, rates that moved sharply, revaluation losses, and rates that are missing or out of date. The same checks run as the 'Foreign-currency exposure' alert."
                />
              </div>
              <form
                className="flex flex-wrap items-end gap-3 px-4 pt-3"
                onSubmit={(ev) => {
                  ev.preventDefault();
                  setLimits(draft);
                }}
              >
                <Field label="Rate move over (%)" hint="In 30 days">
                  {(p) => (
                    <Input
                      {...p}
                      className="w-24 num"
                      inputMode="decimal"
                      value={draft.movePercent}
                      onChange={(ev) =>
                        setDraft({ ...draft, movePercent: ev.target.value })
                      }
                    />
                  )}
                </Field>
                <Field
                  label={`Open position limit (${cur})`}
                  hint="0 = no limit"
                >
                  {(p) => (
                    <Input
                      {...p}
                      className="w-36 num"
                      inputMode="decimal"
                      value={draft.maxOpen}
                      onChange={(ev) =>
                        setDraft({ ...draft, maxOpen: ev.target.value })
                      }
                    />
                  )}
                </Field>
                <Field label={`Loss over (${cur})`} hint="0 = off">
                  {(p) => (
                    <Input
                      {...p}
                      className="w-36 num"
                      inputMode="decimal"
                      value={draft.lossAmount}
                      onChange={(ev) =>
                        setDraft({ ...draft, lossAmount: ev.target.value })
                      }
                    />
                  )}
                </Field>
                <Button
                  type="submit"
                  variant="secondary"
                  loading={q.isFetching}
                >
                  Check
                </Button>
              </form>
              <div className="p-4">
                {r.findings.length ? (
                  <ul className="space-y-3" aria-label="Currency warnings">
                    {r.findings.map((f, i) => (
                      <li
                        key={`${f.kind}-${f.currency}-${i}`}
                        className="rounded-md border border-line p-3"
                      >
                        <div className="flex items-center gap-2">
                          <Badge
                            tone={
                              f.severity === "CRITICAL" ? "negative" : "warning"
                            }
                          >
                            {f.severity === "CRITICAL" ? "Critical" : "Warning"}
                          </Badge>
                          <span className="font-medium">{f.title}</span>
                        </div>
                        <p className="mt-1 text-sm text-fg-muted">
                          {f.detail}
                          {f.amount ? (
                            <>
                              {" "}
                              {f.kind === "OVER_LIMIT"
                                ? "Over by"
                                : "Loss of"}{" "}
                              <Money value={f.amount} currency={cur} />.
                            </>
                          ) : null}
                        </p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p role="status" className="text-sm text-positive">
                    No currency warnings against these limits.
                  </p>
                )}
                <p className="mt-3 text-sm text-fg-muted">
                  To be told when this changes, turn on the Foreign-currency
                  exposure check on{" "}
                  <Link
                    className="text-accent hover:underline"
                    href={`/orgs/${orgId}/alerts`}
                  >
                    Alerts
                  </Link>
                  .
                </p>
              </div>
            </Card>
          </div>
          <p className="mt-4 text-sm text-fg-muted">{r.note}</p>
        </>
      ) : null}
    </>
  );
}
