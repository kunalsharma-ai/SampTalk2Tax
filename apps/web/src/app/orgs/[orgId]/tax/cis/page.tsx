'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge, Button, Card, CardHeader, Dialog, EmptyState, Field, Input, Select, Stat, Table, Td, Th, Tr } from '@talk2tax/ui';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ErrorAlert } from '@/components/budgets/error-alert';
import { Money } from '@/components/money';
import { PageHeader } from '@/components/shell';
import { api } from '@/lib/api';
import { date } from '@/lib/format';
import { useOrg } from '@/lib/org';

type Status = 'GROSS' | 'NET' | 'UNMATCHED';
interface Month {
  key: string;
  from: string;
  to: string;
  label: string;
  returnDue: string;
  paymentDue: string;
}
interface Settings {
  configured: boolean;
  payeReference: string | null;
  accountsOfficeReference: string | null;
  deductionsAccount: { id: string; code: string; name: string } | null;
  canManage: boolean;
  canDeduct: boolean;
  rates: { status: Status; rate: string; label: string }[];
  currentMonth: Month;
}
interface Subcontractor {
  contactId: string;
  name: string;
  status: Status;
  statusLabel: string;
  rate: string;
  utrLast4: string | null;
  verification: string | null;
  verifiedOn: string | null;
}
interface Waiting {
  billId: string;
  bill: string;
  contactId: string;
  name: string;
  issueDate: string;
  currency: string;
  gross: string;
  total: string;
  outstanding: string;
  status: Status;
  rate: string;
  deductionWithoutMaterials: string;
}
interface Deduction {
  id: string;
  billId: string;
  bill: string;
  contactId: string;
  name: string;
  date: string;
  status: Status;
  gross: string;
  materials: string;
  subject: string;
  rate: string;
  deduction: string;
  vendorCreditId: string | null;
}
interface ReturnLine {
  subcontractorId: string;
  name: string;
  status: Status;
  utrLast4: string | null;
  verification: string | null;
  gross: string;
  materials: string;
  deduction: string;
  bills: number;
}
interface MonthView {
  month: Month;
  taxYear: string;
  deductions: Deduction[];
  waiting: Waiting[];
  return: { nil: boolean; lines: ReturnLine[]; totals: { gross: string; materials: string; deduction: string }; issues: string[] };
  filed: { filedOn: string; reference: string; deduction: string; nil: boolean } | null;
  returnState: 'OPEN' | 'DUE' | 'LATE' | 'FILED';
  recentMonths: { key: string; label: string }[];
}
interface Statement {
  contractor: { name: string; payeReference: string | null };
  subcontractor: { name: string; utrLast4: string | null; verification: string | null; status: Status };
  month: Month;
  payments: Deduction[];
  totals: { gross: string; materials: string; deduction: string };
}

const STATE: Record<MonthView['returnState'], { label: string; tone: 'neutral' | 'warning' | 'negative' | 'positive' }> = {
  OPEN: { label: 'Month still running', tone: 'neutral' },
  DUE: { label: 'Return due', tone: 'warning' },
  LATE: { label: 'Return late', tone: 'negative' },
  FILED: { label: 'Filed', tone: 'positive' },
};
const STATUS_TONE: Record<Status, 'positive' | 'accent' | 'warning'> = { GROSS: 'positive', NET: 'accent', UNMATCHED: 'warning' };

