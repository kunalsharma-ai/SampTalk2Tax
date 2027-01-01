import { useContext, type ReactNode } from 'react';
import { cn } from './cn';
import { Badge, Card } from './surface';
import { tx, UiTextContext } from './text';

export type Confidence = 'HIGH' | 'MEDIUM' | 'LOW';
const CONFIDENCE: Record<Confidence, { label: string; tone: 'positive' | 'warning' | 'negative' }> = {
  HIGH: { label: 'High confidence', tone: 'positive' },
  MEDIUM: { label: 'Medium confidence', tone: 'warning' },
  LOW: { label: 'Low confidence', tone: 'negative' },
};

/** How sure an AI proposal is, in words as well as colour (DS-015). */
export function ConfidenceBadge({ level }: { level: Confidence }) {
  return <Badge tone={CONFIDENCE[level].tone}>{tx(CONFIDENCE[level].label)}</Badge>;
}

/** The mark that says something came from AI, so it is never mistaken for a figure from the books. */
export function AiMark({ children = 'AI suggestion' }: { children?: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-violet/30 bg-violet/10 px-2 py-0.5 text-caption font-medium text-violet">
      <svg aria-hidden viewBox="0 0 16 16" className="h-3 w-3" fill="currentColor">
        <path d="M8 1l1.6 4.4L14 7l-4.4 1.6L8 13l-1.6-4.4L2 7l4.4-1.6z" />
      </svg>
      {tx(children)}
    </span>
  );
}

export interface AiCheck {
  label: string;
  ok: boolean;
}

/**
 * AI recommendation card (DS-015): one proposal from an AI agent, marked as AI, with how sure it is,
 * why it was suggested, the checks it passed or failed against the books, and the person's actions.
 * Nothing changes until a person acts; `approvalNote` says what acting does.
 */
export function AiRecommendationCard({
  title,
  confidence,
  status,
  reason,
  checks,
  meta,
  actions,
  approvalNote = 'Nothing changes until a person accepts it.',
  className,
  ariaLabel,
  children,
}: {
  title: string;
  /** The card's accessible name, when the title alone does not say which record it is about. */
  ariaLabel?: string;
  confidence?: Confidence | null;
  status?: ReactNode;
  reason?: ReactNode;
  checks?: AiCheck[];
  meta?: ReactNode;
  actions?: ReactNode;
  approvalNote?: string | null;
  className?: string;
  children?: ReactNode;
}) {
  const t = useContext(UiTextContext);
  const failed = (checks ?? []).filter((c) => !c.ok).length;
  return (
    <Card role="article" aria-label={ariaLabel ?? `${t('AI suggestion')}: ${t(title)}`} className={cn('relative overflow-hidden p-4', className)}>
      <span aria-hidden className="absolute inset-y-0 inset-s-0 w-1 bg-gradient-to-b from-violet to-accent" />
      <div className="flex flex-wrap items-center gap-2">
        <AiMark />
        {confidence ? <ConfidenceBadge level={confidence} /> : null}
        {status}
      </div>
      <h3 className="mt-2 text-sm font-semibold text-fg">{tx(title)}</h3>
      {children ? <div className="mt-1 text-sm">{children}</div> : null}
      {reason ? (
        <p className="mt-2 text-sm text-fg-muted">
          <span className="text-fg-faint">{tx('Why: ')}</span>
          {reason}
        </p>
      ) : null}
      {checks?.length ? (
        <ul className="mt-2 flex flex-col gap-0.5 text-xs" aria-label={failed ? `${t('Checks against the books')}: ${failed} ${t('failed')}` : t('Checks against the books')}>
          {checks.map((c) => (
            <li key={c.label} className={cn('flex gap-1.5', c.ok ? 'text-fg-muted' : 'text-negative')}>
              <span aria-hidden>{c.ok ? '✓' : '✕'}</span>
              <span>
                <span className="sr-only">{c.ok ? t('Passed: ') : t('Failed: ')}</span>
                {tx(c.label)}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {meta ? <div className="mt-2 text-xs text-fg-faint">{meta}</div> : null}
      {actions || approvalNote ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
          {approvalNote ? <p className="text-xs text-fg-faint">{tx(approvalNote)}</p> : <span />}
          {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
        </div>
      ) : null}
    </Card>
  );
}

export type AgentTone = 'positive' | 'negative' | 'warning' | 'neutral' | 'accent';
const DOT: Record<AgentTone, string> = { positive: 'bg-positive', negative: 'bg-negative', warning: 'bg-warning', neutral: 'bg-fg-faint', accent: 'bg-accent' };

/**
 * Agent status indicator (DS-016): a dot and a word for what an AI agent is doing. The dot pulses
 * only while the agent works, and not at all for people who asked for less motion.
 */
export function AgentStatusIndicator({ name, label, tone, active, detail, compact }: { name: string; label: string; tone: AgentTone; active?: boolean; detail?: string; compact?: boolean }) {
  const t = useContext(UiTextContext);
  return (
    <span
      role="status"
      aria-label={`${t(name)}: ${t(label)}${detail ? `. ${t(detail)}` : ''}`}
      title={detail ? t(detail) : undefined}
      className="inline-flex items-center gap-1.5 text-xs"
      data-agent-state={label}
    >
      <span aria-hidden className="relative inline-flex h-2 w-2">
        {active ? <span className={cn('absolute inline-flex h-full w-full rounded-full opacity-60 motion-safe:animate-ping', DOT[tone])} /> : null}
        <span className={cn('relative inline-flex h-2 w-2 rounded-full', DOT[tone])} />
      </span>
      {compact ? null : <span className="text-fg-muted">{tx(name)}</span>}
      <span
        className={cn(
          'font-medium',
          tone === 'negative' ? 'text-negative' : tone === 'warning' ? 'text-warning' : tone === 'positive' ? 'text-positive' : tone === 'accent' ? 'text-accent' : 'text-fg-muted',
        )}
      >
        {tx(label)}
      </span>
    </span>
  );
}
