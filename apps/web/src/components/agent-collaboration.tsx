'use client';
import { Card, CardHeader, cn } from '@talk2tax/ui';
import { Fragment } from 'react';
import { handoffs, type AiAgentView, type HandoffStage } from '@/lib/ai-control';

const NODE: Record<HandoffStage['who'], string> = {
  agent: 'border-violet/40 bg-violet/10 text-violet',
  person: 'border-warning/40 bg-warning/10 text-warning',
  result: 'border-positive/40 bg-positive/10 text-positive',
};
const WHO: Record<HandoffStage['who'], string> = { agent: 'AI', person: 'Person', result: 'Outcome' };

/**
 * Agent collaboration (DS-033): every AI agent's work drawn as hand-offs from the agent to the
 * person who decides and on to the outcome. Work in hand flows along the links (still when motion
 * is reduced); each lane is also read out as a sentence.
 */
export function AgentCollaboration({ agents, days }: { agents: AiAgentView[]; days: number }) {
  return (
    <Card className="mb-4 p-4" role="region" aria-label="Agents and people">
      <CardHeader
        title="Agents and people"
        description={`How each agent's work passes to a person and on to the books, over the last ${days} days. Nothing reaches the books or a customer without a person.`}
      />
      <ul className="mt-2 flex flex-col gap-3">
        {agents.map((a) => {
          const h = handoffs(a);
          const said = h.stages.map((s) => `${s.label}${s.count != null ? ` ${s.count}` : ''} (${s.detail})`).join(', then ');
          return (
            <li key={a.key} aria-label={`${a.name}: ${said}`} data-moving={h.moving ? 'true' : undefined} className="grid grid-cols-1 items-center gap-2 md:grid-cols-[180px_1fr]">
              <span className="text-sm font-medium">{a.name}</span>
              <span aria-hidden className="flex items-center">
                {h.stages.map((s, i) => (
                  <Fragment key={s.label}>
                    {i > 0 ? (
                      <span className="relative mx-1 h-0.5 min-w-6 flex-1 overflow-hidden rounded bg-line">
                        {h.moving ? <span className="t2t-handoff absolute inset-y-0 inset-s-0 w-1/3 rounded bg-accent/70" /> : null}
                      </span>
                    ) : null}
                    <span className={cn('flex min-w-0 shrink-0 flex-col rounded-[var(--t2t-radius-md)] border px-3 py-1.5', NODE[s.who])}>
                      <span className="text-micro font-semibold uppercase tracking-wide">{WHO[s.who]}</span>
                      <span className="text-xs font-medium text-fg">
                        {s.label}
                        {s.count != null ? <span className="num ms-1">{s.count}</span> : null}
                      </span>
                      <span className="text-caption text-fg-muted">{s.detail}</span>
                    </span>
                  </Fragment>
                ))}
              </span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
