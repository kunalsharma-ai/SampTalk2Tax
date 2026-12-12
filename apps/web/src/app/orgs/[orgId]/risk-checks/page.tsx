"use client";
import { useQuery } from "@tanstack/react-query";
import {
  Badge,
  Card,
  CardHeader,
  EmptyState,
  Stat,
  Table,
  Td,
  Th,
  Tr,
} from "@talk2tax/ui";
import Link from "next/link";
import { ErrorAlert } from "@/components/budgets/error-alert";
import { Money } from "@/components/money";
import { PageHeader } from "@/components/shell";
import { api } from "@/lib/api";
import { date } from "@/lib/format";
import { useOrg } from "@/lib/org";

type Severity = "WARNING" | "CRITICAL";
interface Anomaly {
  kind: string;
  label: string;
  severity: Severity;
  reason: string;
  people: string[];
  source: "DOCUMENT" | "PAYMENT_BATCH" | null;
}
interface PayrollAnomaly {
  kind: string;
  employeeId: string;
  name: string;
  period: string;
  severity: Severity;
  reason: string;
}
interface RiskReport {
  asOf: string;
  from: string;
  currency: string;
  patterns: {
    benford: {
      count: number;
      rows: {
        digit: number;
        count: number;
        actual: string;
        expected: string;
      }[];
      mad: string;
      conformity:
        "CLOSE" | "ACCEPTABLE" | "MARGINAL" | "NONCONFORMITY" | "TOO_FEW";
      excess: number[];
    };
    round: { considered: number; round: number; share: string | null };
    bills: number;
    payments: number;
  };
  approvals: { checked: number; anomalies: Anomaly[] };
  concentration: {
    total: string;
    suppliers: number;
    top: { id: string; name: string; amount: string; share: string }[];
    topShare: string;
    top3Share: string;
    hhi: string;
    level: "HIGH" | "MEDIUM" | "LOW";
  };
  payroll: { checked: number; anomalies: PayrollAnomaly[] } | null;
  note: string;
}

const KIND_LABEL: Record<string, string> = {
  SELF_APPROVED: "Approved own request",
  QUICK: "Approved very quickly",
  OFF_HOURS: "Approved out of hours",
  JUST_BELOW_THRESHOLD: "Just under an approval level",
  SAME_PAIR: "Same approver every time",
  PAID_AFTER_LEAVING: "Paid after leaving",
  PAID_BEFORE_JOINING: "Paid before joining",
  PAY_JUMP: "Large pay increase",
  SAME_NAME: "Same name twice",
};
const CONFORMITY: Record<
  RiskReport["patterns"]["benford"]["conformity"],
  { label: string; tone: "positive" | "warning" | "negative" | "neutral" }
> = {
  CLOSE: { label: "Close fit", tone: "positive" },
  ACCEPTABLE: { label: "Acceptable fit", tone: "positive" },
  MARGINAL: { label: "Marginal fit", tone: "warning" },
  NONCONFORMITY: { label: "Does not fit", tone: "negative" },
  TOO_FEW: { label: "Too few amounts", tone: "neutral" },
};
const LEVEL_TONE = {
  HIGH: "negative",
  MEDIUM: "warning",
  LOW: "positive",
} as const;
const LEVEL_LABEL = { HIGH: "High", MEDIUM: "Medium", LOW: "Low" } as const;
const sevBadge = (s: Severity) => (
  <Badge tone={s === "CRITICAL" ? "negative" : "warning"}>
    {s === "CRITICAL" ? "Critical" : "Warning"}
  </Badge>
);

