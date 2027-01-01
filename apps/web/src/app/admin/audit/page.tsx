"use client";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Field,
  Input,
  Select,
  Table,
  Td,
  Th,
  Tr,
} from "@talk2tax/ui";
import { useState } from "react";
import { ErrorAlert } from "@/components/budgets/error-alert";
import { PageHeader } from "@/components/shell";
import { api } from "@/lib/api";
import { dateTime } from "@/lib/format";

type Kind = "staff" | "support" | "security" | "alerts";
type AuditEvent = {
  id: string;
  at: string;
  kind: Kind;
  action: string;
  title: string | null;
  severity: "HIGH" | "MEDIUM" | null;
  actor: { name: string; email: string; staff: boolean } | null;
  organisation: { id: string; name: string | null } | null;
  entityType: string;
  entityId: string | null;
  details: Record<string, unknown>;
};
type Page = { events: AuditEvent[]; next: string | null };
const KINDS: { value: Kind; label: string }[] = [
  { value: "staff", label: "Staff actions" },
  { value: "support", label: "Support access" },
  { value: "security", label: "Security events" },
  { value: "alerts", label: "Security alerts" },
];
const KIND_LABEL = Object.fromEntries(
  KINDS.map((k) => [k.value, k.label]),
) as Record<Kind, string>;
const blank = { kind: "", action: "", actor: "", orgId: "", from: "", to: "" };

/** Audit log search for platform staff (ADMIN-013): the platform's own part of the audit trail, never an organisation's books. */
export default function AdminAuditPage() {
  const [form, setForm] = useState(blank);
  const [applied, setApplied] = useState(blank);
  const actions = useQuery({
    queryKey: ["admin-audit-actions"],
    queryFn: () =>
      api<{ action: string; kind: Kind }[]>("/v1/admin/audit/actions"),
  });
  const q = useInfiniteQuery({
    queryKey: ["admin-audit", applied],
    initialPageParam: "",
    queryFn: ({ pageParam }) => {
      const p = new URLSearchParams(
        Object.entries({ ...applied, before: pageParam }).filter(
          ([, v]) => v !== "",
        ),
      );
      return api<Page>(`/v1/admin/audit${p.size ? `?${p}` : ""}`);
    },
    getNextPageParam: (last) => last.next ?? undefined,
  });
  const events = q.data?.pages.flatMap((p) => p.events) ?? [];
  const set = (k: keyof typeof blank) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));
  return (
    <>
      <PageHeader
        title="Audit log search"
        description="What platform staff did, support access to organisations, security events and the alerts raised from them. An organisation's bookkeeping stays in its own audit trail, behind membership."
      />
      <Card>
        <CardHeader title="Find audit events" />
        <form
          className="grid gap-3 p-5 md:grid-cols-3"
          onSubmit={(e) => (e.preventDefault(), setApplied(form))}
        >
          <Field label="Kind">
            {(p) => (
              <Select {...p} value={form.kind} onChange={set("kind")}>
                <option value="">All kinds</option>
                {KINDS.map((k) => (
                  <option key={k.value} value={k.value}>
                    {k.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Action">
            {(p) => (
              <Select {...p} value={form.action} onChange={set("action")}>
                <option value="">Any action</option>
                {(actions.data ?? [])
                  .filter((a) => !form.kind || a.kind === form.kind)
                  .map((a) => (
                    <option key={a.action} value={a.action}>
                      {a.action}
                    </option>
                  ))}
              </Select>
            )}
          </Field>
          <Field label="Person" hint="Part of a name or email address.">
            {(p) => (
              <Input
                {...p}
                value={form.actor}
                maxLength={120}
                onChange={set("actor")}
              />
            )}
          </Field>
          <Field label="Organisation id">
            {(p) => (
              <Input
                {...p}
                value={form.orgId}
                maxLength={36}
                onChange={set("orgId")}
                placeholder="00000000-0000-0000-0000-000000000000"
              />
            )}
          </Field>
          <Field label="From">
            {(p) => (
              <Input
                {...p}
                type="date"
                value={form.from}
                onChange={set("from")}
              />
            )}
          </Field>
          <Field label="To">
            {(p) => (
              <Input {...p} type="date" value={form.to} onChange={set("to")} />
            )}
          </Field>
          <div className="flex gap-2 md:col-span-3">
            <Button type="submit" size="sm">
              Search
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => (setForm(blank), setApplied(blank))}
            >
              Clear
            </Button>
          </div>
        </form>
      </Card>
      <ErrorAlert title="Could not search the audit log" error={q.error} />
      <Card className="mt-4">
        <CardHeader
          title="Audit events"
          description="Newest first. UTC times are shown in your time zone."
        />
        {q.isSuccess && !events.length ? (
          <EmptyState title="No events">
            Nothing matches this search.
          </EmptyState>
        ) : (
          <Table aria-label="Audit events">
            <thead>
              <tr>
                <Th>When</Th>
                <Th>Kind</Th>
                <Th>Action</Th>
                <Th>By</Th>
                <Th>Organisation</Th>
                <Th>Details</Th>
              </tr>
            </thead>
            <tbody>
              {events.map((e) => (
                <Tr key={e.id}>
                  <Td className="whitespace-nowrap">{dateTime(e.at)}</Td>
                  <Td>
                    <Badge
                      tone={
                        e.severity === "HIGH"
                          ? "negative"
                          : e.kind === "staff"
                            ? "accent"
                            : "neutral"
                      }
                    >
                      {KIND_LABEL[e.kind]}
                    </Badge>
                  </Td>
                  <Td>
                    <span className="font-mono text-xs">{e.action}</span>
                    {e.title ? (
                      <div className="text-xs text-fg-muted">{e.title}</div>
                    ) : null}
                  </Td>
                  <Td>
                    {e.actor ? (
                      <>
                        {e.actor.name}
                        <div className="text-xs text-fg-muted">
                          {e.actor.email}
                          {e.actor.staff ? " · staff" : ""}
                        </div>
                      </>
                    ) : (
                      <span className="text-fg-muted">System</span>
                    )}
                  </Td>
                  <Td>
                    {e.organisation
                      ? (e.organisation.name ?? e.organisation.id)
                      : "—"}
                  </Td>
                  <Td className="max-w-md break-all font-mono text-xs">
                    {Object.keys(e.details).length
                      ? Object.entries(e.details)
                          .map(
                            ([k, v]) =>
                              `${k}: ${typeof v === "string" ? v : JSON.stringify(v)}`,
                          )
                          .join(" · ")
                      : "—"}
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
        {q.hasNextPage ? (
          <div className="p-4">
            <Button
              size="sm"
              variant="secondary"
              loading={q.isFetchingNextPage}
              onClick={() => void q.fetchNextPage()}
            >
              Show older events
            </Button>
          </div>
        ) : null}
      </Card>
    </>
  );
}
