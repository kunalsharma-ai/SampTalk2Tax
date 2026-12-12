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
  Stat,
  Table,
  Td,
  Th,
  Tr,
} from "@talk2tax/ui";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ErrorAlert } from "@/components/budgets/error-alert";
import { Money } from "@/components/money";
import { PageHeader } from "@/components/shell";
import { api } from "@/lib/api";
import {
  BALANCE_ROWS,
  CASH_ROWS,
  DRIVER_LABEL,
  INCOME_ROWS,
  METRIC_LABEL,
  SCENARIO_LABEL,
  TOTAL_ROWS,
  type Assumptions,
  type Comparison,
  type FinancialModel,
  type Period,
  type Scenario,
  type Sensitivity,
  type VersionBody,
} from "@/lib/financial-models";
import { useOrg } from "@/lib/org";
import { can } from "@/lib/types";

type View = "years" | "quarters" | "months";

/** One financial model (FPA-005 to FPA-034): statements, assumptions, versions, sensitivity and break-even. */
export default function FinancialModelPage() {
  const { org, orgId } = useOrg();
  const { modelId } = useParams<{ modelId: string }>();
  const qc = useQueryClient();
  const base = `/v1/orgs/${orgId}/financial-models/${modelId}`;
  const [version, setVersion] = useState<number | null>(null);
  const key = ["financial-model", orgId, modelId, version];
  const q = useQuery({
    queryKey: key,
    queryFn: () =>
      api<FinancialModel>(`${base}${version ? `?version=${version}` : ""}`),
  });
  const [view, setView] = useState<View>("years");
  const saved = (m: FinancialModel) => {
    setVersion(null);
    qc.setQueryData(["financial-model", orgId, modelId, null], m);
    void qc.invalidateQueries({ queryKey: ["financial-models", orgId] });
  };
  const roll = useMutation({
    mutationFn: () =>
      api<FinancialModel>(`${base}/roll-forward`, { method: "POST" }),
    onSuccess: saved,
  });
  if (!org) return null;
  const manage = can(org.role, "budgets.manage");
  const cur = org.functionalCurrency;
  const m = q.data;
  const periods: Period[] = m ? m[view] : [];
  return (
    <>
      <PageHeader
        title={m ? m.name : "Financial model"}
        description={
          m
            ? `${m.reference}, version ${m.version.version} (${SCENARIO_LABEL[m.version.scenario].toLowerCase()}): ${m.version.note}`
            : undefined
        }
        actions={
          m && manage ? (
            <Button
              variant="secondary"
              loading={roll.isPending}
              onClick={() => roll.mutate()}
            >
              Roll forward to this month
            </Button>
          ) : null
        }
      />
      <ErrorAlert
        title="Could not load the model"
        error={q.error ?? roll.error}
      />
      {m ? (
        <>
          {!m.balanced ? (
            <Alert tone="negative" title="The balance sheet does not balance">
              Report this: every assumption should flow through all three
              statements.
            </Alert>
          ) : null}
          <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat
              label="Opening equity"
              value={<Money value={m.openingEquity} currency={cur} />}
              sub={
                m.version.openingAsOf
                  ? `Books at ${m.version.openingAsOf}`
                  : "Entered by hand"
              }
            />
            <Stat
              label="First profitable month"
              value={m.breakEven.firstProfitableMonth ?? "Not in this period"}
            />
            <Stat
              label="Break-even revenue a month"
              value={
                m.breakEven.breakEvenMonthlyRevenue ? (
                  <Money
                    value={m.breakEven.breakEvenMonthlyRevenue}
                    currency={cur}
                  />
                ) : (
                  "No margin"
                )
              }
            />
            <Stat
              label="Balance check"
              value={m.balanced ? "Balances every month" : "Out of balance"}
            />
          </div>
          <Card className="mb-4 overflow-x-auto p-4">
            <CardHeader
              title="Projected statements"
              actions={
                <Select
                  aria-label="Show by"
                  value={view}
                  onChange={(e) => setView(e.target.value as View)}
                >
                  <option value="years">By year</option>
                  <option value="quarters">By quarter</option>
                  <option value="months">By month</option>
                </Select>
              }
            />
            <StatementTable
              title="Income statement"
              rows={INCOME_ROWS}
              periods={periods}
              part="income"
              cur={cur}
            />
            <StatementTable
              title="Balance sheet"
              rows={BALANCE_ROWS}
              periods={periods}
              part="balance"
              cur={cur}
            />
            <StatementTable
              title="Cash-flow statement"
              rows={CASH_ROWS}
              periods={periods}
              part="cashFlow"
              cur={cur}
            />
          </Card>
          <AssumptionsCard m={m} base={base} manage={manage} onSaved={saved} />
          <div className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <VersionsCard m={m} base={base} onPick={setVersion} cur={cur} />
            <SensitivityCard
              base={base}
              version={m.version.version}
              cur={cur}
            />
          </div>
        </>
      ) : null}
    </>
  );
}

