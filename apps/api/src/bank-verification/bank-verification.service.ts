import {
  HttpStatus,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  BANK_VERIFICATION_PROVIDER_NAME,
  BANK_VERIFICATION_STATUS_LABEL,
  NAME_MATCH_LABEL,
  registeredNameMatch,
  verificationStatus,
  verificationSummary,
} from "@talk2tax/accounting-engine";
import { hasPermission } from "@talk2tax/security";
import { randomUUID } from "node:crypto";
import { AuditService } from "../audit/audit.service";
import type { OrgContext } from "../auth/decorators";
import { istDate } from "../common/dates";
import { DocumentStoreService } from "../common/document-store.service";
import { DomainError } from "../common/errors";
import { PrismaService } from "../common/prisma.service";
import { AppConfig, CONFIG } from "../config";
import {
  bankAccountVerifications,
  bankVerificationSettings,
  type BankAccountVerificationDoc,
} from "../db/collections/bank-verification";
import {
  SecretBox,
  secretBoxFor,
  secretHint,
} from "../integrations/secret-box";
import {
  BankVerifyError,
  RazorpayXClient,
  type ValidationAnswer,
} from "./razorpayx-client";

type Actor = { id: string };
const PROVIDER = "RAZORPAYX" as const;

/**
 * Bank account verification (INTG-005). The organisation enters its own RazorpayX keys (sealed,
 * never returned) and the account that pays the small verification credit. Someone who edits or
 * verifies vendor bank details can then check a vendor's Indian account with the bank: the
 * provider says whether the account is active and the name the bank holds, which is compared with
 * the account holder entered. The result is evidence for the person verifying the details; it
 * never verifies them by itself. Only the last four digits of the account are stored.
 */
@Injectable()
export class BankVerificationService {
  private readonly box: SecretBox;

  constructor(
    private readonly prisma: PrismaService,
    private readonly store: DocumentStoreService,
    private readonly audit: AuditService,
    @Inject(CONFIG) private readonly config: AppConfig,
  ) {
    this.box = secretBoxFor(config);
  }

  private settingsDoc() {
    return this.store
      .collection(bankVerificationSettings)
      .findOne({ provider: PROVIDER });
  }

  private clientFor(keyId: string, keySecret: string) {
    return new RazorpayXClient(
      this.config.BANK_VERIFY_API_URL,
      { keyId, keySecret },
      this.config.BANK_VERIFY_TIMEOUT_SECONDS * 1000,
    );
  }

  // ------------------------------------------------------------------ settings

  async settings(org: OrgContext) {
    const s = await this.settingsDoc();
    return {
      provider: PROVIDER,
      providerName: BANK_VERIFICATION_PROVIDER_NAME[PROVIDER],
      configured: !!s,
      enabled: s?.enabled ?? false,
      keyId: s?.keyId ?? null,
      secretHint: s?.secretHint ?? null,
      sourceAccountHint: s ? `…${s.sourceAccount.slice(-4)}` : null,
      canManage: hasPermission(org.role, "org.manage"),
    };
  }

  async saveSettings(
    org: OrgContext,
    actor: Actor,
    input: {
      keyId: string;
      keySecret: string | null;
      sourceAccount: string | null;
      enabled: boolean;
    },
  ) {
    const before = await this.settingsDoc();
    const keySecret =
      input.keySecret?.trim() ||
      (before ? this.box.open(before.secretCipher, before.secretKeyId) : null);
    if (!keySecret)
      throw new DomainError(
        "VALIDATION_FAILED",
        "Enter the key secret",
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    const sourceAccount =
      input.sourceAccount?.replace(/[\s-]/g, "") || before?.sourceAccount;
    if (!sourceAccount)
      throw new DomainError(
        "VALIDATION_FAILED",
        "Enter your RazorpayX account number",
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    const sealed = this.box.seal(keySecret);
    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      await this.store.collection(bankVerificationSettings).updateOne(
        { provider: PROVIDER },
        {
          $set: {
            enabled: input.enabled,
            keyId: input.keyId.trim(),
            secretCipher: sealed.cipher,
            secretKeyId: sealed.keyId,
            secretHint: secretHint(keySecret),
            sourceAccount,
            updatedById: actor.id,
            updatedAt: now,
          },
          $setOnInsert: { createdAt: now },
        },
        { upsert: true },
      );
      await this.audit.append(tx, {
        orgId: org.id,
        actorId: actor.id,
        action: before
          ? "bank_verification.settings_updated"
          : "bank_verification.settings_added",
        entityType: "organization",
        entityId: org.id,
        data: {
          provider: PROVIDER,
          enabled: input.enabled,
          keyChanged: !!input.keySecret?.trim(),
        },
      });
    });
    return this.settings(org);
  }

