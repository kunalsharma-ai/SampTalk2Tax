'use client';
import { breakEven, CalculatorError, emiCalculator, marginMarkup, minorUnits, taxSplit } from '@talk2tax/accounting-engine';
import { Alert, Button, Card, CardHeader, Field, Input, Select, Table, Td, Th, Tr } from '@talk2tax/ui';
import Link from 'next/link';
import { useState } from 'react';
import { Money } from '@/components/money';
import { PageHeader } from '@/components/shell';
import { useOrg } from '@/lib/org';

/** Runs a calculator and turns its refusal into a message; other errors still surface. */
function attempt<T>(f: () => T): { value: T | null; error: string | null } {
  try {
    return { value: f(), error: null };
  } catch (e) {
    if (e instanceof CalculatorError) return { value: null, error: e.message };
    throw e;
  }
}

/** Planning → Financial calculators (DS-010): loan instalments, tax on a price, margin and markup, break-even. */
export default function CalculatorsPage() {
  const { org, orgId } = useOrg();
  if (!org) return null;
  const c = org.functionalCurrency;
  const scale = minorUnits(c);
  return (
    <>
      <PageHeader title="Financial calculators" description="Quick sums with exact decimals, rounded the way an invoice or a bank rounds them. Nothing here changes the books." />
      <div className="grid gap-6 xl:grid-cols-2">
        <LoanCalc currency={c} scale={scale} orgId={orgId} />
        <TaxCalc currency={c} scale={scale} />
        <MarginCalc currency={c} scale={scale} />
        <BreakEvenCalc currency={c} scale={scale} />
      </div>
    </>
  );
}

