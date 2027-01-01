import { FileVault } from '../files/file-vault';
import { HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { FileScannerService } from '../files/file-scanner.service';
import { createHash } from 'node:crypto';
import { compareDuplicates, duplicateFileRisk, type FileUse } from '@talk2tax/accounting-engine';
import { AttachmentEntity } from '@talk2tax/database';
import { hasPermission, Permission } from '@talk2tax/security';
import { AuditService } from '../audit/audit.service';
import { OrgContext } from '../auth/decorators';
import { ExpensesService } from '../expenses/expenses.service';
import { ExpenseReceiptsService } from '../expense-receipts/expense-receipts.service';
import { expenseReceipts } from '../db/collections/expense-receipts';
import { ComplianceDocumentsService } from '../compliance-documents/compliance-documents.service';
import { complianceDocuments } from '../db/collections/compliance-documents';
import { vaultDocuments } from '../db/collections/document-vault';
import { DomainError } from '../common/errors';
import { PrismaService, Tx } from '../common/prisma.service';
import { DocumentStoreService } from '../common/document-store.service';
import { ATTACHMENTS, attachments } from '../db/collections/sales';
import { auditEngagements } from '../db/collections/audit-engagements';
import { auditEvidenceRequests } from '../db/collections/audit-evidence';
import { MovedTables } from '../db/moved-table';
import { UsageService } from '../usage/usage.service';

export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;
const MAX_PER_RECORD = 20;
/** The newest files the library looks through in one request. */
const LIBRARY_SCAN = 1000;

type Org = OrgContext;

/** File type from the first bytes. The type the browser claims is never trusted. */
export function sniffContentType(buf: Buffer): string | null {
  if (buf.length >= 5 && buf.subarray(0, 5).toString('latin1') === '%PDF-') return 'application/pdf';
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length >= 12 && buf.subarray(0, 4).toString('latin1') === 'RIFF' && buf.subarray(8, 12).toString('latin1') === 'WEBP') return 'image/webp';
  return null;
}

