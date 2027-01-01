'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge, Button, Card, CardHeader, Field, Input, Table, Td, Th, Tr } from '@talk2tax/ui';
import { EntityPricingCard } from '@/components/billing/entity-pricing-card';
import { useState } from 'react';
import { ErrorAlert } from '@/components/budgets/error-alert';
import { PageHeader } from '@/components/shell';
import { api } from '@/lib/api';
import { useMeWithRole } from '@/lib/admin';

interface Plan {
  code: string;
  name: string;
  description: string;
  prices: { INR: { monthly: string; annual: string }; USD: { monthly: string; annual: string } };
  limits: { members: number | null; aiCreditsPerMonth: number | null; documentUploadsPerMonth: number | null; apiRequestsPerMonth: number | null };
  features: string[];
  isActive: boolean;
  sortOrder: number;
  subscriptions?: number;
}
const FEATURES: [string, string][] = [['AI', 'AI assistant and agents'], ['PAYROLL', 'Payroll'], ['MULTI_CURRENCY', 'Foreign currencies'], ['CONSOLIDATION', 'Group consolidation']];
const LIMITS: [keyof Plan['limits'], string][] = [['members', 'Members'], ['aiCreditsPerMonth', 'AI requests a month'], ['documentUploadsPerMonth', 'Uploads a month'], ['apiRequestsPerMonth', 'API requests a month']];
const blank: Plan = { code: '', name: '', description: '', prices: { INR: { monthly: '', annual: '' }, USD: { monthly: '', annual: '' } }, limits: { members: null, aiCreditsPerMonth: null, documentUploadsPerMonth: null, apiRequestsPerMonth: null }, features: [], isActive: true, sortOrder: 10 };

