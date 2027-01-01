"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  Dialog,
  Field,
  Input,
  Textarea,
} from "@talk2tax/ui";
import { useState } from "react";
import { api } from "@/lib/api";
import { date } from "@/lib/format";

export interface RulesValidation {
  country: string;
  rulesVersion: string;
  covers: string[];
  notModelled: string[];
  status: "VALIDATED" | "NOT_VALIDATED" | "WITHDRAWN" | "OUTDATED";
  demo: boolean;
  canPost: boolean;
  block: string | null;
  history: {
    action: "VALIDATED" | "WITHDRAWN";
    rulesVersion: string;
    validatedBy: string | null;
    qualification: string | null;
    validatedOn: string | null;
    note: string;
    recordedBy: string | null;
    at: string;
  }[];
  can: { record: boolean };
}
const STATUS = {
  VALIDATED: { label: "Validated", tone: "positive" },
  NOT_VALIDATED: { label: "Not validated", tone: "warning" },
  WITHDRAWN: { label: "Sign-off withdrawn", tone: "negative" },
  OUTDATED: { label: "Rules changed since sign-off", tone: "warning" },
} as const;

export const useRulesValidation = (orgId: string) =>
  useQuery({
    queryKey: ["payroll-rules-validation", orgId],
    queryFn: () =>
      api<RulesValidation>(`/v1/orgs/${orgId}/payroll/rules-validation`),
  });

/** The sign-off of the India payroll rules (PAY-026): pay runs post only once the current rules are validated. */
export function RulesValidationCard({ orgId }: { orgId: string }) {
  const q = useRulesValidation(orgId);
  const [acting, setActing] = useState<"VALIDATED" | "WITHDRAWN" | null>(null);
  const v = q.data;
  if (!v) return null;
  const current = v.history[0];
  return (
    <Card
      className="mt-6"
      role="region"
      aria-label="Validation of the payroll rules"
    >
      <CardHeader
        title="Validation of the payroll rules"
        description={`The India payroll rules (version ${v.rulesVersion}) are cited to their sources but must be reviewed by a payroll professional before real pay is posted. An owner or admin records that review here; pay runs can be worked out before it, but not posted.`}
        actions={
          <Badge tone={STATUS[v.status].tone}>{STATUS[v.status].label}</Badge>
        }
      />
      <div className="flex flex-col gap-3 px-5 pb-5 text-sm">
        {v.demo ? (
          <Alert title="Demo organisation">
            This organisation holds synthetic data, so its pay runs post without
            a sign-off.
          </Alert>
        ) : v.block ? (
          <Alert title="Pay runs cannot be posted">{v.block}</Alert>
        ) : null}
        {v.status === "VALIDATED" && current ? (
          <p>
            Validated by <strong>{current.validatedBy}</strong>
            {current.qualification ? ` (${current.qualification})` : ""} on{" "}
            {date(current.validatedOn!)}, recorded by{" "}
            {current.recordedBy ?? "a former member"}. {current.note}
          </p>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="font-medium">What the review covers</p>
            <ul className="mt-1 list-disc ps-5 text-fg-muted">
              {v.covers.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </div>
          <div>
            <p className="font-medium">Not built, so not covered</p>
            <ul className="mt-1 list-disc ps-5 text-fg-muted">
              {v.notModelled.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </div>
        </div>
        {v.can.record ? (
          <div className="flex gap-2">
            {v.status === "VALIDATED" ? (
              <Button
                variant="secondary"
                onClick={() => setActing("WITHDRAWN")}
              >
                Withdraw sign-off
              </Button>
            ) : (
              <Button onClick={() => setActing("VALIDATED")}>
                Record sign-off
              </Button>
            )}
          </div>
        ) : null}
        {v.history.length ? (
          <details>
            <summary className="cursor-pointer text-fg-muted">
              History ({v.history.length})
            </summary>
            <ul className="mt-2 flex flex-col gap-1">
              {v.history.map((h) => (
                <li key={h.at}>
                  {date(h.at.slice(0, 10))}:{" "}
                  {h.action === "VALIDATED"
                    ? `validated ${h.rulesVersion} by ${h.validatedBy}`
                    : "sign-off withdrawn"}
                  {h.recordedBy ? `, recorded by ${h.recordedBy}` : ""}.{" "}
                  {h.note}
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </div>
      {acting ? (
        <RecordDialog
          orgId={orgId}
          action={acting}
          version={v.rulesVersion}
          onClose={() => setActing(null)}
        />
      ) : null}
    </Card>
  );
}

function RecordDialog({
  orgId,
  action,
  version,
  onClose,
}: {
  orgId: string;
  action: "VALIDATED" | "WITHDRAWN";
  version: string;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [validatedBy, setBy] = useState("");
  const [qualification, setQualification] = useState("");
  const [validatedOn, setOn] = useState("");
  const [note, setNote] = useState("");
  const save = useMutation({
    mutationFn: () =>
      api(`/v1/orgs/${orgId}/payroll/rules-validation`, {
        method: "POST",
        body:
          action === "VALIDATED"
            ? {
                action,
                validatedBy,
                qualification: qualification || null,
                validatedOn,
                note,
              }
            : { action, note },
      }),
    onSuccess: async () => {
      await qc.invalidateQueries({
        queryKey: ["payroll-rules-validation", orgId],
      });
      onClose();
    },
  });
  const sign = action === "VALIDATED";
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={
        sign
          ? `Record the sign-off of rules ${version}`
          : "Withdraw the sign-off"
      }
      description={
        sign
          ? "Name the payroll professional who reviewed these rules for your organisation, and when. Keep their written opinion with your records."
          : "Pay runs cannot be posted again until a new sign-off is recorded."
      }
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        {save.error ? (
          <Alert title="Not saved">{save.error.message}</Alert>
        ) : null}
        {sign ? (
          <>
            <Field label="Reviewed by">
              {(p) => (
                <Input
                  {...p}
                  required
                  minLength={3}
                  maxLength={120}
                  value={validatedBy}
                  onChange={(e) => setBy(e.target.value)}
                />
              )}
            </Field>
            <Field label="Qualification (optional)">
              {(p) => (
                <Input
                  {...p}
                  maxLength={120}
                  value={qualification}
                  onChange={(e) => setQualification(e.target.value)}
                />
              )}
            </Field>
            <Field label="Reviewed on">
              {(p) => (
                <Input
                  {...p}
                  type="date"
                  required
                  value={validatedOn}
                  onChange={(e) => setOn(e.target.value)}
                />
              )}
            </Field>
          </>
        ) : null}
        <Field label={sign ? "What was reviewed" : "Why"}>
          {(p) => (
            <Textarea
              {...p}
              rows={3}
              required
              minLength={3}
              maxLength={1000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          )}
        </Field>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={save.isPending}>
            {sign ? "Record sign-off" : "Withdraw sign-off"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
