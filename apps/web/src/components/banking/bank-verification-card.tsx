"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge, Button, Card, CardHeader, Field, Input } from "@talk2tax/ui";
import { useState } from "react";
import { ErrorAlert } from "@/components/budgets/error-alert";
import { api } from "@/lib/api";
import type { BankVerificationSettings } from "@/lib/bank-verification";

/** INTG-005: the organisation's own RazorpayX keys for checking vendors' bank accounts. Owners and admins only. */
export function BankVerificationCard({ orgId }: { orgId: string }) {
  const qc = useQueryClient();
  const url = `/v1/orgs/${orgId}/bank-verification/settings`;
  const key = ["bank-verification-settings", orgId];
  const q = useQuery({
    queryKey: key,
    queryFn: () => api<BankVerificationSettings>(url),
  });
  const [keyId, setKeyId] = useState<string | null>(null);
  const [keySecret, setKeySecret] = useState("");
  const [sourceAccount, setSourceAccount] = useState("");
  const onSuccess = (s: BankVerificationSettings) => {
    qc.setQueryData(key, s);
    setKeySecret("");
    setSourceAccount("");
  };
  const s = q.data;
  const save = useMutation({
    mutationFn: (enabled: boolean) =>
      api<BankVerificationSettings>(url, {
        method: "PUT",
        body: {
          keyId: keyId ?? s?.keyId ?? "",
          keySecret: keySecret.trim() || null,
          sourceAccount: sourceAccount.trim() || null,
          enabled,
        },
      }),
    onSuccess,
  });
  const remove = useMutation({
    mutationFn: () => api<BankVerificationSettings>(url, { method: "DELETE" }),
    onSuccess,
  });
  return (
    <Card
      className="mt-6 p-4"
      role="region"
      aria-label="Bank account verification"
    >
      <CardHeader
        title="Bank account verification"
        description="Check a vendor's Indian bank account with the bank before paying it: RazorpayX sends a small credit from your RazorpayX account and reports whether the account is active and the name the bank holds. Uses your own RazorpayX keys, kept encrypted and never shown again."
      />
      <ErrorAlert
        title="Could not load the verification provider"
        error={q.error}
      />
      {s ? (
        <div className="mt-2">
          <p className="text-sm">
            {s.configured ? (
              <>
                <Badge tone={s.enabled ? "positive" : "neutral"}>
                  {s.enabled ? "On" : "Off"}
                </Badge>{" "}
                {s.providerName}: key id {s.keyId}, secret ending {s.secretHint}
                , paid from account {s.sourceAccountHint}.
              </>
            ) : (
              "Not set up yet."
            )}
          </p>
          <form
            className="mt-4 grid gap-4 sm:grid-cols-3"
            onSubmit={(e) => {
              e.preventDefault();
              save.mutate(true);
            }}
          >
            <Field label="Key id">
              {(p) => (
                <Input
                  {...p}
                  value={keyId ?? s.keyId ?? ""}
                  onChange={(e) => setKeyId(e.target.value)}
                  autoComplete="off"
                  required
                  maxLength={100}
                  placeholder="rzp_live_…"
                />
              )}
            </Field>
            <Field
              label="Key secret"
              hint={
                s.configured
                  ? "Leave empty to keep the saved secret."
                  : "From RazorpayX, Settings, API keys."
              }
            >
              {(p) => (
                <Input
                  {...p}
                  type="password"
                  value={keySecret}
                  onChange={(e) => setKeySecret(e.target.value)}
                  autoComplete="new-password"
                  required={!s.configured}
                  maxLength={200}
                />
              )}
            </Field>
            <Field
              label="RazorpayX account number"
              hint={
                s.configured
                  ? "Leave empty to keep the saved account."
                  : "The account that pays the verification credit."
              }
            >
              {(p) => (
                <Input
                  {...p}
                  value={sourceAccount}
                  onChange={(e) => setSourceAccount(e.target.value)}
                  autoComplete="off"
                  required={!s.configured}
                  maxLength={30}
                  inputMode="numeric"
                />
              )}
            </Field>
            <div className="flex flex-wrap gap-2 sm:col-span-3">
              <ErrorAlert
                title="Could not save the verification provider"
                error={save.error ?? remove.error}
              />
              <Button
                type="submit"
                loading={save.isPending && save.variables === true}
              >
                {s.configured ? "Save" : "Set up"}
              </Button>
              {s.configured && s.enabled ? (
                <Button
                  type="button"
                  variant="secondary"
                  loading={save.isPending && save.variables === false}
                  onClick={() => save.mutate(false)}
                >
                  Turn off
                </Button>
              ) : null}
              {s.configured ? (
                <Button
                  type="button"
                  variant="ghost"
                  loading={remove.isPending}
                  onClick={() => remove.mutate()}
                >
                  Remove keys
                </Button>
              ) : null}
            </div>
          </form>
        </div>
      ) : null}
    </Card>
  );
}
