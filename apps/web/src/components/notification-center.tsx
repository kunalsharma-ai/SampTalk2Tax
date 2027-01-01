'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge, Button, cn, ErrorState, LoadingState } from '@talk2tax/ui';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { dateTime } from '@/lib/format';
import { useT } from '@/lib/i18n';

type Level = 'critical' | 'warning' | 'info';
interface Notice {
  kind: 'ALERT' | 'APPROVAL' | 'TASK';
  id: string;
  title: string;
  detail: string | null;
  level: Level;
  at: string;
  href: string;
  unread: boolean;
}
interface Center {
  items: Notice[];
  unread: number;
  total: number;
  critical: number;
  counts: Record<Notice['kind'], number>;
  seenAt: string | null;
  sources: Notice['kind'][];
}

const KIND: Record<Notice['kind'], string> = { ALERT: 'Alert', APPROVAL: 'Approval', TASK: 'Task' };
const TONE: Record<Level, 'negative' | 'warning' | 'neutral'> = { critical: 'negative', warning: 'warning', info: 'neutral' };
const LEVEL: Record<Level, string> = { critical: 'Critical', warning: 'Needs attention', info: 'For information' };

/**
 * The notification center (DS-019/DS-020): a bell in the header with the number of unread
 * notices; it opens a panel of the person's tasks, approvals they can give and active alerts.
 */
export function NotificationCenter({ orgId }: { orgId: string }) {
  const t = useT();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const key = ['notifications', orgId];
  const q = useQuery({ queryKey: key, queryFn: () => api<Center>(`/v1/orgs/${orgId}/notifications`), refetchInterval: 60_000 });
  const seen = useMutation({ mutationFn: () => api<Center>(`/v1/orgs/${orgId}/notifications/seen`, { method: 'POST' }), onSuccess: (c) => qc.setQueryData(key, c) });

  useEffect(() => {
    if (!open) return;
    panel.current?.focus();
    const close = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        button.current?.focus();
      }
    };
    const outside = (e: MouseEvent) => {
      if (!panel.current?.contains(e.target as Node) && !button.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('keydown', close);
    document.addEventListener('mousedown', outside);
    return () => {
      document.removeEventListener('keydown', close);
      document.removeEventListener('mousedown', outside);
    };
  }, [open]);

  const unread = q.data?.unread ?? 0;
  const label = unread ? t('Notifications, {n} unread', { n: unread }) : t('Notifications');
  return (
    <div className="relative">
      <button
        ref={button}
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => {
          setOpen((v) => !v);
          void q.refetch();
        }}
        className="relative rounded p-2 text-fg-muted hover:bg-surface-hover hover:text-fg"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        {unread ? (
          <span
            aria-hidden="true"
            data-testid="notification-count"
            className={cn('absolute -inset-e-0.5 -top-0.5 min-w-4 rounded-full px-1 text-center text-micro font-semibold leading-4 text-white', q.data?.critical ? 'bg-negative' : 'bg-accent')}
          >
            {unread > 99 ? '99+' : unread}
          </span>
        ) : null}
      </button>
      {open ? (
        <div
          ref={panel}
          role="dialog"
          aria-label={t('Notifications')}
          tabIndex={-1}
          className="absolute inset-e-0 top-11 z-40 w-[min(26rem,calc(100vw-2rem))] rounded-[var(--t2t-radius-lg)] border border-line bg-surface shadow-[var(--t2t-shadow)] focus:outline-none"
        >
          <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
            <h2 className="text-sm font-semibold">{t('Notifications')}</h2>
            <Button variant="ghost" size="sm" disabled={!unread} loading={seen.isPending} onClick={() => seen.mutate()}>
              {t('Mark all as seen')}
            </Button>
          </div>
          {q.error ? (
            <ErrorState title="Could not load notifications" error={q.error as Error} onRetry={() => void q.refetch()} retrying={q.isFetching} />
          ) : !q.data ? (
            <LoadingState label="Loading notifications" rows={3} />
          ) : q.data.items.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-fg-muted">{t('Nothing needs your attention right now.')}</p>
          ) : (
            <ul className="max-h-[60vh] divide-y divide-line overflow-y-auto" aria-label={t('Notifications')}>
              {q.data.items.map((n) => (
                <li key={`${n.kind}-${n.id}`}>
                  <Link href={`/orgs/${orgId}${n.href}`} onClick={() => setOpen(false)} className={cn('block px-4 py-3 hover:bg-surface-hover', n.unread && 'bg-accent/5')}>
                    <span className="flex items-center gap-2">
                      {n.unread ? <span className="h-2 w-2 shrink-0 rounded-full bg-accent" aria-label={t('Unread')} role="img" /> : null}
                      <Badge tone={TONE[n.level]}>{t(KIND[n.kind])}</Badge>
                      <span className="sr-only">{t(LEVEL[n.level])}</span>
                      <span className="ms-auto text-xs text-fg-faint">{dateTime(n.at)}</span>
                    </span>
                    <span className="mt-1 block text-sm text-fg">{n.title}</span>
                    {n.detail ? <span className="mt-0.5 block text-xs text-fg-muted">{n.detail}</span> : null}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap gap-3 border-t border-line px-4 py-3 text-xs">
            {q.data?.sources.includes('TASK') ? (
              <Link className="underline" href={`/orgs/${orgId}/tasks`} onClick={() => setOpen(false)}>
                {t('My tasks')}
              </Link>
            ) : null}
            {q.data?.sources.includes('APPROVAL') ? (
              <Link className="underline" href={`/orgs/${orgId}/approvals`} onClick={() => setOpen(false)}>
                {t('Approvals')}
              </Link>
            ) : null}
            {q.data?.sources.includes('ALERT') ? (
              <Link className="underline" href={`/orgs/${orgId}/alerts`} onClick={() => setOpen(false)}>
                {t('Alerts')}
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
