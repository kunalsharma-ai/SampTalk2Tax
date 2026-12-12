import { defineMigration, ensureCollection } from "@talk2tax/document-db";
import {
  integrationConnections,
  integrationLinks,
  integrationSyncRuns,
} from "../collections/integration-platform";

/** The integration platform (INTG-001, INTG-038 to INTG-049): connections, sync runs and record links. */
export default defineMigration({
  id: "20270410100000_integration_platform",
  async up(db) {
    await ensureCollection(db, integrationConnections);
    await ensureCollection(db, integrationSyncRuns);
    await ensureCollection(db, integrationLinks);
  },
});
