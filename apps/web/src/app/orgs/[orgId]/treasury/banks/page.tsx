"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Dialog,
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
import { useState } from "react";
import { ErrorAlert } from "@/components/budgets/error-alert";
import { Money } from "@/components/money";
import { PageHeader } from "@/components/shell";
import { api } from "@/lib/api";
import { date } from "@/lib/format";
import { useOrg } from "@/lib/org";
import {
  type BanksList,
  type FacilityKind,
  FLAG_LABEL,
  LEVEL,
  type TreasuryRisk,
} from "@/lib/treasury-banks";

type Bank = BanksList["banks"][number];

export default function BankRelationshipsPage() {
  const { org, orgId } = useOrg();
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["treasury-banks", orgId],
    queryFn: () => api<BanksList>(`/v1/orgs/${orgId}/treasury/banks`),
  });
  const risk = useQuery({
    queryKey: ["treasury-risk", orgId],
    queryFn: () => api<TreasuryRisk>(`/v1/orgs/${orgId}/treasury/risk`),
  });
  const [editing, setEditing] = useState<Bank | "new" | null>(null);
  const archive = useMutation({
    mutationFn: (id: string) =>
      api(`/v1/orgs/${orgId}/treasury/banks/${id}/archive`, { method: "POST" }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["treasury-banks", orgId] });
      void qc.invalidateQueries({ queryKey: ["treasury-risk", orgId] });
    },
  });
  if (!org) return null;
  const cur = org.functionalCurrency;
  const l = q.data;
  const r = risk.data;
  return (
    <>
      <PageHeader
        title="Bank relationships"
        description="Each bank you work with: the cash held there, its facilities and how much is used, renewals, fees and your contact; and the treasury risks rated in one place. Monitoring only: nothing here draws on a facility or moves money."
        actions={
          l?.can.manage ? (
            <Button onClick={() => setEditing("new")}>Add bank</Button>
          ) : null
        }
      />
      <ErrorAlert title="Could not load banks" error={q.error ?? risk.error} />
      {r ? (
        <Card className="mb-4 overflow-x-auto">
          <div className="flex items-start justify-between gap-3 p-4 pb-0">
            <CardHeader title="Treasury risk" description={r.note} />
            <Badge tone={LEVEL[r.overall].tone}>
              Overall {LEVEL[r.overall].label.toLowerCase()}
            </Badge>
          </div>
          <Table aria-label="Treasury risks">
            <thead>
              <tr>
                <Th>Risk</Th>
                <Th>Level</Th>
                <Th>Now</Th>
                <Th>Detail</Th>
              </tr>
            </thead>
            <tbody>
              {r.risks.map((x) => (
                <Tr key={x.key}>
                  <Td className="whitespace-nowrap font-medium">{x.label}</Td>
                  <Td>
                    <Badge tone={LEVEL[x.level].tone}>
                      {LEVEL[x.level].label}
                    </Badge>
                  </Td>
                  <Td className="whitespace-nowrap">{x.value ?? "—"}</Td>
                  <Td className="text-sm text-fg-muted">{x.detail}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        </Card>
      ) : null}
      {l ? (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
            <Stat
              label="Cash at linked banks"
              value={<Money value={l.totals.cash} currency={cur} />}
              tone="accent"
              sub={
                <>
                  Not linked to a bank{" "}
                  <Money value={l.totals.cashNotLinked} currency={cur} />
                </>
              }
            />
            <Stat
              label="Facilities"
              value={<Money value={l.totals.limit} currency={cur} />}
              sub={
                <>
                  Available <Money value={l.totals.available} currency={cur} />
                </>
              }
              tone="violet"
            />
            <Stat
              label="Renewals due"
              value={String(l.totals.renewalsDue)}
              sub="In the next 60 days or overdue"
              tone={l.totals.renewalsDue ? "warning" : "neutral"}
            />
            <Stat
              label="Bank fees a year"
              value={<Money value={l.totals.fees} currency={cur} />}
            />
          </div>
          {l.banks.length ? (
            <div className="flex flex-col gap-4">
              {l.banks.map((b) => (
                <Card key={b.id} className="overflow-x-auto">
                  <div className="flex flex-wrap items-start justify-between gap-3 p-4 pb-2">
                    <div>
                      <h2 className="text-base font-semibold">
                        {b.name}{" "}
                        {b.branch ? (
                          <span className="text-sm font-normal text-fg-muted">
                            {b.branch}
                          </span>
                        ) : null}
                      </h2>
                      <p className="text-sm text-fg-muted">
                        {b.manager.name
                          ? `${b.manager.name}`
                          : "No relationship manager recorded"}
                        {b.manager.email ? ` · ${b.manager.email}` : ""}
                        {b.manager.phone ? ` · ${b.manager.phone}` : ""}
                      </p>
                      <p className="text-xs text-fg-faint">
                        {b.accounts.length
                          ? `Accounts: ${b.accounts.map((a) => `${a.code} ${a.name}`).join(", ")}`
                          : "No accounts linked"}
                        {b.loans.length
                          ? ` · Loans: ${b.loans.map((x) => x.reference).join(", ")}`
                          : ""}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1">
                      {b.active ? (
                        (b.position?.flags ?? []).map((f) => (
                          <Badge
                            key={f}
                            tone={
                              f === "RENEWAL_OVERDUE" ||
                              f === "HIGH_UTILISATION"
                                ? "negative"
                                : "warning"
                            }
                          >
                            {FLAG_LABEL[f]}
                          </Badge>
                        ))
                      ) : (
                        <Badge tone="neutral">Archived</Badge>
                      )}
                      {l.can.manage && b.active ? (
                        <>
                          <Button
                            size="sm"
                            variant="secondary"
                            aria-label={`Edit ${b.name}`}
                            onClick={() => setEditing(b)}
                          >
                            Edit
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label={`Archive ${b.name}`}
                            onClick={() => archive.mutate(b.id)}
                          >
                            Archive
                          </Button>
                        </>
                      ) : null}
                    </div>
                  </div>
                  {b.position ? (
                    <>
                      <div className="grid grid-cols-2 gap-3 px-4 pb-3 text-sm md:grid-cols-4">
                        <div>
                          Cash{" "}
                          <span className="font-medium">
                            <Money value={b.position.cash} currency={cur} />
                          </span>{" "}
                          <span className="text-fg-faint">
                            {b.position.cashShare}%
                          </span>
                        </div>
                        <div>
                          Borrowed{" "}
                          <span className="font-medium">
                            <Money value={b.position.borrowed} currency={cur} />
                          </span>
                        </div>
                        <div>
                          Facilities used{" "}
                          <span className="font-medium">
                            {b.position.utilisation === null
                              ? "—"
                              : `${b.position.utilisation}%`}
                          </span>
                        </div>
                        <div>
                          Fees a year{" "}
                          <span className="font-medium">
                            <Money
                              value={b.position.annualFees}
                              currency={cur}
                            />
                          </span>
                        </div>
                      </div>
                      {b.position.facilities.length ? (
                        <Table aria-label={`Facilities at ${b.name}`}>
                          <thead>
                            <tr>
                              <Th>Facility</Th>
                              <Th numeric>Limit</Th>
                              <Th numeric>Used</Th>
                              <Th numeric>Available</Th>
                              <Th numeric>Rate</Th>
                              <Th>Renewal</Th>
                            </tr>
                          </thead>
                          <tbody>
                            {b.position.facilities.map((f) => (
                              <Tr key={f.id}>
                                <Td>
                                  {f.label}{" "}
                                  <span className="text-xs text-fg-faint">
                                    {f.drawnFrom === "ACCOUNTS"
                                      ? "used = overdrawn balance"
                                      : f.drawnFrom === "LOANS"
                                        ? "used = loan balance"
                                        : ""}
                                  </span>
                                </Td>
                                <Td numeric>
                                  <Money value={f.limit} currency={cur} />
                                </Td>
                                <Td numeric>
                                  <Money value={f.drawn} currency={cur} />{" "}
                                  <span className="text-xs text-fg-faint">
                                    {f.utilisation}%
                                  </span>
                                </Td>
                                <Td numeric>
                                  <Money value={f.available} currency={cur} />
                                </Td>
                                <Td numeric>
                                  {f.annualRate ? `${f.annualRate}%` : "—"}
                                </Td>
                                <Td className="whitespace-nowrap">
                                  {f.renewalDate ? date(f.renewalDate) : "—"}{" "}
                                  {f.renewal === "OVERDUE" ? (
                                    <Badge tone="negative">Overdue</Badge>
                                  ) : f.renewal === "DUE" ? (
                                    <Badge tone="warning">Due</Badge>
                                  ) : null}
                                </Td>
                              </Tr>
                            ))}
                          </tbody>
                        </Table>
                      ) : null}
                    </>
                  ) : null}
                </Card>
              ))}
            </div>
          ) : (
            <Card>
              <EmptyState title="No banks yet">
                Add each bank you work with, link its accounts and loans, and
                record its facilities to see use, renewals and concentration.
              </EmptyState>
            </Card>
          )}
          <div className="mt-2">
            <ErrorAlert title="Not archived" error={archive.error} />
          </div>
          {editing ? (
            <BankDialog
              list={l}
              bank={editing === "new" ? null : editing}
              onClose={() => setEditing(null)}
            />
          ) : null}
        </>
      ) : null}
    </>
  );
}

interface FacilityForm {
  kind: FacilityKind;
  limit: string;
  drawn: string;
  annualRate: string;
  renewalDate: string;
}

function BankDialog({
  list,
  bank,
  onClose,
}: {
  list: BanksList;
  bank: Bank | null;
  onClose: () => void;
}) {
  const { orgId } = useOrg();
  const qc = useQueryClient();
  const [form, setForm] = useState({
    name: bank?.name ?? "",
    branch: bank?.branch ?? "",
    managerName: bank?.manager.name ?? "",
    managerEmail: bank?.manager.email ?? "",
    managerPhone: bank?.manager.phone ?? "",
    annualFees: bank?.position?.annualFees ?? "0",
    accountIds: bank?.accounts.map((a) => a.id) ?? [],
    loanIds: bank?.loans.map((x) => x.id) ?? [],
  });
  const [facilities, setFacilities] = useState<FacilityForm[]>(
    bank?.position?.facilities.map((f) => ({
      kind: f.kind,
      limit: f.limit,
      drawn: f.drawnFrom === "ENTERED" ? f.drawn : "0",
      annualRate: f.annualRate ?? "",
      renewalDate: f.renewalDate ?? "",
    })) ?? [],
  );
  const save = useMutation({
    mutationFn: () =>
      api(
        bank
          ? `/v1/orgs/${orgId}/treasury/banks/${bank.id}`
          : `/v1/orgs/${orgId}/treasury/banks`,
        {
          method: bank ? "PUT" : "POST",
          body: {
            name: form.name,
            branch: form.branch || null,
            managerName: form.managerName || null,
            managerEmail: form.managerEmail.trim() || null,
            managerPhone: form.managerPhone || null,
            annualFees: form.annualFees.trim() || "0",
            accountIds: form.accountIds,
            loanIds: form.loanIds,
            facilities: facilities.map((f) => ({
              kind: f.kind,
              limit: f.limit.trim(),
              drawn: f.drawn.trim() || "0",
              annualRate: f.annualRate.trim() || null,
              renewalDate: f.renewalDate || null,
            })),
          },
        },
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["treasury-banks", orgId] });
      void qc.invalidateQueries({ queryKey: ["treasury-risk", orgId] });
      onClose();
    },
  });
  const toggle = (k: "accountIds" | "loanIds", id: string) =>
    setForm({
      ...form,
      [k]: form[k].includes(id)
        ? form[k].filter((x) => x !== id)
        : [...form[k], id],
    });
  const setF = (i: number, k: keyof FacilityForm, v: string) =>
    setFacilities(facilities.map((f, j) => (j === i ? { ...f, [k]: v } : f)));
  return (
    <Dialog
      open
      wide
      onOpenChange={(o) => !o && onClose()}
      title={bank ? `Edit ${bank.name}` : "Add bank"}
      description="Accounts are linked by their ledger account: no bank account numbers are kept here."
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <Field label="Bank name">
            {(p) => (
              <Input
                {...p}
                maxLength={120}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            )}
          </Field>
          <Field label="Branch (optional)">
            {(p) => (
              <Input
                {...p}
                maxLength={120}
                value={form.branch}
                onChange={(e) => setForm({ ...form, branch: e.target.value })}
              />
            )}
          </Field>
          <Field label="Relationship manager (optional)">
            {(p) => (
              <Input
                {...p}
                maxLength={120}
                value={form.managerName}
                onChange={(e) =>
                  setForm({ ...form, managerName: e.target.value })
                }
              />
            )}
          </Field>
          <Field label="Manager email (optional)">
            {(p) => (
              <Input
                {...p}
                type="email"
                maxLength={200}
                value={form.managerEmail}
                onChange={(e) =>
                  setForm({ ...form, managerEmail: e.target.value })
                }
              />
            )}
          </Field>
          <Field label="Manager phone (optional)">
            {(p) => (
              <Input
                {...p}
                maxLength={40}
                value={form.managerPhone}
                onChange={(e) =>
                  setForm({ ...form, managerPhone: e.target.value })
                }
              />
            )}
          </Field>
          <Field label={`Fees a year (${list.currency})`}>
            {(p) => (
              <Input
                {...p}
                inputMode="decimal"
                className="num"
                value={form.annualFees}
                onChange={(e) =>
                  setForm({ ...form, annualFees: e.target.value })
                }
              />
            )}
          </Field>
        </div>
        <fieldset className="flex flex-col gap-1">
          <legend className="mb-1 text-sm font-medium">
            Accounts at this bank
          </legend>
          {list.choices.accounts.map((a) => (
            <label key={a.id} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.accountIds.includes(a.id)}
                onChange={() => toggle("accountIds", a.id)}
              />{" "}
              {a.code} {a.name}
            </label>
          ))}
        </fieldset>
        {list.choices.loans.length ? (
          <fieldset className="flex flex-col gap-1">
            <legend className="mb-1 text-sm font-medium">
              Loans from this bank
            </legend>
            {list.choices.loans.map((x) => (
              <label key={x.id} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.loanIds.includes(x.id)}
                  onChange={() => toggle("loanIds", x.id)}
                />{" "}
                {x.reference} {x.name}
                {x.lender ? ` (${x.lender})` : ""}
              </label>
            ))}
          </fieldset>
        ) : null}
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium">Facilities</span>
          {facilities.map((f, i) => (
            <div
              key={i}
              className="grid grid-cols-2 items-end gap-2 md:grid-cols-6"
            >
              <Field label={`Facility ${i + 1} kind`}>
                {(p) => (
                  <Select
                    {...p}
                    value={f.kind}
                    onChange={(e) => setF(i, "kind", e.target.value)}
                  >
                    {Object.entries(list.choices.facilityKinds).map(
                      ([k, v]) => (
                        <option key={k} value={k}>
                          {v.label}
                        </option>
                      ),
                    )}
                  </Select>
                )}
              </Field>
              <Field label={`Facility ${i + 1} limit`}>
                {(p) => (
                  <Input
                    {...p}
                    inputMode="decimal"
                    className="num"
                    value={f.limit}
                    onChange={(e) => setF(i, "limit", e.target.value)}
                  />
                )}
              </Field>
              {list.choices.facilityKinds[f.kind].drawnFrom === "ENTERED" ? (
                <Field label={`Facility ${i + 1} used`}>
                  {(p) => (
                    <Input
                      {...p}
                      inputMode="decimal"
                      className="num"
                      value={f.drawn}
                      onChange={(e) => setF(i, "drawn", e.target.value)}
                    />
                  )}
                </Field>
              ) : (
                <p className="pb-2 text-xs text-fg-faint">
                  Used comes from the books
                </p>
              )}
              <Field label={`Facility ${i + 1} rate (%)`}>
                {(p) => (
                  <Input
                    {...p}
                    inputMode="decimal"
                    className="num"
                    value={f.annualRate}
                    onChange={(e) => setF(i, "annualRate", e.target.value)}
                  />
                )}
              </Field>
              <Field label={`Facility ${i + 1} renewal`}>
                {(p) => (
                  <Input
                    {...p}
                    type="date"
                    value={f.renewalDate}
                    onChange={(e) => setF(i, "renewalDate", e.target.value)}
                  />
                )}
              </Field>
              <Button
                type="button"
                variant="ghost"
                aria-label={`Remove facility ${i + 1}`}
                onClick={() =>
                  setFacilities(facilities.filter((_, j) => j !== i))
                }
              >
                Remove
              </Button>
            </div>
          ))}
          <div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() =>
                setFacilities([
                  ...facilities,
                  {
                    kind: "OVERDRAFT",
                    limit: "",
                    drawn: "0",
                    annualRate: "",
                    renewalDate: "",
                  },
                ])
              }
            >
              Add facility
            </Button>
          </div>
        </div>
        <ErrorAlert title="Not saved" error={save.error} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={save.isPending}>
            {bank ? "Save bank" : "Add bank"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