export default function AdminPlansPage() {
  const qc = useQueryClient();
  const me = useMeWithRole();
  const [edit, setEdit] = useState<Plan | null>(null);
  const [isNew, setIsNew] = useState(false);
  const list = useQuery({ queryKey: ['admin-plans'], queryFn: () => api<Plan[]>('/v1/admin/plans') });
  const save = useMutation({
    mutationFn: (p: Plan) => api<Plan>(`/v1/admin/plans/${p.code}`, { method: 'PUT', body: { name: p.name, description: p.description, prices: p.prices, limits: p.limits, features: p.features, isActive: p.isActive, sortOrder: p.sortOrder } }),
    onSuccess: async () => { setEdit(null); await qc.invalidateQueries({ queryKey: ['admin-plans'] }); },
  });
  const manage = me.data?.user.platformRole === 'SUPER_ADMIN';
  const price = (c: 'INR' | 'USD', k: 'monthly' | 'annual') => (
    <Field label={`${c} ${k}`}>{(p) => <Input {...p} className="w-28 num" inputMode="decimal" value={edit!.prices[c][k]} onChange={(e) => setEdit({ ...edit!, prices: { ...edit!.prices, [c]: { ...edit!.prices[c], [k]: e.target.value } } })} />}</Field>
  );
  return (
    <>
      <PageHeader
        title="Plans"
        description="What organisations can subscribe to: prices in rupees (India) and US dollars (elsewhere), limits and modules. Changes apply to new activations and renewals; an organisation keeps the price it activated at until then. The starting prices are the proposed launch prices, not final."
        actions={manage ? <Button variant="secondary" onClick={() => { setEdit({ ...blank }); setIsNew(true); save.reset(); }}>New plan</Button> : null}
      />
      <ErrorAlert title="Could not load plans" error={list.error} />
      {edit ? (
        <Card className="mb-6" aria-label="Edit plan">
          <CardHeader title={isNew ? 'New plan' : `Edit ${edit.name}`} description="Leave a limit empty for no limit." />
          <form className="space-y-4 px-5 pb-5 pt-4" onSubmit={(e) => { e.preventDefault(); save.mutate(edit); }}>
            <div className="flex flex-wrap items-end gap-3">
              {isNew ? <Field label="Code">{(p) => <Input {...p} className="w-40 uppercase" value={edit.code} onChange={(e) => setEdit({ ...edit, code: e.target.value.toUpperCase() })} />}</Field> : null}
              <Field label="Name">{(p) => <Input {...p} className="w-48" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />}</Field>
              <Field label="Description">{(p) => <Input {...p} className="w-[28rem]" value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} />}</Field>
              <Field label="Order">{(p) => <Input {...p} className="w-20 num" inputMode="numeric" value={String(edit.sortOrder)} onChange={(e) => setEdit({ ...edit, sortOrder: Number(e.target.value) || 0 })} />}</Field>
            </div>
            <div className="flex flex-wrap items-end gap-3">{price('INR', 'monthly')}{price('INR', 'annual')}{price('USD', 'monthly')}{price('USD', 'annual')}</div>
            <div className="flex flex-wrap items-end gap-3">
              {LIMITS.map(([k, label]) => (
                <Field key={k} label={label}>{(p) => <Input {...p} className="w-36 num" inputMode="numeric" placeholder="No limit" value={edit.limits[k] === null ? '' : String(edit.limits[k])} onChange={(e) => setEdit({ ...edit, limits: { ...edit.limits, [k]: e.target.value.trim() === '' ? null : Number(e.target.value) } })} />}</Field>
              ))}
            </div>
            <fieldset className="flex flex-wrap gap-4 text-sm">
              <legend className="mb-2 text-xs font-medium uppercase tracking-wide text-fg-muted">Modules</legend>
              {FEATURES.map(([k, label]) => (
                <label key={k} className="flex items-center gap-2"><input type="checkbox" checked={edit.features.includes(k)} onChange={(e) => setEdit({ ...edit, features: e.target.checked ? [...edit.features, k] : edit.features.filter((f) => f !== k) })} />{label}</label>
              ))}
              <label className="flex items-center gap-2"><input type="checkbox" checked={edit.isActive} onChange={(e) => setEdit({ ...edit, isActive: e.target.checked })} />Offered to organisations</label>
            </fieldset>
            <div className="flex gap-2">
              <Button type="submit" loading={save.isPending}>Save plan</Button>
              <Button type="button" variant="ghost" onClick={() => setEdit(null)}>Cancel</Button>
            </div>
            <ErrorAlert title="Plan not saved" error={save.error} />
          </form>
        </Card>
      ) : null}
      <Card aria-label="All plans">
        <Table>
          <thead><tr><Th>Plan</Th><Th numeric>India (₹/month · year)</Th><Th numeric>Elsewhere ($/month · year)</Th><Th>Limits</Th><Th>Modules</Th><Th numeric>Organisations</Th><Th><span className="sr-only">Actions</span></Th></tr></thead>
          <tbody>
            {(list.data ?? []).map((p) => (
              <Tr key={p.code}>
                <Td><span className="font-medium">{p.name}</span> <span className="num text-xs text-fg-faint">{p.code}</span> {p.isActive ? null : <Badge tone="neutral">Not offered</Badge>}<span className="block text-xs text-fg-muted">{p.description}</span></Td>
                <Td numeric className="num whitespace-nowrap">{p.prices.INR.monthly} · {p.prices.INR.annual}</Td>
                <Td numeric className="num whitespace-nowrap">{p.prices.USD.monthly} · {p.prices.USD.annual}</Td>
                <Td className="text-sm">{LIMITS.map(([k, label]) => `${label}: ${p.limits[k] ?? 'no limit'}`).join(' · ')}</Td>
                <Td className="text-sm">{p.features.length ? p.features.join(', ') : '—'}</Td>
                <Td numeric>{p.subscriptions}</Td>
                <Td className="text-right">{manage ? <Button variant="ghost" size="sm" aria-label={`Edit ${p.name}`} onClick={() => { setEdit(p); setIsNew(false); save.reset(); }}>Edit</Button> : null}</Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      </Card>
      <AddOns manage={manage} />
      <EntityPricingCard manage={manage} />
      <CreditPacks manage={manage} />
    </>
  );
}

interface AddOn { feature: string; label: string; prices: Plan['prices'] | null; isActive: boolean; subscriptions: number }
const noPrices: Plan['prices'] = { INR: { monthly: '', annual: '' }, USD: { monthly: '', annual: '' } };

/** Add-on modules (SUBS-017): a module a plan does not include, bought on top of it. */
function AddOns({ manage }: { manage: boolean }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['admin-add-ons'], queryFn: () => api<AddOn[]>('/v1/admin/add-ons') });
  return (
    <Card className="mt-6" aria-label="Add-on modules">
      <CardHeader title="Add-on modules" description="Modules an organisation can add to a plan that does not include them, for their own price each month or year. The AI assistant is not offered as an add-on: what it may use is a plan's monthly AI requests." />
      <ErrorAlert title="Could not load the add-ons" error={q.error} />
      <div className="divide-y divide-line">
        {q.data?.map((a) => <AddOnRow key={a.feature} a={a} manage={manage} onSaved={() => qc.invalidateQueries({ queryKey: ['admin-add-ons'] })} />)}
      </div>
    </Card>
  );
}

