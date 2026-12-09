import { defineCollection } from '@talk2tax/document-db';

/**
 * Modules an organisation uses (NAV-048): the menu groups it has turned off. One per
 * organisation; no record means every module is on. Changes are audited.
 */
export interface ModuleSettingsDoc {
  id: string;
  orgId: string;
  hidden: string[];
  updatedById: string;
  createdAt: Date;
  updatedAt: Date;
}

export const moduleSettings = defineCollection<ModuleSettingsDoc>({
  name: 'module_settings',
  scope: 'tenant',
  schema: {
    bsonType: 'object',
    required: ['orgId', 'hidden', 'updatedById', 'createdAt', 'updatedAt'],
    properties: {
      hidden: { bsonType: 'array', maxItems: 20, items: { bsonType: 'string', maxLength: 40 } },
      updatedById: { bsonType: 'string', maxLength: 64 },
      createdAt: { bsonType: 'date' },
      updatedAt: { bsonType: 'date' },
    },
  },
  indexes: [{ key: { orgId: 1 }, name: 'one_per_org', unique: true }],
});
