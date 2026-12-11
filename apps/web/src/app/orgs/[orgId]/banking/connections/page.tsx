'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Badge, Button, Card, CardHeader, EmptyState, Field, Input, Select, Table, Td, Th, Tr } from '@talk2tax/ui';
import { useEffect, useRef, useState } from 'react';
import { ErrorAlert } from '@/components/budgets/error-alert';
import { PageHeader } from '@/components/shell';
import { api } from '@/lib/api';
import { date, dateTime } from '@/lib/format';
import { useOrg } from '@/lib/org';

interface ProviderSettings {
  provider: string;
  providerName: string;
  configured: boolean;
  enabled: boolean;
  secretId: string | null;
  secretHint: string | null;
  lastCheckedAt: string | null;
  canManageProvider: boolean;
  canConnect: boolean;
}
interface Institution {
  id: string;
  name: string;
  bic: string | null;
  historyDays: number;
  logo: string | null;
}
type State = 'WAITING_FOR_CONSENT' | 'LINKED' | 'REJECTED' | 'EXPIRED' | 'SUSPENDED';
interface ConnectedAccount {
  providerAccountId: string;
  name: string | null;
  numberHint: string | null;
  currency: string | null;
  accountId: string | null;
  lastSyncedTo: string | null;
  account: { id: string; code: string; name: string } | null;
}
interface Connection {
  id: string;
  institutionName: string;
  state: State;
  stateLabel: string;
  link: string | null;
  reference: string;
  historyDays: number;
  consentExpiresOn: string | null;
  consentDaysLeft: number | null;
  renewSoon: boolean;
  accounts: ConnectedAccount[];
  lastSyncAt: string | null;
  lastSyncResult: { imported: number; duplicates: number; rejected: number; error: string | null } | null;
}
interface BankAccount {
  id: string;
  code: string;
  name: string;
  subtype: string;
  isActive: boolean;
  currency: string;
}

const TONE: Record<State, 'positive' | 'warning' | 'negative' | 'neutral'> = { LINKED: 'positive', WAITING_FOR_CONSENT: 'warning', REJECTED: 'negative', EXPIRED: 'negative', SUSPENDED: 'negative' };

/** Banking → Bank connections (UX-013): banks connected through a banking data provider with the account holder's consent. */
export default function BankConnectionsPage() {
  const { org, orgId } = useOrg();
  const qc = useQueryClient();
  const base = `/v1/orgs/${orgId}/banking/providers`;
  const settings = useQuery({ queryKey: ['bank-provider', orgId], queryFn: () => api<ProviderSettings>(`${base}/settings`) });
  const connections = useQuery({ queryKey: ['bank-connections', orgId], queryFn: () => api<Connection[]>(`${base}/connections`) });
  const accounts = useQuery({ queryKey: ['bank-accounts', orgId], queryFn: () => api<BankAccount[]>(`/v1/orgs/${orgId}/banking/accounts`) });
  const reload = () => void qc.invalidateQueries({ queryKey: ['bank-connections', orgId] });

  // Coming back from the bank: refresh the connection named by ?ref= once.
  const returned = useRef(false);
  const [back, setBack] = useState<string | null>(null);
  useEffect(() => {
    if (returned.current || !connections.data || !settings.data?.canConnect) return;
    returned.current = true;
    const ref = new URLSearchParams(window.location.search).get('ref');
    const c = connections.data.find((x) => x.reference === ref);
    if (c && c.state === 'WAITING_FOR_CONSENT') {
      void api<Connection>(`${base}/connections/${c.id}/refresh`, { method: 'POST' }).then((r) => {
        setBack(r.state === 'LINKED' ? `${r.institutionName} is connected. Choose which of your bank accounts each of its accounts feeds.` : `${r.institutionName}: ${r.stateLabel.toLowerCase()}.`);
        reload();
      });
    }
  });

  if (!org) return null;
  const s = settings.data;
  return (
    <>
      <PageHeader
        title="Bank connections"
        description="Connect your bank through a banking data provider: the account holder gives consent at the bank, and Talk2Tax fetches booked transactions into the bank account you choose, unmatched, ready to reconcile. Talk2Tax only reads; it cannot move money."
      />
      <ErrorAlert title="Could not load bank connections" error={settings.error ?? connections.error ?? accounts.error} />
      {back ? (
        <div className="mb-4">
          <Alert tone="positive" title="Back from the bank">
            {back}
          </Alert>
        </div>
      ) : null}
      {s ? <ProviderCard orgId={orgId} settings={s} /> : null}
      {s?.configured && s.enabled && s.canConnect ? <ConnectCard orgId={orgId} defaultCountry={org.countryCode} onStarted={reload} /> : null}
      <Card role="region" aria-label="Connected banks" className="mt-4">
        <CardHeader title="Connected banks" description="Each consent, its state and when it ends, and where each of its accounts' transactions go." />
        {connections.data?.length ? (
          <div className="divide-y divide-border">
            {connections.data.map((c) => (
              <ConnectionRow key={c.id} orgId={orgId} c={c} canConnect={!!s?.canConnect} accounts={(accounts.data ?? []).filter((a) => a.subtype === 'BANK' && a.isActive)} onChange={reload} />
            ))}
          </div>
        ) : connections.data ? (
          <EmptyState title="No banks connected">
            {s?.configured ? 'Connect a bank above.' : 'An owner or admin adds the banking data provider keys first.'} You can always import statement files from each bank account instead.
          </EmptyState>
        ) : null}
      </Card>
    </>
  );
}

