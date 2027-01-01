'use client';
import { useQuery } from '@tanstack/react-query';
import { Button, Card, DateRangeField, EmptyState, ErrorState, FilterBar, Input, LoadingState, Select, cn, UiText, type ActiveFilter } from '@talk2tax/ui';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { PageHeader } from '@/components/shell';
import { api } from '@/lib/api';
import type { LedgerConfig } from '@/lib/ledgers';
import { useOrg } from '@/lib/org';
import { can, type DocumentSummary } from '@/lib/types';
import { date, today } from '@/lib/format';
import { DocumentsTable, type DocumentSort } from './documents-table';

const PAGE = 25;
const VIEWS = [
  ['all', 'All'],
  ['draft', 'Drafts'],
  ['open', 'Open'],
  ['overdue', 'Overdue'],
  ['paid', 'Settled'],
  ['void', 'Void'],
] as const;

function List({ l }: { l: LedgerConfig }) {
  const { org, orgId } = useOrg();
  const router = useRouter();
  const params = useSearchParams();
  const view = params.get('view') ?? 'all';
  const kind = params.get('kind') ?? '';
  const search = params.get('q') ?? '';
  const from = params.get('from') ?? '';
  const to = params.get('to') ?? '';
  const minTotal = params.get('min') ?? '';
  const maxTotal = params.get('max') ?? '';
  const sort = (params.get('sort') ?? 'newest') as DocumentSort;
  const [page, setPage] = useState(0);
  // Typing waits a moment before it asks the server; the URL keeps every filter, so a filtered list can be shared or reopened.
  const [typed, setTyped] = useState(search);
  const [amounts, setAmounts] = useState({ min: minTotal, max: maxTotal });
  const qs = new URLSearchParams({ view, limit: String(PAGE), offset: String(page * PAGE), sort });
  for (const [k, v] of [['kind', kind], ['search', search], ['from', from], ['to', to], ['minTotal', minTotal], ['maxTotal', maxTotal]] as const) if (v) qs.set(k, v);
  const q = useQuery({
    queryKey: ['documents', orgId, l.api, qs.toString()],
    queryFn: () => api<{ total: number; items: DocumentSummary[] }>(`/v1/orgs/${orgId}/${l.api}/documents?${qs.toString()}`),
  });
  const setParams = (changes: Record<string, string>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(changes)) {
      if (v && !(k === 'view' && v === 'all') && !(k === 'sort' && v === 'newest')) next.set(k, v);
      else next.delete(k);
    }
    setPage(0);
    router.replace(`?${next.toString()}`);
  };
  const setParam = (k: string, v: string) => setParams({ [k]: v });
  useEffect(() => {
    if (typed.trim() === search) return;
    const t = setTimeout(() => setParam('q', typed.trim()), 300);
    return () => clearTimeout(t);
  });
  if (!org) return null;
  const money = /^\d{1,13}(\.\d{1,4})?$/;
  const active: ActiveFilter[] = [
    ...(search ? [{ key: 'q', label: `Search: ${search}`, onClear: () => { setTyped(''); setParam('q', ''); } }] : []),
    ...(from || to ? [{ key: 'dates', label: from && to ? `${date(from)} to ${date(to)}` : from ? `From ${date(from)}` : `Until ${date(to)}`, onClear: () => setParams({ from: '', to: '' }) }] : []),
    ...(minTotal ? [{ key: 'min', label: `Total from ${minTotal}`, onClear: () => { setAmounts((a) => ({ ...a, min: '' })); setParam('min', ''); } }] : []),
    ...(maxTotal ? [{ key: 'max', label: `Total up to ${maxTotal}`, onClear: () => { setAmounts((a) => ({ ...a, max: '' })); setParam('max', ''); } }] : []),
  ];
  const pages = q.data ? Math.max(1, Math.ceil(q.data.total / PAGE)) : 1;
  const canManage = can(org.role, l.managePermission);
  return (
    <>
      <PageHeader
        title={l.docsTitle}
        description="Posting creates the journal automatically. Posted documents are never edited; void one to reverse it."
        actions={
          canManage ? (
            <>
              <Link href={`/orgs/${orgId}/${l.docsPath}/new?kind=${l.credit.kind}`}><Button variant="secondary">{`New ${l.credit.label.toLowerCase()}`}</Button></Link>
              <Link href={`/orgs/${orgId}/${l.docsPath}/new`}><Button>{`New ${l.charge.label.toLowerCase()}`}</Button></Link>
            </>
          ) : null
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div role="tablist" aria-label="Filter by status" className="flex flex-wrap gap-1 rounded-[var(--t2t-radius-md)] border border-line bg-surface p-1">
          {VIEWS.map(([v, label]) => (
            <button
              key={v}
              role="tab"
              aria-selected={view === v}
              className={cn('rounded px-3 py-1 text-sm', view === v ? 'bg-accent/15 text-fg' : 'text-fg-muted hover:text-fg')}
              onClick={() => setParam('view', v)}
            >
              <UiText text={label} />
            </button>
          ))}
        </div>
        <label className="sr-only" htmlFor="kind-filter">Document type</label>
        <Select id="kind-filter" className="w-44" value={kind} onChange={(e) => setParam('kind', e.target.value)}>
          <option value="">All types</option>
          <option value={l.charge.kind}>{l.charge.plural}</option>
          <option value={l.credit.kind}>{l.credit.plural}</option>
        </Select>
      </div>
      <FilterBar
        label={`Filter ${l.docsTitle.toLowerCase()}`}
        search={typed}
        onSearch={setTyped}
        searchPlaceholder={`Number, reference or ${l.contact.toLowerCase()}`}
        active={active}
        onClearAll={() => {
          setTyped('');
          setAmounts({ min: '', max: '' });
          setParams({ q: '', from: '', to: '', min: '', max: '' });
        }}
      >
        <DateRangeField label="Issue date" from={from} to={to} today={today()} fiscalYearStartMonth={org.fiscalYearStartMonth} onChange={(r) => setParams({ from: r.from, to: r.to })} />
        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            setParams({ min: money.test(amounts.min) ? amounts.min : '', max: money.test(amounts.max) ? amounts.max : '' });
          }}
        >
          <div className="flex flex-col gap-1.5">
            <label htmlFor="total-min" className="text-xs font-medium uppercase tracking-wide text-fg-muted">Total from</label>
            <Input id="total-min" inputMode="decimal" className="w-32" value={amounts.min} onChange={(e) => setAmounts({ ...amounts, min: e.target.value })} />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="total-max" className="text-xs font-medium uppercase tracking-wide text-fg-muted">Total up to</label>
            <Input id="total-max" inputMode="decimal" className="w-32" value={amounts.max} onChange={(e) => setAmounts({ ...amounts, max: e.target.value })} />
          </div>
          <Button type="submit" variant="secondary">Apply amounts</Button>
        </form>
      </FilterBar>
      <Card>
        {q.error ? (
          <ErrorState title="Could not load documents" error={q.error as Error} onRetry={() => void q.refetch()} retrying={q.isFetching} />
        ) : !q.data ? (
          <LoadingState label={`Loading ${l.docsTitle.toLowerCase()}`} />
        ) : q.data.items.length === 0 ? (
          <EmptyState title="Nothing here">No {l.charge.plural.toLowerCase()} or {l.credit.plural.toLowerCase()} match {active.length ? 'these filters' : 'this filter'}.</EmptyState>
        ) : (
          <DocumentsTable l={l} orgId={orgId} items={q.data.items} currency={org.functionalCurrency} sort={sort} onSort={(v) => setParam('sort', v)} />
        )}
        {q.data && q.data.total > PAGE ? (
          <div className="flex items-center justify-between border-t border-line px-4 py-3 text-sm text-fg-muted">
            <span>Page {page + 1} of {pages} · {q.data.total} documents</span>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Previous</Button>
              <Button variant="secondary" size="sm" disabled={page + 1 >= pages} onClick={() => setPage((p) => p + 1)}>Next</Button>
            </div>
          </div>
        ) : null}
      </Card>
    </>
  );
}

export function DocumentsList({ l }: { l: LedgerConfig }) {
  return (
    <Suspense>
      <List l={l} />
    </Suspense>
  );
}
