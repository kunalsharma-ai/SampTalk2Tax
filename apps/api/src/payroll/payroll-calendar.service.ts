import { HttpStatus, Injectable } from "@nestjs/common";
import {
  DEFAULT_PAY_CALENDAR,
  payCalendarIssues,
  payrollCalendar,
  type PayCalendarSettings,
} from "@talk2tax/accounting-engine";
import { payrollDueDates } from "@talk2tax/tax-engine";
import { AuditService } from "../audit/audit.service";
import { fromDbDate, todayIso } from "../common/dates";
import { DocumentStoreService } from "../common/document-store.service";
import { DomainError } from "../common/errors";
import { PrismaService } from "../common/prisma.service";
import {
  payrollPolicies,
  payrollRunRecords,
} from "../db/collections/payroll-controls";

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

/** Payroll calendars (PAY-004): pay day, inputs cut-off and approval dates per month, with each month's run and statutory dues. */
@Injectable()
export class PayrollCalendarService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly store: DocumentStoreService,
    private readonly audit: AuditService,
  ) {}

  async settings(): Promise<PayCalendarSettings> {
    const p = await this.store.collection(payrollPolicies).findOne({});
    return (
      (p?.calendar as PayCalendarSettings | undefined) ?? {
        ...DEFAULT_PAY_CALENDAR,
      }
    );
  }

  async saveSettings(
    orgId: string,
    actor: { id: string },
    input: PayCalendarSettings,
  ) {
    const s: PayCalendarSettings = {
      ...input,
      weekend: [...new Set(input.weekend)].sort(),
    };
    const issues = payCalendarIssues(s);
    if (issues.length)
      throw new DomainError(
        "INVALID_CALENDAR",
        issues.join("; "),
        HttpStatus.UNPROCESSABLE_ENTITY,
        { issues },
      );
    await this.prisma.$transaction(async (tx) => {
      const c = this.store.collection(payrollPolicies);
      const cur = await c.findOne({});
      if (cur)
        await c.updateOne(
          { id: cur.id },
          {
            $set: { calendar: s, updatedById: actor.id, updatedAt: new Date() },
          },
        );
      else
        await c.insertOne({
          requireApproval: false,
          netChangeThresholdPercent: "25",
          calendar: s,
          updatedById: actor.id,
          updatedAt: new Date(),
        } as never);
      await this.audit.append(tx, {
        orgId,
        actorId: actor.id,
        action: "payroll.calendar_changed",
        entityType: "payroll_policy",
        entityId: orgId,
        data: { ...s },
      });
    });
    return this.settings();
  }

  /** The calendar for some months, with where each month's pay run and statutory payments stand. */
  async calendar(orgId: string, from: string, months: number) {
    if (!MONTH.test(from))
      throw new DomainError(
        "INVALID_PERIOD",
        "Expected a month like 2027-04",
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    if (!Number.isInteger(months) || months < 1 || months > 24)
      throw new DomainError(
        "INVALID_HORIZON",
        "Show 1 to 24 months",
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    const settings = await this.settings();
    const rows = payrollCalendar(from, months, settings);
    const runs = await this.prisma.payRun.findMany({
      where: {
        orgId,
        period: { in: rows.map((r) => r.period) },
        status: { not: "VOID" },
      },
      include: {
        remittances: {
          where: { status: "POSTED" },
          select: { liability: true, date: true },
        },
      },
    });
    const records = runs.length
      ? await this.store
          .collection(payrollRunRecords)
          .find({ payRunId: { $in: runs.map((r) => r.id) } })
      : [];
    const today = todayIso();
    return {
      settings,
      today,
      months: rows.map((r) => {
        const run = runs.find((x) => x.period === r.period) ?? null;
        const due = payrollDueDates(r.period);
        const paid = (l: string) =>
          run?.remittances.find((x) => x.liability === l) ?? null;
        const approved = !!records.find((x) => x.payRunId === run?.id)
          ?.approvals?.length;
        const salaryPaid = paid("NET_PAY");
        // What needs doing next for the month.
        const next = !run
          ? today > r.inputsCutoff
            ? "CREATE_RUN_LATE"
            : "CREATE_RUN"
          : run.status === "DRAFT"
            ? today > r.approveBy
              ? "POST_LATE"
              : "POST"
            : !salaryPaid
              ? today > r.payDate
                ? "PAY_LATE"
                : "PAY"
              : "DONE";
        return {
          ...r,
          run: run
            ? {
                id: run.id,
                number: run.number,
                status: run.status,
                payDate: fromDbDate(run.payDate),
                approved,
              }
            : null,
          salariesPaidOn: salaryPaid ? fromDbDate(salaryPaid.date) : null,
          next,
          statutory: (["PF", "ESI", "TDS", "PT"] as const).map((l) => ({
            liability: l,
            dueDate: due[l],
            paidOn: paid(l) ? fromDbDate(paid(l)!.date) : null,
          })),
        };
      }),
    };
  }
}
