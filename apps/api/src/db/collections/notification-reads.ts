import { defineCollection } from '@talk2tax/document-db';

/** When a person last opened the notification center in an organisation (DS-019). One per person. */
export interface NotificationReadDoc {
  id: string;
  orgId: string;
  userId: string;
  seenAt: Date;
  updatedAt: Date;
}

export const notificationReads = defineCollection<NotificationReadDoc>({
  name: 'notification_reads',
  scope: 'tenant',
  schema: {
    bsonType: 'object',
    required: ['orgId', 'userId', 'seenAt', 'updatedAt'],
    properties: {
      userId: { bsonType: 'string' },
      seenAt: { bsonType: 'date' },
      updatedAt: { bsonType: 'date' },
    },
  },
  indexes: [{ key: { orgId: 1, userId: 1 }, name: 'org_user', unique: true }],
});
