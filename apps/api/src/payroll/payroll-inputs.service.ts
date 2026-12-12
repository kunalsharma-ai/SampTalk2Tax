import { HttpStatus, Injectable, NotFoundException } from "@nestjs/common";
import {
  D,
  PAY_INPUT_LABEL,
  parseAttendanceCsv,
  predictOvertime,
  resolvePayInput,
  type PayInputKind,
} from "@talk2tax/accounting-engine";
import type { OneOffInput } from "@talk2tax/tax-engine";
import { AuditService } from "../audit/audit.service";
import { fromDbDate } from "../common/dates";
import { DocumentStoreService } from "../common/document-store.service";
import { DomainError } from "../common/errors";
import { PrismaService } from "../common/prisma.service";
import {
  attendanceRecords,
  payrollInputs,
  type PayrollInputDoc,
} from "../db/collections/payroll-inputs";
import { PayrollControlsService } from "./payroll-controls.service";

export interface PayInputBody {
  employeeId: string;
  period: string;
  kind: PayInputKind;
  description: string;
  hours?: string | null;
  rate?: string | null;
  base?: string | null;
  amount?: string | null;
  countsAsWages?: boolean;
}

/** By default only arrears of salary count as wages for PF and ESI; payroll professionals should review per establishment. */
const DEFAULT_WAGES: Record<PayInputKind, boolean> = {
  COMMISSION: false,
  OVERTIME: false,
  INCENTIVE: false,
  ARREARS: true,
};
const periodStart = (p: string) => `${p}-01`;

/**
 * Variable pay (PAY-008 commissions, PAY-010 overtime, incentives, arrears) and attendance
 * (PAY-012). Each line is added to that month's payslip as a one-off earning, and unpaid absence
 * from attendance counts as loss of pay. A month whose pay run is posted cannot change.
 */
