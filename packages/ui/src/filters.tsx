'use client';
import { useContext, useId, type ReactNode } from 'react';
import { Button } from './button';
import { cn } from './cn';
import { Input, Select } from './form';
import { DATE_PRESET_LABEL, DATE_PRESETS, presetFor, presetRange, type DatePreset } from './date-range';
import { tx, UiTextContext } from './text';

export interface ActiveFilter {
  key: string;
  /** What the chip says, like "Total from 5,000". */
  label: string;
  onClear: () => void;
}

/**
 * Advanced filters (DS-008): a search box, any further fields, and a chip for each filter in force
 * with a way to clear it or all of them. Fields are passed as children so each list keeps its own.
 */
export function FilterBar({
  label = 'Filters',
  search,
  onSearch,
  searchPlaceholder,
  children,
  active,
  onClearAll,
}: {
  label?: string;
  search: string;
  onSearch: (v: string) => void;
  searchPlaceholder?: string;
  children?: ReactNode;
  active: ActiveFilter[];
  onClearAll?: () => void;
}) {
  const id = useId();
  const t = useContext(UiTextContext);
  return (
    <section aria-label={t(label)} className="mb-4 rounded-[var(--t2t-radius-lg)] border border-line bg-surface p-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex min-w-56 flex-1 flex-col gap-1.5">
          <label htmlFor={`${id}-q`} className="text-xs font-medium uppercase tracking-wide text-fg-muted">
            {tx('Search')}
          </label>
          <Input id={`${id}-q`} type="search" value={search} placeholder={searchPlaceholder} maxLength={100} onChange={(e) => onSearch(e.target.value)} />
        </div>
        {children}
      </div>
      {active.length ? (
        <div className="mt-3 flex flex-wrap items-center gap-2" aria-label={t('Filters in use')} role="group">
          {active.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={f.onClear}
              aria-label={`${t('Remove filter')}: ${f.label}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-accent/10 px-2.5 py-1 text-xs text-fg hover:bg-accent/20"
            >
              {f.label} <span aria-hidden="true">×</span>
            </button>
          ))}
          {onClearAll && active.length > 1 ? (
            <Button variant="ghost" size="sm" onClick={onClearAll}>
              {tx('Clear all')}
            </Button>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

/**
 * Date selector (DS-011): a preset (this month, quarter, financial year…) or any from/to pair.
 * Quarters and years follow the organisation's financial year.
 */
export function DateRangeField({
  from,
  to,
  onChange,
  today,
  fiscalYearStartMonth = 1,
  label = 'Dates',
  className,
}: {
  from: string;
  to: string;
  onChange: (r: { from: string; to: string }) => void;
  today: string;
  fiscalYearStartMonth?: number;
  label?: string;
  className?: string;
}) {
  const id = useId();
  const preset = from && to ? presetFor(from, to, today, fiscalYearStartMonth) : null;
  return (
    <fieldset className={cn('flex flex-wrap items-end gap-2', className)}>
      <legend className="sr-only">{tx(label)}</legend>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-p`} className="text-xs font-medium uppercase tracking-wide text-fg-muted">
          {tx(label)}
        </label>
        <Select
          id={`${id}-p`}
          className="w-48"
          value={preset ?? (from || to ? 'custom' : '')}
          onChange={(e) => {
            const v = e.target.value;
            if (!v) onChange({ from: '', to: '' });
            else if (v !== 'custom') onChange(presetRange(v as DatePreset, today, fiscalYearStartMonth));
          }}
        >
          <option value="">{tx('Any date')}</option>
          {DATE_PRESETS.map((p) => (
            <option key={p} value={p}>
              {tx(DATE_PRESET_LABEL[p])}
            </option>
          ))}
          <option value="custom">{tx('Custom dates')}</option>
        </Select>
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-f`} className="text-xs font-medium uppercase tracking-wide text-fg-muted">
          {tx('From')}
        </label>
        <Input id={`${id}-f`} type="date" className="w-40" value={from} max={to || undefined} onChange={(e) => onChange({ from: e.target.value, to })} />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-t`} className="text-xs font-medium uppercase tracking-wide text-fg-muted">
          {tx('To date')}
        </label>
        <Input id={`${id}-t`} type="date" className="w-40" value={to} min={from || undefined} onChange={(e) => onChange({ from, to: e.target.value })} />
      </div>
    </fieldset>
  );
}
