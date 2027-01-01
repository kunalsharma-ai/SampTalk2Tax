import { defineCollection } from "@talk2tax/document-db";

/**
 * Bank account verification provider settings (INTG-005): one per organisation and provider. The
 * key secret is sealed with the integrations key (SecretBox) and never returned; only its last
 * characters are shown. `sourceAccount` is the organisation's own provider account that pays the
 * small verification credit.
 */
export interface BankVerificationSettingsDoc {
  id: string;
  orgId: string;
  provider: "RAZORPAYX";
  enabled: boolean;
  keyId: string;
  secretCipher: string;
  secretKeyId: string;
  secretHint: string;
  sourceAccount: string;
  updatedById: string;
  createdAt: Date;
  updatedAt: Date;
}

export const bankVerificationSettings =
  defineCollection<BankVerificationSettingsDoc>({
    name: "bank_verification_settings",
    scope: "tenant",
    schema: {
      bsonType: "object",
      required: [
        "orgId",
        "provider",
        "enabled",
        "keyId",
        "secretCipher",
        "secretKeyId",
        "secretHint",
        "sourceAccount",
        "updatedById",
        "createdAt",
        "updatedAt",
      ],
      properties: {
        provider: { enum: ["RAZORPAYX"] },
        enabled: { bsonType: "bool" },
        keyId: { bsonType: "string", maxLength: 100 },
        secretCipher: { bsonType: "string", maxLength: 2000 },
        secretKeyId: { bsonType: "string", maxLength: 64 },
        secretHint: { bsonType: "string", maxLength: 20 },
        sourceAccount: { bsonType: "string", maxLength: 40 },
        updatedById: { bsonType: "string", maxLength: 64 },
        createdAt: { bsonType: "date" },
        updatedAt: { bsonType: "date" },
      },
    },
    indexes: [
      {
        key: { orgId: 1, provider: 1 },
        name: "one_per_provider",
        unique: true,
      },
    ],
  });

/**
 * One check of a vendor's bank account with the bank. Only the last four digits of the account
 * are kept. `detailsChangedAt` ties the check to the version of the bank details it checked, so a
 * later change makes it history.
 */
export interface BankAccountVerificationDoc {
  id: string;
  orgId: string;
  contactId: string;
  provider: "RAZORPAYX";
  providerRef: string | null;
  detailsChangedAt: Date;
  accountLast4: string;
  ifsc: string;
  accountName: string;
  status: "PENDING" | "ACTIVE" | "INVALID" | "FAILED";
  registeredName: string | null;
  nameMatch: "MATCH" | "PARTIAL" | "MISMATCH" | null;
  nameScore: number | null;
  error: string | null;
  requestedById: string;
  createdAt: Date;
  completedAt: Date | null;
  updatedAt: Date;
}

export const bankAccountVerifications =
  defineCollection<BankAccountVerificationDoc>({
    name: "bank_account_verifications",
    scope: "tenant",
    schema: {
      bsonType: "object",
      required: [
        "orgId",
        "contactId",
        "provider",
        "providerRef",
        "detailsChangedAt",
        "accountLast4",
        "ifsc",
        "accountName",
        "status",
        "registeredName",
        "nameMatch",
        "nameScore",
        "error",
        "requestedById",
        "createdAt",
        "completedAt",
        "updatedAt",
      ],
      properties: {
        contactId: { bsonType: "string", maxLength: 64 },
        provider: { enum: ["RAZORPAYX"] },
        providerRef: { bsonType: ["string", "null"], maxLength: 100 },
        detailsChangedAt: { bsonType: "date" },
        accountLast4: { bsonType: "string", pattern: "^[0-9A-Z]{1,4}$" },
        ifsc: { bsonType: "string", pattern: "^[A-Z]{4}0[A-Z0-9]{6}$" },
        accountName: { bsonType: "string", maxLength: 200 },
        status: { enum: ["PENDING", "ACTIVE", "INVALID", "FAILED"] },
        registeredName: { bsonType: ["string", "null"], maxLength: 200 },
        nameMatch: { enum: ["MATCH", "PARTIAL", "MISMATCH", null] },
        nameScore: { bsonType: ["int", "null"], minimum: 0, maximum: 100 },
        error: { bsonType: ["string", "null"], maxLength: 500 },
        requestedById: { bsonType: "string", maxLength: 64 },
        createdAt: { bsonType: "date" },
        completedAt: { bsonType: ["date", "null"] },
        updatedAt: { bsonType: "date" },
      },
    },
    indexes: [
      { key: { orgId: 1, contactId: 1, createdAt: -1 }, name: "by_contact" },
    ],
  });
