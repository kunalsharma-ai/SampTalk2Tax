import { defineMigration, ensureCollection } from '@talk2tax/document-db';
import { bankConnections, bankProviderSettings } from '../collections/bank-providers';

/** Banking data providers (UX-013): the provider settings and the banks connected through them. */
export default defineMigration({
  id: '20270325100000_bank_providers',
  async up(db) {
    await ensureCollection(db, bankProviderSettings);
    await ensureCollection(db, bankConnections);
  },
});
