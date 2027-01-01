'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge, Button, Card, CardHeader, EmptyState, Table, Td, Th, Tr } from '@talk2tax/ui';
import { ErrorAlert } from '@/components/budgets/error-alert';
import { api } from '@/lib/api';
import { date, money, today } from '@/lib/format';

type Reason = 'NO_W9' | 'NO_TIN' | 'IRS_NOTICE';
interface BackupOverview {
  year: number;
  rate: string;
  checkedOn: string;
  vendors: { contactId: string; name: string; status: 'WITHHOLD' | 'NOT_REQUIRED' | 'EXEMPT' | 'NOT_REPORTABLE' | 'NO_DETAILS'; reason: Reason | null; text: string }[];
  waiting: { billId: string; number: string | null; vendor: string; issueDate: string; total: string; open: string; withholding: string; reason: Reason }[];
  withholdings: { id: string; vendor: string; date: string; gross: string; amount: string; reason: Reason }[];
  form945: { total: string; withholdings: number; dueDate: string; dueDateIfDepositedOnTime: string; payWithReturn: boolean; depositNote: string; box4: { contactId: string; vendor: string; amount: string }[] };
}
const REASON: Record<Reason, string> = { NO_W9: 'No W-9', NO_TIN: 'No taxpayer number', IRS_NOTICE: 'IRS notice' };

/**
 * US backup withholding (TAX-037): vendors that need 24% withheld and why, their bills waiting
 * for it, what was withheld, and the year's Form 945 with each payee's 1099 box 4.
 */
export function BackupWithholdingCard({ orgId, year, canWithhold }: { orgId: string; year: number; canWithhold: boolean }) {
  const qc = useQueryClient();
  const key = ['us-reporting', orgId, 'backup-withholding', year];
  const q = useQuery({ queryKey: key, queryFn: () => api<BackupOverview>(`/v1/orgs/${orgId}/tax/us-reporting/backup-withholding?year=${year}`) });
  const take = useMutation({
    mutationFn: (billId: string) => api(`/v1/orgs/${orgId}/tax/us-reporting/backup-withholding/bills/${billId}`, { method: 'POST', body: { date: today() } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['us-reporting', orgId] }),
  });
  const d = q.data;
  const m = (x: string) => money(x, 'USD');
  const needing = d?.vendors.filter((v) => v.status === 'WITHHOLD') ?? [];
  return (
    <Card className="mt-6" role="region" aria-label="Backup withholding">
      <CardHeader
        title="Backup withholding"
        description={`${d?.rate ?? '24'}% withheld from reportable payments to vendors with no W-9, no taxpayer number, or an IRS notice (B notice). It goes on their 1099 (box 4) and your Form 945. Talk2Tax files and pays nothing with the IRS; the rules need review by a US tax adviser.`}
      />
      <div className="space-y-4 px-4 pb-4">
        <ErrorAlert title="Could not load backup withholding" error={q.error ?? take.error} />
        {d ? (
          <>
            <dl className="grid grid-cols-2 gap-4 text-sm md:grid-cols-4">
              <div>
                <dt className="text-xs text-fg-muted">Vendors to withhold from</dt>
                <dd className="font-medium">{needing.length}</dd>
              </div>
              <div>
                <dt className="text-xs text-fg-muted">Withheld in {d.year}</dt>
                <dd className="font-medium">{m(d.form945.total)}</dd>
              </div>
              <div>
                <dt className="text-xs text-fg-muted">Form 945 due</dt>
                <dd className="font-medium">{date(d.form945.dueDate)}</dd>
              </div>
              <div>
                <dt className="text-xs text-fg-muted">Paying the tax</dt>
                <dd>{d.form945.depositNote}</dd>
              </div>
            </dl>
            {needing.length ? (
              <ul className="space-y-1 text-sm" aria-label="Vendors to withhold from">
                {needing.map((v) => (
                  <li key={v.contactId}>
                    <Badge tone="warning">{v.reason ? REASON[v.reason] : 'Withhold'}</Badge> <span className="font-medium">{v.name}</span>: {v.text}
                  </li>
                ))}
              </ul>
            ) : null}
            {d.waiting.length ? (
              <Table aria-label="Bills waiting for backup withholding">
                <thead>
                  <tr>
                    <Th>Bill</Th>
                    <Th>Vendor</Th>
                    <Th>Date</Th>
                    <Th className="text-right">Still owed</Th>
                    <Th className="text-right">To withhold</Th>
                    {canWithhold ? <Th /> : null}
                  </tr>
                </thead>
                <tbody>
                  {d.waiting.map((b) => (
                    <Tr key={b.billId}>
                      <Td>{b.number ?? 'Bill'}</Td>
                      <Td>{b.vendor}</Td>
                      <Td>{date(b.issueDate)}</Td>
                      <Td className="text-right tabular-nums">{m(b.open)}</Td>
                      <Td className="text-right tabular-nums">{m(b.withholding)}</Td>
                      {canWithhold ? (
                        <Td className="text-right">
                          <Button size="sm" variant="secondary" loading={take.isPending && take.variables === b.billId} onClick={() => take.mutate(b.billId)}>
                            Withhold {m(b.withholding)} from {b.number ?? 'this bill'}
                          </Button>
                        </Td>
                      ) : null}
                    </Tr>
                  ))}
                </tbody>
              </Table>
            ) : (
              <EmptyState title="No bills waiting">Posted bills from vendors that need backup withholding show here.</EmptyState>
            )}
            {d.form945.box4.length ? (
              <Table aria-label="Backup withholding by payee">
                <thead>
                  <tr>
                    <Th>Payee</Th>
                    <Th className="text-right">1099 box 4</Th>
                  </tr>
                </thead>
                <tbody>
                  {d.form945.box4.map((x) => (
                    <Tr key={x.contactId}>
                      <Td>{x.vendor}</Td>
                      <Td className="text-right tabular-nums">{m(x.amount)}</Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            ) : null}
          </>
        ) : null}
      </div>
    </Card>
  );
}
