import { createHash } from "node:crypto";
import { HttpStatus, Injectable, NotFoundException } from "@nestjs/common";
import {
  D,
  DEFAULT_OVERTIME_RULES,
  overtimeRulesIssues,
  allocatePayrollCost,
  payrollAllocationIssues,
  payrollAnalysis,
  payrollChecks,
  payRunFingerprint,
  unpaidRemittances,
  PAYROLL_CHECK_LABEL,
  type AllocationSplit,
  type CheckEmployee,
  type CheckSlip,
} from "@talk2tax/accounting-engine";
import { hasPermission } from "@talk2tax/security";
import { AuditService } from "../audit/audit.service";
import { fromDbDate, todayIso } from "../common/dates";
import { DocumentStoreService } from "../common/document-store.service";
import { DomainError } from "../common/errors";
import { PrismaService, Tx } from "../common/prisma.service";
import {
  payrollAllocations,
  payrollPolicies,
  payrollRunRecords,
  type PayrollSplit,
} from "../db/collections/payroll-controls";
import type { PayrollOrg } from "./payroll.service";

type Slip = {
  employeeId: string;
  gross: { toString(): string };
  net: { toString(): string };
  tds: { toString(): string };
  employerCost: { toString(): string };
  oneOffs: unknown;
  esiCovered: boolean;
  pfEmployee: { toString(): string };
  eps: { toString(): string };
  epfEmployer: { toString(): string };
  edli: { toString(): string };
  pfAdmin: { toString(): string };
  esiEmployee: { toString(): string };
  esiEmployer: { toString(): string };
};
type Emp = {
  id: string;
  name: string;
  code: string;
  pan: string | null;
  uan: string | null;
  esiNumber: string | null;
  bankAccountNumber: string | null;
  dateOfLeaving: Date | null;
  pfMember: boolean;
};

const s = (v: { toString(): string }) => v.toString();
const DEFAULT_POLICY = {
  requireApproval: false,
  netChangeThresholdPercent: "25",
  overtime: { ...DEFAULT_OVERTIME_RULES },
};
type OvertimeSettings = { multiplier: string; hoursPerDay: string; daysPerMonth: string };

/**
 * Payroll controls and insights (PAY-019 to PAY-032): the approval policy and approvals of pay
 * runs, how each employee's cost is split across departments and projects, payroll cost by
 * department and project, checks on a pay run before posting, and statutory compliance.
 */
