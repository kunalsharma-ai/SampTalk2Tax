"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Field,
  Input,
  Select,
  Stat,
  Table,
  Td,
  Th,
  Tr,
} from "@talk2tax/ui";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { ErrorAlert } from "@/components/budgets/error-alert";
import { Money } from "@/components/money";
import { PageHeader } from "@/components/shell";
import { api, uploadFile } from "@/lib/api";
import {
  FILE_KINDS,
  STATUS_LABEL,
  STATUS_TONE,
  type ContactAction,
  type MigrationDetail,
  type MigrationFileKind,
} from "@/lib/data-migration";
import { date } from "@/lib/format";
import { useOrg } from "@/lib/org";
import { can } from "@/lib/types";

const isZero = (v: string) => /^-?0+(\.0+)?$/.test(v);
const HOW: Record<string, string> = {
  CHOSEN: "Chosen",
  CODE: "Same code",
  NAME: "Same name",
};
const FILE_LABEL: Record<string, string> = {
  OPENING: "Opening trial balance",
  TRANSACTIONS: "Transactions",
  CLOSING: "Closing trial balance",
};

/** One data migration: files, mapping, checks, preview and posting (MIGR-001..020). */
export default function MigrationPage() {
  const { org, orgId } = useOrg();
  const { migrationId } = useParams<{ migrationId: string }>();
  const qc = useQueryClient();
  const base = `/v1/orgs/${orgId}/migrations/${migrationId}`;
  const key = ["migration", orgId, migrationId];
  const q = useQuery({
    queryKey: key,
    queryFn: () => api<MigrationDetail>(base),
  });
  const set = (m: MigrationDetail) => {
    qc.setQueryData(key, m);
    void qc.invalidateQueries({ queryKey: ["migrations", orgId] });
  };
  const canPost = can(org?.role, "journals.post");
  const [uploading, setUploading] = useState<MigrationFileKind | null>(null);
  const upload = useMutation({
    mutationFn: ({ kind, file }: { kind: MigrationFileKind; file: File }) =>
      uploadFile<MigrationDetail>(
        `${base}/files?kind=${kind}&fileName=${encodeURIComponent(file.name)}`,
        file,
      ),
    onSuccess: set,
    onSettled: () => setUploading(null),
  });
  const remove = useMutation({
    mutationFn: (kind: MigrationFileKind) =>
      api<MigrationDetail>(`${base}/files/${kind}`, { method: "DELETE" }),
    onSuccess: set,
  });
  const mapping = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      api<MigrationDetail>(`${base}/mapping`, {
        method: "PUT",
        body: body as never,
      }),
    onSuccess: set,
    // Quick changes in a row can answer out of order; read the saved mapping once more after each.
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  });
  const commit = useMutation({
    mutationFn: (planHash: string) =>
      api<MigrationDetail>(`${base}/commit`, {
        method: "POST",
        body: { planHash },
      }),
    onSuccess: set,
  });
  const discard = useMutation({
    mutationFn: () =>
      api<MigrationDetail>(`${base}/discard`, { method: "POST" }),
    onSuccess: set,
  });
  const reverse = useMutation({
    mutationFn: () =>
      api<MigrationDetail>(`${base}/reverse`, { method: "POST" }),
    onSuccess: set,
  });
  const [confirmReverse, setConfirmReverse] = useState(false);
  const m = q.data;
  const draft = m?.status === "DRAFT" && canPost;
  const p = m?.preview;
  const errors =
    [
      upload.error,
      remove.error,
      mapping.error,
      commit.error,
      discard.error,
      reverse.error,
    ].find(Boolean) ?? null;
  return (
    <>
      <PageHeader
        title={m ? m.name : "Migration"}
        description={
          m
            ? `From ${m.sourceLabel}. Dates are read ${m.dateOrder === "MDY" ? "month first" : m.dateOrder === "YMD" ? "year first" : "day first"}.`
            : undefined
        }
      />
      <ErrorAlert title="Could not load the migration" error={q.error} />
      <ErrorAlert title="That did not work" error={errors} />
      {m ? (
        <>
          <div className="mb-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat
              label="Status"
              value={STATUS_LABEL[m.status]}
              tone={
                m.status === "COMMITTED"
                  ? "positive"
                  : m.status === "DRAFT"
                    ? "warning"
                    : "neutral"
              }
              sub={
                <Link
                  className="hover:underline"
                  href={`/orgs/${orgId}/migrations`}
                >
                  All migrations
                </Link>
              }
            />
            <Stat
              label="Files"
              value={m.files.length}
              sub={`${m.files.reduce((n, f) => n + f.lines, 0)} lines read`}
            />
            <Stat
              label="Entries to post"
              value={p ? p.summary.entries + (p.opening ? 1 : 0) : m.journals}
              sub={
                p ? (
                  <Money value={p.summary.total} currency={m.currency} />
                ) : (
                  "Posted"
                )
              }
            />
            <Stat
              label="Problems"
              value={p ? p.summary.blocking : 0}
              tone={p?.summary.blocking ? "negative" : "positive"}
              sub={p ? `${p.summary.warnings} warnings` : undefined}
            />
          </div>

          {m.status !== "DRAFT" && m.committed ? (
            <Card className="mb-4">
              <CardHeader
                title="What this migration posted"
                description={
                  m.status === "REVERSED"
                    ? "Every journal it posted has been reversed; the originals stay in the ledger."
                    : "Opening balances and one journal per source entry, source Data migration. To take it back, reverse it: nothing is deleted or changed."
                }
                actions={
                  <a
                    className="text-sm text-accent hover:underline"
                    href={`/api/t2t${base}/report.csv`}
                  >
                    Migration report (CSV)
                  </a>
                }
              />
              <ul className="space-y-1 px-5 py-4 text-sm">
                {m.committed.openingJournalId ? (
                  <li>
                    <Link
                      className="text-accent hover:underline"
                      href={`/orgs/${orgId}/journals/${m.committed.openingJournalId}`}
                    >
                      Opening balances journal
                    </Link>
                  </li>
                ) : null}
                <li>
                  {m.committed.journalIds.length} transaction journals
                  {m.committed.journalIds[0] ? (
                    <>
                      , starting with{" "}
                      <Link
                        className="text-accent hover:underline"
                        href={`/orgs/${orgId}/journals/${m.committed.journalIds[0]}`}
                      >
                        the first
                      </Link>
                    </>
                  ) : null}
                </li>
                <li>{m.committed.contactIds.length} contacts created</li>
                {m.committed.committedAt ? (
                  <li>
                    Posted {date(m.committed.committedAt.slice(0, 10))}
                    {m.committed.reversedAt
                      ? `, reversed ${date(m.committed.reversedAt.slice(0, 10))}`
                      : ""}
                  </li>
                ) : null}
              </ul>
              {m.status === "COMMITTED" && canPost ? (
                <div className="flex flex-wrap items-center gap-3 px-5 pb-4">
                  {confirmReverse ? (
                    <>
                      <span className="text-sm">
                        Post a reversing journal for every one of them?
                      </span>
                      <Button
                        variant="danger"
                        size="sm"
                        disabled={reverse.isPending}
                        onClick={() => reverse.mutate()}
                      >
                        Reverse the migration
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setConfirmReverse(false)}
                      >
                        Keep it
                      </Button>
                    </>
                  ) : (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setConfirmReverse(true)}
                    >
                      Reverse…
                    </Button>
                  )}
                </div>
              ) : null}
            </Card>
          ) : null}

          <Card className="mb-4">
            <CardHeader
              title="Source files"
              description="CSV or Excel (.xlsx) exports from the old system, or Tally's own XML export (ledger masters for the trial balances, the Day Book for transactions). Each kind is optional; a new file replaces the one before. The bytes' fingerprint is kept for the report."
            />
            <Table aria-label="Source files">
              <thead>
                <Tr>
                  <Th>Kind</Th>
                  <Th>File</Th>
                  <Th numeric>Lines</Th>
                  <Th>Columns read</Th>
                  <Th>Problems</Th>
                  {draft ? <Th /> : null}
                </Tr>
              </thead>
              <tbody>
                {FILE_KINDS.map((k) => {
                  const f = m.files.find((x) => x.kind === k.kind);
                  return (
                    <Tr key={k.kind}>
                      <Td>
                        <div className="font-medium">{k.label}</div>
                        <div className="text-xs text-fg-muted">{k.what}</div>
                      </Td>
                      <Td className="text-sm">
                        {f ? (
                          <>
                            {f.fileName}{" "}
                            <Badge tone="neutral">
                              {f.format === "TALLY_XML" ? "Tally XML" : f.format}
                            </Badge>
                          </>
                        ) : (
                          "None"
                        )}
                      </Td>
                      <Td numeric>{f ? f.lines : ""}</Td>
                      <Td className="text-xs">
                        {f ? f.columns.map((c) => c.heading).join(", ") : ""}
                        {f?.ignored.length ? (
                          <div className="text-fg-muted">
                            Not used: {f.ignored.join(", ")}
                          </div>
                        ) : null}
                        {f?.skipped.length ? (
                          <div className="text-fg-muted">
                            Left out: {f.skipped.slice(0, 5).join("; ")}
                            {f.skipped.length > 5
                              ? ` and ${f.skipped.length - 5} more`
                              : ""}
                          </div>
                        ) : null}
                      </Td>
                      <Td className="text-xs">
                        {f ? (
                          f.issues.length ? (
                            <ul>
                              {f.issues.slice(0, 5).map((i) => (
                                <li key={`${i.row}-${i.message}`}>
                                  Row {i.row}: {i.message}
                                </li>
                              ))}
                            </ul>
                          ) : (
                            "None"
                          )
                        ) : (
                          ""
                        )}
                      </Td>
                      {draft ? (
                        <Td>
                          <div className="flex flex-wrap gap-2">
                            <label className="cursor-pointer text-sm text-accent hover:underline">
                              {uploading === k.kind
                                ? "Reading…"
                                : f
                                  ? "Replace"
                                  : "Add file"}
                              <input
                                type="file"
                                className="sr-only"
                                aria-label={`${k.label} file`}
                                accept=".csv,.txt,.tsv,.xlsx,.xml"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  e.target.value = "";
                                  if (file) {
                                    setUploading(k.kind);
                                    upload.mutate({ kind: k.kind, file });
                                  }
                                }}
                              />
                            </label>
                            {f ? (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => remove.mutate(k.kind)}
                              >
                                Remove
                              </Button>
                            ) : null}
                          </div>
                        </Td>
                      ) : null}
                    </Tr>
                  );
                })}
              </tbody>
            </Table>
          </Card>

          {m.status === "DRAFT" && p ? (
            <>
              {m.mapping.accounts.length ? (
                <Card className="mb-4">
                  <CardHeader
                    title="Account mapping"
                    description="Each account in the files, and the account in your chart it goes to. Matched by code, then by name; change any of them. Receivables and payables control accounts are not offered: invoices and bills post to those."
                  />
                  <Table aria-label="Account mapping">
                    <thead>
                      <Tr>
                        <Th>In the files</Th>
                        <Th numeric>Lines</Th>
                        <Th>Goes to</Th>
                        <Th>Matched by</Th>
                      </Tr>
                    </thead>
                    <tbody>
                      {m.mapping.accounts.map((a) => (
                        <Tr key={a.key}>
                          <Td>
                            {a.code ? (
                              <span className="font-mono text-xs">
                                {a.code}{" "}
                              </span>
                            ) : null}
                            {a.name ?? a.key}
                          </Td>
                          <Td numeric>{a.lines}</Td>
                          <Td>
                            <Select
                              aria-label={`Account for ${a.key}`}
                              value={a.accountId ?? ""}
                              disabled={!draft || mapping.isPending}
                              onChange={(e) =>
                                mapping.mutate({
                                  accounts: [
                                    {
                                      key: a.key,
                                      accountId: e.target.value || null,
                                    },
                                  ],
                                })
                              }
                              className="min-w-56"
                            >
                              <option value="">Not mapped</option>
                              {m.choices.accounts.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.code} {c.name}
                                </option>
                              ))}
                            </Select>
                          </Td>
                          <Td>
                            {a.how ? (
                              <Badge
                                tone={a.how === "CHOSEN" ? "accent" : "neutral"}
                              >
                                {HOW[a.how]}
                              </Badge>
                            ) : (
                              <Badge tone="warning">Choose one</Badge>
                            )}
                          </Td>
                        </Tr>
                      ))}
                    </tbody>
                  </Table>
                </Card>
              ) : null}

              {m.mapping.taxes.length || m.mapping.contacts.length ? (
                <div className="mb-4 grid gap-4 xl:grid-cols-2">
                  {m.mapping.taxes.length ? (
                    <Card>
                      <CardHeader
                        title="Tax codes"
                        description="Every tax code in the transactions needs a tax rate here, or No tax. It is written on the journal line; the amounts stay as the old system recorded them."
                      />
                      <Table aria-label="Tax codes">
                        <thead>
                          <Tr>
                            <Th>Tax code</Th>
                            <Th numeric>Lines</Th>
                            <Th>Tax rate</Th>
                          </Tr>
                        </thead>
                        <tbody>
                          {m.mapping.taxes.map((t) => (
                            <Tr key={t.code}>
                              <Td>{t.code}</Td>
                              <Td numeric>{t.lines}</Td>
                              <Td>
                                <Select
                                  aria-label={`Tax rate for ${t.code}`}
                                  value={
                                    t.mapped ? (t.taxRateId ?? "NONE") : ""
                                  }
                                  disabled={!draft}
                                  onChange={(e) =>
                                    e.target.value &&
                                    mapping.mutate({
                                      taxes: [
                                        {
                                          code: t.code,
                                          taxRateId:
                                            e.target.value === "NONE"
                                              ? null
                                              : e.target.value,
                                        },
                                      ],
                                    })
                                  }
                                >
                                  <option value="">Not mapped</option>
                                  <option value="NONE">No tax</option>
                                  {m.choices.taxRates.map((r) => (
                                    <option key={r.id} value={r.id}>
                                      {r.name}
                                    </option>
                                  ))}
                                </Select>
                              </Td>
                            </Tr>
                          ))}
                        </tbody>
                      </Table>
                    </Card>
                  ) : null}
                  {m.mapping.contacts.length ? (
                    <Card>
                      <CardHeader
                        title="Customers and vendors"
                        description="Names in the transactions. Match each to a contact, create it as a customer or vendor, or leave it as text on the line."
                      />
                      <Table aria-label="Customers and vendors">
                        <thead>
                          <Tr>
                            <Th>Name</Th>
                            <Th numeric>Lines</Th>
                            <Th>Action</Th>
                          </Tr>
                        </thead>
                        <tbody>
                          {m.mapping.contacts.map((c) => {
                            const value =
                              c.action === "MATCH"
                                ? `MATCH:${c.contactId}`
                                : c.action;
                            return (
                              <Tr key={c.name}>
                                <Td>{c.name}</Td>
                                <Td numeric>{c.lines}</Td>
                                <Td>
                                  <Select
                                    aria-label={`Action for ${c.name}`}
                                    value={value}
                                    disabled={!draft}
                                    onChange={(e) => {
                                      const v = e.target.value;
                                      const action = (
                                        v.startsWith("MATCH:") ? "MATCH" : v
                                      ) as ContactAction;
                                      mapping.mutate({
                                        contacts: [
                                          {
                                            name: c.name,
                                            action,
                                            contactId:
                                              action === "MATCH"
                                                ? v.slice(6)
                                                : null,
                                          },
                                        ],
                                      });
                                    }}
                                  >
                                    <option value="NONE">Leave as text</option>
                                    <option value="CREATE_CUSTOMER">
                                      Create a customer
                                    </option>
                                    <option value="CREATE_VENDOR">
                                      Create a vendor
                                    </option>
                                    {m.choices.contacts.map((x) => (
                                      <option
                                        key={x.id}
                                        value={`MATCH:${x.id}`}
                                      >
                                        Same as {x.name}
                                      </option>
                                    ))}
                                  </Select>
                                </Td>
                              </Tr>
                            );
                          })}
                        </tbody>
                      </Table>
                    </Card>
                  ) : null}
                </div>
              ) : null}

              {m.files.some((f) => f.kind === "OPENING") ? (
                <Card className="mb-4">
                  <CardHeader
                    title="Opening date"
                    description="The day the opening trial balance is on, usually the last day before the first transactions. Transactions on or before it are refused: they are already in the balances."
                  />
                  <div className="flex flex-wrap items-end gap-4 px-5 py-4">
                    <Field label="Opening balances on">
                      {(f) => (
                        <Input
                          {...f}
                          type="date"
                          defaultValue={m.openingDate ?? ""}
                          disabled={!draft}
                          onBlur={(e) =>
                            e.target.value !== (m.openingDate ?? "") &&
                            mapping.mutate({
                              openingDate: e.target.value || null,
                            })
                          }
                        />
                      )}
                    </Field>
                    {m.existingOpening ? (
                      <label className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={m.replaceOpening}
                          disabled={!draft}
                          onChange={(e) =>
                            mapping.mutate({ replaceOpening: e.target.checked })
                          }
                        />
                        Replace the opening balances already in the books (JE-
                        {m.existingOpening.entryNumber}); they are reversed, not
                        changed
                      </label>
                    ) : null}
                  </div>
                </Card>
              ) : null}

              <Card className="mb-4">
                <CardHeader
                  title="Migration checks"
                  description="Everything that stops the migration from being posted, then warnings to read. Fix files in the old system and add them again, or change the mapping."
                />
                {!p.blocking.length && !p.warnings.length ? (
                  <EmptyState title="No problems found">
                    {m.files.length
                      ? "Every line can be posted as previewed."
                      : "Add a file to start."}
                  </EmptyState>
                ) : (
                  <ul
                    className="space-y-1 px-5 py-4 text-sm"
                    aria-label="Problems and warnings"
                  >
                    {p.blocking.slice(0, 100).map((b, i) => (
                      <li key={`b${i}`}>
                        <Badge tone="negative">Must fix</Badge>{" "}
                        {b.file
                          ? `${FILE_LABEL[b.file]}${b.row ? `, row ${b.row}` : ""}: `
                          : ""}
                        {b.message}
                      </li>
                    ))}
                    {p.warnings.slice(0, 100).map((w, i) => (
                      <li key={`w${i}`}>
                        <Badge tone="warning">Check</Badge>{" "}
                        {w.file
                          ? `${FILE_LABEL[w.file]}${w.row ? `, row ${w.row}` : ""}: `
                          : ""}
                        {w.message}
                      </li>
                    ))}
                  </ul>
                )}
                {p.reconciliation ? (
                  <div className="mt-4">
                    <Table aria-label="Agreement with the old system">
                      <thead>
                        <Tr>
                          <Th>Account</Th>
                          <Th numeric>Old system</Th>
                          <Th numeric>After migration</Th>
                          <Th numeric>Difference</Th>
                        </Tr>
                      </thead>
                      <tbody>
                        {p.reconciliation.map((r) => (
                          <Tr key={r.accountId}>
                            <Td>
                              {r.code} {r.name}
                            </Td>
                            <Td numeric>
                              <Money
                                value={r.expected}
                                currency={m.currency}
                                signed
                              />
                            </Td>
                            <Td numeric>
                              <Money
                                value={r.migrated}
                                currency={m.currency}
                                signed
                              />
                            </Td>
                            <Td numeric>
                              {isZero(r.difference) ? (
                                <Badge tone="positive">Agrees</Badge>
                              ) : (
                                <Money
                                  value={r.difference}
                                  currency={m.currency}
                                  signed
                                />
                              )}
                            </Td>
                          </Tr>
                        ))}
                      </tbody>
                    </Table>
                    <p className="px-5 py-3 text-xs text-fg-muted">
                      Debits are positive. Control accounts are left out: their
                      balances come with open invoices and bills.
                    </p>
                  </div>
                ) : null}
              </Card>

              <Card className="mb-4">
                <CardHeader
                  title="Migration preview"
                  description="Exactly what posting would add: the opening balances journal and one journal per source entry, dated as in the old system, source Data migration. Nothing in the books is changed."
                  actions={
                    <a
                      className="text-sm text-accent hover:underline"
                      href={`/api/t2t${base}/report.csv`}
                    >
                      Migration report (CSV)
                    </a>
                  }
                />
                {p.opening ? (
                  <p className="px-5 py-3 text-sm">
                    Opening balances on{" "}
                    {p.opening.date
                      ? date(p.opening.date)
                      : "a date still to choose"}
                    : {p.opening.lines.length} accounts, debits{" "}
                    <Money value={p.opening.debit} currency={m.currency} /> and
                    credits{" "}
                    <Money value={p.opening.credit} currency={m.currency} />
                    {!isZero(p.opening.toOpeningEquity) ? (
                      <>
                        ;{" "}
                        <Money
                          value={p.opening.toOpeningEquity}
                          currency={m.currency}
                        />{" "}
                        waits in Opening balance equity for open invoices and
                        bills
                      </>
                    ) : null}
                    .
                  </p>
                ) : null}
                {p.summary.byMonth.length ? (
                  <Table aria-label="Entries by month">
                    <thead>
                      <Tr>
                        <Th>Month</Th>
                        <Th numeric>Entries</Th>
                        <Th numeric>Total</Th>
                      </Tr>
                    </thead>
                    <tbody>
                      {p.summary.byMonth.map((b) => (
                        <Tr key={b.month}>
                          <Td>{b.month}</Td>
                          <Td numeric>{b.entries}</Td>
                          <Td numeric>
                            <Money value={b.total} currency={m.currency} />
                          </Td>
                        </Tr>
                      ))}
                    </tbody>
                  </Table>
                ) : null}
                {p.entries.length ? (
                  <div className="mt-4">
                    <Table aria-label="Entries to post">
                      <thead>
                        <Tr>
                          <Th>Date</Th>
                          <Th>Reference</Th>
                          <Th>Memo</Th>
                          <Th numeric>Lines</Th>
                          <Th numeric>Total</Th>
                        </Tr>
                      </thead>
                      <tbody>
                        {p.entries.map((e) => (
                          <Tr key={e.key}>
                            <Td className="whitespace-nowrap">
                              {date(e.date)}
                            </Td>
                            <Td>{e.reference}</Td>
                            <Td className="text-sm">{e.memo}</Td>
                            <Td numeric>{e.lines.length}</Td>
                            <Td numeric>
                              <Money value={e.total} currency={m.currency} />
                            </Td>
                          </Tr>
                        ))}
                      </tbody>
                    </Table>
                    {p.summary.entries > p.entries.length ? (
                      <p className="px-5 py-2 text-xs text-fg-muted">
                        The first {p.entries.length} of {p.summary.entries}{" "}
                        entries.
                      </p>
                    ) : null}
                  </div>
                ) : null}
                {p.summary.contactsToCreate.length ? (
                  <p className="px-5 pt-3 text-sm">
                    Contacts to create:{" "}
                    {p.summary.contactsToCreate
                      .map(
                        (c) =>
                          `${c.name} (${c.as === "CUSTOMER" ? "customer" : "vendor"})`,
                      )
                      .join(", ")}
                    .
                  </p>
                ) : null}
                {draft ? (
                  <div className="flex flex-wrap items-center gap-3 px-5 py-4">
                    <Button
                      disabled={!p.ready || commit.isPending}
                      onClick={() => commit.mutate(p.planHash)}
                    >
                      Post the migration
                    </Button>
                    <Button
                      variant="ghost"
                      disabled={discard.isPending}
                      onClick={() => discard.mutate()}
                    >
                      Discard it
                    </Button>
                    {!p.ready ? (
                      <span className="text-sm text-fg-muted">
                        Fix the problems above first.
                      </span>
                    ) : null}
                  </div>
                ) : null}
                {commit.isSuccess ? (
                  <div className="px-5 pb-4">
                    <Alert tone="positive" title="Migration posted">
                      The journals are in the ledger.
                    </Alert>
                  </div>
                ) : null}
              </Card>
            </>
          ) : null}
        </>
      ) : null}
    </>
  );
}
