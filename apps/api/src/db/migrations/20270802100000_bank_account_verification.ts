import { defineMigration, ensureCollection } from "@talk2tax/document-db";
import {
  bankAccountVerifications,
  bankVerificationSettings,
} from "../collections/bank-verification";

/** Bank account verification provider settings and checks (INTG-005). */
export default defineMigration({
  id: "20270802100000_bank_account_verification",
  async up(db) {
    await ensureCollection(db, bankVerificationSettings);
    await ensureCollection(db, bankAccountVerifications);
  },
});
