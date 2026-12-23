"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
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
import { shortMonth } from "@/lib/loans";
import { useOrg } from "@/lib/org";
import {
  ALLOCATION_LABEL,
  FLAG_LABEL,
  type Liquidity,
  PLAN_LABEL,
  STATUS_LABEL,
  type TreasuryPolicy,
} from "@/lib/treasury-liquidity";

const days = (v: string | null) => (v === null ? "—" : `${v} days`);

export default function TreasuryLiquidityPage() {
  const { org, orgId } = useOrg();
  const q = useQuery({
    queryKey: ["treasury-liquidity", orgId],
    queryFn: () => api<Liquidity>(`/v1/orgs/${orgId}/treasury/liquidity`),
  });
  if (!org) return null;
  const cur = org.functionalCurrency;
  const l = q.data;
  const s = l ? STATUS_LABEL[l.position.status] : null;
  return (
    <>
      <PageHeader
        title="Liquidity"
        description="Cash against the reserve the business should keep, when the forecast says it runs short and what could close the gap, where cash could work harder, and how much working capital could release. Suggestions only: nothing here moves money."
        actions={
          <Link href={`/orgs/${orgId}/treasury`}>
            <Button variant="secondary">Treasury</Button>
          </Link>
        }
      />
      <ErrorAlert title="Could not load liquidity" error={q.error} />
      {l && s ? (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
            <Stat
              label="Liquidity"
              value={<Badge tone={s.tone}>{s.label}</Badge>}
              tone={s.tone}
              sub={l.position.reasons[0]}
            />
            <Stat
              label="Cash and bank"
              value={<Money value={l.position.cash} currency={cur} signed />}
              tone="accent"
              sub={
                l.position.coverMonths
                  ? `${l.position.coverMonths} months of cash costs`
                  : "No cash costs in the last 3 months"
              }
            />
            <Stat
              label="Recommended reserve"
              value={<Money value={l.reserve.recommended} currency={cur} />}
              sub={
                <>
                  Headroom{" "}
                  <Money value={l.position.headroom} currency={cur} signed />
                </>
              }
            />
            <Stat
              label="Runway"
              value={
                l.position.runwayMonths
                  ? `${l.position.runwayMonths} months`
                  : "—"
              }
              sub={
                +l.workingCapital.monthlyCashChange < 0 ? (
                  <>
                    Cash falls{" "}
                    <Money
                      value={l.workingCapital.monthlyCashChange.replace(
                        "-",
                        "",
                      )}
                      currency={cur}
                    />{" "}
                    a month
                  </>
                ) : (
                  "Cash is not falling"
                )
              }
            />
          </div>
          {l.shortage.belowZero.base ? (
            <Alert tone="negative" title="Cash runs out">
              The forecast, after loan installments, goes below zero on{" "}
              {date(l.shortage.belowZero.base)}.
            </Alert>
          ) : l.shortage.belowReserve.base ? (
            <Alert tone="warning" title="Cash falls below the reserve">
              From {date(l.shortage.belowReserve.base)}, in{" "}
              {l.shortage.daysUntil} days. The lowest point is{" "}
              <Money
                value={l.shortage.lowest?.base ?? "0"}
                currency={cur}
                signed
              />{" "}
              on {l.shortage.lowest ? date(l.shortage.lowest.date) : "—"},{" "}
              <Money value={l.shortage.shortfall} currency={cur} /> short.
            </Alert>
          ) : null}

          <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
            <Card className="overflow-x-auto">
              <div className="p-4 pb-0">
                <CardHeader
                  title="Recommended reserve"
                  description={`What to keep in the bank: ${l.policy.reserveMonths} months of cash costs (everything in the profit and loss but depreciation, averaged over ${l.workingCapital.months.map(shortMonth).join(", ")}) plus loan installments due in the next 90 days.`}
                />
              </div>
              <Table aria-label="Reserve">
                <tbody>
                  {l.reserve.components.map((c) => (
                    <Tr key={c.label}>
                      <Td>{c.label}</Td>
                      <Td numeric>
                        <Money value={c.amount} currency={cur} />
                      </Td>
                    </Tr>
                  ))}
                  <Tr>
                    <Td className="font-medium">Reserve</Td>
                    <Td numeric className="font-medium">
                      <Money value={l.reserve.recommended} currency={cur} />
                    </Td>
                  </Tr>
                </tbody>
              </Table>
            </Card>
            <Card className="overflow-x-auto">
              <div className="p-4 pb-0">
                <CardHeader
                  title="Shortage forecast"
                  description={`The ${l.horizonDays}-day cash forecast with loan installments taken off, against zero and the reserve.`}
                />
              </div>
              <Table aria-label="Shortage forecast">
                <thead>
                  <tr>
                    <Th>Case</Th>
                    <Th>Below the reserve</Th>
                    <Th>Below zero</Th>
                  </tr>
                </thead>
                <tbody>
                  <Tr>
                    <Td>Expected</Td>
                    <Td>
                      {l.shortage.belowReserve.base
                        ? date(l.shortage.belowReserve.base)
                        : "Not in the forecast"}
                    </Td>
                    <Td>
                      {l.shortage.belowZero.base
                        ? date(l.shortage.belowZero.base)
                        : "Not in the forecast"}
                    </Td>
                  </Tr>
                  <Tr>
                    <Td>Cautious</Td>
                    <Td>
                      {l.shortage.belowReserve.low
                        ? date(l.shortage.belowReserve.low)
                        : "Not in the forecast"}
                    </Td>
                    <Td>
                      {l.shortage.belowZero.low
                        ? date(l.shortage.belowZero.low)
                        : "Not in the forecast"}
                    </Td>
                  </Tr>
                </tbody>
              </Table>
              <p className="px-4 py-3 text-sm text-fg-muted">
                Loan installments taken off:{" "}
                <Money value={l.shortage.extraOutflows} currency={cur} />.{" "}
                <Link
                  className="text-accent hover:underline"
                  href={`/orgs/${orgId}/planning/cash-flow`}
                >
                  Open the cash forecast
                </Link>
              </p>
            </Card>
          </div>

          {l.shortage.belowReserve.base ? (
            <Card className="mt-4 overflow-x-auto">
              <div className="p-4 pb-0">
                <CardHeader
                  title="What could close the gap"
                  description={
                    l.shortage.coversShortfall
                      ? "These would cover the shortfall if they moved before the shortage."
                      : "Even all of these would not cover the shortfall: look at financing or cutting costs too."
                  }
                />
              </div>
              {l.shortage.levers.length ? (
                <Table aria-label="Shortage levers">
                  <thead>
                    <tr>
                      <Th>Action</Th>
                      <Th>Document</Th>
                      <Th>Reason</Th>
                      <Th numeric>Amount</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {l.shortage.levers.map((x) => (
                      <Tr key={x.id}>
                        <Td>
                          {x.kind === "CHASE_RECEIVABLE"
                            ? "Chase payment"
                            : "Ask for a later date"}
                        </Td>
                        <Td>
                          {x.number}{" "}
                          <span className="text-fg-muted">{x.contactName}</span>
                        </Td>
                        <Td className="text-sm text-fg-muted">{x.reason}</Td>
                        <Td numeric>
                          <Money value={x.amount} currency={cur} />
                        </Td>
                      </Tr>
                    ))}
                  </tbody>
                </Table>
              ) : (
                <EmptyState title="No invoices or bills to move">
                  Nothing due before the shortage is expected after it.
                </EmptyState>
              )}
            </Card>
          ) : null}

          <Card className="mt-4 overflow-x-auto">
            <div className="p-4 pb-0">
              <CardHeader
                title="Bank account visibility"
                description={`Each account's balance in the books and how current it is. A statement older than ${l.policy.staleStatementDays} days is stale. ${l.banks.currentShare === null ? "" : `${l.banks.currentShare}% of cash is in accounts with a current statement.`}`}
              />
            </div>
            <Table aria-label="Bank accounts">
              <thead>
                <tr>
                  <Th>Account</Th>
                  <Th>Last statement</Th>
                  <Th>Last reconciled</Th>
                  <Th>Checks</Th>
                  <Th numeric>Balance</Th>
                </tr>
              </thead>
              <tbody>
                {l.banks.accounts.map((a) => (
                  <Tr key={a.id}>
                    <Td>
                      <span className="num text-fg-muted">{a.code}</span>{" "}
                      {a.name}{" "}
                      <span className="text-xs text-fg-faint">
                        {a.kind === "CASH" ? "Cash" : a.currency}
                      </span>
                    </Td>
                    <Td className="whitespace-nowrap">
                      {a.kind === "CASH"
                        ? "—"
                        : a.lastStatementDate
                          ? date(a.lastStatementDate)
                          : "None"}
                    </Td>
                    <Td className="whitespace-nowrap">
                      {a.kind === "CASH"
                        ? "—"
                        : a.lastReconciledDate
                          ? date(a.lastReconciledDate)
                          : "Never"}
                    </Td>
                    <Td>
                      <div className="flex flex-wrap gap-1">
                        {a.flags.length ? (
                          a.flags.map((f) => (
                            <span key={f} title={l.banks.flagText[f]}>
                              <Badge
                                tone={
                                  f === "OVERDRAWN" ? "negative" : "warning"
                                }
                              >
                                {FLAG_LABEL[f]}
                              </Badge>
                            </span>
                          ))
                        ) : (
                          <Badge tone="positive">Current</Badge>
                        )}
                      </div>
                    </Td>
                    <Td numeric>
                      {a.currency !== cur ? (
                        <>
                          <Money
                            value={a.balance}
                            currency={a.currency}
                            signed
                          />{" "}
                          <span className="text-xs text-fg-faint">
                            (
                            <Money
                              value={a.functionalBalance}
                              currency={cur}
                              signed
                            />
                            )
                          </span>
                        </>
                      ) : (
                        <Money
                          value={a.functionalBalance}
                          currency={cur}
                          signed
                        />
                      )}
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </Card>

          <Card className="mt-4 overflow-x-auto">
            <div className="p-4 pb-0">
              <CardHeader
                title="Cash allocation suggestions"
                description={`Where cash could work harder or is in the wrong place. ${l.note}`}
              />
            </div>
            {l.allocation.suggestions.length ? (
              <Table aria-label="Allocation suggestions">
                <thead>
                  <tr>
                    <Th>Suggestion</Th>
                    <Th>From</Th>
                    <Th>To</Th>
                    <Th>Why</Th>
                    <Th numeric>Amount</Th>
                  </tr>
                </thead>
                <tbody>
                  {l.allocation.suggestions.map((x, i) => (
                    <Tr key={`${x.kind}-${i}`}>
                      <Td className="whitespace-nowrap font-medium">
                        {ALLOCATION_LABEL[x.kind]}
                      </Td>
                      <Td>{x.from?.name ?? "—"}</Td>
                      <Td>
                        {x.to?.name ??
                          (x.kind === "PLACE_SURPLUS"
                            ? "A fixed deposit or sweep"
                            : "—")}
                      </Td>
                      <Td className="text-sm text-fg-muted">{x.reason}</Td>
                      <Td numeric>
                        <Money value={x.amount} currency={cur} />
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            ) : (
              <EmptyState title="Nothing to move">
                Cash sits where it is needed.
              </EmptyState>
            )}
            <p className="px-4 py-3 text-sm text-fg-muted">
              Surplus <Money value={l.allocation.surplus} currency={cur} />{" "}
              after the reserve and{" "}
              <Money value={l.allocation.needs30} currency={cur} /> of net
              payments in the next 30 days.{" "}
              <Link
                className="text-accent hover:underline"
                href={`/orgs/${orgId}/deposits`}
              >
                Fixed deposits
              </Link>
            </p>
          </Card>

          <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
            <Card className="overflow-x-auto">
              <div className="p-4 pb-0">
                <CardHeader
                  title="Working capital"
                  description="Today's balances against the flows of the last three complete months. Receivables and payables include GST, so the days read a little high."
                />
              </div>
              <Table aria-label="Working capital">
                <tbody>
                  <Tr>
                    <Td>Working capital</Td>
                    <Td numeric>
                      <Money
                        value={l.workingCapital.workingCapital}
                        currency={cur}
                        signed
                      />
                    </Td>
                  </Tr>
                  <Tr>
                    <Td>Current ratio</Td>
                    <Td numeric>{l.workingCapital.currentRatio ?? "—"}</Td>
                  </Tr>
                  <Tr>
                    <Td>Quick ratio</Td>
                    <Td numeric>{l.workingCapital.quickRatio ?? "—"}</Td>
                  </Tr>
                  <Tr>
                    <Td>Cash ratio</Td>
                    <Td numeric>{l.workingCapital.cashRatio ?? "—"}</Td>
                  </Tr>
                  <Tr>
                    <Td>
                      Days sales outstanding{" "}
                      <span className="text-xs text-fg-faint">
                        target {l.policy.targetDso}
                      </span>
                    </Td>
                    <Td numeric>{days(l.workingCapital.dso)}</Td>
                  </Tr>
                  <Tr>
                    <Td>
                      Days payables outstanding{" "}
                      <span className="text-xs text-fg-faint">
                        target {l.policy.targetDpo}
                      </span>
                    </Td>
                    <Td numeric>{days(l.workingCapital.dpo)}</Td>
                  </Tr>
                  <Tr>
                    <Td>
                      Days of stock{" "}
                      <span className="text-xs text-fg-faint">
                        target {l.policy.targetDio}
                      </span>
                    </Td>
                    <Td numeric>{days(l.workingCapital.dio)}</Td>
                  </Tr>
                  <Tr>
                    <Td className="font-medium">Cash conversion cycle</Td>
                    <Td numeric className="font-medium">
                      {days(l.workingCapital.cashConversionCycle)}
                    </Td>
                  </Tr>
                </tbody>
              </Table>
            </Card>
            <Card className="overflow-x-auto">
              <div className="p-4 pb-0">
                <CardHeader
                  title="Working capital plan"
                  description="The cash each step releases once, when the target is reached. Faster collection and chasing old invoices free the same money, so the total counts the larger."
                />
              </div>
              {l.plan.actions.length ? (
                <>
                  <ul className="flex flex-col gap-3 px-4 pb-2">
                    {l.plan.actions.map((a) => (
                      <li
                        key={a.kind}
                        className="rounded border border-line p-3"
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-medium">
                            {PLAN_LABEL[a.kind]}
                          </span>
                          <Money value={a.cashReleased} currency={cur} />
                        </div>
                        {a.current !== null ? (
                          <p className="text-sm text-fg-muted">
                            From {a.current} to {a.target} days
                          </p>
                        ) : null}
                        <ul className="mt-1 list-disc pl-5 text-sm text-fg-muted">
                          {a.steps.map((st) => (
                            <li key={st}>{st}</li>
                          ))}
                        </ul>
                      </li>
                    ))}
                  </ul>
                  <p className="px-4 pb-4 text-sm">
                    Cash released:{" "}
                    <span className="font-medium">
                      <Money value={l.plan.total} currency={cur} />
                    </span>
                  </p>
                </>
              ) : (
                <EmptyState title="On target">
                  Collection, payment and stock days are within the targets.
                </EmptyState>
              )}
            </Card>
          </div>
          <PolicyCard policy={l.policy} currency={cur} />
        </>
      ) : null}
    </>
  );
}

function PolicyCard({
  policy,
  currency,
}: {
  policy: TreasuryPolicy;
  currency: string;
}) {
  const { orgId } = useOrg();
  const qc = useQueryClient();
  const p = useQuery({
    queryKey: ["treasury-policy", orgId],
    queryFn: () =>
      api<TreasuryPolicy & { can: { manage: boolean } }>(
        `/v1/orgs/${orgId}/treasury/liquidity/policy`,
      ),
  });
  const [form, setForm] = useState<Record<keyof TreasuryPolicy, string> | null>(
    null,
  );
  const v = form ?? {
    reserveMonths: String(policy.reserveMonths),
    targetDso: String(policy.targetDso),
    targetDpo: String(policy.targetDpo),
    targetDio: String(policy.targetDio),
    staleStatementDays: String(policy.staleStatementDays),
    depositStep: policy.depositStep,
  };
  const save = useMutation({
    mutationFn: () =>
      api(`/v1/orgs/${orgId}/treasury/liquidity/policy`, {
        method: "PUT",
        body: {
          reserveMonths: Number(v.reserveMonths),
          targetDso: Number(v.targetDso),
          targetDpo: Number(v.targetDpo),
          targetDio: Number(v.targetDio),
          staleStatementDays: Number(v.staleStatementDays),
          depositStep: v.depositStep.trim(),
        },
      }),
    onSuccess: () => {
      setForm(null);
      void qc.invalidateQueries({ queryKey: ["treasury-policy", orgId] });
      void qc.invalidateQueries({ queryKey: ["treasury-liquidity", orgId] });
    },
  });
  const can = !!p.data?.can.manage;
  const set =
    (k: keyof TreasuryPolicy) => (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm({ ...v, [k]: e.target.value });
  return (
    <Card className="mt-4">
      <CardHeader
        title="Liquidity settings"
        description="How many months of costs the reserve covers, the working capital targets, and when a bank statement counts as stale."
      />
      <form
        className="grid grid-cols-2 items-end gap-3 px-4 pb-4 md:grid-cols-3 xl:grid-cols-6"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <Field label="Reserve (months)">
          {(f) => (
            <Input
              {...f}
              inputMode="numeric"
              className="num"
              disabled={!can}
              value={v.reserveMonths}
              onChange={set("reserveMonths")}
            />
          )}
        </Field>
        <Field label="Target DSO (days)">
          {(f) => (
            <Input
              {...f}
              inputMode="numeric"
              className="num"
              disabled={!can}
              value={v.targetDso}
              onChange={set("targetDso")}
            />
          )}
        </Field>
        <Field label="Target DPO (days)">
          {(f) => (
            <Input
              {...f}
              inputMode="numeric"
              className="num"
              disabled={!can}
              value={v.targetDpo}
              onChange={set("targetDpo")}
            />
          )}
        </Field>
        <Field label="Target stock days">
          {(f) => (
            <Input
              {...f}
              inputMode="numeric"
              className="num"
              disabled={!can}
              value={v.targetDio}
              onChange={set("targetDio")}
            />
          )}
        </Field>
        <Field label="Statement stale after (days)">
          {(f) => (
            <Input
              {...f}
              inputMode="numeric"
              className="num"
              disabled={!can}
              value={v.staleStatementDays}
              onChange={set("staleStatementDays")}
            />
          )}
        </Field>
        <Field label={`Deposit step (${currency})`}>
          {(f) => (
            <Input
              {...f}
              inputMode="decimal"
              className="num"
              disabled={!can}
              value={v.depositStep}
              onChange={set("depositStep")}
            />
          )}
        </Field>
        {can ? (
          <Button
            type="submit"
            variant="secondary"
            loading={save.isPending}
            disabled={form === null}
          >
            Save settings
          </Button>
        ) : null}
      </form>
      <div className="px-4 pb-4">
        <ErrorAlert title="Not saved" error={save.error} />
      </div>
    </Card>
  );
}
