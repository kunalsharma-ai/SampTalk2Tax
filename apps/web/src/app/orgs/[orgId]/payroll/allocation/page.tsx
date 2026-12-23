"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Badge,
  Button,
  Card,
  CardHeader,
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
import { useOrg } from "@/lib/org";
import type { Allocations, Split } from "@/lib/payroll-controls";
import { can } from "@/lib/types";

type Body = { splits: Split[] };
type Row = Allocations["employees"][number];

/** Payroll cost allocation (PAY-020): each employee's pay split across departments and projects. */
export default function PayrollAllocationPage() {
  const { org, orgId } = useOrg();
  const q = useQuery({
    queryKey: ["payroll-allocations", orgId],
    queryFn: () => api<Allocations>(`/v1/orgs/${orgId}/payroll/allocations`),
  });
  const [editing, setEditing] = useState<string | null>(null);
  if (!org) return null;
  const manage = can(org.role, "payroll.manage");
  const d = q.data;
  return (
    <>
      <PageHeader
        title="Payroll cost allocation"
        description="Split each employee's pay across departments and projects. When a pay run is posted, the salary and employer-contribution debits are split the same way, so department and project reports carry their payroll cost."
      />
      <ErrorAlert title="Could not load the allocations" error={q.error} />
      {d && !d.departments.length && !d.projects.length ? (
        <p className="mb-4 text-sm text-fg-muted">
          Add departments or projects under Settings, Dimensions first.
        </p>
      ) : null}
      <Card className="overflow-x-auto p-4">
        <CardHeader title="Employee cost splits" />
        <Table aria-label="Employee cost splits">
          <thead>
            <tr>
              <Th>Employee</Th>
              <Th>Split</Th>
              <Th />
            </tr>
          </thead>
          <tbody>
            {d?.employees.map((e) =>
              editing === e.employeeId && d ? (
                <SplitEditor
                  key={e.employeeId}
                  row={e}
                  data={d}
                  orgId={orgId}
                  onDone={() => setEditing(null)}
                />
              ) : (
                <Tr key={e.employeeId}>
                  <Td>
                    {e.name}
                    <span className="block text-xs text-fg-muted">
                      {e.code}
                      {e.left ? `, left ${e.left}` : ""}
                    </span>
                  </Td>
                  <Td>
                    {e.splits.length ? (
                      <ul className="flex flex-wrap gap-1">
                        {e.splits.map((s, i) => (
                          <li key={i}>
                            <Badge tone="neutral">
                              {[s.department, s.project]
                                .filter(Boolean)
                                .join(" / ")}
                              : {s.percent}%
                            </Badge>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <span className="text-sm text-fg-muted">
                        Not allocated
                      </span>
                    )}
                  </Td>
                  <Td className="text-right">
                    {manage ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Split ${e.name}`}
                        onClick={() => setEditing(e.employeeId)}
                      >
                        Change
                      </Button>
                    ) : null}
                  </Td>
                </Tr>
              ),
            )}
          </tbody>
        </Table>
        {d && !d.employees.length ? (
          <p className="mt-2 text-sm text-fg-muted">No employees yet.</p>
        ) : null}
      </Card>
    </>
  );
}

function SplitEditor({
  row,
  data,
  orgId,
  onDone,
}: {
  row: Row;
  data: Allocations;
  orgId: string;
  onDone: () => void;
}) {
  const qc = useQueryClient();
  const [splits, setSplits] = useState<Split[]>(
    row.splits.length
      ? row.splits.map(({ departmentId, projectId, percent }) => ({
          departmentId,
          projectId,
          percent,
        }))
      : [
          {
            departmentId: data.departments[0]?.id ?? null,
            projectId: null,
            percent: "100",
          },
        ],
  );
  const done = () => {
    void qc.invalidateQueries({ queryKey: ["payroll-allocations", orgId] });
    onDone();
  };
  const save = useMutation({
    mutationFn: (body: Body) =>
      api(`/v1/orgs/${orgId}/payroll/allocations/${row.employeeId}`, {
        method: "PUT",
        body,
      }),
    onSuccess: done,
  });
  const remove = useMutation({
    mutationFn: () =>
      api(`/v1/orgs/${orgId}/payroll/allocations/${row.employeeId}`, {
        method: "DELETE",
      }),
    onSuccess: done,
  });
  const set = (i: number, p: Partial<Split>) =>
    setSplits(splits.map((s, j) => (j === i ? { ...s, ...p } : s)));
  return (
    <Tr>
      <Td>{row.name}</Td>
      <Td colSpan={2}>
        <form
          aria-label={`Cost split for ${row.name}`}
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate({ splits });
          }}
        >
          {splits.map((s, i) => (
            <div key={i} className="mb-2 grid grid-cols-1 gap-2 md:grid-cols-4">
              <Select
                aria-label={`Split ${i + 1} department`}
                value={s.departmentId ?? ""}
                onChange={(e) =>
                  set(i, { departmentId: e.target.value || null })
                }
              >
                <option value="">No department</option>
                {data.departments.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </Select>
              <Select
                aria-label={`Split ${i + 1} project`}
                value={s.projectId ?? ""}
                onChange={(e) => set(i, { projectId: e.target.value || null })}
              >
                <option value="">No project</option>
                {data.projects.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </Select>
              <Input
                aria-label={`Split ${i + 1} share %`}
                inputMode="decimal"
                value={s.percent}
                onChange={(e) => set(i, { percent: e.target.value })}
              />
              <Button
                size="sm"
                variant="ghost"
                type="button"
                disabled={splits.length === 1}
                onClick={() => setSplits(splits.filter((_, j) => j !== i))}
              >
                Remove split
              </Button>
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="ghost"
              type="button"
              disabled={splits.length >= 10}
              onClick={() =>
                setSplits([
                  ...splits,
                  { departmentId: null, projectId: null, percent: "0" },
                ])
              }
            >
              Add a split
            </Button>
            <Button size="sm" type="submit" loading={save.isPending}>
              Save split
            </Button>
            {row.splits.length ? (
              <Button
                size="sm"
                variant="ghost"
                type="button"
                loading={remove.isPending}
                onClick={() => remove.mutate()}
              >
                Clear allocation
              </Button>
            ) : null}
            <Button size="sm" variant="ghost" type="button" onClick={onDone}>
              Cancel
            </Button>
          </div>
          <ErrorAlert
            title="The split was not saved"
            error={save.error ?? remove.error}
          />
        </form>
      </Td>
    </Tr>
  );
}