/** UK Construction Industry Scheme (TAX-037): subcontractors, deductions from their bills, the monthly return and statements. */
export default function CisPage() {
  const { org, orgId } = useOrg();
  const qc = useQueryClient();
  const base = `/v1/orgs/${orgId}/tax/cis`;
  const [monthKey, setMonthKey] = useState('');
  const settings = useQuery({ queryKey: ['cis', orgId, 'settings'], queryFn: () => api<Settings>(`${base}/settings`) });
  const subs = useQuery({ queryKey: ['cis', orgId, 'subcontractors'], queryFn: () => api<Subcontractor[]>(`${base}/subcontractors`), enabled: !!settings.data });
  const month = useQuery({ queryKey: ['cis', orgId, 'month', monthKey], queryFn: () => api<MonthView>(`${base}/month${monthKey ? `?month=${monthKey}` : ''}`), enabled: !!settings.data?.configured });
  const vendors = useQuery({
    queryKey: ['contacts', orgId, 'vendors'],
    queryFn: () => api<{ id: string; name: string }[]>(`/v1/orgs/${orgId}/contacts?role=vendor`),
    enabled: !!settings.data?.canManage,
  });
  const [refs, setRefs] = useState({ payeReference: '', accountsOfficeReference: '' });
  const [sub, setSub] = useState<{ contactId: string; status: Status; utr: string; verification: string; verifiedOn: string }>({
    contactId: '',
    status: 'NET',
    utr: '',
    verification: '',
    verifiedOn: '',
  });
  const [deducting, setDeducting] = useState<Waiting | null>(null);
  const [materials, setMaterials] = useState('0');
  const [paidOn, setPaidOn] = useState('');
  const [filing, setFiling] = useState({ filedOn: '', reference: '' });
  const [statementFor, setStatementFor] = useState<string | null>(null);
  useEffect(() => {
    if (settings.data?.configured) setRefs({ payeReference: settings.data.payeReference ?? '', accountsOfficeReference: settings.data.accountsOfficeReference ?? '' });
  }, [settings.data]);
  const refresh = () => qc.invalidateQueries({ queryKey: ['cis', orgId] });
  const saveRefs = useMutation({ mutationFn: () => api<Settings>(`${base}/settings`, { method: 'PUT', body: refs }), onSuccess: refresh });
  const saveSub = useMutation({
    mutationFn: () =>
      api<Subcontractor>(`${base}/subcontractors/${sub.contactId}`, {
        method: 'PUT',
        body: { status: sub.status, utr: sub.utr.trim() || null, verification: sub.verification.trim() || null, verifiedOn: sub.verifiedOn || null },
      }),
    onSuccess: async () => {
      setSub({ contactId: '', status: 'NET', utr: '', verification: '', verifiedOn: '' });
      await refresh();
    },
  });
  const deduct = useMutation({
    mutationFn: () => api(`${base}/bills/${deducting!.billId}/deduction`, { method: 'POST', body: { materials: materials || '0', date: paidOn } }),
    onSuccess: async () => {
      setDeducting(null);
      await refresh();
    },
  });
  const file = useMutation({ mutationFn: () => api<MonthView>(`${base}/returns/${month.data!.month.key}/file`, { method: 'POST', body: filing }), onSuccess: refresh });
  const statement = useQuery({
    queryKey: ['cis', orgId, 'statement', month.data?.month.key, statementFor],
    enabled: !!statementFor && !!month.data,
    queryFn: () => api<Statement>(`${base}/statements/${month.data!.month.key}/${statementFor}`),
  });
  if (!org) return null;
  const s = settings.data;
  const m = month.data;
  const edit = (x: Subcontractor) => setSub({ contactId: x.contactId, status: x.status, utr: '', verification: x.verification ?? '', verifiedOn: x.verifiedOn ?? '' });
  const preview = deducting ? previewDeduction(deducting, materials) : null;
  return (
    <>
      <PageHeader
        title="Construction Industry Scheme"
        description="Deductions from what you pay subcontractors for construction work: 20% for registered subcontractors, 30% for those HMRC cannot match, none for gross payment status, on the bill without VAT less their materials. The monthly return and each subcontractor's statement are prepared here; you file the return with HMRC and record it."
        actions={
          <Link className="text-sm text-accent hover:underline" href={`/orgs/${orgId}/purchases/bills`}>
            Bills
          </Link>
        }
      />
      <p className="mb-4 rounded-md border border-warning/40 bg-warning/10 p-3 text-sm" role="note">
        The CIS rules here were written from HMRC guidance (CIS 340) and need checking by a tax adviser before you rely on them.
      </p>
      <ErrorAlert title="Could not load the Construction Industry Scheme" error={settings.error} />
      {s ? (
        <>
          <Card>
            <CardHeader
              title="CIS contractor details"
              description="Your employer PAYE reference and Accounts Office reference, as on HMRC's letters. Deductions are held in the CIS deductions payable account until you pay HMRC."
            />
            {s.canManage ? (
              <form
                className="grid gap-3 p-5 sm:grid-cols-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  saveRefs.mutate();
                }}
              >
                <Field label="Employer PAYE reference">
                  {(p) => <Input {...p} value={refs.payeReference} onChange={(e) => setRefs({ ...refs, payeReference: e.target.value })} placeholder="123/AB45678" maxLength={20} required />}
                </Field>
                <Field label="Accounts Office reference">
                  {(p) => (
                    <Input
                      {...p}
                      value={refs.accountsOfficeReference}
                      onChange={(e) => setRefs({ ...refs, accountsOfficeReference: e.target.value })}
                      placeholder="123PA00045678"
                      maxLength={20}
                      required
                    />
                  )}
                </Field>
                <div className="flex items-end">
                  <Button type="submit" loading={saveRefs.isPending}>
                    {s.configured ? 'Save references' : 'Set up CIS'}
                  </Button>
                </div>
                <div className="sm:col-span-3 empty:hidden">
                  <ErrorAlert title="References not saved" error={saveRefs.error} />
                </div>
                {s.deductionsAccount ? (
                  <p className="text-sm text-fg-muted sm:col-span-3">
                    Deductions account: {s.deductionsAccount.code} {s.deductionsAccount.name}
                  </p>
                ) : null}
              </form>
            ) : (
              <p className="p-5 text-sm">{s.configured ? `PAYE ${s.payeReference}, Accounts Office ${s.accountsOfficeReference}` : 'Not set up yet.'}</p>
            )}
          </Card>

          <Card className="mt-6">
            <CardHeader title="CIS subcontractors" description="Vendors you pay for construction work, with the status HMRC gave when you verified them. Only the last 4 digits of a UTR are kept." />
            {s.canManage ? (
              <form
                className="grid gap-3 border-b border-line p-5 sm:grid-cols-2 xl:grid-cols-6"
                onSubmit={(e) => {
                  e.preventDefault();
                  saveSub.mutate();
                }}
              >
                <Field label="Vendor">
                  {(p) => (
                    <Select {...p} value={sub.contactId} onChange={(e) => setSub({ ...sub, contactId: e.target.value })} required>
                      <option value="">Choose a vendor</option>
                      {(vendors.data ?? []).map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
                <Field label="Verification status">
                  {(p) => (
                    <Select {...p} value={sub.status} onChange={(e) => setSub({ ...sub, status: e.target.value as Status })}>
                      {s.rates.map((r) => (
                        <option key={r.status} value={r.status}>
                          {r.label}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
                <Field label="UTR (10 digits)">
                  {(p) => <Input {...p} value={sub.utr} inputMode="numeric" maxLength={14} onChange={(e) => setSub({ ...sub, utr: e.target.value })} placeholder="Kept as last 4 digits" />}
                </Field>
                <Field label="Verification number">
                  {(p) => <Input {...p} value={sub.verification} maxLength={16} onChange={(e) => setSub({ ...sub, verification: e.target.value })} placeholder="V1234567890" />}
                </Field>
                <Field label="Verified on">{(p) => <Input {...p} type="date" value={sub.verifiedOn} onChange={(e) => setSub({ ...sub, verifiedOn: e.target.value })} />}</Field>
                <div className="flex items-end">
                  <Button type="submit" loading={saveSub.isPending} disabled={!sub.contactId}>
                    Save subcontractor
                  </Button>
                </div>
                <div className="sm:col-span-2 xl:col-span-6 empty:hidden">
                  <ErrorAlert title="Subcontractor not saved" error={saveSub.error} />
                </div>
              </form>
            ) : null}
            {!subs.data?.length ? (
              <EmptyState title="No subcontractors yet">Add the vendors you pay for construction work, with their verification status.</EmptyState>
            ) : (
              <Table aria-label="CIS subcontractors">
                <thead>
                  <Tr>
                    <Th>Subcontractor</Th>
                    <Th>Status</Th>
                    <Th>UTR</Th>
                    <Th>Verification</Th>
                    <Th>Verified</Th>
                    {s.canManage ? <Th>{''}</Th> : null}
                  </Tr>
                </thead>
                <tbody>
                  {subs.data.map((x) => (
                    <Tr key={x.contactId}>
                      <Td>{x.name}</Td>
                      <Td>
                        <Badge tone={STATUS_TONE[x.status]}>{x.statusLabel}</Badge>
                      </Td>
                      <Td className="num">{x.utrLast4 ? `•••••• ${x.utrLast4}` : <span className="text-fg-muted">Missing</span>}</Td>
                      <Td className="num">{x.verification ?? <span className="text-fg-muted">None</span>}</Td>
                      <Td>{x.verifiedOn ? date(x.verifiedOn) : <span className="text-fg-muted">Not recorded</span>}</Td>
                      {s.canManage ? (
                        <Td>
                          <Button size="sm" variant="ghost" onClick={() => edit(x)}>
                            Edit
                          </Button>
                        </Td>
                      ) : null}
                    </Tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Card>

          {s.configured ? (
            <>
              <div className="mt-6 flex flex-wrap items-end gap-3">
                <Field label="Tax month">
                  {(p) => (
                    <Select {...p} value={monthKey || m?.month.key || ''} onChange={(e) => setMonthKey(e.target.value)}>
                      {(m?.recentMonths ?? []).map((r) => (
                        <option key={r.key} value={r.key}>
                          {r.label}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
              </div>
              <ErrorAlert title="Could not load the tax month" error={month.error} />
              {m ? (
                <>
                  <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Stat
                      label="Deducted this tax month"
                      value={<Money value={m.return.totals.deduction} currency="GBP" />}
                      tone="accent"
                      sub={`${m.deductions.length} bill${m.deductions.length === 1 ? '' : 's'}`}
                    />
                    <Stat
                      label="Paid to subcontractors (before deductions)"
                      value={<Money value={m.return.totals.gross} currency="GBP" />}
                      sub={
                        <>
                          Materials <Money value={m.return.totals.materials} currency="GBP" />
                        </>
                      }
                    />
                    <Stat label="Return" value={STATE[m.returnState].label} tone={STATE[m.returnState].tone} sub={`Due ${date(m.month.returnDue)}; pay HMRC by ${date(m.month.paymentDue)}`} />
                    <Stat label="Bills waiting for a deduction" value={m.waiting.length} tone={m.waiting.length ? 'warning' : 'positive'} />
                  </div>

                  <Card className="mt-6">
                    <CardHeader
                      title="Bills waiting for a CIS deduction"
                      description="Posted bills from subcontractors with something still owed and no deduction yet. Take the deduction when you pay: enter their materials and the payment date, which sets the tax month."
                    />
                    {!m.waiting.length ? (
                      <EmptyState title="Nothing waiting">Every subcontractor bill has had its deduction.</EmptyState>
                    ) : (
                      <Table aria-label="Bills waiting for a CIS deduction">
                        <thead>
                          <Tr>
                            <Th>Bill</Th>
                            <Th>Subcontractor</Th>
                            <Th numeric>Without VAT</Th>
                            <Th numeric>Still owed</Th>
                            <Th numeric>Rate</Th>
                            <Th numeric>Deduction if no materials</Th>
                            {s.canDeduct ? <Th>{''}</Th> : null}
                          </Tr>
                        </thead>
                        <tbody>
                          {m.waiting.map((w) => (
                            <Tr key={w.billId}>
                              <Td>
                                <Link className="text-accent hover:underline" href={`/orgs/${orgId}/purchases/bills/${w.billId}`}>
                                  {w.bill}
                                </Link>
                                <div className="text-xs text-fg-muted">{date(w.issueDate)}</div>
                              </Td>
                              <Td>{w.name}</Td>
                              <Td numeric>
                                <Money value={w.gross} currency={w.currency} />
                              </Td>
                              <Td numeric>
                                <Money value={w.outstanding} currency={w.currency} />
                              </Td>
                              <Td numeric>{w.rate}%</Td>
                              <Td numeric>
                                <Money value={w.deductionWithoutMaterials} currency={w.currency} />
                              </Td>
                              {s.canDeduct ? (
                                <Td>
                                  <Button
                                    size="sm"
                                    onClick={() => {
                                      setDeducting(w);
                                      setMaterials('0');
                                      setPaidOn(new Date().toISOString().slice(0, 10));
                                      deduct.reset();
                                    }}
                                  >
                                    Take deduction
                                  </Button>
                                </Td>
                              ) : null}
                            </Tr>
                          ))}
                        </tbody>
                      </Table>
                    )}
                  </Card>

                  <Card className="mt-6">
                    <CardHeader
                      title="CIS monthly return"
                      description={`Tax month ${m.month.label} (tax year ${m.taxYear}), one line per subcontractor. Enter these figures in HMRC's CIS online service, then record the filing here.`}
                    />
                    {m.return.issues.length ? (
                      <ul className="space-y-1 px-5 pt-4 text-sm text-negative" aria-label="To fix before filing">
                        {m.return.issues.map((i) => (
                          <li key={i}>{i}</li>
                        ))}
                      </ul>
                    ) : null}
                    {m.return.nil ? (
                      <EmptyState title="Nil return">No deductions or payments to subcontractors in this tax month. A nil return is still due unless you told HMRC you are inactive.</EmptyState>
                    ) : (
                      <Table aria-label="CIS monthly return">
                        <thead>
                          <Tr>
                            <Th>Subcontractor</Th>
                            <Th>UTR</Th>
                            <Th>Verification</Th>
                            <Th numeric>Total paid (without VAT)</Th>
                            <Th numeric>Materials</Th>
                            <Th numeric>Deducted</Th>
                            <Th>{''}</Th>
                          </Tr>
                        </thead>
                        <tbody>
                          {m.return.lines.map((l) => (
                            <Tr key={l.subcontractorId}>
                              <Td>
                                {l.name}
                                <div className="text-xs text-fg-muted">
                                  {l.bills} bill{l.bills === 1 ? '' : 's'}
                                </div>
                              </Td>
                              <Td className="num">{l.utrLast4 ? `•••••• ${l.utrLast4}` : 'Missing'}</Td>
                              <Td className="num">{l.verification ?? (l.status === 'GROSS' ? 'Gross' : 'Missing')}</Td>
                              <Td numeric>
                                <Money value={l.gross} currency="GBP" />
                              </Td>
                              <Td numeric>
                                <Money value={l.materials} currency="GBP" />
                              </Td>
                              <Td numeric>
                                <Money value={l.deduction} currency="GBP" />
                              </Td>
                              <Td>
                                <Button size="sm" variant="ghost" onClick={() => setStatementFor(l.subcontractorId)}>
                                  Statement
                                </Button>
                              </Td>
                            </Tr>
                          ))}
                          <Tr>
                            <Td className="font-semibold">Total</Td>
                            <Td>{''}</Td>
                            <Td>{''}</Td>
                            <Td numeric className="font-semibold">
                              <Money value={m.return.totals.gross} currency="GBP" />
                            </Td>
                            <Td numeric className="font-semibold">
                              <Money value={m.return.totals.materials} currency="GBP" />
                            </Td>
                            <Td numeric className="font-semibold">
                              <Money value={m.return.totals.deduction} currency="GBP" />
                            </Td>
                            <Td>{''}</Td>
                          </Tr>
                        </tbody>
                      </Table>
                    )}
                    {m.filed ? (
                      <p className="border-t border-line p-5 text-sm" role="status">
                        Filed on {date(m.filed.filedOn)}
                        {m.filed.reference ? `, reference ${m.filed.reference}` : ''}.
                      </p>
                    ) : s.canManage && m.returnState !== 'OPEN' ? (
                      <form
                        className="flex flex-wrap items-end gap-3 border-t border-line p-5"
                        onSubmit={(e) => {
                          e.preventDefault();
                          file.mutate();
                        }}
                      >
                        <Field label="Filed with HMRC on">
                          {(p) => <Input {...p} type="date" value={filing.filedOn} onChange={(e) => setFiling({ ...filing, filedOn: e.target.value })} required />}
                        </Field>
                        <Field label="HMRC reference">
                          {(p) => <Input {...p} value={filing.reference} maxLength={100} onChange={(e) => setFiling({ ...filing, reference: e.target.value })} placeholder="Submission receipt" />}
                        </Field>
                        <Button type="submit" loading={file.isPending}>
                          Record as filed
                        </Button>
                        <div className="w-full empty:hidden">
                          <ErrorAlert title="Return not recorded" error={file.error} />
                        </div>
                      </form>
                    ) : null}
                  </Card>

                  <Card className="mt-6">
                    <CardHeader
                      title="CIS deductions in the month"
                      description="Each deduction taken, with the vendor credit that moved it from the bill to CIS deductions payable. Deductions are kept as recorded."
                    />
                    {!m.deductions.length ? (
                      <EmptyState title="No deductions this tax month">Deductions appear here once taken from a bill.</EmptyState>
                    ) : (
                      <Table aria-label="CIS deductions in the month">
                        <thead>
                          <Tr>
                            <Th>Paid on</Th>
                            <Th>Bill</Th>
                            <Th>Subcontractor</Th>
                            <Th numeric>Without VAT</Th>
                            <Th numeric>Materials</Th>
                            <Th numeric>Rate</Th>
                            <Th numeric>Deducted</Th>
                            <Th>Vendor credit</Th>
                          </Tr>
                        </thead>
                        <tbody>
                          {m.deductions.map((d) => (
                            <Tr key={d.id}>
                              <Td>{date(d.date)}</Td>
                              <Td>
                                <Link className="text-accent hover:underline" href={`/orgs/${orgId}/purchases/bills/${d.billId}`}>
                                  {d.bill}
                                </Link>
                              </Td>
                              <Td>{d.name}</Td>
                              <Td numeric>
                                <Money value={d.gross} currency="GBP" />
                              </Td>
                              <Td numeric>
                                <Money value={d.materials} currency="GBP" />
                              </Td>
                              <Td numeric>{d.rate}%</Td>
                              <Td numeric>
                                <Money value={d.deduction} currency="GBP" />
                              </Td>
                              <Td>
                                {d.vendorCreditId ? (
                                  <Link className="text-accent hover:underline" href={`/orgs/${orgId}/purchases/bills/${d.vendorCreditId}`}>
                                    Open
                                  </Link>
                                ) : (
                                  <span className="text-fg-muted">None (nothing deducted)</span>
                                )}
                              </Td>
                            </Tr>
                          ))}
                        </tbody>
                      </Table>
                    )}
                  </Card>
                </>
              ) : null}
            </>
          ) : null}
        </>
      ) : !settings.error ? (
        <p className="text-sm text-fg-muted">Loading…</p>
      ) : null}

      <Dialog
        open={!!deducting}
        onOpenChange={(o) => !o && setDeducting(null)}
        title={deducting ? `CIS deduction on ${deducting.bill}` : 'CIS deduction'}
        description="The deduction is worked out on the bill without VAT less the subcontractor's materials, and moved to CIS deductions payable with a vendor credit applied to the bill."
      >
        {deducting && preview ? (
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              deduct.mutate();
            }}
          >
            <p className="text-sm">
              {deducting.name}: <Money value={deducting.gross} currency={deducting.currency} /> without VAT, at {deducting.rate}%.
            </p>
            <Field label="Materials the subcontractor bought">{(p) => <Input {...p} inputMode="decimal" value={materials} onChange={(e) => setMaterials(e.target.value)} required />}</Field>
            <Field label="Payment date">{(p) => <Input {...p} type="date" value={paidOn} min={deducting.issueDate} onChange={(e) => setPaidOn(e.target.value)} required />}</Field>
            <p className="text-sm" role="status">
              {preview.ok ? (
                <>
                  Deduction <Money value={preview.deduction} currency={deducting.currency} />; pay the subcontractor <Money value={preview.pay} currency={deducting.currency} /> of what is still owed.
                </>
              ) : (
                preview.message
              )}
            </p>
            <ErrorAlert title="Deduction not taken" error={deduct.error} />
            <div className="flex gap-2">
              <Button type="submit" loading={deduct.isPending} disabled={!preview.ok}>
                Take deduction
              </Button>
              <Button type="button" variant="ghost" onClick={() => setDeducting(null)}>
                Close
              </Button>
            </div>
          </form>
        ) : null}
      </Dialog>

      <Dialog
        open={!!statementFor}
        onOpenChange={(o) => !o && setStatementFor(null)}
        title="Subcontractor deduction statement"
        description="Give this to the subcontractor by the 19th after the tax month ends."
      >
        <ErrorAlert title="Could not load the statement" error={statement.error} />
        {statement.data ? (
          <div className="flex flex-col gap-2 text-sm">
            <p>
              <strong>{statement.data.contractor.name}</strong>, employer PAYE reference {statement.data.contractor.payeReference}
            </p>
            <p>
              To {statement.data.subcontractor.name}
              {statement.data.subcontractor.utrLast4 ? `, UTR ending ${statement.data.subcontractor.utrLast4}` : ''}
              {statement.data.subcontractor.verification ? `, verification ${statement.data.subcontractor.verification}` : ''}
            </p>
            <p>Tax month {statement.data.month.label}</p>
            <Table aria-label="Statement payments">
              <thead>
                <Tr>
                  <Th>Paid on</Th>
                  <Th>Bill</Th>
                  <Th numeric>Gross</Th>
                  <Th numeric>Materials</Th>
                  <Th numeric>Deducted</Th>
                </Tr>
              </thead>
              <tbody>
                {statement.data.payments.map((p) => (
                  <Tr key={p.id}>
                    <Td>{date(p.date)}</Td>
                    <Td>{p.bill}</Td>
                    <Td numeric>
                      <Money value={p.gross} currency="GBP" />
                    </Td>
                    <Td numeric>
                      <Money value={p.materials} currency="GBP" />
                    </Td>
                    <Td numeric>
                      <Money value={p.deduction} currency="GBP" />
                    </Td>
                  </Tr>
                ))}
                <Tr>
                  <Td className="font-semibold">Total</Td>
                  <Td>{''}</Td>
                  <Td numeric>
                    <Money value={statement.data.totals.gross} currency="GBP" />
                  </Td>
                  <Td numeric>
                    <Money value={statement.data.totals.materials} currency="GBP" />
                  </Td>
                  <Td numeric>
                    <Money value={statement.data.totals.deduction} currency="GBP" />
                  </Td>
                </Tr>
              </tbody>
            </Table>
            <div>
              <Button type="button" variant="ghost" onClick={() => window.print()}>
                Print
              </Button>
            </div>
          </div>
        ) : null}
      </Dialog>
    </>
  );
}

/** What the deduction will be, shown before it is taken; the API works it out again and decides. */
function previewDeduction(w: Waiting, materials: string): { ok: true; deduction: string; pay: string } | { ok: false; message: string } {
  const toPence = (v: string) => {
    const [whole = '', frac = ''] = v.trim().split('.');
    if (!whole || ![...whole].every((c) => c >= '0' && c <= '9') || frac.length > 2 || ![...frac].every((c) => c >= '0' && c <= '9')) return null;
    return BigInt(whole) * 100n + BigInt(frac.padEnd(2, '0') || '0');
  };
  const gross = toPence(w.gross);
  const mat = toPence(materials || '0');
  const owed = toPence(w.outstanding);
  if (gross === null || owed === null) return { ok: false, message: 'Amounts could not be read' };
  if (mat === null) return { ok: false, message: 'Enter materials as an amount, like 250.00' };
  if (mat > gross) return { ok: false, message: 'Materials cannot be more than the bill without VAT' };
  const deduction = ((gross - mat) * BigInt(w.rate)) / 100n;
  if (deduction > owed) return { ok: false, message: 'The deduction would be more than is still owed on the bill' };
  const fmt = (p: bigint) => `${p / 100n}.${String(p % 100n).padStart(2, '0')}`;
  return { ok: true, deduction: fmt(deduction), pay: fmt(owed - deduction) };
}
