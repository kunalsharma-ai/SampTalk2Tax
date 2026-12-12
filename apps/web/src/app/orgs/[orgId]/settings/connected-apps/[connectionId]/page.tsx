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
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ErrorAlert } from "@/components/budgets/error-alert";
import { PageHeader } from "@/components/shell";
import { api } from "@/lib/api";
import { dateTime } from "@/lib/format";
import {
  CONTACT_FIELD_LABEL,
  ENTITY_LABEL,
  RUN_TONE,
  STATE_LABEL,
  STATE_TONE,
  type Connection,
  type MappingRow,
  type Reconciliation,
  type SyncEntity,
  type SyncRun,
} from "@/lib/integration-platform";
import { useOrg } from "@/lib/org";
import { can } from "@/lib/types";

type Settings = {
  name: string;
  scopes: string[];
  requestsPerMinute: number;
  enabled: boolean;
  credential: string | null;
};
type MappingBody = { mapping: MappingRow[] };
type SandboxBody = {
  failNext?: string | null;
  edit?: { externalId: string; field: string; value: string } | null;
  remove?: string | null;
  reset?: boolean;
};

/** One connection (INTG-038 to INTG-049): settings, field mapping, sync, history, reconciliation and the sandbox. */
export default function ConnectionPage() {
  const { org, orgId } = useOrg();
  const { connectionId } = useParams<{ connectionId: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const base = `/v1/orgs/${orgId}/integration-platform/connections/${connectionId}`;
  const key = ["connection", orgId, connectionId];
  const manage = !!org && can(org.role, "org.manage");
  const q = useQuery({
    queryKey: key,
    queryFn: () => api<Connection>(base),
    enabled: manage,
  });
  const c = q.data;
  const refresh = (x: Connection) => qc.setQueryData(key, x);
  const [entity, setEntity] = useState<SyncEntity>("CUSTOMER");
  useEffect(() => {
    if (c && !c.entities.includes(entity) && c.entities[0])
      setEntity(c.entities[0]);
  }, [c, entity]);
  const sync = useMutation({
    mutationFn: (e: SyncEntity) =>
      api<SyncRun>(`${base}/sync`, { method: "POST", body: { entity: e } }),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: key });
      void qc.invalidateQueries({
        queryKey: ["reconciliation", orgId, connectionId],
      });
    },
  });
  const remove = useMutation({
    mutationFn: () => api(base, { method: "DELETE" }),
    onSuccess: () => router.push(`/orgs/${orgId}/settings/connected-apps`),
  });
  if (!org) return null;
  if (!manage)
    return (
      <Alert tone="warning" title="Owners and admins only">
        Ask an owner or admin of this organisation.
      </Alert>
    );
  return (
    <>
      <PageHeader
        title={c ? c.name : "Connection"}
        description={
          c
            ? `${c.connectorName}, ${c.mode === "SANDBOX" ? "in the sandbox" : "live"}.`
            : undefined
        }
        actions={
          <Button
            variant="ghost"
            loading={remove.isPending}
            onClick={() => remove.mutate()}
          >
            Remove connection
          </Button>
        }
      />
      <ErrorAlert title="Could not load the connection" error={q.error} />
      {c ? (
        <>
          {c.status === "NEEDS_ATTENTION" && c.lastError ? (
            <Alert tone="negative" title="The last sync failed">
              {c.lastError.message}
            </Alert>
          ) : null}
          {c.mode === "LIVE" ? (
            <Alert tone="neutral" title="Live sync is not available yet">
              The credential is sealed and stored. Syncing with{" "}
              {c.connectorName} itself is being built; a sandbox connection
              shows how mapping, sync and reconciliation will work.
            </Alert>
          ) : null}
          <div className="my-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <SettingsCard c={c} base={base} onSaved={refresh} />
            <Card className="p-4">
              <CardHeader title="Sync now" />
              {c.entities.length ? (
                <div className="flex flex-wrap items-end gap-3">
                  <Field label="Bring in">
                    {(x) => (
                      <Select
                        {...x}
                        value={entity}
                        onChange={(e) =>
                          setEntity(e.target.value as SyncEntity)
                        }
                      >
                        {c.entities.map((e) => (
                          <option key={e} value={e}>
                            {ENTITY_LABEL[e]}
                          </option>
                        ))}
                      </Select>
                    )}
                  </Field>
                  <Button
                    loading={sync.isPending}
                    disabled={!c.enabled}
                    onClick={() => sync.mutate(entity)}
                  >
                    Sync {ENTITY_LABEL[entity].toLowerCase()}
                  </Button>
                </div>
              ) : (
                <p className="text-sm text-fg-muted">
                  {c.connectorName} sends only: there is nothing to bring in.
                </p>
              )}
              {sync.data ? (
                <p role="status" className="mt-3 text-sm">
                  <Badge tone={RUN_TONE[sync.data.status]}>
                    {sync.data.status.toLowerCase()}
                  </Badge>{" "}
                  {sync.data.counts.read} read, {sync.data.counts.created}{" "}
                  created, {sync.data.counts.matched} matched,{" "}
                  {sync.data.counts.updated} updated,{" "}
                  {sync.data.counts.unchanged} unchanged,{" "}
                  {sync.data.counts.failed} failed.
                </p>
              ) : null}
              <ErrorAlert title="The sync did not run" error={sync.error} />
              <p className="mt-3 text-xs text-fg-faint">
                {c.linkedRecords} linked records. Keeps under{" "}
                {c.requestsPerMinute} requests a minute; failed calls are tried
                again up to three more times.
              </p>
            </Card>
          </div>
          <MappingCard c={c} base={base} onSaved={refresh} />
          <HistoryCard runs={c.runs ?? []} />
          {c.entities.length && c.mode === "SANDBOX" ? (
            <ReconciliationCard
              base={base}
              entity={entity}
              orgId={orgId}
              connectionId={connectionId}
            />
          ) : null}
          {c.mode === "SANDBOX" ? (
            <SandboxCard
              c={c}
              base={base}
              onSaved={(x) => {
                refresh(x);
                void qc.invalidateQueries({
                  queryKey: ["reconciliation", orgId, connectionId],
                });
              }}
            />
          ) : null}
        </>
      ) : null}
    </>
  );
}

