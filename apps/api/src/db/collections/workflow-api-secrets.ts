import { defineCollection } from '@talk2tax/document-db';

/**
 * API secrets of automations (WFLOW-011): one per workflow, sealed with the server's key
 * (AES-256-GCM, as other integration secrets) and put into an API call's headers only when the
 * request is sent. Only the last four characters are ever shown. Removed by deleting the row.
 */
export interface WorkflowApiSecretDoc {
  id: string;
  orgId: string;
  workflowId: string;
  secretCipher: string;
  secretKeyId: string;
  /** "…abcd" */
  hint: string;
  updatedById: string;
  createdAt: Date;
  updatedAt: Date;
}

export const workflowApiSecrets = defineCollection<WorkflowApiSecretDoc>({
  name: 'workflow_api_secrets',
  scope: 'tenant',
  schema: {
    bsonType: 'object',
    required: ['orgId', 'workflowId', 'secretCipher', 'secretKeyId', 'hint', 'updatedById', 'createdAt', 'updatedAt'],
    properties: {
      workflowId: { bsonType: 'string' },
      secretCipher: { bsonType: 'string', minLength: 20 },
      secretKeyId: { bsonType: 'string', minLength: 1 },
      hint: { bsonType: 'string', maxLength: 8 },
    },
  },
  indexes: [{ key: { orgId: 1, workflowId: 1 }, name: 'one_secret_per_workflow', unique: true }],
});
