import { defineCollection, GuardViolation } from '@talk2tax/document-db';

/**
 * UK Construction Industry Scheme (TAX-037). One settings record per contractor organisation:
 * its employer PAYE and Accounts Office references and the liability account the deductions are
 * held in until paid to HMRC.
 */
export interface CisSettingsDoc {
  id: string;
  orgId: string;
  payeReference: string;
  accountsOfficeReference: string;
  deductionsAccountId: string;
  updatedById: string;
  createdAt: Date;
  updatedAt: Date;
}

export const cisSettings = defineCollection<CisSettingsDoc>({
  name: 'cis_settings',
  scope: 'tenant',
  schema: {
    bsonType: 'object',
    required: ['orgId', 'payeReference', 'accountsOfficeReference', 'deductionsAccountId', 'updatedById', 'createdAt', 'updatedAt'],
    properties: {
      payeReference: { bsonType: 'string', maxLength: 20 },
      accountsOfficeReference: { bsonType: 'string', maxLength: 20 },
      deductionsAccountId: { bsonType: 'string', maxLength: 64 },
      updatedById: { bsonType: 'string', maxLength: 64 },
      createdAt: { bsonType: 'date' },
      updatedAt: { bsonType: 'date' },
    },
  },
  indexes: [{ key: { orgId: 1 }, name: 'one_per_org', unique: true }],
});

/**
 * A vendor's CIS details: the verification status HMRC gave, the last 4 digits of the UTR (the
 * full number is never stored) and the verification number.
 */
export interface CisSubcontractorDoc {
  id: string;
  orgId: string;
  contactId: string;
  status: 'GROSS' | 'NET' | 'UNMATCHED';
  utrLast4: string | null;
  verification: string | null;
  verifiedOn: string | null;
  updatedById: string;
  createdAt: Date;
  updatedAt: Date;
}

export const cisSubcontractors = defineCollection<CisSubcontractorDoc>({
  name: 'cis_subcontractors',
  scope: 'tenant',
  schema: {
    bsonType: 'object',
    required: ['orgId', 'contactId', 'status', 'utrLast4', 'verification', 'verifiedOn', 'updatedById', 'createdAt', 'updatedAt'],
    properties: {
      contactId: { bsonType: 'string', maxLength: 64 },
      status: { enum: ['GROSS', 'NET', 'UNMATCHED'] },
      utrLast4: { bsonType: ['string', 'null'], minLength: 4, maxLength: 4 },
      verification: { bsonType: ['string', 'null'], maxLength: 13 },
      verifiedOn: { bsonType: ['string', 'null'], maxLength: 10 },
      updatedById: { bsonType: 'string', maxLength: 64 },
      createdAt: { bsonType: 'date' },
      updatedAt: { bsonType: 'date' },
    },
  },
  indexes: [{ key: { orgId: 1, contactId: 1 }, name: 'one_per_contact', unique: true }],
});

/**
 * A deduction taken from a subcontractor's bill: the bill, the tax month, the amounts and the
 * vendor credit that moved the deduction from the bill to the CIS liability account. Never changed.
 */
export interface CisDeductionDoc {
  id: string;
  orgId: string;
  billId: string;
  contactId: string;
  taxMonth: string;
  date: string;
  status: 'GROSS' | 'NET' | 'UNMATCHED';
  gross: string;
  materials: string;
  subject: string;
  rate: string;
  deduction: string;
  vendorCreditId: string | null;
  createdById: string;
  createdAt: Date;
}

export const cisDeductions = defineCollection<CisDeductionDoc>({
  name: 'cis_deductions',
  scope: 'tenant',
  schema: {
    bsonType: 'object',
    required: ['orgId', 'billId', 'contactId', 'taxMonth', 'date', 'status', 'gross', 'materials', 'subject', 'rate', 'deduction', 'vendorCreditId', 'createdById', 'createdAt'],
    properties: {
      billId: { bsonType: 'string', maxLength: 64 },
      contactId: { bsonType: 'string', maxLength: 64 },
      taxMonth: { bsonType: 'string', minLength: 7, maxLength: 7 },
      date: { bsonType: 'string', minLength: 10, maxLength: 10 },
      status: { enum: ['GROSS', 'NET', 'UNMATCHED'] },
      gross: { bsonType: 'string', maxLength: 32 },
      materials: { bsonType: 'string', maxLength: 32 },
      subject: { bsonType: 'string', maxLength: 32 },
      rate: { bsonType: 'string', maxLength: 4 },
      deduction: { bsonType: 'string', maxLength: 32 },
      vendorCreditId: { bsonType: ['string', 'null'], maxLength: 64 },
      createdById: { bsonType: 'string', maxLength: 64 },
      createdAt: { bsonType: 'date' },
    },
  },
  indexes: [
    { key: { orgId: 1, billId: 1 }, name: 'one_per_bill', unique: true },
    { key: { orgId: 1, taxMonth: 1 }, name: 'by_month' },
  ],
  guards: {
    afterUpdate() {
      throw new GuardViolation('A CIS deduction is kept as it was');
    },
    beforeDelete() {
      throw new GuardViolation('CIS deductions are kept');
    },
  },
});

/** A monthly return recorded as filed with HMRC, with the figures as they were. Never changed. */
export interface CisReturnDoc {
  id: string;
  orgId: string;
  taxMonth: string;
  nil: boolean;
  gross: string;
  materials: string;
  deduction: string;
  subcontractors: number;
  filedOn: string;
  reference: string;
  filedById: string;
  createdAt: Date;
}

export const cisReturns = defineCollection<CisReturnDoc>({
  name: 'cis_returns',
  scope: 'tenant',
  schema: {
    bsonType: 'object',
    required: ['orgId', 'taxMonth', 'nil', 'gross', 'materials', 'deduction', 'subcontractors', 'filedOn', 'reference', 'filedById', 'createdAt'],
    properties: {
      taxMonth: { bsonType: 'string', minLength: 7, maxLength: 7 },
      nil: { bsonType: 'bool' },
      gross: { bsonType: 'string', maxLength: 32 },
      materials: { bsonType: 'string', maxLength: 32 },
      deduction: { bsonType: 'string', maxLength: 32 },
      subcontractors: { bsonType: 'int', minimum: 0 },
      filedOn: { bsonType: 'string', minLength: 10, maxLength: 10 },
      reference: { bsonType: 'string', maxLength: 100 },
      filedById: { bsonType: 'string', maxLength: 64 },
      createdAt: { bsonType: 'date' },
    },
  },
  indexes: [{ key: { orgId: 1, taxMonth: 1 }, name: 'one_per_month', unique: true }],
  guards: {
    afterUpdate() {
      throw new GuardViolation('A filed CIS return is kept as it was');
    },
    beforeDelete() {
      throw new GuardViolation('Filed CIS returns are kept');
    },
  },
});
