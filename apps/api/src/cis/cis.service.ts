import { HttpStatus, Injectable } from '@nestjs/common';
import { D } from '@talk2tax/accounting-engine';
import { hasPermission } from '@talk2tax/security';
import { CIS_RATE, CIS_STATUS_LABEL, cisDeduction, cisMonth, cisMonthOf, cisReturn, cisTaxYear, normaliseVerification, utrIssue, verificationIssue, type CisStatus } from '@talk2tax/tax-engine';
import { ChartService } from '../accounts/chart.service';
import { AuditService } from '../audit/audit.service';
import type { OrgContext } from '../auth/decorators';
import { fromDbDate, todayIso } from '../common/dates';
import { DocumentStoreService } from '../common/document-store.service';
import { DomainError } from '../common/errors';
import { PrismaService, type Tx } from '../common/prisma.service';
import { cisDeductions, cisReturns, cisSettings, cisSubcontractors, type CisDeductionDoc, type CisSubcontractorDoc } from '../db/collections/cis';
import { withOpen } from '../db/subledger-queries';
import { DocumentsService } from '../ledgers/documents.service';

type Actor = { id: string };
const DEDUCTIONS_ACCOUNT = { code: '2330', name: 'CIS deductions payable', type: 'LIABILITY' as const, subtype: 'TAX_PAYABLE', parentCode: '2000' };
const NOT_UK = 'The Construction Industry Scheme is for organisations in the United Kingdom that keep their books in GBP';

/**
 * UK Construction Industry Scheme (TAX-037): subcontractors' verification details, deductions
 * taken from their bills (a vendor credit moves the deduction from the bill to "CIS deductions
 * payable"), the monthly return and each subcontractor's deduction statement. The rules are in
 * packages/tax-engine uk/cis.ts.
 */
