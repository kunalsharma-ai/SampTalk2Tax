import { HttpStatus, Injectable } from '@nestjs/common';
import { D } from '@talk2tax/accounting-engine';
import { BACKUP_WITHHOLDING_RATE, backupWithholdingAmount, backupWithholdingFor, form945, US_BACKUP_WITHHOLDING_CHECKED_ON, type BackupWithholdingProfile } from '@talk2tax/tax-engine';
import { ChartService } from '../accounts/chart.service';
import { AuditService } from '../audit/audit.service';
import type { OrgContext } from '../auth/decorators';
import { fromDbDate, todayIso } from '../common/dates';
import { DocumentStoreService } from '../common/document-store.service';
import { DomainError } from '../common/errors';
import { PrismaService, type Tx } from '../common/prisma.service';
import { usBackupWithholdings, usVendorTaxProfiles, type UsVendorTaxProfileDoc } from '../db/collections/us-sales-tax';
import { withOpen } from '../db/subledger-queries';
import { DocumentsService } from '../ledgers/documents.service';
import { UsSalesTaxService } from './us-sales-tax.service';

type Actor = { id: string };
const PAYABLE_ACCOUNT = { code: '2340', name: 'Backup withholding payable', type: 'LIABILITY' as const, subtype: 'TAX_PAYABLE', parentCode: '2000' };

const engineProfile = (p: UsVendorTaxProfileDoc): BackupWithholdingProfile => ({
  contactId: p.contactId,
  classification: p.classification,
  tinType: p.tinType,
  tinLast4: p.tinLast4,
  w9ReceivedOn: p.w9ReceivedOn,
  formKind: p.formKind,
  isAttorney: p.isAttorney,
  irsNoticeOn: p.irsNoticeOn ?? null,
});

/**
 * US backup withholding (TAX-037): which vendors need 24% withheld and why, their posted bills
 * still waiting for it, taking it (a vendor credit moves it from the bill to "Backup withholding
 * payable"), and the year's Form 945 with each payee's 1099 box 4. The rules are in
 * packages/tax-engine us/backup-withholding.ts. Talk2Tax files and pays nothing with the IRS.
 */
