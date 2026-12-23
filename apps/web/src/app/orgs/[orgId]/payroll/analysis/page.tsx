"use client";
import { useQuery } from "@tanstack/react-query";
import {
  Card,
  CardHeader,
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
import { useOrg } from "@/lib/org";
import type { PayrollAnalysis } from "@/lib/payroll-controls";

const ym = (d: Date) => d.toISOString().slice(0, 7);

/** Payroll cost by department or project (PAY-021, PAY-022), from posted pay runs. */
export default function PayrollAnalysisPage() {
  const { org, orgId } = useOrg();
  const now = new Date();
  const [to, setTo] = useState(ym(now));
  const [from, setFrom] = useState(
    ym(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1))),
  );
  const [by, setBy] = useState<"DEPARTMENT" | "PROJECT">("DEPARTMENT");
  const ok =
    /^\d{4}-\d{2}$/.test(from) && /^\d{4}-\d{2}$/.test(to) && from <= to;
  const q = useQuery({
    queryKey: ["payroll-analysis", orgId, from, to, by],
    queryFn: () =>
      api<PayrollAnalysis>(
        `/v1/orgs/${orgId}/payroll/analysis?from=${from}&to=${to}&by=${by}`,
      ),
    enabled: ok,
  });
  if (!org) return null;
  const d = q.data;
  return (
    <>
      <PageHeader
        title="Payroll by department"
        description="What posted pay runs cost each department or project, month by month, split by each employee's cost allocation when the run was posted."
      />
      <div className="mb-4 grid grid-cols-1 gap-3 md:grid-cols-3">
        <Field label="From month">
          {(x) => (
            <Input
              {...x}
              type="month"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          )}
        </Field>
        <Field label="To month">
          {(x) => (
            <Input
              {...x}
              type="month"
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          )}
        </Field>
        <Field label="Group by">
          {(x) => (
            <Select
              {...x}
              value={by}
              onChange={(e) => setBy(e.target.value as typeof by)}
            >
              <option value="DEPARTMENT">Department</option>
              <option value="PROJECT">Project</option>
            </Select>
          )}
        </Field>
      </div>
      <ErrorAlert title="Could not load the analysis" error={q.error} />
      {d ? (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-3">
            <Stat
              label="Gross pay"
              value={<Money value={d.total.gross} currency="INR" />}
            />
            <Stat
              label="Cost to employer"
              value={<Money value={d.total.employerCost} currency="INR" />}
            />
            <Stat label="Posted pay runs" value={String(d.runs)} />
          </div>
          <Card className="overflow-x-auto p-4">
            <CardHeader
              title={
                by === "DEPARTMENT" ? "Cost by department" : "Cost by project"
              }
            />
            {d.rows.length ? (
              <Table aria-label="Payroll cost">
                <thead>
                  <tr>
                    <Th>{by === "DEPARTMENT" ? "Department" : "Project"}</Th>
                    {d.periods.map((p) => (
                      <Th key={p} numeric>
                        {p}
                      </Th>
                    ))}
                    <Th numeric>Cost to employer</Th>
                    <Th numeric>Share</Th>
                    <Th numeric>Average people</Th>
                  </tr>
                </thead>
                <tbody>
                  {d.rows.map((r) => (
                    <Tr key={r.key ?? "none"}>
                      <Td>{r.name}</Td>
                      {d.periods.map((p) => (
                        <Td key={p} numeric>
                          {r.byPeriod[p] ? (
                            <Money
                              value={r.byPeriod[p].employerCost}
                              currency="INR"
                            />
                          ) : (
                            "–"
                          )}
                        </Td>
                      ))}
                      <Td numeric className="font-medium">
                        <Money value={r.employerCost} currency="INR" />
                      </Td>
                      <Td numeric>{r.sharePercent}%</Td>
                      <Td numeric>{r.averagePeople}</Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            ) : (
              <p className="mt-2 text-sm text-fg-muted">
                No posted pay runs in these months.
              </p>
            )}
          </Card>
        </>
      ) : null}
    </>
  );
}
