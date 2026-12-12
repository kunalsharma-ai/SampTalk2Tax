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
  Select,
  Table,
  Td,
  Th,
  Tr,
} from "@talk2tax/ui";
import { useParams } from "next/navigation";
import { useRef, useState } from "react";
import { AttachmentsPanel } from "@/components/attachments";
import { ErrorAlert } from "@/components/budgets/error-alert";
import { PageHeader } from "@/components/shell";
import { api, uploadFile } from "@/lib/api";
import {
  CLAUSE_LABEL,
  FIELD_LABEL,
  STATUS_LABEL,
  expiryText,
  pct,
  type VaultDocument,
  type VaultList,
  type VersionComparison,
} from "@/lib/document-vault";
import { useOrg } from "@/lib/org";
import { can, type AttachmentVersion } from "@/lib/types";

type Decision = {
  action: "CONFIRM" | "CORRECT" | "REJECT";
  value?: string | null;
};
type Patch = { title?: string; kind?: string; tags?: string[] };

/** One vault document (DOC-001 to DOC-027): what was read from it, review, clauses, obligations and versions. */
export default function VaultDocumentPage() {
  const { org, orgId } = useOrg();
  const { documentId } = useParams<{ documentId: string }>();
  const qc = useQueryClient();
  const base = `/v1/orgs/${orgId}/document-vault/${documentId}`;
  const key = ["vault-document", orgId, documentId];
  const q = useQuery({
    queryKey: key,
    queryFn: () => api<VaultDocument>(base),
  });
  const kinds = useQuery({
    queryKey: ["vault", orgId, ""],
    queryFn: () => api<VaultList>(`/v1/orgs/${orgId}/document-vault`),
  });
  const set = (d: VaultDocument) => {
    qc.setQueryData(key, d);
    void qc.invalidateQueries({ queryKey: ["vault", orgId] });
    void qc.invalidateQueries({ queryKey: ["attachments"] });
    void qc.invalidateQueries({ queryKey: ["attachment-versions"] });
  };
  const patch = useMutation({
    mutationFn: (body: Patch) =>
      api<VaultDocument>(base, { method: "PATCH", body }),
    onSuccess: set,
  });
  if (!org) return null;
  const manage = can(org.role, "journals.create");
  const d = q.data;
  return (
    <>
      <PageHeader
        title={d ? d.title : "Vault document"}
        description={
          d
            ? `${d.reference}, ${d.kindLabel.toLowerCase()}. ${expiryText(d.expiry)}.`
            : undefined
        }
      />
      <ErrorAlert title="Could not load the document" error={q.error} />
      {d ? (
        <>
          {d.textProblem ? (
            <Alert tone="warning" title="The text could not be read">
              {d.textProblem}. Enter the values yourself below.
            </Alert>
          ) : null}
          {d.textSource === "OCR" && d.ocrConfidence != null ? (
            <p className="mb-2 text-xs text-fg-muted">
              Read from a photo by OCR with {d.ocrConfidence}% confidence.
            </p>
          ) : null}
          <div className="my-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card className="p-4">
              <CardHeader title="Document details" />
              <div className="flex flex-col gap-3">
                <Field
                  label="Kind"
                  hint={
                    d.kindConfirmed
                      ? "Set by a person."
                      : `Read with ${pct(d.kindConfidence)} confidence${d.kindNeedsReview ? ": please check" : ""}.`
                  }
                >
                  {(x) => (
                    <Select
                      {...x}
                      value={d.kind}
                      disabled={!manage}
                      onChange={(e) => patch.mutate({ kind: e.target.value })}
                    >
                      {kinds.data?.kinds.map((k) => (
                        <option key={k.key} value={k.key}>
                          {k.label}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
                <TagsField
                  tags={d.tags}
                  disabled={!manage}
                  onSave={(tags) => patch.mutate({ tags })}
                />
                <ErrorAlert
                  title="The change was not saved"
                  error={patch.error}
                />
              </div>
            </Card>
            <Card className="p-4">
              <CardHeader title="Key sentences" />
              {d.summary.length ? (
                <ul
                  className="list-disc pl-5 text-sm"
                  aria-label="Key sentences"
                >
                  {d.summary.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-fg-muted">No text to summarise.</p>
              )}
              <p className="mt-2 text-xs text-fg-faint">
                Sentences taken word for word from the document, not written by
                AI.
              </p>
            </Card>
          </div>
          <FieldsCard d={d} base={base} manage={manage} onSaved={set} />
          {d.conflicts.length ? (
            <ConflictsCard d={d} base={base} manage={manage} onSaved={set} />
          ) : null}
          {d.clauses.length ? (
            <Card className="mb-4 overflow-x-auto p-4">
              <CardHeader title="Contract clauses" />
              <Table aria-label="Contract clauses">
                <thead>
                  <tr>
                    <Th>Clause</Th>
                    <Th>What it says</Th>
                  </tr>
                </thead>
                <tbody>
                  {d.clauses.map((c, i) => (
                    <Tr key={i}>
                      <Td>{CLAUSE_LABEL[c.type] ?? c.type}</Td>
                      <Td className="text-sm">{c.text}</Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            </Card>
          ) : null}
          {d.obligations.length ? (
            <Card className="mb-4 overflow-x-auto p-4">
              <CardHeader title="Payment obligations" />
              <Table aria-label="Payment obligations">
                <thead>
                  <tr>
                    <Th>What is owed</Th>
                    <Th numeric>Amount</Th>
                    <Th>When</Th>
                  </tr>
                </thead>
                <tbody>
                  {d.obligations.map((o, i) => (
                    <Tr key={i}>
                      <Td className="text-sm">{o.description}</Td>
                      <Td numeric>
                        {o.amount
                          ? `${o.currency ?? ""} ${o.amount}`
                          : "Not stated"}
                      </Td>
                      <Td className="text-xs">
                        {o.frequency ? o.frequency.toLowerCase() : ""}
                        {o.dueDate
                          ? `${o.frequency ? ", " : ""}from ${o.dueDate}`
                          : ""}
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            </Card>
          ) : null}
          <VersionsCard
            d={d}
            base={base}
            orgId={orgId}
            manage={manage}
            onSaved={set}
          />
          <AttachmentsPanel
            entityType="VAULT_DOCUMENT"
            entityId={d.id}
            canManage={false}
          />
        </>
      ) : null}
    </>
  );
}

function TagsField({
  tags,
  disabled,
  onSave,
}: {
  tags: string[];
  disabled: boolean;
  onSave: (t: string[]) => void;
}) {
  const [v, setV] = useState(tags.join(", "));
  return (
    <div className="flex items-end gap-2">
      <Field label="Tags" hint="Separate with commas.">
        {(x) => (
          <Input
            {...x}
            value={v}
            disabled={disabled}
            onChange={(e) => setV(e.target.value)}
          />
        )}
      </Field>
      {!disabled ? (
        <Button
          size="sm"
          variant="secondary"
          onClick={() =>
            onSave(
              v
                .split(",")
                .map((t) => t.trim())
                .filter(Boolean),
            )
          }
        >
          Save tags
        </Button>
      ) : null}
    </div>
  );
}

function FieldsCard({
  d,
  base,
  manage,
  onSaved,
}: {
  d: VaultDocument;
  base: string;
  manage: boolean;
  onSaved: (d: VaultDocument) => void;
}) {
  const [editing, setEditing] = useState<{ key: string; value: string } | null>(
    null,
  );
  const decide = useMutation({
    mutationFn: ({ key, body }: { key: string; body: Decision }) =>
      api<VaultDocument>(`${base}/fields/${key}`, { method: "POST", body }),
    onSuccess: (x) => {
      setEditing(null);
      onSaved(x);
    },
  });
  return (
    <Card className="mb-4 overflow-x-auto p-4">
      <CardHeader title="Read from the document" />
      {d.fields.length ? (
        <Table aria-label="Read from the document">
          <thead>
            <tr>
              <Th>Field</Th>
              <Th>Value</Th>
              <Th>Confidence</Th>
              <Th>Read from</Th>
              <Th>State</Th>
              <Th />
            </tr>
          </thead>
          <tbody>
            {d.fields.map((f) => (
              <Tr key={f.key}>
                <Td>{FIELD_LABEL[f.key] ?? f.key}</Td>
                <Td>
                  {editing?.key === f.key ? (
                    <Input
                      aria-label={`Correct ${FIELD_LABEL[f.key] ?? f.key}`}
                      value={editing.value}
                      onChange={(e) =>
                        setEditing({ key: f.key, value: e.target.value })
                      }
                    />
                  ) : (
                    <span
                      className={f.status === "REJECTED" ? "line-through" : ""}
                    >
                      {f.value}
                    </span>
                  )}
                  {f.issues.map((i) => (
                    <span key={i} className="block text-xs text-negative">
                      {i}
                    </span>
                  ))}
                </Td>
                <Td>{pct(f.confidence)}</Td>
                <Td className="max-w-xs text-xs text-fg-muted">{f.source}</Td>
                <Td>
                  <Badge
                    tone={
                      f.needsReview
                        ? "warning"
                        : f.status === "REJECTED"
                          ? "neutral"
                          : "positive"
                    }
                  >
                    {f.needsReview ? "Check this" : STATUS_LABEL[f.status]}
                  </Badge>
                </Td>
                <Td>
                  {manage ? (
                    editing?.key === f.key ? (
                      <div className="flex gap-1">
                        <Button
                          size="sm"
                          loading={decide.isPending}
                          onClick={() =>
                            decide.mutate({
                              key: f.key,
                              body: { action: "CORRECT", value: editing.value },
                            })
                          }
                        >
                          Save
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setEditing(null)}
                        >
                          Cancel
                        </Button>
                      </div>
                    ) : (
                      <div className="flex gap-1">
                        {f.status === "SUGGESTED" ? (
                          <Button
                            size="sm"
                            variant="secondary"
                            aria-label={`Confirm ${FIELD_LABEL[f.key] ?? f.key}`}
                            onClick={() =>
                              decide.mutate({
                                key: f.key,
                                body: { action: "CONFIRM" },
                              })
                            }
                          >
                            Confirm
                          </Button>
                        ) : null}
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label={`Correct ${FIELD_LABEL[f.key] ?? f.key} value`}
                          onClick={() =>
                            setEditing({ key: f.key, value: f.value })
                          }
                        >
                          Correct
                        </Button>
                        {f.status !== "REJECTED" ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label={`Reject ${FIELD_LABEL[f.key] ?? f.key}`}
                            onClick={() =>
                              decide.mutate({
                                key: f.key,
                                body: { action: "REJECT" },
                              })
                            }
                          >
                            Reject
                          </Button>
                        ) : null}
                      </div>
                    )
                  ) : null}
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      ) : (
        <p className="text-sm text-fg-muted">
          Nothing was read from this document.
        </p>
      )}
      <p className="mt-2 text-xs text-fg-faint">
        Values below 80% confidence or with a problem wait for you. A confirmed
        or corrected value is never replaced by a later reading.
      </p>
      <ErrorAlert title="The value was not saved" error={decide.error} />
    </Card>
  );
}

function ConflictsCard({
  d,
  base,
  manage,
  onSaved,
}: {
  d: VaultDocument;
  base: string;
  manage: boolean;
  onSaved: (d: VaultDocument) => void;
}) {
  const decide = useMutation({
    mutationFn: ({ key, body }: { key: string; body: Decision }) =>
      api<VaultDocument>(`${base}/fields/${key}`, { method: "POST", body }),
    onSuccess: onSaved,
  });
  return (
    <Card className="mb-4 overflow-x-auto p-4">
      <CardHeader title="Readings that differ" />
      <Table aria-label="Readings that differ">
        <thead>
          <tr>
            <Th>Field</Th>
            <Th>Kept</Th>
            <Th>Newest file says</Th>
            <Th />
          </tr>
        </thead>
        <tbody>
          {d.conflicts.map((c) => (
            <Tr key={c.key}>
              <Td>{FIELD_LABEL[c.key] ?? c.key}</Td>
              <Td>{c.kept}</Td>
              <Td>
                {c.read}
                <span className="block text-xs text-fg-muted">{c.source}</span>
              </Td>
              <Td>
                {manage ? (
                  <div className="flex gap-1">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        decide.mutate({
                          key: c.key,
                          body: { action: "CORRECT", value: c.kept },
                        })
                      }
                    >
                      Keep
                    </Button>
                    <Button
                      size="sm"
                      onClick={() =>
                        decide.mutate({
                          key: c.key,
                          body: { action: "CORRECT", value: c.read },
                        })
                      }
                    >
                      Use the new reading
                    </Button>
                  </div>
                ) : null}
              </Td>
            </Tr>
          ))}
        </tbody>
      </Table>
      <ErrorAlert title="The choice was not saved" error={decide.error} />
    </Card>
  );
}

function VersionsCard({
  d,
  base,
  orgId,
  manage,
  onSaved,
}: {
  d: VaultDocument;
  base: string;
  orgId: string;
  manage: boolean;
  onSaved: (d: VaultDocument) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [note, setNote] = useState("");
  const versions = useQuery({
    queryKey: ["attachment-versions", orgId, d.attachmentId],
    queryFn: () =>
      api<AttachmentVersion[]>(
        `/v1/orgs/${orgId}/attachments/${d.attachmentId}/versions`,
      ),
    enabled: !!d.attachmentId,
  });
  const list = versions.data ?? [];
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const compare = useQuery({
    queryKey: ["vault-compare", base, from, to],
    queryFn: () =>
      api<VersionComparison>(`${base}/compare?from=${from}&to=${to}`),
    enabled: !!from && !!to && from !== to,
  });
  const upload = useMutation({
    mutationFn: (f: File) =>
      uploadFile<VaultDocument>(
        `${base}/versions?fileName=${encodeURIComponent(f.name)}&note=${encodeURIComponent(note.trim())}`,
        f,
      ),
    onSuccess: (x) => {
      setNote("");
      onSaved(x);
    },
  });
  return (
    <Card className="mb-4 p-4">
      <CardHeader title="File versions" />
      {manage ? (
        <div className="mb-3 flex flex-wrap items-end gap-3">
          <Field label="Why the file changed">
            {(x) => (
              <Input
                {...x}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            )}
          </Field>
          <input
            ref={input}
            type="file"
            aria-label="New version file"
            accept="application/pdf,image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) upload.mutate(f);
              e.target.value = "";
            }}
          />
          <Button
            variant="secondary"
            loading={upload.isPending}
            disabled={note.trim().length < 3}
            onClick={() => input.current?.click()}
          >
            Upload a new version
          </Button>
        </div>
      ) : null}
      {upload.data?.comparison ? (
        <p role="status" className="mb-2 text-sm">
          New version read: {upload.data.comparison.added} lines added,{" "}
          {upload.data.comparison.removed} removed.
        </p>
      ) : null}
      <ErrorAlert title="The new version was not filed" error={upload.error} />
      {list.length > 1 ? (
        <>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {(["Earlier version", "Later version"] as const).map((label, i) => (
              <Field key={label} label={label}>
                {(x) => (
                  <Select
                    {...x}
                    value={i ? to : from}
                    onChange={(e) =>
                      i ? setTo(e.target.value) : setFrom(e.target.value)
                    }
                  >
                    <option value="">Choose</option>
                    {list.map((v) => (
                      <option key={v.id} value={v.id}>
                        Version {v.version}: {v.fileName}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
            ))}
          </div>
          {compare.data ? (
            <div
              className="mt-3 rounded border border-line p-2 font-mono text-xs"
              aria-label="Changes between versions"
            >
              {compare.data.lines.map((l, i) => (
                <div
                  key={i}
                  className={
                    l.change === "ADDED"
                      ? "text-positive"
                      : l.change === "REMOVED"
                        ? "text-negative line-through"
                        : "text-fg-muted"
                  }
                >
                  {l.change === "ADDED"
                    ? "+ "
                    : l.change === "REMOVED"
                      ? "- "
                      : "  "}
                  {l.text}
                </div>
              ))}
            </div>
          ) : null}
        </>
      ) : (
        <p className="text-sm text-fg-muted">One version so far.</p>
      )}
    </Card>
  );
}
