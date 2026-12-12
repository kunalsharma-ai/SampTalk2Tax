"use client";
import { useMutation, useQuery } from "@tanstack/react-query";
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
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ErrorAlert } from "@/components/budgets/error-alert";
import { PageHeader } from "@/components/shell";
import { api } from "@/lib/api";
import {
  SOURCE_OPTIONS,
  STATUS_LABEL,
  STATUS_TONE,
  type MigrationSource,
  type MigrationSummary,
} from "@/lib/data-migration";
import { date } from "@/lib/format";
import { useOrg } from "@/lib/org";
import { can } from "@/lib/types";

/** Data migration (MIGR-001..020): bring the books over from another accounting system. */
export default function MigrationsPage() {
  const { org, orgId } = useOrg();
  const router = useRouter();
  const base = `/v1/orgs/${orgId}/migrations`;
  const q = useQuery({
    queryKey: ["migrations", orgId],
    queryFn: () => api<{ migrations: MigrationSummary[] }>(base),
  });
  const [name, setName] = useState("");
  const [source, setSource] = useState<MigrationSource>("TALLY");
  const canPost = can(org?.role, "journals.post");
  const create = useMutation({
    mutationFn: () =>
      api<{ id: string }>(base, {
        method: "POST",
        body: { name: name.trim(), source },
      }),
    onSuccess: (m) => router.push(`/orgs/${orgId}/migrations/${m.id}`),
  });
  const rows = q.data?.migrations ?? [];
  return (
    <>
      <PageHeader
        title="Data migration"
        description="Bring your books over from QuickBooks, Xero, Zoho Books, Tally or a spreadsheet: the opening trial balance, the transactions after it, and the old system's closing balances to check against. Nothing is posted until you have seen the preview, and a migration can only be taken back by reversing it."
      />
      <ErrorAlert title="Could not load migrations" error={q.error} />
      {canPost ? (
        <Card className="mb-4">
          <CardHeader
            title="Start a migration"
            description="Pick the system the files come from, so their column names and date order are read correctly."
          />
          <form
            className="grid gap-4 p-5 md:grid-cols-[2fr_1fr_auto] md:items-end"
            onSubmit={(e) => {
              e.preventDefault();
              create.mutate();
            }}
          >
            <Field label="Name">
              {(p) => (
                <Input
                  {...p}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Books from Tally to 31 March"
                  maxLength={120}
                  required
                />
              )}
            </Field>
            <Field
              label="Coming from"
              hint={SOURCE_OPTIONS.find((s) => s.value === source)?.hint}
            >
              {(p) => (
                <Select
                  {...p}
                  value={source}
                  onChange={(e) => setSource(e.target.value as MigrationSource)}
                >
                  {SOURCE_OPTIONS.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Button type="submit" disabled={create.isPending || !name.trim()}>
              Start
            </Button>
          </form>
          <ErrorAlert
            title="Could not start the migration"
            error={create.error}
          />
        </Card>
      ) : null}
      <Card>
        <CardHeader
          title="Migrations"
          description="Each one with its source, files and what it posted."
          actions={
            <Link
              className="text-sm text-accent hover:underline"
              href={`/orgs/${orgId}/import`}
            >
              Import lists from CSV
            </Link>
          }
        />
        {!rows.length ? (
          <EmptyState title="No migrations yet">
            {q.isLoading
              ? "Loading…"
              : "Start one above with the files from your old system."}
          </EmptyState>
        ) : (
          <Table aria-label="Migrations">
            <thead>
              <Tr>
                <Th>Name</Th>
                <Th>From</Th>
                <Th>Files</Th>
                <Th>Status</Th>
                <Th numeric>Journals posted</Th>
                <Th>Started</Th>
              </Tr>
            </thead>
            <tbody>
              {rows.map((m) => (
                <Tr key={m.id}>
                  <Td>
                    <Link
                      className="text-accent hover:underline"
                      href={`/orgs/${orgId}/migrations/${m.id}`}
                    >
                      {m.name}
                    </Link>
                  </Td>
                  <Td>{m.sourceLabel}</Td>
                  <Td className="text-sm">
                    {m.files.length
                      ? m.files.map((f) => f.fileName).join(", ")
                      : "None yet"}
                  </Td>
                  <Td>
                    <Badge tone={STATUS_TONE[m.status]}>
                      {STATUS_LABEL[m.status]}
                    </Badge>
                  </Td>
                  <Td numeric>{m.journals}</Td>
                  <Td className="whitespace-nowrap">
                    {date(m.createdAt.slice(0, 10))}
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  );
}
