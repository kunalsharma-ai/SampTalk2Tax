'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Alert, Badge, Button, Card, CardHeader } from '@talk2tax/ui';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ErrorAlert } from '@/components/budgets/error-alert';
import { PageHeader } from '@/components/shell';
import { api } from '@/lib/api';
import { dateTime } from '@/lib/format';
import { type ModuleChoice, useOrgModules } from '@/lib/operations';
import { useOrg } from '@/lib/org';

/**
 * Modules (NAV-048): which parts of the menu this organisation shows. Owners and admins turn
 * optional modules off; the books, reports and governance are always on. Nothing is deleted.
 */
export default function ModulesPage() {
  const { org, orgId } = useOrg();
  const qc = useQueryClient();
  const q = useOrgModules(orgId);
  const [hidden, setHidden] = useState<string[] | null>(null);
  useEffect(() => {
    if (q.data && hidden === null) setHidden(q.data.hidden);
  }, [q.data, hidden]);
  const save = useMutation({
    mutationFn: (next: string[]) => api<ModuleChoice>(`/v1/orgs/${orgId}/modules`, { method: 'PUT', body: { hidden: next } }),
    onSuccess: (m) => {
      qc.setQueryData(['org-modules', orgId], m);
      setHidden(m.hidden);
    },
  });
  if (!org) return null;
  const m = q.data;
  const chosen = hidden ?? m?.hidden ?? [];
  const changed = !!m && (chosen.length !== m.hidden.length || chosen.some((k) => !m.hidden.includes(k)));
  const toggle = (key: string) => setHidden(chosen.includes(key) ? chosen.filter((k) => k !== key) : [...chosen, key]);
  return (
    <>
      <PageHeader
        title="Modules"
        description="Choose the parts of Talk2Tax this organisation uses. A module you turn off leaves the menu and the command palette for everyone here; its records stay, and links to its pages still work."
      />
      {q.error ? <ErrorAlert title="Could not load the modules" error={q.error} /> : null}
      {save.error ? <ErrorAlert title="Could not save the modules" error={save.error} /> : null}
      {m ? (
        <div className="grid gap-6">
          {m.suggestions.length > 0 && m.canManage ? (
            <Card role="region" aria-label="Suggested for your business">
              <CardHeader title="Suggested for your business" description="From the business profile in organisation setup. Nothing changes until you save." />
              <ul className="grid gap-3 px-5 py-4 text-sm">
                {m.suggestions.map((s) => (
                  <li key={s.key} className="flex flex-wrap items-center justify-between gap-3">
                    <span>
                      <span className="font-medium">Turn off {s.key}.</span> <span className="text-fg-muted">{s.reason}</span>
                    </span>
                    <Button variant="secondary" size="sm" disabled={chosen.includes(s.key)} onClick={() => setHidden([...chosen, s.key])}>
                      {chosen.includes(s.key) ? 'Will be off' : `Turn off ${s.key}`}
                    </Button>
                  </li>
                ))}
              </ul>
            </Card>
          ) : !m.profileSet && m.canManage ? (
            <Alert title="Suggestions need a business profile">
              <span>
                Set the industry and size in{' '}
                <Link className="text-accent underline" href={`/orgs/${orgId}/setup`}>
                  organisation setup
                </Link>{' '}
                to see which modules a business like yours often leaves off.
              </span>
            </Alert>
          ) : null}
          <Card role="region" aria-label="Modules in the menu">
            <CardHeader
              title="Modules in the menu"
              description={m.canManage ? 'Turn a module off to hide it from the menu. Overview, Accounting, Reports and Governance are always on.' : 'Only an owner or admin can change these.'}
            />
            <ul className="divide-y divide-line" aria-label="Modules">
              {m.modules.map((x) => {
                const on = !chosen.includes(x.key);
                return (
                  <li key={x.key} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 font-medium">
                        {x.label} {x.required ? <Badge>Always on</Badge> : on ? <Badge tone="positive">On</Badge> : <Badge tone="warning">Off</Badge>}
                      </p>
                      <p className="text-sm text-fg-muted">{x.description}</p>
                    </div>
                    {x.required ? null : (
                      <label className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-[var(--t2t-accent)]"
                          checked={on}
                          disabled={!m.canManage || save.isPending}
                          onChange={() => toggle(x.key)}
                          aria-label={`Show ${x.label} in the menu`}
                        />
                        Show in the menu
                      </label>
                    )}
                  </li>
                );
              })}
            </ul>
            <div className="flex flex-wrap items-center gap-3 border-t border-line px-5 py-4">
              {m.canManage ? (
                <>
                  <Button disabled={!changed} loading={save.isPending} onClick={() => save.mutate(chosen)}>
                    Save modules
                  </Button>
                  <Button variant="ghost" disabled={!changed || save.isPending} onClick={() => setHidden(m.hidden)}>
                    Undo changes
                  </Button>
                </>
              ) : null}
              <span className="text-xs text-fg-faint">{m.updatedAt ? `Last changed ${dateTime(m.updatedAt)}` : 'Every module is on, as when the organisation was created.'}</span>
            </div>
          </Card>
        </div>
      ) : null}
    </>
  );
}