@Injectable()
export class PayrollControlsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly store: DocumentStoreService,
    private readonly audit: AuditService,
  ) {}

  // ------------------------------------------------------------------ policy

  async policy() {
    const p = await this.store.collection(payrollPolicies).findOne({});
    return p
      ? {
          requireApproval: p.requireApproval,
          netChangeThresholdPercent: p.netChangeThresholdPercent,
          overtime: p.overtime ?? { ...DEFAULT_OVERTIME_RULES },
        }
      : { ...DEFAULT_POLICY };
  }

  async savePolicy(
    orgId: string,
    actor: { id: string },
    input: {
      requireApproval: boolean;
      netChangeThresholdPercent: string;
      overtime?: OvertimeSettings;
    },
  ) {
    const t = new D(input.netChangeThresholdPercent);
    const issues = [
      ...(t.lte(0) || t.gt(500)
        ? ["The threshold must be more than 0% and at most 500%"]
        : []),
      ...(input.overtime ? overtimeRulesIssues(input.overtime) : []),
    ];
    if (issues.length)
      throw new DomainError(
        "INVALID_POLICY",
        issues.join("; "),
        HttpStatus.UNPROCESSABLE_ENTITY,
        { issues },
      );
    await this.prisma.$transaction(async (tx) => {
      const c = this.store.collection(payrollPolicies);
      const cur = await c.findOne({});
      const doc = {
        requireApproval: input.requireApproval,
        netChangeThresholdPercent: t.toFixed(),
        ...(input.overtime ? { overtime: input.overtime } : {}),
        updatedById: actor.id,
        updatedAt: new Date(),
      };
      if (cur) await c.updateOne({ id: cur.id }, { $set: doc });
      else await c.insertOne(doc as never);
      await this.audit.append(tx, {
        orgId,
        actorId: actor.id,
        action: "payroll.policy_changed",
        entityType: "payroll_policy",
        entityId: orgId,
        data: { ...input },
      });
    });
    return this.policy();
  }

  // ------------------------------------------------------------------ allocation (PAY-020)

  private async dimensionNames(orgId: string) {
    const rows = await this.prisma.dimensionValue.findMany({
      where: { orgId, type: { in: ["DEPARTMENT", "PROJECT"] } },
      select: { id: true, code: true, name: true, type: true, isActive: true },
    });
    return new Map(rows.map((r) => [r.id, r]));
  }

  async allocations(orgId: string) {
    const [rows, employees, dims] = await Promise.all([
      this.store.collection(payrollAllocations).find({}),
      this.prisma.employee.findMany({
        where: { orgId },
        select: { id: true, code: true, name: true, dateOfLeaving: true },
        orderBy: { code: "asc" },
      }),
      this.dimensionNames(orgId),
    ]);
    const byEmp = new Map(rows.map((r) => [r.employeeId, r]));
    const label = (id: string | null) =>
      id ? (dims.get(id)?.name ?? "Removed") : null;
    return {
      departments: [...dims.values()]
        .filter((d) => d.type === "DEPARTMENT" && d.isActive)
        .map((d) => ({ id: d.id, code: d.code, name: d.name })),
      projects: [...dims.values()]
        .filter((d) => d.type === "PROJECT" && d.isActive)
        .map((d) => ({ id: d.id, code: d.code, name: d.name })),
      employees: employees.map((e) => {
        const a = byEmp.get(e.id);
        return {
          employeeId: e.id,
          code: e.code,
          name: e.name,
          left: e.dateOfLeaving ? fromDbDate(e.dateOfLeaving) : null,
          splits: (a?.splits ?? []).map((x) => ({
            ...x,
            department: label(x.departmentId),
            project: label(x.projectId),
          })),
          updatedAt: a?.updatedAt ?? null,
        };
      }),
    };
  }

  async saveAllocation(
    orgId: string,
    actor: { id: string },
    employeeId: string,
    splits: AllocationSplit[],
  ) {
    const e = await this.prisma.employee.findFirst({
      where: { orgId, id: employeeId },
      select: { id: true, name: true },
    });
    if (!e)
      throw new NotFoundException({
        error: "NOT_FOUND",
        message: "Employee not found",
      });
    const clean = splits.map((x) => ({
      departmentId: x.departmentId || null,
      projectId: x.projectId || null,
      percent: x.percent.trim(),
    }));
    const issues = payrollAllocationIssues(clean);
    const dims = await this.dimensionNames(orgId);
    clean.forEach((x, i) => {
      if (x.departmentId && dims.get(x.departmentId)?.type !== "DEPARTMENT")
        issues.push(`Split ${i + 1}: department not found`);
      else if (x.departmentId && !dims.get(x.departmentId)!.isActive)
        issues.push(
          `Split ${i + 1}: ${dims.get(x.departmentId)!.name} is no longer active`,
        );
      if (x.projectId && dims.get(x.projectId)?.type !== "PROJECT")
        issues.push(`Split ${i + 1}: project not found`);
      else if (x.projectId && !dims.get(x.projectId)!.isActive)
        issues.push(
          `Split ${i + 1}: ${dims.get(x.projectId)!.name} is no longer active`,
        );
    });
    if (issues.length)
      throw new DomainError(
        "INVALID_ALLOCATION",
        issues.join("; "),
        HttpStatus.UNPROCESSABLE_ENTITY,
        { issues },
      );
    await this.prisma.$transaction(async (tx) => {
      const c = this.store.collection(payrollAllocations);
      const cur = await c.findOne({ employeeId });
      const doc = {
        splits: clean,
        updatedById: actor.id,
        updatedAt: new Date(),
      };
      if (cur) await c.updateOne({ id: cur.id }, { $set: doc });
      else await c.insertOne({ employeeId, ...doc } as never);
      await this.audit.append(tx, {
        orgId,
        actorId: actor.id,
        action: "payroll.allocation_changed",
        entityType: "employee",
        entityId: employeeId,
        data: { splits: clean },
      });
    });
    return (await this.allocations(orgId)).employees.find(
      (x) => x.employeeId === employeeId,
    )!;
  }

  async removeAllocation(
    orgId: string,
    actor: { id: string },
    employeeId: string,
  ) {
    await this.prisma.$transaction(async (tx) => {
      const n = await this.store
        .collection(payrollAllocations)
        .deleteMany({ employeeId });
      if (!n)
        throw new NotFoundException({
          error: "NOT_FOUND",
          message: "This employee has no allocation",
        });
      await this.audit.append(tx, {
        orgId,
        actorId: actor.id,
        action: "payroll.allocation_removed",
        entityType: "employee",
        entityId: employeeId,
        data: {},
      });
    });
    return { removed: true };
  }

  /** Splits of the salary and employer-contribution debits for a pay run, and the allocation used. Inside the posting transaction. */
  async costLinesInTx(_tx: Tx, slips: readonly Slip[]) {
    const rows = await this.store
      .collection(payrollAllocations)
      .find({ employeeId: { $in: slips.map((x) => x.employeeId) } });
    const used: Record<string, PayrollSplit[]> = {};
    for (const r of rows) used[r.employeeId] = r.splits;
    const lines = allocatePayrollCost(
      slips.map((x) => ({
        employeeId: x.employeeId,
        gross: s(x.gross),
        employerContribution: employerContribution(x).toFixed(),
      })),
      new Map(Object.entries(used)),
    );
    return { ...lines, used };
  }

  async recordPostedInTx(
    _tx: Tx,
    runId: string,
    used: Record<string, PayrollSplit[]>,
  ) {
    const c = this.store.collection(payrollRunRecords);
    const cur = await c.findOne({ payRunId: runId });
    if (cur)
      await c.updateOne(
        { id: cur.id },
        { $set: { postedAllocation: used, updatedAt: new Date() } },
      );
    else
      await c.insertOne({
        payRunId: runId,
        approvals: [],
        postedAllocation: used,
        createdAt: new Date(),
        updatedAt: new Date(),
      } as never);
  }

  // ------------------------------------------------------------------ approvals (PAY-019)

  private fingerprint(slips: readonly Slip[]) {
    return createHash("sha256")
      .update(
        payRunFingerprint(
          slips.map((x) => ({
            employeeId: x.employeeId,
            gross: s(x.gross),
            net: s(x.net),
            tds: s(x.tds),
            employerCost: s(x.employerCost),
          })),
        ),
      )
      .digest("hex");
  }

  private async preparers(orgId: string, runId: string, createdById: string) {
    // Whoever created, recalculated or adjusted the run prepared it.
    const events = await this.prisma.auditEvent.findMany({
      where: {
        orgId,
        entityType: "pay_run",
        entityId: runId,
        action: {
          in: [
            "payroll.run_created",
            "payroll.run_recalculated",
            "payroll.payslip_adjusted",
            "payroll.bonus_added",
          ],
        },
      },
      select: { actorId: true },
    });
    return new Set([
      createdById,
      ...events.map((e) => e.actorId).filter((x): x is string => !!x),
    ]);
  }

  /** Approval state of a run: whether approval is needed and whether a current approval exists. */
  async approvalState(
    orgId: string,
    runId: string,
    slips: readonly Slip[],
    tx?: Tx,
  ) {
    void tx;
    const [policy, rec] = await Promise.all([
      this.policy(),
      this.store.collection(payrollRunRecords).findOne({ payRunId: runId }),
    ]);
    const fp = this.fingerprint(slips);
    const approvals = (rec?.approvals ?? []).map((a) => ({
      approvedById: a.approvedById,
      note: a.note,
      at: a.at,
      current: a.fingerprint === fp,
    }));
    return {
      required: policy.requireApproval,
      approved: approvals.some((a) => a.current),
      approvals,
    };
  }

  async approve(
    org: PayrollOrg,
    actor: { id: string },
    runId: string,
    note: string,
  ) {
    if (!hasPermission(org.role, "payroll.read"))
      throw new DomainError(
        "FORBIDDEN",
        `Your role (${org.role}) cannot see salaries, so it cannot approve a pay run`,
        HttpStatus.FORBIDDEN,
      );
    return this.prisma.$transaction(async (tx) => {
      const run = await tx.payRun.findFirst({
        where: { orgId: org.id, id: runId },
      });
      if (!run)
        throw new NotFoundException({
          error: "NOT_FOUND",
          message: "Pay run not found",
        });
      if (run.status !== "DRAFT")
        throw new DomainError(
          "PAY_RUN_POSTED",
          `${run.number} is ${run.status.toLowerCase()}`,
          HttpStatus.CONFLICT,
        );
      const preparers = await this.preparers(org.id, runId, run.createdById);
      if (preparers.has(actor.id))
        throw new DomainError(
          "OWN_PAY_RUN",
          "You prepared or changed this pay run, so someone else must approve it",
          HttpStatus.FORBIDDEN,
        );
      const slips = (await tx.payslip.findMany({
        where: { payRunId: runId },
      })) as unknown as Slip[];
      if (!slips.length)
        throw new DomainError("EMPTY_PAY_RUN", "The pay run has no payslips");
      const fp = this.fingerprint(slips);
      const c = this.store.collection(payrollRunRecords);
      const cur = await c.findOne({ payRunId: runId });
      if (
        cur?.approvals.some(
          (a) => a.fingerprint === fp && a.approvedById === actor.id,
        )
      )
        throw new DomainError(
          "ALREADY_APPROVED",
          "You have already approved these payslips",
          HttpStatus.CONFLICT,
        );
      const a = {
        approvedById: actor.id,
        fingerprint: fp,
        note: note.trim(),
        at: new Date(),
      };
      if (cur)
        await c.updateOne(
          { id: cur.id },
          { $push: { approvals: a }, $set: { updatedAt: new Date() } },
        );
      else
        await c.insertOne({
          payRunId: runId,
          approvals: [a],
          postedAllocation: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        } as never);
      await this.audit.append(tx, {
        orgId: org.id,
        actorId: actor.id,
        action: "payroll.run_approved",
        entityType: "pay_run",
        entityId: runId,
        data: { number: run.number, note: a.note, net: run.net.toString() },
      });
      return this.controls(org, runId);
    });
  }

  /** Refuses to post a run that needs approval and has none for the payslips as they are now. */
  async assertApprovedInTx(
    tx: Tx,
    orgId: string,
    run: { id: string; number: string },
    slips: readonly Slip[],
  ) {
    const st = await this.approvalState(orgId, run.id, slips, tx);
    if (st.required && !st.approved)
      throw new DomainError(
        "APPROVAL_REQUIRED",
        st.approvals.length
          ? `${run.number} changed after it was approved; it needs approving again`
          : `${run.number} needs approving by someone who did not prepare it before it is posted`,
        HttpStatus.CONFLICT,
      );
  }

  // ------------------------------------------------------------------ checks (PAY-027, PAY-031)

  async controls(org: PayrollOrg, runId: string) {
    const run = await this.prisma.payRun.findFirst({
      where: { orgId: org.id, id: runId },
    });
    if (!run)
      throw new NotFoundException({
        error: "NOT_FOUND",
        message: "Pay run not found",
      });
    const slips = (await this.prisma.payslip.findMany({
      where: { payRunId: runId },
    })) as unknown as Slip[];
    const prevRun = await this.prisma.payRun.findFirst({
      where: { orgId: org.id, status: "POSTED", period: { lt: run.period } },
      orderBy: { period: "desc" },
    });
    const prev = prevRun
      ? ((await this.prisma.payslip.findMany({
          where: { payRunId: prevRun.id },
        })) as unknown as Slip[])
      : null;
    const others = await this.prisma.payRun.findMany({
      where: {
        orgId: org.id,
        period: run.period,
        status: { not: "VOID" },
        id: { not: runId },
      },
      select: { id: true },
    });
    const otherIds = others.length
      ? (
          await this.prisma.payslip.findMany({
            where: { payRunId: { in: others.map((o) => o.id) } },
            select: { employeeId: true },
          })
        ).map((x) => x.employeeId)
      : [];
    const ids = [
      ...new Set([...slips, ...(prev ?? [])].map((x) => x.employeeId)),
    ];
    const employees = (await this.prisma.employee.findMany({
      where: { orgId: org.id, id: { in: ids } },
    })) as unknown as Emp[];
    const policy = await this.policy();
    const empById = new Map(employees.map((e) => [e.id, e]));
    const checks = payrollChecks({
      period: run.period,
      slips: slips.map((x) => toCheckSlip(x, empById.get(x.employeeId))),
      previous: prev
        ? prev.map((x) => toCheckSlip(x, empById.get(x.employeeId)))
        : null,
      employees: employees.map(toCheckEmployee),
      otherRunsSameMonth: otherIds,
      thresholdPercent: policy.netChangeThresholdPercent,
    });
    const names = await this.memberNames(org.id);
    const st = await this.approvalState(org.id, runId, slips);
    return {
      runId,
      period: run.period,
      status: run.status,
      comparedWith: prevRun
        ? { id: prevRun.id, number: prevRun.number, period: prevRun.period }
        : null,
      checks: checks.map((c) => ({
        ...c,
        label: PAYROLL_CHECK_LABEL[c.code],
        employees: c.employeeIds.map((i) => empById.get(i)?.name ?? "Unknown"),
      })),
      approval: {
        ...st,
        approvals: st.approvals.map((a) => ({
          ...a,
          approvedBy: names.get(a.approvedById) ?? "A former member",
        })),
      },
      policy,
    };
  }

  private async memberNames(orgId: string) {
    const ms = await this.prisma.membership.findMany({
      where: { orgId },
      include: { user: { select: { id: true, name: true } } },
    });
    return new Map(ms.map((m) => [m.user.id, m.user.name]));
  }

  // ------------------------------------------------------------------ analysis (PAY-021, PAY-022)

  async analysis(
    orgId: string,
    input: { from: string; to: string; by: "DEPARTMENT" | "PROJECT" },
  ) {
    if (input.from > input.to)
      throw new DomainError(
        "INVALID_RANGE",
        "The first month must not be after the last",
      );
    const runs = await this.prisma.payRun.findMany({
      where: {
        orgId,
        status: "POSTED",
        period: { gte: input.from, lte: input.to },
      },
      orderBy: { period: "asc" },
    });
    const records = runs.length
      ? await this.store
          .collection(payrollRunRecords)
          .find({ payRunId: { $in: runs.map((r) => r.id) } })
      : [];
    const recBy = new Map(records.map((r) => [r.payRunId, r]));
    const slips = runs.length
      ? ((await this.prisma.payslip.findMany({
          where: { payRunId: { in: runs.map((r) => r.id) } },
        })) as unknown as (Slip & { payRunId: string })[])
      : [];
    const result = payrollAnalysis(
      runs.map((r) => ({
        period: r.period,
        slips: slips
          .filter((x) => x.payRunId === r.id)
          .map((x) => ({
            employeeId: x.employeeId,
            gross: s(x.gross),
            employerCost: s(x.employerCost),
          })),
        allocation: recBy.get(r.id)?.postedAllocation ?? {},
      })),
      input.by,
    );
    const dims = await this.dimensionNames(orgId);
    return {
      ...input,
      ...result,
      runs: runs.length,
      rows: result.rows.map((r) => ({
        ...r,
        name: r.key
          ? (dims.get(r.key)?.name ?? "Removed")
          : input.by === "DEPARTMENT"
            ? "No department"
            : "No project",
        code: r.key ? (dims.get(r.key)?.code ?? null) : null,
      })),
    };
  }

  // ------------------------------------------------------------------ compliance (PAY-032)

  async compliance(org: PayrollOrg) {
    const today = todayIso();
    const runs = await this.prisma.payRun.findMany({
      where: { orgId: org.id, status: "POSTED" },
      include: { remittances: true },
      orderBy: { period: "desc" },
      take: 24,
    });
    const slips = runs.length
      ? ((await this.prisma.payslip.findMany({
          where: { payRunId: { in: runs.map((r) => r.id) } },
        })) as unknown as (Slip & { payRunId: string })[])
      : [];
    const due = unpaidRemittances(
      runs.map((r) => {
        const mine = slips.filter((x) => x.payRunId === r.id);
        const sum = (f: (x: Slip) => InstanceType<typeof D>) =>
          mine.reduce((a, x) => a.plus(f(x)), new D(0)).toFixed(2);
        return {
          runId: r.id,
          period: r.period,
          amounts: {
            TDS: sum((x) => new D(s(x.tds))),
            PF: sum((x) =>
              new D(s(x.pfEmployee))
                .plus(s(x.eps))
                .plus(s(x.epfEmployer))
                .plus(s(x.edli))
                .plus(s(x.pfAdmin)),
            ),
            ESI: sum((x) => new D(s(x.esiEmployee)).plus(s(x.esiEmployer))),
          },
          paid: r.remittances
            .filter((x) => x.status === "POSTED")
            .map((x) => x.liability),
        };
      }),
      today,
    );
    const numbers = new Map(runs.map((r) => [r.id, r.number]));
    const active = (await this.prisma.employee.findMany({
      where: {
        orgId: org.id,
        OR: [
          { dateOfLeaving: null },
          { dateOfLeaving: { gte: new Date(`${today}T00:00:00Z`) } },
        ],
      },
    })) as unknown as Emp[];
    const latest = runs[0];
    const latestSlips = latest
      ? slips.filter((x) => x.payRunId === latest.id)
      : [];
    const records = payrollChecks({
      period: latest?.period ?? today.slice(0, 7),
      slips: active.map((e) => {
        const x = latestSlips.find((p) => p.employeeId === e.id);
        return x
          ? toCheckSlip(x, e)
          : {
              employeeId: e.id,
              gross: "0",
              net: "1",
              tds: "0",
              oneOffs: "0",
              pfMember: e.pfMember,
              esiCovered: false,
            };
      }),
      previous: null,
      employees: active.map(toCheckEmployee),
    }).filter((c) =>
      [
        "MISSING_PAN",
        "MISSING_UAN",
        "MISSING_ESI_NUMBER",
        "MISSING_BANK_ACCOUNT",
        "SHARED_PAN",
        "SHARED_BANK_ACCOUNT",
      ].includes(c.code),
    );
    const names = new Map(active.map((e) => [e.id, e.name]));
    return {
      asOf: today,
      remittances: due.map((d) => ({
        ...d,
        runNumber: numbers.get(d.runId) ?? "",
      })),
      overdue: due.filter((d) => d.state === "OVERDUE").length,
      records: records.map((c) => ({
        ...c,
        label: PAYROLL_CHECK_LABEL[c.code],
        employees: c.employeeIds.map((i) => names.get(i) ?? "Unknown"),
      })),
    };
  }
}

