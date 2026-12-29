import { HttpStatus, Injectable, NotFoundException } from "@nestjs/common";
import {
  indiaState,
  PT_BUILT_IN_STATES,
  ptScheduleFor,
  ptScheduleIssues,
  type PtScheduleInput,
} from "@talk2tax/tax-engine";
import { AuditService } from "../audit/audit.service";
import { DocumentStoreService } from "../common/document-store.service";
import { DomainError } from "../common/errors";
import { PrismaService } from "../common/prisma.service";
import {
  ptSchedules,
  type PtScheduleDoc,
} from "../db/collections/pt-schedules";

/**
 * Professional tax for states that are not built in (PAY-025): the organisation enters each
 * state's slabs with their source, from a month onwards, and pay runs deduct them for employees
 * working in that state.
 */
@Injectable()
export class PtSchedulesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly store: DocumentStoreService,
    private readonly audit: AuditService,
  ) {}

  async list(orgId: string) {
    const rows = await this.store
      .collection(ptSchedules)
      .find({}, { sort: { stateCode: 1, effectiveFrom: -1 } });
    const employees = await this.prisma.employee.findMany({
      where: { orgId, dateOfLeaving: null },
      select: { workStateCode: true },
    });
    const active = rows.filter((r) => r.status === "ACTIVE");
    const today = new Date().toISOString().slice(0, 7);
    // States employees work in that have no professional tax yet.
    const states = [
      ...new Set(
        employees.map((e) => e.workStateCode).filter((s): s is string => !!s),
      ),
    ].sort();
    const uncovered = states
      .filter(
        (s) =>
          !(PT_BUILT_IN_STATES as readonly string[]).includes(s) &&
          !ptScheduleFor(active, s, today),
      )
      .map((s) => ({
        stateCode: s,
        state: indiaState(s)?.name ?? s,
        employees: employees.filter((e) => e.workStateCode === s).length,
      }));
    return {
      builtIn: PT_BUILT_IN_STATES.map((s) => ({
        stateCode: s,
        state: indiaState(s)?.name ?? s,
      })),
      schedules: rows.map((r) => this.serialize(r)),
      uncovered,
    };
  }

  async create(orgId: string, actor: { id: string }, input: PtScheduleInput) {
    const clean: PtScheduleInput = {
      ...input,
      source: input.source.trim(),
      slabs: { GENERAL: input.slabs.GENERAL, WOMAN: input.slabs.WOMAN ?? [] },
    };
    const issues = ptScheduleIssues(clean);
    if (issues.length)
      throw new DomainError(
        "INVALID_PT_SCHEDULE",
        issues[0]!,
        HttpStatus.UNPROCESSABLE_ENTITY,
        { issues },
      );
    const clash = await this.store
      .collection(ptSchedules)
      .find({
        stateCode: clean.stateCode,
        effectiveFrom: clean.effectiveFrom,
        status: "ACTIVE",
      });
    if (clash.length)
      throw new DomainError(
        "PT_SCHEDULE_EXISTS",
        `A schedule for ${indiaState(clean.stateCode)?.name} from ${clean.effectiveFrom} already exists; withdraw it first`,
        HttpStatus.CONFLICT,
      );
    return this.prisma.$transaction(async (tx) => {
      const doc = await this.store.collection(ptSchedules).insertOne({
        stateCode: clean.stateCode,
        effectiveFrom: clean.effectiveFrom,
        slabs: clean.slabs,
        source: clean.source,
        status: "ACTIVE",
        withdrawnReason: null,
        createdById: actor.id,
        createdAt: new Date(),
        updatedAt: new Date(),
      } as never);
      await this.audit.append(tx, {
        orgId,
        actorId: actor.id,
        action: "payroll.pt_schedule_added",
        entityType: "pt_schedule",
        entityId: doc.id as string,
        data: {
          stateCode: clean.stateCode,
          effectiveFrom: clean.effectiveFrom,
          slabs: clean.slabs,
          source: clean.source,
        },
      });
      return this.serialize(doc as unknown as PtScheduleDoc);
    });
  }

  async withdraw(
    orgId: string,
    actor: { id: string },
    id: string,
    reason: string,
  ) {
    const row = await this.store.collection(ptSchedules).findById(id);
    if (!row)
      throw new NotFoundException({
        error: "NOT_FOUND",
        message: "Schedule not found",
      });
    if (row.status === "WITHDRAWN")
      throw new DomainError(
        "ALREADY_WITHDRAWN",
        "The schedule is already withdrawn",
        HttpStatus.CONFLICT,
      );
    return this.prisma.$transaction(async (tx) => {
      await this.store
        .collection(ptSchedules)
        .updateOne(
          { id },
          {
            $set: {
              status: "WITHDRAWN",
              withdrawnReason: reason.trim(),
              updatedAt: new Date(),
            },
          },
        );
      await this.audit.append(tx, {
        orgId,
        actorId: actor.id,
        action: "payroll.pt_schedule_withdrawn",
        entityType: "pt_schedule",
        entityId: id,
        data: {
          stateCode: row.stateCode,
          effectiveFrom: row.effectiveFrom,
          reason: reason.trim(),
        },
      });
      return this.serialize({
        ...row,
        status: "WITHDRAWN",
        withdrawnReason: reason.trim(),
      });
    });
  }

  /** The schedule a payslip uses for a state and month, or null. */
  async forPayslip(
    stateCode: string | null,
    period: string,
  ): Promise<PtScheduleInput | null> {
    if (
      !stateCode ||
      (PT_BUILT_IN_STATES as readonly string[]).includes(stateCode)
    )
      return null;
    const rows = await this.store
      .collection(ptSchedules)
      .find({ stateCode, status: "ACTIVE" });
    const s = ptScheduleFor(rows, stateCode, period);
    return s
      ? {
          stateCode: s.stateCode,
          effectiveFrom: s.effectiveFrom,
          slabs: s.slabs,
          source: s.source,
        }
      : null;
  }

  private serialize(r: PtScheduleDoc) {
    return {
      id: r.id,
      stateCode: r.stateCode,
      state: indiaState(r.stateCode)?.name ?? r.stateCode,
      effectiveFrom: r.effectiveFrom,
      slabs: r.slabs,
      source: r.source,
      status: r.status,
      withdrawnReason: r.withdrawnReason,
      createdAt: r.createdAt,
    };
  }
}
