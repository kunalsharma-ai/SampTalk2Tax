"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  Table,
  Td,
  Th,
} from "@talk2tax/ui";
import Link from "next/link";
import { Money } from "@/components/money";
import { api } from "@/lib/api";
import { date } from "@/lib/format";
import type { PayRun } from "@/lib/types";

interface ClaimRow {
  claimId: string;
  number: string;
  title?: string;
  claimant?: string;
  employee: { id: string; name: string; code?: string } | null;
  amount: string;
  currency?: string;
  approvedOn?: string | null;
  status?: "INCLUDED" | "POSTED" | "PAID";
  journalEntryId?: string | null;
  issues?: string[];
}
interface RunReimbursements {
  runStatus: PayRun["status"];
  total: string;
  included: ClaimRow[];
  available: ClaimRow[];
  unavailable: ClaimRow[];
}

const STATUS: Record<
  NonNullable<ClaimRow["status"]>,
  { label: string; tone: "neutral" | "accent" | "positive" }
> = {
  INCLUDED: { label: "In this draft", tone: "neutral" },
  POSTED: { label: "Owed with salary", tone: "accent" },
  PAID: { label: "Reimbursed", tone: "positive" },
};

/** Approved expense claims paid with salaries in this pay run (PAY-009). */
export function RunReimbursementsCard({
  orgId,
  run,
  canManage,
  onChange,
}: {
  orgId: string;
  run: PayRun;
  canManage: boolean;
  onChange: () => void;
}) {
  const qc = useQueryClient();
  const key = ["pay-run-reimbursements", orgId, run.id, run.status];
  const list = useQuery({
    queryKey: key,
    queryFn: () =>
      api<RunReimbursements>(
        `/v1/orgs/${orgId}/payroll/runs/${run.id}/reimbursements`,
      ),
  });
  const done = async () => {
    await qc.invalidateQueries({
      queryKey: ["pay-run-reimbursements", orgId, run.id],
    });
    await qc.invalidateQueries({ queryKey: ["pay-run", orgId, run.id] });
    onChange();
  };
  const add = useMutation({
    mutationFn: (claimIds: string[]) =>
      api(`/v1/orgs/${orgId}/payroll/runs/${run.id}/reimbursements`, {
        method: "POST",
        body: { claimIds },
      }),
    onSuccess: done,
  });
  const remove = useMutation({
    mutationFn: (claimId: string) =>
      api(
        `/v1/orgs/${orgId}/payroll/runs/${run.id}/reimbursements/${claimId}`,
        { method: "DELETE" },
      ),
    onSuccess: done,
  });
  const l = list.data;
  const draft = run.status === "DRAFT";
  const error = list.error ?? add.error ?? remove.error;
  if (!l && !error) return null;
  if (l && !draft && !l.included.length) return null;
  return (
    <Card>
      <CardHeader
        title="Expense claims paid with salaries"
        description={
          draft
            ? "Approved claims of employees in this run can be repaid with their salary. Posting moves them from reimbursements payable into net salaries; paying net salaries marks them reimbursed."
            : "Claims repaid with this run's net salaries. They are marked reimbursed when net pay is paid."
        }
        actions={
          draft && canManage && l?.available.length ? (
            <Button
              size="sm"
              loading={add.isPending}
              onClick={() => add.mutate(l.available.map((c) => c.claimId))}
            >
              Add all {l.available.length}
            </Button>
          ) : null
        }
      />
      {error ? (
        <div className="px-5 pb-3">
          <Alert title="That did not work">{error.message}</Alert>
        </div>
      ) : null}
      {l ? (
        <div className="overflow-x-auto px-5 pb-4">
          <Table
            className="min-w-[720px]"
            aria-label="Claims paid with salaries"
          >
            <thead>
              <tr>
                <Th>Claim</Th>
                <Th>Employee</Th>
                <Th numeric>Amount</Th>
                <Th>Status</Th>
                <Th />
              </tr>
            </thead>
            <tbody>
              {l.included.map((c) => (
                <tr key={c.claimId}>
                  <Td>
                    <Link
                      className="text-accent hover:underline"
                      href={`/orgs/${orgId}/expenses/${c.claimId}`}
                    >
                      {c.number}
                    </Link>
                  </Td>
                  <Td>{c.employee?.name ?? "—"}</Td>
                  <Td numeric>
                    <Money value={c.amount} currency="INR" />
                  </Td>
                  <Td>
                    {c.status ? (
                      <Badge tone={STATUS[c.status].tone}>
                        {STATUS[c.status].label}
                      </Badge>
                    ) : null}
                    {c.journalEntryId ? (
                      <Link
                        className="ml-2 text-xs text-accent hover:underline"
                        href={`/orgs/${orgId}/journals/${c.journalEntryId}`}
                      >
                        Journal
                      </Link>
                    ) : null}
                  </Td>
                  <Td className="text-right">
                    {draft && canManage ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Take ${c.number} out`}
                        loading={
                          remove.isPending && remove.variables === c.claimId
                        }
                        onClick={() => remove.mutate(c.claimId)}
                      >
                        Take out
                      </Button>
                    ) : null}
                  </Td>
                </tr>
              ))}
              {draft
                ? l.available.map((c) => (
                    <tr key={c.claimId}>
                      <Td>
                        <Link
                          className="text-accent hover:underline"
                          href={`/orgs/${orgId}/expenses/${c.claimId}`}
                        >
                          {c.number}
                        </Link>
                        <span className="block text-xs text-fg-muted">
                          {c.title}
                          {c.approvedOn
                            ? ` · approved ${date(c.approvedOn)}`
                            : ""}
                        </span>
                      </Td>
                      <Td>{c.employee?.name ?? c.claimant}</Td>
                      <Td numeric>
                        <Money value={c.amount} currency="INR" />
                      </Td>
                      <Td>
                        <Badge>Can be added</Badge>
                      </Td>
                      <Td className="text-right">
                        {canManage ? (
                          <Button
                            size="sm"
                            variant="secondary"
                            aria-label={`Add ${c.number}`}
                            loading={
                              add.isPending &&
                              add.variables?.[0] === c.claimId &&
                              add.variables.length === 1
                            }
                            onClick={() => add.mutate([c.claimId])}
                          >
                            Add
                          </Button>
                        ) : null}
                      </Td>
                    </tr>
                  ))
                : null}
              {!l.included.length && !(draft && l.available.length) ? (
                <tr>
                  <Td colSpan={5} className="py-6 text-center text-fg-muted">
                    No approved claims of employees in this run are waiting to
                    be paid.
                  </Td>
                </tr>
              ) : null}
            </tbody>
            {l.included.length ? (
              <tfoot>
                <tr className="font-semibold">
                  <Td>Added to net pay</Td>
                  <Td />
                  <Td numeric>
                    <Money value={l.total} currency="INR" />
                  </Td>
                  <Td />
                  <Td />
                </tr>
              </tfoot>
            ) : null}
          </Table>
          {draft && l.unavailable.length ? (
            <details className="mt-3">
              <summary className="cursor-pointer text-sm text-fg-muted">
                {l.unavailable.length} approved claim
                {l.unavailable.length === 1 ? "" : "s"} cannot be paid with this
                run
              </summary>
              <ul className="mt-2 flex flex-col gap-1 text-sm">
                {l.unavailable.map((c) => (
                  <li key={c.claimId}>
                    <span className="num">{c.number}</span> · {c.claimant}:{" "}
                    {c.issues?.join("; ")}
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
        </div>
      ) : null}
    </Card>
  );
}
