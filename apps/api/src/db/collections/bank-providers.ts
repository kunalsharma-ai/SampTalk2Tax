import { defineCollection } from '@talk2tax/document-db';

/**
 * Banking data provider settings (UX-013): one per organisation and provider. The secret key is
 * sealed with the integrations key (SecretBox) and never returned; only its last characters are
 * shown.
 */
export interface BankProviderSettingsDoc {
  id: string;
  orgId: string;
  provider: 'GOCARDLESS';
  enabled: boolean;
  secretId: string;
  secretCipher: string;
  secretKeyId: string;
  secretHint: string;
  lastCheckedAt: Date | null;
  lastCheckError: string | null;
  updatedById: string;
  createdAt: Date;
  updatedAt: Date;
}

export const bankProviderSettings = defineCollection<BankProviderSettingsDoc>({
  name: 'bank_provider_settings',
  scope: 'tenant',
  schema: {
    bsonType: 'object',
    required: ['orgId', 'provider', 'enabled', 'secretId', 'secretCipher', 'secretKeyId', 'secretHint', 'lastCheckedAt', 'lastCheckError', 'updatedById', 'createdAt', 'updatedAt'],
    properties: {
      provider: { enum: ['GOCARDLESS'] },
      enabled: { bsonType: 'bool' },
      secretId: { bsonType: 'string', maxLength: 200 },
      secretCipher: { bsonType: 'string', maxLength: 2000 },
      secretKeyId: { bsonType: 'string', maxLength: 64 },
      secretHint: { bsonType: 'string', maxLength: 20 },
      lastCheckedAt: { bsonType: ['date', 'null'] },
      lastCheckError: { bsonType: ['string', 'null'], maxLength: 500 },
      updatedById: { bsonType: 'string', maxLength: 64 },
      createdAt: { bsonType: 'date' },
      updatedAt: { bsonType: 'date' },
    },
  },
  indexes: [{ key: { orgId: 1, provider: 1 }, name: 'one_per_provider', unique: true }],
});

/**
 * A bank connected through a provider: the consent (requisition) the account holder gives at
 * their bank, the bank accounts it covers, which of the organisation's bank accounts each one
 * feeds, and the last pull.
 */
export interface BankConnectionDoc {
  id: string;
  orgId: string;
  provider: 'GOCARDLESS';
  institutionId: string;
  institutionName: string;
  requisitionId: string;
  agreementId: string | null;
  reference: string;
  link: string;
  state: 'WAITING_FOR_CONSENT' | 'LINKED' | 'REJECTED' | 'EXPIRED' | 'SUSPENDED';
  historyDays: number;
  consentExpiresOn: string | null;
  accounts: { providerAccountId: string; name: string | null; numberHint: string | null; currency: string | null; accountId: string | null; lastSyncedTo: string | null }[];
  lastSyncAt: Date | null;
  lastSyncResult: { imported: number; duplicates: number; rejected: number; error: string | null } | null;
  createdById: string;
  createdAt: Date;
  updatedAt: Date;
}

export const bankConnections = defineCollection<BankConnectionDoc>({
  name: 'bank_connections',
  scope: 'tenant',
  schema: {
    bsonType: 'object',
    required: [
      'orgId',
      'provider',
      'institutionId',
      'institutionName',
      'requisitionId',
      'agreementId',
      'reference',
      'link',
      'state',
      'historyDays',
      'consentExpiresOn',
      'accounts',
      'lastSyncAt',
      'lastSyncResult',
      'createdById',
      'createdAt',
      'updatedAt',
    ],
    properties: {
      provider: { enum: ['GOCARDLESS'] },
      institutionId: { bsonType: 'string', maxLength: 200 },
      institutionName: { bsonType: 'string', maxLength: 300 },
      requisitionId: { bsonType: 'string', maxLength: 200 },
      agreementId: { bsonType: ['string', 'null'], maxLength: 200 },
      reference: { bsonType: 'string', maxLength: 100 },
      link: { bsonType: 'string', maxLength: 2000 },
      state: { enum: ['WAITING_FOR_CONSENT', 'LINKED', 'REJECTED', 'EXPIRED', 'SUSPENDED'] },
      historyDays: { bsonType: 'int', minimum: 1, maximum: 730 },
      consentExpiresOn: { bsonType: ['string', 'null'], maxLength: 10 },
      accounts: {
        bsonType: 'array',
        maxItems: 50,
        items: {
          bsonType: 'object',
          required: ['providerAccountId', 'name', 'numberHint', 'currency', 'accountId', 'lastSyncedTo'],
          properties: {
            providerAccountId: { bsonType: 'string', maxLength: 200 },
            name: { bsonType: ['string', 'null'], maxLength: 300 },
            numberHint: { bsonType: ['string', 'null'], maxLength: 4 },
            currency: { bsonType: ['string', 'null'], maxLength: 3 },
            accountId: { bsonType: ['string', 'null'], maxLength: 64 },
            lastSyncedTo: { bsonType: ['string', 'null'], maxLength: 10 },
          },
        },
      },
      lastSyncAt: { bsonType: ['date', 'null'] },
      lastSyncResult: { bsonType: ['object', 'null'] },
      createdById: { bsonType: 'string', maxLength: 64 },
      createdAt: { bsonType: 'date' },
      updatedAt: { bsonType: 'date' },
    },
  },
  indexes: [
    { key: { orgId: 1, reference: 1 }, name: 'by_reference', unique: true },
    { key: { orgId: 1, createdAt: -1 }, name: 'latest' },
  ],
});