function Result({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-sm" aria-live="polite">
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-fg-muted">{k}</dt>
          <dd className="text-right font-mono tabular-nums">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function LoanCalc({ currency, scale, orgId }: { currency: string; scale: number; orgId: string }) {
  const [f, setF] = useState({ principal: '1000000', rate: '9', months: '60' });
  const [all, setAll] = useState(false);
  const r = attempt(() => emiCalculator({ principal: f.principal, annualRate: f.rate, months: Number(f.months), scale }));
  const rows = r.value ? (all ? r.value.rows : r.value.rows.slice(0, 12)) : [];
  return (
    <Card role="region" aria-label="Loan instalments (EMI)">
      <CardHeader title="Loan instalments (EMI)" description="Equal monthly instalments, with each month's interest and what is left to pay." />
      <div className="p-5">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Loan amount">{(p) => <Input {...p} inputMode="decimal" value={f.principal} onChange={(e) => setF({ ...f, principal: e.target.value })} />}</Field>
          <Field label="Interest rate (% a year)">{(p) => <Input {...p} inputMode="decimal" value={f.rate} onChange={(e) => setF({ ...f, rate: e.target.value })} />}</Field>
          <Field label="Term (months)">{(p) => <Input {...p} inputMode="numeric" value={f.months} onChange={(e) => setF({ ...f, months: e.target.value })} />}</Field>
        </div>
        {r.error ? (
          <div className="mt-4">
            <Alert tone="warning" title="Check the figures">
              {r.error}
            </Alert>
          </div>
        ) : r.value ? (
          <>
            <Result
              rows={[
                ['Monthly instalment', <Money key="i" value={r.value.instalment} currency={currency} />],
                ['Total interest', <Money key="t" value={r.value.totalInterest} currency={currency} />],
                ['Total paid', <Money key="p" value={r.value.totalPaid} currency={currency} />],
              ]}
            />
            <Table aria-label="Repayment schedule" className="mt-4">
              <thead>
                <Tr>
                  <Th numeric>Month</Th>
                  <Th numeric>Instalment</Th>
                  <Th numeric>Interest</Th>
                  <Th numeric>Principal</Th>
                  <Th numeric>Left to pay</Th>
                </Tr>
              </thead>
              <tbody>
                {rows.map((x) => (
                  <Tr key={x.no}>
                    <Td numeric>{x.no}</Td>
                    <Td numeric>
                      <Money value={x.payment} currency={currency} />
                    </Td>
                    <Td numeric>
                      <Money value={x.interest} currency={currency} />
                    </Td>
                    <Td numeric>
                      <Money value={x.principal} currency={currency} />
                    </Td>
                    <Td numeric>
                      <Money value={x.balance} currency={currency} />
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
            <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
              {r.value.rows.length > 12 ? (
                <Button variant="secondary" size="sm" onClick={() => setAll((v) => !v)}>
                  {all ? 'Show the first 12 months' : `Show all ${r.value.rows.length} months`}
                </Button>
              ) : null}
              <Link className="text-accent underline" href={`/orgs/${orgId}/loans`}>
                Record a loan in the books
              </Link>
            </div>
          </>
        ) : null}
      </div>
    </Card>
  );
}

function TaxCalc({ currency, scale }: { currency: string; scale: number }) {
  const [f, setF] = useState({ amount: '1180', rate: '18', inclusive: 'true' });
  const r = attempt(() => taxSplit({ amount: f.amount, ratePercent: f.rate, inclusive: f.inclusive === 'true', scale }));
  return (
    <Card role="region" aria-label="Tax on a price">
      <CardHeader title="Tax on a price" description="Add tax to a price, or take it out of a price that includes it." />
      <div className="p-5">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Amount">{(p) => <Input {...p} inputMode="decimal" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} />}</Field>
          <Field label="Tax rate (%)">{(p) => <Input {...p} inputMode="decimal" value={f.rate} onChange={(e) => setF({ ...f, rate: e.target.value })} />}</Field>
          <Field label="The amount">
            {(p) => (
              <Select {...p} value={f.inclusive} onChange={(e) => setF({ ...f, inclusive: e.target.value })}>
                <option value="true">includes tax</option>
                <option value="false">is before tax</option>
              </Select>
            )}
          </Field>
        </div>
        {r.error ? (
          <div className="mt-4">
            <Alert tone="warning" title="Check the figures">
              {r.error}
            </Alert>
          </div>
        ) : r.value ? (
          <Result
            rows={[
              ['Before tax', <Money key="n" value={r.value.net} currency={currency} />],
              ['Tax', <Money key="t" value={r.value.tax} currency={currency} />],
              ['Including tax', <Money key="g" value={r.value.gross} currency={currency} />],
            ]}
          />
        ) : null}
      </div>
    </Card>
  );
}

function MarginCalc({ currency, scale }: { currency: string; scale: number }) {
  const [f, setF] = useState({ cost: '80', by: 'price', price: '100', margin: '20' });
  const r = attempt(() => marginMarkup(f.by === 'price' ? { cost: f.cost, price: f.price, scale } : { cost: f.cost, marginPercent: f.margin, scale }));
  return (
    <Card role="region" aria-label="Margin and markup">
      <CardHeader title="Margin and markup" description="Margin is profit over the price; markup is profit over the cost. Start from a price, or from the margin you want." />
      <div className="p-5">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Cost">{(p) => <Input {...p} inputMode="decimal" value={f.cost} onChange={(e) => setF({ ...f, cost: e.target.value })} />}</Field>
          <Field label="Start from">
            {(p) => (
              <Select {...p} value={f.by} onChange={(e) => setF({ ...f, by: e.target.value })}>
                <option value="price">a selling price</option>
                <option value="margin">a margin I want</option>
              </Select>
            )}
          </Field>
          {f.by === 'price' ? (
            <Field label="Selling price">{(p) => <Input {...p} inputMode="decimal" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} />}</Field>
          ) : (
            <Field label="Margin (%)">{(p) => <Input {...p} inputMode="decimal" value={f.margin} onChange={(e) => setF({ ...f, margin: e.target.value })} />}</Field>
          )}
        </div>
        {r.error ? (
          <div className="mt-4">
            <Alert tone="warning" title="Check the figures">
              {r.error}
            </Alert>
          </div>
        ) : r.value ? (
          <Result
            rows={[
              ['Selling price', <Money key="p" value={r.value.price} currency={currency} />],
              ['Profit', <Money key="g" value={r.value.profit} currency={currency} signed />],
              ['Margin', `${r.value.marginPercent}%`],
              ['Markup', `${r.value.markupPercent}%`],
            ]}
          />
        ) : null}
      </div>
    </Card>
  );
}

function BreakEvenCalc({ currency, scale }: { currency: string; scale: number }) {
  const [f, setF] = useState({ fixed: '50000', price: '250', variable: '150' });
  const r = attempt(() => breakEven({ fixedCosts: f.fixed, pricePerUnit: f.price, variableCostPerUnit: f.variable, scale }));
  return (
    <Card role="region" aria-label="Break-even">
      <CardHeader title="Break-even" description="How many sales cover the fixed costs, at a price and a variable cost per unit." />
      <div className="p-5">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Fixed costs">{(p) => <Input {...p} inputMode="decimal" value={f.fixed} onChange={(e) => setF({ ...f, fixed: e.target.value })} />}</Field>
          <Field label="Price per unit">{(p) => <Input {...p} inputMode="decimal" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} />}</Field>
          <Field label="Variable cost per unit">{(p) => <Input {...p} inputMode="decimal" value={f.variable} onChange={(e) => setF({ ...f, variable: e.target.value })} />}</Field>
        </div>
        {r.error ? (
          <div className="mt-4">
            <Alert tone="warning" title="Check the figures">
              {r.error}
            </Alert>
          </div>
        ) : r.value ? (
          <Result
            rows={[
              ['Units to break even', r.value.units],
              ['Sales at break-even', <Money key="s" value={r.value.salesValue} currency={currency} />],
              ['Contribution per unit', <Money key="c" value={r.value.contributionPerUnit} currency={currency} />],
              ['Contribution margin', `${r.value.contributionMarginPercent}%`],
            ]}
          />
        ) : null}
      </div>
    </Card>
  );
}
