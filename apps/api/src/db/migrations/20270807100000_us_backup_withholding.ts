import { defineMigration, ensureCollection } from '@talk2tax/document-db';
import { usBackupWithholdings, usVendorTaxProfiles } from '../collections/us-sales-tax';

/** US backup withholding (TAX-037): the withholdings, and the IRS notice date on vendors' W-9 details. */
export default defineMigration({
  id: '20270807100000_us_backup_withholding',
  async up(db) {
    await ensureCollection(db, usVendorTaxProfiles);
    await ensureCollection(db, usBackupWithholdings);
  },
});
