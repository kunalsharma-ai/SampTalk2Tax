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
import { api } from "@/lib/api";
import { date, today } from "@/lib/format";
import {
  type JobAccounts,
  RESEARCH_COST_LABEL,
  type ResearchQuoteInput,
  type ResearchStudy,
} from "@/lib/job-costing";
import { useContacts, useOrg } from "@/lib/org";

const EMPTY: ResearchQuoteInput = {
  completes: "",
  incidencePercent: "",
  lengthMinutes: "",
  suppliers: [{ vendorId: "", completes: "", costPerComplete: "" }],
  incentivePerComplete: "0",
  programming: "0",
  dataProcessing: "0",
  otherCosts: "0",
  managementPercent: "10",
  marginPercent: "35",
};

const addDays = (iso: string, n: number) =>
  new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000)
    .toISOString()
    .slice(0, 10);

/** One research study: quotation, fieldwork, cost per complete, suppliers, margin and currency (PROJ-020 to PROJ-031). */
export default function ResearchStudyPage() {
  const { org, orgId } = useOrg();
  const { sheetId } = useParams<{ sheetId: string }>();
  const base = `/v1/orgs/${orgId}/job-costing/sheets/${sheetId}/research`;
  const key = ["research-study", orgId, sheetId];
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: key,
    queryFn: () => api<ResearchStudy>(base),
  });
  const set = (r: ResearchStudy) => {
    qc.setQueryData(key, r);
    void qc.invalidateQueries({ queryKey: ["job-cost-sheet", orgId, sheetId] });
  };
  if (!org) return null;
  const cur = org.functionalCurrency;
  const r = q.data;
  const open = r?.status === "OPEN";
  return (
    <>
      <PageHeader
        title={
          r
            ? `${r.project.code} ${r.project.name}: research study`
            : "Research study"
        }
        description="The study's quotation built from its sample, incentives, programming and data processing; fieldwork as interviews and completes; the cost per interview and per complete against the quote; sample suppliers against their budgets; and the currency the study is exposed to."
        actions={
          <>
            <Link href={`/orgs/${orgId}/job-costing/${sheetId}`}>
              <Button variant="secondary">Cost sheet</Button>
            </Link>
            <Link href={`/orgs/${orgId}/job-costing/research`}>
              <Button variant="secondary">All studies</Button>
            </Link>
          </>
        }
      />
      <ErrorAlert title="Could not load the study" error={q.error} />
      {r ? (
        <>
          {!r.template.applied ? (
            <div className="mb-4">
              <Alert
                tone="warning"
                title="The market research template is not applied"
              >
                Costs cannot be read by research type until it is.{" "}
                <Link
                  className="text-accent hover:underline"
                  href={`/orgs/${orgId}/job-costing/research`}
                >
                  Apply it
                </Link>
              </Alert>
            </div>
          ) : null}
          {r.quote ? (
            <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
              <Stat
                label="Quoted price"
                value={<Money value={r.quote.price} currency={cur} />}
                sub={
                  <>
                    Per complete{" "}
                    <Money value={r.quote.pricePerComplete} currency={cur} />
                  </>
                }
              />
              <Stat
                label="Completes"
                value={`${r.fieldwork.completes} of ${r.quoteInput!.completes}`}
                sub={`${r.fieldwork.interviews} interviews`}
              />
              <Stat
                label="Cost per complete"
                value={
                  r.actuals.costPerComplete ? (
                    <Money value={r.actuals.costPerComplete} currency={cur} />
                  ) : (
                    "No completes yet"
                  )
                }
                sub={
                  <>
                    Quoted{" "}
                    <Money value={r.quote.costPerComplete} currency={cur} />
                  </>
                }
              />
              <Stat
                label="Cost per interview"
                value={
                  r.actuals.costPerInterview ? (
                    <Money value={r.actuals.costPerInterview} currency={cur} />
                  ) : (
                    "No interviews yet"
                  )
                }
                sub={
                  r.actuals.marginPercent
                    ? `Margin so far ${r.actuals.marginPercent}% (quoted ${r.actuals.quotedMarginPercent}%)`
                    : undefined
                }
              />
            </div>
          ) : null}
          <Quote r={r} base={base} orgId={orgId} cur={cur} onDone={set} />
          {r.quote ? (
            <>
              <Fieldwork r={r} base={base} onDone={set} open={open} />
              <Actuals r={r} cur={cur} />
              <Suppliers r={r} cur={cur} orgId={orgId} />
              <Exposure r={r} cur={cur} />
            </>
          ) : null}
        </>
      ) : null}
    </>
  );
}

