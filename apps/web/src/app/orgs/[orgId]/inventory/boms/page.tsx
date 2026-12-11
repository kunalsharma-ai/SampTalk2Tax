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
import type { StockItemList } from "@/lib/inventory";
import type { BomSummary, ManufacturingAccounts } from "@/lib/manufacturing";
import { useOrg } from "@/lib/org";

/** Bills of materials (INV-016): what one batch of a finished item takes, and what it costs. */
export default function BomsPage() {
  const { org, orgId } = useOrg();
  const list = useQuery({
    queryKey: ["boms", orgId],
    queryFn: () =>
      api<{ boms: BomSummary[]; can: { manageBoms: boolean } }>(
        `/v1/orgs/${orgId}/manufacturing/boms`,
      ),
  });
  if (!org) return null;
  const cur = org.functionalCurrency;
  return (
    <>
      <PageHeader
        title="Bills of materials"
        description="What one batch of a finished item takes: the stock items it is made from, with an allowance for scrap, and the labour and overhead charged per batch. The cost rolls up from each component's current cost. Changing a bill adds a new version; production orders keep the version they started from."
      />
      {list.data?.can.manageBoms ? <NewBom orgId={orgId} cur={cur} /> : null}
      <ErrorAlert
        title="Could not load bills of materials"
        error={list.error}
      />
      <Card className="overflow-x-auto">
        <div className="p-4 pb-0">
          <CardHeader title="Bills of materials on record" />
        </div>
        {list.data?.boms.length ? (
          <Table aria-label="Bills of materials on record">
            <thead>
              <tr>
                <Th>Makes</Th>
                <Th numeric>Batch of</Th>
                <Th numeric>Components</Th>
                <Th numeric>Cost per unit</Th>
                <Th>Version</Th>
              </tr>
            </thead>
            <tbody>
              {list.data.boms.map((b) => (
                <Tr key={b.id}>
                  <Td>
                    <Link
                      className="font-medium text-accent hover:underline"
                      href={`/orgs/${orgId}/inventory/boms/${b.id}`}
                    >
                      {b.item.code} {b.item.name}
                    </Link>
                  </Td>
                  <Td numeric className="num">
                    {b.outputQuantity} {b.item.unit}
                  </Td>
                  <Td numeric className="num">
                    {b.components}
                  </Td>
                  <Td numeric>
                    {b.unitCost ? (
                      <Money value={b.unitCost} currency={cur} />
                    ) : (
                      <span className="text-fg-faint">Not known yet</span>
                    )}
                  </Td>
                  <Td>
                    <Badge tone="neutral">v{b.version}</Badge>
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <EmptyState title="No bills of materials yet">
            Add a bill above for each item you make, then start production
            orders from it.
          </EmptyState>
        )}
      </Card>
    </>
  );
}

type Line = { itemId: string; quantity: string; scrapPercent: string };
type Conv = { label: string; accountId: string; amount: string };

function NewBom({ orgId, cur }: { orgId: string; cur: string }) {
  const qc = useQueryClient();
  const items = useQuery({
    queryKey: ["stock-items", orgId, false],
    queryFn: () => api<StockItemList>(`/v1/orgs/${orgId}/inventory/items`),
  });
  const accounts = useQuery({
    queryKey: ["manufacturing-accounts", orgId],
    queryFn: () =>
      api<ManufacturingAccounts>(`/v1/orgs/${orgId}/manufacturing/accounts`),
  });
  const active = (items.data?.items ?? []).filter((i) => i.status === "ACTIVE");
  const [itemId, setItemId] = useState("");
  const [output, setOutput] = useState("1");
  const [lines, setLines] = useState<Line[]>([
    { itemId: "", quantity: "", scrapPercent: "" },
  ]);
  const [conv, setConv] = useState<Conv[]>([]);
  const absorbed = accounts.data?.absorbed ?? [];
  const m = useMutation({
    mutationFn: () =>
      api<{ id: string; version: number }>(
        `/v1/orgs/${orgId}/manufacturing/boms`,
        {
          method: "POST",
          body: {
            itemId,
            outputQuantity: output,
            components: lines.map((l) => ({
              itemId: l.itemId,
              quantity: l.quantity,
              scrapPercent: l.scrapPercent || null,
            })),
            conversion: conv.map((c) => ({
              ...c,
              accountId: c.accountId || absorbed[0]?.id || "",
            })),
          },
        },
      ),
    onSuccess: async () => {
      setLines([{ itemId: "", quantity: "", scrapPercent: "" }]);
      setConv([]);
      await qc.invalidateQueries({ queryKey: ["boms", orgId] });
    },
  });
  const setLine = (i: number, k: keyof Line, v: string) =>
    setLines((ls) => ls.map((l, j) => (j === i ? { ...l, [k]: v } : l)));
  const setC = (i: number, k: keyof Conv, v: string) =>
    setConv((cs) => cs.map((c, j) => (j === i ? { ...c, [k]: v } : c)));
  return (
    <Card className="mb-4 p-4">
      <CardHeader title="Add a bill of materials" />
      <form
        aria-label="Add a bill of materials"
        className="mt-3 flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          m.mutate();
        }}
      >
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <Field
            label="Item it makes"
            hint="Adding a bill for an item that has one makes a new version"
          >
            {(p) => (
              <Select
                {...p}
                value={itemId}
                onChange={(e) => setItemId(e.target.value)}
                required
              >
                <option value="">Choose an item</option>
                {active.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.code} {i.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field
            label="One batch makes"
            hint="The quantities below are for this many units"
          >
            {(p) => (
              <Input
                {...p}
                inputMode="decimal"
                value={output}
                onChange={(e) => setOutput(e.target.value)}
                required
              />
            )}
          </Field>
        </div>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium text-fg">
            Components
          </legend>
          {lines.map((l, i) => (
            <div
              key={i}
              className="grid grid-cols-1 items-end gap-2 md:grid-cols-[2fr_1fr_1fr_auto]"
            >
              <Field label={`Component ${i + 1}`}>
                {(p) => (
                  <Select
                    {...p}
                    value={l.itemId}
                    onChange={(e) => setLine(i, "itemId", e.target.value)}
                    required
                  >
                    <option value="">Choose an item</option>
                    {active
                      .filter((x) => x.id !== itemId)
                      .map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.code} {x.name} ({x.unit})
                        </option>
                      ))}
                  </Select>
                )}
              </Field>
              <Field label={`Quantity ${i + 1}`}>
                {(p) => (
                  <Input
                    {...p}
                    inputMode="decimal"
                    value={l.quantity}
                    onChange={(e) => setLine(i, "quantity", e.target.value)}
                    required
                  />
                )}
              </Field>
              <Field label={`Scrap % ${i + 1}`}>
                {(p) => (
                  <Input
                    {...p}
                    inputMode="decimal"
                    placeholder="0"
                    value={l.scrapPercent}
                    onChange={(e) => setLine(i, "scrapPercent", e.target.value)}
                  />
                )}
              </Field>
              <Button
                type="button"
                variant="ghost"
                disabled={lines.length === 1}
                onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))}
              >
                Remove
              </Button>
            </div>
          ))}
          <div>
            <Button
              type="button"
              variant="secondary"
              onClick={() =>
                setLines((ls) => [
                  ...ls,
                  { itemId: "", quantity: "", scrapPercent: "" },
                ])
              }
            >
              Add a component
            </Button>
          </div>
        </fieldset>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium text-fg">
            Labour and overhead per batch ({cur})
          </legend>
          {conv.map((c, i) => (
            <div
              key={i}
              className="grid grid-cols-1 items-end gap-2 md:grid-cols-[1fr_2fr_1fr_auto]"
            >
              <Field label={`Cost ${i + 1}`}>
                {(p) => (
                  <Input
                    {...p}
                    placeholder="Labour"
                    value={c.label}
                    maxLength={80}
                    onChange={(e) => setC(i, "label", e.target.value)}
                    required
                  />
                )}
              </Field>
              <Field label={`Absorbed from ${i + 1}`}>
                {(p) => (
                  <Select
                    {...p}
                    value={c.accountId || absorbed[0]?.id || ""}
                    onChange={(e) => setC(i, "accountId", e.target.value)}
                  >
                    {absorbed.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.code} {a.name}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <Field label={`Amount ${i + 1}`}>
                {(p) => (
                  <Input
                    {...p}
                    inputMode="decimal"
                    value={c.amount}
                    onChange={(e) => setC(i, "amount", e.target.value)}
                    required
                  />
                )}
              </Field>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setConv((cs) => cs.filter((_, j) => j !== i))}
              >
                Remove
              </Button>
            </div>
          ))}
          <div>
            <Button
              type="button"
              variant="secondary"
              onClick={() =>
                setConv((cs) => [
                  ...cs,
                  { label: "", accountId: "", amount: "" },
                ])
              }
            >
              Add labour or overhead
            </Button>
          </div>
        </fieldset>
        <ErrorAlert title="Not saved" error={m.error} />
        <div className="flex items-center gap-3">
          <Button type="submit" loading={m.isPending}>
            Save bill
          </Button>
          {m.data ? (
            <span className="text-sm text-positive" role="status">
              Version {m.data.version} saved.{" "}
              <Link
                className="text-accent hover:underline"
                href={`/orgs/${orgId}/inventory/boms/${m.data.id}`}
              >
                Open it
              </Link>
            </span>
          ) : null}
        </div>
      </form>
    </Card>
  );
}