@Injectable()
export class CisService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly store: DocumentStoreService,
    private readonly audit: AuditService,
    private readonly chart: ChartService,
    private readonly documents: DocumentsService,
  ) {}

  private async assertUk(org: OrgContext) {
    const o = await this.prisma.organization.findUniqueOrThrow({ where: { id: org.id }, select: { countryCode: true } });
    if (o.countryCode !== 'GB' || org.functionalCurrency !== 'GBP') throw new DomainError('NOT_UK', NOT_UK, HttpStatus.CONFLICT);
  }

  private settingsDoc() {
    return this.store.collection(cisSettings).findOne({});
  }

  // ------------------------------------------------------------------ settings

  async getSettings(org: OrgContext) {
    await this.assertUk(org);
    const s = await this.settingsDoc();
    const account = s ? await this.prisma.account.findFirst({ where: { orgId: org.id, id: s.deductionsAccountId }, select: { id: true, code: true, name: true } }) : null;
    return {
      configured: !!s,
      payeReference: s?.payeReference ?? null,
      accountsOfficeReference: s?.accountsOfficeReference ?? null,
      deductionsAccount: account,
      canManage: hasPermission(org.role, 'accounts.manage'),
      canDeduct: hasPermission(org.role, 'journals.post'),
      rates: (Object.keys(CIS_RATE) as CisStatus[]).map((k) => ({ status: k, rate: CIS_RATE[k], label: CIS_STATUS_LABEL[k] })),
      currentMonth: cisMonthOf(todayIso()),
    };
  }

  async saveSettings(org: OrgContext, actor: Actor, input: { payeReference: string; accountsOfficeReference: string }) {
    await this.assertUk(org);
    const paye = input.payeReference.trim().toUpperCase();
    const aor = input.accountsOfficeReference.trim().toUpperCase().split(' ').join('');
    if (!payeReferenceOk(paye))
      throw new DomainError('VALIDATION_FAILED', 'The employer PAYE reference is 3 digits, a slash and up to 10 letters or digits (123/AB45678)', HttpStatus.UNPROCESSABLE_ENTITY);
    if (!accountsOfficeOk(aor))
      throw new DomainError('VALIDATION_FAILED', 'The Accounts Office reference is 13 characters: 3 digits, P, a letter and 8 digits or X (123PA00045678)', HttpStatus.UNPROCESSABLE_ENTITY);
    return this.prisma
      .$transaction(async (tx) => {
        const before = await this.settingsDoc();
        const deductionsAccountId = before?.deductionsAccountId ?? (await this.chart.ensure(tx, org.id, actor.id, { deductionsAccountId: DEDUCTIONS_ACCOUNT }, 'CIS setup')).deductionsAccountId;
        const now = new Date();
        await this.store
          .collection(cisSettings)
          .updateOne(
            {},
            { $set: { payeReference: paye, accountsOfficeReference: aor, deductionsAccountId, updatedById: actor.id, updatedAt: now }, $setOnInsert: { createdAt: now } },
            { upsert: true },
          );
        await this.audit.append(tx, {
          orgId: org.id,
          actorId: actor.id,
          action: before ? 'cis.settings_updated' : 'cis.configured',
          entityType: 'organization',
          entityId: org.id,
          data: { payeReference: paye, accountsOfficeReference: aor },
        });
        return null;
      })
      .then(() => this.getSettings(org));
  }

  // ------------------------------------------------------------------ subcontractors

  async subcontractors(org: OrgContext) {
    await this.assertUk(org);
    const rows = await this.store.collection(cisSubcontractors).find({}, { limit: 2000 });
    const names = await this.names(
      org.id,
      rows.map((r) => r.contactId),
    );
    return rows.map((r) => this.viewSubcontractor(r, names)).sort((a, b) => a.name.localeCompare(b.name));
  }

  private viewSubcontractor(r: CisSubcontractorDoc, names: Map<string, string>) {
    return {
      contactId: r.contactId,
      name: names.get(r.contactId) ?? 'Unknown vendor',
      status: r.status,
      statusLabel: CIS_STATUS_LABEL[r.status],
      rate: CIS_RATE[r.status],
      utrLast4: r.utrLast4,
      verification: r.verification,
      verifiedOn: r.verifiedOn,
      updatedAt: r.updatedAt.toISOString(),
    };
  }

  private async names(orgId: string, ids: string[]) {
    const unique = [...new Set(ids)];
    const rows = unique.length ? await this.prisma.contact.findMany({ where: { orgId, id: { in: unique } }, select: { id: true, name: true } }) : [];
    return new Map(rows.map((c) => [c.id, c.name]));
  }

  async saveSubcontractor(org: OrgContext, actor: Actor, contactId: string, input: { status: CisStatus; utr: string | null; verification: string | null; verifiedOn: string | null }) {
    await this.assertUk(org);
    const contact = await this.prisma.contact.findFirst({ where: { orgId: org.id, id: contactId, isVendor: true }, select: { id: true, name: true } });
    if (!contact) throw new DomainError('NOT_FOUND', 'Vendor not found', HttpStatus.NOT_FOUND);
    const before = await this.store.collection(cisSubcontractors).findOne({ contactId });
    let utrLast4 = before?.utrLast4 ?? null;
    if (input.utr) {
      const issue = utrIssue(input.utr);
      if (issue) throw new DomainError('VALIDATION_FAILED', issue, HttpStatus.UNPROCESSABLE_ENTITY);
      utrLast4 = input.utr.split(' ').join('').slice(-4);
    }
    let verification: string | null = null;
    if (input.verification) {
      const issue = verificationIssue(input.verification, input.status);
      if (issue) throw new DomainError('VALIDATION_FAILED', issue, HttpStatus.UNPROCESSABLE_ENTITY);
      verification = normaliseVerification(input.verification);
    }
    if (input.status !== 'GROSS' && input.status !== 'UNMATCHED' && !verification)
      throw new DomainError('VALIDATION_FAILED', 'Enter the verification number HMRC gave for this subcontractor', HttpStatus.UNPROCESSABLE_ENTITY);
    if (input.verifiedOn && input.verifiedOn > todayIso()) throw new DomainError('VALIDATION_FAILED', 'The verification date cannot be in the future', HttpStatus.UNPROCESSABLE_ENTITY);
    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      await this.store
        .collection(cisSubcontractors)
        .updateOne(
          { contactId },
          { $set: { status: input.status, utrLast4, verification, verifiedOn: input.verifiedOn, updatedById: actor.id, updatedAt: now }, $setOnInsert: { createdAt: now } },
          { upsert: true },
        );
      // The UTR itself is never written anywhere, the audit trail included.
      await this.audit.append(tx, {
        orgId: org.id,
        actorId: actor.id,
        action: before ? 'cis.subcontractor_updated' : 'cis.subcontractor_added',
        entityType: 'contact',
        entityId: contactId,
        data: { status: input.status, wasStatus: before?.status ?? null, utrLast4, verification, verifiedOn: input.verifiedOn },
      });
    });
    const row = (await this.store.collection(cisSubcontractors).findOne({ contactId }))!;
    return this.viewSubcontractor(row, new Map([[contact.id, contact.name]]));
  }

  // ------------------------------------------------------------------ deductions

  /** A tax month: deductions taken in it, bills from subcontractors still waiting for one, and the return. */
  async month(org: OrgContext, key?: string) {
    await this.assertUk(org);
    const month = key ? cisMonth(key) : cisMonthOf(todayIso());
    const subs = await this.store.collection(cisSubcontractors).find({}, { limit: 2000 });
    const byContact = new Map(subs.map((s) => [s.contactId, s]));
    const deductions = await this.store.collection(cisDeductions).find({ taxMonth: month.key }, { sort: { date: 1, createdAt: 1 }, limit: 5000 });
    const names = await this.names(org.id, [...subs.map((s) => s.contactId), ...deductions.map((d) => d.contactId)]);
    const bills = deductions.length ? await this.prisma.document.findMany({ where: { orgId: org.id, id: { in: deductions.map((d) => d.billId) } }, select: { id: true, number: true } }) : [];
    const billNumbers = new Map(bills.map((b) => [b.id, b.number ?? b.id.slice(0, 8)]));
    const waiting = await this.waitingBills(org, byContact, names);
    const ret = cisReturn(
      month,
      deductions.map((d) => {
        const s = byContact.get(d.contactId);
        return {
          subcontractorId: d.contactId,
          name: names.get(d.contactId) ?? 'Unknown vendor',
          status: d.status,
          utrLast4: s?.utrLast4 ?? null,
          verification: s?.verification ?? null,
          gross: d.gross,
          materials: d.materials,
          deduction: d.deduction,
        };
      }),
    );
    const filed = await this.store.collection(cisReturns).findOne({ taxMonth: month.key });
    const today = todayIso();
    return {
      month,
      taxYear: cisTaxYear(month.key),
      deductions: deductions.map((d) => this.viewDeduction(d, names, billNumbers)),
      waiting,
      return: ret,
      filed: filed ? { filedOn: filed.filedOn, reference: filed.reference, deduction: filed.deduction, nil: filed.nil } : null,
      returnState: filed ? 'FILED' : today > month.returnDue ? 'LATE' : today > month.to ? 'DUE' : 'OPEN',
      recentMonths: recentMonths(month.key),
    };
  }

  private viewDeduction(d: CisDeductionDoc, names: Map<string, string>, bills: Map<string, string>) {
    return {
      id: d.id,
      billId: d.billId,
      bill: bills.get(d.billId) ?? d.billId.slice(0, 8),
      contactId: d.contactId,
      name: names.get(d.contactId) ?? 'Unknown vendor',
      date: d.date,
      status: d.status,
      gross: d.gross,
      materials: d.materials,
      subject: d.subject,
      rate: d.rate,
      deduction: d.deduction,
      vendorCreditId: d.vendorCreditId,
    };
  }

  /** Posted bills from subcontractors with something still owed and no deduction yet. */
  private async waitingBills(org: OrgContext, subs: Map<string, CisSubcontractorDoc>, names: Map<string, string>) {
    if (!subs.size) return [];
    const docs = await this.prisma.document.findMany({
      where: { orgId: org.id, kind: 'BILL', status: 'POSTED', contactId: { in: [...subs.keys()] } },
      select: { id: true, number: true, contactId: true, issueDate: true, subtotal: true, total: true, currency: true },
      orderBy: { issueDate: 'asc' },
    });
    const done = new Set((await this.store.collection(cisDeductions).find({ billId: { $in: docs.map((d) => d.id) } }, { limit: 5000 })).map((d) => d.billId));
    const open = (
      await withOpen(
        this.prisma,
        org.id,
        docs.filter((d) => !done.has(d.id)),
      )
    ).filter((d) => d.open.gt(0));
    return open.slice(0, 200).map((d) => {
      const s = subs.get(d.contactId)!;
      const preview = cisDeduction({ gross: d.subtotal.toString(), materials: '0', status: s.status });
      return {
        billId: d.id,
        bill: d.number ?? d.id.slice(0, 8),
        contactId: d.contactId,
        name: names.get(d.contactId) ?? 'Unknown vendor',
        issueDate: fromDbDate(d.issueDate),
        currency: d.currency as string,
        gross: new D(d.subtotal.toString()).toFixed(2),
        total: new D(d.total.toString()).toFixed(2),
        outstanding: d.open.toFixed(2),
        status: s.status,
        rate: CIS_RATE[s.status],
        deductionWithoutMaterials: preview.deduction,
      };
    });
  }

  /**
   * Takes the CIS deduction from a posted bill: the deduction is worked out on the bill without
   * VAT less the materials entered, a vendor credit to "CIS deductions payable" is posted and
   * applied to the bill, so the subcontractor is paid the rest. One deduction per bill.
   */
  async deduct(org: OrgContext, actor: Actor, billId: string, input: { materials: string; date: string }) {
    await this.assertUk(org);
    const settings = await this.settingsDoc();
    if (!settings) throw new DomainError('CIS_NOT_SET_UP', 'Set up the Construction Industry Scheme first: enter your employer references', HttpStatus.CONFLICT);
    if (input.date > todayIso()) throw new DomainError('VALIDATION_FAILED', 'The deduction date is the day the subcontractor is paid, and cannot be in the future', HttpStatus.UNPROCESSABLE_ENTITY);
    const month = cisMonthOf(input.date);
    if (await this.store.collection(cisReturns).findOne({ taxMonth: month.key }))
      throw new DomainError('MONTH_FILED', `The return for ${month.label} is already filed; date the deduction in a later tax month`, HttpStatus.CONFLICT);
    return this.prisma.$transaction(async (tx: Tx) => {
      const bill = await tx.document.findFirst({ where: { orgId: org.id, id: billId, kind: 'BILL' } });
      if (!bill) throw new DomainError('NOT_FOUND', 'Bill not found', HttpStatus.NOT_FOUND);
      if (bill.status !== 'POSTED') throw new DomainError('NOT_POSTED', 'Only a posted bill can have a deduction taken', HttpStatus.CONFLICT);
      if (bill.currency !== 'GBP') throw new DomainError('WRONG_CURRENCY', 'CIS deductions are taken from bills in GBP', HttpStatus.UNPROCESSABLE_ENTITY);
      if (input.date < fromDbDate(bill.issueDate)) throw new DomainError('VALIDATION_FAILED', 'The deduction cannot be dated before the bill', HttpStatus.UNPROCESSABLE_ENTITY);
      const sub = await this.store.collection(cisSubcontractors).findOne({ contactId: bill.contactId });
      if (!sub) throw new DomainError('NOT_A_SUBCONTRACTOR', 'This vendor is not set up as a CIS subcontractor', HttpStatus.CONFLICT);
      if (await this.store.collection(cisDeductions).findOne({ billId })) throw new DomainError('ALREADY_DEDUCTED', 'A deduction was already taken from this bill', HttpStatus.CONFLICT);
      let d;
      try {
        d = cisDeduction({ gross: bill.subtotal.toString(), materials: input.materials, status: sub.status });
      } catch (e) {
        throw new DomainError('VALIDATION_FAILED', (e as Error).message, HttpStatus.UNPROCESSABLE_ENTITY);
      }
      const [withBalance] = await withOpen(tx, org.id, [{ id: bill.id, total: bill.total }]);
      if (new D(d.deduction).gt(withBalance!.open.toString()))
        throw new DomainError('MORE_THAN_OWED', `The deduction ${d.deduction} is more than the ${withBalance!.open.toFixed(2)} still owed on ${bill.number}`, HttpStatus.CONFLICT);
      let vendorCreditId: string | null = null;
      const ledgerOrg = { id: org.id, role: org.role, functionalCurrency: org.functionalCurrency };
      if (new D(d.deduction).gt(0)) {
        const credit = await this.documents.createDraftInTx(tx, ledgerOrg, actor, 'PURCHASES', {
          kind: 'VENDOR_CREDIT',
          contactId: bill.contactId,
          issueDate: input.date,
          dueDate: input.date,
          reference: `CIS ${bill.number ?? ''}`.trim().slice(0, 100),
          memo: `CIS deduction at ${d.rate}% on ${d.subject} (${bill.number}, tax month ${month.label})`,
          currency: 'GBP',
          lines: [{ accountId: settings.deductionsAccountId, description: `CIS deduction ${d.rate}%`, quantity: '1', unitPrice: d.deduction }],
        });
        await this.documents.postInTx(tx, ledgerOrg, actor, credit.id, false);
        await this.documents.applyCreditInTx(tx, ledgerOrg, actor, 'PURCHASES', bill.id, { creditDocumentId: credit.id, amount: d.deduction });
        vendorCreditId = credit.id;
      }
      const row = await this.store.collection(cisDeductions).insertOne({
        billId,
        contactId: bill.contactId,
        taxMonth: month.key,
        date: input.date,
        status: sub.status,
        gross: d.gross,
        materials: d.materials,
        subject: d.subject,
        rate: d.rate,
        deduction: d.deduction,
        vendorCreditId,
        createdById: actor.id,
        createdAt: new Date(),
      });
      await this.audit.append(tx, {
        orgId: org.id,
        actorId: actor.id,
        action: 'cis.deduction_recorded',
        entityType: 'document',
        entityId: billId,
        data: { bill: bill.number, taxMonth: month.key, status: sub.status, gross: d.gross, materials: d.materials, rate: d.rate, deduction: d.deduction, vendorCreditId },
      });
      return { id: row.id, taxMonth: month.key, ...d, vendorCreditId };
    });
  }

  // ------------------------------------------------------------------ return and statements

  async fileReturn(org: OrgContext, actor: Actor, key: string, input: { filedOn: string; reference: string }) {
    await this.assertUk(org);
    const month = cisMonth(key);
    if (todayIso() <= month.to) throw new DomainError('MONTH_OPEN', `The tax month ${month.label} has not ended yet`, HttpStatus.CONFLICT);
    if (input.filedOn > todayIso() || input.filedOn <= month.to)
      throw new DomainError('VALIDATION_FAILED', 'The filing date is after the tax month ended and not in the future', HttpStatus.UNPROCESSABLE_ENTITY);
    const view = await this.month(org, key);
    if (view.filed) throw new DomainError('ALREADY_FILED', `The return for ${month.label} is already recorded as filed`, HttpStatus.CONFLICT);
    if (view.return.issues.length) throw new DomainError('RETURN_INCOMPLETE', view.return.issues[0]!, HttpStatus.UNPROCESSABLE_ENTITY, { issues: view.return.issues });
    const r = view.return;
    await this.prisma.$transaction(async (tx) => {
      await this.store
        .collection(cisReturns)
        .insertOne({
          taxMonth: key,
          nil: r.nil,
          gross: r.totals.gross,
          materials: r.totals.materials,
          deduction: r.totals.deduction,
          subcontractors: r.lines.length,
          filedOn: input.filedOn,
          reference: input.reference.trim(),
          filedById: actor.id,
          createdAt: new Date(),
        });
      await this.audit.append(tx, {
        orgId: org.id,
        actorId: actor.id,
        action: 'cis.return_filed',
        entityType: 'organization',
        entityId: org.id,
        data: { taxMonth: key, nil: r.nil, deduction: r.totals.deduction, subcontractors: r.lines.length, filedOn: input.filedOn, late: input.filedOn > month.returnDue },
      });
    });
    return this.month(org, key);
  }

  /** The statement a subcontractor must be given for a tax month: each payment and deduction. */
  async statement(org: OrgContext, key: string, contactId: string) {
    await this.assertUk(org);
    const month = cisMonth(key);
    const settings = await this.settingsDoc();
    const sub = await this.store.collection(cisSubcontractors).findOne({ contactId });
    if (!sub) throw new DomainError('NOT_FOUND', 'Subcontractor not found', HttpStatus.NOT_FOUND);
    const rows = await this.store.collection(cisDeductions).find({ taxMonth: key, contactId }, { sort: { date: 1 }, limit: 1000 });
    const names = await this.names(org.id, [contactId]);
    const bills = rows.length ? await this.prisma.document.findMany({ where: { orgId: org.id, id: { in: rows.map((r) => r.billId) } }, select: { id: true, number: true } }) : [];
    const billNumbers = new Map(bills.map((b) => [b.id, b.number ?? b.id.slice(0, 8)]));
    const o = await this.prisma.organization.findUniqueOrThrow({ where: { id: org.id }, select: { name: true } });
    const sum = (k: 'gross' | 'materials' | 'deduction') => rows.reduce((s, r) => s.plus(r[k]), new D(0)).toFixed(2);
    return {
      contractor: { name: o.name, payeReference: settings?.payeReference ?? null },
      subcontractor: { name: names.get(contactId) ?? 'Unknown vendor', utrLast4: sub.utrLast4, verification: sub.verification, status: sub.status },
      month,
      payments: rows.map((r) => this.viewDeduction(r, names, billNumbers)),
      totals: { gross: sum('gross'), materials: sum('materials'), deduction: sum('deduction') },
    };
  }
}

