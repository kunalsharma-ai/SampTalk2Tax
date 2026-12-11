'use client';
import { useQuery } from '@tanstack/react-query';
import { AgentStatusIndicator, type AgentTone } from '@talk2tax/ui';
import Link from 'next/link';
import { api } from '@/lib/api';
import { useOrg } from '@/lib/org';

export type AgentKey = 'COPILOT' | 'COLLECTIONS' | 'BANKING' | 'CLOSE' | 'CFO';
export interface AgentStatusRow {
  key: AgentKey;
  name: string;
  link: string;
  state: string;
  label: string;
  tone: AgentTone;
  active: boolean;
  detail: string;
  running: number;
  waiting: number;
  recentFailures: number;
}

/** Each AI agent's status (DS-016); checked every 10 seconds while one is working, else every minute. */
export function useAgentStatus() {
  const { orgId } = useOrg();
  return useQuery({
    queryKey: ['agent-status', orgId],
    queryFn: () => api<{ agents: AgentStatusRow[] }>(`/v1/orgs/${orgId}/ai-control/status`),
    refetchInterval: (q) => (q.state.data?.agents.some((a) => a.active) ? 10_000 : 60_000),
    retry: false,
  });
}

/** One agent's status, for the header of the page where it works. */
export function AgentStatusChip({ agent }: { agent: AgentKey }) {
  const s = useAgentStatus().data?.agents.find((a) => a.key === agent);
  if (!s) return null;
  return (
    <span className="inline-flex items-center rounded-full border border-line bg-surface px-3 py-1" data-testid={`agent-status-${agent}`}>
      <AgentStatusIndicator name={s.name} label={s.label} tone={s.tone} active={s.active} detail={s.detail} />
    </span>
  );
}

/** Every agent's status, each linking to where it works. */
export function AgentStatusStrip() {
  const { orgId } = useOrg();
  const q = useAgentStatus();
  if (!q.data) return null;
  return (
    <ul aria-label="AI agents now" className="mb-6 flex flex-wrap gap-2">
      {q.data.agents.map((s) => (
        <li key={s.key}>
          <Link
            href={`/orgs/${orgId}${s.link}`}
            className="inline-flex items-center rounded-full border border-line bg-surface px-3 py-1.5 hover:bg-surface-hover"
            data-testid={`agent-status-${s.key}`}
          >
            <AgentStatusIndicator name={s.name} label={s.label} tone={s.tone} active={s.active} detail={s.detail} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
