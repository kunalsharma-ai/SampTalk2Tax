'use client';
import { Badge, cn } from '@talk2tax/ui';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useT } from '@/lib/i18n';
import { groupOrgs, matchOrgs, switchTarget } from '@/lib/org-switch';
import type { Org } from '@/lib/types';

/**
 * Organisation switcher (DS-013): the current organisation with its country, currency and role;
 * opened, a searchable list of every organisation the person belongs to, real ones before
 * demonstrations, each with what would stop them working there. Switching keeps the section the
 * person is in. Keyboard: arrows move, Enter switches, Escape closes.
 */
export function OrgSwitcher({ orgs, current }: { orgs: Org[]; current: Org | undefined }) {
  const t = useT();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();
  const list = useMemo(() => {
    const all = current && !orgs.some((o) => o.id === current.id) ? [...orgs, current] : orgs;
    return groupOrgs(matchOrgs(all, query));
  }, [orgs, current, query]);
  const flat = list.flatMap((g) => g.orgs);

  useEffect(() => {
    if (!open) return;
    setActive(
      Math.max(
        0,
        flat.findIndex((o) => o.id === current?.id),
      ),
    );
    input.current?.focus();
    const away = (e: MouseEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', away);
    return () => document.removeEventListener('mousedown', away);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset the highlight only when the list opens
  }, [open]);
  useEffect(() => setActive(0), [query]);
  useEffect(() => {
    if (open) document.getElementById(`${listId}-${flat[active]?.id}`)?.scrollIntoView({ block: 'nearest' });
  }, [active, open, flat, listId]);

  const close = () => {
    setOpen(false);
    setQuery('');
    button.current?.focus();
  };
  const choose = (o: Org) => {
    setOpen(false);
    setQuery('');
    if (o.id !== current?.id) router.push(switchTarget(pathname, o.id));
  };

  return (
    <div ref={root} className="relative min-w-0">
      <button
        ref={button}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex min-w-0 max-w-[55vw] items-center gap-2 rounded-[var(--t2t-radius-md)] border border-line bg-surface px-3 py-1.5 text-sm text-fg hover:bg-surface-hover"
      >
        <span className="sr-only">{t('Organisation')}: </span>
        <span className="truncate font-medium">{current?.name ?? t('Organisation')}</span>
        {current ? (
          <span className="hidden shrink-0 text-xs text-fg-muted md:inline">
            {current.countryCode} · {current.functionalCurrency}
          </span>
        ) : null}
        <span className="sr-only"> ({t('Switch organisation')})</span>
        <span aria-hidden className="text-fg-faint">
          ▾
        </span>
      </button>
      {open ? (
        <div
          role="dialog"
          aria-label={t('Switch organisation')}
          className="absolute inset-s-0 top-full z-40 mt-1 w-[min(420px,calc(100vw-32px))] rounded-[var(--t2t-radius-lg)] border border-line bg-surface-raised p-2 shadow-2xl"
        >
          <input
            ref={input}
            role="combobox"
            aria-expanded
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={flat[active] ? `${listId}-${flat[active]!.id}` : undefined}
            aria-label={t('Find an organisation')}
            placeholder={t('Name, country or currency')}
            value={query}
            maxLength={100}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActive((i) => Math.min(flat.length - 1, i + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActive((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter') {
                e.preventDefault();
                if (flat[active]) choose(flat[active]!);
              } else if (e.key === 'Escape') {
                e.preventDefault();
                close();
              }
            }}
            className="w-full rounded-[var(--t2t-radius-md)] border border-line bg-surface px-3 py-2 text-sm"
          />
          <div id={listId} role="listbox" aria-label={t('Organisations')} className="mt-2 max-h-[60vh] overflow-y-auto">
            {list.length === 0 ? <p className="px-2 py-3 text-sm text-fg-muted">{t('No organisation matches.')}</p> : null}
            {list.map((g) => (
              <div key={g.label} role="group" aria-label={t(g.label)}>
                <p aria-hidden className="px-2 pb-1 pt-2 text-caption font-semibold uppercase tracking-wide text-fg-faint">
                  {t(g.label)}
                </p>
                {g.orgs.map((o) => {
                  const i = flat.indexOf(o);
                  const blocked = o.accessRefused ?? (o.twoStep?.required && !o.twoStep.satisfied ? t('Needs two-step sign-in') : null);
                  return (
                    <div
                      key={o.id}
                      id={`${listId}-${o.id}`}
                      role="option"
                      aria-selected={o.id === current?.id}
                      onMouseEnter={() => setActive(i)}
                      onClick={() => choose(o)}
                      className={cn('flex cursor-pointer items-start gap-2 rounded-[var(--t2t-radius-md)] px-2 py-2 text-sm', i === active && 'bg-surface-hover')}
                    >
                      <span aria-hidden className="mt-0.5 w-4 text-accent">
                        {o.id === current?.id ? '✓' : ''}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{o.name}</span>
                        <span className="block text-xs text-fg-muted">
                          {o.countryCode} · {o.functionalCurrency}
                          {o.dataRegion && !o.dataRegion.here ? ` · ${t('Data in')} ${o.dataRegion.name}` : ''}
                          {o.viaSupport ? ` · ${t('Support access')}` : ''}
                        </span>
                        {blocked ? <span className="block text-xs text-warning">{blocked}</span> : null}
                        {o.suspended ? <span className="block text-xs text-negative">{t('Suspended: read only')}</span> : null}
                      </span>
                      <Badge tone="violet">{t(o.role)}</Badge>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-2 border-t border-line pt-2 text-sm">
            <Link href="/onboarding" className="rounded px-2 py-1 text-accent hover:bg-surface-hover" onClick={() => setOpen(false)}>
              {t('+ New organisation…')}
            </Link>
            <Link href="/onboarding/demo" className="rounded px-2 py-1 text-accent hover:bg-surface-hover" onClick={() => setOpen(false)}>
              {t('+ Demonstration organisation…')}
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
