"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Dialog,
  Field,
  Input,
  Select,
  Table,
  Td,
  Textarea,
  Th,
  Tr,
} from "@talk2tax/ui";
import Link from "next/link";
import { useState } from "react";
import { ErrorAlert } from "@/components/budgets/error-alert";
import { Money } from "@/components/money";
import { api } from "@/lib/api";
import { date, today } from "@/lib/format";
import type { PurchaseOrderDetail } from "@/lib/purchase-orders";
import {
  RETURN_REASON_LABEL,
  type PurchaseReturn,
  type ReturnReason,
} from "@/lib/purchase-returns";

const QTY = /^\d{0,12}(\.\d{0,6})?$/;

/**
 * Goods sent back to the vendor from this order (PROC-012): the returns so far, a form to record
 * one (what is kept on each line can go back), and cancelling a return entered by mistake.
 */
export function PurchaseReturnsCard({
  orgId,
  order,
  onChanged,
}: {
  orgId: string;
  order: PurchaseOrderDetail;
  onChanged: () => Promise<void>;
}) {
  const qc = useQueryClient();
  const base = `/v1/orgs/${orgId}/purchases/orders/${order.id}/returns`;
  const key = ["purchase-returns", orgId, order.id];
  const q = useQuery({
    queryKey: key,
    queryFn: () => api<PurchaseReturn[]>(base),
  });
  const [open, setOpen] = useState(false);
  const [rDate, setRDate] = useState(today());
  const [reason, setReason] = useState<ReturnReason>("DAMAGED");
  const [note, setNote] = useState("");
  const [credit, setCredit] = useState(true);
  const [qty, setQty] = useState<Record<string, string>>({});
  const [cancelling, setCancelling] = useState<PurchaseReturn | null>(null);
  const [why, setWhy] = useState("");
  const refresh = async () => {
    await qc.invalidateQueries({ queryKey: ["purchase-returns", orgId] });
    await onChanged();
  };
  const record = useMutation({
    mutationFn: () =>
      api(base, {
        method: "POST",
        body: {
          returnDate: rDate,
          reason,
          note: note.trim() || null,
          raiseCredit: credit,
          lines: Object.entries(qty)
            .filter(([, v]) => Number(v || 0) > 0)
            .map(([orderLineId, quantity]) => ({ orderLineId, quantity })),
        },
      }),
    onSuccess: async () => {
      setOpen(false);
      await refresh();
    },
  });
  const cancel = useMutation({
    mutationFn: (r: PurchaseReturn) =>
      api(`${base}/${r.id}/cancel`, { method: "POST", body: { reason: why } }),
    onSuccess: async () => {
      setCancelling(null);
      await refresh();
    },
  });

  const returns = q.data ?? [];
  const kept = order.lines.filter((l) => Number(l.received) > 0);
  const canReturn =
    order.can.manage &&
    order.status !== "DRAFT" &&
    order.status !== "CANCELLED" &&
    kept.length > 0;
  const cur = order.currency;
  const startReturn = () => {
    record.reset();
    setRDate(today());
    setReason("DAMAGED");
    setNote("");
    setCredit(true);
    setQty({});
    setOpen(true);
  };
  if (!returns.length && !canReturn) return null;
  return (
    <Card>
      <CardHeader
        title="Returned to vendor"
        description="Goods sent back from what was received. What is kept falls, and so does what is left to bill. Goods already billed get a draft vendor credit at the order price; post it once the vendor agrees."
        actions={
          canReturn ? (
            <Button size="sm" variant="secondary" onClick={startReturn}>
              Return goods…
            </Button>
          ) : null
        }
      />
      <ErrorAlert title="Could not load the returns" error={q.error} />
      {returns.length === 0 ? (
        <p className="px-5 pb-5 text-sm text-fg-muted">Nothing returned.</p>
      ) : (
        <Table aria-label="Returns to the vendor">
          <thead>
            <tr>
              <Th>Return</Th>
              <Th>Date</Th>
              <Th>Why</Th>
              <Th>Returned</Th>
              <Th numeric>Value</Th>
              <Th>Vendor credit</Th>
              <Th>
                <span className="sr-only">Actions</span>
              </Th>
            </tr>
          </thead>
          <tbody>
            {returns.map((r) => {
              const gone = r.status === "CANCELLED";
              return (
                <Tr key={r.id}>
                  <Td className="font-medium">
                    {r.reference}
                    {gone ? (
                      <Badge tone="negative" className="ml-2">
                        Cancelled
                      </Badge>
                    ) : null}
                    {r.cancelReason ? (
                      <span className="block text-xs text-fg-muted">
                        {r.cancelReason}
                      </span>
                    ) : null}
                  </Td>
                  <Td>{date(r.returnDate)}</Td>
                  <Td>
                    {RETURN_REASON_LABEL[r.reason]}
                    {r.note ? (
                      <span className="block text-xs text-fg-muted">
                        {r.note}
                      </span>
                    ) : null}
                  </Td>
                  <Td className="text-sm">
                    {r.lines.map((l) => (
                      <p
                        key={l.orderLineId}
                        className={gone ? "line-through text-fg-muted" : ""}
                      >
                        Line {l.lineNo}: {l.quantity}
                        {Number(l.creditQuantity)
                          ? ` (${l.creditQuantity} billed)`
                          : ""}
                      </p>
                    ))}
                  </Td>
                  <Td numeric>
                    <Money value={r.value} currency={cur} />
                  </Td>
                  <Td>
                    {r.vendorCredit ? (
                      <Link
                        className="text-accent hover:underline"
                        href={`/orgs/${orgId}/purchases/bills/${r.vendorCredit.id}`}
                      >
                        {r.vendorCredit.number ?? "Draft vendor credit"}
                      </Link>
                    ) : r.credited ? (
                      <span className="text-sm text-fg-muted">
                        Billed; no credit raised
                      </span>
                    ) : (
                      <span className="text-sm text-fg-muted">
                        Not billed; none needed
                      </span>
                    )}
                  </Td>
                  <Td>
                    {order.can.manage && !gone ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          cancel.reset();
                          setWhy("");
                          setCancelling(r);
                        }}
                      >
                        Cancel…
                      </Button>
                    ) : null}
                  </Td>
                </Tr>
              );
            })}
          </tbody>
        </Table>
      )}
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title={`Return goods from ${order.reference}`}
        description="Enter what is going back to the vendor. Only what is kept (received, less earlier returns) can be returned."
      >
        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            record.mutate();
          }}
        >
          <div className="grid grid-cols-2 gap-3">
            <Field label="Returned on">
              {(f) => (
                <Input
                  {...f}
                  type="date"
                  value={rDate}
                  min={order.orderDate}
                  max={today()}
                  onChange={(e) => setRDate(e.target.value)}
                />
              )}
            </Field>
            <Field label="Why">
              {(f) => (
                <Select
                  {...f}
                  value={reason}
                  onChange={(e) => setReason(e.target.value as ReturnReason)}
                >
                  {Object.entries(RETURN_REASON_LABEL).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </div>
          <Field
            label="Note"
            hint={
              reason === "OTHER"
                ? "Say why the goods are going back."
                : "Optional"
            }
          >
            {(f) => (
              <Textarea
                {...f}
                rows={2}
                maxLength={1000}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            )}
          </Field>
          <Table aria-label="Quantities returned">
            <thead>
              <tr>
                <Th>Line</Th>
                <Th numeric>Kept</Th>
                <Th numeric>Billed</Th>
                <Th numeric>Returning</Th>
              </tr>
            </thead>
            <tbody>
              {kept.map((l) => (
                <tr key={l.id}>
                  <Td className="text-sm">
                    {l.lineNo}. {l.description ?? l.account?.name}
                  </Td>
                  <Td numeric className="num text-fg-muted">
                    {l.received}
                  </Td>
                  <Td numeric className="num text-fg-muted">
                    {l.billed}
                  </Td>
                  <Td numeric>
                    <Input
                      aria-label={`Returning on line ${l.lineNo}`}
                      className="num w-24 text-right"
                      inputMode="decimal"
                      value={qty[l.id] ?? ""}
                      onChange={(e) =>
                        QTY.test(e.target.value) &&
                        setQty((x) => ({ ...x, [l.id]: e.target.value }))
                      }
                    />
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={credit}
              onChange={(e) => setCredit(e.target.checked)}
            />
            Prepare a draft vendor credit for goods already billed
          </label>
          <ErrorAlert
            title="The return was not recorded"
            error={record.error}
          />
          <div className="flex justify-end">
            <Button type="submit" loading={record.isPending}>
              Record return
            </Button>
          </div>
        </form>
      </Dialog>
      <Dialog
        open={!!cancelling}
        onOpenChange={(v) => !v && setCancelling(null)}
        title={cancelling ? `Cancel return ${cancelling.reference}` : ""}
        description="For a return entered by mistake. The goods count as kept again and a draft vendor credit made for it is deleted. A posted credit must be voided first."
      >
        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (cancelling) cancel.mutate(cancelling);
          }}
        >
          <Field label="Reason">
            {(f) => (
              <Textarea
                {...f}
                rows={2}
                maxLength={500}
                value={why}
                onChange={(e) => setWhy(e.target.value)}
              />
            )}
          </Field>
          <ErrorAlert
            title="The return was not cancelled"
            error={cancel.error}
          />
          <div className="flex justify-end">
            <Button
              type="submit"
              variant="danger"
              loading={cancel.isPending}
              disabled={!why.trim()}
            >
              Cancel return
            </Button>
          </div>
        </form>
      </Dialog>
    </Card>
  );
}