function SettingsCard({
  c,
  base,
  onSaved,
}: {
  c: Connection;
  base: string;
  onSaved: (c: Connection) => void;
}) {
  const [s, setS] = useState<Settings>({
    name: c.name,
    scopes: c.scopes,
    requestsPerMinute: c.requestsPerMinute,
    enabled: c.enabled,
    credential: null,
  });
  const save = useMutation({
    mutationFn: (body: Settings) =>
      api<Connection>(base, {
        method: "PUT",
        body: { ...body, credential: body.credential || null },
      }),
    onSuccess: onSaved,
  });
  return (
    <Card className="p-4">
      <CardHeader title="Connection settings" />
      <form
        aria-label="Connection settings"
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(s);
        }}
      >
        <Field label="Name">
          {(x) => (
            <Input
              {...x}
              value={s.name}
              onChange={(e) => setS({ ...s, name: e.target.value })}
            />
          )}
        </Field>
        <fieldset>
          <legend className="mb-1 text-sm font-medium">Scopes granted</legend>
          <div className="flex flex-wrap gap-4 text-sm">
            {c.availableScopes.map((x) => (
              <label key={x} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={s.scopes.includes(x)}
                  onChange={(e) =>
                    setS({
                      ...s,
                      scopes: e.target.checked
                        ? [...s.scopes, x]
                        : s.scopes.filter((y) => y !== x),
                    })
                  }
                />
                {x}
              </label>
            ))}
          </div>
        </fieldset>
        <Field
          label="Requests a minute"
          hint={`At most ${c.providerLimit}, the provider's limit.`}
        >
          {(x) => (
            <Input
              {...x}
              type="number"
              min={1}
              max={c.providerLimit}
              value={s.requestsPerMinute}
              onChange={(e) =>
                setS({ ...s, requestsPerMinute: Number(e.target.value) })
              }
            />
          )}
        </Field>
        {c.mode === "LIVE" ? (
          <Field
            label="Replace the key or token"
            hint={
              c.credential
                ? `A key ending ${c.credential.hint} is stored${c.credential.readable ? "" : ", but it was sealed with another server key: enter it again"}.`
                : "None stored."
            }
          >
            {(x) => (
              <Input
                {...x}
                type="password"
                autoComplete="off"
                value={s.credential ?? ""}
                onChange={(e) => setS({ ...s, credential: e.target.value })}
              />
            )}
          </Field>
        ) : null}
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={s.enabled}
            onChange={(e) => setS({ ...s, enabled: e.target.checked })}
          />
          Connection on
        </label>
        <div className="flex items-center gap-3">
          <Button type="submit" size="sm" loading={save.isPending}>
            Save settings
          </Button>
          {save.isSuccess ? (
            <span role="status" className="text-sm text-positive">
              Saved
            </span>
          ) : null}
        </div>
        <ErrorAlert title="The settings were not saved" error={save.error} />
      </form>
    </Card>
  );
}