@Injectable()
export class PayrollInputsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly store: DocumentStoreService,
    private readonly audit: AuditService,
    private readonly controls: PayrollControlsService,
  ) {}

  private async assertOpen(orgId: string, period: string) {
    const posted = await this.prisma.payRun.findFirst({
      where: { orgId, period, status: "POSTED" },
    });
    if (posted)
      throw new DomainError(
        "PERIOD_POSTED",
        `${posted.number} for ${period} is posted; void it first to change its pay`,
        HttpStatus.CONFLICT,
      );
  }

  /** The month's wages from the salary in force (wage components only), for the overtime rate. */
  private async monthlyWages(
    orgId: string,
    employeeId: string,
    period: string,
  ) {
    const e = await this.prisma.employee.findFirst({
      where: { orgId, id: employeeId },
      include: {
        structures: {
          include: { components: true },
          orderBy: { effectiveFrom: "asc" },
        },
      },
    });
    if (!e)
      throw new NotFoundException({
        error: "NOT_FOUND",
        message: "Employee not found",
      });
    const s = [...e.structures]
      .reverse()
      .find((x) => fromDbDate(x.effectiveFrom) <= periodStart(period));
    if (!s)
      throw new DomainError(
        "NO_SALARY",
        `${e.name} has no salary in ${period}`,
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    return {
      employee: e,
      wages: s.components
        .filter((c) => c.kind === "WAGES")
        .reduce((a, c) => a.plus(c.monthlyAmount.toString()), new D(0)),
    };
  }

  async list(orgId: string, period: string) {
    const [inputs, attendance, employees, run] = await Promise.all([
      this.store.collection(payrollInputs).find({ period }),
      this.store.collection(attendanceRecords).find({ period }),
      this.prisma.employee.findMany({
        where: { orgId },
        select: { id: true, code: true, name: true },
        orderBy: { code: "asc" },
      }),
      this.prisma.payRun.findFirst({
        where: { orgId, period, status: { not: "VOID" } },
        select: { id: true, number: true, status: true },
      }),
    ]);
    const emp = new Map(employees.map((e) => [e.id, e]));
    const total = inputs.reduce((a, x) => a.plus(x.amount), new D(0));
    return {
      period,
      run,
      total: total.toFixed(2),
      employees,
      inputs: inputs
        .sort(
          (a, b) =>
            (emp.get(a.employeeId)?.code ?? "").localeCompare(
              emp.get(b.employeeId)?.code ?? "",
            ) || a.createdAt.getTime() - b.createdAt.getTime(),
        )
        .map((x) => ({
          ...this.view(x),
          employee: emp.get(x.employeeId) ?? null,
        })),
      attendance: attendance.map((a) => ({
        employeeId: a.employeeId,
        employee: emp.get(a.employeeId) ?? null,
        daysPresent: a.daysPresent,
        unpaidAbsenceDays: a.unpaidAbsenceDays,
        overtimeHours: a.overtimeHours,
        fileName: a.fileName,
        importedAt: a.importedAt,
      })),
    };
  }

  private view(x: PayrollInputDoc) {
    return {
      id: x.id,
      employeeId: x.employeeId,
      period: x.period,
      kind: x.kind,
      label: PAY_INPUT_LABEL[x.kind],
      description: x.description,
      hours: x.hours,
      rate: x.rate,
      base: x.base,
      amount: x.amount,
      countsAsWages: x.countsAsWages,
      source: x.source,
      createdAt: x.createdAt,
    };
  }

  async create(orgId: string, actor: { id: string }, body: PayInputBody) {
    await this.assertOpen(orgId, body.period);
    const { employee, wages } = await this.monthlyWages(
      orgId,
      body.employeeId,
      body.period,
    );
    const policy = await this.controls.policy();
    const r = resolvePayInput(body, {
      monthlyWages: wages.toFixed(2),
      rules: policy.overtime,
    });
    if (r.issues.length)
      throw new DomainError(
        "INVALID_PAY_INPUT",
        r.issues.join("; "),
        HttpStatus.UNPROCESSABLE_ENTITY,
        { issues: r.issues },
      );
    const doc = {
      employeeId: employee.id,
      period: body.period,
      kind: body.kind,
      description: body.description.trim(),
      hours: body.kind === "OVERTIME" ? new D(body.hours!).toFixed() : null,
      rate: r.rate ? r.rate.toFixed(2) : null,
      base:
        body.kind === "COMMISSION" && body.base
          ? new D(body.base).toFixed(2)
          : null,
      amount: r.amount!.toFixed(2),
      countsAsWages: body.countsAsWages ?? DEFAULT_WAGES[body.kind],
      source: "MANUAL" as const,
      createdById: actor.id,
      createdAt: new Date(),
    };
    const saved = await this.prisma.$transaction(async (tx) => {
      const x = await this.store
        .collection(payrollInputs)
        .insertOne(doc as never);
      await this.audit.append(tx, {
        orgId,
        actorId: actor.id,
        action: "payroll.input_added",
        entityType: "employee",
        entityId: employee.id,
        data: {
          period: doc.period,
          kind: doc.kind,
          description: doc.description,
          amount: doc.amount,
        },
      });
      return x as unknown as PayrollInputDoc;
    });
    return this.view(saved);
  }

  async remove(orgId: string, actor: { id: string }, id: string) {
    const x = await this.store.collection(payrollInputs).findById(id);
    if (!x)
      throw new NotFoundException({
        error: "NOT_FOUND",
        message: "Pay input not found",
      });
    await this.assertOpen(orgId, x.period);
    await this.prisma.$transaction(async (tx) => {
      await this.store.collection(payrollInputs).deleteMany({ id });
      await this.audit.append(tx, {
        orgId,
        actorId: actor.id,
        action: "payroll.input_removed",
        entityType: "employee",
        entityId: x.employeeId,
        data: {
          period: x.period,
          kind: x.kind,
          description: x.description,
          amount: x.amount,
        },
      });
    });
    return { removed: true, employeeId: x.employeeId, period: x.period };
  }

  /**
   * Attendance for a month from a CSV export (PAY-012): days present, unpaid absence (loss of
   * pay) and overtime hours, which becomes an overtime line at the overtime rate. A new import
   * for the month replaces that employee's earlier attendance and attendance overtime.
   */
  async importAttendance(
    orgId: string,
    actor: { id: string },
    input: { period: string; csv: string; fileName?: string | null },
  ) {
    await this.assertOpen(orgId, input.period);
    const parsed = parseAttendanceCsv(input.csv);
    const employees = await this.prisma.employee.findMany({
      where: { orgId },
      select: { id: true, code: true, name: true },
    });
    const byCode = new Map(employees.map((e) => [e.code.toUpperCase(), e]));
    const issues = [...parsed.issues];
    const rows = parsed.rows.filter((r) => {
      if (byCode.has(r.code)) return true;
      issues.push(`Line ${r.line}: no employee with code ${r.code}`);
      return false;
    });
    if (!rows.length)
      throw new DomainError(
        "INVALID_ATTENDANCE",
        issues.join("; ") || "No attendance rows",
        HttpStatus.UNPROCESSABLE_ENTITY,
        { issues },
      );
    const policy = await this.controls.policy();
    const prepared: {
      employeeId: string;
      row: (typeof rows)[number];
      overtime: { rate: string; amount: string } | null;
    }[] = [];
    for (const row of rows) {
      const e = byCode.get(row.code)!;
      let overtime: { rate: string; amount: string } | null = null;
      if (new D(row.overtimeHours).gt(0)) {
        const { wages } = await this.monthlyWages(
          orgId,
          e.id,
          input.period,
        ).catch(() => ({ wages: null }));
        if (!wages) {
          issues.push(
            `Line ${row.line}: ${e.name} has no salary in ${input.period}, so overtime was not added`,
          );
        } else {
          const r = resolvePayInput(
            {
              kind: "OVERTIME",
              description: "From attendance",
              hours: row.overtimeHours,
            },
            { monthlyWages: wages.toFixed(2), rules: policy.overtime },
          );
          overtime = { rate: r.rate!.toFixed(2), amount: r.amount!.toFixed(2) };
        }
      }
      prepared.push({ employeeId: e.id, row, overtime });
    }
    await this.prisma.$transaction(async (tx) => {
      const att = this.store.collection(attendanceRecords);
      const inp = this.store.collection(payrollInputs);
      for (const p of prepared) {
        await att.deleteMany({
          employeeId: p.employeeId,
          period: input.period,
        });
        await att.insertOne({
          employeeId: p.employeeId,
          period: input.period,
          daysPresent: p.row.daysPresent,
          unpaidAbsenceDays: p.row.unpaidAbsenceDays,
          overtimeHours: p.row.overtimeHours,
          fileName: input.fileName ?? null,
          importedById: actor.id,
          importedAt: new Date(),
        } as never);
        await inp.deleteMany({
          employeeId: p.employeeId,
          period: input.period,
          source: "ATTENDANCE",
        });
        if (p.overtime)
          await inp.insertOne({
            employeeId: p.employeeId,
            period: input.period,
            kind: "OVERTIME",
            description: "From attendance",
            hours: p.row.overtimeHours,
            rate: p.overtime.rate,
            base: null,
            amount: p.overtime.amount,
            countsAsWages: DEFAULT_WAGES.OVERTIME,
            source: "ATTENDANCE",
            createdById: actor.id,
            createdAt: new Date(),
          } as never);
      }
      await this.audit.append(tx, {
        orgId,
        actorId: actor.id,
        action: "payroll.attendance_imported",
        entityType: "payroll_period",
        entityId: orgId,
        data: {
          period: input.period,
          fileName: input.fileName ?? null,
          rows: prepared.length,
          skipped: issues.length,
        },
      });
    });
    return {
      period: input.period,
      imported: prepared.length,
      employeeIds: prepared.map((p) => p.employeeId),
      issues,
    };
  }

  /** What a month's payslip adds for an employee: variable pay as one-offs and unpaid absence days. */
  async forPayslip(
    employeeId: string,
    period: string,
  ): Promise<{ oneOffs: OneOffInput[]; absenceDays: InstanceType<typeof D> }> {
    const [inputs, att] = await Promise.all([
      this.store.collection(payrollInputs).find({ employeeId, period }),
      this.store.collection(attendanceRecords).findOne({ employeeId, period }),
    ]);
    return {
      oneOffs: inputs
        .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
        .map((x) => ({
          name: `${PAY_INPUT_LABEL[x.kind]}: ${x.description}`.slice(0, 100),
          kind: x.countsAsWages ? "WAGES" : "EXCLUDED",
          amount: x.amount,
        })),
      absenceDays: new D(att?.unpaidAbsenceDays ?? 0),
    };
  }

  /** Overtime next month per employee, from overtime in months whose pay run is posted (PAY-029). */
  async overtimeForecast(orgId: string) {
    const posted = await this.prisma.payRun.findMany({
      where: { orgId, status: "POSTED" },
      select: { period: true },
      orderBy: { period: "desc" },
      take: 12,
    });
    const periods = posted.map((p) => p.period);
    const rows = periods.length
      ? await this.store
          .collection(payrollInputs)
          .find({ kind: "OVERTIME", period: { $in: periods } })
      : [];
    // Months with no overtime count as zero hours for anyone who has had overtime.
    const people = [...new Set(rows.map((r) => r.employeeId))];
    const zeros = people.flatMap((employeeId) =>
      periods.map((period) => ({
        employeeId,
        period,
        hours: "0",
        amount: "0",
      })),
    );
    const result = predictOvertime([
      ...zeros,
      ...rows.map((r) => ({
        employeeId: r.employeeId,
        period: r.period,
        hours: r.hours ?? "0",
        amount: r.amount,
      })),
    ]);
    const employees = await this.prisma.employee.findMany({
      where: { orgId, id: { in: result.rows.map((r) => r.employeeId) } },
      select: { id: true, code: true, name: true },
    });
    const emp = new Map(employees.map((e) => [e.id, e]));
    return {
      basedOn: periods.slice().sort(),
      ...result,
      rows: result.rows.map((r) => ({
        ...r,
        employee: emp.get(r.employeeId) ?? null,
      })),
    };
  }
}
