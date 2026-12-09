import { defineMigration, ensureCollection } from '@talk2tax/document-db';
import { cisDeductions, cisReturns, cisSettings, cisSubcontractors } from '../collections/cis';

/** UK Construction Industry Scheme (TAX-037): settings, subcontractors, deductions and filed returns. */
export default defineMigration({
  id: '20270324100000_cis',
  async up(db) {
    await ensureCollection(db, cisSettings);
    await ensureCollection(db, cisSubcontractors);
    await ensureCollection(db, cisDeductions);
    await ensureCollection(db, cisReturns);
  },
});