@Injectable()
export class BackupWithholdingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly store: DocumentStoreService,
    private readonly audit: AuditService,
    private readonly chart: ChartService,
    private readonly documents: DocumentsService,
    private readonly salesTax: UsSalesTaxService,
  ) {}

  private async assertUsd(org: OrgContext) {
    await this.salesTax.requireUs(org);
    if (org.functionalCurrency !== 'USD') throw new DomainError('NOT_US', 'Backup withholding is for organisations that keep their books in US dollars', HttpStatus.UNPROCESSABLE_ENTITY);
  }

  async overview(org: OrgContext, q: { year?: number }) {
    await this.assertUsd(org);
    const today = todayIso();
    const year = q.year ?? Number(today.slice(0, 4));
    const profiles = await this.store.collection(usVendorTaxProfiles).find({});
    const all = await this.store.collection(usBackupWithholdings).find({});
    const names = new Map((await this.prisma.contact.findMany({ where: { orgId: org.id, id: { in: [...new Set([...profiles.map((p) => p.contactId), ...all.map((w) => w.contactId)])] } }, select: { id: true, name: true } })).map((c) => [c.id, c.name]));
    const vendors = profiles
      .map((p) => ({ contactId: p.contactId, name: names.get(p.contactId) ?? 'A removed contact', ...backupWithholdingFor(engineProfile(p)) }))
      .sort((a, b) => Number(b.status === 'WITHHOLD') - Number(a.status === 'WITHHOLD') || a.name.localeCompare(b.name));
    const withhold = new Map(vendors.filter((v) => v.status === 'WITHHOLD').map((v) => [v.contactId, v]));
    const taken = new Set(all.map((w) => w.billId));
    const bills = withhold.size
      ? await this.prisma.document.findMany({ where: { orgId: org.id, kind: 'BILL', status: 'POSTED', currency: 'USD', contactId: { in: [...withhold.keys()] } }, select: { id: true, number: true, contactId: true, issueDate: true, total: true }, orderBy: { issueDate: 'asc' } })
      : [];
    const open = await withOpen(this.prisma, org.id, bills.filter((b) => !taken.has(b.id)));
    const waiting = open
      .filter((b) => b.open.gt(0))
      .map((b) => ({ billId: b.id, number: b.number, contactId: b.contactId, vendor: names.get(b.contactId) ?? '', issueDate: fromDbDate(b.issueDate), total: b.total.toFixed(2), open: b.open.toFixed(2), withholding: backupWithholdingAmount(b.total.toFixed(2)), reason: withhold.get(b.contactId)!.reason }));
    const f945 = form945(year, all.map((w) => ({ contactId: w.contactId, date: w.date, amount: w.amount })));
    return {
      year,
      today,
      checkedOn: US_BACKUP_WITHHOLDING_CHECKED_ON,
      rate: BACKUP_WITHHOLDING_RATE,
      vendors,
      waiting,
      withholdings: all
        .filter((w) => w.date.startsWith(`${year}-`))
        .sort((a, b) => b.date.localeCompare(a.date))
        .map((w) => ({ id: w.id, billId: w.billId, contactId: w.contactId, vendor: names.get(w.contactId) ?? '', date: w.date, gross: w.gross, rate: w.rate, amount: w.amount, reason: w.reason, vendorCreditId: w.vendorCreditId })),
      form945: { ...f945, box4: f945.box4.map((b) => ({ ...b, vendor: names.get(b.contactId) ?? '' })) },
    };
  }

  /** Takes 24% backup withholding from a posted bill of a vendor that needs it. */
  async withhold(org: OrgContext, actor: Actor, billId: string, input: { date: string }) {
    await this.assertUsd(org);
    if (input.date > todayIso()) throw new DomainError('VALIDATION_FAILED', 'Date the withholding on the day the vendor is paid; it cannot be in the future', HttpStatus.UNPROCESSABLE_ENTITY);
    return this.prisma.$transaction(async (tx: Tx) => {
      const bill = await tx.document.findFirst({ where: { orgId: org.id, id: billId, kind: 'BILL' } });
      if (!bill) throw new DomainError('NOT_FOUND', 'Bill not found', HttpStatus.NOT_FOUND);
      if (bill.status !== 'POSTED') throw new DomainError('NOT_POSTED', 'Only a posted bill can have backup withholding taken', HttpStatus.CONFLICT);
      if (bill.currency !== 'USD') throw new DomainError('WRONG_CURRENCY', 'Backup withholding is taken from bills in US dollars', HttpStatus.UNPROCESSABLE_ENTITY);
      if (input.date < fromDbDate(bill.issueDate)) throw new DomainError('VALIDATION_FAILED', 'The withholding cannot be dated before the bill', HttpStatus.UNPROCESSABLE_ENTITY);
      const profile = await this.store.collection(usVendorTaxProfiles).findOne({ contactId: bill.contactId });
      const rule = backupWithholdingFor(profile ? engineProfile(profile) : null);
      if (rule.status !== 'WITHHOLD' || !rule.reason) throw new DomainError('NOT_REQUIRED', `Backup withholding does not apply to this vendor: ${rule.text}`, HttpStatus.CONFLICT);
      if (await this.store.collection(usBackupWithholdings).findOne({ billId })) throw new DomainError('ALREADY_WITHHELD', 'Backup withholding was already taken from this bill', HttpStatus.CONFLICT);
      const gross = bill.total.toFixed(2);
      const amount = backupWithholdingAmount(gross);
      const [withBalance] = await withOpen(tx, org.id, [{ id: bill.id, total: bill.total }]);
      if (new D(amount).gt(withBalance!.open.toString()))
        throw new DomainError('MORE_THAN_OWED', `The withholding ${amount} is more than the ${withBalance!.open.toFixed(2)} still owed on ${bill.number}`, HttpStatus.CONFLICT);
      const { payableAccountId } = await this.chart.ensure(tx, org.id, actor.id, { payableAccountId: PAYABLE_ACCOUNT }, 'Backup withholding');
      const ledgerOrg = { id: org.id, role: org.role, functionalCurrency: org.functionalCurrency };
      const credit = await this.documents.createDraftInTx(tx, ledgerOrg, actor, 'PURCHASES', {
        kind: 'VENDOR_CREDIT',
        contactId: bill.contactId,
        issueDate: input.date,
        dueDate: input.date,
        reference: `Backup withholding ${bill.number ?? ''}`.trim().slice(0, 100),
        memo: `Backup withholding at ${BACKUP_WITHHOLDING_RATE}% of ${gross} (${bill.number}): ${rule.text}`,
        currency: 'USD',
        lines: [{ accountId: payableAccountId, description: `Backup withholding ${BACKUP_WITHHOLDING_RATE}%`, quantity: '1', unitPrice: amount }],
      });
      await this.documents.postInTx(tx, ledgerOrg, actor, credit.id, false);
      await this.documents.applyCreditInTx(tx, ledgerOrg, actor, 'PURCHASES', bill.id, { creditDocumentId: credit.id, amount });
      const row = await this.store.collection(usBackupWithholdings).insertOne({ billId, contactId: bill.contactId, date: input.date, gross, rate: BACKUP_WITHHOLDING_RATE, amount, reason: rule.reason, vendorCreditId: credit.id, createdById: actor.id, createdAt: new Date() });
      await this.audit.append(tx, {
        orgId: org.id,
        actorId: actor.id,
        action: 'us_backup_withholding.recorded',
        entityType: 'document',
        entityId: billId,
        data: { bill: bill.number, date: input.date, gross, rate: BACKUP_WITHHOLDING_RATE, amount, reason: rule.reason, vendorCreditId: credit.id },
      });
      return { id: row.id, billId, date: input.date, gross, rate: BACKUP_WITHHOLDING_RATE, amount, reason: rule.reason, vendorCreditId: credit.id };
    });
  }
}
