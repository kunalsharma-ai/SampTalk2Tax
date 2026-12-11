"use client";
import { useMutation } from "@tanstack/react-query";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  Field,
  Input,
} from "@talk2tax/ui";
import Link from "next/link";
import { useState } from "react";
import { ErrorAlert } from "@/components/budgets/error-alert";
import { api } from "@/lib/api";
import { date } from "@/lib/format";

export type VendorRenewalState =
  | "NOT_DUE"
  | "DUE"
  | "LAPSED"
  | "RENEWED"
  | "NOT_RENEWING"
  | "TERMINATED";

export interface ContractRenewal {
  state: VendorRenewalState;
  daysLeft: number;
  dueFrom: string;
  renewsFrom: string;
  renewedBy: {
    id: string;
    reference: string;
    startDate: string;
    endDate: string;
  } | null;
  renews: { id: string; reference: string } | null;
  decision: { decision: "NOT_RENEWING"; reason: string; at: string } | null;
}

export const RENEWAL_LABEL: Record<VendorRenewalState, string> = {
  NOT_DUE: "Not due yet",
  DUE: "Renewal due",
  LAPSED: "Ended without renewal",
  RENEWED: "Renewed",
  NOT_RENEWING: "Not renewing",
  TERMINATED: "Terminated",
};
export const RENEWAL_TONE: Record<
  VendorRenewalState,
  "neutral" | "positive" | "warning" | "negative"
> = {
  NOT_DUE: "neutral",
  DUE: "warning",
  LAPSED: "negative",
  RENEWED: "positive",
  NOT_RENEWING: "neutral",
  TERMINATED: "neutral",
};

export function daysWords(n: number) {
  if (n === 0) return "ends today";
  return n > 0
    ? `ends in ${n} ${n === 1 ? "day" : "days"}`
    : `ended ${-n} ${n === -1 ? "day" : "days"} ago`;
}

/** Renewal of one vendor contract (PROC-015): renew with a price change, or record not renewing. */
export function ContractRenewalCard<T>({
  orgId,
  contractId,
  renewal,
  endDate,
  paymentTermsDays,
  canManage,
  onDone,
}: {
  orgId: string;
  contractId: string;
  renewal: ContractRenewal;
  endDate: string;
  paymentTermsDays: number | null;
  canManage: boolean;
  onDone: (c: T) => void;
}) {
  const base = `/v1/orgs/${orgId}/purchases/vendor-contracts/${contractId}`;
  const plusYear = (iso: string) =>
    `${Number(iso.slice(0, 4)) + 1}${iso.slice(4)}`;
  const [f, setF] = useState({
    endDate: plusYear(endDate),
    changePercent: "0",
    paymentTermsDays: paymentTermsDays === null ? "" : String(paymentTermsDays),
  });
  const [reason, setReason] = useState("");
  const renew = useMutation({
    mutationFn: () =>
      api<{ id: string }>(`${base}/renew`, {
        method: "POST",
        body: {
          endDate: f.endDate,
          changePercent: f.changePercent.trim() || null,
          paymentTermsDays: f.paymentTermsDays.trim()
            ? Number.parseInt(f.paymentTermsDays, 10)
            : null,
        },
      }),
    onSuccess: (x) => {
      window.location.assign(
        `/orgs/${orgId}/purchases/vendor-contracts/${x.id}`,
      );
    },
  });
  const decline = useMutation({
    mutationFn: () =>
      api<T>(`${base}/not-renewing`, { method: "POST", body: { reason } }),
    onSuccess: onDone,
  });
  const open =
    renewal.state === "DUE" ||
    renewal.state === "LAPSED";
  return (
    <Card className="mb-4">
      <CardHeader
        title="Renewal"
        description={`Due from ${date(renewal.dueFrom)}; the contract ${daysWords(renewal.daysLeft)}.`}
      />
      <div className="flex flex-col gap-3 p-4 pt-0">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Badge tone={RENEWAL_TONE[renewal.state]}>
            {RENEWAL_LABEL[renewal.state]}
          </Badge>
          {renewal.renews ? (
            <span>
              Renews{" "}
              <Link
                className="text-accent underline"
                href={`/orgs/${orgId}/purchases/vendor-contracts/${renewal.renews.id}`}
              >
                {renewal.renews.reference}
              </Link>
            </span>
          ) : null}
          {renewal.renewedBy ? (
            <span>
              Renewed by{" "}
              <Link
                className="text-accent underline"
                href={`/orgs/${orgId}/purchases/vendor-contracts/${renewal.renewedBy.id}`}
              >
                {renewal.renewedBy.reference}
              </Link>
              , {date(renewal.renewedBy.startDate)} to{" "}
              {date(renewal.renewedBy.endDate)}
            </span>
          ) : null}
          {renewal.decision ? (
            <span>Not renewing: {renewal.decision.reason}</span>
          ) : null}
        </div>
        {renewal.state === "LAPSED" ? (
          <Alert
            tone="warning"
            title="Bills are no longer checked against agreed prices"
          >
            Renew the contract from {date(renewal.renewsFrom)}, or record that
            it will not be renewed.
          </Alert>
        ) : null}
        {open && canManage ? (
          <>
            <form
              className="flex flex-wrap items-end gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                renew.mutate();
              }}
            >
              <Field
                label="Renewal ends"
                hint={`Starts ${date(renewal.renewsFrom)}`}
              >
                {(p) => (
                  <Input
                    {...p}
                    type="date"
                    className="w-44"
                    min={renewal.renewsFrom}
                    value={f.endDate}
                    onChange={(e) => setF({ ...f, endDate: e.target.value })}
                    required
                  />
                )}
              </Field>
              <Field
                label="Price change (%)"
                hint="Applied to every contract price"
              >
                {(p) => (
                  <Input
                    {...p}
                    inputMode="decimal"
                    className="w-32"
                    value={f.changePercent}
                    onChange={(e) =>
                      setF({ ...f, changePercent: e.target.value })
                    }
                  />
                )}
              </Field>
              <Field label="Renewal payment terms (days)">
                {(p) => (
                  <Input
                    {...p}
                    inputMode="numeric"
                    className="w-32"
                    value={f.paymentTermsDays}
                    onChange={(e) =>
                      setF({ ...f, paymentTermsDays: e.target.value })
                    }
                  />
                )}
              </Field>
              <Button type="submit" size="sm" loading={renew.isPending}>
                Renew
              </Button>
            </form>
            <ErrorAlert title="Not renewed" error={renew.error} />
            {!renewal.decision ? (
              <form
                className="flex flex-wrap items-end gap-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  decline.mutate();
                }}
              >
                <Field label="Why it will not be renewed">
                  {(p) => (
                    <Input
                      {...p}
                      className="w-72"
                      value={reason}
                      maxLength={1000}
                      onChange={(e) => setReason(e.target.value)}
                    />
                  )}
                </Field>
                <Button
                  type="submit"
                  variant="secondary"
                  size="sm"
                  disabled={!reason.trim()}
                  loading={decline.isPending}
                >
                  Not renewing
                </Button>
              </form>
            ) : null}
            <ErrorAlert title="Not recorded" error={decline.error} />
          </>
        ) : null}
      </div>
    </Card>
  );
}
