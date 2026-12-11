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
import type {
  InventoryAccounts,
  LandedCostBatch,
  LandedCostReceipt,
} from "@/lib/inventory";
import { today } from "@/lib/loans";
import { useOrg } from "@/lib/org";

/** Freight, duty and handling spread over stock receipts (INV-009). */
export default function LandedCostsPage() {
  const { org, orgId } = useOrg();
  const list = useQuery({
    queryKey: ["landed-costs", orgId],
    queryFn: () =>
      api<{ landedCosts: LandedCostBatch[] }>(
        `/v1/orgs/${orgId}/inventory/landed-costs`,
      ),
  });
  if (!org) return null;
  const cur = org.functionalCurrency;
  return (
    <>
      <PageHeader
        title="Landed costs"
        description="Freight, customs duty, insurance and handling paid to bring stock in are part of its cost. Spread a cost over the receipts it relates to; the stock still on hand takes its share and its average cost rises, and the share of goods already sold goes to cost of sales."
      />
      <NewLandedCost orgId={orgId} cur={cur} />
      <ErrorAlert title="Could not load landed costs" error={list.error} />
      <Card className="overflow-x-auto">
        <div className="p-4 pb-0">
          <CardHeader title="Landed costs posted" />
        </div>
        {list.data?.landedCosts.length ? (
          <Table aria-label="Landed costs posted">
            <thead>
              <tr>
                <Th>Landed cost</Th>
                <Th>Date</Th>
                <Th>Spread over</Th>
                <Th numeric>Amount</Th>
                <Th numeric>To stock</Th>
                <Th numeric>To cost of sales</Th>
              </tr>
            </thead>
            <tbody>
              {list.data.landedCosts.map((b) => (
                <Tr key={b.batch}>
                  <Td>
                    <span className="font-medium">{b.batch}</span>{" "}
                    {b.description}
                    {b.reversed ? (
                      <Badge tone="warning" className="ml-2">
                        Reversed
                      </Badge>
                    ) : null}
                    <span className="block text-xs text-fg-faint">
                      By {b.basis === "VALUE" ? "value" : "quantity"}
                      {b.reference ? ` · ${b.reference}` : ""}
                    </span>
                  </Td>
                  <Td className="whitespace-nowrap">{date(b.date)}</Td>
                  <Td className="text-sm">
                    {b.lines.map((l) => (
                      <p
                        key={l.movementId}
                        className={
                          l.reversed ? "text-fg-faint line-through" : undefined
                        }
                      >
                        <Link
                          className="text-accent hover:underline"
                          href={`/orgs/${orgId}/inventory/${l.item.id}`}
                        >
                          {l.item.code}
                        </Link>{" "}
                        {l.receiptNumber}:{" "}
                        <Money value={l.share} currency={cur} />
                      </p>
                    ))}
                  </Td>
                  <Td numeric>
                    <Money value={b.total} currency={cur} />
                  </Td>
                  <Td numeric>
                    <Money value={b.toStock} currency={cur} />
                  </Td>
                  <Td numeric>
                    <Money value={b.toCostOfSales} currency={cur} />
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <EmptyState title="No landed costs yet">
            Post freight or duty above once the receipts it relates to are
            recorded.
          </EmptyState>
        )}
      </Card>
    </>
  );
}

function NewLandedCost({ orgId, cur }: { orgId: string; cur: string }) {
  const qc = useQueryClient();
  const receipts = useQuery({
    queryKey: ["landed-cost-receipts", orgId],
    queryFn: () =>
      api<{ receipts: LandedCostReceipt[] }>(
        `/v1/orgs/${orgId}/inventory/landed-costs/receipts`,
      ),
  });
  const accounts = useQuery({
    queryKey: ["inventory-accounts", orgId],
    queryFn: () =>
      api<InventoryAccounts>(`/v1/orgs/${orgId}/inventory/accounts`),
  });
  const sources = (accounts.data?.source ?? []).filter(
    (a) => a.type !== "EQUITY",
  );
  const [f, setF] = useState({
    date: today(),
    description: "",
    amount: "",
    basis: "VALUE",
    counterAccountId: "",
    reference: "",
  });
  const [chosen, setChosen] = useState<string[]>([]);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) =>
    setF((x) => ({ ...x, [k]: e.target.value }));
  const counter = sources.some((a) => a.id === f.counterAccountId)
    ? f.counterAccountId
    : ((sources.find((a) => /payable/i.test(a.name)) ?? sources[0])?.id ?? "");
  const m = useMutation({
    mutationFn: () =>
      api<{ batch: string }>(`/v1/orgs/${orgId}/inventory/landed-costs`, {
        method: "POST",
        body: {
          ...f,
          counterAccountId: counter,
          reference: f.reference || null,
          receiptIds: chosen,
        },
      }),
    onSuccess: async () => {
      setF((x) => ({ ...x, description: "", amount: "", reference: "" }));
      setChosen([]);
      for (const k of [
        "landed-costs",
        "landed-cost-receipts",
        "stock-items",
        "stock-valuation",
        "stock-item",
      ])
        await qc.invalidateQueries({ queryKey: [k, orgId] });
    },
  });
  const rows = receipts.data?.receipts ?? [];
  return (
    <Card className="mb-4 p-4">
      <CardHeader title="Post a landed cost" />
      <form
        aria-label="Post a landed cost"
        className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3"
        onSubmit={(e) => {
          e.preventDefault();
          m.mutate();
        }}
      >
        <Field
          label="What it is"
          hint="Freight, customs duty, insurance, handling"
        >
          {(p) => (
            <Input
              {...p}
              value={f.description}
              maxLength={200}
              onChange={set("description")}
              required
            />
          )}
        </Field>
        <Field label={`Amount (${cur})`}>
          {(p) => (
            <Input
              {...p}
              inputMode="decimal"
              value={f.amount}
              onChange={set("amount")}
              required
            />
          )}
        </Field>
        <Field label="Spread by">
          {(p) => (
            <Select {...p} value={f.basis} onChange={set("basis")}>
              <option value="VALUE">Value of each receipt</option>
              <option value="QUANTITY">Quantity of each receipt</option>
            </Select>
          )}
        </Field>
        <Field label="Paid from or owed to">
          {(p) => (
            <Select {...p} value={counter} onChange={set("counterAccountId")}>
              {sources.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.code} {a.name}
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
              required
            />
          )}
        </Field>
        <Field
          label="Reference (optional)"
          hint="Transporter's bill or bill of entry"
        >
          {(p) => (
            <Input
              {...p}
              value={f.reference}
              maxLength={60}
              onChange={set("reference")}
            />
          )}
        </Field>
        <div className="md:col-span-3">
          {rows.length ? (
            <Table aria-label="Receipts to spread over">
              <thead>
                <tr>
                  <Th>
                    <span className="sr-only">Choose</span>
                  </Th>
                  <Th>Receipt</Th>
                  <Th>Item</Th>
                  <Th numeric>Quantity</Th>
                  <Th numeric>Value</Th>
                  <Th numeric>Landed so far</Th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <Tr key={r.id}>
                    <Td>
                      <input
                        type="checkbox"
                        aria-label={`Spread over ${r.number}`}
                        checked={chosen.includes(r.id)}
                        onChange={(e) =>
                          setChosen((c) =>
                            e.target.checked
                              ? [...c, r.id]
                              : c.filter((x) => x !== r.id),
                          )
                        }
                      />
                    </Td>
                    <Td className="whitespace-nowrap">
                      {r.number} · {date(r.date)}
                      {r.reference ? (
                        <span className="block text-xs text-fg-faint">
                          {r.reference}
                        </span>
                      ) : null}
                    </Td>
                    <Td>
                      {r.item.code} {r.item.name}
                    </Td>
                    <Td numeric className="num">
                      {r.quantity} {r.item.unit}
                    </Td>
                    <Td numeric>
                      <Money value={r.value} currency={cur} />
                    </Td>
                    <Td numeric>
                      <Money value={r.landedSoFar} currency={cur} />
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          ) : (
            <p className="text-sm text-fg-muted">
              No stock receipts in the last 120 days.
            </p>
          )}
        </div>
        <div className="md:col-span-3">
          <ErrorAlert title="Not posted" error={m.error} />
        </div>
        <div className="flex items-center gap-3 md:col-span-3">
          <Button type="submit" loading={m.isPending} disabled={!chosen.length}>
            Post landed cost
          </Button>
          {m.data ? (
            <span className="text-sm text-positive" role="status">
              {m.data.batch} posted.
            </span>
          ) : null}
        </div>
      </form>
    </Card>
  );
}
