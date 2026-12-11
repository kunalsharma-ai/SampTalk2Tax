import type { ReactNode } from 'react';
import { Button } from './button';
import { cn } from './cn';
import { tx } from './text';

/**
 * Loading state (DS-026): placeholder rows the shape of what is coming, announced once to screen
 * readers. Still under reduced motion (the shimmer is a CSS animation the motion setting turns off).
 */
export function LoadingState({ label = 'Loading', rows = 4, className }: { label?: string; rows?: number; className?: string }) {
  return (
    <div role="status" aria-live="polite" aria-busy="true" className={cn('flex flex-col gap-3 px-5 py-6', className)}>
      <span className="sr-only">{tx(label)}…</span>
      {Array.from({ length: Math.max(1, Math.min(rows, 12)) }, (_, i) => (
        <div key={i} aria-hidden="true" className="t2t-skeleton h-4 rounded bg-surface-hover" style={{ width: `${92 - ((i * 17) % 40)}%` }} />
      ))}
    </div>
  );
}

/**
 * Error state (DS-027): what failed, the reason the server gave, and a way to try again. Uses
 * role="alert" so it is read out when it appears.
 */
export function ErrorState({ title, error, onRetry, retrying, children }: { title: string; error?: Error | string | null; onRetry?: () => void; retrying?: boolean; children?: ReactNode }) {
  const message = typeof error === 'string' ? error : error?.message;
  return (
    <div role="alert" className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
      <p className="text-sm font-semibold text-negative">{tx(title)}</p>
      {message ? <p className="max-w-md text-sm text-fg-muted">{message}</p> : null}
      {children}
      {onRetry ? (
        <Button variant="secondary" size="sm" className="mt-2" loading={retrying} onClick={onRetry}>
          {tx('Try again')}
        </Button>
      ) : null}
    </div>
  );
}
