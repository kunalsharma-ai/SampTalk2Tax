'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Card, CardHeader } from '@talk2tax/ui';
import { ErrorAlert } from '@/components/budgets/error-alert';
import { api } from '@/lib/api';

export interface RecoveryBrief {
  id: string;
  current: boolean;
  summary: string;
  steps: { text: string; actionId: string | null; optionKey: string | null }[];
  risks: string[];
  issues: string[];
  model: string;
  createdBy: string | null;
  createdAt: string;
}
interface BriefResponse {
  brief: RecoveryBrief | null;
  ai: { available: boolean; reason: string | null };
}

export const recoveryBriefKey = (orgId: string, planId: string) => ['recovery-brief', orgId, planId];

/**
 * RECOV-001: a brief on the recovery plan written by AI from the plan's own figures, actions and
 * remaining options. Advice only; parts that quoted numbers not in the plan were left out.
 */
export function RecoveryBriefCard({ orgId, planId, base, canAsk, titles }: { orgId: string; planId: string; base: string; canAsk: boolean; titles: Record<string, string> }) {
  const qc = useQueryClient();
  const key = recoveryBriefKey(orgId, planId);
  const q = useQuery({ queryKey: key, queryFn: () => api<BriefResponse>(`${base}/ai-brief`) });
  const write = useMutation({ mutationFn: () => api<{ brief: RecoveryBrief }>(`${base}/ai-brief`, { method: 'POST' }), onSuccess: () => qc.invalidateQueries({ queryKey: key }) });
  const b = q.data?.brief;
  const ai = q.data?.ai;
  return (
    <Card className="p-4" aria-label="Written recovery brief">
      <CardHeader
        title="Written recovery brief"
        description="A summary, next steps and risks written by AI from this plan's figures, actions and the options left. Advice only: nothing in the plan changes."
        actions={
          canAsk && ai?.available ? (
            <Button variant="secondary" disabled={write.isPending} onClick={() => write.mutate()}>
              {write.isPending ? 'Writing…' : b ? 'Write a new brief' : 'Write a brief'}
            </Button>
          ) : null
        }
      />
      <ErrorAlert title="Could not write the brief" error={q.error ?? write.error} />
      {ai && !ai.available && ai.reason ? <p className="text-sm text-fg-muted">{ai.reason}</p> : null}
      {!b && ai?.available ? <p className="text-sm text-fg-muted">{canAsk ? 'No brief yet. Ask for one when the plan has its actions.' : 'No brief yet.'}</p> : null}
      {b ? (
        <div className="space-y-3 text-sm">
          {!b.current ? <Alert tone="warning">The plan has changed since this brief was written. Write a new one to bring it up to date.</Alert> : null}
          <p>{b.summary}</p>
          {b.steps.length ? (
            <div>
              <h3 className="font-medium">Next steps</h3>
              <ol className="ml-5 list-decimal space-y-1" aria-label="Next steps">
                {b.steps.map((s, i) => (
                  <li key={i}>
                    {s.text}
                    {s.actionId && titles[s.actionId] ? <span className="text-fg-muted"> (action: {titles[s.actionId]})</span> : null}
                    {!s.actionId && s.optionKey && titles[s.optionKey] ? <span className="text-fg-muted"> (option: {titles[s.optionKey]})</span> : null}
                  </li>
                ))}
              </ol>
            </div>
          ) : null}
          {b.risks.length ? (
            <div>
              <h3 className="font-medium">Risks</h3>
              <ul className="ml-5 list-disc space-y-1" aria-label="Brief risks">
                {b.risks.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {b.issues.length ? <p className="text-fg-muted">Left out: {b.issues.join('; ')}.</p> : null}
          <p className="text-caption text-fg-muted">
            Written by AI ({b.model}){b.createdBy ? ` for ${b.createdBy}` : ''} on {new Date(b.createdAt).toLocaleString()}. Check it before acting on it.
          </p>
        </div>
      ) : null}
    </Card>
  );
}
