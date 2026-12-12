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
import { useState } from "react";
import { ErrorAlert } from "@/components/budgets/error-alert";
import { Money } from "@/components/money";
import { PageHeader } from "@/components/shell";
import { api } from "@/lib/api";
import { date, today } from "@/lib/format";
import type { InvestmentDetail } from "@/lib/investments";
import { useOrg } from "@/lib/org";

type Kind = "BUY" | "SELL" | "INCOME" | "PRICE";
const LABEL: Record<Kind, string> = {
  BUY: "Purchase",
  SELL: "Sale",
  INCOME: "Income",
  PRICE: "Price",
};

export default function InvestmentPage() {
  const { org, orgId } = useOrg();
  const { investmentId } = useParams<{ investmentId: string }>();
  const qc = useQueryClient();
  const base = `/v1/orgs/${orgId}/investments/${investmentId}`;
  const q = useQuery({
    queryKey: ["investment", orgId, investmentId],
    queryFn: () => api<InvestmentDetail>(base),
  });
  const [f, setF] = useState({
    kind: "BUY" as Kind,
    date: today(),
    units: "",
    amount: "",
    price: "",
    incomeKind: "DIVIDEND",
  });
  const done = (d: InvestmentDetail) => {
    qc.setQueryData(["investment", orgId, investmentId], d);
    void qc.invalidateQueries({ queryKey: ["investments", orgId] });
  };
  const record = useMutation({
    mutationFn: () =>
      api<InvestmentDetail>(`${base}/events`, {
        method: "POST",
        body: {
          kind: f.kind,
          date: f.date,
          units: f.kind === "BUY" || f.kind === "SELL" ? f.units : null,
          amount: f.kind === "PRICE" ? null : f.amount,
          price: f.kind === "PRICE" ? f.price : null,
          incomeKind: f.kind === "INCOME" ? f.incomeKind : null,
        },
      }),
    onSuccess: (d) => {
      setF((x) => ({ ...x, units: "", amount: "", price: "" }));
      done(d);
    },
  });
  const reverse = useMutation({
    mutationFn: (id: string) =>
      api<InvestmentDetail>(`${base}/events/${id}/reverse`, {
        method: "POST",
        body: { date: today() },
      }),
    onSuccess: done,
  });
  if (!org) return null;
  const cur = org.functionalCurrency;
  const i = q.data;
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) =>
    setF((x) => ({ ...x, [k]: e.target.value }));
  return (
    <>
      <PageHeader
        title={i ? `${i.number} ${i.name}` : "Investment"}
        description={
          i
            ? `${i.kindLabel} · ${i.issuer}${i.identifier ? ` · ${i.identifier}` : ""}${i.maturityDate ? ` · matures ${date(i.maturityDate)}` : ""}${i.couponRate ? ` · ${i.couponRate}% a year` : ""}`
            : undefined
        }
        actions={
          <Link href={`/orgs/${orgId}/investments`}>
            <Button variant="secondary">All investments</Button>
          </Link>
        }
      />
      <ErrorAlert title="Could not load the investment" error={q.error} />
      {i ? (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
            <Stat
              label="Units held"
              value={i.position.units}
              tone="accent"
              sub={
                i.position.averageCost
                  ? `Average cost ${i.position.averageCost} a unit`
                  : "Nothing held"
              }
            />
            <Stat
              label="Cost"
              value={<Money value={i.position.cost} currency={cur} />}
              sub={
                <>
                  Invested in all{" "}
                  <Money value={i.position.invested} currency={cur} />
                </>
              }
            />
            <Stat
              label="Value"
              value={
                i.position.marketValue === null ? (
                  "No price"
                ) : (
                  <Money value={i.position.marketValue} currency={cur} />
                )
              }
              tone={
                i.position.unrealised !== null &&
                Number(i.position.unrealised) < 0
                  ? "negative"
                  : "positive"
              }
              sub={
                i.position.unrealised === null ? (
                  "Record a price to see it"
                ) : (
                  <>
                    Not yet realised{" "}
                    <Money
                      value={i.position.unrealised}
                      currency={cur}
                      signed
                    />
                  </>
                )
              }
            />
            <Stat
              label="Gains and income"
              value={
                <Money value={i.position.realised} currency={cur} signed />
              }
              tone="violet"
              sub={
                <>
                  Income <Money value={i.position.income} currency={cur} />
                </>
              }
            />
          </div>
          {i.flags.length ? (
            <div className="mb-4 flex flex-wrap gap-2">
              {i.flags.map((fl) => (
                <Badge
                  key={fl.kind}
                  tone={fl.severity === "WARNING" ? "warning" : "neutral"}
                >
                  {fl.detail}
                </Badge>
              ))}
            </div>
          ) : null}
          {i.can.manage ? (
            <Card className="mb-4 p-4">
              <CardHeader
                title="Record a trade or price"
                description="Purchases, sales and income are posted to the books on their date. A price is kept to value the holding and is not posted."
              />
              <form
                className="mt-3 flex flex-wrap items-end gap-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  record.mutate();
                }}
              >
                <Field label="What">
                  {(p) => (
                    <Select {...p} value={f.kind} onChange={set("kind")}>
                      {(Object.keys(LABEL) as Kind[]).map((k) => (
                        <option key={k} value={k}>
                          {LABEL[k]}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
                <Field label="Date">
                  {(p) => (
                    <Input
                      {...p}
                      type="date"
                      value={f.date}
                      max={today()}
                      onChange={set("date")}
                    />
                  )}
                </Field>
                {f.kind === "BUY" || f.kind === "SELL" ? (
                  <Field label="Units">
                    {(p) => (
                      <Input
                        {...p}
                        className="w-32 num"
                        inputMode="decimal"
                        value={f.units}
                        onChange={set("units")}
                      />
                    )}
                  </Field>
                ) : null}
                {f.kind === "PRICE" ? (
                  <Field label="Price per unit">
                    {(p) => (
                      <Input
                        {...p}
                        className="w-32 num"
                        inputMode="decimal"
                        value={f.price}
                        onChange={set("price")}
                      />
                    )}
                  </Field>
                ) : (
                  <Field
                    label={
                      f.kind === "BUY"
                        ? "Total cost"
                        : f.kind === "SELL"
                          ? "Net proceeds"
                          : "Amount received"
                    }
                    hint={
                      f.kind === "BUY"
                        ? "Including charges"
                        : f.kind === "SELL"
                          ? "After charges"
                          : undefined
                    }
                  >
                    {(p) => (
                      <Input
                        {...p}
                        className="w-40 num"
                        inputMode="decimal"
                        value={f.amount}
                        onChange={set("amount")}
                      />
                    )}
                  </Field>
                )}
                {f.kind === "INCOME" ? (
                  <Field label="Income is">
                    {(p) => (
                      <Select
                        {...p}
                        value={f.incomeKind}
                        onChange={set("incomeKind")}
                      >
                        <option value="DIVIDEND">Dividend</option>
                        <option value="INTEREST">Interest</option>
                        <option value="OTHER">Other</option>
                      </Select>
                    )}
                  </Field>
                ) : null}
                <Button type="submit" loading={record.isPending}>
                  Record
                </Button>
              </form>
              <div className="mt-2">
                <ErrorAlert title="Not recorded" error={record.error} />
              </div>
            </Card>
          ) : null}
          <Card className="overflow-x-auto">
            <div className="p-4 pb-0">
              <CardHeader
                title="Trades and prices"
                description="Every purchase, sale, income receipt and price, oldest first. Only the latest trade can be reversed; a price can be withdrawn."
              />
            </div>
            <ErrorAlert title="Not reversed" error={reverse.error} />
            {i.events.length ? (
              <Table aria-label="Trades and prices">
                <thead>
                  <tr>
                    <Th>Date</Th>
                    <Th>What</Th>
                    <Th numeric>Units</Th>
                    <Th numeric>Amount</Th>
                    <Th numeric>Cost of units sold</Th>
                    <Th numeric>Gain or loss</Th>
                    <Th>Journal</Th>
                    <Th />
                  </tr>
                </thead>
                <tbody>
                  {i.events.map((e) => (
                    <Tr key={e.id}>
                      <Td>{date(e.date)}</Td>
                      <Td>
                        {LABEL[e.kind]}
                        {e.kind === "INCOME" && e.incomeKind ? (
                          <span className="text-xs text-fg-faint">
                            {" "}
                            {e.incomeKind.toLowerCase()}
                          </span>
                        ) : null}{" "}
                        {e.reversedOn ? (
                          <Badge tone="warning">
                            {e.kind === "PRICE"
                              ? "Withdrawn"
                              : `Reversed ${date(e.reversedOn)}`}
                          </Badge>
                        ) : null}
                      </Td>
                      <Td numeric className="num">
                        {e.units ?? "—"}
                      </Td>
                      <Td numeric>
                        {e.kind === "PRICE" ? (
                          <span className="num">{e.price} a unit</span>
                        ) : (
                          <Money value={e.amount!} currency={cur} />
                        )}
                      </Td>
                      <Td numeric>
                        {e.cost ? <Money value={e.cost} currency={cur} /> : "—"}
                      </Td>
                      <Td numeric>
                        {e.gain ? (
                          <Money value={e.gain} currency={cur} signed />
                        ) : (
                          "—"
                        )}
                      </Td>
                      <Td>
                        {e.entryId ? (
                          <Link
                            className="text-accent hover:underline"
                            href={`/orgs/${orgId}/journals/${e.entryId}`}
                          >
                            Open
                          </Link>
                        ) : (
                          <span className="text-fg-faint">Not posted</span>
                        )}
                      </Td>
                      <Td>
                        {i.can.manage && e.canReverse ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label={`Reverse the ${LABEL[e.kind].toLowerCase()} on ${date(e.date)}`}
                            disabled={reverse.isPending}
                            onClick={() => reverse.mutate(e.id)}
                          >
                            {e.kind === "PRICE" ? "Withdraw" : "Reverse"}
                          </Button>
                        ) : null}
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            ) : (
              <EmptyState title="Nothing recorded yet">
                Record the purchase first.
              </EmptyState>
            )}
          </Card>
        </>
      ) : null}
    </>
  );
}
