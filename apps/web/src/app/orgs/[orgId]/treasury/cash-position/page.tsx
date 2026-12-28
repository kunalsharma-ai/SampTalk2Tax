"use client";
import { useQuery } from "@tanstack/react-query";
import type {
  BankBalanceFreshness,
  CashPositionRow,
  CashPositionTotal,
} from "@talk2tax/accounting-engine";
import {
  Badge,
  Card,
  CardHeader,
  EmptyState,
  Stat,
  Table,
  Td,
  Th,
  Tr,
} from "@talk2tax/ui";
import Link from "next/link";
import { ErrorAlert } from "@/components/budgets/error-alert";
import { Money } from "@/components/money";
import { PageHeader } from "@/components/shell";
import { api } from "@/lib/api";
import { date } from "@/lib/format";
import { useOrg } from "@/lib/org";

interface Position {
  asOf: string;
  at: string;
  functionalCurrency: string;
  accounts: CashPositionRow[];
  totals: CashPositionTotal[];
  counts: {
    accounts: number;
    fromBank: number;
    current: number;
    stale: number;
  };
}
const FRESHNESS: Record<
  BankBalanceFreshness,
  { label: string; tone: "positive" | "warning" | "neutral" }
> = {
  CURRENT: { label: "Current", tone: "positive" },
  STALE: { label: "Out of date", tone: "warning" },
  NONE: { label: "Books only", tone: "neutral" },
};
const time = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

/** Treasury → Cash position (TRS-002): each bank account as the bank last reported it, against the books. */
export default function CashPositionPage() {
  const { org, orgId } = useOrg();
  const q = useQuery({
    queryKey: ["cash-position", orgId],
    queryFn: () => api<Position>(`/v1/orgs/${orgId}/treasury/cash-position`),
    refetchInterval: 5 * 60_000,
  });
  if (!org) return null;
  const p = q.data;
  const main =
    p?.totals.find((t) => t.currency === p.functionalCurrency) ?? p?.totals[0];
  return (
    <>
      <PageHeader
        title="Cash position"
        description="What each bank account holds by the bank's own latest balance, from a bank feed or the last statement with a running balance, against what the books carry. Statement lines not yet in the books explain most differences; anything left over is shown so it can be followed up."
      />
      <ErrorAlert title="Could not load the cash position" error={q.error} />
      {p ? (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
            <Stat
              label="Cash position"
              value={
                <Money
                  value={main?.position ?? "0"}
                  currency={main?.currency ?? p.functionalCurrency}
                />
              }
              tone="accent"
              sub={
                p.totals.length > 1
                  ? `Plus ${p.totals.length - 1} other currenc${p.totals.length === 2 ? "y" : "ies"}`
                  : `At ${time(p.at)}`
              }
            />
            <Stat
              label="In the books"
              value={
                <Money
                  value={main?.book ?? "0"}
                  currency={main?.currency ?? p.functionalCurrency}
                />
              }
              sub={`Posted up to ${date(p.asOf)}`}
            />
            <Stat
              label="From the bank"
              value={`${p.counts.fromBank} of ${p.counts.accounts}`}
              sub="Accounts with a bank balance"
            />
            <Stat
              label="Out of date"
              value={String(p.counts.stale)}
              tone={p.counts.stale ? "warning" : undefined}
              sub="Bank balances that need a newer statement or feed"
            />
          </div>
          <Card
            className="overflow-x-auto"
            role="region"
            aria-label="Bank balances"
          >
            <div className="p-4 pb-0">
              <CardHeader
                title="Bank balances"
                description="Position is the bank's balance where there is one, else the books'. Difference is bank less books; unexplained is what the statement lines not yet in the books do not account for."
              />
            </div>
            {p.accounts.length ? (
              <Table aria-label="Cash position by account">
                <thead>
                  <tr>
                    <Th>Account</Th>
                    <Th>Bank balance</Th>
                    <Th numeric>Books</Th>
                    <Th numeric>Position</Th>
                    <Th numeric>Difference</Th>
                    <Th numeric>Unexplained</Th>
                  </tr>
                </thead>
                <tbody>
                  {p.accounts.map((a) => (
                    <Tr key={a.id}>
                      <Td className="align-top">
                        <span className="num text-fg-muted">{a.code}</span>{" "}
                        {a.name}
                        {a.notes.length ? (
                          <ul className="mt-1 max-w-md list-disc pl-5 text-xs text-fg-muted">
                            {a.notes.map((n) => (
                              <li key={n}>{n}</li>
                            ))}
                          </ul>
                        ) : null}
                      </Td>
                      <Td className="align-top">
                        <Badge tone={FRESHNESS[a.freshness].tone}>
                          {FRESHNESS[a.freshness].label}
                        </Badge>
                        {a.bank ? (
                          <span className="mt-1 block text-xs text-fg-muted">
                            {a.bank.source === "FEED"
                              ? "Bank feed"
                              : "Statement"}{" "}
                            dated {date(a.bank.date)}, received{" "}
                            {time(a.bank.receivedAt)}
                          </span>
                        ) : null}
                        {a.unmatched.count ? (
                          <Link
                            className="mt-1 block text-xs text-accent hover:underline"
                            href={`/orgs/${orgId}/banking/${a.id}`}
                          >
                            {a.unmatched.count} line
                            {a.unmatched.count === 1 ? "" : "s"} to match
                          </Link>
                        ) : null}
                      </Td>
                      <Td numeric className="align-top">
                        <Money value={a.book} currency={a.currency} signed />
                      </Td>
                      <Td numeric className="align-top font-medium">
                        <Money
                          value={a.position}
                          currency={a.currency}
                          signed
                        />
                      </Td>
                      <Td numeric className="align-top">
                        {a.difference === null ? (
                          "—"
                        ) : (
                          <Money
                            value={a.difference}
                            currency={a.currency}
                            signed
                          />
                        )}
                      </Td>
                      <Td numeric className="align-top">
                        {a.unexplained === null ? (
                          "—"
                        ) : (
                          <span
                            className={
                              +a.unexplained !== 0 ? "text-negative" : undefined
                            }
                          >
                            <Money
                              value={a.unexplained}
                              currency={a.currency}
                              signed
                            />
                          </span>
                        )}
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            ) : (
              <EmptyState title="No bank or cash accounts">
                Add a bank account in the chart of accounts to see its position.
              </EmptyState>
            )}
          </Card>
          {p.totals.length > 1 ? (
            <Card
              className="mt-4 overflow-x-auto"
              role="region"
              aria-label="Position by currency"
            >
              <div className="p-4 pb-0">
                <CardHeader
                  title="Position by currency"
                  description="Totals in each account currency; nothing is converted."
                />
              </div>
              <Table aria-label="Position by currency">
                <thead>
                  <tr>
                    <Th>Currency</Th>
                    <Th numeric>Books</Th>
                    <Th numeric>Position</Th>
                  </tr>
                </thead>
                <tbody>
                  {p.totals.map((t) => (
                    <Tr key={t.currency}>
                      <Td>
                        {t.currency}{" "}
                        <span className="text-xs text-fg-faint">
                          {t.fromBank} of {t.accounts} from the bank
                        </span>
                      </Td>
                      <Td numeric>
                        <Money value={t.book} currency={t.currency} signed />
                      </Td>
                      <Td numeric>
                        <Money
                          value={t.position}
                          currency={t.currency}
                          signed
                        />
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            </Card>
          ) : null}
        </>
      ) : null}
    </>
  );
}