/** Keeps a readable name without path separators, control characters or leading dots. */
export function cleanFileName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? '';
  const cleaned = base
    .replace(/[\u0000-\u001f\u007f"<>|:*?]/g, '')
    .replace(/^\.+/, '')
    .trim()
    .slice(0, 200);
  return cleaned || 'file';
}

/**
 * Evidence files attached to documents, payments, journals and bank lines
 * (Directive Part 25). Stored in PostgreSQL for now; the bytes are immutable and a
 * file is removed by marking it, never by deleting it.
 */
@Injectable()
export class AttachmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly expenses: ExpensesService,
    private readonly usage: UsageService,
    private readonly moved: MovedTables,
    private readonly store: DocumentStoreService,
    private readonly scanner: FileScannerService,
    private readonly vault: FileVault,
    private readonly receipts: ExpenseReceiptsService,
    private readonly complianceDocs: ComplianceDocumentsService,
  ) {}

  async list(org: Org, actor: { id: string }, entityType: AttachmentEntity, entityId: string, includeRemoved: boolean) {
    await this.entity(org, actor, entityType, entityId, 'read');
    const rows = await this.prisma.attachment.findMany({
      where: { orgId: org.id, entityType, entityId, ...(includeRemoved ? {} : { removedAt: null }) },
      select: { id: true, fileName: true, contentType: true, sizeBytes: true, sha256: true, uploadedById: true, createdAt: true, removedAt: true, removedReason: true },
      orderBy: { createdAt: 'asc' },
    });
    // Earlier versions (AUDIT-007) are kept but shown in the file's history, not in the list.
    const meta = new Map((await this.store.collection(attachments).find({ entityType, entityId }, { projection: { content: 0 } })).map((d) => [d.id, d]));
    const current = rows.filter((r) => !meta.get(r.id)?.replacedById);
    const users = await this.prisma.user.findMany({ where: { id: { in: [...new Set(current.map((r) => r.uploadedById))] } }, select: { id: true, name: true } });
    const elsewhere = await this.elsewhere(org, actor, current.filter((r) => !r.removedAt).map((r) => r.sha256), { entityType, entityId });
    return current.map((r) => ({
      ...r,
      version: meta.get(r.id)?.version ?? 1,
      versionNote: meta.get(r.id)?.versionNote ?? null,
      alsoOn: r.removedAt ? [] : (elsewhere.get(r.sha256) ?? []),
      uploadedBy: users.find((u) => u.id === r.uploadedById)?.name ?? null,
      createdAt: r.createdAt.toISOString(),
      removedAt: r.removedAt?.toISOString() ?? null,
    }));
  }

  async upload(org: Org, actor: { id: string }, input: { entityType: AttachmentEntity; entityId: string; fileName: string; content: Buffer }) {
    await this.entity(org, actor, input.entityType, input.entityId, 'manage');
    const { bytes, contentType, sha256 } = await this.checkFile(org, actor, input.fileName, input.content);
    const saved = await this.prisma.$transaction(async (tx) => {
      // Earlier versions of a file (AUDIT-007) do not count: only the files in use.
      const count = await this.store.collection(attachments).count({ entityType: input.entityType, entityId: input.entityId, removedAt: null, replacedById: null });
      if (count >= MAX_PER_RECORD) throw new DomainError('TOO_MANY_FILES', `A record can have at most ${MAX_PER_RECORD} files`, HttpStatus.CONFLICT);
      const same = await this.store.collection(attachments).findOne({ entityType: input.entityType, entityId: input.entityId, sha256, removedAt: null, replacedById: null }, { projection: { id: 1 } });
      if (same) throw new DomainError('DUPLICATE_FILE', 'This file is already attached to this record', HttpStatus.CONFLICT, { attachmentId: same.id });
      // Counted against the plan's uploads for the month (refused past it).
      await this.usage.takeUpload(tx, org.id, bytes.length);
      const row = await this.moved.create<{ id: string; fileName: string; contentType: string; sizeBytes: number; sha256: string; createdAt: Date }>(tx, ATTACHMENTS, org.id, {
        entityType: input.entityType,
        entityId: input.entityId,
        fileName: cleanFileName(input.fileName),
        contentType,
        sizeBytes: bytes.length,
        sha256,
        // Encryption at rest (SEC-011).
        ...this.vault.seal(bytes),
        uploadedById: actor.id,
        createdAt: new Date(),
        removedAt: null,
        removedById: null,
        removedReason: null,
      });
      const a = { id: row.id, fileName: row.fileName, contentType: row.contentType, sizeBytes: row.sizeBytes, sha256: row.sha256, createdAt: row.createdAt };
      await this.audit.append(tx, {
        orgId: org.id,
        actorId: actor.id,
        action: 'attachment.added',
        entityType: 'attachment',
        entityId: a.id,
        data: { on: input.entityType, entityId: input.entityId, fileName: a.fileName, sha256, sizeBytes: a.sizeBytes },
      });
      return { ...a, createdAt: a.createdAt.toISOString() };
    });
    const elsewhere = await this.elsewhere(org, actor, [saved.sha256], { entityType: input.entityType, entityId: input.entityId });
    return { ...saved, alsoOn: elsewhere.get(saved.sha256) ?? [] };
  }

  /**
   * A file Talk2Tax made itself (WFLOW-010: a document an automation generated), attached inside
   * the caller's transaction. No member uploads it, so no one's access is checked; `byUserId` is the
   * member who wrote the automation, and the audit entry has no actor. The record must exist.
   */
  async attachGeneratedInTx(tx: Tx, orgId: string, input: { entityType: AttachmentEntity; entityId: string; fileName: string; content: Buffer; byUserId: string; source: Record<string, string> }) {
    const bytes = input.content;
    if (!bytes.length || bytes.length > MAX_ATTACHMENT_BYTES || sniffContentType(bytes) !== 'application/pdf') throw new DomainError('UNSUPPORTED_FILE', 'The generated document is not a PDF of at most 5 MB');
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    const count = await this.store.collection(attachments).count({ entityType: input.entityType, entityId: input.entityId, removedAt: null, replacedById: null });
    if (count >= MAX_PER_RECORD) throw new DomainError('TOO_MANY_FILES', `The record already has ${MAX_PER_RECORD} files`, HttpStatus.CONFLICT);
    const same = await this.store.collection(attachments).findOne({ entityType: input.entityType, entityId: input.entityId, sha256, removedAt: null, replacedById: null }, { projection: { id: 1 } });
    if (same) throw new DomainError('DUPLICATE_FILE', 'The same document is already attached to this record', HttpStatus.CONFLICT);
    await this.usage.takeUpload(tx, orgId, bytes.length);
    const row = await this.moved.create<{ id: string; fileName: string }>(tx, ATTACHMENTS, orgId, {
      entityType: input.entityType,
      entityId: input.entityId,
      fileName: cleanFileName(input.fileName),
      contentType: 'application/pdf',
      sizeBytes: bytes.length,
      sha256,
      ...this.vault.seal(bytes),
      uploadedById: input.byUserId,
      createdAt: new Date(),
      removedAt: null,
      removedById: null,
      removedReason: null,
    });
    await this.audit.append(tx, { orgId, actorId: null, action: 'attachment.added', entityType: 'attachment', entityId: row.id, data: { on: input.entityType, entityId: input.entityId, fileName: row.fileName, sha256, sizeBytes: bytes.length, generatedBy: input.source } });
    return { id: row.id, fileName: row.fileName, sizeBytes: bytes.length, sha256 };
  }

  /** The checks every uploaded file passes: not empty, at most 5 MB, a known type by its bytes, and scanned. */
  private async checkFile(org: Org, actor: { id: string }, fileName: string, content: unknown) {
    // Only a Buffer is accepted, so a tampered body (an array or a string) never reaches the checks below.
    if (typeof content === 'string' || Array.isArray(content) || !Buffer.isBuffer(content)) throw new DomainError('EMPTY_FILE', 'The file is empty');
    const bytes: Buffer = content;
    if (bytes.length === 0) throw new DomainError('EMPTY_FILE', 'The file is empty');
    if (bytes.length > MAX_ATTACHMENT_BYTES) throw new DomainError('FILE_TOO_LARGE', 'Files can be at most 5 MB', HttpStatus.PAYLOAD_TOO_LARGE);
    const contentType = sniffContentType(bytes);
    if (!contentType) throw new DomainError('UNSUPPORTED_FILE', 'Only PDF, PNG, JPEG and WebP files can be attached', HttpStatus.UNSUPPORTED_MEDIA_TYPE);
    await this.scanner.check({ orgId: org.id, source: 'ATTACHMENT', fileName: cleanFileName(fileName), contentType, content: bytes, actorId: actor.id });
    return { bytes, contentType, sha256: createHash('sha256').update(bytes).digest('hex') };
  }

  /**
   * Document versioning (AUDIT-007): uploads a corrected or updated file in place of one in use.
   * The earlier file is kept unchanged and can still be opened from the history; the new one
   * takes the next version number. A file is replaced once, so the history is a single line.
   */
  async newVersion(org: Org, actor: { id: string }, id: string, input: { fileName: string; content: Buffer; note: string }) {
    const prev = await this.store.collection(attachments).findOne({ id }, { projection: { content: 0 } });
    if (!prev) throw new NotFoundException({ error: 'NOT_FOUND', message: 'Attachment not found' });
    const entityType = prev.entityType as AttachmentEntity;
    await this.entity(org, actor, entityType, prev.entityId, 'manage');
    if (prev.removedAt) throw new DomainError('REMOVED', 'This file was removed', HttpStatus.GONE);
    if (prev.replacedById) throw new DomainError('NOT_LATEST', 'A later version of this file was already uploaded; open the latest one', HttpStatus.CONFLICT, { attachmentId: prev.replacedById });
    const note = input.note.trim();
    const { bytes, contentType, sha256 } = await this.checkFile(org, actor, input.fileName, input.content);
    if (sha256 === prev.sha256) throw new DomainError('SAME_FILE', 'This is the same file as the current version', HttpStatus.CONFLICT);
    const version = (prev.version ?? 1) + 1;
    const saved = await this.prisma.$transaction(async (tx) => {
      await this.usage.takeUpload(tx, org.id, bytes.length);
      const now = new Date();
      const row = await this.moved
        .create<{ id: string; fileName: string; contentType: string; sizeBytes: number; sha256: string; createdAt: Date }>(tx, ATTACHMENTS, org.id, {
          entityType,
          entityId: prev.entityId,
          fileName: cleanFileName(input.fileName),
          contentType,
          sizeBytes: bytes.length,
          sha256,
          ...this.vault.seal(bytes),
          uploadedById: actor.id,
          createdAt: now,
          removedAt: null,
          removedById: null,
          removedReason: null,
          version,
          replacesId: prev.id,
          replacedById: null,
          replacedAt: null,
          versionNote: note,
        })
        .catch((e: { code?: number }) => {
          if (e?.code === 11000) throw new DomainError('NOT_LATEST', 'Someone else uploaded a new version of this file just now; open the latest one', HttpStatus.CONFLICT);
          throw e;
        });
      // Only a file not yet replaced is marked, so two uploads at once cannot both replace it.
      const r = await this.store.collection(attachments).updateOne({ id: prev.id, replacedById: null, removedAt: null }, { $set: { replacedById: row.id, replacedAt: now } });
      if (!r.matched) throw new DomainError('NOT_LATEST', 'This file changed while uploading; open the latest one', HttpStatus.CONFLICT);
      await this.audit.append(tx, {
        orgId: org.id,
        actorId: actor.id,
        action: 'attachment.new_version',
        entityType: 'attachment',
        entityId: row.id,
        data: { on: entityType, entityId: prev.entityId, replaces: prev.id, version, fileName: row.fileName, sha256, previousSha256: prev.sha256, note },
      });
      return { id: row.id, fileName: row.fileName, contentType: row.contentType, sizeBytes: row.sizeBytes, sha256: row.sha256, version, versionNote: note, createdAt: row.createdAt.toISOString() };
    });
    return saved;
  }

  /** Every version of a file, newest first, with who uploaded each and why. */
  async versions(org: Org, actor: { id: string }, id: string) {
    const start = await this.store.collection(attachments).findOne({ id }, { projection: { content: 0 } });
    if (!start) throw new NotFoundException({ error: 'NOT_FOUND', message: 'Attachment not found' });
    await this.entity(org, actor, start.entityType as AttachmentEntity, start.entityId, 'read');
    const all = await this.store.collection(attachments).find({ entityType: start.entityType, entityId: start.entityId }, { projection: { content: 0 } });
    const byId = new Map(all.map((a) => [a.id, a]));
    let first = start;
    for (let k = 0; first.replacesId && byId.has(first.replacesId) && k < 1000; k++) first = byId.get(first.replacesId)!;
    const chain = [first];
    for (let k = 0; chain[chain.length - 1]!.replacedById && byId.has(chain[chain.length - 1]!.replacedById!) && k < 1000; k++) chain.push(byId.get(chain[chain.length - 1]!.replacedById!)!);
    const users = await this.prisma.user.findMany({ where: { id: { in: [...new Set(chain.map((a) => a.uploadedById))] } }, select: { id: true, name: true } });
    const name = new Map(users.map((u) => [u.id, u.name]));
    return chain.reverse().map((a) => ({
      id: a.id,
      version: a.version ?? 1,
      fileName: a.fileName,
      contentType: a.contentType,
      sizeBytes: a.sizeBytes,
      sha256: a.sha256,
      note: a.versionNote ?? null,
      uploadedBy: name.get(a.uploadedById) ?? null,
      createdAt: a.createdAt.toISOString(),
      current: !a.replacedById,
      replacedAt: a.replacedAt?.toISOString() ?? null,
      removedAt: a.removedAt?.toISOString() ?? null,
      removedReason: a.removedReason,
    }));
  }

  /**
   * Duplicate files across records (DOC-018): files with the same SHA-256 on more than one record
   * the caller may see, most serious first. One receipt on two claims, or one vendor invoice on two
   * bills, may mean spending counted twice.
   */
  async duplicates(org: Org, actor: { id: string }) {
    const groups = await this.store.collection(attachments).aggregate<{ _id: string; files: { id: string; fileName: string; createdAt: Date; uploadedById: string; entityType: AttachmentEntity; entityId: string }[]; records: number }>([
      { $match: { removedAt: null } },
      { $group: { _id: '$sha256', files: { $push: { id: '$_id', fileName: '$fileName', createdAt: '$createdAt', uploadedById: '$uploadedById', entityType: '$entityType', entityId: '$entityId' } }, refs: { $addToSet: { t: '$entityType', i: '$entityId' } }, latest: { $max: '$createdAt' } } },
      { $project: { files: 1, latest: 1, records: { $size: '$refs' } } },
      { $match: { records: { $gt: 1 } } },
      { $sort: { latest: -1 } },
      { $limit: 300 },
    ]);
    const refs = await this.describe(org, actor, groups.flatMap((g) => g.files.map((f) => ({ entityType: f.entityType, entityId: f.entityId }))));
    const users = await this.prisma.user.findMany({ where: { id: { in: [...new Set(groups.flatMap((g) => g.files.map((f) => f.uploadedById)))] } }, select: { id: true, name: true } });
    const name = new Map(users.map((u) => [u.id, u.name]));
    const out = [];
    for (const g of groups) {
      const seen = g.files.filter((f) => refs.has(`${f.entityType}:${f.entityId}`));
      const records = new Set(seen.map((f) => `${f.entityType}:${f.entityId}`));
      if (records.size < 2) continue;
      const verdict = duplicateFileRisk([...records].map((k) => refs.get(k)!.use));
      out.push({
        sha256: g._id,
        ...verdict,
        latest: seen.reduce((m, f) => (f.createdAt > m ? f.createdAt : m), seen[0]!.createdAt).toISOString(),
        files: seen
          .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
          .map((f) => {
            const r = refs.get(`${f.entityType}:${f.entityId}`)!;
            return { attachmentId: f.id, fileName: f.fileName, uploadedAt: f.createdAt.toISOString(), uploadedBy: name.get(f.uploadedById) ?? null, entityType: f.entityType, entityId: f.entityId, label: r.label, path: r.path };
          }),
      });
    }
    out.sort(compareDuplicates);
    return { summary: { groups: out.length, high: out.filter((g) => g.risk === 'HIGH').length, medium: out.filter((g) => g.risk === 'MEDIUM').length }, items: out };
  }

  /**
   * The documents library (NAV-034): files in use (not removed, not replaced by a newer version)
   * on records the caller may see, newest first. Searches file names and record names; the search
   * is plain text, matched in memory, never a pattern built from the caller's words.
   */
  async library(org: Org, actor: { id: string }, q: { search?: string; recordType?: AttachmentEntity; fileType?: 'pdf' | 'image'; limit: number }) {
    const filter: Record<string, unknown> = { removedAt: null, replacedById: null };
    if (q.recordType) filter.entityType = q.recordType;
    if (q.fileType === 'pdf') filter.contentType = 'application/pdf';
    if (q.fileType === 'image') filter.contentType = { $in: ['image/png', 'image/jpeg', 'image/webp'] };
    const rows = await this.store.collection(attachments).find(filter, { projection: { content: 0 }, sort: { createdAt: -1 }, limit: LIBRARY_SCAN });
    const refs = await this.describe(org, actor, rows.map((r) => ({ entityType: r.entityType as AttachmentEntity, entityId: r.entityId })));
    const words = (q.search ?? '').toLowerCase().split(/\s+/).filter(Boolean);
    const visible = rows
      .map((r) => ({ r, ref: refs.get(`${r.entityType}:${r.entityId}`) }))
      .filter((x): x is { r: (typeof rows)[number]; ref: NonNullable<typeof x.ref> } => !!x.ref)
      .filter(({ r, ref }) => {
        const hay = `${r.fileName} ${ref.label}`.toLowerCase();
        return words.every((w) => hay.includes(w));
      });
    const page = visible.slice(0, q.limit);
    const users = await this.prisma.user.findMany({ where: { id: { in: [...new Set(page.map((x) => x.r.uploadedById))] } }, select: { id: true, name: true } });
    const name = new Map(users.map((u) => [u.id, u.name]));
    return {
      total: visible.length,
      truncated: rows.length === LIBRARY_SCAN,
      items: page.map(({ r, ref }) => ({
        id: r.id,
        fileName: r.fileName,
        contentType: r.contentType,
        sizeBytes: r.sizeBytes,
        version: r.version ?? 1,
        uploadedBy: name.get(r.uploadedById) ?? null,
        createdAt: r.createdAt.toISOString(),
        entityType: r.entityType,
        entityId: r.entityId,
        label: ref.label,
        path: ref.path,
      })),
    };
  }

  /** For each hash, the other records (that the caller may see) holding the same file. */
  private async elsewhere(org: Org, actor: { id: string }, hashes: string[], self: { entityType: AttachmentEntity; entityId: string }) {
    const out = new Map<string, { entityType: AttachmentEntity; entityId: string; label: string; path: string | null; fileName: string }[]>();
    if (!hashes.length) return out;
    const rows = await this.store.collection(attachments).find({ sha256: { $in: [...new Set(hashes)] }, removedAt: null }, { projection: { content: 0 } });
    const others = rows.filter((r) => !(r.entityType === self.entityType && r.entityId === self.entityId));
    if (!others.length) return out;
    const refs = await this.describe(org, actor, others.map((r) => ({ entityType: r.entityType as AttachmentEntity, entityId: r.entityId })));
    for (const r of others) {
      const d = refs.get(`${r.entityType}:${r.entityId}`);
      if (!d) continue;
      const list = out.get(r.sha256) ?? [];
      if (!list.some((x) => x.entityType === r.entityType && x.entityId === r.entityId)) list.push({ entityType: r.entityType as AttachmentEntity, entityId: r.entityId, label: d.label, path: d.path, fileName: r.fileName });
      out.set(r.sha256, list);
    }
    return out;
  }

  /** Names and screen paths of records, keeping only those the caller may see. */
  private async describe(org: Org, actor: { id: string }, list: { entityType: AttachmentEntity; entityId: string }[]) {
    const out = new Map<string, { label: string; path: string | null; use: FileUse }>();
    const ids = (t: AttachmentEntity) => [...new Set(list.filter((l) => l.entityType === t).map((l) => l.entityId))];
    const [docs, pays, journals, claims, lines, evidence, receipts, compliance, vaulted] = await Promise.all([
      ids('DOCUMENT').length ? this.prisma.document.findMany({ where: { orgId: org.id, id: { in: ids('DOCUMENT') } }, select: { id: true, kind: true, number: true } }) : [],
      ids('PAYMENT').length ? this.prisma.payment.findMany({ where: { orgId: org.id, id: { in: ids('PAYMENT') } }, select: { id: true, kind: true, number: true } }) : [],
      ids('JOURNAL_ENTRY').length ? this.prisma.journalEntry.findMany({ where: { orgId: org.id, id: { in: ids('JOURNAL_ENTRY') } }, select: { id: true, entryNumber: true } }) : [],
      ids('EXPENSE_CLAIM').length ? this.prisma.expenseClaim.findMany({ where: { orgId: org.id, id: { in: ids('EXPENSE_CLAIM') } }, select: { id: true, number: true, title: true } }) : [],
      ids('BANK_STATEMENT_LINE').length ? this.prisma.bankStatementLine.findMany({ where: { orgId: org.id, id: { in: ids('BANK_STATEMENT_LINE') } }, select: { id: true, accountId: true, description: true } }) : [],
      ids('AUDIT_EVIDENCE').length ? this.store.collection(auditEvidenceRequests).find({ id: { $in: ids('AUDIT_EVIDENCE') } }) : [],
      ids('EXPENSE_RECEIPT').length ? this.store.collection(expenseReceipts).find({ id: { $in: ids('EXPENSE_RECEIPT') } }) : [],
      ids('COMPLIANCE_DOCUMENT').length ? this.store.collection(complianceDocuments).find({ id: { $in: ids('COMPLIANCE_DOCUMENT') } }) : [],
      ids('VAULT_DOCUMENT').length ? this.store.collection(vaultDocuments).find({ id: { $in: ids('VAULT_DOCUMENT') } }) : [],
    ]);
    const DOC: Record<string, { label: string; path: string }> = { INVOICE: { label: 'Invoice', path: 'sales/invoices' }, CREDIT_NOTE: { label: 'Credit note', path: 'sales/invoices' }, BILL: { label: 'Bill', path: 'purchases/bills' }, VENDOR_CREDIT: { label: 'Vendor credit', path: 'purchases/bills' } };
    const found: [AttachmentEntity, string, { label: string; path: string | null; use: FileUse }][] = [
      ...docs.map((d) => ['DOCUMENT', d.id, { label: `${DOC[d.kind]?.label ?? d.kind} ${d.number ?? '(draft)'}`, path: `${DOC[d.kind]?.path ?? 'sales/invoices'}/${d.id}`, use: d.kind === 'BILL' ? 'BILL' : 'OTHER' }] as const),
      ...pays.map((p) => ['PAYMENT', p.id, { label: `${p.kind === 'RECEIPT' ? 'Receipt' : 'Payment'} ${p.number}`, path: `${p.kind === 'RECEIPT' ? 'sales/receipts' : 'purchases/payments'}/${p.id}`, use: 'OTHER' }] as const),
      ...journals.map((j) => ['JOURNAL_ENTRY', j.id, { label: `Journal ${j.entryNumber ?? '(draft)'}`, path: `journals/${j.id}`, use: 'OTHER' }] as const),
      ...claims.map((c) => ['EXPENSE_CLAIM', c.id, { label: `Expense claim ${c.number}: ${c.title}`, path: `expenses/${c.id}`, use: 'EXPENSE_CLAIM' }] as const),
      ...lines.map((l) => ['BANK_STATEMENT_LINE', l.id, { label: `Bank line: ${l.description}`, path: `banking/${l.accountId}`, use: 'OTHER' }] as const),
      ...evidence.map((r) => ['AUDIT_EVIDENCE', r.id, { label: `Evidence request ER-${String(r.number).padStart(3, '0')}: ${r.title}`, path: `audit-evidence/${r.id}`, use: 'OTHER' }] as const),
      ...receipts.map((r) => ['EXPENSE_RECEIPT', r.id, { label: `Receipt RC-${String(r.number).padStart(3, '0')}: ${r.merchant}`, path: 'expenses/receipts', use: 'EXPENSE_CLAIM' }] as const),
      ...compliance.map((d) => ['COMPLIANCE_DOCUMENT', d.id, { label: `Compliance document CD-${String(d.number).padStart(3, '0')}: ${d.title}`, path: `tax/compliance-documents/${d.id}`, use: 'OTHER' }] as const),
      ...vaulted.filter((d) => d.kind !== 'PAYROLL' || hasPermission(org.role, 'payroll.read')).map((d) => ['VAULT_DOCUMENT', d.id, { label: `Vault document VD-${String(d.number).padStart(3, '0')}: ${d.title}`, path: `documents/vault/${d.id}`, use: 'OTHER' }] as const),
      ...ids('CUSTOMER_ONBOARDING').map((id) => ['CUSTOMER_ONBOARDING', id, { label: 'Onboarding documents', path: null, use: 'OTHER' }] as const),
    ] as never;
    for (const [type, id, d] of found) {
      try {
        await this.entity(org, actor, type, id, 'read');
        out.set(`${type}:${id}`, d);
      } catch {
        // Not the caller's to see: left out rather than named.
      }
    }
    return out;
  }

  async content(org: Org, actor: { id: string }, id: string) {
    const a = await this.prisma.attachment.findFirst({ where: { id, orgId: org.id } });
    if (!a) throw new NotFoundException({ error: 'NOT_FOUND', message: 'Attachment not found' });
    await this.entity(org, actor, a.entityType, a.entityId, 'read');
    if (a.removedAt) throw new DomainError('REMOVED', 'This file was removed', HttpStatus.GONE);
    return { ...a, content: this.vault.open(a.content, a.contentKeyId, a.sha256) };
  }

  async remove(org: Org, actor: { id: string }, id: string, reason: string) {
    const a = await this.prisma.attachment.findFirst({ where: { id, orgId: org.id }, select: { entityType: true, entityId: true, removedAt: true, fileName: true } });
    if (!a) throw new NotFoundException({ error: 'NOT_FOUND', message: 'Attachment not found' });
    await this.entity(org, actor, a.entityType, a.entityId, 'manage');
    if (a.removedAt) throw new DomainError('ALREADY_REMOVED', 'This file was already removed', HttpStatus.CONFLICT);
    return this.prisma.$transaction(async (tx) => {
      await this.moved.update(tx, ATTACHMENTS, org.id, id, { removedAt: new Date(), removedById: actor.id, removedReason: reason });
      await this.audit.append(tx, { orgId: org.id, actorId: actor.id, action: 'attachment.removed', entityType: 'attachment', entityId: id, data: { fileName: a.fileName, reason } });
      return { id, removed: true };
    });
  }

  /** The record must exist in this organisation, and the caller needs read or manage rights on it. */
  private async entity(org: Org, actor: { id: string }, type: AttachmentEntity, id: string, access: 'read' | 'manage') {
    let permission: Permission;
    switch (type) {
      case 'DOCUMENT': {
        const d = await this.prisma.document.findFirst({ where: { id, orgId: org.id }, select: { kind: true } });
        if (!d) throw new NotFoundException({ error: 'NOT_FOUND', message: 'Document not found' });
        const area = d.kind === 'INVOICE' || d.kind === 'CREDIT_NOTE' ? 'sales' : 'purchases';
        permission = `${area}.${access}`;
        break;
      }
      case 'PAYMENT': {
        const p = await this.prisma.payment.findFirst({ where: { id, orgId: org.id }, select: { kind: true } });
        if (!p) throw new NotFoundException({ error: 'NOT_FOUND', message: 'Payment not found' });
        permission = `${p.kind === 'RECEIPT' ? 'sales' : 'purchases'}.${access}`;
        break;
      }
      case 'JOURNAL_ENTRY': {
        const j = await this.prisma.journalEntry.findFirst({ where: { id, orgId: org.id }, select: { id: true } });
        if (!j) throw new NotFoundException({ error: 'NOT_FOUND', message: 'Journal entry not found' });
        permission = access === 'read' ? 'journals.read' : 'journals.create';
        break;
      }
      case 'BANK_STATEMENT_LINE': {
        const l = await this.prisma.bankStatementLine.findFirst({ where: { id, orgId: org.id }, select: { id: true } });
        if (!l) throw new NotFoundException({ error: 'NOT_FOUND', message: 'Statement line not found' });
        permission = `banking.${access}`;
        break;
      }
      case 'CUSTOMER_ONBOARDING': {
        const o = await this.prisma.customerOnboarding.findFirst({ where: { id, orgId: org.id }, select: { status: true, party: true } });
        if (!o) throw new NotFoundException({ error: 'NOT_FOUND', message: 'Onboarding not found' });
        // The files behind an onboarding stay as they were once it is submitted.
        if (access === 'manage' && o.status !== 'OPEN') throw new DomainError('ONBOARDING_NOT_OPEN', 'Files can be added or removed only while the onboarding is in progress', HttpStatus.CONFLICT);
        permission = `${o.party === 'VENDOR' ? 'purchases' : 'sales'}.${access}`;
        break;
      }
      case 'AUDIT_EVIDENCE': {
        const r = await this.store.collection(auditEvidenceRequests).findById(id);
        if (!r) throw new NotFoundException({ error: 'NOT_FOUND', message: 'Evidence request not found' });
        permission = 'audit.read';
        if (access === 'manage' && hasPermission(org.role, permission)) {
          // Files are added or replaced only by the person asked (or the lead) while the request waits for them.
          const e = await this.store.collection(auditEngagements).findById(r.engagementId);
          if (r.status !== 'REQUESTED' || e?.status === 'CLOSED') throw new DomainError('EVIDENCE_NOT_OPEN', 'Files can be added or removed only while the evidence is still requested', HttpStatus.CONFLICT);
          if (actor.id !== r.ownerId && actor.id !== e?.leadId) throw new DomainError('FORBIDDEN', 'Only the person asked for the evidence, or the engagement lead, adds files to it', HttpStatus.FORBIDDEN);
        }
        break;
      }
      case 'VAULT_DOCUMENT': {
        // The document vault (DOC-001): accountants read and file; payroll documents also need payroll read.
        const d = await this.store.collection(vaultDocuments).findById(id);
        if (!d) throw new NotFoundException({ error: 'NOT_FOUND', message: 'Vault document not found' });
        permission = access === 'read' ? 'journals.read' : 'journals.create';
        if (d.kind === 'PAYROLL' && !hasPermission(org.role, 'payroll.read')) throw new DomainError('FORBIDDEN', 'Payroll documents need payroll read', HttpStatus.FORBIDDEN);
        break;
      }
      case 'COMPLIANCE_DOCUMENT':
        return this.complianceDocs.attachmentAccess(org, id, access);
      case 'EXPENSE_RECEIPT':
        // Uploaders see and change files on their own unmatched receipts; finance on any.
        return this.receipts.attachmentAccess(org, actor.id, id, access);
      case 'EXPENSE_CLAIM':
        // Claimants see and add receipts on their own claims; see ExpensesService.
        return this.expenses.attachmentAccess(org, actor.id, id, access);
      default:
        throw new DomainError('INVALID_ENTITY', 'Unknown record type');
    }
    if (!hasPermission(org.role, permission)) {
      throw new DomainError('FORBIDDEN', `Your role (${org.role}) cannot ${access === 'read' ? 'see' : 'change'} files on this record; it needs ${permission}`, HttpStatus.FORBIDDEN);
    }
  }
}
