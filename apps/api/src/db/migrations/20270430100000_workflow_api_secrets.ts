import { defineMigration, ensureCollection } from '@talk2tax/document-db';
import { workflowApiSecrets } from '../collections/workflow-api-secrets';

/** API secrets of automations (WFLOW-011). */
export default defineMigration({
  id: '20270430100000_workflow_api_secrets',
  async up(db) {
    await ensureCollection(db, workflowApiSecrets);
  },
});
