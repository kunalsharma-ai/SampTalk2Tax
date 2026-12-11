import { HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import {
  D,
  Dec,
  DocumentKind,
  DocumentLineInput,
  Ledger,
  TaxRateInfo,
  addDays,
  allocationIssues,
  atRate,
  checkRate,
  isSupportedCurrency,
  rateOn,
  settlement,
  toFunctional,
  applyReverseCharge,
  applyWithholding,
  buildDocumentJournal,
  buildPaymentJournal,
  computeDocument,
  dec,
  documentNumber,
  debitNoteNumber,
  ledgerOf,
  minorUnits,
} from '@talk2tax/accounting-engine';
import { Allocation, Contact, Document, Payment, Prisma } from '@talk2tax/database';
import { randomUUID } from 'node:crypto';
import { hasPermission, RoleName } from '@talk2tax/security';
import { RevenueRecognitionService } from '../revenue-recognition/revenue-recognition.service';
import { GstCategory, gstHeads, gstSplitter, hsnIssue } from '@talk2tax/tax-engine';
import { currentApproval, policyFor } from '../approvals/approval-rules';
import { AuditService } from '../audit/audit.service';
import { fromDbDate, toDbDate, todayIso } from '../common/dates';
import { checkLineDimensions } from '../dimensions/check';
import { ALLOCATIONS, APPROVAL_REQUESTS, DOCUMENTS, newAllocation, newDocument, PAYMENTS } from '../db/collections/sales';
import { MovedTables } from '../db/moved-table';
import { CustomerOnboardingService } from '../customer-onboarding/customer-onboarding.service';
import { DomainError } from '../common/errors';
import { nextCounter } from '../db/counters';
import { PrismaService, Tx } from '../common/prisma.service';
import { TaxRateVersionsService } from '../tax-rates/tax-rate-versions.service';
import { GstService, SupplyFacts } from '../gst/gst.service';
import { JournalsService } from '../journals/journals.service';
import { WithholdingFacts, WithholdingService } from '../withholding/withholding.service';
import { assertBillMatches, checkBillOrder } from '../purchase-orders/matching';
import { ledgerKinds, SubledgerService } from './subledger.service';
import { lockRow } from '../db/locks';
import { takeTurn } from '../db/data-client';

export interface LedgerOrg {
  id: string;
  role: RoleName;
  functionalCurrency: string;
}

interface Actor {
  id: string;
}

export interface DocumentInput {
  kind: DocumentKind;
  contactId: string;
  issueDate: string;
  dueDate?: string;
  reference?: string | null;
  memo?: string | null;
  /** India GST place of supply; see GstService.supplyFacts for the defaults. */
  placeOfSupply?: string | null;
  /** India GST reverse charge (bills and vendor credits): the organisation pays the GST instead of the supplier. */
  reverseCharge?: boolean;
  /** TDS section on a bill, or TCS section on an invoice. */
  withholdingSectionId?: string | null;
  /** ISO currency; the functional currency when left out. */
  currency?: string | null;
  /** Functional currency per one unit; the recorded rate on or before the issue date when left out. */
  exchangeRate?: string | null;
  /** Sales: makes this invoice a debit note raising the value of this earlier posted invoice (DN- series). */
  debitNoteFor?: string | null;
  /** Bills: the purchase order this bill is matched to; its lines can point at the order's lines. */
  purchaseOrderId?: string | null;
  lines: DocumentLineInput[];
}

export interface PaymentInput {
  contactId: string;
  date: string;
  bankAccountId: string;
  amount: string;
  /** ISO currency; the functional currency when left out. */
  currency?: string | null;
  /** Functional currency per one unit; the recorded rate on or before the date when left out. */
  exchangeRate?: string | null;
  reference?: string | null;
  memo?: string | null;
  allocations: { documentId: string; amount: string }[];
}

const DOC_INCLUDE = {
  contact: { select: { id: true, name: true, email: true } },
  lines: { orderBy: { lineNo: 'asc' }, include: { account: { select: { code: true, name: true } }, tax: { select: { name: true, kind: true, gstCategory: true } } } },
  allocationsIn: {
    where: { removedOn: null },
    orderBy: { createdAt: 'asc' },
    include: { payment: { select: { id: true, number: true, date: true, kind: true } }, creditDocument: { select: { id: true, number: true, issueDate: true, kind: true } }, writeOff: { select: { id: true, number: true } } },
  },
  allocationsOut: { where: { removedOn: null }, orderBy: { createdAt: 'asc' }, include: { target: { select: { id: true, number: true, kind: true } } } },
  withholdingSection: { select: { id: true, code: true, name: true } },
  depositItems: { where: { active: true }, include: { deposit: { select: { id: true, number: true, depositDate: true, challanReference: true } } } },
  debitNoteFor: { select: { id: true, number: true, issueDate: true, total: true } },
  debitNotes: { orderBy: { createdAt: 'asc' }, select: { id: true, number: true, status: true, issueDate: true, total: true } },
} satisfies Prisma.DocumentInclude;
type DocWithAll = Prisma.DocumentGetPayload<{ include: typeof DOC_INCLUDE }>;

const PAY_INCLUDE = {
  contact: { select: { id: true, name: true } },
  bankAccount: { select: { id: true, code: true, name: true } },
  allocations: { where: { removedOn: null }, orderBy: { createdAt: 'asc' }, include: { target: { select: { id: true, number: true, kind: true, total: true } } } },
} satisfies Prisma.PaymentInclude;
type PayWithAll = Prisma.PaymentGetPayload<{ include: typeof PAY_INCLUDE }>;

export type DocumentView = 'all' | 'draft' | 'open' | 'overdue' | 'paid' | 'void';
/** Orders a document list can be shown in (DS-007). */
export const DOCUMENT_SORTS = ['newest', 'oldest', 'total_desc', 'total_asc', 'due_soonest', 'number'] as const;
export type DocumentSort = (typeof DOCUMENT_SORTS)[number];
export interface DocumentListFilters {
  search?: string;
  from?: string;
  to?: string;
  minTotal?: string;
  maxTotal?: string;
  sort?: DocumentSort;
}

function requestHash(input: unknown): string {
  return createHash('sha256').update(JSON.stringify(input)).digest('hex');
}

/**
 * Invoices, credit notes, bills, vendor credits, receipts and payments.
 *
 * Every posting goes through JournalsService.postSystemEntry in the same database
 * transaction as the document change, so a document is never posted without its
 * journal (or the other way round). Corrections are made by voiding, which posts
 * an exact reversal; nothing posted is edited or deleted.
 */
@Injectable()
export class DocumentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly journals: JournalsService,
    private readonly subledger: SubledgerService,
    private readonly gst: GstService,
    private readonly withholding: WithholdingService,
    private readonly moved: MovedTables,
    private readonly recognition: RevenueRecognitionService,
    private readonly rateVersions: TaxRateVersionsService,
  ) {}

  // ------------------------------------------------------------------ reads

  async list(org: LedgerOrg, ledger: Ledger, q: { kind?: DocumentKind; view: DocumentView; contactId?: string; limit: number; offset: number } & DocumentListFilters) {
    const k = ledgerKinds(ledger);
    const kinds = q.kind ? [q.kind] : [k.charge, k.credit];
    this.assertKinds(ledger, kinds);
    const today = toDbDate(todayIso());
    const docs = await this.prisma.document.findMany({
      where: {
        orgId: org.id,
        kind: { in: kinds },
        ...(q.contactId ? { contactId: q.contactId } : {}),
        ...(q.view === 'draft' ? { status: 'DRAFT' } : q.view === 'void' ? { status: 'VOID' } : q.view === 'all' ? {} : { status: 'POSTED' }),
        ...(q.view === 'overdue' ? { dueDate: { lt: today }, kind: { in: kinds.filter((x) => x === 'INVOICE' || x === 'BILL') } } : {}),
        ...(q.from || q.to ? { issueDate: { ...(q.from ? { gte: toDbDate(q.from) } : {}), ...(q.to ? { lte: toDbDate(q.to) } : {}) } } : {}),
      },
      select: { id: true, kind: true, status: true, number: true, debitNoteForId: true, contactId: true, issueDate: true, dueDate: true, reference: true, currency: true, exchangeRate: true, subtotal: true, taxTotal: true, total: true, createdAt: true },
    });
    // What has been used of each: allocations to it, or (for a credit) from it.
    const ids = docs.map((d) => d.id);
    const allocs = ids.length ? await this.prisma.allocation.findMany({ where: { orgId: org.id, removedOn: null, OR: [{ targetId: { in: ids } }, { creditDocumentId: { in: ids } }] }, select: { targetId: true, creditDocumentId: true, amount: true } }) : [];
    const used = new Map<string, Prisma.Decimal>();
    const add = (id: string | null, v: Prisma.Decimal) => id && used.set(id, (used.get(id) ?? new Prisma.Decimal(0)).plus(v));
    for (const a of allocs) {
      add(a.targetId, a.amount);
      if (a.creditDocumentId !== a.targetId) add(a.creditDocumentId, a.amount);
    }
    const usedOf = (id: string) => used.get(id) ?? new Prisma.Decimal(0);
    let shown = docs.filter((d) => (q.view === 'open' || q.view === 'overdue' ? d.total.gt(usedOf(d.id)) : q.view === 'paid' ? d.total.eq(usedOf(d.id)) : true));
    if (q.minTotal) shown = shown.filter((d) => d.total.gte(q.minTotal!));
    if (q.maxTotal) shown = shown.filter((d) => d.total.lte(q.maxTotal!));
    const words = (q.search ?? '').toLowerCase().split(/\s+/).filter(Boolean).slice(0, 8);
    const needNames = words.length ? [...new Set(shown.map((d) => d.contactId))] : [];
    const allNames = new Map((needNames.length ? await this.prisma.contact.findMany({ where: { orgId: org.id, id: { in: needNames } }, select: { id: true, name: true } }) : []).map((c) => [c.id, c.name]));
    if (words.length) {
      shown = shown.filter((d) => {
        const text = `${d.number ?? ''} ${d.reference ?? ''} ${allNames.get(d.contactId) ?? ''}`.toLowerCase();
        return words.every((w) => text.includes(w));
      });
    }
    // Default: as PostgreSQL ordered them: newest first, then number descending with drafts (no number) first, then newest created.
    const byNewest = (a: (typeof docs)[number], b: (typeof docs)[number]) =>
      b.issueDate.getTime() - a.issueDate.getTime() || (a.number === b.number ? 0 : a.number === null ? -1 : b.number === null ? 1 : a.number < b.number ? 1 : -1) || b.createdAt.getTime() - a.createdAt.getTime();
    const sorts: Record<DocumentSort, (a: (typeof docs)[number], b: (typeof docs)[number]) => number> = {
      newest: byNewest,
      oldest: (a, b) => -byNewest(a, b),
      total_desc: (a, b) => b.total.comparedTo(a.total) || byNewest(a, b),
      total_asc: (a, b) => a.total.comparedTo(b.total) || byNewest(a, b),
      due_soonest: (a, b) => (a.dueDate?.getTime() ?? Infinity) - (b.dueDate?.getTime() ?? Infinity) || byNewest(a, b), // not money
      number: (a, b) => (a.number ?? '').localeCompare(b.number ?? '', 'en', { numeric: true }) || byNewest(a, b),
    };
    shown.sort(sorts[q.sort ?? 'newest']);
    const count = shown.length;
    const page = shown.slice(q.offset, q.offset + q.limit);
    const names = words.length ? allNames : new Map((page.length ? await this.prisma.contact.findMany({ where: { orgId: org.id, id: { in: [...new Set(page.map((d) => d.contactId))] } }, select: { id: true, name: true } }) : []).map((c) => [c.id, c.name]));
    const rows = page.map((d) => ({
      id: d.id,
      kind: d.kind,
      status: d.status as string,
      number: d.number,
      contact_id: d.contactId,
      contact_name: names.get(d.contactId) ?? '',
      issue_date: d.issueDate,
      due_date: d.dueDate,
      reference: d.reference,
      currency: d.currency as string,
      exchange_rate: d.exchangeRate,
      subtotal: d.subtotal,
      tax_total: d.taxTotal,
      total: d.total,
      used: used.has(d.id) ? usedOf(d.id) : null,
      debit_note: d.debitNoteForId !== null,
    }));
    const todayIsoStr = todayIso();
    return {
      total: Number(count),
      items: rows.map((r) => {
        const scale = minorUnits(r.currency);
        const total = new D(r.total.toFixed());
        const used = new D(r.used?.toFixed() ?? '0');
        const due = fromDbDate(r.due_date);
        const open = r.status === 'POSTED' ? total.minus(used) : new D(0);
        return {
          id: r.id,
          kind: r.kind,
          status: r.status,
          number: r.number,
          contact: { id: r.contact_id, name: r.contact_name },
          issueDate: fromDbDate(r.issue_date),
          dueDate: due,
          reference: r.reference,
          currency: r.currency,
          exchangeRate: r.exchange_rate.toFixed(),
          functionalTotal: toFunctional(total, r.exchange_rate.toFixed(), org.functionalCurrency).toFixed(minorUnits(org.functionalCurrency)),
          subtotal: r.subtotal.toFixed(scale),
          taxTotal: r.tax_total.toFixed(scale),
          total: total.toFixed(scale),
          allocated: used.toFixed(scale),
          amountDue: open.toFixed(scale),
          paymentStatus: paymentStatus(r.status, total, used),
          isDebitNote: r.debit_note,
          isOverdue: r.status === 'POSTED' && (r.kind === 'INVOICE' || r.kind === 'BILL') && open.gt(0) && due < todayIsoStr,
        };
      }),
    };
  }

  async get(org: LedgerOrg, ledger: Ledger, id: string) {
    const d = await this.prisma.document.findFirst({ where: { id, orgId: org.id }, include: DOC_INCLUDE });
    if (!d || ledgerOf(d.kind) !== ledger) throw new NotFoundException({ error: 'NOT_FOUND', message: 'Document not found' });
    return this.serializeDoc(org, d);
  }

  async listPayments(org: LedgerOrg, ledger: Ledger, q: { contactId?: string; limit: number; offset: number }) {
    const where: Prisma.PaymentWhereInput = { orgId: org.id, kind: ledgerKinds(ledger).payment, contactId: q.contactId };
    const [total, rows] = await Promise.all([
      this.prisma.payment.count({ where }),
      this.prisma.payment.findMany({ where, include: PAY_INCLUDE, orderBy: [{ date: 'desc' }, { number: 'desc' }], take: q.limit, skip: q.offset }),
    ]);
    return { total, items: rows.map((p) => this.serializePayment(org, p)) };
  }

  async getPayment(org: LedgerOrg, ledger: Ledger, id: string) {
    const p = await this.prisma.payment.findFirst({ where: { id, orgId: org.id, kind: ledgerKinds(ledger).payment }, include: PAY_INCLUDE });
    if (!p) throw new NotFoundException({ error: 'NOT_FOUND', message: 'Payment not found' });
    return this.serializePayment(org, p);
  }

  // ------------------------------------------------------------------ documents

  async create(org: LedgerOrg, actor: Actor, ledger: Ledger, input: DocumentInput, opts: { post: boolean; overrideCreditLimit?: boolean }) {
    this.assertKinds(ledger, [input.kind]);
    if (opts.post) this.requirePermission(org, 'journals.post', 'post documents');
    return this.inTurn(org.id, () =>
      this.prisma.$transaction(async (tx) => {
        const doc = await this.createDraftInTx(tx, org, actor, ledger, input);
        if (opts.post) await this.postInTx(tx, org, actor, doc.id, opts.overrideCreditLimit ?? false);
        return this.serializeDoc(org, await tx.document.findUniqueOrThrow({ where: { id: doc.id }, include: DOC_INCLUDE }));
      }),
    );
  }

  /** Save a draft document inside the caller's transaction (also used to bill sales orders). */
  async createDraftInTx(tx: Tx, org: LedgerOrg, actor: Actor, ledger: Ledger, input: DocumentInput) {
    this.assertKinds(ledger, [input.kind]);
    const prepared = await this.prepare(tx, org, ledger, input);
    const doc = await this.moved.create<Document>(tx, DOCUMENTS, org.id, newDocument({
      kind: input.kind,
      contactId: input.contactId,
      issueDate: toDbDate(input.issueDate),
      dueDate: toDbDate(prepared.dueDate),
      reference: input.reference || null,
      memo: input.memo || null,
      currency: prepared.currency,
      exchangeRate: String(prepared.rate),
      debitNoteForId: prepared.debitNoteFor?.id ?? null,
      purchaseOrderId: prepared.purchaseOrderId,
      ...gstColumns(prepared.gst),
      ...taxColumns(prepared.computed, prepared.withholding),
      subtotal: prepared.computed.subtotal.toFixed(),
      taxTotal: prepared.computed.taxTotal.toFixed(),
      total: prepared.computed.total.toFixed(),
      createdById: actor.id,
      lines: lineRows(prepared.computed.lines),
    }));
    await this.audit.append(tx, {
      orgId: org.id,
      actorId: actor.id,
      action: 'document.draft_created',
      entityType: 'document',
      entityId: doc.id,
      data: { kind: input.kind, total: prepared.computed.total.toFixed(), contactId: input.contactId, ...(prepared.debitNoteFor ? { debitNoteFor: prepared.debitNoteFor.number } : {}) },
    });
    return doc;
  }

  /** Post a draft inside the caller's transaction (recurring bills that post themselves). The caller checks journals.post. */
  async postDraftInTx(tx: Tx, org: LedgerOrg, actor: Actor, id: string) {
    await this.postInTx(tx, org, actor, id, false);
  }

  /** A sales document's lines and totals worked out by the invoice rules, without saving anything (quotations and orders). */
  async computeSales(tx: Tx, org: LedgerOrg, input: Omit<DocumentInput, 'kind' | 'withholdingSectionId' | 'reverseCharge'>) {
    const p = await this.prepare(tx, org, 'SALES', { ...input, kind: 'INVOICE' });
    return { computed: p.computed, gst: p.gst };
  }

  /** A purchase's lines and totals worked out by the bill rules, without saving anything (purchase orders). */
  async computePurchase(tx: Tx, org: LedgerOrg, input: Omit<DocumentInput, 'kind' | 'withholdingSectionId' | 'reverseCharge' | 'reference' | 'purchaseOrderId'>) {
    const p = await this.prepare(tx, org, 'PURCHASES', { ...input, kind: 'BILL' });
    return { computed: p.computed, gst: p.gst };
  }

  async updateDraft(org: LedgerOrg, actor: Actor, ledger: Ledger, id: string, input: DocumentInput) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await this.lockDocument(tx, org.id, ledger, id);
      if (existing.status !== 'DRAFT') throw new DomainError('DOCUMENT_POSTED', 'Posted documents cannot be edited; void and re-issue instead', HttpStatus.CONFLICT);
      if (existing.kind !== input.kind) throw new DomainError('KIND_CHANGE', 'A draft cannot change its document type');
      const prepared = await this.prepare(tx, org, ledger, input, id);
      await this.cancelApprovals(tx, org.id, id);
      await this.moved.update(tx, DOCUMENTS, org.id, id, {
        contactId: input.contactId,
        issueDate: toDbDate(input.issueDate),
        dueDate: toDbDate(prepared.dueDate),
        reference: input.reference || null,
        memo: input.memo || null,
        currency: prepared.currency,
        exchangeRate: String(prepared.rate),
        debitNoteForId: prepared.debitNoteFor?.id ?? null,
        purchaseOrderId: prepared.purchaseOrderId,
        ...gstColumns(prepared.gst),
        ...taxColumns(prepared.computed, prepared.withholding),
        subtotal: prepared.computed.subtotal.toFixed(),
        taxTotal: prepared.computed.taxTotal.toFixed(),
        total: prepared.computed.total.toFixed(),
        lines: lineRows(prepared.computed.lines),
        updatedAt: new Date(),
      });
      await this.audit.append(tx, { orgId: org.id, actorId: actor.id, action: 'document.draft_updated', entityType: 'document', entityId: id, data: { total: prepared.computed.total.toFixed() } });
      return this.serializeDoc(org, await tx.document.findUniqueOrThrow({ where: { id }, include: DOC_INCLUDE }));
    });
  }

  async deleteDraft(org: LedgerOrg, actor: Actor, ledger: Ledger, id: string) {
    await this.prisma.$transaction((tx) => this.deleteDraftInTx(tx, org, actor, ledger, id));
  }

  /** Deletes a draft inside the caller's transaction (a purchase return taking back its vendor credit). */
  async deleteDraftInTx(tx: Tx, org: LedgerOrg, actor: Actor, ledger: Ledger, id: string) {
    const existing = await this.lockDocument(tx, org.id, ledger, id);
    if (existing.status !== 'DRAFT') throw new DomainError('DOCUMENT_POSTED', 'Posted documents cannot be deleted; void them instead', HttpStatus.CONFLICT);
    // Its approval requests stay on record without the draft (the copy's foreign key did this).
    await this.moved.updateMany(tx, APPROVAL_REQUESTS, org.id, { documentId: id }, { documentId: null });
    await this.moved.remove(tx, DOCUMENTS, org.id, id);
    await this.audit.append(tx, { orgId: org.id, actorId: actor.id, action: 'document.draft_deleted', entityType: 'document', entityId: id, data: { kind: existing.kind } });
  }

  async post(org: LedgerOrg, actor: Actor, ledger: Ledger, id: string, overrideCreditLimit: boolean) {
    this.requirePermission(org, 'journals.post', 'post documents');
    return this.inTurn(org.id, () =>
      this.prisma.$transaction(async (tx) => {
        await this.lockDocument(tx, org.id, ledger, id);
        await this.postInTx(tx, org, actor, id, overrideCreditLimit);
        return this.serializeDoc(org, await tx.document.findUniqueOrThrow({ where: { id }, include: DOC_INCLUDE }));
      }),
    );
  }

  async void(org: LedgerOrg, actor: Actor, ledger: Ledger, id: string, input: { date: string; reason: string }) {
    this.requirePermission(org, 'journals.reverse', 'void documents');
    return this.prisma.$transaction(async (tx) => {
      const doc = await this.lockDocument(tx, org.id, ledger, id);
      if (doc.status !== 'POSTED') throw new DomainError('NOT_POSTED', doc.status === 'VOID' ? 'Document is already void' : 'Drafts are deleted, not voided', HttpStatus.CONFLICT);
      const active = await tx.allocation.count({ where: { orgId: org.id, removedOn: null, OR: [{ targetId: id }, { creditDocumentId: id }] } });
      if (active > 0) throw new DomainError('HAS_ALLOCATIONS', 'Remove the payments and credits applied to this document before voiding it', HttpStatus.CONFLICT);
      const notes = await tx.document.findMany({ where: { orgId: org.id, debitNoteForId: id, status: { not: 'VOID' } }, select: { number: true } });
      if (notes.length) throw new DomainError('HAS_DEBIT_NOTES', `${doc.number} has ${notes.length === 1 ? 'a debit note' : 'debit notes'} (${notes.map((n) => n.number ?? 'a draft').join(', ')}); void or delete ${notes.length === 1 ? 'it' : 'them'} first`, HttpStatus.CONFLICT);
      const deposited = await tx.withholdingDepositItem.findFirst({ where: { documentId: id, active: true }, include: { deposit: { select: { number: true } } } });
      if (deposited) throw new DomainError('TAX_DEPOSITED', `The ${doc.withholdingKind} on this document was deposited in ${deposited.deposit.number}; void that deposit first`, HttpStatus.CONFLICT);
      const irn = await tx.eInvoice.findFirst({ where: { orgId: org.id, documentId: id, status: 'ACTIVE' }, select: { irn: true } });
      if (irn) throw new DomainError('HAS_IRN', `${doc.number} has an IRN on the e-invoice portal; record the IRN's cancellation first, or issue a credit note`, HttpStatus.CONFLICT);
      const ewb = await tx.eWayBill.findFirst({ where: { orgId: org.id, documentId: id, status: 'ACTIVE' }, select: { number: true } });
      if (ewb) throw new DomainError('HAS_EWAY_BILL', `${doc.number} has live e-way bill ${ewb.number}; record its cancellation on the portal first`, HttpStatus.CONFLICT);
      if (input.date < fromDbDate(doc.issueDate)) throw new DomainError('INVALID_DATE', 'The void date cannot be before the document date');
      const rev = await this.journals.reverseSystemEntry(tx, org, actor, doc.journalEntryId!, { date: input.date, memo: `Void ${doc.number}: ${input.reason}` });
      await this.moved.update(tx, DOCUMENTS, org.id, id, { status: 'VOID', voidJournalEntryId: rev.id, voidDate: toDbDate(input.date), voidReason: input.reason, updatedAt: new Date() });
      if (doc.kind === 'INVOICE') await this.recognition.onVoid(tx, org, actor, { id, number: doc.number! }, input.date);
      await this.audit.append(tx, { orgId: org.id, actorId: actor.id, action: 'document.voided', entityType: 'document', entityId: id, data: { number: doc.number, date: input.date, reason: input.reason, reversalEntryId: rev.id } });
      return this.serializeDoc(org, await tx.document.findUniqueOrThrow({ where: { id }, include: DOC_INCLUDE }));
    });
  }

  /** Apply a posted credit note / vendor credit against a posted invoice / bill of the same contact. */
  async applyCredit(org: LedgerOrg, actor: Actor, ledger: Ledger, targetId: string, input: { creditDocumentId: string; amount: string }) {
    return this.prisma.$transaction((tx) => this.applyCreditInTx(tx, org, actor, ledger, targetId, input));
  }

  /** Applies a posted credit to a posted charge inside the caller's transaction (also used for CIS deductions). */
  async applyCreditInTx(tx: Tx, org: LedgerOrg, actor: Actor, ledger: Ledger, targetId: string, input: { creditDocumentId: string; amount: string }) {
    {
      const [first, second] = [targetId, input.creditDocumentId].sort();
      const a = await this.lockDocument(tx, org.id, ledger, first);
      const b = await this.lockDocument(tx, org.id, ledger, second);
      const target = a.id === targetId ? a : b;
      const credit = a.id === targetId ? b : a;
      const k = ledgerKinds(ledger);
      if (target.kind !== k.charge || credit.kind !== k.credit) throw new DomainError('INVALID_ALLOCATION', `Apply a ${k.credit.toLowerCase().replace('_', ' ')} to a ${k.charge.toLowerCase()}`);
      if (target.status !== 'POSTED' || credit.status !== 'POSTED') throw new DomainError('NOT_POSTED', 'Both documents must be posted', HttpStatus.CONFLICT);
      if (target.contactId !== credit.contactId) throw new DomainError('INVALID_ALLOCATION', 'The credit belongs to a different contact');
      if (target.currency !== credit.currency) throw new DomainError('CURRENCY_MISMATCH', `${target.number} is in ${target.currency} and ${credit.number} is in ${credit.currency}`);
      const amount = dec(input.amount);
      const issues = allocationIssues(amount, await this.remainingOfCredit(tx, credit.id, credit.total), await this.outstandingOf(tx, target.id, target.total), target.currency);
      if (issues.length) throw new DomainError('INVALID_ALLOCATION', issues.join('; '));
      const date = [fromDbDate(target.issueDate), fromDbDate(credit.issueDate)].sort()[1];
      const fx = await this.realiseFx(tx, org, actor, ledger, { amount, currency: target.currency, date, targetRate: target.exchangeRate.toFixed(), sourceRate: credit.exchangeRate.toFixed(), memo: `${credit.number} settles ${target.number}` });
      const al = await this.moved.create<Allocation>(tx, ALLOCATIONS, org.id, newAllocation({ targetId: target.id, creditDocumentId: credit.id, amount: amount.toFixed(), date: toDbDate(date), createdById: actor.id, ...fx }));
      await this.audit.append(tx, { orgId: org.id, actorId: actor.id, action: 'allocation.created', entityType: 'allocation', entityId: al.id, data: { targetId: target.id, creditDocumentId: credit.id, amount: amount.toFixed(), ...(fx.fxJournalEntryId ? { fxGain: fx.fxGain, fxJournalEntryId: fx.fxJournalEntryId } : {}) } });
      return this.serializeDoc(org, await tx.document.findUniqueOrThrow({ where: { id: target.id }, include: DOC_INCLUDE }));
    }
  }

  // ------------------------------------------------------------------ payments

  async createPayment(org: LedgerOrg, actor: Actor, ledger: Ledger, input: PaymentInput, idempotencyKey?: string) {
    const hash = idempotencyKey ? requestHash({ ledger, input }) : undefined;
    if (idempotencyKey) {
      const replay = await this.findIdempotentPayment(org, idempotencyKey, hash!);
      if (replay) return { replayed: true, payment: replay };
    }
    try {
      const payment = await this.prisma.$transaction(async (tx) => {
        const p = await this.recordPaymentInTx(tx, org, actor, ledger, input, { idempotencyKey, hash });
        return this.serializePayment(org, await tx.payment.findUniqueOrThrow({ where: { id: p.id }, include: PAY_INCLUDE }));
      });
      return { replayed: false, payment };
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        if (idempotencyKey) {
          const replay = await this.findIdempotentPayment(org, idempotencyKey, hash!);
          if (replay) return { replayed: true, payment: replay };
        }
        // Another payment took the same number concurrently; the caller can retry safely.
        throw new DomainError('CONCURRENT_NUMBERING', 'Another payment was recorded at the same moment; please retry', HttpStatus.CONFLICT);
      }
      throw e;
    }
  }

  /** Records a receipt or payment and its allocations inside the caller's transaction. */
  async recordPaymentInTx(tx: Tx, org: LedgerOrg, actor: Actor, ledger: Ledger, input: PaymentInput, opts: { idempotencyKey?: string; hash?: string } = {}) {
    const kind = ledgerKinds(ledger).payment;
    const { idempotencyKey, hash } = opts;
    await this.checkContact(tx, org.id, ledger, input.contactId);
    // AP-002: a vendor being onboarded is paid once the onboarding is approved.
    if (ledger === 'PURCHASES') {
      const v = await tx.contact.findFirst({ where: { id: input.contactId, orgId: org.id }, select: { id: true, name: true } });
      if (v) await CustomerOnboardingService.assertCanPayOrBill(tx, org.id, v, 'payments');
    }
    const bank = await tx.account.findFirst({ where: { id: input.bankAccountId, orgId: org.id } });
    if (!bank || !bank.isPostable || !bank.isActive || !['BANK', 'CASH'].includes(bank.subtype ?? '')) {
      throw new DomainError('INVALID_BANK_ACCOUNT', 'Choose an active bank or cash account');
    }
    const amount = dec(input.amount);
    const { currency, rate } = await this.currencyAndRate(tx, org, input.currency, input.exchangeRate, input.date);
    const control = await this.controlAccount(tx, org.id, ledger);
    const lines = atRate(buildPaymentJournal(kind, amount, bank.id, control, currency), currency, rate, org.functionalCurrency, null);
    const n = await this.nextNumber(tx, org.id, kind);
    const number = documentNumber(kind, n);
    const contact = await tx.contact.findUniqueOrThrow({ where: { id: input.contactId } });
    const je = await this.journals.postSystemEntry(tx, org, actor, {
      date: input.date,
      source: 'PAYMENT',
      memo: `${number} · ${contact.name}${input.memo ? ` · ${input.memo}` : ''}`,
      reference: number,
      lines,
    });
    const p = await this.moved.create<Payment>(tx, PAYMENTS, org.id, {
        status: 'POSTED',
        kind,
        number,
        contactId: input.contactId,
        date: toDbDate(input.date),
        bankAccountId: bank.id,
        currency,
        exchangeRate: String(rate),
        amount: amount.toFixed(),
        reference: input.reference || null,
        memo: input.memo || null,
        journalEntryId: je.id,
        voidJournalEntryId: null,
        voidDate: null,
        idempotencyKey: idempotencyKey ?? null,
        idempotencyHash: hash ?? null,
        createdById: actor.id,
        createdAt: new Date(),
    });
    await this.audit.append(tx, {
      orgId: org.id,
      actorId: actor.id,
      action: 'payment.recorded',
      entityType: 'payment',
      entityId: p.id,
      data: { kind, number, amount: amount.toFixed(), currency, ...(currency === org.functionalCurrency ? {} : { exchangeRate: rate }), contactId: input.contactId, journalEntryId: je.id },
    });
    await this.allocateInTx(tx, org, actor, ledger, p.id, input.allocations);
    return { id: p.id, number: p.number, journalEntryId: je.id };
  }

  async allocatePayment(org: LedgerOrg, actor: Actor, ledger: Ledger, paymentId: string, allocations: { documentId: string; amount: string }[]) {
    return this.prisma.$transaction(async (tx) => {
      await this.allocateInTx(tx, org, actor, ledger, paymentId, allocations);
      return this.serializePayment(org, await tx.payment.findUniqueOrThrow({ where: { id: paymentId }, include: PAY_INCLUDE }));
    });
  }

  async voidPayment(org: LedgerOrg, actor: Actor, ledger: Ledger, id: string, input: { date: string; reason: string }) {
    this.requirePermission(org, 'journals.reverse', 'void payments');
    return this.prisma.$transaction(async (tx) => {
      const p = await this.lockPayment(tx, org.id, ledger, id);
      if (p.status !== 'POSTED') throw new DomainError('ALREADY_VOID', 'Payment is already void', HttpStatus.CONFLICT);
      const active = await tx.allocation.count({ where: { paymentId: id, removedOn: null } });
      if (active > 0) throw new DomainError('HAS_ALLOCATIONS', 'Remove this payment from the documents it settles before voiding it', HttpStatus.CONFLICT);
      if (input.date < fromDbDate(p.date)) throw new DomainError('INVALID_DATE', 'The void date cannot be before the payment date');
      const rev = await this.journals.reverseSystemEntry(tx, org, actor, p.journalEntryId, { date: input.date, memo: `Void ${p.number}: ${input.reason}` });
      await this.moved.update(tx, PAYMENTS, org.id, id, { status: 'VOID', voidJournalEntryId: rev.id, voidDate: toDbDate(input.date) });
      await this.audit.append(tx, { orgId: org.id, actorId: actor.id, action: 'payment.voided', entityType: 'payment', entityId: id, data: { number: p.number, date: input.date, reason: input.reason, reversalEntryId: rev.id } });
      return this.serializePayment(org, await tx.payment.findUniqueOrThrow({ where: { id }, include: PAY_INCLUDE }));
    });
  }

  /** Take back an allocation. The row stays for history, stamped with the day it was removed. */
  async removeAllocation(org: LedgerOrg, actor: Actor, ledger: Ledger, allocationId: string) {
    return this.prisma.$transaction(async (tx) => {
      const rows = await lockRow<{ id: string }>(tx, 'allocations', allocationId, org.id);
      if (!rows[0]) throw new NotFoundException({ error: 'NOT_FOUND', message: 'Allocation not found' });
      const al = await tx.allocation.findUniqueOrThrow({ where: { id: allocationId }, include: { target: true } });
      if (ledgerOf(al.target.kind) !== ledger) throw new NotFoundException({ error: 'NOT_FOUND', message: 'Allocation not found' });
      if (al.removedOn) throw new DomainError('ALREADY_REMOVED', 'Allocation was already removed', HttpStatus.CONFLICT);
      if (al.writeOffId) throw new DomainError('WRITE_OFF_ALLOCATION', 'This is a bad-debt write-off. Reverse the write-off instead (Sales → Bad debts), which also reverses its journal.', HttpStatus.CONFLICT);
      const today = todayIso();
      const removedOn = today < fromDbDate(al.date) ? fromDbDate(al.date) : today;
      // The realised exchange difference goes with the allocation: reversed on the day it is removed.
      const rev = al.fxJournalEntryId
        ? await this.journals.reverseSystemEntry(tx, org, actor, al.fxJournalEntryId, { date: removedOn, memo: `Allocation removed from ${al.target.number}` })
        : null;
      await this.moved.update(tx, ALLOCATIONS, org.id, allocationId, { removedOn: toDbDate(removedOn), removedById: actor.id, fxReversalJournalEntryId: rev?.id ?? null });
      await this.audit.append(tx, { orgId: org.id, actorId: actor.id, action: 'allocation.removed', entityType: 'allocation', entityId: allocationId, data: { targetId: al.targetId, amount: al.amount.toFixed(), ...(rev ? { fxReversalJournalEntryId: rev.id } : {}) } });
      return { id: allocationId, removedOn };
    });
  }

  // ------------------------------------------------------------------ internals

  /**
   * Any change to a draft cancels its open approval, so what was approved is what posts (was
   * t2t_invalidate_approval). Runs before the draft is saved, so the copy's trigger finds
   * nothing left to cancel.
   */
  private async cancelApprovals(tx: Tx, orgId: string, documentId: string) {
    const open = await tx.approvalRequest.findMany({ where: { orgId, documentId, status: { in: ['PENDING', 'APPROVED'] } }, select: { id: true, decidedAt: true, decisionNote: true } });
    for (const r of open) {
      await this.moved.update(tx, APPROVAL_REQUESTS, orgId, r.id, { status: 'CANCELLED', decidedAt: r.decidedAt ?? new Date(), decisionNote: `${r.decisionNote ? `${r.decisionNote} · ` : ''}Cancelled because the draft was changed` });
    }
  }

  async postInTx(tx: Tx, org: LedgerOrg, actor: Actor, id: string, overrideCreditLimit: boolean) {
    const doc = await tx.document.findUniqueOrThrow({ where: { id }, include: { lines: { orderBy: { lineNo: 'asc' } }, contact: true } });
    if (doc.status !== 'DRAFT') throw new DomainError('ALREADY_POSTED', 'Document is already posted', HttpStatus.CONFLICT);
    const ledger = ledgerOf(doc.kind);
    if (!doc.contact.isActive) throw new DomainError('CONTACT_INACTIVE', `${doc.contact.name} is inactive`);
    // Thresholds depend on the contact's earlier posted documents; one posting at a time per contact.
    if (doc.withholdingSectionId) await this.withholding.lockContact(tx, org.id, doc.contactId);
    // Recompute with the current tax rates and accounts, so what posts is exactly what is valid now.
    const input: DocumentInput = {
      kind: doc.kind,
      contactId: doc.contactId,
      issueDate: fromDbDate(doc.issueDate),
      dueDate: fromDbDate(doc.dueDate),
      placeOfSupply: doc.placeOfSupply,
      reverseCharge: doc.reverseCharge,
      withholdingSectionId: doc.withholdingSectionId,
      currency: doc.currency,
      exchangeRate: doc.exchangeRate.toFixed(),
      debitNoteFor: doc.debitNoteForId,
      purchaseOrderId: doc.purchaseOrderId,
      lines: doc.lines.map((l) => ({ accountId: l.accountId, description: l.description ?? undefined, quantity: l.quantity.toFixed(), unitPrice: l.unitPrice.toFixed(), taxRateId: l.taxRateId, hsnCode: l.hsnCode, departmentId: l.departmentId, projectId: l.projectId, purchaseOrderLineId: l.purchaseOrderLineId })),
    };
    const { computed, gst, withholding, debitNoteFor } = await this.prepare(tx, org, ledger, { ...input, reference: doc.reference }, id);
    if (withholding && !new D(withholding.result.amount).eq(doc.withholdingAmount.toFixed())) {
      throw new DomainError('TOTAL_CHANGED', `The ${withholding.kind} on this draft is now ${withholding.result.amount} (${withholding.result.reason}), not ${doc.withholdingAmount.toFixed(2)}. Open and save the draft again to review it.`, HttpStatus.CONFLICT);
    }
    if (!computed.total.eq(doc.total.toFixed()) || !sameGstTax(computed.lines, doc.lines)) {
      throw new DomainError('TOTAL_CHANGED', 'A tax rate on this draft changed since it was saved. Open and save the draft again to review the new total.', HttpStatus.CONFLICT);
    }
    // AP-017: a bill matched to a purchase order posts only when it agrees, or its differences are accepted.
    if (doc.kind === 'BILL' && doc.purchaseOrderId) await assertBillMatches(tx, org.id, id);
    if ((await policyFor(tx, org.id, doc.kind, doc.total.times(doc.exchangeRate).toFixed())) && !(await currentApproval(tx, id, doc.total.toFixed()))) {
      throw new DomainError('APPROVAL_REQUIRED', 'This document needs an approval before it can post. Submit it for approval first.', HttpStatus.CONFLICT);
    }
    if (doc.kind === 'INVOICE' && doc.contact.creditHold) {
      throw new DomainError('CREDIT_HOLD', `${doc.contact.name} is on credit hold (${doc.contact.creditHoldReason}). Lift the hold on the customer's page to post invoices to them.`, HttpStatus.CONFLICT);
    }
    // AR-003: a customer being onboarded is invoiced once the onboarding is approved.
    if (doc.kind === 'INVOICE') await CustomerOnboardingService.assertCanInvoice(tx, org.id, doc.contact);
    if (doc.kind === 'BILL') await CustomerOnboardingService.assertCanPayOrBill(tx, org.id, doc.contact, 'bills');
    if (doc.kind === 'INVOICE' && doc.contact.creditLimit) {
      const bal = (await this.subledger.balances(tx, org.id, 'SALES', '9999-12-31', doc.contactId)).get(doc.contactId);
      const exposure = (bal ? bal.outstanding.minus(bal.unapplied) : new D(0)).plus(toFunctional(computed.total, doc.exchangeRate.toFixed(), org.functionalCurrency));
      const limit = new D(doc.contact.creditLimit.toFixed());
      if (exposure.gt(limit)) {
        if (!overrideCreditLimit) {
          throw new DomainError('CREDIT_LIMIT_EXCEEDED', `Posting brings ${doc.contact.name} to ${exposure.toFixed(2)}, above the credit limit of ${limit.toFixed(2)}`, HttpStatus.CONFLICT, {
            exposure: exposure.toFixed(2),
            creditLimit: limit.toFixed(2),
          });
        }
        await this.audit.append(tx, { orgId: org.id, actorId: actor.id, action: 'document.credit_limit_overridden', entityType: 'document', entityId: id, data: { exposure: exposure.toFixed(), creditLimit: limit.toFixed() } });
      }
    }
    const control = await this.controlAccount(tx, org.id, ledger);
    // Debit notes have their own series (GSTR-1 table 13 reports each series).
    const number = debitNoteFor ? debitNoteNumber(await this.nextNumber(tx, org.id, 'DEBIT_NOTE')) : documentNumber(doc.kind, await this.nextNumber(tx, org.id, doc.kind));
    // AR-028: lines recognised over a service period post to deferred revenue instead.
    const recognition = doc.kind === 'INVOICE' ? await this.recognition.planForPosting(tx, org.id, id, computed.lines.map((l, i) => ({ lineNo: doc.lines[i]!.lineNo, accountId: l.accountId, netAmount: l.netAmount }))) : null;
    const journalDoc = recognition
      ? { ...computed, lines: computed.lines.map((l, i) => (recognition.plan.some((x) => x.lineNo === doc.lines[i]!.lineNo) ? { ...l, accountId: recognition.deferredAccountId } : l)) }
      : computed;
    const je = await this.journals.postSystemEntry(tx, org, actor, {
      date: fromDbDate(doc.issueDate),
      source: 'DOCUMENT',
      memo: `${number} · ${doc.contact.name}${debitNoteFor ? ` · debit note on ${debitNoteFor.number}` : ''}${doc.reference ? ` · ${doc.reference}` : ''}`,
      reference: number,
      lines: atRate(buildDocumentJournal(doc.kind, journalDoc, control, doc.currency), doc.currency, doc.exchangeRate.toFixed(), org.functionalCurrency, doc.currency === org.functionalCurrency ? null : await this.fxAccount(tx, org.id)),
    });
    // The GST facts are taken again as they stand now (for example the customer's GSTIN), so the posted document records what was charged.
    await this.moved.update(tx, DOCUMENTS, org.id, id, { status: 'POSTED', number, journalEntryId: je.id, postedById: actor.id, postedAt: new Date(), ...gstColumns(gst), ...taxColumns(computed, withholding), updatedAt: new Date() });
    await this.audit.append(tx, { orgId: org.id, actorId: actor.id, action: 'document.posted', entityType: 'document', entityId: id, data: { number, total: computed.total.toFixed(), journalEntryId: je.id } });
    if (recognition) await this.recognition.openSchedules(tx, org, actor, { id, number, contactName: doc.contact.name, exchangeRate: doc.exchangeRate.toFixed(), journalEntryId: je.id }, recognition);
  }

  async allocateInTx(tx: Tx, org: LedgerOrg, actor: Actor, ledger: Ledger, paymentId: string, allocations: { documentId: string; amount: string }[]) {
    if (!allocations.length) return;
    const ids = allocations.map((a) => a.documentId);
    if (new Set(ids).size !== ids.length) throw new DomainError('INVALID_ALLOCATION', 'Each document can appear only once');
    const p = await this.lockPayment(tx, org.id, ledger, paymentId);
    if (p.status !== 'POSTED') throw new DomainError('ALREADY_VOID', 'A void payment cannot be allocated', HttpStatus.CONFLICT);
    let remaining = await this.remainingOfPayment(tx, p.id, p.amount);
    const k = ledgerKinds(ledger);
    for (const id of [...ids].sort()) await this.lockDocument(tx, org.id, ledger, id);
    for (const a of allocations) {
      const doc = await tx.document.findUniqueOrThrow({ where: { id: a.documentId } });
      if (doc.kind !== k.charge) throw new DomainError('INVALID_ALLOCATION', `${k.payment === 'RECEIPT' ? 'Receipts' : 'Payments'} can only settle ${k.charge.toLowerCase()}s`);
      if (doc.status !== 'POSTED') throw new DomainError('NOT_POSTED', `${doc.number ?? 'Draft'} is not posted`, HttpStatus.CONFLICT);
      if (doc.contactId !== p.contactId) throw new DomainError('INVALID_ALLOCATION', `${doc.number} belongs to a different contact`);
      if (doc.currency !== p.currency) throw new DomainError('CURRENCY_MISMATCH', `${doc.number} is in ${doc.currency} and this ${p.kind === 'RECEIPT' ? 'receipt' : 'payment'} is in ${p.currency}`);
      const amount = dec(a.amount);
      const issues = allocationIssues(amount, remaining, await this.outstandingOf(tx, doc.id, doc.total), doc.currency);
      if (issues.length) throw new DomainError('INVALID_ALLOCATION', `${doc.number}: ${issues.join('; ')}`);
      const date = [fromDbDate(p.date), fromDbDate(doc.issueDate)].sort()[1];
      const fx = await this.realiseFx(tx, org, actor, ledger, { amount, currency: doc.currency, date, targetRate: doc.exchangeRate.toFixed(), sourceRate: p.exchangeRate.toFixed(), memo: `${p.number} settles ${doc.number}` });
      const al = await this.moved.create<Allocation>(tx, ALLOCATIONS, org.id, newAllocation({ targetId: doc.id, paymentId: p.id, amount: amount.toFixed(), date: toDbDate(date), createdById: actor.id, ...fx }));
      await this.audit.append(tx, { orgId: org.id, actorId: actor.id, action: 'allocation.created', entityType: 'allocation', entityId: al.id, data: { targetId: doc.id, paymentId: p.id, amount: amount.toFixed(), ...(fx.fxJournalEntryId ? { fxGain: fx.fxGain, fxJournalEntryId: fx.fxJournalEntryId } : {}) } });
      remaining = remaining.minus(amount);
    }
  }

  private async prepare(tx: Tx, org: LedgerOrg, ledger: Ledger, input: DocumentInput, excludeId?: string) {
    const contact = await this.checkContact(tx, org.id, ledger, input.contactId);
    const debitNoteFor = input.debitNoteFor ? await this.checkDebitNote(tx, org, input, excludeId) : null;
    if (debitNoteFor) {
      // A debit note is charged in the invoice's currency and, under GST, at its place of supply.
      input = { ...input, currency: debitNoteFor.currency, placeOfSupply: input.placeOfSupply ?? debitNoteFor.placeOfSupply };
    }
    const { currency, rate } = await this.currencyAndRate(tx, org, input.currency, input.exchangeRate, input.issueDate);
    const foreign = currency !== org.functionalCurrency;
    if (foreign && input.withholdingSectionId) throw new DomainError('DOCUMENT_INVALID', 'Document is invalid', HttpStatus.UNPROCESSABLE_ENTITY, { issues: [`TDS and TCS are not worked out on ${currency} documents yet; record this one in ${org.functionalCurrency}`] });
    if (foreign && input.reverseCharge) throw new DomainError('DOCUMENT_INVALID', 'Document is invalid', HttpStatus.UNPROCESSABLE_ENTITY, { issues: [`Reverse charge is not worked out on ${currency} documents yet; record this one in ${org.functionalCurrency}`] });
    const accountIds = [...new Set(input.lines.map((l) => l.accountId))];
    const accounts = await tx.account.findMany({ where: { orgId: org.id, id: { in: accountIds } } });
    const o = await tx.organization.findUniqueOrThrow({ where: { id: org.id }, select: { arAccountId: true, apAccountId: true, claimsAccountId: true } });
    const issues: string[] = [];
    input.lines.forEach((l, i) => {
      const a = accounts.find((x) => x.id === l.accountId);
      if (!a) issues.push(`Line ${i + 1}: account not found`);
      else if (!a.isPostable || !a.isActive) issues.push(`Line ${i + 1}: account ${a.code} is a header or inactive account`);
      else if (a.id === o.arAccountId || a.id === o.apAccountId || a.id === o.claimsAccountId) issues.push(`Line ${i + 1}: ${a.code} is a control account and cannot be used on a document line`);
    });
    if (issues.length) throw new DomainError('DOCUMENT_INVALID', 'Document is invalid', HttpStatus.UNPROCESSABLE_ENTITY, { issues });
    await checkLineDimensions(tx, org.id, input.lines, { code: 'DOCUMENT_INVALID' });
    const taxIds = [...new Set(input.lines.map((l) => l.taxRateId).filter((x): x is string => !!x))];
    // The rate in force on the issue date (TAX-003): later versions of a rate never alter earlier documents.
    const found = await tx.taxRate.findMany({ where: { orgId: org.id, id: { in: taxIds }, isActive: true } });
    const inForce = await this.rateVersions.ratesOn(found, input.issueDate);
    const taxes = found.map((t) => ({ ...t, rate: new Prisma.Decimal(inForce.get(t.id)!.rate) }));
    const taxMap = new Map<string, TaxRateInfo>(
      taxes.map((t) => [t.id, { id: t.id, name: t.name, rate: t.rate.toFixed(), accountId: ledger === 'SALES' ? t.salesAccountId : t.purchaseAccountId, kind: t.kind }]),
    );
    const { gst, splitter, reg } = await this.prepareGst(tx, org, ledger, contact, input, taxes);
    let computed = computeDocument(input.lines, currency, taxMap, splitter);
    if (foreign && gst && computed.taxTotal.gt(0)) {
      throw new DomainError('DOCUMENT_INVALID', 'Document is invalid', HttpStatus.UNPROCESSABLE_ENTITY, {
        issues: [`A ${currency} document cannot charge GST yet. Use the zero-rated (export), nil-rated, exempt or non-GST rate, or record it in ${org.functionalCurrency}.`],
      });
    }
    if (input.reverseCharge) {
      // Validated in prepareGst: a GST purchase. The input-tax accounts pair with the output-tax accounts.
      const i = this.gst.accountsFor(reg!, 'PURCHASES');
      const o = this.gst.accountsFor(reg!, 'SALES');
      computed = applyReverseCharge(computed, new Map([[i.cgst, o.cgst], [i.sgst, o.sgst], [i.igst, o.igst]]));
    }
    let withholding: WithholdingFacts | null = null;
    if (input.withholdingSectionId) {
      // TDS is worked out on the value excluding GST shown separately; TCS on the invoice value including GST.
      const amount = input.kind === 'BILL' ? computed.subtotal : computed.subtotal.plus(computed.taxTotal);
      withholding = await this.withholding.compute(tx, org.id, { documentKind: input.kind, contact, sectionId: input.withholdingSectionId, issueDate: input.issueDate, amount: amount.toFixed(), excludeDocumentId: excludeId });
      computed = applyWithholding(
        computed,
        { label: `${withholding.kind} ${withholding.section.code}`, accountId: withholding.accountId, amount: dec(withholding.result.amount), effect: withholding.kind === 'TDS' ? 'DEDUCT' : 'COLLECT' },
        org.functionalCurrency,
      );
    }
    const isCharge = input.kind === 'INVOICE' || input.kind === 'BILL';
    const dueDate = !isCharge ? input.issueDate : (input.dueDate ?? addDays(input.issueDate, contact.paymentTermsDays));
    if (dueDate < input.issueDate) throw new DomainError('INVALID_DATE', 'The due date cannot be before the issue date');
    if (input.kind === 'BILL' && input.reference) {
      const dup = await tx.document.findMany({
        where: { orgId: org.id, contactId: input.contactId, kind: 'BILL', status: { not: 'VOID' }, reference: { equals: input.reference, mode: 'insensitive' }, id: { not: excludeId ?? '00000000-0000-0000-0000-000000000000' } },
        select: { number: true },
        take: 1,
      });
      if (dup[0]) {
        throw new DomainError('DUPLICATE_BILL', `This vendor's invoice "${input.reference}" is already entered${dup[0].number ? ` as ${dup[0].number}` : ' as a draft'}`, HttpStatus.CONFLICT);
      }
    }
    const purchaseOrderId = await checkBillOrder(tx, org.id, input);
    return { computed, dueDate, gst, withholding, currency, rate, debitNoteFor, purchaseOrderId };
  }

  /** The posted invoice a debit note raises the value of: same customer, not itself a debit note, not after the note. */
  private async checkDebitNote(tx: Tx, org: LedgerOrg, input: DocumentInput, excludeId?: string) {
    const issue = (m: string) => new DomainError('DEBIT_NOTE_INVALID', m, HttpStatus.UNPROCESSABLE_ENTITY);
    if (input.kind !== 'INVOICE') throw issue('Only an invoice can be a debit note');
    const o = await tx.document.findFirst({ where: { id: input.debitNoteFor!, orgId: org.id } });
    if (!o || o.kind !== 'INVOICE') throw issue('A debit note adjusts an invoice; that invoice was not found');
    if (o.id === excludeId) throw issue('A debit note cannot adjust itself');
    if (o.debitNoteForId) throw issue(`${o.number} is itself a debit note; raise the debit note on the original invoice`);
    if (o.status !== 'POSTED') throw issue(o.status === 'VOID' ? `${o.number} is void` : 'Post the invoice before raising a debit note on it');
    if (o.contactId !== input.contactId) throw issue(`A debit note must be to the same customer as ${o.number}`);
    if (input.currency && input.currency !== o.currency) throw issue(`A debit note on ${o.number} is in ${o.currency}, like the invoice`);
    if (input.issueDate < fromDbDate(o.issueDate)) throw issue(`A debit note cannot be dated before ${o.number} (${fromDbDate(o.issueDate)})`);
    if (o.placeOfSupply && input.placeOfSupply && input.placeOfSupply !== o.placeOfSupply) throw issue(`The place of supply must be the invoice's (${o.placeOfSupply})`);
    return o;
  }

  /**
   * The currency of a document or payment and its rate (functional units per one unit): the
   * rate given, or the organisation's recorded rate on or before the date. 1 in the functional currency.
   */
  private async currencyAndRate(tx: Tx, org: LedgerOrg, currencyIn: string | null | undefined, rateIn: string | null | undefined, date: string) {
    const currency = (currencyIn || org.functionalCurrency).toUpperCase();
    if (currency === org.functionalCurrency) {
      if (rateIn && !new D(rateIn).eq(1)) throw new DomainError('FX_INVALID', `The rate is always 1 in ${org.functionalCurrency}`, HttpStatus.UNPROCESSABLE_ENTITY);
      return { currency, rate: '1' };
    }
    if (!isSupportedCurrency(currency)) throw new DomainError('FX_INVALID', `${currency} is not a supported currency`, HttpStatus.UNPROCESSABLE_ENTITY);
    if (rateIn) {
      try {
        return { currency, rate: checkRate(rateIn).toFixed() };
      } catch (e) {
        throw new DomainError('FX_INVALID', (e as Error).message, HttpStatus.UNPROCESSABLE_ENTITY);
      }
    }
    const rows = await tx.exchangeRate.findMany({ where: { orgId: org.id, currency, date: { lte: toDbDate(date) } }, orderBy: { date: 'desc' }, take: 1 });
    const found = rateOn(rows.map((r) => ({ date: fromDbDate(r.date), rate: r.rate.toFixed() })), date);
    if (!found) throw new DomainError('FX_RATE_MISSING', `There is no ${currency} rate on or before ${date}. Enter the rate, or add it under Accounting → Exchange rates.`, HttpStatus.UNPROCESSABLE_ENTITY);
    return { currency, rate: new D(found.rate).toFixed() };
  }

  /** The account exchange gains, losses and currency rounding are posted to. */
  private async fxAccount(tx: Tx, orgId: string) {
    const a = await tx.account.findFirst({ where: { orgId, subtype: 'FX_GAIN_LOSS', isActive: true, isPostable: true }, orderBy: { code: 'asc' } });
    if (!a) throw new DomainError('FX_ACCOUNT_MISSING', 'Add an active account with the subtype FX_GAIN_LOSS (such as 7200 Foreign Exchange Gain/Loss) for exchange gains, losses and currency rounding.', HttpStatus.CONFLICT);
    return a.id;
  }

  /** Posts the realised exchange difference of settling an amount at another rate (nothing when the rates are the same). */
  private async realiseFx(tx: Tx, org: LedgerOrg, actor: Actor, ledger: Ledger, s: { amount: Dec; currency: string; date: string; targetRate: string; sourceRate: string; memo: string }) {
    if (s.currency === org.functionalCurrency || new D(s.targetRate).eq(s.sourceRate)) return { fxGain: '0', fxJournalEntryId: null };
    const control = await this.controlAccount(tx, org.id, ledger);
    const result = settlement({ ledger, amount: s.amount, currency: s.currency, targetRate: s.targetRate, sourceRate: s.sourceRate, controlAccountId: control, fxAccountId: await this.fxAccount(tx, org.id), functionalCurrency: org.functionalCurrency });
    if (!result.lines) return { fxGain: '0', fxJournalEntryId: null };
    const je = await this.journals.postSystemEntry(tx, org, actor, { date: s.date, source: 'FX_SETTLEMENT', memo: `Realised exchange ${result.gain.isPositive() ? 'gain' : 'loss'} · ${s.memo}`, lines: result.lines });
    return { fxGain: result.gain.toFixed(), fxJournalEntryId: je.id };
  }

  /**
   * India GST. Once an organisation is registered, every line of a document dated
   * on or after the effective date must use a GST rate (nil-rated, exempt and
   * non-GST rates exist for lines without tax), so each supply lands in the
   * right place in the returns. GST rates cannot be used before that date or
   * without a registration.
   */
  private async prepareGst(tx: Tx, org: LedgerOrg, ledger: Ledger, contact: Contact, input: DocumentInput, taxes: { id: string; name: string; kind: string; gstCategory: GstCategory | null; rate: Prisma.Decimal }[]) {
    const reg = await this.gst.registration(tx, org.id);
    const gstIds = new Set(taxes.filter((t) => t.kind === 'GST').map((t) => t.id));
    const usesGst = input.lines.some((l) => l.taxRateId && gstIds.has(l.taxRateId));
    const inForce = !!reg && input.issueDate >= fromDbDate(reg.effectiveFrom);
    const issues: string[] = [];
    if (usesGst && !reg) issues.push('GST rates need a GST registration (Settings → GST)');
    else if (usesGst && !inForce) issues.push(`GST rates apply from ${fromDbDate(reg!.effectiveFrom)}, the registration's effective date`);
    if (input.reverseCharge && ledger !== 'PURCHASES') issues.push('Reverse charge applies to bills and vendor credits');
    else if (input.reverseCharge && (!reg || !inForce)) issues.push('Reverse charge needs a GST registration in force on the document date');
    if (!inForce || !reg) {
      if (issues.length) throw new DomainError('DOCUMENT_INVALID', 'Document is invalid', HttpStatus.UNPROCESSABLE_ENTITY, { issues });
      return { gst: null, splitter: undefined, reg };
    }
    const categories = new Map(taxes.filter((t) => t.kind === 'GST').map((t) => [t.id, t.gstCategory as GstCategory]));
    input.lines.forEach((l, i) => {
      if (!l.taxRateId || !gstIds.has(l.taxRateId)) {
        issues.push(`Line ${i + 1}: choose a GST rate (use the nil-rated, exempt or non-GST rate where no GST applies)`);
        return;
      }
      if (categories.get(l.taxRateId) !== 'NON_GST') {
        const h = hsnIssue(l.hsnCode);
        if (h) issues.push(`Line ${i + 1}: ${h}`);
      }
    });
    const charged = input.lines.some((l) => l.taxRateId && categories.get(l.taxRateId) === 'TAXABLE' && !taxes.find((t) => t.id === l.taxRateId)!.rate.isZero());
    if (ledger === 'PURCHASES' && !input.reverseCharge && charged) {
      if (contact.stateCode === '96') issues.push(`${contact.name} is outside India. Services from abroad are taxed under reverse charge (tick Reverse charge); IGST on imported goods is paid at customs, which is not recorded on bills yet.`);
      else if (!contact.gstin) issues.push(`${contact.name} has no GSTIN, so their bill cannot carry GST. Tick Reverse charge if you pay the GST on this purchase, or record it as nil-rated, exempt or non-GST.`);
    }
    if (input.reverseCharge && !charged) issues.push('A reverse-charge document needs at least one line with a GST rate above 0%');
    if (issues.length) throw new DomainError('DOCUMENT_INVALID', 'Document is invalid', HttpStatus.UNPROCESSABLE_ENTITY, { issues });
    const facts = this.gst.supplyFacts(reg, ledger, contact, input.placeOfSupply);
    const splitter = gstSplitter({
      nature: facts.supplyNature,
      stateCode: facts.placeOfSupply,
      accounts: this.gst.accountsFor(reg, ledger),
      categories,
    });
    return { gst: facts, splitter, reg };
  }

  private async checkContact(tx: Tx, orgId: string, ledger: Ledger, contactId: string) {
    const c = await tx.contact.findFirst({ where: { id: contactId, orgId } });
    if (!c) throw new DomainError('CONTACT_NOT_FOUND', 'Contact not found');
    if (ledger === 'SALES' && !c.isCustomer) throw new DomainError('NOT_A_CUSTOMER', `${c.name} is not set up as a customer`);
    if (ledger === 'PURCHASES' && !c.isVendor) throw new DomainError('NOT_A_VENDOR', `${c.name} is not set up as a vendor`);
    if (!c.isActive) throw new DomainError('CONTACT_INACTIVE', `${c.name} is inactive`);
    return c;
  }

  private async controlAccount(tx: Tx, orgId: string, ledger: Ledger) {
    const o = await tx.organization.findUniqueOrThrow({ where: { id: orgId }, select: { arAccountId: true, apAccountId: true } });
    const id = ledger === 'SALES' ? o.arAccountId : o.apAccountId;
    if (!id) throw new DomainError('NO_CONTROL_ACCOUNT', `This organisation has no ${ledger === 'SALES' ? 'receivables' : 'payables'} control account`, HttpStatus.CONFLICT);
    return id;
  }

  private async nextNumber(tx: Tx, orgId: string, kind: string) {
    return nextCounter(tx, orgId, `doc:${kind}`);
  }

  private async lockDocument(tx: Tx, orgId: string, ledger: Ledger, id: string) {
    const rows = await lockRow<{ id: string }>(tx, 'documents', id, orgId);
    if (!rows[0]) throw new NotFoundException({ error: 'NOT_FOUND', message: 'Document not found' });
    const d = await tx.document.findUniqueOrThrow({ where: { id } });
    if (ledgerOf(d.kind) !== ledger) throw new NotFoundException({ error: 'NOT_FOUND', message: 'Document not found' });
    return d;
  }

  private async lockPayment(tx: Tx, orgId: string, ledger: Ledger, id: string) {
    const rows = await lockRow<{ id: string }>(tx, 'payments', id, orgId);
    if (!rows[0]) throw new NotFoundException({ error: 'NOT_FOUND', message: 'Payment not found' });
    const p = await tx.payment.findUniqueOrThrow({ where: { id } });
    if (p.kind !== ledgerKinds(ledger).payment) throw new NotFoundException({ error: 'NOT_FOUND', message: 'Payment not found' });
    return p;
  }

  private async outstandingOf(tx: Tx, docId: string, total: Prisma.Decimal): Promise<Dec> {
    const agg = await tx.allocation.aggregate({ where: { targetId: docId, removedOn: null }, _sum: { amount: true } });
    return new D(total.toFixed()).minus(agg._sum.amount?.toFixed() ?? '0');
  }

  private async remainingOfCredit(tx: Tx, docId: string, total: Prisma.Decimal): Promise<Dec> {
    const agg = await tx.allocation.aggregate({ where: { creditDocumentId: docId, removedOn: null }, _sum: { amount: true } });
    return new D(total.toFixed()).minus(agg._sum.amount?.toFixed() ?? '0');
  }

  private async remainingOfPayment(tx: Tx, paymentId: string, amount: Prisma.Decimal): Promise<Dec> {
    const agg = await tx.allocation.aggregate({ where: { paymentId, removedOn: null }, _sum: { amount: true } });
    return new D(amount.toFixed()).minus(agg._sum.amount?.toFixed() ?? '0');
  }

  private async findIdempotentPayment(org: LedgerOrg, key: string, hash: string) {
    const p = await this.prisma.payment.findUnique({ where: { orgId_idempotencyKey: { orgId: org.id, idempotencyKey: key } }, include: PAY_INCLUDE });
    if (!p) return null;
    if (p.idempotencyHash !== hash) throw new DomainError('IDEMPOTENCY_KEY_REUSED', 'This Idempotency-Key was already used with a different request', HttpStatus.UNPROCESSABLE_ENTITY);
    return this.serializePayment(org, p);
  }

  private assertKinds(ledger: Ledger, kinds: DocumentKind[]) {
    for (const k of kinds) if (ledgerOf(k) !== ledger) throw new DomainError('INVALID_KIND', `${k} does not belong to ${ledger.toLowerCase()}`);
  }

  private requirePermission(org: LedgerOrg, permission: 'journals.post' | 'journals.reverse', what: string) {
    if (!hasPermission(org.role, permission)) {
      throw new DomainError('FORBIDDEN', `Your role (${org.role}) cannot ${what}; it needs ${permission}`, HttpStatus.FORBIDDEN);
    }
  }

  /** Document numbers come from a counter row lock, so a P2002 here means a concurrent insert raced the unique index; retry once. */
  /**
   * Saving and posting documents of one organisation take turns in this process (PERF-003): they
   * all meet on its numbering and audit chain, so running them side by side only makes them
   * conflict and start over. Other processes still meet them in MongoDB and retry.
   */
  private inTurn<T>(orgId: string, fn: () => Promise<T>): Promise<T> {
    return takeTurn(`documents:${orgId}`, () => this.retryOnNumberRace(fn));
  }

  private async retryOnNumberRace<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        const target = String(e.meta?.target ?? '');
        if (target.includes('reference') || target.includes('bill')) {
          throw new DomainError('DUPLICATE_BILL', "This vendor's invoice number is already entered", HttpStatus.CONFLICT);
        }
        return fn();
      }
      throw e;
    }
  }

  // ------------------------------------------------------------------ serialisation

  private serializeDoc(org: LedgerOrg, d: DocWithAll) {
    const scale = minorUnits(d.currency);
    const total = new D(d.total.toFixed());
    const isCharge = d.kind === 'INVOICE' || d.kind === 'BILL';
    const used = (isCharge ? d.allocationsIn : d.allocationsOut).reduce((s, a) => s.plus(a.amount.toFixed()), new D(0));
    const open = d.status === 'POSTED' ? total.minus(used) : new D(0);
    const due = fromDbDate(d.dueDate);
    return {
      id: d.id,
      kind: d.kind,
      status: d.status,
      number: d.number,
      contact: d.contact,
      issueDate: fromDbDate(d.issueDate),
      dueDate: due,
      reference: d.reference,
      memo: d.memo,
      currency: d.currency,
      exchangeRate: d.exchangeRate.toFixed(),
      /** The total in the functional currency at the document's rate (as posted). */
      functionalTotal: toFunctional(total, d.exchangeRate.toFixed(), org.functionalCurrency).toFixed(minorUnits(org.functionalCurrency)),
      functionalCurrency: org.functionalCurrency,
      reverseCharge: d.reverseCharge,
      reverseChargeTax: d.reverseChargeTax.toFixed(scale),
      withholding: d.withholdingKind
        ? {
            kind: d.withholdingKind,
            section: d.withholdingSection!,
            subject: d.withholdingSubject.toFixed(scale),
            base: d.withholdingBase.toFixed(scale),
            rate: d.withholdingRate.toFixed(),
            amount: d.withholdingAmount.toFixed(scale),
            pan: d.counterpartyPan,
            deposit: d.depositItems[0] ? { id: d.depositItems[0].deposit.id, number: d.depositItems[0].deposit.number, date: fromDbDate(d.depositItems[0].deposit.depositDate), challanReference: d.depositItems[0].deposit.challanReference } : null,
          }
        : null,
      gst: d.placeOfSupply
        ? {
            placeOfSupply: d.placeOfSupply,
            supplierState: d.supplierState,
            supplyNature: d.supplyNature,
            counterpartyGstin: d.counterpartyGstin,
            cgst: sumOf(d.lines.map((l) => l.cgstAmount)).toFixed(scale),
            sgst: sumOf(d.lines.map((l) => l.sgstAmount)).toFixed(scale),
            igst: sumOf(d.lines.map((l) => l.igstAmount)).toFixed(scale),
          }
        : null,
      subtotal: d.subtotal.toFixed(scale),
      taxTotal: d.taxTotal.toFixed(scale),
      total: total.toFixed(scale),
      allocated: used.toFixed(scale),
      amountDue: open.toFixed(scale),
      paymentStatus: paymentStatus(d.status, total, used),
      isOverdue: d.status === 'POSTED' && isCharge && open.gt(0) && due < todayIso(),
      journalEntryId: d.journalEntryId,
      voidJournalEntryId: d.voidJournalEntryId,
      voidDate: d.voidDate ? fromDbDate(d.voidDate) : null,
      voidReason: d.voidReason,
      /** Set when this invoice is a debit note: the invoice it raises the value of. */
      purchaseOrderId: d.purchaseOrderId,
      debitNoteFor: d.debitNoteFor ? { id: d.debitNoteFor.id, number: d.debitNoteFor.number, issueDate: fromDbDate(d.debitNoteFor.issueDate), total: d.debitNoteFor.total.toFixed(scale) } : null,
      debitNotes: d.debitNotes.map((n) => ({ id: n.id, number: n.number, status: n.status, issueDate: fromDbDate(n.issueDate), total: n.total.toFixed(scale) })),
      postedAt: d.postedAt?.toISOString() ?? null,
      createdAt: d.createdAt.toISOString(),
      lines: d.lines.map((l) => ({
        lineNo: l.lineNo,
        description: l.description,
        accountId: l.accountId,
        accountCode: l.account.code,
        accountName: l.account.name,
        quantity: l.quantity.toFixed(),
        unitPrice: l.unitPrice.toFixed(),
        taxRateId: l.taxRateId,
        taxName: l.tax?.name ?? null,
        taxKind: l.tax?.kind ?? null,
        gstCategory: l.tax?.gstCategory ?? null,
        hsnCode: l.hsnCode,
        cgstAmount: l.cgstAmount.toFixed(scale),
        sgstAmount: l.sgstAmount.toFixed(scale),
        igstAmount: l.igstAmount.toFixed(scale),
        taxRate: l.taxRate.toFixed(),
        netAmount: l.netAmount.toFixed(scale),
        taxAmount: l.taxAmount.toFixed(scale),
        departmentId: l.departmentId,
        projectId: l.projectId,
        purchaseOrderLineId: l.purchaseOrderLineId,
      })),
      allocations: isCharge
        ? d.allocationsIn.map((a) => ({
            id: a.id,
            amount: a.amount.toFixed(scale),
            date: fromDbDate(a.date),
            fxGain: a.fxGain.isZero() ? null : a.fxGain.toFixed(minorUnits(org.functionalCurrency)),
            fxJournalEntryId: a.fxJournalEntryId,
            source: a.payment
              ? { type: 'payment' as const, id: a.payment.id, number: a.payment.number, kind: a.payment.kind }
              : a.writeOff
                ? { type: 'write_off' as const, id: a.writeOff.id, number: `WO-${String(a.writeOff.number).padStart(4, '0')}`, kind: 'WRITE_OFF' }
                : { type: 'credit' as const, id: a.creditDocument!.id, number: a.creditDocument!.number, kind: a.creditDocument!.kind },
          }))
        : d.allocationsOut.map((a) => ({ id: a.id, amount: a.amount.toFixed(scale), date: fromDbDate(a.date), fxGain: a.fxGain.isZero() ? null : a.fxGain.toFixed(minorUnits(org.functionalCurrency)), fxJournalEntryId: a.fxJournalEntryId, target: { id: a.target.id, number: a.target.number, kind: a.target.kind } })),
    };
  }

  private serializePayment(org: LedgerOrg, p: PayWithAll) {
    const scale = minorUnits(p.currency);
    const amount = new D(p.amount.toFixed());
    const used = p.allocations.reduce((s, a) => s.plus(a.amount.toFixed()), new D(0));
    return {
      id: p.id,
      kind: p.kind,
      status: p.status,
      number: p.number,
      contact: p.contact,
      date: fromDbDate(p.date),
      bankAccount: p.bankAccount,
      currency: p.currency,
      exchangeRate: p.exchangeRate.toFixed(),
      functionalAmount: toFunctional(amount, p.exchangeRate.toFixed(), org.functionalCurrency).toFixed(minorUnits(org.functionalCurrency)),
      functionalCurrency: org.functionalCurrency,
      fxGain: p.allocations.reduce((s, a) => s.plus(a.fxGain.toFixed()), new D(0)).toFixed(minorUnits(org.functionalCurrency)),
      amount: amount.toFixed(scale),
      allocated: used.toFixed(scale),
      unallocated: (p.status === 'POSTED' ? amount.minus(used) : new D(0)).toFixed(scale),
      reference: p.reference,
      memo: p.memo,
      journalEntryId: p.journalEntryId,
      voidJournalEntryId: p.voidJournalEntryId,
      voidDate: p.voidDate ? fromDbDate(p.voidDate) : null,
      createdAt: p.createdAt.toISOString(),
      allocations: p.allocations.map((a) => ({ id: a.id, amount: a.amount.toFixed(scale), date: fromDbDate(a.date), fxGain: a.fxGain.isZero() ? null : a.fxGain.toFixed(minorUnits(org.functionalCurrency)), fxJournalEntryId: a.fxJournalEntryId, target: { id: a.target.id, number: a.target.number, kind: a.target.kind } })),
    };
  }
}

