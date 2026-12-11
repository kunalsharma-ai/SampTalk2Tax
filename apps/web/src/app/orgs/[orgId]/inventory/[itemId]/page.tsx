"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
  Th,
  Tr,
} from "@talk2tax/ui";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { ErrorAlert } from "@/components/budgets/error-alert";
import { CostLayersCard } from "@/components/inventory/cost-layers";
import { StandardCostCard } from "@/components/inventory/standard-cost";
import { StockReturnCard } from "@/components/inventory/stock-return";
import { useWarehouses, WarehouseStockCard } from "@/components/inventory/warehouse-stock";
import { Money } from "@/components/money";
import { PageHeader } from "@/components/shell";
import { api } from "@/lib/api";
import { date } from "@/lib/format";
import {
  COSTING_HELP,
  COSTING_LABEL,
  type CostingMethod,
  LISTED_KIND,
  MOVEMENT_HELP,
  MOVEMENT_KIND,
  type InventoryAccounts,
  type StockItemDetail,
  type StockMovementKind,
} from "@/lib/inventory";
import { today } from "@/lib/loans";
import { lineChoices, useDimensions } from "@/lib/dimensions";
import { useOrg } from "@/lib/org";

const maxDate = (a: string | null, b: string) => (a && a > b ? a : b);

export default function StockItemPage() {
  const { org, orgId } = useOrg();
  const { itemId } = useParams<{ itemId: string }>();
  const qc = useQueryClient();
  const key = ["stock-item", orgId, itemId];
  const q = useQuery({
    queryKey: key,
    queryFn: () =>
      api<StockItemDetail>(`/v1/orgs/${orgId}/inventory/items/${itemId}`),
  });
  const done = (i: StockItemDetail) => {
    qc.setQueryData(key, i);
    void qc.invalidateQueries({ queryKey: ["stock-items", orgId] });
    void qc.invalidateQueries({ queryKey: ["stock-valuation", orgId] });
  };
  if (!org) return null;
  const i = q.data;
  const cur = org.functionalCurrency;
  return (
    <>
      <PageHeader
        title={i ? `${i.code} ${i.name}` : "Stock item"}
        description={
          i
            ? `Counted in ${i.unit}. Held in ${i.accounts.inventory.code} ${i.accounts.inventory.name}; sold to ${i.accounts.cogs.code} ${i.accounts.cogs.name}.`
            : undefined
        }
        actions={
          <Link href={`/orgs/${orgId}/inventory`}>
            <Button variant="secondary">All stock items</Button>
          </Link>
        }
      />
      <ErrorAlert title="Could not load the item" error={q.error} />
      {i ? (
        <>
          <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Stat
              label="On hand"
              value={`${i.onHand} ${i.unit}`}
              tone={i.belowReorder ? "warning" : "accent"}
              sub={
                i.reorderLevel
                  ? `Reorder at ${i.reorderLevel}`
                  : "No reorder level"
              }
            />
            <Stat
              label={i.costingMethod === "STANDARD" ? "Standard cost" : "Average cost"}
              value={<Money value={i.averageCost} currency={cur} />}
              sub={`Per unit. Costed ${i.costingMethod === "AVERAGE" ? "at weighted average" : i.costingMethod === "FIFO" ? "first in, first out" : i.costingMethod === "STANDARD" ? "at standard" : "by batch"}`}
            />
            <Stat
              label="Stock value"
              value={<Money value={i.value} currency={cur} />}
              tone="positive"
              sub={
                i.status === "ARCHIVED"
                  ? "Archived"
                  : "In the inventory account"
              }
            />
          </div>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
            <div className="xl:col-span-2">
              {i.can.move && i.status === "ACTIVE" ? (
                <Record
                  key={i.lastMovementDate ?? "none"}
                  i={i}
                  orgId={orgId}
                  cur={cur}
                  onDone={done}
                />
              ) : null}
            </div>
            {i.can.manageItems ? (
              <Settings
                key={`${i.status}-${i.reorderLevel}-${i.costingMethod}`}
                i={i}
                orgId={orgId}
                onDone={done}
              />
            ) : null}
          </div>
          {i.can.move && i.status === "ACTIVE" ? (
            <StockReturnCard
              i={i}
              orgId={orgId}
              onDone={async () => {
                await qc.invalidateQueries({ queryKey: key });
              }}
            />
          ) : null}
          <CostLayersCard i={i} cur={cur} />
          <StandardCostCard i={i} orgId={orgId} cur={cur} onDone={done} />
          <WarehouseStockCard
            i={i}
            orgId={orgId}
            cur={cur}
            onDone={async () => {
              await qc.invalidateQueries({ queryKey: key });
              await qc.invalidateQueries({ queryKey: ["warehouses", orgId] });
            }}
          />
          <Movements
            key={i.movements.find((m) => m.canReverse)?.id ?? "none"}
            i={i}
            orgId={orgId}
            cur={cur}
            onDone={done}
          />
        </>
      ) : null}
    </>
  );
}

