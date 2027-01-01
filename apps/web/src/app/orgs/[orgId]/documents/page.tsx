'use client';
import { useQuery } from '@tanstack/react-query';
import { Alert, Card, CardHeader, EmptyState, Field, Input, Select, Table, Td, Th, Tr } from '@talk2tax/ui';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { fileSize } from '@/components/attachments';
import { DocumentViewer } from '@/components/document-viewer';
import { PageHeader } from '@/components/shell';
import { api } from '@/lib/api';
import { date } from '@/lib/format';
import { useOrg } from '@/lib/org';
import type { AttachmentEntity, LibraryFile } from '@/lib/types';

const RECORD_TYPES: [AttachmentEntity, string][] = [
  ['DOCUMENT', 'Invoices and bills'],
  ['PAYMENT', 'Receipts and payments'],
  ['JOURNAL_ENTRY', 'Journals'],
  ['BANK_STATEMENT_LINE', 'Bank lines'],
  ['EXPENSE_CLAIM', 'Expense claims'],
  ['EXPENSE_RECEIPT', 'Receipts awaiting a claim'],
  ['CUSTOMER_ONBOARDING', 'Onboarding'],
  ['AUDIT_EVIDENCE', 'Audit evidence'],
  ['COMPLIANCE_DOCUMENT', 'Compliance documents'],
  ['VAULT_DOCUMENT', 'Document vault'],
];

/** Documents (NAV-034): every file in use across the books, searchable, each opened in the document viewer (DS-018). */
export default function DocumentsPage() {
  const { org, orgId } = useOrg();
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [fileType, setFileType] = useState('');
  const [recordType, setRecordType] = useState('');
  const [viewing, setViewing] = useState<LibraryFile | null>(null);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);
  const qs = new URLSearchParams();
  if (debounced) qs.set('search', debounced);
  if (fileType) qs.set('fileType', fileType);
  if (recordType) qs.set('recordType', recordType);
  const files = useQuery({
    queryKey: ['documents-library', orgId, qs.toString()],
    queryFn: () => api<{ total: number; truncated: boolean; items: LibraryFile[] }>(`/v1/orgs/${orgId}/attachments/library?${qs}`),
    enabled: !!org,
  });
  const filtered = !!(debounced || fileType || recordType);
  return (
    <>
      <PageHeader title="Documents" description="Every file attached across the books, in one place: bills, receipts, statements and evidence. Only files on records you may see are listed." />
      <Card>
        <CardHeader title="Files in use" description="The newest version of each file. Open one to read it here, or go to the record it belongs to." />
        <div className="grid gap-4 border-b border-border px-5 pb-4 sm:grid-cols-3">
          <Field label="Search files">{(p) => <Input {...p} type="search" placeholder="File or record name" value={search} onChange={(e) => setSearch(e.target.value)} maxLength={100} />}</Field>
          <Field label="File type">
            {(p) => (
              <Select {...p} value={fileType} onChange={(e) => setFileType(e.target.value)}>
                <option value="">PDFs and images</option>
                <option value="pdf">PDFs</option>
                <option value="image">Images</option>
              </Select>
            )}
          </Field>
          <Field label="Attached to">
            {(p) => (
              <Select {...p} value={recordType} onChange={(e) => setRecordType(e.target.value)}>
                <option value="">Any record</option>
                {RECORD_TYPES.map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
        {files.error ? (
          <div className="p-5">
            <Alert title="Could not load the documents">{(files.error as Error).message}</Alert>
          </div>
        ) : null}
        {files.isLoading ? (
          <p role="status" className="px-5 py-6 text-sm text-fg-muted">
            Loading documents…
          </p>
        ) : null}
        {files.data && files.data.items.length === 0 ? (
          <EmptyState title={filtered ? 'No files match these filters.' : 'No files yet.'}>
            {filtered ? null : 'Files attached to invoices, bills, claims, bank lines and evidence show up here.'}
          </EmptyState>
        ) : null}
        {files.data?.items.length ? (
          <>
            <Table aria-label="Documents">
              <thead>
                <Tr>
                  <Th>File</Th>
                  <Th>Attached to</Th>
                  <Th>Type</Th>
                  <Th numeric>Size</Th>
                  <Th>Added</Th>
                </Tr>
              </thead>
              <tbody>
                {files.data.items.map((f) => (
                  <Tr key={f.id}>
                    <Td>
                      <button type="button" className="break-all text-start text-accent hover:underline" onClick={() => setViewing(f)}>
                        {f.fileName}
                      </button>
                      {f.version > 1 ? <span className="ms-2 text-xs text-fg-muted">version {f.version}</span> : null}
                    </Td>
                    <Td>
                      {f.path ? (
                        <Link className="hover:underline" href={`/orgs/${orgId}/${f.path}`}>
                          {f.label}
                        </Link>
                      ) : (
                        f.label
                      )}
                    </Td>
                    <Td>{f.contentType === 'application/pdf' ? 'PDF' : f.contentType.replace('image/', '').toUpperCase()}</Td>
                    <Td numeric>{fileSize(f.sizeBytes)}</Td>
                    <Td>
                      {date(f.createdAt.slice(0, 10))}
                      {f.uploadedBy ? <span className="text-fg-muted"> by {f.uploadedBy}</span> : null}
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
            <p className="px-5 py-3 text-xs text-fg-muted" data-testid="documents-count">
              {files.data.total > files.data.items.length
                ? `Showing the newest ${files.data.items.length} of ${files.data.total} files. Search to narrow them down.`
                : `${files.data.total} ${files.data.total === 1 ? 'file' : 'files'}.`}
              {files.data.truncated ? ' Older files are not searched here; find them on their records.' : ''}
            </p>
          </>
        ) : null}
      </Card>
      <DocumentViewer
        orgId={orgId}
        file={viewing}
        onClose={() => setViewing(null)}
        record={
          viewing?.path ? (
            <Link className="rounded px-2 py-1 text-xs text-accent hover:underline" href={`/orgs/${orgId}/${viewing.path}`}>
              Open {viewing.label}
            </Link>
          ) : null
        }
      />
    </>
  );
}
