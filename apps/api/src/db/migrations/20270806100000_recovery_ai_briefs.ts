import { defineMigration, ensureCollection } from '@talk2tax/document-db';
import { recoveryAiBriefs } from '../collections/recovery-briefs';

/** Written recovery briefs (RECOV-001). */
export default defineMigration({
  id: '20270806100000_recovery_ai_briefs',
  async up(db) {
    await ensureCollection(db, recoveryAiBriefs);
  },
});
