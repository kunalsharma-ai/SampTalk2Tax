'use client';
import { Badge, SortableTh, Table, Td, Th, Tr } from '@talk2tax/ui';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Money } from '@/components/money';
import { date } from '@/lib/format';
import { kindLabel, type LedgerConfig } from '@/lib/ledgers';
import type { DocumentSummary } from '@/lib/types';

export function DocStatus({ d }: { d: Pick<DocumentSummary, 'status' | 'paymentStatus' | 'isOverdue' | 'kind'> }) {
  if (d.status === 'DRAFT') return <Badge tone="warning">Draft</Badge>;
  if (d.status === 'VOID') return <Badge tone="negative">Void</Badge>;
  const isCredit = d.kind === 'CREDIT_NOTE' || d.kind === 'VENDOR_CREDIT';
  if (d.paymentStatus === 'PAID') return <Badge tone="positive">{isCredit ? 'Fully applied' : 'Paid'}</Badge>;
  if (d.isOverdue) return <Badge tone="negative">Overdue</Badge>;
  if (d.paymentStatus === 'PARTIAL') return <Badge tone="violet">{isCredit ? 'Partly applied' : 'Part paid'}</Badge>;
  return <Badge tone="accent">{isCredit ? 'Unapplied' : 'Awaiting payment'}</Badge>;
}

/** Orders the API can list documents in (DS-007). */
export type DocumentSort = 'newest' | 'oldest' | 'total_desc' | 'total_asc' | 'due_soonest' | 'number';

export function DocumentsTable({ l, orgId, items, currency, showContact = true, sort, onSort }: { l: LedgerConfig; orgId: string; items: DocumentSummary[]; currency: string; showContact?: boolean; sort?: DocumentSort; onSort?: (s: DocumentSort) => void }) {
  const router = useRouter();
  // A sortable heading when the list can be re-ordered, a plain one otherwise.
  const head = (label: string, numeric: boolean, first: DocumentSort, second: DocumentSort | null, dirs: [ 'ascending' | 'descending', 'ascending' | 'descending' | null ]) =>
    onSort ? (
      <SortableTh numeric={numeric} direction={sort === first ? dirs[0] : second && sort === second ? dirs[1] : null} onSort={() => onSort(sort === first && second ? second : first)}>
        {label}
      </SortableTh>
    ) : (
      <Th numeric={numeric}>{label}</Th>
    );
  return (
    <Table>
      <thead>
        <tr>
          {head('Number', false, 'number', null, ['ascending', null])}
          <Th>Type</Th>
          {showContact ? <Th>{l.contact}</Th> : null}
          {head('Date', false, 'newest', 'oldest', ['descending', 'ascending'])}
          {head('Due', false, 'due_soonest', null, ['ascending', null])}
          <Th>Status</Th>
          {head('Total', true, 'total_desc', 'total_asc', ['descending', 'ascending'])}
          <Th numeric>Still open</Th>
        </tr>
      </thead>
      <tbody>
        {items.map((d) => {
          const href = `/orgs/${orgId}/${l.docsPath}/${d.id}`;
          return (
            <Tr key={d.id} className="cursor-pointer" onClick={() => router.push(href)}>
              <Td className="num">
                <Link className="text-accent hover:underline" href={href} onClick={(e) => e.stopPropagation()}>{d.number ?? 'Draft'}</Link>
                {d.reference ? <p className="text-xs text-fg-muted">{d.reference}</p> : null}
              </Td>
              <Td className="text-fg-muted">{d.isDebitNote ? 'Debit note' : kindLabel(l, d.kind)}</Td>
              {showContact ? <Td>{d.contact.name}</Td> : null}
              <Td className="whitespace-nowrap">{date(d.issueDate)}</Td>
              <Td className="whitespace-nowrap text-fg-muted">{d.kind === l.charge.kind ? date(d.dueDate) : '—'}</Td>
              <Td><DocStatus d={d} /></Td>
              <Td numeric><Money value={d.total} currency={d.currency} /></Td>
              <Td numeric>{d.status === 'POSTED' ? <Money value={d.amountDue} currency={d.currency} /> : <span className="text-fg-faint">—</span>}</Td>
            </Tr>
          );
        })}
      </tbody>
    </Table>
  );
}
