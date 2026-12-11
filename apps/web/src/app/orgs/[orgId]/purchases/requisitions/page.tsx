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
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ErrorAlert } from "@/components/budgets/error-alert";
import { Money } from "@/components/money";
import { PageHeader } from "@/components/shell";
import { api } from "@/lib/api";
import { date } from "@/lib/format";
import { today } from "@/lib/loans";
import { useOrg } from "@/lib/org";
import {
  type ProcurementPolicy,
  REQUISITION_STATUS,
  type RequisitionDetail,
  type RequisitionList,
} from "@/lib/requisitions";

type Line = {
  description: string;
  quantity: string;
  unit: string;
  estimatedUnitPrice: string;
  accountId: string;
};
const blank = (): Line => ({
  description: "",
  quantity: "1",
  unit: "",
  estimatedUnitPrice: "",
  accountId: "",
});
const plusDays = (iso: string, n: number) =>
  new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000)
    .toISOString()
    .slice(0, 10);

export default function RequisitionsPage() {
  const { org, orgId } = useOrg();
  const [mine, setMine] = useState(false);
  const q = useQuery({
    queryKey: ["requisitions", orgId, mine],
    queryFn: () =>
      api<RequisitionList>(
        `/v1/orgs/${orgId}/procurement/requisitions${mine ? "?mine=true" : ""}`,
      ),
  });
  const [adding, setAdding] = useState(false);
  if (!org) return null;
  const cur = org.functionalCurrency;
  const r = q.data;
  return (
    <>
      <PageHeader
        title="Purchase requisitions"
        description="Ask to buy, get it approved by someone else, ask vendors for quotes, compare them and turn the best into a purchase order."
        actions={
          <Button onClick={() => setAdding((x) => !x)}>
            {adding ? "Close" : "Ask to buy"}
          </Button>
        }
      />
      <ErrorAlert title="Could not load requisitions" error={q.error} />
      {adding ? <NewRequisition orgId={orgId} /> : null}
      <ApprovalLevels orgId={orgId} />
      {r ? (
        <>
          <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Stat
              label="Waiting for approval"
              value={String(r.counts.waiting)}
              tone={r.counts.waiting ? "warning" : "neutral"}
              sub={
                r.can.decide
                  ? "You can approve those you did not raise"
                  : "An approver decides"
              }
            />
            <Stat
              label="Approved, to source"
              value={String(r.counts.toSource)}
              tone="accent"
              sub="Ask vendors for quotes"
            />
            <Stat
              label="Ordered"
              value={String(r.counts.ordered)}
              tone="positive"
              sub="Became purchase orders"
            />
          </div>
          <Card className="overflow-x-auto">
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 pb-0">
              <CardHeader title="Requisitions" />
              <label className="flex items-center gap-2 text-sm text-fg-muted">
                <input
                  type="checkbox"
                  checked={mine}
                  onChange={(e) => setMine(e.target.checked)}
                />{" "}
                Only mine
              </label>
            </div>
            {r.items.length ? (
              <Table aria-label="Requisitions">
                <thead>
                  <tr>
                    <Th>Requisition</Th>
                    <Th>Asked by</Th>
                    <Th>Needed by</Th>
                    <Th numeric>Estimate</Th>
                    <Th>Status</Th>
                  </tr>
                </thead>
                <tbody>
                  {r.items.map((i) => (
                    <Tr key={i.id}>
                      <Td>
                        <Link
                          className="font-medium text-accent hover:underline"
                          href={`/orgs/${orgId}/purchases/requisitions/${i.id}`}
                        >
                          {i.number} {i.title}
                        </Link>
                      </Td>
                      <Td className="text-sm">{i.requestedBy ?? "—"}</Td>
                      <Td className="whitespace-nowrap text-sm">
                        {date(i.neededBy)}
                      </Td>
                      <Td numeric>
                        <Money value={i.estimatedTotal} currency={cur} />
                      </Td>
                      <Td>
                        <Badge tone={REQUISITION_STATUS[i.status].tone}>
                          {REQUISITION_STATUS[i.status].label}
                        </Badge>
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            ) : (
              <EmptyState title="No requisitions yet">
                Ask to buy something: say what, how many, roughly what it costs
                and when it is needed.
              </EmptyState>
            )}
          </Card>
        </>
      ) : null}
    </>
  );
}

function NewRequisition({ orgId }: { orgId: string }) {
  const router = useRouter();
  const qc = useQueryClient();
  const accounts = useQuery({
    queryKey: ["requisition-accounts", orgId],
    queryFn: () =>
      api<{ id: string; code: string; name: string }[]>(
        `/v1/orgs/${orgId}/procurement/requisitions/accounts`,
      ),
  });
  const [f, setF] = useState({
    title: "",
    justification: "",
    neededBy: plusDays(today(), 14),
  });
  const [lines, setLines] = useState<Line[]>([blank()]);
  const setLine =
    (i: number, k: keyof Line) => (e: { target: { value: string } }) =>
      setLines((ls) =>
        ls.map((l, j) => (j === i ? { ...l, [k]: e.target.value } : l)),
      );
  const fallback = accounts.data?.[0]?.id ?? "";
  const m = useMutation({
    mutationFn: async () => {
      const body = {
        title: f.title,
        justification: f.justification || null,
        neededBy: f.neededBy,
        lines: lines.map((l) => ({
          description: l.description,
          quantity: l.quantity.trim(),
          unit: l.unit || null,
          estimatedUnitPrice: l.estimatedUnitPrice.replace(/,/g, "").trim(),
          accountId: l.accountId || fallback,
        })),
      };
      const created = await api<RequisitionDetail>(
        `/v1/orgs/${orgId}/procurement/requisitions`,
        { method: "POST", body },
      );
      return api<RequisitionDetail>(
        `/v1/orgs/${orgId}/procurement/requisitions/${created.id}/submit`,
        { method: "POST" },
      );
    },
    onSuccess: (r) => {
      void qc.invalidateQueries({ queryKey: ["requisitions", orgId] });
      router.push(`/orgs/${orgId}/purchases/requisitions/${r.id}`);
    },
  });
  return (
    <Card className="mb-4 p-4">
      <CardHeader
        title="Ask to buy"
        description="It goes to an approver as soon as you send it. Someone other than you must approve it."
      />
      <form
        className="mt-3 flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          m.mutate();
        }}
      >
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <Field label="What is being bought">
            {(p) => (
              <Input
                {...p}
                value={f.title}
                onChange={(e) => setF({ ...f, title: e.target.value })}
                maxLength={200}
                required
              />
            )}
          </Field>
          <Field label="Needed by">
            {(p) => (
              <Input
                {...p}
                type="date"
                value={f.neededBy}
                min={today()}
                onChange={(e) => setF({ ...f, neededBy: e.target.value })}
                required
              />
            )}
          </Field>
          <Field label="Why (optional)">
            {(p) => (
              <Input
                {...p}
                value={f.justification}
                onChange={(e) => setF({ ...f, justification: e.target.value })}
                maxLength={1000}
              />
            )}
          </Field>
        </div>
        {lines.map((l, i) => (
          <fieldset
            key={i}
            className="grid grid-cols-2 gap-3 rounded-[var(--t2t-radius-md)] border border-line p-3 md:grid-cols-6"
            aria-label={`Line ${i + 1}`}
          >
            <div className="col-span-2">
              <Field label="Item or service">
                {(p) => (
                  <Input
                    {...p}
                    value={l.description}
                    onChange={setLine(i, "description")}
                    maxLength={500}
                    required
                  />
                )}
              </Field>
            </div>
            <Field label="Quantity">
              {(p) => (
                <Input
                  {...p}
                  inputMode="decimal"
                  value={l.quantity}
                  onChange={setLine(i, "quantity")}
                  required
                />
              )}
            </Field>
            <Field label="Unit (optional)">
              {(p) => (
                <Input
                  {...p}
                  value={l.unit}
                  onChange={setLine(i, "unit")}
                  maxLength={20}
                />
              )}
            </Field>
            <Field label="Estimated unit price">
              {(p) => (
                <Input
                  {...p}
                  inputMode="decimal"
                  value={l.estimatedUnitPrice}
                  onChange={setLine(i, "estimatedUnitPrice")}
                  required
                />
              )}
            </Field>
            <Field label="Charge to">
              {(p) => (
                <Select
                  {...p}
                  value={l.accountId || fallback}
                  onChange={setLine(i, "accountId")}
                >
                  {(accounts.data ?? []).map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.code} {a.name}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </fieldset>
        ))}
        <div className="flex flex-wrap gap-3">
          <Button
            type="button"
            variant="ghost"
            onClick={() => setLines((ls) => [...ls, blank()])}
            disabled={lines.length >= 100}
          >
            Add a line
          </Button>
          {lines.length > 1 ? (
            <Button
              type="button"
              variant="ghost"
              onClick={() => setLines((ls) => ls.slice(0, -1))}
            >
              Remove the last line
            </Button>
          ) : null}
        </div>
        <ErrorAlert title="Not sent" error={m.error} />
        <div>
          <Button type="submit" loading={m.isPending}>
            Send for approval
          </Button>
        </div>
      </form>
    </Card>
  );
}

function ApprovalLevels({ orgId }: { orgId: string }) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["procurement-policy", orgId],
    queryFn: () =>
      api<ProcurementPolicy>(`/v1/orgs/${orgId}/procurement/approval-policy`),
  });
  const [f, setF] = useState<{ second: string; senior: string } | null>(null);
  const m = useMutation({
    mutationFn: (v: { second: string; senior: string }) =>
      api<ProcurementPolicy>(`/v1/orgs/${orgId}/procurement/approval-policy`, {
        method: "PUT",
        body: {
          secondApprovalFrom: v.second.replace(/,/g, "").trim() || null,
          seniorApprovalFrom: v.senior.replace(/,/g, "").trim() || null,
        },
      }),
    onSuccess: (p) => {
      qc.setQueryData(["procurement-policy", orgId], p);
      setF(null);
    },
  });
  const p = q.data;
  if (!p) return null;
  const words = (v: string | null, what: string) =>
    v ? (
      <>
        {what} from <Money value={v} currency={p.currency} />
      </>
    ) : (
      <>{what}: never</>
    );
  return (
    <Card className="mb-4 p-4">
      <CardHeader
        title="Approval levels"
        description="Larger requisitions can need a second, different approver, and an owner or admin for the final approval. A requisition keeps the levels it was sent with."
      />
      {f ? (
        <form
          className="mt-3 flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            m.mutate(f);
          }}
        >
          <Field label="Second approver from (empty for never)">
            {(x) => (
              <Input
                {...x}
                inputMode="decimal"
                value={f.second}
                onChange={(e) => setF({ ...f, second: e.target.value })}
              />
            )}
          </Field>
          <Field label="Owner or admin from (empty for never)">
            {(x) => (
              <Input
                {...x}
                inputMode="decimal"
                value={f.senior}
                onChange={(e) => setF({ ...f, senior: e.target.value })}
              />
            )}
          </Field>
          <Button type="submit" loading={m.isPending}>
            Save levels
          </Button>
          <Button type="button" variant="ghost" onClick={() => setF(null)}>
            Cancel
          </Button>
          <div className="basis-full">
            <ErrorAlert title="Levels not saved" error={m.error} />
          </div>
        </form>
      ) : (
        <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
          <span>{words(p.secondApprovalFrom, "Second approver")}</span>
          <span>{words(p.seniorApprovalFrom, "Owner or admin approval")}</span>
          {p.can.manage ? (
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                setF({
                  second: p.secondApprovalFrom ?? "",
                  senior: p.seniorApprovalFrom ?? "",
                })
              }
            >
              Change levels
            </Button>
          ) : null}
        </div>
      )}
    </Card>
  );
}
