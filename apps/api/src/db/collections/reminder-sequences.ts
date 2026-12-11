import { defineCollection, GuardViolation } from '@talk2tax/document-db';

/**
 * Reminder sequences (AR-024): one per organisation, the stages of payment reminders sent as
 * invoices get older. Off until someone turns it on.
 */
export interface ReminderSequenceDoc {
  id: string;
  orgId: string;
  enabled: boolean;
  stages: { days: number; tone: string; subject: string; body: string }[];
  updatedById: string;
  createdAt: Date;
  updatedAt: Date;
}

export const reminderSequences = defineCollection<ReminderSequenceDoc>({
  name: 'reminder_sequences',
  scope: 'tenant',
  schema: {
    bsonType: 'object',
    required: ['orgId', 'enabled', 'stages', 'updatedById', 'createdAt', 'updatedAt'],
    properties: {
      enabled: { bsonType: 'bool' },
      stages: {
        bsonType: 'array',
        minItems: 1,
        maxItems: 5,
        items: {
          bsonType: 'object',
          required: ['days', 'tone', 'subject', 'body'],
          properties: {
            days: { bsonType: 'int', minimum: 1, maximum: 365 },
            tone: { enum: ['FRIENDLY', 'FIRM', 'FINAL'] },
            subject: { bsonType: 'string', maxLength: 150 },
            body: { bsonType: 'string', maxLength: 4000 },
          },
        },
      },
      updatedById: { bsonType: 'string', maxLength: 64 },
      createdAt: { bsonType: 'date' },
      updatedAt: { bsonType: 'date' },
    },
  },
  indexes: [{ key: { orgId: 1 }, name: 'one_per_org', unique: true }],
});

/**
 * Each reminder a sequence sent (or could not send), with the invoices it covered and the stage.
 * Kept as the record: an invoice is not reminded twice at the same stage.
 */
export interface SequenceReminderDoc {
  id: string;
  orgId: string;
  contactId: string;
  stage: number;
  stageDays: number;
  tone: string;
  documentIds: string[];
  invoiceNumbers: string[];
  currency: string;
  total: string;
  toEmail: string | null;
  subject: string;
  body: string;
  status: 'SENT' | 'FAILED' | 'SKIPPED';
  reason: string | null;
  /** Who pressed Send now; null when the background runner sent it. */
  sentById: string | null;
  createdAt: Date;
}

export const sequenceReminders = defineCollection<SequenceReminderDoc>({
  name: 'sequence_reminders',
  scope: 'tenant',
  schema: {
    bsonType: 'object',
    required: ['orgId', 'contactId', 'stage', 'stageDays', 'tone', 'documentIds', 'invoiceNumbers', 'currency', 'total', 'toEmail', 'subject', 'body', 'status', 'reason', 'sentById', 'createdAt'],
    properties: {
      contactId: { bsonType: 'string', maxLength: 64 },
      stage: { bsonType: 'int', minimum: 0, maximum: 4 },
      stageDays: { bsonType: 'int', minimum: 1, maximum: 365 },
      tone: { enum: ['FRIENDLY', 'FIRM', 'FINAL'] },
      documentIds: { bsonType: 'array', maxItems: 500, items: { bsonType: 'string', maxLength: 64 } },
      invoiceNumbers: { bsonType: 'array', maxItems: 500, items: { bsonType: 'string', maxLength: 64 } },
      currency: { bsonType: 'string', maxLength: 3 },
      total: { bsonType: 'string', maxLength: 30 },
      toEmail: { bsonType: ['string', 'null'], maxLength: 320 },
      subject: { bsonType: 'string', maxLength: 400 },
      body: { bsonType: 'string', maxLength: 40000 },
      status: { enum: ['SENT', 'FAILED', 'SKIPPED'] },
      reason: { bsonType: ['string', 'null'], maxLength: 500 },
      sentById: { bsonType: ['string', 'null'], maxLength: 64 },
      createdAt: { bsonType: 'date' },
    },
  },
  indexes: [
    { key: { orgId: 1, documentIds: 1, status: 1 }, name: 'by_invoice' },
    { key: { orgId: 1, createdAt: -1 }, name: 'latest' },
  ],
  guards: {
    afterUpdate() {
      throw new GuardViolation('A sent reminder is kept as it was');
    },
    beforeDelete() {
      throw new GuardViolation('Sent reminders are kept');
    },
  },
});

/** What a customer said in reply to a reminder (AR-024): a promise to pay holds reminders until its date. */
export interface CustomerReplyDoc {
  id: string;
  orgId: string;
  contactId: string;
  kind: 'PROMISED_TO_PAY' | 'DISPUTED' | 'ALREADY_PAID' | 'OTHER';
  promisedFor: string | null;
  note: string;
  recordedById: string;
  createdAt: Date;
}

export const customerReplies = defineCollection<CustomerReplyDoc>({
  name: 'customer_replies',
  scope: 'tenant',
  schema: {
    bsonType: 'object',
    required: ['orgId', 'contactId', 'kind', 'promisedFor', 'note', 'recordedById', 'createdAt'],
    properties: {
      contactId: { bsonType: 'string', maxLength: 64 },
      kind: { enum: ['PROMISED_TO_PAY', 'DISPUTED', 'ALREADY_PAID', 'OTHER'] },
      promisedFor: { bsonType: ['string', 'null'], maxLength: 10 },
      note: { bsonType: 'string', maxLength: 1000 },
      recordedById: { bsonType: 'string', maxLength: 64 },
      createdAt: { bsonType: 'date' },
    },
  },
  indexes: [{ key: { orgId: 1, contactId: 1, createdAt: -1 }, name: 'by_customer' }],
  guards: {
    afterUpdate() {
      throw new GuardViolation('A recorded reply is kept as it was');
    },
    beforeDelete() {
      throw new GuardViolation('Recorded replies are kept');
    },
  },
});
