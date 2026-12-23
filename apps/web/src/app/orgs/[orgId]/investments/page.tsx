"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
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
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ErrorAlert } from "@/components/budgets/error-alert";
import { Money } from "@/components/money";
import { PageHeader } from "@/components/shell";
import { api } from "@/lib/api";
import { date } from "@/lib/format";
import {
  INVESTMENT_KINDS,
  type InvestmentAccounts,
  type InvestmentDetail,
  type InvestmentKind,
  type InvestmentList,
} from "@/lib/investments";
import { useOrg } from "@/lib/org";

export default function InvestmentsPage() {
  const { org, orgId } = useOrg();
  const q = useQuery({
    queryKey: ["investments", orgId],
    queryFn: () => api<InvestmentList>(`/v1/orgs/${orgId}/investments`),
  });
  const [adding, setAdding] = useState(false);
  if (!org) return null;
  const cur = org.functionalCurrency;
  const r = q.data;
  const p = r?.portfolio;
  return (
    <>
      <PageHeader
        title="Investments"
        description="Mutual funds, shares, bonds, treasury bills and other investments at cost, with income received, gains on sale and their value at the prices you record. Fixed deposits are counted in the portfolio. Talk2Tax records trades; it never buys or sells."
        actions={
          <>
            <Link href={`/orgs/${orgId}/deposits`}>
              <Button variant="secondary">Fixed deposits</Button>
            </Link>
            {r?.can.manage ? (
              <Button onClick={() => setAdding((a) => !a)}>
                {adding ? "Close" : "Add investment"}
              </Button>
            ) : null}
          </>
        }
      />
      <ErrorAlert title="Could not load investments" error={q.error} />
      {adding ? <NewInvestment orgId={orgId} /> : null}
      {r && p ? (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
            <Stat
              label="Portfolio value"
              value={<Money value={p.value} currency={cur} />}
              tone="accent"
              sub={
                p.unpriced
                  ? `${p.unpriced} at cost: no price recorded`
                  : `On ${date(r.asOf)}`
              }
            />
            <Stat
              label="Gain not yet realised"
              value={<Money value={p.gain} currency={cur} signed />}
              tone={Number(p.gain) < 0 ? "negative" : "positive"}
              sub={
                <>
                  At cost <Money value={p.cost} currency={cur} />
                </>
              }
            />
            <Stat
              label="Income in 12 months"
              value={<Money value={p.income12m} currency={cur} />}
              tone="violet"
              sub={
                p.incomeYield === null
                  ? "Dividends and interest received"
                  : `${p.incomeYield}% of cost; deposits not counted`
              }
            />
            <Stat
              label="Gains on sale in 12 months"
              value={<Money value={r.realised12m} currency={cur} signed />}
              sub="Posted to the gain or loss account"
            />
          </div>
          <Card className="mb-4 overflow-x-auto">
            <div className="p-4 pb-0">
              <CardHeader
                title="Holdings"
                description="Units held, cost at weighted average, the latest price you recorded and what it is worth."
              />
            </div>
            {r.items.length ? (
              <Table aria-label="Holdings">
                <thead>
                  <tr>
                    <Th>Investment</Th>
                    <Th numeric>Units</Th>
                    <Th numeric>Cost</Th>
                    <Th numeric>Price</Th>
                    <Th numeric>Value</Th>
                    <Th numeric>Not yet realised</Th>
                    <Th numeric>Income, 12 months</Th>
                    <Th />
                  </tr>
                </thead>
                <tbody>
                  {r.items.map((i) => (
                    <Tr key={i.id}>
                      <Td>
                        <Link
                          className="text-accent hover:underline"
                          href={`/orgs/${orgId}/investments/${i.id}`}
                        >
                          {i.name}
                        </Link>
                        <span className="block text-xs text-fg-faint">
                          {i.number} · {i.kindLabel} · {i.issuer}
                          {i.maturityDate
                            ? ` · matures ${date(i.maturityDate)}`
                            : ""}
                        </span>
                      </Td>
                      <Td numeric className="num">
                        {i.position.units}
                      </Td>
                      <Td numeric>
                        <Money value={i.position.cost} currency={cur} />
                      </Td>
                      <Td numeric className="num">
                        {i.position.price ? (
                          <>
                            {i.position.price.price}
                            <span className="block whitespace-nowrap text-xs text-fg-faint">
                              {date(i.position.price.date)}
                            </span>
                          </>
                        ) : (
                          <span className="text-fg-faint">—</span>
                        )}
                      </Td>
                      <Td numeric>
                        {i.position.marketValue === null ? (
                          "—"
                        ) : (
                          <Money
                            value={i.position.marketValue}
                            currency={cur}
                          />
                        )}
                      </Td>
                      <Td numeric>
                        {i.position.unrealised === null ? (
                          "—"
                        ) : (
                          <Money
                            value={i.position.unrealised}
                            currency={cur}
                            signed
                          />
                        )}
                      </Td>
                      <Td numeric>
                        <Money value={i.income12m} currency={cur} />
                      </Td>
                      <Td>
                        {i.flags.map((f) => (
                          <Badge
                            key={f.kind}
                            tone={
                              f.severity === "WARNING" ? "warning" : "neutral"
                            }
                          >
                            {f.detail}
                          </Badge>
                        ))}
                        {!i.held ? <Badge tone="neutral">Sold</Badge> : null}
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            ) : (
              <EmptyState title="No investments yet">
                Add an investment, then record its purchases, income, sales and
                prices.
              </EmptyState>
            )}
          </Card>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
            <Card className="overflow-x-auto">
              <div className="p-4 pb-0">
                <CardHeader
                  title="By kind"
                  description="Share of the portfolio value, fixed deposits included."
                />
              </div>
              <Table aria-label="Portfolio by kind">
                <thead>
                  <tr>
                    <Th>Kind</Th>
                    <Th numeric>Value</Th>
                    <Th numeric>Share</Th>
                  </tr>
                </thead>
                <tbody>
                  {p.byKind.map((k) => (
                    <Tr key={k.key}>
                      <Td>
                        {INVESTMENT_KINDS[k.key as InvestmentKind] ?? k.key}
                      </Td>
                      <Td numeric>
                        <Money value={k.value} currency={cur} />
                      </Td>
                      <Td numeric>{k.share}%</Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            </Card>
            <Card className="overflow-x-auto">
              <div className="p-4 pb-0">
                <CardHeader
                  title="By issuer"
                  description="Banks, fund houses and issuers holding more than a quarter of the portfolio are marked."
                />
              </div>
              <Table aria-label="Portfolio by issuer">
                <thead>
                  <tr>
                    <Th>Issuer</Th>
                    <Th numeric>Value</Th>
                    <Th numeric>Share</Th>
                  </tr>
                </thead>
                <tbody>
                  {p.byIssuer.map((k) => (
                    <Tr key={k.key}>
                      <Td>
                        {k.key}{" "}
                        {k.concentrated ? (
                          <Badge tone="warning">Concentrated</Badge>
                        ) : null}
                      </Td>
                      <Td numeric>
                        <Money value={k.value} currency={cur} />
                      </Td>
                      <Td numeric>{k.share}%</Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            </Card>
            <Card className="overflow-x-auto">
              <div className="p-4 pb-0">
                <CardHeader
                  title="Maturity ladder"
                  description="When bonds, bills and deposits fall due. Shares and most funds have no maturity."
                />
              </div>
              <Table aria-label="Maturity ladder">
                <thead>
                  <tr>
                    <Th>Falls due</Th>
                    <Th numeric>Value</Th>
                    <Th numeric>Holdings</Th>
                  </tr>
                </thead>
                <tbody>
                  {p.ladder.map((l) => (
                    <Tr key={l.key}>
                      <Td>{l.label}</Td>
                      <Td numeric>
                        <Money value={l.value} currency={cur} />
                      </Td>
                      <Td numeric>{l.count}</Td>
                    </Tr>
                  ))}
                  <Tr>
                    <Td>No maturity</Td>
                    <Td numeric>
                      <Money value={p.noMaturity} currency={cur} />
                    </Td>
                    <Td />
                  </Tr>
                </tbody>
              </Table>
            </Card>
          </div>
          <p className="mt-4 text-sm text-fg-muted">{r.note}</p>
        </>
      ) : null}
    </>
  );
}

function NewInvestment({ orgId }: { orgId: string }) {
  const router = useRouter();
  const qc = useQueryClient();
  const accounts = useQuery({
    queryKey: ["investment-accounts", orgId],
    queryFn: () =>
      api<InvestmentAccounts>(`/v1/orgs/${orgId}/investments/accounts`),
  });
  const [f, setF] = useState({
    name: "",
    kind: "MUTUAL_FUND" as InvestmentKind,
    issuer: "",
    identifier: "",
    maturityDate: "",
    couponRate: "",
    investmentAccountId: "",
    bankAccountId: "",
    incomeAccountId: "",
    gainAccountId: "",
  });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) =>
    setF((x) => ({ ...x, [k]: e.target.value }));
  const a = accounts.data;
  const first = (
    v: string,
    list?: { id: string; name: string }[],
    prefer?: RegExp,
  ) => v || list?.find((x) => prefer?.test(x.name))?.id || list?.[0]?.id || "";
  const ids = {
    investmentAccountId: first(
      f.investmentAccountId,
      a?.investment,
      /investment/i,
    ),
    bankAccountId: first(f.bankAccountId, a?.bank),
    incomeAccountId: first(
      f.incomeAccountId,
      a?.income,
      /interest|dividend|other/i,
    ),
    gainAccountId: first(f.gainAccountId, a?.gain, /gain/i),
  };
  const save = useMutation({
    mutationFn: () =>
      api<InvestmentDetail>(`/v1/orgs/${orgId}/investments`, {
        method: "POST",
        body: {
          name: f.name,
          kind: f.kind,
          issuer: f.issuer,
          identifier: f.identifier || null,
          maturityDate: f.maturityDate || null,
          couponRate: f.couponRate || null,
          ...ids,
        },
      }),
    onSuccess: async (d) => {
      await qc.invalidateQueries({ queryKey: ["investments", orgId] });
      router.push(`/orgs/${orgId}/investments/${d.id}`);
    },
  });
  const choose =
    (
      k: keyof typeof ids,
      list?: { id: string; code: string; name: string }[],
    ) =>
    (p: object) => (
      <Select {...p} value={ids[k]} onChange={set(k)}>
        {list?.map((x) => (
          <option key={x.id} value={x.id}>
            {x.code} {x.name}
          </option>
        ))}
      </Select>
    );
  return (
    <Card className="mb-4 p-4">
      <CardHeader
        title="New investment"
        description="What it is and the accounts its trades post to. Nothing is posted until you record a purchase."
      />
      <form
        className="mt-3 space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <Field label="Name">
            {(p) => (
              <Input
                {...p}
                value={f.name}
                onChange={set("name")}
                maxLength={120}
                required
              />
            )}
          </Field>
          <Field label="Kind">
            {(p) => (
              <Select {...p} value={f.kind} onChange={set("kind")}>
                {Object.entries(INVESTMENT_KINDS)
                  .filter(([k]) => k !== "FIXED_DEPOSIT")
                  .map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
              </Select>
            )}
          </Field>
          <Field label="Issuer or fund house">
            {(p) => (
              <Input
                {...p}
                value={f.issuer}
                onChange={set("issuer")}
                maxLength={120}
                required
              />
            )}
          </Field>
          <Field label="ISIN, scheme code or ticker (optional)">
            {(p) => (
              <Input
                {...p}
                value={f.identifier}
                onChange={set("identifier")}
                maxLength={40}
              />
            )}
          </Field>
          <Field label="Maturity date (optional)">
            {(p) => (
              <Input
                {...p}
                type="date"
                value={f.maturityDate}
                onChange={set("maturityDate")}
              />
            )}
          </Field>
          <Field label="Coupon rate, % a year (optional)">
            {(p) => (
              <Input
                {...p}
                inputMode="decimal"
                value={f.couponRate}
                onChange={set("couponRate")}
              />
            )}
          </Field>
          <Field
            label="Investment account"
            hint="Other current or non-current asset"
          >
            {choose("investmentAccountId", a?.investment)}
          </Field>
          <Field label="Bank account">{choose("bankAccountId", a?.bank)}</Field>
          <Field label="Income account" hint="Dividends and interest">
            {choose("incomeAccountId", a?.income)}
          </Field>
          <Field label="Gain or loss on sale account">
            {choose("gainAccountId", a?.gain)}
          </Field>
        </div>
        <ErrorAlert title="Not added" error={save.error} />
        <Button type="submit" loading={save.isPending}>
          Save investment
        </Button>
      </form>
    </Card>
  );
}