type Props = {
  r: ResearchStudy;
  base: string;
  orgId: string;
  cur: string;
  onDone: (r: ResearchStudy) => void;
};

function Quote({ r, base, orgId, cur, onDone }: Props) {
  const vendors = useContacts("vendor");
  const [f, setF] = useState<ResearchQuoteInput>(r.quoteInput ?? EMPTY);
  const [revenueId, setRevenueId] = useState("");
  const accounts = useQuery({
    queryKey: ["job-costing-accounts", orgId],
    queryFn: () => api<JobAccounts>(`/v1/orgs/${orgId}/job-costing/accounts`),
  });
  const revenue =
    revenueId ||
    (
      accounts.data?.revenue.find((a) => /service/i.test(a.name)) ??
      accounts.data?.revenue[0]
    )?.id ||
    "";
  const save = useMutation({
    mutationFn: () =>
      api<ResearchStudy>(`${base}/quote`, { method: "PUT", body: f }),
    onSuccess: onDone,
  });
  const quotation = useMutation({
    mutationFn: () =>
      api<{ quotationId: string; research: ResearchStudy }>(
        `${base}/quotation`,
        {
          method: "POST",
          body: {
            date: today(),
            validUntil: addDays(today(), 30),
            accountId: revenue,
          },
        },
      ),
    onSuccess: (x) => onDone(x.research),
  });
  const edit = r.can.manage && r.status === "OPEN";
  const field = (
    k: Exclude<keyof ResearchQuoteInput, "suppliers">,
    label: string,
    hint?: string,
  ) => (
    <Field label={label} hint={hint}>
      {(p) => (
        <Input
          {...p}
          inputMode="decimal"
          value={f[k]}
          disabled={!edit}
          onChange={(e) => setF((x) => ({ ...x, [k]: e.target.value }))}
          required
        />
      )}
    </Field>
  );
  const setSupplier = (
    i: number,
    k: "vendorId" | "completes" | "costPerComplete",
    v: string,
  ) =>
    setF((x) => ({
      ...x,
      suppliers: x.suppliers.map((s, j) => (j === i ? { ...s, [k]: v } : s)),
    }));
  return (
    <Card className="mb-4 p-4">
      <CardHeader title="Research quotation" />
      <form
        aria-label="Research quotation"
        className="mt-3 flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {field("completes", "Completes")}
          {field(
            "incidencePercent",
            "Incidence (%)",
            "Share of people screened who qualify",
          )}
          {field("lengthMinutes", "Interview length (minutes)")}
        </div>
        <div className="flex flex-col gap-2">
          <span className="text-sm font-semibold text-fg">
            Sample suppliers
          </span>
          {f.suppliers.map((s, i) => (
            <div
              key={i}
              className="grid grid-cols-1 items-end gap-3 md:grid-cols-4"
            >
              <Field label={`Supplier ${i + 1}`}>
                {(p) => (
                  <Select
                    {...p}
                    value={s.vendorId}
                    disabled={!edit}
                    onChange={(e) => setSupplier(i, "vendorId", e.target.value)}
                    required
                  >
                    <option value="">Choose a vendor</option>
                    {(vendors.data ?? []).map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <Field label={`Supplier ${i + 1} completes`}>
                {(p) => (
                  <Input
                    {...p}
                    inputMode="numeric"
                    value={s.completes}
                    disabled={!edit}
                    onChange={(e) =>
                      setSupplier(i, "completes", e.target.value)
                    }
                    required
                  />
                )}
              </Field>
              <Field label={`Supplier ${i + 1} cost per complete (${cur})`}>
                {(p) => (
                  <Input
                    {...p}
                    inputMode="decimal"
                    value={s.costPerComplete}
                    disabled={!edit}
                    onChange={(e) =>
                      setSupplier(i, "costPerComplete", e.target.value)
                    }
                    required
                  />
                )}
              </Field>
              {edit && f.suppliers.length > 1 ? (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() =>
                    setF((x) => ({
                      ...x,
                      suppliers: x.suppliers.filter((_, j) => j !== i),
                    }))
                  }
                >
                  Remove supplier {i + 1}
                </Button>
              ) : null}
            </div>
          ))}
          {edit ? (
            <div>
              <Button
                type="button"
                variant="ghost"
                onClick={() =>
                  setF((x) => ({
                    ...x,
                    suppliers: [
                      ...x.suppliers,
                      { vendorId: "", completes: "", costPerComplete: "" },
                    ],
                  }))
                }
              >
                Add a supplier
              </Button>
            </div>
          ) : null}
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {field("incentivePerComplete", `Incentive per complete (${cur})`)}
          {field("programming", `Survey programming (${cur})`)}
          {field("dataProcessing", `Data processing (${cur})`)}
          {field("otherCosts", `Other costs (${cur})`)}
          {field(
            "managementPercent",
            "Project management (%)",
            "Of the direct costs",
          )}
          {field("marginPercent", "Target margin (%)", "Of the price")}
        </div>
        {edit ? (
          <div>
            <Button type="submit" loading={save.isPending}>
              Save the quotation
            </Button>
          </div>
        ) : null}
        <ErrorAlert title="Not saved" error={save.error} />
      </form>
      {r.quote ? (
        <div className="mt-4 overflow-x-auto">
          <Table aria-label="Quoted costs">
            <thead>
              <tr>
                <Th>Cost</Th>
                <Th numeric>Quoted</Th>
              </tr>
            </thead>
            <tbody>
              {(
                [
                  "SAMPLE",
                  "INCENTIVES",
                  "PROGRAMMING",
                  "DATA_PROCESSING",
                  "OTHER",
                  "MANAGEMENT",
                ] as const
              ).map((k) => (
                <Tr key={k}>
                  <Td>{RESEARCH_COST_LABEL[k]}</Td>
                  <Td numeric>
                    <Money value={r.quote!.costs[k]} currency={cur} />
                  </Td>
                </Tr>
              ))}
              <Tr>
                <Td className="font-semibold">Total cost</Td>
                <Td numeric>
                  <Money value={r.quote.totalCost} currency={cur} />
                </Td>
              </Tr>
              <Tr>
                <Td className="font-semibold">Price at the target margin</Td>
                <Td numeric>
                  <Money value={r.quote.price} currency={cur} />
                </Td>
              </Tr>
            </tbody>
          </Table>
          <p className="mt-2 text-sm text-fg-muted">
            About {r.quote.interviewsNeeded} people to screen at this incidence.
            Sample averages{" "}
            <Money value={r.quote.blendedSampleCost} currency={cur} /> a
            complete.
          </p>
          <div className="mt-3 flex flex-wrap items-end gap-3">
            {r.quotationId ? (
              <Link
                className="text-sm text-accent hover:underline"
                href={`/orgs/${orgId}/sales/quotes/${r.quotationId}`}
              >
                Open the client quotation
              </Link>
            ) : null}
            {r.can.manage && r.customerSet ? (
              <>
                <div className="min-w-56">
                  <Field label="Revenue account">
                    {(p) => (
                      <Select
                        {...p}
                        value={revenue}
                        onChange={(e) => setRevenueId(e.target.value)}
                      >
                        {(accounts.data?.revenue ?? []).map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.code} {a.name}
                          </option>
                        ))}
                      </Select>
                    )}
                  </Field>
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  loading={quotation.isPending}
                  onClick={() => quotation.mutate()}
                >
                  {r.quotationId
                    ? "Draft another client quotation"
                    : "Draft the client quotation"}
                </Button>
              </>
            ) : null}
          </div>
          <ErrorAlert title="Quotation not drafted" error={quotation.error} />
        </div>
      ) : null}
    </Card>
  );
}