/** 3 digits, a slash and 1 to 10 letters or digits. */
function payeReferenceOk(v: string) {
  const [office, ref, ...rest] = v.split('/');
  return (
    rest.length === 0 &&
    !!office &&
    office.length === 3 &&
    [...office].every((c) => c >= '0' && c <= '9') &&
    !!ref &&
    ref.length <= 10 &&
    [...ref].every((c) => (c >= '0' && c <= '9') || (c >= 'A' && c <= 'Z'))
  );
}

/** 3 digits, P, a letter, then 8 characters that are digits or X. */
function accountsOfficeOk(v: string) {
  if (v.length !== 13) return false;
  const digit = (c: string) => c >= '0' && c <= '9';
  return [...v.slice(0, 3)].every(digit) && v[3] === 'P' && v[4]! >= 'A' && v[4]! <= 'Z' && [...v.slice(5)].every((c) => digit(c) || c === 'X');
}

/** The 12 tax months ending with this one, newest first. */
function recentMonths(key: string) {
  const out: { key: string; label: string }[] = [];
  let y = Number(key.slice(0, 4));
  let m = Number(key.slice(5, 7));
  for (let i = 0; i < 12; i++) {
    const k = `${y}-${String(m).padStart(2, '0')}`;
    out.push({ key: k, label: cisMonth(k).label });
    m--;
    if (m === 0) {
      m = 12;
      y--;
    }
  }
  return out;
}