function ProviderCard({ orgId, settings: s }: { orgId: string; settings: ProviderSettings }) {
  const qc = useQueryClient();
  const [secretId, setSecretId] = useState(s.secretId ?? '');
  const [secretKey, setSecretKey] = useState('');
  const save = useMutation({
    mutationFn: (enabled: boolean) => api<ProviderSettings>(`/v1/orgs/${orgId}/banking/providers/settings`, { method: 'PUT', body: { secretId, secretKey: secretKey.trim() || null, enabled } }),
    onSuccess: () => {
      setSecretKey('');
      void qc.invalidateQueries({ queryKey: ['bank-provider', orgId] });
    },
  });
  return (
    <Card role="region" aria-label="Banking data provider">
      <CardHeader
        title="Banking data provider"
        description={`${s.providerName}: your organisation's own account with the provider. Its keys are checked with the provider before they are saved, kept encrypted, and never shown again.`}
      />
      <div className="p-4">
        <p className="text-sm">
          {s.configured ? (
            <>
              <Badge tone={s.enabled ? 'positive' : 'neutral'}>{s.enabled ? 'On' : 'Off'}</Badge> Secret id {s.secretId}, key ending {s.secretHint}
              {s.lastCheckedAt ? `, accepted by the provider ${dateTime(s.lastCheckedAt)}` : ''}.
            </>
          ) : (
            'Not set up yet.'
          )}
        </p>
        {s.canManageProvider ? (
          <form
            className="mt-4 grid gap-4 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              save.mutate(true);
            }}
          >
            <Field label="Secret id">{(p) => <Input {...p} value={secretId} onChange={(e) => setSecretId(e.target.value)} autoComplete="off" required minLength={8} maxLength={200} />}</Field>
            <Field label="Secret key" hint={s.configured ? 'Leave empty to keep the saved key.' : 'From the provider’s developer settings.'}>
              {(p) => <Input {...p} type="password" value={secretKey} onChange={(e) => setSecretKey(e.target.value)} autoComplete="new-password" required={!s.configured} maxLength={500} />}
            </Field>
            <div className="flex flex-wrap gap-2 sm:col-span-2">
              <ErrorAlert title="Could not save the provider keys" error={save.error} />
              <Button type="submit" loading={save.isPending && save.variables === true}>
                {s.configured ? 'Save and check keys' : 'Add keys'}
              </Button>
              {s.configured && s.enabled ? (
                <Button type="button" variant="secondary" loading={save.isPending && save.variables === false} onClick={() => save.mutate(false)}>
                  Turn off
                </Button>
              ) : null}
            </div>
          </form>
        ) : (
          <p className="mt-2 text-sm text-fg-muted">Owners and admins add or change the provider keys.</p>
        )}
      </div>
    </Card>
  );
}