function sumOf(values: Prisma.Decimal[]) {
  return values.reduce((s, v) => s.plus(v.toFixed()), new D(0));
}

function paymentStatus(status: string, total: Dec, used: Dec): 'UNPAID' | 'PARTIAL' | 'PAID' | null {
  if (status !== 'POSTED') return null;
  if (used.isZero()) return 'UNPAID';
  return used.gte(total) ? 'PAID' : 'PARTIAL';
}

function lineRows(lines: ReturnType<typeof computeDocument>['lines']) {
  return lines.map((l) => ({
    id: randomUUID(),
    lineNo: l.lineNo,
    description: l.description ?? null,
    accountId: l.accountId,
    quantity: l.quantity.toFixed(),
    unitPrice: l.unitPrice.toFixed(),
    taxRateId: l.taxRateId,
    taxRate: l.taxRate.toFixed(),
    netAmount: l.netAmount.toFixed(),
    taxAmount: l.taxAmount.toFixed(),
    departmentId: l.departmentId,
    projectId: l.projectId,
    purchaseOrderLineId: l.purchaseOrderLineId,
    ...gstLineColumns(l),
  }));
}

function gstLineColumns(l: ReturnType<typeof computeDocument>['lines'][number]) {
  const h = gstHeads(l.taxComponents);
  return { hsnCode: l.hsnCode, cgstAmount: h.cgst.toFixed(), sgstAmount: h.sgst.toFixed(), igstAmount: h.igst.toFixed() };
}

