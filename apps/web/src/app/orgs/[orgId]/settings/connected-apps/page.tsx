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
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ErrorAlert } from "@/components/budgets/error-alert";
import { PageHeader } from "@/components/shell";
import { api } from "@/lib/api";
import { dateTime } from "@/lib/format";
import {
  CATEGORY_LABEL,
  ENTITY_LABEL,
  type Connection,
  type Connector,
  type ConnectorCategory,
} from "@/lib/integration-platform";
import { useOrg } from "@/lib/org";
import { BankVerificationCard } from "@/components/banking/bank-verification-card";
import { can } from "@/lib/types";

type NewConnection = {
  connector: string;
  name: string;
  mode: "SANDBOX" | "LIVE";
  scopes: string[];
  credential: string | null;
};

/**
 * Connected apps (INTG-001, INTG-038 to INTG-049): the connector catalogue, the organisation's
 * connections and a new connection with the scopes it is granted.
 */
export default function ConnectedAppsPage() {
  const { org, orgId } = useOrg();
  const router = useRouter();
  const qc = useQueryClient();
  const manage = !!org && can(org.role, "org.manage");
  const catalogue = useQuery({
    queryKey: ["connectors", orgId],
    queryFn: () =>
      api<Connector[]>(`/v1/orgs/${orgId}/integration-platform/connectors`),
    enabled: manage,
  });
  const list = useQuery({
    queryKey: ["connections", orgId],
    queryFn: () =>
      api<Connection[]>(`/v1/orgs/${orgId}/integration-platform/connections`),
    enabled: manage,
  });
  const [form, setForm] = useState<NewConnection>({
    connector: "",
    name: "",
    mode: "SANDBOX",
    scopes: [],
    credential: null,
  });
  const chosen = catalogue.data?.find((c) => c.key === form.connector);
  const create = useMutation({
    mutationFn: (body: NewConnection) =>
      api<Connection>(`/v1/orgs/${orgId}/integration-platform/connections`, {
        method: "POST",
        body,
      }),
    onSuccess: (c) => {
      void qc.invalidateQueries({ queryKey: ["connections", orgId] });
      router.push(`/orgs/${orgId}/settings/connected-apps/${c.id}`);
    },
  });
  const grouped = useMemo(() => {
    const m = new Map<ConnectorCategory, Connector[]>();
    for (const c of catalogue.data ?? [])
      m.set(c.category, [...(m.get(c.category) ?? []), c]);
    return [...m.entries()];
  }, [catalogue.data]);
  if (!org) return null;
  if (!manage)
    return (
      <>
        <PageHeader title="Connected apps" />
        <Alert tone="warning" title="Owners and admins only">
          Ask an owner or admin of this organisation to connect outside systems.
        </Alert>
      </>
    );
  const pick = (key: string) => {
    const c = catalogue.data?.find((x) => x.key === key);
    setForm({
      connector: key,
      name: c ? `${c.name} sandbox` : "",
      mode: "SANDBOX",
      scopes: c?.scopes.filter((s) => s.endsWith(":read")) ?? [],
      credential: null,
    });
  };
  return (
    <>
      <PageHeader
        title="Connected apps"
        description="Connect accounting, CRM, commerce, payment, productivity and AI systems. Each connection gets only the scopes you grant, keeps its key sealed, and records every sync. Start in the sandbox to try the mapping and the sync before the provider's credentials are in."
        actions={
          <Link href={`/orgs/${orgId}/settings/integrations`}>
            <Button variant="secondary">AI and email</Button>
          </Link>
        }
      />
      <ErrorAlert
        title="Could not load the connections"
        error={list.error ?? catalogue.error}
      />
      <Card className="mb-4 overflow-x-auto p-4">
        <CardHeader title="Your connections" />
        {list.data?.length ? (
          <Table aria-label="Your connections">
            <thead>
              <tr>
                <Th>Connection</Th>
                <Th>Mode</Th>
                <Th>Scopes</Th>
                <Th>State</Th>
                <Th numeric>Linked records</Th>
                <Th>Last sync</Th>
              </tr>
            </thead>
            <tbody>
              {list.data.map((c) => (
                <Tr key={c.id}>
                  <Td>
                    <Link
                      className="text-accent hover:underline"
                      href={`/orgs/${orgId}/settings/connected-apps/${c.id}`}
                    >
                      {c.name}
                    </Link>
                    <span className="block text-xs text-fg-muted">
                      {c.connectorName}
                    </span>
                  </Td>
                  <Td>
                    <Badge tone={c.mode === "SANDBOX" ? "accent" : "neutral"}>
                      {c.mode === "SANDBOX" ? "Sandbox" : "Live"}
                    </Badge>
                  </Td>
                  <Td className="text-xs">{c.scopes.join(", ")}</Td>
                  <Td>
                    {!c.enabled ? (
                      <Badge tone="neutral">Off</Badge>
                    ) : c.status === "NEEDS_ATTENTION" ? (
                      <Badge tone="negative">Needs attention</Badge>
                    ) : (
                      <Badge tone="positive">Ready</Badge>
                    )}
                  </Td>
                  <Td numeric>{c.linkedRecords}</Td>
                  <Td className="text-xs">
                    {c.lastSyncAt ? dateTime(c.lastSyncAt) : "Never"}
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <p className="mt-2 text-sm text-fg-muted">
            No connections yet. Choose a connector below.
          </p>
        )}
      </Card>
      <Card className="mb-4 p-4">
        <CardHeader title="New connection" />
        <form
          aria-label="New connection"
          className="grid grid-cols-1 gap-3 md:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            create.mutate({
              ...form,
              credential: form.mode === "LIVE" ? form.credential : null,
            });
          }}
        >
          <Field label="Connector">
            {(x) => (
              <Select
                {...x}
                value={form.connector}
                onChange={(e) => pick(e.target.value)}
              >
                <option value="">Choose a connector</option>
                {grouped.map(([cat, items]) => (
                  <optgroup key={cat} label={CATEGORY_LABEL[cat]}>
                    {items.map((c) => (
                      <option key={c.key} value={c.key}>
                        {c.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Name">
            {(x) => (
              <Input
                {...x}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            )}
          </Field>
          <Field
            label="Mode"
            hint="Live sync for named providers is being built; a live connection stores the credential now."
          >
            {(x) => (
              <Select
                {...x}
                value={form.mode}
                onChange={(e) =>
                  setForm({
                    ...form,
                    mode: e.target.value as NewConnection["mode"],
                  })
                }
              >
                <option value="SANDBOX">Sandbox</option>
                <option value="LIVE">Live</option>
              </Select>
            )}
          </Field>
          {form.mode === "LIVE" ? (
            <Field
              label={chosen?.auth === "OAUTH2" ? "Access token" : "API key"}
              hint="Sealed when saved; only the last four characters are shown again."
            >
              {(x) => (
                <Input
                  {...x}
                  type="password"
                  autoComplete="off"
                  value={form.credential ?? ""}
                  onChange={(e) =>
                    setForm({ ...form, credential: e.target.value })
                  }
                />
              )}
            </Field>
          ) : (
            <div />
          )}
          {chosen ? (
            <fieldset className="md:col-span-2">
              <legend className="mb-1 text-sm font-medium">
                Scopes to grant
              </legend>
              <div className="flex flex-wrap gap-4 text-sm">
                {chosen.scopes.map((s) => (
                  <label key={s} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={form.scopes.includes(s)}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          scopes: e.target.checked
                            ? [...form.scopes, s]
                            : form.scopes.filter((y) => y !== s),
                        })
                      }
                    />
                    {s}
                  </label>
                ))}
              </div>
              <p className="mt-1 text-xs text-fg-faint">
                {chosen.entities.length
                  ? `Brings in ${chosen.entities.map((e) => ENTITY_LABEL[e].toLowerCase()).join(" and ")}. `
                  : "Sends only: nothing is brought in. "}
                Keeps under {chosen.requestsPerMinute} requests a minute.
              </p>
            </fieldset>
          ) : null}
          <div className="md:col-span-2">
            <Button
              type="submit"
              loading={create.isPending}
              disabled={!form.connector}
            >
              Connect
            </Button>
          </div>
        </form>
        <ErrorAlert title="The connection was not saved" error={create.error} />
      </Card>
      <Card className="overflow-x-auto p-4">
        <CardHeader title="Connector catalogue" />
        <Table aria-label="Connector catalogue">
          <thead>
            <tr>
              <Th>Connector</Th>
              <Th>Kind</Th>
              <Th>Sign-in</Th>
              <Th>Brings in</Th>
              <Th numeric>Requests a minute</Th>
            </tr>
          </thead>
          <tbody>
            {grouped.flatMap(([cat, items]) =>
              items.map((c) => (
                <Tr key={c.key}>
                  <Td>{c.name}</Td>
                  <Td className="text-xs">{CATEGORY_LABEL[cat]}</Td>
                  <Td className="text-xs">
                    {c.auth === "OAUTH2"
                      ? "OAuth"
                      : c.auth === "API_KEY"
                        ? "API key"
                        : "File"}
                  </Td>
                  <Td className="text-xs">
                    {c.entities.length
                      ? c.entities.map((e) => ENTITY_LABEL[e]).join(", ")
                      : "Nothing (sends only)"}
                  </Td>
                  <Td numeric>{c.requestsPerMinute}</Td>
                </Tr>
              )),
            )}
          </tbody>
        </Table>
      </Card>
      {manage ? <BankVerificationCard orgId={orgId} /> : null}
    </>
  );
}