function StatementTable({
  title,
  rows,
  periods,
  part,
  cur,
}: {
  title: string;
  rows: [string, string][];
  periods: Period[];
  part: "income" | "balance" | "cashFlow";
  cur: string;
}) {
  return (
    <div className="mb-4">
      <h3 className="mb-1 text-sm font-medium">{title}</h3>
      <Table aria-label={title}>
        <thead>
          <tr>
            <Th />
            {periods.map((p) => (
              <Th key={p.period ?? p.month} numeric>
                {p.period ?? p.month}
              </Th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([k, label]) => (
            <Tr key={k}>
              <Td
                className={TOTAL_ROWS.has(k) ? "font-medium" : "text-fg-muted"}
              >
                {label}
              </Td>
              {periods.map((p) => (
                <Td
                  key={p.period ?? p.month}
                  numeric
                  className={TOTAL_ROWS.has(k) ? "font-medium" : ""}
                >
                  <Money value={p[part][k] ?? "0"} currency={cur} />
                </Td>
              ))}
            </Tr>
          ))}
        </tbody>
      </Table>
    </div>
  );
}

function AssumptionsCard({
  m,
  base,
  manage,
  onSaved,
}: {
  m: FinancialModel;
  base: string;
  manage: boolean;
  onSaved: (m: FinancialModel) => void;
}) {
  const [a, setA] = useState<Assumptions>(m.version.assumptions);
  const [scenario, setScenario] = useState<Scenario>(m.version.scenario);
  const [note, setNote] = useState("");
  useEffect(() => {
    setA(m.version.assumptions);
    setScenario(m.version.scenario);
  }, [m.version]);
  const save = useMutation({
    mutationFn: (body: VersionBody) =>
      api<FinancialModel>(`${base}/versions`, { method: "POST", body }),
    onSuccess: (x) => {
      setNote("");
      onSaved(x);
    },
  });
  const text = (k: keyof Assumptions, label: string, hint?: string) => (
    <Field label={label} hint={hint}>
      {(x) => (
        <Input
          {...x}
          value={String(a[k])}
          disabled={!manage}
          onChange={(e) =>
            setA({
              ...a,
              [k]:
                typeof a[k] === "number"
                  ? Number(e.target.value)
                  : e.target.value,
            })
          }
        />
      )}
    </Field>
  );
  return (
    <Card className="mb-4 p-4">
      <CardHeader title="Model assumptions" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {text("startMonth", "First month")}
        {text("months", "Months")}
        {text("monthlyRevenue", "Revenue in the first month")}
        {text("revenueGrowthPercent", "Growth a month %")}
        {text("grossMarginPercent", "Gross margin %")}
        {text("existingDepreciation", "Depreciation a month on assets held")}
        {text("receivableDays", "Days to collect")}
        {text("inventoryDays", "Days of stock")}
        {text("payableDays", "Days to pay")}
        {text("taxRatePercent", "Tax rate %", "Check with your accountant.")}
        {text("interestRatePercent", "Interest on debt a year %")}
        {text("debtRepaymentMonthly", "Debt repaid a month")}
      </div>
      <h3 className="mb-1 mt-4 text-sm font-medium">Operating costs</h3>
      {a.opex.map((o, i) => (
        <div key={i} className="mb-2 grid grid-cols-3 gap-2">
          <Input
            aria-label={`Cost ${i + 1} name`}
            value={o.name}
            disabled={!manage}
            onChange={(e) =>
              setA({
                ...a,
                opex: a.opex.map((x, j) =>
                  j === i ? { ...x, name: e.target.value } : x,
                ),
              })
            }
          />
          <Input
            aria-label={`Cost ${i + 1} a month`}
            value={o.monthly}
            disabled={!manage}
            onChange={(e) =>
              setA({
                ...a,
                opex: a.opex.map((x, j) =>
                  j === i ? { ...x, monthly: e.target.value } : x,
                ),
              })
            }
          />
          <Input
            aria-label={`Cost ${i + 1} yearly increase %`}
            value={o.yearlyIncreasePercent}
            disabled={!manage}
            onChange={(e) =>
              setA({
                ...a,
                opex: a.opex.map((x, j) =>
                  j === i ? { ...x, yearlyIncreasePercent: e.target.value } : x,
                ),
              })
            }
          />
        </div>
      ))}
      <h3 className="mb-1 mt-4 text-sm font-medium">Headcount plan</h3>
      {a.headcount.map((h, i) => (
        <div key={i} className="mb-2 grid grid-cols-5 gap-2">
          <Input
            aria-label={`Role ${i + 1}`}
            value={h.role}
            disabled={!manage}
            onChange={(e) =>
              setA({
                ...a,
                headcount: a.headcount.map((x, j) =>
                  j === i ? { ...x, role: e.target.value } : x,
                ),
              })
            }
          />
          <Input
            aria-label={`Role ${i + 1} people`}
            type="number"
            value={h.count}
            disabled={!manage}
            onChange={(e) =>
              setA({
                ...a,
                headcount: a.headcount.map((x, j) =>
                  j === i ? { ...x, count: Number(e.target.value) } : x,
                ),
              })
            }
          />
          <Input
            aria-label={`Role ${i + 1} cost per person a month`}
            value={h.monthlyCostPerHead}
            disabled={!manage}
            onChange={(e) =>
              setA({
                ...a,
                headcount: a.headcount.map((x, j) =>
                  j === i ? { ...x, monthlyCostPerHead: e.target.value } : x,
                ),
              })
            }
          />
          <Input
            aria-label={`Role ${i + 1} from`}
            value={h.fromMonth}
            disabled={!manage}
            onChange={(e) =>
              setA({
                ...a,
                headcount: a.headcount.map((x, j) =>
                  j === i ? { ...x, fromMonth: e.target.value } : x,
                ),
              })
            }
          />
          <Input
            aria-label={`Role ${i + 1} until`}
            value={h.toMonth ?? ""}
            placeholder="Open"
            disabled={!manage}
            onChange={(e) =>
              setA({
                ...a,
                headcount: a.headcount.map((x, j) =>
                  j === i ? { ...x, toMonth: e.target.value || null } : x,
                ),
              })
            }
          />
        </div>
      ))}
      <h3 className="mb-1 mt-4 text-sm font-medium">Capital spending</h3>
      {a.capex.map((c, i) => (
        <div key={i} className="mb-2 grid grid-cols-4 gap-2">
          <Input
            aria-label={`Purchase ${i + 1}`}
            value={c.name}
            disabled={!manage}
            onChange={(e) =>
              setA({
                ...a,
                capex: a.capex.map((x, j) =>
                  j === i ? { ...x, name: e.target.value } : x,
                ),
              })
            }
          />
          <Input
            aria-label={`Purchase ${i + 1} amount`}
            value={c.amount}
            disabled={!manage}
            onChange={(e) =>
              setA({
                ...a,
                capex: a.capex.map((x, j) =>
                  j === i ? { ...x, amount: e.target.value } : x,
                ),
              })
            }
          />
          <Input
            aria-label={`Purchase ${i + 1} month`}
            value={c.month}
            disabled={!manage}
            onChange={(e) =>
              setA({
                ...a,
                capex: a.capex.map((x, j) =>
                  j === i ? { ...x, month: e.target.value } : x,
                ),
              })
            }
          />
          <Input
            aria-label={`Purchase ${i + 1} life in months`}
            type="number"
            value={c.usefulLifeMonths}
            disabled={!manage}
            onChange={(e) =>
              setA({
                ...a,
                capex: a.capex.map((x, j) =>
                  j === i
                    ? { ...x, usefulLifeMonths: Number(e.target.value) }
                    : x,
                ),
              })
            }
          />
        </div>
      ))}
      {manage ? (
        <>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                setA({
                  ...a,
                  opex: [
                    ...a.opex,
                    { name: "", monthly: "0", yearlyIncreasePercent: "0" },
                  ],
                })
              }
            >
              Add a cost
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                setA({
                  ...a,
                  headcount: [
                    ...a.headcount,
                    {
                      role: "",
                      count: 1,
                      monthlyCostPerHead: "0",
                      fromMonth: a.startMonth,
                      toMonth: null,
                    },
                  ],
                })
              }
            >
              Add a role
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                setA({
                  ...a,
                  capex: [
                    ...a.capex,
                    {
                      name: "",
                      amount: "0",
                      month: a.startMonth,
                      usefulLifeMonths: 36,
                    },
                  ],
                })
              }
            >
              Add a purchase
            </Button>
          </div>
          <form
            aria-label="Save as a new version"
            className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-4"
            onSubmit={(e) => {
              e.preventDefault();
              save.mutate({ scenario, note, assumptions: a });
            }}
          >
            <Field label="Scenario">
              {(x) => (
                <Select
                  {...x}
                  value={scenario}
                  onChange={(e) => setScenario(e.target.value as Scenario)}
                >
                  {Object.entries(SCENARIO_LABEL).map(([k, l]) => (
                    <option key={k} value={k}>
                      {l}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="What changed">
              {(x) => (
                <Input
                  {...x}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              )}
            </Field>
            <div className="flex items-end">
              <Button
                type="submit"
                loading={save.isPending}
                disabled={!note.trim()}
              >
                Save as a new version
              </Button>
            </div>
          </form>
          <ErrorAlert title="The version was not saved" error={save.error} />
        </>
      ) : null}
    </Card>
  );
}

function VersionsCard({
  m,
  base,
  onPick,
  cur,
}: {
  m: FinancialModel;
  base: string;
  onPick: (v: number | null) => void;
  cur: string;
}) {
  const last = m.history[m.history.length - 1]!.version;
  // Until a version is picked, compare the latest with the one before it, even after a new save.
  const [pickA, setA] = useState<number | null>(null);
  const [pickB, setB] = useState<number | null>(null);
  const a = pickA ?? Math.max(1, last - 1);
  const b = pickB ?? last;
  const cmp = useQuery({
    queryKey: ["financial-model-compare", base, a, b],
    queryFn: () => api<Comparison>(`${base}/compare?a=${a}&b=${b}`),
    enabled: a !== b,
  });
  return (
    <Card className="overflow-x-auto p-4">
      <CardHeader title="Model versions" />
      <ul className="mb-3 flex flex-col gap-1 text-sm" aria-label="Versions">
        {m.history.map((h) => (
          <li key={h.version} className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="text-accent hover:underline"
              onClick={() => onPick(h.version === last ? null : h.version)}
            >
              Version {h.version}
            </button>
            <Badge
              tone={h.version === m.version.version ? "accent" : "neutral"}
            >
              {SCENARIO_LABEL[h.scenario]}
            </Badge>
            <span className="text-fg-muted">{h.note}</span>
          </li>
        ))}
      </ul>
      {m.history.length > 1 ? (
        <>
          <div className="mb-2 grid grid-cols-2 gap-2">
            {[
              [a, setA, "Compare version"],
              [b, setB, "With version"],
            ].map(([v, set, label]) => (
              <Field key={label as string} label={label as string}>
                {(x) => (
                  <Select
                    {...x}
                    value={v as number}
                    onChange={(e) =>
                      (set as (n: number) => void)(Number(e.target.value))
                    }
                  >
                    {m.history.map((h) => (
                      <option key={h.version} value={h.version}>
                        Version {h.version}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
            ))}
          </div>
          {cmp.data ? (
            <Table aria-label="Version comparison">
              <thead>
                <tr>
                  <Th />
                  <Th numeric>Version {cmp.data.a}</Th>
                  <Th numeric>Version {cmp.data.b}</Th>
                  <Th numeric>Change</Th>
                </tr>
              </thead>
              <tbody>
                {cmp.data.rows.map((r) => (
                  <Tr key={r.metric}>
                    <Td>{METRIC_LABEL[r.metric] ?? r.metric}</Td>
                    {[r.a, r.b, r.change].map((v, i) => (
                      <Td key={i} numeric>
                        {r.metric === "endingHeadcount" ? (
                          v
                        ) : (
                          <Money value={v} currency={cur} />
                        )}
                      </Td>
                    ))}
                  </Tr>
                ))}
              </tbody>
            </Table>
          ) : null}
        </>
      ) : null}
    </Card>
  );
}

function SensitivityCard({
  base,
  version,
  cur,
}: {
  base: string;
  version: number;
  cur: string;
}) {
  const [step, setStep] = useState(10);
  const q = useQuery({
    queryKey: ["financial-model-sensitivity", base, version, step],
    queryFn: () =>
      api<Sensitivity>(`${base}/sensitivity?version=${version}&step=${step}`),
  });
  return (
    <Card className="overflow-x-auto p-4">
      <CardHeader
        title="Sensitivity"
        actions={
          <Select
            aria-label="Change each driver by"
            value={step}
            onChange={(e) => setStep(Number(e.target.value))}
          >
            {[5, 10, 20, 30].map((s) => (
              <option key={s} value={s}>
                ±{s}%
              </option>
            ))}
          </Select>
        }
      />
      {q.data ? (
        <Table aria-label="Sensitivity">
          <thead>
            <tr>
              <Th>Driver</Th>
              <Th numeric>Net income if lower</Th>
              <Th numeric>Net income if higher</Th>
              <Th numeric>Ending cash swing</Th>
            </tr>
          </thead>
          <tbody>
            {q.data.rows.map((r) => (
              <Tr key={r.driver}>
                <Td>{DRIVER_LABEL[r.driver] ?? r.driver}</Td>
                <Td numeric>
                  <Money value={r.low.netIncome} currency={cur} />
                </Td>
                <Td numeric>
                  <Money value={r.high.netIncome} currency={cur} />
                </Td>
                <Td numeric>
                  <Money value={r.endingCashSwing} currency={cur} />
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      ) : null}
      <ErrorAlert title="Could not work out the sensitivity" error={q.error} />
      <p className="mt-2 text-xs text-fg-faint">
        Each driver is moved on its own, the rest held, over the whole period;
        the biggest effect is first.
      </p>
    </Card>
  );
}