function taxColumns(c: ReturnType<typeof computeDocument>, w: WithholdingFacts | null) {
  return {
    reverseCharge: !!c.reverseCharge,
    reverseChargeTax: (c.reverseCharge?.tax ?? new D(0)).toFixed(),
    withholdingSectionId: w?.section.id ?? null,
    withholdingKind: w?.kind ?? null,
    withholdingSubject: w?.result.subject ?? '0',
    withholdingBase: w?.result.base ?? '0',
    withholdingRate: w?.result.rate ?? '0',
    withholdingAmount: w?.result.amount ?? '0',
    counterpartyPan: w?.pan ?? null,
  };
}

function gstColumns(f: SupplyFacts | null) {
  return { placeOfSupply: f?.placeOfSupply ?? null, supplierState: f?.supplierState ?? null, supplyNature: f?.supplyNature ?? null, counterpartyGstin: f?.counterpartyGstin ?? null };
}

/** Whether recomputed GST heads still match what the draft stored (the total alone can hide a CGST/SGST to IGST swap). */
function sameGstTax(computed: ReturnType<typeof computeDocument>['lines'], stored: { cgstAmount: Prisma.Decimal; sgstAmount: Prisma.Decimal; igstAmount: Prisma.Decimal }[]) {
  return computed.every((l, i) => {
    const c = gstLineColumns(l);
    const s = stored[i];
    return !!s && new D(c.cgstAmount).eq(s.cgstAmount.toFixed()) && new D(c.sgstAmount).eq(s.sgstAmount.toFixed()) && new D(c.igstAmount).eq(s.igstAmount.toFixed());
  });
}