function Fieldwork({
  r,
  base,
  onDone,
  open,
}: {
  r: ResearchStudy;
  base: string;
  onDone: (r: ResearchStudy) => void;
  open: boolean;
}) {
  const [f, setF] = useState({
    date: today(),
    vendorId: "",
    interviews: "",
    completes: "",
    note: "",
  });
  const m = useMutation({
    mutationFn: () =>
      api<ResearchStudy>(`${base}/fieldwork`, {
        method: "POST",
        body: { ...f, vendorId: f.vendorId || null, note: f.note || null },
      }),
    onSuccess: (x) => {
      onDone(x);
      setF((y) => ({ ...y, interviews: "", completes: "", note: "" }));
    },
  });
  const suppliers = r.suppliers.filter((s) => s.vendor.name);
  return (
    <Card className="mb-4 overflow-x-auto p-4">
      <CardHeader title="Fieldwork" />
      {r.can.manage && open ? (
        <form
          aria-label="Record fieldwork"
          className="mt-3 grid grid-cols-1 items-end gap-3 md:grid-cols-6"
          onSubmit={(e) => {
            e.preventDefault();
            m.mutate();
          }}
        >
          <Field label="Date">
            {(p) => (
              <Input
                {...p}
                type="date"
                value={f.date}
                max={today()}
                onChange={(e) => setF((x) => ({ ...x, date: e.target.value }))}
                required
              />
            )}
          </Field>
          <Field label="From supplier">
            {(p) => (
              <Select
                {...p}
                value={f.vendorId}
                onChange={(e) =>
                  setF((x) => ({ ...x, vendorId: e.target.value }))
                }
              >
                <option value="">Own fieldwork</option>
                {suppliers.map((s) => (
                  <option key={s.vendor.id} value={s.vendor.id}>
                    {s.vendor.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Interviews">
            {(p) => (
              <Input
                {...p}
                inputMode="numeric"
                value={f.interviews}
                onChange={(e) =>
                  setF((x) => ({ ...x, interviews: e.target.value }))
                }
                required
              />
            )}
          </Field>
          <Field label="Completes">
            {(p) => (
              <Input
                {...p}
                inputMode="numeric"
                value={f.completes}
                onChange={(e) =>
                  setF((x) => ({ ...x, completes: e.target.value }))
                }
                required
              />
            )}
          </Field>
          <Field label="Note">
            {(p) => (
              <Input
                {...p}
                value={f.note}
                maxLength={200}
                onChange={(e) => setF((x) => ({ ...x, note: e.target.value }))}
              />
            )}
          </Field>
          <Button type="submit" loading={m.isPending}>
            Record fieldwork
          </Button>
          <div className="md:col-span-6">
            <ErrorAlert title="Not recorded" error={m.error} />
          </div>
        </form>
      ) : null}
      {r.fieldwork.entries.length ? (
        <Table aria-label="Fieldwork">
          <thead>
            <tr>
              <Th>Date</Th>
              <Th>Supplier</Th>
              <Th numeric>Interviews</Th>
              <Th numeric>Completes</Th>
              <Th>Note</Th>
            </tr>
          </thead>
          <tbody>
            {r.fieldwork.entries.map((e) => (
              <Tr key={e.id}>
                <Td className="whitespace-nowrap">{date(e.date)}</Td>
                <Td>{e.vendor?.name ?? "Own fieldwork"}</Td>
                <Td numeric className="num">
                  {e.interviews}
                </Td>
                <Td numeric className="num">
                  {e.completes}
                </Td>
                <Td>{e.note ?? ""}</Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      ) : (
        <EmptyState title="No fieldwork yet">
          Record interviews and completes as they come in from each supplier.
        </EmptyState>
      )}
    </Card>
  );
}

function Actuals({ r, cur }: { r: ResearchStudy; cur: string }) {
  return (
    <Card className="mb-4 overflow-x-auto p-4">
      <CardHeader title="Cost against the quote" />
      <Table aria-label="Cost against the quote">
        <thead>
          <tr>
            <Th>Cost</Th>
            <Th numeric>Quoted</Th>
            <Th numeric>Actual</Th>
            <Th numeric>Difference</Th>
          </tr>
        </thead>
        <tbody>
          {r.actuals.lines.map((l) => (
            <Tr key={l.costType}>
              <Td>{RESEARCH_COST_LABEL[l.costType]}</Td>
              <Td numeric>
                {l.quoted ? <Money value={l.quoted} currency={cur} /> : ""}
              </Td>
              <Td numeric>
                <Money value={l.actual} currency={cur} />
              </Td>
              <Td numeric>
                {l.variance ? <Money value={l.variance} currency={cur} /> : ""}
              </Td>
            </Tr>
          ))}
          <Tr>
            <Td className="font-semibold">Total</Td>
            <Td numeric>
              {r.quote ? (
                <Money value={r.quote.totalCost} currency={cur} />
              ) : (
                ""
              )}
            </Td>
            <Td numeric>
              <Money value={r.actuals.totalCost} currency={cur} />
            </Td>
            <Td />
          </Tr>
        </tbody>
      </Table>
      <p className="mt-2 text-sm text-fg-muted">
        Revenue so far <Money value={r.actuals.revenue} currency={cur} />,
        margin <Money value={r.actuals.margin} currency={cur} />
        {r.actuals.completesLeft
          ? `; ${r.actuals.completesLeft} completes still to deliver`
          : ""}
        .
      </p>
    </Card>
  );
}

function Suppliers({
  r,
  cur,
  orgId,
}: {
  r: ResearchStudy;
  cur: string;
  orgId: string;
}) {
  return (
    <Card className="mb-4 overflow-x-auto p-4">
      <CardHeader title="Sample suppliers" />
      <Table aria-label="Sample suppliers">
        <thead>
          <tr>
            <Th>Supplier</Th>
            <Th numeric>Completes</Th>
            <Th numeric>Budget</Th>
            <Th numeric>Billed</Th>
            <Th numeric>Paid</Th>
            <Th numeric>Outstanding</Th>
            <Th numeric>Budget left</Th>
          </tr>
        </thead>
        <tbody>
          {r.suppliers.map((s) => (
            <Tr key={s.vendor.id}>
              <Td>
                <Link
                  className="text-accent hover:underline"
                  href={`/orgs/${orgId}/purchases/vendors/${s.vendor.id}`}
                >
                  {s.vendor.name}
                </Link>{" "}
                {s.over ? <Badge tone="warning">Over budget</Badge> : null}
              </Td>
              <Td numeric className="num">
                {s.completes} of {s.plannedCompletes}
              </Td>
              <Td numeric>
                <Money value={s.budget} currency={cur} />
                <span className="block text-xs text-fg-faint">
                  at <Money value={s.costPerComplete} currency={cur} />
                </span>
              </Td>
              <Td numeric>
                <Money value={s.billed} currency={cur} />
                {s.toBill.startsWith("-") || s.toBill === "0.00" ? null : (
                  <span className="block text-xs text-fg-faint">
                    <Money value={s.toBill} currency={cur} /> delivered, not
                    billed
                  </span>
                )}
              </Td>
              <Td numeric>
                <Money value={s.paid} currency={cur} />
              </Td>
              <Td numeric>
                <Money value={s.outstanding} currency={cur} />
              </Td>
              <Td numeric>
                <Money value={s.remaining} currency={cur} />
              </Td>
            </Tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}

function Exposure({ r, cur }: { r: ResearchStudy; cur: string }) {
  return (
    <Card className="mb-4 overflow-x-auto p-4">
      <CardHeader title="Currency exposure" />
      {r.exposure.length ? (
        <Table aria-label="Currency exposure">
          <thead>
            <tr>
              <Th>Currency</Th>
              <Th numeric>To receive</Th>
              <Th numeric>To pay</Th>
              <Th numeric>Booked at</Th>
              <Th numeric>At the latest rate</Th>
              <Th numeric>Gain or loss</Th>
            </tr>
          </thead>
          <tbody>
            {r.exposure.map((e) => (
              <Tr key={e.currency}>
                <Td>{e.currency}</Td>
                <Td numeric>
                  <Money value={e.receivable} currency={e.currency} />
                </Td>
                <Td numeric>
                  <Money value={e.payable} currency={e.currency} />
                </Td>
                <Td numeric>
                  <Money value={e.booked} currency={cur} />
                </Td>
                <Td numeric>
                  {e.current ? (
                    <Money value={e.current} currency={cur} />
                  ) : (
                    "No rate"
                  )}
                  {e.currentRate ? (
                    <span className="block text-xs text-fg-faint">
                      at {e.currentRate}
                    </span>
                  ) : null}
                </Td>
                <Td numeric>
                  {e.unrealised ? (
                    <Money value={e.unrealised} currency={cur} />
                  ) : (
                    ""
                  )}
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      ) : (
        <p className="mt-2 text-sm text-fg-muted">
          Nothing open in a foreign currency on this study.
        </p>
      )}
    </Card>
  );
}
