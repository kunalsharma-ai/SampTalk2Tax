"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Badge, Button } from "@talk2tax/ui";
import { ErrorAlert } from "@/components/budgets/error-alert";
import { api } from "@/lib/api";
import type { BankCheck, BankChecks } from "@/lib/bank-verification";
import { dateTime } from "@/lib/format";

const statusTone = (c: BankCheck) =>
  c.status === "ACTIVE"
    ? c.nameMatch === "MATCH"
      ? "positive"
      : "warning"
    : c.status === "PENDING"
      ? "neutral"
      : "negative";

/**
 * INTG-005: check the vendor's Indian account with the bank through the organisation's
 * verification provider. The answer is evidence for whoever verifies the details; it does not
 * verify them.
 */
export function BankChecksPanel({
  orgId,
  contactId,
  detailsKey,
}: {
  orgId: string;
  contactId: string;
  detailsKey: unknown[];
}) {
  const qc = useQueryClient();
  const base = `/v1/orgs/${orgId}/contacts/${contactId}/bank-details/checks`;
  const key = ["vendor-bank-checks", orgId, contactId];
  const q = useQuery({ queryKey: key, queryFn: () => api<BankChecks>(base) });
  const done = (r: BankChecks) => {
    qc.setQueryData(key, r);
    void qc.invalidateQueries({ queryKey: detailsKey });
  };
  const start = useMutation({
    mutationFn: () => api<BankChecks>(base, { method: "POST" }),
    onSuccess: done,
  });
  const refresh = useMutation({
    mutationFn: (id: string) =>
      api<BankChecks>(`${base}/${id}/refresh`, { method: "POST" }),
    onSuccess: done,
  });
  const d = q.data;
  if (!d)
    return (
      <ErrorAlert title="Could not load the bank checks" error={q.error} />
    );
  const latest = d.checks.find((c) => c.current);
  if (!d.checks.length && !d.canCheck) return null;
  return (
    <section
      aria-label="Checks with the bank"
      className="mt-4 border-t border-border pt-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-medium">Checks with the bank</h3>
        {d.canCheck ? (
          <Button
            size="sm"
            variant="secondary"
            disabled={!d.providerReady}
            loading={start.isPending}
            onClick={() => start.mutate()}
          >
            Check with the bank
          </Button>
        ) : null}
      </div>
      {d.canCheck && !d.providerReady ? (
        <p className="mt-1 text-xs text-fg-muted">
          Set up {d.providerName} under Settings, Connected apps, to check
          accounts with the bank.
        </p>
      ) : (
        <p className="mt-1 text-xs text-fg-muted">
          {d.providerName} sends a small credit to the account and reports
          whether it is active and the name the bank holds. This is evidence for
          whoever verifies the details; it does not verify them.
        </p>
      )}
      <ErrorAlert
        title="The check did not start"
        error={start.error ?? refresh.error}
      />
      {latest && latest.status === "ACTIVE" && latest.nameMatch !== "MATCH" ? (
        <div className="mt-3">
          <Alert
            tone="warning"
            title={latest.nameMatchLabel ?? "Check the name"}
          >
            The bank holds this account for “{latest.registeredName}”, but the
            account holder entered is “{latest.accountName}”. Confirm with the
            vendor before verifying.
          </Alert>
        </div>
      ) : null}
      {latest && (latest.status === "INVALID" || latest.status === "FAILED") ? (
        <div className="mt-3">
          <Alert tone="negative" title={latest.statusLabel}>
            {latest.error ?? latest.summary}
          </Alert>
        </div>
      ) : null}
      {d.checks.length ? (
        <ul className="mt-3 space-y-2 text-sm">
          {d.checks.map((c) => (
            <li
              key={c.id}
              className="flex flex-wrap items-start justify-between gap-2"
            >
              <div>
                <Badge tone={statusTone(c)}>
                  {c.status === "ACTIVE" && c.nameMatchLabel
                    ? c.nameMatchLabel
                    : c.statusLabel}
                </Badge>{" "}
                <span className="num">…{c.accountLast4}</span> · {c.ifsc}
                {c.current ? null : (
                  <span className="text-xs text-fg-muted">
                    {" "}
                    (earlier details)
                  </span>
                )}
                <span className="block text-xs text-fg-muted">
                  {c.error ?? c.summary} Asked by {c.requestedBy},{" "}
                  {dateTime(c.createdAt)}.
                </span>
              </div>
              {c.status === "PENDING" && d.canCheck ? (
                <Button
                  size="sm"
                  variant="ghost"
                  loading={refresh.isPending && refresh.variables === c.id}
                  onClick={() => refresh.mutate(c.id)}
                >
                  Ask again
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