  async removeSettings(org: OrgContext, actor: Actor) {
    const before = await this.settingsDoc();
    if (!before)
      throw new NotFoundException({
        error: "NOT_FOUND",
        message: "No verification provider is set up",
      });
    await this.prisma.$transaction(async (tx) => {
      await this.store
        .collection(bankVerificationSettings)
        .deleteOne({ provider: PROVIDER });
      await this.audit.append(tx, {
        orgId: org.id,
        actorId: actor.id,
        action: "bank_verification.settings_removed",
        entityType: "organization",
        entityId: org.id,
        data: { provider: PROVIDER },
      });
    });
    return this.settings(org);
  }

  // ------------------------------------------------------------------ checks

  private canCheck(org: OrgContext) {
    return (
      hasPermission(org.role, "contacts.manage") ||
      hasPermission(org.role, "approvals.decide")
    );
  }

  private view(
    v: BankAccountVerificationDoc,
    current: Date | null,
    names: Map<string, string>,
  ) {
    return {
      id: v.id,
      status: v.status,
      statusLabel: BANK_VERIFICATION_STATUS_LABEL[v.status],
      accountLast4: v.accountLast4,
      ifsc: v.ifsc,
      accountName: v.accountName,
      registeredName: v.registeredName,
      nameMatch: v.nameMatch,
      nameMatchLabel: v.nameMatch ? NAME_MATCH_LABEL[v.nameMatch] : null,
      nameScore: v.nameScore,
      error: v.error,
      /** Whether it checked the bank details as they stand now. */
      current: !!current && v.detailsChangedAt.getTime() === current.getTime(),
      summary: verificationSummary({
        status: v.status,
        registeredName: v.registeredName,
        nameMatch: v.nameMatch,
        provider: v.provider,
        checkedOn: istDate(v.completedAt ?? v.createdAt),
      }),
      requestedBy: names.get(v.requestedById) ?? "Former member",
      createdAt: v.createdAt.toISOString(),
      completedAt: v.completedAt?.toISOString() ?? null,
    };
  }

  private async details(org: OrgContext, contactId: string) {
    const contact = await this.prisma.contact.findFirst({
      where: { id: contactId, orgId: org.id },
      select: { id: true },
    });
    if (!contact)
      throw new NotFoundException({
        error: "NOT_FOUND",
        message: "Contact not found",
      });
    return this.prisma.vendorBankDetails.findFirst({
      where: { contactId, orgId: org.id },
    });
  }

  async list(org: OrgContext, contactId: string) {
    const d = await this.details(org, contactId);
    const rows = await this.store
      .collection(bankAccountVerifications)
      .find({ contactId }, { sort: { createdAt: -1 }, limit: 20 });
    const users = await this.prisma.user.findMany({
      where: { id: { in: [...new Set(rows.map((r) => r.requestedById))] } },
      select: { id: true, name: true },
    });
    const names = new Map(users.map((u) => [u.id, u.name]));
    const s = await this.settingsDoc();
    return {
      providerName: BANK_VERIFICATION_PROVIDER_NAME[PROVIDER],
      providerReady: !!s?.enabled,
      canCheck: this.canCheck(org) && !!d && d.kind === "DOMESTIC",
      checks: rows.map((r) => this.view(r, d?.changedAt ?? null, names)),
    };
  }

  private refused(e: unknown): string {
    if (e instanceof BankVerifyError) return e.message;
    throw e;
  }

  private async apply(
    id: string,
    answer: ValidationAnswer,
    accountName: string,
  ) {
    const status = verificationStatus(answer.status, answer.accountStatus);
    const name =
      status === "ACTIVE"
        ? registeredNameMatch(accountName, answer.registeredName)
        : null;
    const now = new Date();
    await this.store
      .collection(bankAccountVerifications)
      .updateOne(
        { id },
        {
          $set: {
            providerRef: answer.id,
            status,
            registeredName: status === "ACTIVE" ? answer.registeredName : null,
            nameMatch: name?.match ?? null,
            nameScore: name?.score ?? null,
            error: null,
            completedAt: status === "PENDING" ? null : now,
            updatedAt: now,
          },
        },
      );
  }