const FIELDS = Object.keys(CONTACT_FIELD_LABEL);

function MappingCard({
  c,
  base,
  onSaved,
}: {
  c: Connection;
  base: string;
  onSaved: (c: Connection) => void;
}) {
  const [rows, setRows] = useState<MappingRow[]>(c.mapping);
  const save = useMutation({
    mutationFn: (body: MappingBody) =>
      api<Connection>(base, { method: "PUT", body }),
    onSuccess: onSaved,
  });
  const set = (i: number, patch: Partial<MappingRow>) =>
    setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  return (
    <Card className="mb-4 overflow-x-auto p-4">
      <CardHeader title="Field mapping" />
      <Table aria-label="Field mapping">
        <thead>
          <tr>
            <Th>Provider field</Th>
            <Th>Talk2Tax field</Th>
            <Th>Clean-up</Th>
            <Th />
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <Tr key={i}>
              <Td>
                <Input
                  aria-label={`Provider field ${i + 1}`}
                  value={r.from}
                  onChange={(e) => set(i, { from: e.target.value })}
                />
              </Td>
              <Td>
                <Select
                  aria-label={`Talk2Tax field ${i + 1}`}
                  value={r.to}
                  onChange={(e) => set(i, { to: e.target.value })}
                >
                  {FIELDS.map((f) => (
                    <option key={f} value={f}>
                      {CONTACT_FIELD_LABEL[f]}
                    </option>
                  ))}
                </Select>
              </Td>
              <Td>
                <Select
                  aria-label={`Clean-up ${i + 1}`}
                  value={r.transform}
                  onChange={(e) =>
                    set(i, {
                      transform: e.target.value as MappingRow["transform"],
                    })
                  }
                >
                  <option value="NONE">As sent</option>
                  <option value="TRIM">Trim spaces</option>
                  <option value="UPPER">Upper case</option>
                  <option value="LOWER">Lower case</option>
                </Select>
              </Td>
              <Td>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setRows(rows.filter((_, j) => j !== i))}
                >
                  Remove
                </Button>
              </Td>
            </Tr>
          ))}
        </tbody>
      </Table>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button
          size="sm"
          variant="secondary"
          onClick={() =>
            setRows([...rows, { from: "", to: "taxId", transform: "TRIM" }])
          }
        >
          Add a field
        </Button>
        <Button
          size="sm"
          loading={save.isPending}
          onClick={() => save.mutate({ mapping: rows })}
        >
          Save mapping
        </Button>
        {save.isSuccess ? (
          <span role="status" className="text-sm text-positive">
            Mapping saved
          </span>
        ) : null}
      </div>
      <p className="mt-2 text-xs text-fg-faint">
        Use a dot for nested fields, such as address.city. A record with nothing
        in the field mapped to the name is skipped and listed as an error.
      </p>
      <ErrorAlert title="The mapping was not saved" error={save.error} />
    </Card>
  );
}

