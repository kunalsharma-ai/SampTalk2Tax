import { defineMigration, ensureCollection } from "@talk2tax/document-db";
import { vaultDocuments } from "../collections/document-vault";
import { attachments } from "../collections/sales";

/** The document vault (DOC-001); attachments may now belong to a vault document (VAULT_DOCUMENT). */
export default defineMigration({
  id: "20270411100000_document_vault",
  async up(db) {
    await ensureCollection(db, vaultDocuments);
    await ensureCollection(db, attachments);
  },
});
