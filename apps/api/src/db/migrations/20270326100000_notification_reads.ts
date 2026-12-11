import { defineMigration, ensureCollection } from '@talk2tax/document-db';
import { notificationReads } from '../collections/notification-reads';

/** When each person last opened the notification center (DS-019). */
export default defineMigration({
  id: '20270326100000_notification_reads',
  async up(db) {
    await ensureCollection(db, notificationReads);
  },
});