function ConnectCard({ orgId, defaultCountry, onStarted }: { orgId: string; defaultCountry: string; onStarted: () => void }) {
  const [country, setCountry] = useState(defaultCountry);
  const [institutionId, setInstitutionId] = useState('');
  const [days, setDays] = useState(90);
  const banks = useQuery({
    queryKey: ['bank-institutions', orgId, country],
    queryFn: () => api<{ country: string; institutions: Institution[] }>(`/v1/orgs/${orgId}/banking/providers/institutions?country=${country}`),
    enabled: /^[A-Z]{2}$/.test(country),
  });
  const chosen = banks.data?.institutions.find((i) => i.id === institutionId);
  const [started, setStarted] = useState<Connection | null>(null);
  const connect = useMutation({
    mutationFn: () =>
      api<Connection>(`/v1/orgs/${orgId}/banking/providers/connections`, {
        method: 'POST',
        body: { institutionId, institutionName: chosen?.name ?? '', historyDays: Math.min(days, chosen?.historyDays ?? days) },
      }),
    onSuccess: (c) => {
      setStarted(c);
      onStarted();
    },
  });
  return (
    <Card role="region" aria-label="Connect a bank" className="mt-4">
      <CardHeader title="Connect a bank" description="Choose the bank and how much history to fetch, then send the consent link to whoever signs in to that bank. Consent lasts 90 days." />
      <form
        className="grid gap-4 p-4 sm:grid-cols-3"
        onSubmit={(e) => {
          e.preventDefault();
          setStarted(null);
          connect.mutate();
        }}
      >
        <Field label="Country" hint="Two letters, like GB.">
          {(p) => <Input {...p} value={country} onChange={(e) => setCountry(e.target.value.toUpperCase().slice(0, 2))} maxLength={2} required />}
        </Field>
        <Field label="Bank">
          {(p) => (
            <Select {...p} value={institutionId} onChange={(e) => setInstitutionId(e.target.value)} required>
              <option value="">{banks.isLoading ? 'Loading banks…' : 'Choose a bank'}</option>
              {(banks.data?.institutions ?? []).map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="History to fetch (days)" hint={chosen ? `${chosen.name} gives up to ${chosen.historyDays} days.` : undefined}>
          {(p) => <Input {...p} type="number" min={1} max={chosen?.historyDays ?? 730} value={days} onChange={(e) => setDays(Number(e.target.value))} required />}
        </Field>
        <div className="sm:col-span-3">
          <ErrorAlert title="Could not load banks" error={banks.error} />
          <ErrorAlert title="Could not start the connection" error={connect.error} />
          <Button type="submit" loading={connect.isPending} disabled={!institutionId}>
            Get consent link
          </Button>
        </div>
      </form>
      {started?.link ? (
        <div className="px-4 pb-4">
          <Alert tone="positive" title={`Consent link for ${started.institutionName}`}>
            Open it (or send it to whoever signs in to the bank) and approve access. You come back here afterwards.{' '}
            <a className="underline" href={started.link} rel="noopener noreferrer">
              Open the bank’s consent page
            </a>
          </Alert>
        </div>
      ) : null}
    </Card>
  );
}

function ConnectionRow({ orgId, c, canConnect, accounts, onChange }: { orgId: string; c: Connection; canConnect: boolean; accounts: BankAccount[]; onChange: () => void }) {
  const base = `/v1/orgs/${orgId}/banking/providers/connections/${c.id}`;
  const refresh = useMutation({ mutationFn: () => api<Connection>(`${base}/refresh`, { method: 'POST' }), onSuccess: onChange });
  const sync = useMutation({ mutationFn: () => api<Connection>(`${base}/sync`, { method: 'POST' }), onSuccess: onChange });
  const remove = useMutation({ mutationFn: () => api(`${base}`, { method: 'DELETE' }), onSuccess: onChange });
  const link = useMutation({ mutationFn: (b: { providerAccountId: string; accountId: string | null }) => api<Connection>(`${base}/accounts`, { method: 'PUT', body: b }), onSuccess: onChange });
  const [confirm, setConfirm] = useState(false);
  const r = c.lastSyncResult;
  return (
    <section aria-label={c.institutionName} className="p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-medium">{c.institutionName}</h3>
        <Badge tone={TONE[c.state]}>{c.stateLabel}</Badge>
        {c.consentExpiresOn ? (
          <span className="text-sm text-fg-muted">
            Consent ends {date(c.consentExpiresOn)}
            {c.consentDaysLeft !== null && c.consentDaysLeft >= 0 ? ` (${c.consentDaysLeft} days)` : ''}
          </span>
        ) : null}
      </div>
      {c.renewSoon ? (
        <div className="mt-2">
          <Alert tone="warning" title="Consent ends soon">
            Connect the bank again before it ends, or transactions stop arriving.
          </Alert>
        </div>
      ) : null}
      {c.link ? (
        <p className="mt-2 text-sm">
          Waiting for the account holder to approve.{' '}
          <a className="underline" href={c.link} rel="noopener noreferrer">
            Consent page for {c.institutionName}
          </a>
        </p>
      ) : null}
      {c.accounts.length ? (
        <Table aria-label={`Accounts at ${c.institutionName}`} className="mt-3">
          <thead>
            <Tr>
              <Th>Account at the bank</Th>
              <Th>Currency</Th>
              <Th>Feeds</Th>
              <Th>Fetched up to</Th>
            </Tr>
          </thead>
          <tbody>
            {c.accounts.map((a) => (
              <Tr key={a.providerAccountId}>
                <Td>
                  {a.name ?? 'Account'}
                  {a.numberHint ? <span className="block text-xs text-fg-muted">ending {a.numberHint}</span> : null}
                </Td>
                <Td>{a.currency ?? 'Unknown'}</Td>
                <Td>
                  {canConnect ? (
                    <Select
                      aria-label={`Bank account fed by ${a.name ?? 'account'}${a.numberHint ? ` ending ${a.numberHint}` : ''}`}
                      value={a.accountId ?? ''}
                      disabled={link.isPending}
                      onChange={(e) => link.mutate({ providerAccountId: a.providerAccountId, accountId: e.target.value || null })}
                    >
                      <option value="">Not used</option>
                      {accounts
                        .filter((b) => !a.currency || b.currency === a.currency || b.id === a.accountId)
                        .map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.code} {b.name} ({b.currency})
                          </option>
                        ))}
                    </Select>
                  ) : a.account ? (
                    `${a.account.code} ${a.account.name}`
                  ) : (
                    'Not used'
                  )}
                </Td>
                <Td>{a.lastSyncedTo ? date(a.lastSyncedTo) : <span className="text-fg-muted">Not yet</span>}</Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      ) : null}
      {r ? (
        <p className="mt-2 text-sm" role="status">
          Last fetched {c.lastSyncAt ? dateTime(c.lastSyncAt) : ''}: {r.imported} new {r.imported === 1 ? 'line' : 'lines'}, {r.duplicates} already there
          {r.rejected ? `, ${r.rejected} refused` : ''}.{r.error ? ` ${r.error}.` : ''}
        </p>
      ) : null}
      <ErrorAlert title="Could not change the connection" error={refresh.error ?? sync.error ?? link.error ?? remove.error} />
      {canConnect ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {c.state === 'LINKED' ? (
            <Button loading={sync.isPending} onClick={() => sync.mutate()} disabled={!c.accounts.some((a) => a.accountId)}>
              Get transactions
            </Button>
          ) : null}
          <Button variant="secondary" loading={refresh.isPending} onClick={() => refresh.mutate()}>
            Check with the bank
          </Button>
          {confirm ? (
            <>
              <Button variant="danger" loading={remove.isPending} onClick={() => remove.mutate()}>
                Yes, remove {c.institutionName}
              </Button>
              <Button variant="secondary" onClick={() => setConfirm(false)}>
                Keep it
              </Button>
            </>
          ) : (
            <Button variant="secondary" onClick={() => setConfirm(true)}>
              Remove
            </Button>
          )}
        </div>
      ) : null}
    </section>
  );
}