  /** Check the vendor's current Indian bank account with the bank. */
  async start(org: OrgContext, actor: Actor, contactId: string) {
    if (!this.canCheck(org))
      throw new DomainError(
        "FORBIDDEN",
        "Checking bank details needs contacts.manage or approvals.decide",
        HttpStatus.FORBIDDEN,
      );
    const d = await this.details(org, contactId);
    if (!d)
      throw new DomainError(
        "NO_BANK_DETAILS",
        "Add the vendor’s bank details first",
        HttpStatus.CONFLICT,
      );
    if (d.kind !== "DOMESTIC" || !d.ifsc)
      throw new DomainError(
        "NOT_SUPPORTED",
        "Only Indian accounts (with an IFSC) can be checked with the bank",
        HttpStatus.CONFLICT,
      );
    const s = await this.settingsDoc();
    if (!s || !s.enabled)
      throw new DomainError(
        "PROVIDER_NOT_SET_UP",
        `Set up ${BANK_VERIFICATION_PROVIDER_NAME[PROVIDER]} first (Settings → Connected apps → Bank account verification)`,
        HttpStatus.CONFLICT,
      );
    const keySecret = this.box.open(s.secretCipher, s.secretKeyId);
    if (!keySecret)
      throw new DomainError(
        "PROVIDER_KEY_UNREADABLE",
        "The stored key secret cannot be read with this server’s encryption key; enter it again",
        HttpStatus.CONFLICT,
      );
    const id = randomUUID();
    const now = new Date();
    const doc: Omit<BankAccountVerificationDoc, "orgId"> = {
      id,
      contactId,
      provider: PROVIDER,
      providerRef: null,
      detailsChangedAt: d.changedAt,
      accountLast4: d.accountNumber.slice(-4),
      ifsc: d.ifsc,
      accountName: d.accountName,
      status: "PENDING",
      registeredName: null,
      nameMatch: null,
      nameScore: null,
      error: null,
      requestedById: actor.id,
      createdAt: now,
      completedAt: null,
      updatedAt: now,
    };
    await this.prisma.$transaction(async (tx) => {
      await this.store
        .collection(bankAccountVerifications)
        .insertOne(doc as BankAccountVerificationDoc);
      await this.audit.append(tx, {
        orgId: org.id,
        actorId: actor.id,
        action: "vendor_bank_details.check_requested",
        entityType: "contact",
        entityId: contactId,
        data: {
          provider: PROVIDER,
          account: `…${doc.accountLast4}`,
          ifsc: d.ifsc,
        },
      });
    });
    const client = this.clientFor(s.keyId, keySecret);
    try {
      let answer = await client.validate({
        sourceAccount: s.sourceAccount,
        name: d.accountName,
        ifsc: d.ifsc,
        accountNumber: d.accountNumber,
        reference: id,
      });
      // The bank usually answers within seconds: read it back once straight away.
      if (verificationStatus(answer.status, answer.accountStatus) === "PENDING")
        answer = await client.get(answer.id);
      await this.apply(id, answer, d.accountName);
    } catch (e) {
      const message = this.refused(e);
      await this.store
        .collection(bankAccountVerifications)
        .updateOne(
          { id },
          {
            $set: {
              status: "FAILED",
              error: message,
              completedAt: new Date(),
              updatedAt: new Date(),
            },
          },
        );
    }
    await this.recordResult(org, actor, contactId, id);
    return this.list(org, contactId);
  }

  /** Ask the provider again for a check still waiting for the bank. */
  async refresh(org: OrgContext, actor: Actor, contactId: string, id: string) {
    if (!this.canCheck(org))
      throw new DomainError(
        "FORBIDDEN",
        "Checking bank details needs contacts.manage or approvals.decide",
        HttpStatus.FORBIDDEN,
      );
    const v = await this.store
      .collection(bankAccountVerifications)
      .findOne({ id, contactId });
    if (!v)
      throw new NotFoundException({
        error: "NOT_FOUND",
        message: "Check not found",
      });
    if (v.status !== "PENDING" || !v.providerRef)
      throw new DomainError(
        "NOT_WAITING",
        "This check is not waiting for the bank",
        HttpStatus.CONFLICT,
      );
    const s = await this.settingsDoc();
    const keySecret = s ? this.box.open(s.secretCipher, s.secretKeyId) : null;
    if (!s || !keySecret)
      throw new DomainError(
        "PROVIDER_NOT_SET_UP",
        `Set up ${BANK_VERIFICATION_PROVIDER_NAME[PROVIDER]} first`,
        HttpStatus.CONFLICT,
      );
    try {
      await this.apply(
        id,
        await this.clientFor(s.keyId, keySecret).get(v.providerRef),
        v.accountName,
      );
    } catch (e) {
      throw new DomainError(
        "PROVIDER_REFUSED",
        this.refused(e),
        HttpStatus.BAD_GATEWAY,
      );
    }
    await this.recordResult(org, actor, contactId, id);
    return this.list(org, contactId);
  }

  private async recordResult(
    org: OrgContext,
    actor: Actor,
    contactId: string,
    id: string,
  ) {
    const v = await this.store
      .collection(bankAccountVerifications)
      .findOne({ id });
    if (!v || v.status === "PENDING") return;
    await this.prisma.$transaction(async (tx) => {
      await this.audit.append(tx, {
        orgId: org.id,
        actorId: actor.id,
        action: "vendor_bank_details.checked",
        entityType: "contact",
        entityId: contactId,
        data: {
          provider: PROVIDER,
          status: v.status,
          nameMatch: v.nameMatch,
          account: `…${v.accountLast4}`,
        },
      });
    });
  }
}