function AddOnRow({ a, manage, onSaved }: { a: AddOn; manage: boolean; onSaved: () => Promise<void> }) {
  const [prices, setPrices] = useState<Plan['prices']>(a.prices ?? noPrices);
  const [active, setActive] = useState(a.prices ? a.isActive : true);
  const save = useMutation({ mutationFn: () => api(`/v1/admin/add-ons/${a.feature.toLowerCase()}`, { method: 'PUT', body: { prices, isActive: active } }), onSuccess: onSaved });
  return (
    <form className="flex flex-wrap items-end gap-3 px-5 py-4" aria-label={`${a.label} add-on`} onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <div className="min-w-48 flex-1">
        <p className="font-medium">{a.label}</p>
        <p className="text-xs text-fg-muted">{a.prices ? (a.isActive ? 'Offered' : 'Not offered to new organisations') : 'No price yet: not offered'} · {a.subscriptions} organisation{a.subscriptions === 1 ? '' : 's'}</p>
      </div>
      {(['INR', 'USD'] as const).flatMap((c) => (['monthly', 'annual'] as const).map((k) => (
        <Field key={`${c}-${k}`} label={`${c} ${k}`}>{(p) => <Input {...p} className="w-28 num" inputMode="decimal" disabled={!manage} value={prices[c][k]} onChange={(e) => setPrices({ ...prices, [c]: { ...prices[c], [k]: e.target.value } })} />}</Field>
      )))}
      <label className="inline-flex items-center gap-2 pb-2 text-sm"><input type="checkbox" checked={active} disabled={!manage} onChange={(e) => setActive(e.target.checked)} /> Offered</label>
      {manage ? <Button type="submit" size="sm" loading={save.isPending}>Save</Button> : null}
      {save.isSuccess ? <span role="status" className="pb-2 text-sm text-positive">Saved</span> : null}
      <div className="basis-full"><ErrorAlert title="Not saved" error={save.error} /></div>
    </form>
  );
}

interface CreditPack { id: string; name: string; requests: number; prices: { INR: string; USD: string }; isActive: boolean; sold: number }

/** Extra AI requests (SUBS-018): packs bought on top of a plan's monthly AI requests, valid for a year. */
function CreditPacks({ manage }: { manage: boolean }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['admin-credit-packs'], queryFn: () => api<CreditPack[]>('/v1/admin/ai-credit-packs') });
  const [name, setName] = useState('');
  const [requests, setRequests] = useState('');
  const [inr, setInr] = useState('');
  const [usd, setUsd] = useState('');
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin-credit-packs'] });
  const create = useMutation({
    mutationFn: () => api('/v1/admin/ai-credit-packs', { method: 'POST', body: { name, requests: Number.parseInt(requests, 10) || 0, prices: { INR: inr, USD: usd } } }),
    onSuccess: async () => { setName(''); setRequests(''); setInr(''); setUsd(''); await refresh(); },
  });
  const toggle = useMutation({ mutationFn: (p: CreditPack) => api(`/v1/admin/ai-credit-packs/${p.id}/active`, { method: 'POST', body: { active: !p.isActive } }), onSuccess: refresh });
  return (
    <Card className="mt-6" aria-label="AI request packs">
      <CardHeader title="AI request packs" description="Extra AI requests an organisation can buy once its plan's monthly requests run out. They are used after the plan's, from the pack that expires first, and last a year from payment. A pack's requests and prices are fixed once created; stop offering it and create another to change them." />
      <ErrorAlert title="Could not load the packs" error={q.error ?? toggle.error} />
      {q.data?.length ? (
        <Table>
          <thead><tr><Th>Pack</Th><Th numeric>Requests</Th><Th numeric>INR</Th><Th numeric>USD</Th><Th numeric>Bought</Th><Th>Status</Th><Th><span className="sr-only">Actions</span></Th></tr></thead>
          <tbody>
            {q.data.map((p) => (
              <Tr key={p.id}>
                <Td>{p.name}</Td>
                <Td numeric>{p.requests.toLocaleString('en-IN')}</Td>
                <Td numeric>{p.prices.INR}</Td>
                <Td numeric>{p.prices.USD}</Td>
                <Td numeric>{p.sold}</Td>
                <Td><Badge tone={p.isActive ? 'positive' : 'neutral'}>{p.isActive ? 'Offered' : 'Not offered'}</Badge></Td>
                <Td className="text-right">{manage ? <Button variant="ghost" size="sm" loading={toggle.isPending && toggle.variables?.id === p.id} onClick={() => toggle.mutate(p)}>{p.isActive ? 'Stop offering' : 'Offer again'}</Button> : null}</Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      ) : q.data ? <p className="px-5 pb-4 text-sm text-fg-muted">No packs yet, so organisations cannot buy extra AI requests.</p> : null}
      {manage ? (
        <form className="flex flex-wrap items-end gap-3 border-t border-line px-5 py-4" aria-label="New AI request pack" onSubmit={(e) => { e.preventDefault(); create.mutate(); }}>
          <Field label="Pack name">{(p) => <Input {...p} className="w-44" value={name} onChange={(e) => setName(e.target.value)} placeholder="1,000 AI requests" />}</Field>
          <Field label="Requests">{(p) => <Input {...p} className="w-28 num" inputMode="numeric" value={requests} onChange={(e) => setRequests(e.target.value)} />}</Field>
          <Field label="INR price">{(p) => <Input {...p} className="w-28 num" inputMode="decimal" value={inr} onChange={(e) => setInr(e.target.value)} />}</Field>
          <Field label="USD price">{(p) => <Input {...p} className="w-28 num" inputMode="decimal" value={usd} onChange={(e) => setUsd(e.target.value)} />}</Field>
          <Button type="submit" size="sm" loading={create.isPending}>Add pack</Button>
          <div className="basis-full"><ErrorAlert title="Pack not added" error={create.error} /></div>
        </form>
      ) : null}
    </Card>
  );
}
