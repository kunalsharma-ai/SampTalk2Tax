import { defineMigration, ensureCollection } from '@talk2tax/document-db';
import { customerReplies, reminderSequences, sequenceReminders } from '../collections/reminder-sequences';

/** Reminder sequences (AR-024): the stages, the reminders sent and the customers' replies. */
export default defineMigration({
  id: '20270323100000_reminder_sequences',
  async up(db) {
    await ensureCollection(db, reminderSequences);
    await ensureCollection(db, sequenceReminders);
    await ensureCollection(db, customerReplies);
  },
});