export function employerContribution(
  x: Pick<Slip, "eps" | "epfEmployer" | "edli" | "pfAdmin" | "esiEmployer">,
) {
  return new D(s(x.eps))
    .plus(s(x.epfEmployer))
    .plus(s(x.edli))
    .plus(s(x.pfAdmin))
    .plus(s(x.esiEmployer));
}

function toCheckSlip(x: Slip, e: Emp | undefined): CheckSlip {
  const oneOffs = (
    Array.isArray(x.oneOffs) ? (x.oneOffs as { amount: string }[]) : []
  ).reduce((a, o) => a.plus(o.amount), new D(0));
  return {
    employeeId: x.employeeId,
    gross: s(x.gross),
    net: s(x.net),
    tds: s(x.tds),
    oneOffs: oneOffs.toFixed(2),
    pfMember: e?.pfMember ?? false,
    esiCovered: x.esiCovered,
  };
}

function toCheckEmployee(e: Emp): CheckEmployee {
  return {
    id: e.id,
    name: e.name,
    pan: e.pan,
    uan: e.uan,
    esiNumber: e.esiNumber,
    bankAccountNumber: e.bankAccountNumber,
    dateOfLeaving: e.dateOfLeaving ? fromDbDate(e.dateOfLeaving) : null,
  };
}
