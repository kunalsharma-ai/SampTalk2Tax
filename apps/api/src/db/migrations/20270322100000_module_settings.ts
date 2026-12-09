import { defineMigration, ensureCollection } from '@talk2tax/document-db';
import { moduleSettings } from '../collections/module-settings';

/** Modules an organisation uses (NAV-048): the menu groups it has turned off. */
export default defineMigration({
  id: '20270322100000_module_settings',
  async up(db) {
    await ensureCollection(db, moduleSettings);
  },
});