function HistoryCard({ runs }: { runs: SyncRun[] }) {
  return (
    <Card className="mb-4 overflow-x-auto p-4">
      <CardHeader title="Sync history" />
      {runs.length ? (
        <Table aria-label="Sync history">
          <thead>
            <tr>
              <Th>Started</Th>
              <Th>Records</Th>
              <Th>Result</Th>
              <Th>Attempts</Th>
              <Th>Errors</Th>
            </tr>
          </thead>
          <tbody>
            {runs.map((r) => (
              <Tr key={r.id}>
                <Td className="text-xs">{dateTime(r.startedAt)}</Td>
                <Td>{ENTITY_LABEL[r.entity]}</Td>
                <Td>
                  <Badge tone={RUN_TONE[r.status]}>
                    {r.status.toLowerCase()}
                  </Badge>
                  <span className="block text-xs text-fg-muted">
                    {r.counts.read} read, {r.counts.created} created,{" "}
                    {r.counts.matched} matched, {r.counts.updated} updated,{" "}
                    {r.counts.unchanged} unchanged, {r.counts.failed} failed
                  </span>
                </Td>
                <Td className="text-xs">
                  {r.attempts.map((a, i) => (
                    <span key={i} className="block">
                      {a.outcome === "OK"
                        ? "Answered"
                        : `${a.errorKind?.toLowerCase().replace("_", " ")}${a.waitSeconds != null ? `, waited ${a.waitSeconds}s` : ""}`}
                    </span>
                  ))}
                </Td>
                <Td className="text-xs">
                  {r.errors.map((e, i) => (
                    <span key={i} className="block">
                      {e.externalId ? `${e.externalId}: ` : ""}
                      {e.message}
                    </span>
                  ))}
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      ) : (
        <p className="mt-2 text-sm text-fg-muted">No syncs yet.</p>
      )}
    </Card>
  );
}

function ReconciliationCard({
  base,
  entity,
  orgId,
  connectionId,
}: {
  base: string;
  entity: SyncEntity;
  orgId: string;
  connectionId: string;
}) {
  const q = useQuery({
    queryKey: ["reconciliation", orgId, connectionId, entity],
    queryFn: () =>
      api<Reconciliation>(`${base}/reconciliation?entity=${entity}`),
  });
  return (
    <Card className="mb-4 overflow-x-auto p-4">
      <CardHeader title="Sync reconciliation" />
      <ErrorAlert title="Could not reconcile" error={q.error} />
      {q.data ? (
        <Table aria-label="Sync reconciliation">
          <thead>
            <tr>
              <Th>Provider record</Th>
              <Th>At the provider</Th>
              <Th>Here</Th>
              <Th>State</Th>
            </tr>
          </thead>
          <tbody>
            {q.data.rows.map((r) => (
              <Tr key={r.externalId}>
                <Td className="text-xs">{r.externalId}</Td>
                <Td>{r.providerName ?? "Not there"}</Td>
                <Td>{r.name ?? "Not here"}</Td>
                <Td>
                  <Badge tone={STATE_TONE[r.state]}>
                    {STATE_LABEL[r.state]}
                  </Badge>
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      ) : null}
      <p className="mt-2 text-xs text-fg-faint">
        A sync brings in what changed at the provider and keeps changes made
        here to records the provider did not change.
      </p>
    </Card>
  );
}

function SandboxCard({
  c,
  base,
  onSaved,
}: {
  c: Connection;
  base: string;
  onSaved: (c: Connection) => void;
}) {
  const [edit, setEdit] = useState({
    externalId: "",
    field: "email",
    value: "",
  });
  const act = useMutation({
    mutationFn: (body: SandboxBody) =>
      api<Connection>(`${base}/sandbox`, { method: "POST", body }),
    onSuccess: onSaved,
  });
  return (
    <Card className="p-4">
      <CardHeader title="Sandbox tools" />
      <p className="mb-3 text-sm text-fg-muted">
        The sandbox answers like the provider. Change or remove one of its
        records, or make the next call fail, to see how syncs and reconciliation
        respond.
        {c.sandbox?.failNext
          ? ` The next call will fail with ${c.sandbox.failNext.toLowerCase().replace("_", " ")}.`
          : ""}
      </p>
      <div className="mb-3 flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="secondary"
          onClick={() => act.mutate({ failNext: "RATE_LIMIT" })}
        >
          Fail next call: rate limit
        </Button>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => act.mutate({ failNext: "TRANSIENT" })}
        >
          Fail next call: outage
        </Button>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => act.mutate({ failNext: "AUTH" })}
        >
          Fail next call: expired sign-in
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => act.mutate({ reset: true })}
        >
          Reset the sandbox
        </Button>
      </div>
      <form
        aria-label="Change a sandbox record"
        className="grid grid-cols-1 gap-3 md:grid-cols-4"
        onSubmit={(e) => {
          e.preventDefault();
          act.mutate({ edit });
        }}
      >
        <Field label="Record id">
          {(x) => (
            <Input
              {...x}
              placeholder={`${c.connector}-C-1`}
              value={edit.externalId}
              onChange={(e) => setEdit({ ...edit, externalId: e.target.value })}
            />
          )}
        </Field>
        <Field label="Provider field">
          {(x) => (
            <Input
              {...x}
              value={edit.field}
              onChange={(e) => setEdit({ ...edit, field: e.target.value })}
            />
          )}
        </Field>
        <Field label="New value">
          {(x) => (
            <Input
              {...x}
              value={edit.value}
              onChange={(e) => setEdit({ ...edit, value: e.target.value })}
            />
          )}
        </Field>
        <div className="flex items-end gap-2">
          <Button type="submit" size="sm" disabled={!edit.externalId}>
            Change record
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={!edit.externalId}
            onClick={() => act.mutate({ remove: edit.externalId })}
          >
            Remove record
          </Button>
        </div>
      </form>
      <ErrorAlert title="The sandbox did not change" error={act.error} />
    </Card>
  );
}
