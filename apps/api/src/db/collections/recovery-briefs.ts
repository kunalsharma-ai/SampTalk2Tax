import { defineCollection, GuardViolation } from '@talk2tax/document-db';

/**
 * Written recovery briefs (RECOV-001): a summary, next steps and risks written by the AI from a
 * recovery plan's own figures, actions and remaining options. Parts that quoted numbers not in the
 * plan are left out and named in `issues`. `fingerprint` records the actions as they were, so the
 * page can say when the plan has changed since. Kept as written.
 */
export interface RecoveryAiBriefDoc {
  id: string;
  orgId: string;
  planId: string;
  fingerprint: string;
  summary: string;
  steps: { text: string; actionId: string | null; optionKey: string | null }[];
  risks: string[];
  issues: string[];
  model: string;
  promptVersion: string;
  createdById: string;
  createdAt: Date;
}

export const recoveryAiBriefs = defineCollection<RecoveryAiBriefDoc>({
  name: 'recovery_ai_briefs',
  scope: 'tenant',
  schema: {
    bsonType: 'object',
    required: ['orgId', 'planId', 'fingerprint', 'summary', 'steps', 'risks', 'issues', 'model', 'promptVersion', 'createdById', 'createdAt'],
    properties: {
      planId: { bsonType: 'string' },
      fingerprint: { bsonType: 'string', maxLength: 16 },
      summary: { bsonType: 'string', maxLength: 2000 },
      steps: { bsonType: 'array', maxItems: 6 },
      risks: { bsonType: 'array', maxItems: 6 },
      issues: { bsonType: 'array' },
      model: { bsonType: 'string', maxLength: 120 },
      promptVersion: { bsonType: 'string', maxLength: 40 },
      createdAt: { bsonType: 'date' },
    },
  },
  indexes: [{ key: { orgId: 1, planId: 1, createdAt: -1 }, name: 'org_plan_created' }],
  guards: {
    afterUpdate() {
      throw new GuardViolation('Recovery briefs are kept as written');
    },
  },
});