/** Risk checks (RISK-006, 009, 010, 011): transaction patterns, approvals, supplier concentration and payroll. */
export default function RiskChecksPage() {
  const { orgId } = useOrg();
  const q = useQuery({
    queryKey: ["risk-checks", orgId],
    queryFn: () => api<RiskReport>(`/v1/orgs/${orgId}/risk-checks`),
  });
  const d = q.data;
  const b = d?.patterns.benford;
  return (
    <>
      <PageHeader
        title="Risk checks"
        description="Patterns worth a second look over the last 12 months: amounts against the first-digit law, round amounts, how approvals were given, how much spending goes to a few suppliers, and payroll anomalies. Nothing here changes the books."
      />
      <ErrorAlert title="Could not load risk checks" error={q.error} />
      {d && b ? (
        <>
          <p className="mb-4 text-sm text-fg-muted">
            {date(d.from)} to {date(d.asOf)}. {d.note}
          </p>
          <div className="mb-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat
              label="First-digit test"
              value={CONFORMITY[b.conformity].label}
              tone={CONFORMITY[b.conformity].tone}
              sub={`${b.count} amounts from ${d.patterns.bills} bills and ${d.patterns.payments} payments`}
            />
            <Stat
              label="Round amounts"
              value={
                d.patterns.round.share === null
                  ? "None"
                  : `${d.patterns.round.share}%`
              }
              sub={`${d.patterns.round.round} of ${d.patterns.round.considered} amounts of 10,000 or more`}
            />
            <Stat
              label="Approval patterns"
              value={d.approvals.anomalies.length}
              tone={
                d.approvals.anomalies.some((a) => a.severity === "CRITICAL")
                  ? "negative"
                  : d.approvals.anomalies.length
                    ? "warning"
                    : "positive"
              }
              sub={`${d.approvals.checked} approvals and bills checked`}
            />
            <Stat
              label="Supplier concentration"
              value={LEVEL_LABEL[d.concentration.level]}
              tone={LEVEL_TONE[d.concentration.level]}
              sub={`Largest supplier ${d.concentration.topShare}% of spending`}
            />
          </div>

          <Card className="mb-4">
            <CardHeader
              title="Approval patterns"
              description="Approvals of documents and payment batches, and bills just under the level that needs approval. Each one has an ordinary explanation more often than not."
              actions={
                <Link
                  className="text-sm text-accent hover:underline"
                  href={`/orgs/${orgId}/settings/approvals`}
                >
                  Approval rules
                </Link>
              }
            />
            {!d.approvals.anomalies.length ? (
              <EmptyState title="No approval patterns">
                {d.approvals.checked
                  ? "None of the approvals checked stands out."
                  : "Nothing was approved in the last 12 months."}
              </EmptyState>
            ) : (
              <Table aria-label="Approval patterns">
                <thead>
                  <Tr>
                    <Th>Severity</Th>
                    <Th>Pattern</Th>
                    <Th>Record</Th>
                    <Th>People</Th>
                    <Th>Why it stands out</Th>
                  </Tr>
                </thead>
                <tbody>
                  {d.approvals.anomalies.map((a, i) => (
                    <Tr key={`${a.kind}-${a.label}-${i}`}>
                      <Td>{sevBadge(a.severity)}</Td>
                      <Td>{KIND_LABEL[a.kind] ?? a.kind}</Td>
                      <Td>{a.label}</Td>
                      <Td>{a.people.join(", ")}</Td>
                      <Td className="text-sm">{a.reason}</Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Card>

          <div className="mb-4 grid gap-4 xl:grid-cols-2">
            <Card>
              <CardHeader
                title="First digits of amounts"
                description="In most genuine sets of amounts about 30% start with 1 and under 5% with 9. A poor fit can mean invented or split amounts; it needs at least 100 amounts to mean anything."
              />
              <Table aria-label="First digits of amounts">
                <thead>
                  <Tr>
                    <Th>First digit</Th>
                    <Th numeric>Amounts</Th>
                    <Th numeric>Share</Th>
                    <Th numeric>Expected</Th>
                  </Tr>
                </thead>
                <tbody>
                  {b.rows.map((r) => (
                    <Tr key={r.digit}>
                      <Td>
                        {r.digit}
                        {b.excess.includes(r.digit) ? (
                          <>
                            {" "}
                            <Badge tone="warning">More than expected</Badge>
                          </>
                        ) : null}
                      </Td>
                      <Td numeric>{r.count}</Td>
                      <Td numeric>{r.actual}%</Td>
                      <Td numeric>{r.expected}%</Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
              <p className="mt-3 text-xs text-fg-muted">
                Mean absolute deviation {b.mad}.
              </p>
            </Card>
            <Card>
              <CardHeader
                title="Largest suppliers"
                description="Share of posted bills in the last 12 months. Depending on one supplier is a supply and pricing risk, and a place where overbilling can hide."
                actions={
                  <Link
                    className="text-sm text-accent hover:underline"
                    href={`/orgs/${orgId}/reports/vendor-spend`}
                  >
                    Vendor spend
                  </Link>
                }
              />
              {!d.concentration.top.length ? (
                <EmptyState title="No supplier spending">
                  No posted bills in the last 12 months.
                </EmptyState>
              ) : (
                <>
                  <Table aria-label="Largest suppliers">
                    <thead>
                      <Tr>
                        <Th>Supplier</Th>
                        <Th numeric>Spending</Th>
                        <Th numeric>Share</Th>
                      </Tr>
                    </thead>
                    <tbody>
                      {d.concentration.top.map((t) => (
                        <Tr key={t.id}>
                          <Td>
                            <Link
                              className="hover:underline"
                              href={`/orgs/${orgId}/purchases/vendors/${t.id}`}
                            >
                              {t.name}
                            </Link>
                          </Td>
                          <Td numeric>
                            <Money value={t.amount} currency={d.currency} />
                          </Td>
                          <Td numeric>{t.share}%</Td>
                        </Tr>
                      ))}
                    </tbody>
                  </Table>
                  <p className="mt-3 text-xs text-fg-muted">
                    {d.concentration.suppliers} suppliers; the top three have{" "}
                    {d.concentration.top3Share}%; concentration index{" "}
                    {d.concentration.hhi} of 10,000.
                  </p>
                </>
              )}
            </Card>
          </div>

          {d.payroll ? (
            <Card>
              <CardHeader
                title="Payroll anomalies"
                description="Posted payslips paid before joining or after leaving, pay well above the months before, and two employee records with the same name paid in the same month."
                actions={
                  <Link
                    className="text-sm text-accent hover:underline"
                    href={`/orgs/${orgId}/payroll/employees`}
                  >
                    Employees
                  </Link>
                }
              />
              {!d.payroll.anomalies.length ? (
                <EmptyState title="No payroll anomalies">
                  {d.payroll.checked
                    ? `None of the ${d.payroll.checked} payslips checked stands out.`
                    : "No posted payslips in the last 12 months."}
                </EmptyState>
              ) : (
                <Table aria-label="Payroll anomalies">
                  <thead>
                    <Tr>
                      <Th>Severity</Th>
                      <Th>Pattern</Th>
                      <Th>Employee</Th>
                      <Th>Month</Th>
                      <Th>Why it stands out</Th>
                    </Tr>
                  </thead>
                  <tbody>
                    {d.payroll.anomalies.map((a, i) => (
                      <Tr key={`${a.kind}-${a.employeeId}-${a.period}-${i}`}>
                        <Td>{sevBadge(a.severity)}</Td>
                        <Td>{KIND_LABEL[a.kind] ?? a.kind}</Td>
                        <Td>
                          <Link
                            className="hover:underline"
                            href={`/orgs/${orgId}/payroll/employees/${a.employeeId}`}
                          >
                            {a.name}
                          </Link>
                        </Td>
                        <Td>{a.period}</Td>
                        <Td className="text-sm">{a.reason}</Td>
                      </Tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </Card>
          ) : (
            <p className="text-sm text-fg-muted">
              Payroll anomalies are shown to people who can read payroll.
            </p>
          )}
        </>
      ) : null}
    </>
  );
}
