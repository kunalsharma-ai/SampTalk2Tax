import type { DocumentStoreService } from "../common/document-store.service";
import { runAsSystem } from "../common/tenant-context";
import {
  entityCoverage,
  type EntityCoverageDoc,
} from "../db/collections/entity-coverage";

/** The organisation whose subscription covers this one (SUBS-021), if any. */
export function coverOf(
  store: Pick<DocumentStoreService, "collection">,
  orgId: string,
): Promise<EntityCoverageDoc | null> {
  return runAsSystem(() => store.collection(entityCoverage).findOne({ orgId }));
}
