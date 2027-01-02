import { HttpStatus, Injectable } from "@nestjs/common";
import { hasPermission } from "@talk2tax/security";
import {
  INDIA_PAYROLL_NOT_MODELLED,
  INDIA_PAYROLL_RULE_COMPONENTS,
  INDIA_PAYROLL_RULES_VERSION,
  payrollPostingBlock,
  payrollValidationState,
} from "@talk2tax/tax-engine";
import { randomUUID } from "node:crypto";
import { AuditService } from "../audit/audit.service";
import type { OrgContext } from "../auth/decorators";
import { DocumentStoreService } from "../common/document-store.service";
import { DomainError } from "../common/errors";
import { PrismaService } from "../common/prisma.service";
import { todayIso } from "../common/dates";
import {
  payrollRuleValidations,
  type PayrollRuleValidationDoc,
} from "../db/collections/payroll-validation";

export type ValidationInput =
  | {
      action: "VALIDATED";
      validatedBy: string;
      qualification?: string | null;
      validatedOn: string;
      note: string;
    }
  | { action: "WITHDRAWN"; note: string };

/**
 * Regulatory validation of the India payroll rules (PAY-026): pay runs post only after an owner or
 * admin records that a payroll professional reviewed the current version of the rules. Demo
 * organisations (synthetic data, never real pay) are exempt.
 */
@Injectable()
export class PayrollValidationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly store: DocumentStoreService,
    private readonly audit: AuditService,
  ) {}

  private async records() {
    return this.store
      .collection(payrollRuleValidations)
      .find({ country: "IN" }, { sort: { createdAt: -1 } });
  }

  private stateOf(rows: PayrollRuleValidationDoc[]) {
    return payrollValidationState(
      rows.map((r) => ({
        action: r.action,
        rulesVersion: r.rulesVersion,
        validatedBy: r.validatedBy,
        validatedOn: r.validatedOn,
        createdAt: r.createdAt.toISOString(),
      })),
    );
  }

  async status(org: OrgContext) {
    const rows = await this.records();
    const state = this.stateOf(rows);
    const demo = !!(
      await this.prisma.organization.findUnique({
        where: { id: org.id },
        select: { isDemo: true },
      })
    )?.isDemo;
    const users = rows.length
      ? new Map(
          (
            await this.prisma.user.findMany({
              where: {
                id: { in: [...new Set(rows.map((r) => r.recordedById))] },
              },
              select: { id: true, name: true },
            })
          ).map((u) => [u.id, u.name]),
        )
      : new Map<string, string>();
    return {
      country: "IN",
      rulesVersion: INDIA_PAYROLL_RULES_VERSION,
      covers: INDIA_PAYROLL_RULE_COMPONENTS,
      notModelled: INDIA_PAYROLL_NOT_MODELLED,
      status: state.status,
      demo,
      canPost: demo || state.status === "VALIDATED",
      block: demo ? null : payrollPostingBlock(state),
      history: rows.map((r) => ({
        action: r.action,
        rulesVersion: r.rulesVersion,
        validatedBy: r.validatedBy,
        qualification: r.qualification,
        validatedOn: r.validatedOn,
        note: r.note,
        recordedBy: users.get(r.recordedById) ?? null,
        at: r.createdAt.toISOString(),
      })),
      can: { record: hasPermission(org.role, "org.manage") },
    };
  }

  /** Refuses posting until the current rules are validated (demo organisations excepted). */
  async assertMayPost(orgId: string) {
    const demo = !!(
      await this.prisma.organization.findUnique({
        where: { id: orgId },
        select: { isDemo: true },
      })
    )?.isDemo;
    if (demo) return;
    const block = payrollPostingBlock(this.stateOf(await this.records()));
    if (block)
      throw new DomainError(
        "PAYROLL_RULES_NOT_VALIDATED",
        block,
        HttpStatus.CONFLICT,
      );
  }

  async record(org: OrgContext, actor: { id: string }, input: ValidationInput) {
    if (!hasPermission(org.role, "org.manage"))
      throw new DomainError(
        "FORBIDDEN",
        "Only an owner or admin can record the validation of the payroll rules",
        HttpStatus.FORBIDDEN,
      );
    const state = this.stateOf(await this.records());
    if (input.action === "WITHDRAWN" && state.status !== "VALIDATED")
      throw new DomainError(
        "NOT_VALIDATED",
        "There is no current sign-off to withdraw",
        HttpStatus.CONFLICT,
      );
    if (input.action === "VALIDATED" && input.validatedOn > todayIso())
      throw new DomainError(
        "INVALID_DATE",
        "The review cannot be dated in the future",
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    const doc: PayrollRuleValidationDoc = {
      id: randomUUID(),
      orgId: org.id,
      country: "IN",
      action: input.action,
      rulesVersion: INDIA_PAYROLL_RULES_VERSION,
      validatedBy:
        input.action === "VALIDATED" ? input.validatedBy.trim() : null,
      qualification:
        input.action === "VALIDATED"
          ? input.qualification?.trim() || null
          : null,
      validatedOn: input.action === "VALIDATED" ? input.validatedOn : null,
      note: input.note.trim(),
      recordedById: actor.id,
      createdAt: new Date(),
    };
    await this.prisma.$transaction(async (tx) => {
      await this.store.collection(payrollRuleValidations).insertOne(doc);
      await this.audit.append(tx, {
        orgId: org.id,
        actorId: actor.id,
        action:
          input.action === "VALIDATED"
            ? "payroll.rules_validated"
            : "payroll.rules_validation_withdrawn",
        entityType: "payroll_rules",
        entityId: doc.id,
        data: {
          rulesVersion: doc.rulesVersion,
          validatedBy: doc.validatedBy,
          validatedOn: doc.validatedOn,
          note: doc.note,
        },
      });
    });
    return this.status(org);
  }
}