function Record({
  i,
  orgId,
  cur,
  onDone,
}: {
  i: StockItemDetail;
  orgId: string;
  cur: string;
  onDone: (i: StockItemDetail) => void;
}) {
  const accounts = useQuery({
    queryKey: ["inventory-accounts", orgId],
    queryFn: () =>
      api<InventoryAccounts>(`/v1/orgs/${orgId}/inventory/accounts`),
  });
  const [kind, setKind] = useState<StockMovementKind>("RECEIPT");
  // Jobs and projects (INV-017/019): an issue or write-off can be charged to one.
  const activeProjects = lineChoices(useDimensions().data?.values, "PROJECT");
  const wh = useWarehouses(orgId);
  const activeWarehouses = (wh.data?.warehouses ?? []).filter(
    (w) => w.status === "ACTIVE",
  );
  const [f, setF] = useState({
    warehouseId: "",
    date: maxDate(i.lastMovementDate, today()),
    quantity: "",
    unitCost: "",
    counterAccountId: "",
    reference: "",
    note: "",
    batch: "",
    projectId: "",
  });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) =>
    setF((x) => ({ ...x, [k]: e.target.value }));
  // FIFO and batch items (INV-010/013): receipts and found stock come in as a batch; batch items
  // choose the batch stock leaves from.
  const takesOut = kind === "ISSUE" || kind === "WRITE_OFF";
  const batchField =
    i.costingMethod === "BATCH" || (i.costingMethod === "FIFO" && kind === "RECEIPT");
  const batchChoice = f.batch || (takesOut ? (i.batches[0]?.batch ?? "") : "");
  const choices =
    kind === "RECEIPT"
      ? (accounts.data?.source ?? [])
      : kind === "ISSUE"
        ? [
            ...(accounts.data?.cogs ?? []),
            ...(accounts.data?.expense ?? []).filter(
              (a) => !(accounts.data?.cogs ?? []).some((c) => c.id === a.id),
            ),
          ]
        : (accounts.data?.expense ?? []);
  const fallback =
    kind === "ISSUE"
      ? i.accounts.cogs.id
      : kind === "RECEIPT"
        ? (choices.find((a) => /payable/i.test(a.name)) ?? choices[0])?.id
        : (
            choices.find((a) => /stock|inventory|shrink|write/i.test(a.name)) ??
            choices[0]
          )?.id;
  const counter = choices.some((a) => a.id === f.counterAccountId)
    ? f.counterAccountId
    : (fallback ?? "");
  const needsCost =
    kind === "RECEIPT" ||
    (kind === "ADJUSTMENT" &&
      i.costingMethod !== "STANDARD" &&
      /^0(\.0+)?$/.test(i.onHand));
  const m = useMutation({
    mutationFn: () =>
      api<{ number: string; item: StockItemDetail }>(
        `/v1/orgs/${orgId}/inventory/items/${i.id}/movements`,
        {
          method: "POST",
          body: {
            kind,
            date: f.date,
            quantity: f.quantity.trim(),
            unitCost: needsCost ? f.unitCost.trim() || null : null,
            counterAccountId: counter || null,
            reference: f.reference || null,
            note: f.note || null,
            warehouseId: f.warehouseId || null,
            batch: batchField ? batchChoice.trim() || null : null,
            projectId: takesOut ? f.projectId || null : null,
          },
        },
      ),
    onSuccess: (r) => onDone(r.item),
  });
  return (
    <Card className="p-4" aria-label="Record a movement">
      <div className="mb-3 flex flex-wrap gap-2" role="tablist">
        {(Object.keys(MOVEMENT_KIND) as StockMovementKind[]).map((k) => (
          <Button
            key={k}
            role="tab"
            aria-selected={kind === k}
            size="sm"
            variant={kind === k ? "primary" : "ghost"}
            onClick={() => setKind(k)}
          >
            {MOVEMENT_KIND[k]}
          </Button>
        ))}
      </div>
      <p className="mb-3 text-sm text-fg-muted">{MOVEMENT_HELP[kind]}</p>
      <form
        className="grid grid-cols-1 gap-3 md:grid-cols-3"
        onSubmit={(e) => {
          e.preventDefault();
          m.mutate();
        }}
      >
        <Field
          label="Date"
          hint={
            i.lastMovementDate
              ? `On or after ${date(i.lastMovementDate)}`
              : undefined
          }
        >
          {(p) => (
            <Input
              {...p}
              type="date"
              value={f.date}
              min={i.lastMovementDate ?? undefined}
              max={today()}
              onChange={set("date")}
              required
            />
          )}
        </Field>
        <Field
          label={
            kind === "ADJUSTMENT"
              ? `Quantity counted (${i.unit})`
              : `Quantity (${i.unit})`
          }
          hint={
            kind === "ADJUSTMENT"
              ? `${i.onHand} on hand in the books`
              : undefined
          }
        >
          {(p) => (
            <Input
              {...p}
              inputMode="decimal"
              value={f.quantity}
              onChange={set("quantity")}
              required
            />
          )}
        </Field>
        {needsCost ? (
          <Field
            label={i.costingMethod === "STANDARD" ? "Unit cost paid" : "Unit cost"}
            hint={
              i.costingMethod === "STANDARD"
                ? `Stock goes in at the standard ${i.standardCost}; the difference is a variance`
                : undefined
            }
          >
            {(p) => (
              <Input
                {...p}
                inputMode="decimal"
                value={f.unitCost}
                onChange={set("unitCost")}
                required={kind === "RECEIPT"}
              />
            )}
          </Field>
        ) : i.costingMethod === "STANDARD" ? (
          <Field label="At standard cost">
            {(p) => <Input {...p} value={i.standardCost ?? ""} readOnly />}
          </Field>
        ) : i.costingMethod === "AVERAGE" ? (
          <Field label="At average cost">
            {(p) => <Input {...p} value={i.averageCost} readOnly />}
          </Field>
        ) : (
          <Field label="At layer cost">
            {(p) => (
              <Input
                {...p}
                value={i.costingMethod === "FIFO" ? "Oldest stock first" : "The batch's own cost"}
                readOnly
              />
            )}
          </Field>
        )}
        {batchField ? (
          takesOut && i.costingMethod === "BATCH" ? (
            <Field label="Batch">
              {(p) => (
                <Select {...p} value={batchChoice} onChange={set("batch")} required>
                  {i.batches.map((b) => (
                    <option key={b.batch} value={b.batch}>
                      {b.batch} ({b.quantity} {i.unit} left)
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          ) : (
            <Field
              label={i.costingMethod === "BATCH" ? "Batch (lot)" : "Batch (optional)"}
              hint={kind === "ADJUSTMENT" ? "The batch counted" : "Lot or batch number on the goods"}
            >
              {(p) => (
                <Input
                  {...p}
                  value={f.batch}
                  onChange={set("batch")}
                  maxLength={40}
                  list={`batches-${i.id}`}
                  required={i.costingMethod === "BATCH"}
                />
              )}
            </Field>
          )
        ) : null}
        <datalist id={`batches-${i.id}`}>
          {i.batches.map((b) => (
            <option key={b.batch} value={b.batch} />
          ))}
        </datalist>
        <Field
          label={
            kind === "RECEIPT"
              ? "Came from"
              : kind === "ISSUE"
                ? "Charge to"
                : "Difference to"
          }
        >
          {(p) => (
            <Select {...p} value={counter} onChange={set("counterAccountId")}>
              {choices.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.code} {a.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        {takesOut && activeProjects.length ? (
          <Field label="Job or project" hint="Its cost counts on the job's cost sheet">
            {(p) => (
              <Select {...p} value={f.projectId} onChange={set("projectId")}>
                <option value="">None</option>
                {activeProjects.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.code} {x.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        ) : null}
        {activeWarehouses.length ? (
          <Field
            label="Warehouse"
            hint={
              kind === "ADJUSTMENT"
                ? "The count is of the stock held there"
                : undefined
            }
          >
            {(p) => (
              <Select {...p} value={f.warehouseId} onChange={set("warehouseId")}>
                <option value="">Not in a warehouse</option>
                {activeWarehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.code} {w.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        ) : null}
        <Field label="Reference (optional)" hint="GRN, invoice or count sheet">
          {(p) => (
            <Input
              {...p}
              value={f.reference}
              onChange={set("reference")}
              maxLength={60}
            />
          )}
        </Field>
        <Field label="Note (optional)">
          {(p) => (
            <Input
              {...p}
              value={f.note}
              onChange={set("note")}
              maxLength={500}
            />
          )}
        </Field>
        <div className="md:col-span-3">
          <ErrorAlert title="Not recorded" error={m.error} />
        </div>
        <div className="flex items-center gap-3 md:col-span-3">
          <Button type="submit" loading={m.isPending}>
            Record {MOVEMENT_KIND[kind].toLowerCase()}
          </Button>
          {m.data ? (
            <span className="text-sm text-positive" role="status">
              {m.data.number} recorded. Value now{" "}
              <Money value={m.data.item.value} currency={cur} />.
            </span>
          ) : null}
        </div>
      </form>
    </Card>
  );
}

function Settings({
  i,
  orgId,
  onDone,
}: {
  i: StockItemDetail;
  orgId: string;
  onDone: (i: StockItemDetail) => void;
}) {
  const [reorder, setReorder] = useState(i.reorderLevel ?? "");
  const [method, setMethod] = useState<CostingMethod>(i.costingMethod);
  const [std, setStd] = useState({ standardCost: i.standardCost ?? "", varianceAccountId: i.varianceAccountId ?? "" });
  const empty = /^0(\.0+)?$/.test(i.onHand);
  const expense = useQuery({
    queryKey: ["inventory-accounts", orgId],
    queryFn: () => api<InventoryAccounts>(`/v1/orgs/${orgId}/inventory/accounts`),
  }).data?.expense ?? [];
  const varianceId = std.varianceAccountId || (expense.find((a) => /variance/i.test(a.name)) ?? expense[0])?.id || "";
  const save = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      api<StockItemDetail>(`/v1/orgs/${orgId}/inventory/items/${i.id}`, {
        method: "PUT",
        body,
      }),
    onSuccess: onDone,
  });
  return (
    <Card className="p-4">
      <CardHeader title="Item settings" />
      <form
        className="mt-3 flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate({ reorderLevel: reorder.trim() || null });
        }}
      >
        <Field label="Reorder level">
          {(p) => (
            <Input
              {...p}
              inputMode="decimal"
              value={reorder}
              onChange={(e) => setReorder(e.target.value)}
            />
          )}
        </Field>
        <Button
          type="submit"
          variant="secondary"
          loading={
            save.isPending && save.variables && "reorderLevel" in save.variables
          }
        >
          Save
        </Button>
      </form>
      <form
        className="mt-4 flex flex-wrap items-end gap-3 border-t border-line pt-4"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(
            method === "STANDARD"
              ? { costingMethod: method, standardCost: std.standardCost.trim() || null, varianceAccountId: varianceId || null }
              : { costingMethod: method },
          );
        }}
      >
        <Field
          label="Costing method"
          hint={empty ? COSTING_HELP[method] : "Can be changed only while nothing is on hand"}
        >
          {(p) => (
            <Select
              {...p}
              value={method}
              disabled={!empty}
              onChange={(e) => setMethod(e.target.value as CostingMethod)}
            >
              {(Object.keys(COSTING_LABEL) as CostingMethod[]).map((k) => (
                <option key={k} value={k}>
                  {COSTING_LABEL[k]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        {method === "STANDARD" && empty ? (
          <>
            <Field label="Standard cost per unit">
              {(p) => (
                <Input {...p} inputMode="decimal" value={std.standardCost} onChange={(e) => setStd({ ...std, standardCost: e.target.value })} />
              )}
            </Field>
            <Field label="Variance account">
              {(p) => (
                <Select {...p} value={varianceId} onChange={(e) => setStd({ ...std, varianceAccountId: e.target.value })}>
                  {expense.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.code} {a.name}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </>
        ) : null}
        <Button
          type="submit"
          variant="secondary"
          disabled={!empty || (method === i.costingMethod && method !== "STANDARD")}
          loading={save.isPending && save.variables && "costingMethod" in save.variables}
        >
          {method === i.costingMethod ? "Save costing" : "Change method"}
        </Button>
      </form>
      <div className="mt-4 border-t border-line pt-4">
        {i.status === "ACTIVE" ? (
          <Button
            variant="ghost"
            onClick={() => save.mutate({ status: "ARCHIVED" })}
          >
            Archive item
          </Button>
        ) : (
          <Button
            variant="secondary"
            onClick={() => save.mutate({ status: "ACTIVE" })}
          >
            Restore item
          </Button>
        )}
        <p className="mt-2 text-xs text-fg-muted">
          Only an item with nothing on hand can be archived. Its movements stay
          on record.
        </p>
      </div>
      <div className="mt-3">
        <ErrorAlert title="Not saved" error={save.error} />
      </div>
    </Card>
  );
}

function Movements({
  i,
  orgId,
  cur,
  onDone,
}: {
  i: StockItemDetail;
  orgId: string;
  cur: string;
  onDone: (i: StockItemDetail) => void;
}) {
  const latest = i.movements.find((m) => m.canReverse);
  const [reason, setReason] = useState("");
  const [on, setOn] = useState(today());
  const rev = useMutation({
    mutationFn: () =>
      api<StockItemDetail>(
        `/v1/orgs/${orgId}/inventory/items/${i.id}/reverse`,
        { method: "POST", body: { date: on, reason } },
      ),
    onSuccess: onDone,
  });
  const je = (id: string | null, label: string) =>
    id ? (
      <Link
        className="text-accent hover:underline"
        href={`/orgs/${orgId}/journals/${id}`}
      >
        {label}
      </Link>
    ) : null;
  return (
    <Card className="mt-4 overflow-x-auto">
      <div className="p-4 pb-0">
        <CardHeader
          title="Stock movements"
          description="Every movement in date order, with the position after it and the journal it posted. Only the latest can be reversed."
        />
      </div>
      <Table aria-label="Stock movements">
        <thead>
          <tr>
            <Th>Date</Th>
            <Th>Movement</Th>
            <Th numeric>Quantity</Th>
            <Th numeric>Unit cost</Th>
            <Th numeric>Value</Th>
            <Th numeric>On hand after</Th>
            <Th>Account</Th>
            <Th>Journal</Th>
          </tr>
        </thead>
        <tbody>
          {i.movements.map((m) => (
            <Tr key={m.id}>
              <Td className="whitespace-nowrap">{date(m.date)}</Td>
              <Td>
                {m.number} {LISTED_KIND[m.kind]}{" "}
                {m.reversed ? <Badge tone="warning">Reversed</Badge> : null}
                {m.counted ? (
                  <span className="block text-xs text-fg-faint">
                    Counted {m.counted}
                  </span>
                ) : null}
                {m.paidUnitCost && m.variance ? (
                  <span className="block text-xs text-fg-faint">
                    Paid {m.paidUnitCost} a unit · variance {m.variance}
                  </span>
                ) : null}
                {m.revaluation ? (
                  <span className="block text-xs text-fg-faint">
                    {m.revaluation.from} to {m.revaluation.to}
                  </span>
                ) : null}
                {m.batch ? (
                  <span className="block text-xs text-fg-faint">
                    Batch {m.batch}
                  </span>
                ) : null}
                {m.drawnFrom.length ? (
                  <span className="block text-xs text-fg-faint">
                    From{" "}
                    {m.drawnFrom
                      .map((d) => `${d.number} (${d.quantity})`)
                      .join(", ")}
                  </span>
                ) : null}
                {m.warehouse ? (
                  <span className="block text-xs text-fg-faint">
                    {m.warehouse}
                  </span>
                ) : null}
                {m.reference || m.note ? (
                  <span className="block text-xs text-fg-faint">
                    {[m.reference, m.note].filter(Boolean).join(" · ")}
                  </span>
                ) : null}
              </Td>
              <Td numeric className="num">
                {m.quantity}
              </Td>
              <Td numeric>
                <Money value={m.unitCost} currency={cur} />
              </Td>
              <Td numeric>
                <Money value={m.value} currency={cur} />
              </Td>
              <Td numeric className="num">
                {m.onHandAfter}
              </Td>
              <Td className="text-sm">
                {m.counterAccount.code} {m.counterAccount.name}
              </Td>
              <Td className="text-sm">
                {je(m.entryId, "Entry")}
                {m.reversalEntryId ? (
                  <> · {je(m.reversalEntryId, "Reversal")}</>
                ) : null}
              </Td>
            </Tr>
          ))}
        </tbody>
      </Table>
      {!i.movements.length ? (
        <p className="p-4 text-sm text-fg-muted">No movements yet.</p>
      ) : null}
      {i.can.move && latest ? (
        <form
          className="flex flex-wrap items-end gap-3 border-t border-line p-4"
          onSubmit={(e) => {
            e.preventDefault();
            rev.mutate();
          }}
        >
          <Field
            label={`Reverse ${latest.number} (${LISTED_KIND[latest.kind].toLowerCase()} on ${date(latest.date)})`}
          >
            {(p) => (
              <Input
                {...p}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Why it is being reversed"
                maxLength={500}
                required
              />
            )}
          </Field>
          <Field label="Reverse on">
            {(p) => (
              <Input
                {...p}
                type="date"
                value={on}
                min={latest.date}
                max={today()}
                onChange={(e) => setOn(e.target.value)}
                required
              />
            )}
          </Field>
          <Button type="submit" variant="secondary" loading={rev.isPending}>
            Reverse
          </Button>
          <div className="basis-full">
            <ErrorAlert title="Not reversed" error={rev.error} />
          </div>
        </form>
      ) : null}
    </Card>
  );
}
