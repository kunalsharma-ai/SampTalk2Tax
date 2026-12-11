"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  Field,
  Input,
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
import { date } from "@/lib/format";
import type { BomDetail } from "@/lib/manufacturing";
import { useOrg } from "@/lib/org";

const STATUS = {
  ACTIVE: "Current",
  SUPERSEDED: "Replaced",
  ARCHIVED: "Archived",
} as const;

/** One bill of materials with its cost rolled up for a quantity (INV-016). */
export default function BomPage() {
  const { org, orgId } = useOrg();
  const { bomId } = useParams<{ bomId: string }>();
  const qc = useQueryClient();
  const [quantity, setQuantity] = useState("");
  const [asked, setAsked] = useState("");
  const q = useQuery({
    queryKey: ["bom", orgId, bomId, asked],
    queryFn: () =>
      api<BomDetail>(
        `/v1/orgs/${orgId}/manufacturing/boms/${bomId}${asked ? `?quantity=${encodeURIComponent(asked)}` : ""}`,
      ),
  });
  const archive = useMutation({
    mutationFn: () =>
      api(`/v1/orgs/${orgId}/manufacturing/boms/${bomId}/archive`, {
        method: "POST",
      }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["bom", orgId, bomId] });
      await qc.invalidateQueries({ queryKey: ["boms", orgId] });
    },
  });
  if (!org) return null;
  const cur = org.functionalCurrency;
  const b = q.data;
  return (
    <>
      <PageHeader
        title={
          b
            ? `${b.item.code} ${b.item.name}: bill of materials`
            : "Bill of materials"
        }
        description="The components and the labour and overhead it takes to make the item, and what that costs at today's component costs."
      />
      <ErrorAlert title="Could not load the bill" error={q.error} />
      {b ? (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat
              label="Materials"
              value={<Money value={b.rollup.material} currency={cur} />}
              sub={`for ${b.quantity} ${b.item.unit}`}
            />
            <Stat
              label="Labour and overhead"
              value={<Money value={b.rollup.conversion} currency={cur} />}
            />
            <Stat
              label="Total cost"
              value={<Money value={b.rollup.total} currency={cur} />}
              tone="accent"
            />
            <Stat
              label="Cost per unit"
              value={<Money value={b.rollup.unitCost} currency={cur} />}
            />
          </div>
          {!b.rollup.complete ? (
            <div className="mb-4">
              <Alert tone="warning" title="Some components have no cost yet">
                {b.rollup.missingCosts.join(", ")} have nothing on hand and no
                standard cost, so the roll-up leaves them out. Receive some
                stock to cost them.
              </Alert>
            </div>
          ) : null}
          <Card className="mb-4 overflow-x-auto">
            <div className="flex flex-wrap items-end justify-between gap-3 p-4 pb-0">
              <CardHeader title="Components of this bill" />
              <form
                aria-label="Cost for a quantity"
                className="flex items-end gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  setAsked(quantity.trim());
                }}
              >
                <Field label="Cost for a quantity">
                  {(p) => (
                    <Input
                      {...p}
                      inputMode="decimal"
                      placeholder={b.outputQuantity}
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                    />
                  )}
                </Field>
                <Button type="submit" variant="secondary">
                  Work it out
                </Button>
              </form>
            </div>
            <Table aria-label="Components of this bill">
              <thead>
                <tr>
                  <Th>Component</Th>
                  <Th numeric>Per batch of {b.outputQuantity}</Th>
                  <Th numeric>Scrap</Th>
                  <Th numeric>Needed for {b.quantity}</Th>
                  <Th numeric>Unit cost</Th>
                  <Th numeric>Cost</Th>
                </tr>
              </thead>
              <tbody>
                {b.components.map((c) => (
                  <Tr key={c.item.id}>
                    <Td>
                      <Link
                        className="text-accent hover:underline"
                        href={`/orgs/${orgId}/inventory/${c.item.id}`}
                      >
                        {c.item.code}
                      </Link>{" "}
                      {c.item.name}
                    </Td>
                    <Td numeric className="num">
                      {c.quantity} {c.item.unit}
                    </Td>
                    <Td numeric className="num">
                      {c.scrapPercent ? `${c.scrapPercent}%` : "None"}
                    </Td>
                    <Td numeric className="num">
                      {c.required} {c.item.unit}
                    </Td>
                    <Td numeric>
                      {c.unitCost ? (
                        <Money value={c.unitCost} currency={cur} />
                      ) : (
                        "Not known"
                      )}
                    </Td>
                    <Td numeric>
                      {c.cost ? (
                        <Money value={c.cost} currency={cur} />
                      ) : (
                        "Not known"
                      )}
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </Card>
          <Card className="mb-4 overflow-x-auto">
            <div className="p-4 pb-0">
              <CardHeader title="Labour and overhead per batch" />
            </div>
            {b.conversion.length ? (
              <Table aria-label="Labour and overhead per batch">
                <thead>
                  <tr>
                    <Th>Cost</Th>
                    <Th>Absorbed from</Th>
                    <Th numeric>Per batch</Th>
                    <Th numeric>For {b.quantity}</Th>
                  </tr>
                </thead>
                <tbody>
                  {b.conversion.map((c) => (
                    <Tr key={c.label}>
                      <Td>{c.label}</Td>
                      <Td>
                        {c.account.code} {c.account.name}
                      </Td>
                      <Td numeric>
                        <Money value={c.amount} currency={cur} />
                      </Td>
                      <Td numeric>
                        <Money value={c.forQuantity} currency={cur} />
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            ) : (
              <p className="p-4 text-sm text-fg-muted">
                This bill charges no labour or overhead; the item costs only its
                materials.
              </p>
            )}
          </Card>
          <Card className="p-4">
            <CardHeader title="Versions of this bill" />
            <ul className="mt-2 flex flex-col gap-1 text-sm">
              {b.versions.map((v) => (
                <li key={v.id}>
                  {v.id === b.id ? (
                    <span className="font-medium">Version {v.version}</span>
                  ) : (
                    <Link
                      className="text-accent hover:underline"
                      href={`/orgs/${orgId}/inventory/boms/${v.id}`}
                    >
                      Version {v.version}
                    </Link>
                  )}{" "}
                  <Badge tone={v.status === "ACTIVE" ? "positive" : "neutral"}>
                    {STATUS[v.status]}
                  </Badge>{" "}
                  <span className="text-fg-faint">
                    {date(v.createdAt.slice(0, 10))}
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex flex-wrap gap-3">
              {b.status === "ACTIVE" && b.can.produce ? (
                <Link
                  className="text-sm text-accent hover:underline"
                  href={`/orgs/${orgId}/inventory/production?bom=${b.id}`}
                >
                  Start a production order from this bill
                </Link>
              ) : null}
              {b.status === "ACTIVE" && b.can.manageBoms ? (
                <Button
                  variant="ghost"
                  size="sm"
                  loading={archive.isPending}
                  onClick={() => archive.mutate()}
                >
                  Archive this bill
                </Button>
              ) : null}
            </div>
            <ErrorAlert title="Not archived" error={archive.error} />
          </Card>
        </>
      ) : null}
    </>
  );
}
