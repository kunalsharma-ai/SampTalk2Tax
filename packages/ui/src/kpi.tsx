import type { ReactNode } from 'react';
import { Card } from './surface';
import { cn } from './cn';
import { tx } from './text';

export interface KpiChange {
  /** Percentage as a string, like "15.0" or "-4.2"; null when there is no base to compare with. */
  percent: string | null;
  direction: 'up' | 'down' | 'flat' | null;
  /** True when the move is good news for this measure, false when bad, null when neither. */
  good: boolean | null;
}

/**
 * The line under a KPI. Drawn from figures the caller already has; the points only shape the line,
 * so they may be approximate.
 */
function Sparkline({ points }: { points: readonly number[] }) {
  if (points.length < 2) return null;
  const w = 120;
  const h = 32;
  const min = Math.min(...points); // not money
  const max = Math.max(...points); // not money
  const span = max - min || 1; // not money
  const d = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${((i / (points.length - 1)) * w).toFixed(1)},${(h - 2 - ((p - min) / span) * (h - 4)).toFixed(1)}`).join(' '); // not money
  return (
    <svg aria-hidden="true" viewBox={`0 0 ${w} ${h}`} className="mt-3 h-8 w-full text-accent" preserveAspectRatio="none">
      <path d={d} fill="none" stroke="currentColor" strokeWidth="1.6" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * A financial KPI card (DS-005/DS-006): the figure, how it moved against the comparison period
 * (green when that is good news for this measure, red when not) and a small line of the recent
 * periods. The move is also written out for screen readers.
 */
export function KpiCard({
  label,
  value,
  change,
  comparison,
  points = [],
  footer,
}: {
  label: string;
  value: ReactNode;
  change?: KpiChange | null;
  comparison?: string;
  points?: readonly number[];
  footer?: ReactNode;
}) {
  const arrow = change?.direction === 'up' ? '▲' : change?.direction === 'down' ? '▼' : change?.direction === 'flat' ? '■' : null;
  const tone = change?.good === true ? 'text-positive' : change?.good === false ? 'text-negative' : 'text-fg-muted';
  const words = change?.direction === 'up' ? 'Up' : change?.direction === 'down' ? 'Down' : change?.direction === 'flat' ? 'No change' : null;
  return (
    <Card className="px-5 py-4" role="group" aria-label={label}>
      <p className="text-xs font-medium uppercase tracking-wide text-fg-muted">{tx(label)}</p>
      <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-fg">{value}</p>
      {change && words ? (
        <p className={cn('mt-1 text-xs font-medium', tone)} data-testid="kpi-change">
          <span aria-hidden="true">{arrow} </span>
          {tx(words)}
          {change.percent !== null && change.direction !== 'flat' ? ` ${change.percent.replace(/^-/, '')}%` : ''}
          {comparison ? <span className="font-normal text-fg-muted"> {tx(comparison)}</span> : null}
        </p>
      ) : comparison ? (
        <p className="mt-1 text-xs text-fg-muted">{tx('Nothing to compare with yet')}</p>
      ) : null}
      <Sparkline points={points} />
      {footer ? <div className="mt-2 text-xs text-fg-muted">{footer}</div> : null}
    </Card>
  );
}
