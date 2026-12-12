import { HttpStatus, Injectable, NotFoundException } from "@nestjs/common";
import {
  compareWorkforce,
  D,
  type Dec,
  salaryForecast,
  workforceChangeIssues,
  workforceOptimisation,
  type WorkforceChange,
  type WorkforceEmployee,
  type WorkforceHistoryRow,
} from "@talk2tax/accounting-engine";
import { AuditService } from "../audit/audit.service";
import { fromDbDate, todayIso } from "../common/dates";
import { DocumentStoreService } from "../common/document-store.service";
import { DomainError } from "../common/errors";
import { PrismaService } from "../common/prisma.service";
import {
  payrollAllocations,
  payrollPolicies,
} from "../db/collections/payroll-controls";
import { payrollInputs } from "../db/collections/payroll-inputs";
import {
  workforceScenarios,
  type WorkforceScenarioDoc,
} from "../db/collections/workforce-scenarios";

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const monthName = (ym: string) => new Date(`${ym}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
const addMonths = (ym: string, n: number) => {
  const t = Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5, 7)) - 1 + n; // not money
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`; // not money
};

export interface ScenarioBody {
  name: string;
  from: string;
  months: number;
  budget?: string | null;
  changes: WorkforceChange[];
}

/**
 * Workforce planning: salary cost forecast (PAY-028), cost optimisation suggestions (PAY-030)
 * and saved workforce budget simulations (PAY-034).
 */
@Injectable()
export class WorkforcePlanningService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly store: DocumentStoreService,
    private readonly audit: AuditService,
  ) {}

  private async departments(orgId: string) {
    const rows = await this.prisma.dimensionValue.findMany({
      where: { orgId, type: "DEPARTMENT" },
      select: { id: true, name: true, isActive: true },
    });
    return new Map(rows.map((r) => [r.id, r]));
  }

  /** Employees on the payroll from a month on, with pay in force then, department and employer rate. */
  private async staff(orgId: string, from: string) {
    const start = `${from}-01`;
    const rows = await this.prisma.employee.findMany({
      where: {
        orgId,
        OR: [
          { dateOfLeaving: null },
          { dateOfLeaving: { gte: new Date(`${start}T00:00:00Z`) } },
        ],
      },
      include: {
        structures: {
          include: { components: true },
          orderBy: { effectiveFrom: "asc" },
        },
      },
      orderBy: { code: "asc" },
    });
    const allocations = await this.store
      .collection(payrollAllocations)
      .find({});
    const dept = new Map(
      allocations.map((a) => [
        a.employeeId,
        [...a.splits]
          .sort((x, y) => new D(y.percent).comparedTo(x.percent))
          .find((s) => s.departmentId)?.departmentId ?? null,
      ]),
    );
    const slips = await this.prisma.payslip.findMany({
      where: { orgId, payRun: { status: "POSTED" } },
      select: {
        employeeId: true,
        gross: true,
        employerCost: true,
        payRun: { select: { period: true } },
      },
    });
    const latest = new Map<
      string,
      { period: string; gross: string; employerCost: string }
    >();
    for (const s of slips) {
      const cur = latest.get(s.employeeId);
      if (!cur || cur.period < s.payRun.period)
        latest.set(s.employeeId, {
          period: s.payRun.period,
          gross: s.gross.toString(),
          employerCost: s.employerCost.toString(),
        });
    }
    const rateOf = (id: string) => {
      const l = latest.get(id);
      return l && new D(l.gross).gt(0)
        ? new D(l.employerCost).minus(l.gross).div(l.gross).toDecimalPlaces(6)
        : null;
    };
    const rates = rows
      .map((e) => rateOf(e.id))
      .filter((r): r is NonNullable<typeof r> => r !== null);
    const average = rates.length
      ? rates
          .reduce((a, r) => a.plus(r), new D(0))
          .div(rates.length)
          .toDecimalPlaces(6)
      : new D(0);
    const employees: WorkforceEmployee[] = rows.map((e) => {
      const s =
        [...e.structures]
          .reverse()
          .find((x) => fromDbDate(x.effectiveFrom) <= start) ?? e.structures[0];
      const gross = (s?.components ?? []).reduce(
        (a, c) => a.plus(c.monthlyAmount.toString()),
        new D(0),
      );
      return {
        id: e.id,
        name: e.name,
        departmentId: dept.get(e.id) ?? null,
        joined: fromDbDate(e.dateOfJoining),
        left: e.dateOfLeaving ? fromDbDate(e.dateOfLeaving) : null,
        monthlyGross: gross.toFixed(2),
        employerRate: (rateOf(e.id) ?? average).toFixed(6),
      };
    });
    return {
      employees,
      averageRate: average,
      codes: new Map(rows.map((e) => [e.id, e.code])),
      slips,
    };
  }

  private check(from: string, months: number) {
    if (!MONTH.test(from))
      throw new DomainError(
        "INVALID_PERIOD",
        "Expected a month like 2027-04",
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    if (!Number.isInteger(months) || months < 1 || months > 36)
      throw new DomainError(
        "INVALID_HORIZON",
        "Forecast 1 to 36 months",
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
  }

  private deptView(
    depts: Map<string, { name: string }>,
    byDepartment: Record<string, string>,
  ) {
    return Object.entries(byDepartment)
      .map(([k, v]) => ({
        departmentId: k || null,
        department: k
          ? (depts.get(k)?.name ?? "Removed department")
          : "No department",
        total: v,
      }))
      .sort((a, b) => a.department.localeCompare(b.department));
  }

  /** The salary cost forecast with no changes planned (PAY-028). */
  async forecast(orgId: string, from: string, months: number) {
    this.check(from, months);
    const { employees, averageRate } = await this.staff(orgId, from);
    const depts = await this.departments(orgId);
    const f = salaryForecast(employees, [], from, months, averageRate);
    return {
      from,
      months,
      averageEmployerRate: averageRate.times(100).toFixed(2),
      employees: employees.map((e) => ({
        id: e.id,
        name: e.name,
        department: e.departmentId
          ? (depts.get(e.departmentId)?.name ?? null)
          : null,
        monthlyGross: e.monthlyGross,
        employerRate: new D(e.employerRate).times(100).toFixed(2),
      })),
      departments: [...depts.values()]
        .filter((d) => d.isActive)
        .map((d) => ({ id: d.id, name: d.name })),
      forecast: {
        ...f,
        months: f.months.map((m) => ({
          ...m,
          byDepartment: this.deptView(depts, m.byDepartment),
        })),
      },
    };
  }

  /** Cost optimisation suggestions from the last six posted months (PAY-030). */
  async optimisation(orgId: string) {
    const from = todayIso().slice(0, 7);
    const { employees, slips } = await this.staff(orgId, from);
    const periods = [...new Set(slips.map((s) => s.payRun.period))]
      .sort()
      .slice(-6);
    const inputs = periods.length
      ? await this.store
          .collection(payrollInputs)
          .find({ kind: "OVERTIME", period: { $in: periods } })
      : [];
    const ot = new Map<string, Dec>();
    for (const i of inputs)
      ot.set(
        `${i.period}:${i.employeeId}`,
        (ot.get(`${i.period}:${i.employeeId}`) ?? new D(0)).plus(i.amount),
      );
    const history: WorkforceHistoryRow[] = slips
      .filter((s) => periods.includes(s.payRun.period))
      .map((s) => ({
        period: s.payRun.period,
        employeeId: s.employeeId,
        gross: s.gross.toString(),
        employerCost: new D(s.employerCost.toString())
          .minus(s.gross.toString())
          .toFixed(2),
        overtime: (
          ot.get(`${s.payRun.period}:${s.employeeId}`) ?? new D(0)
        ).toFixed(2),
      }));
    const depts = await this.departments(orgId);
    const policy = await this.store.collection(payrollPolicies).findOne({});
    const suggestions = workforceOptimisation(employees, history, {
      overtimeMultiplier: policy?.overtime?.multiplier,
      departmentName: (id) =>
        id ? (depts.get(id)?.name ?? "Removed department") : "No department",
    });
    return {
      basedOn: periods,
      suggestions,
      monthlySaving: suggestions
        .reduce((a, s) => a.plus(s.monthlySaving ?? 0), new D(0))
        .toFixed(2),
    };
  }

  // ------------------------------------------------------------------ simulations (PAY-034)

  private async validate(orgId: string, body: ScenarioBody) {
    this.check(body.from, body.months);
    const ids = new Set(
      (
        await this.prisma.employee.findMany({
          where: { orgId },
          select: { id: true },
        })
      ).map((e) => e.id),
    );
    const issues = body.changes.flatMap((c, i) =>
      workforceChangeIssues(c, ids).map((m) => `Change ${i + 1}: ${m}`),
    );
    if (!body.name.trim()) issues.unshift("Name the scenario");
    if (body.budget != null && !/^\d{1,13}(\.\d{1,2})?$/.test(body.budget))
      issues.push("The budget must be an amount");
    if (issues.length)
      throw new DomainError(
        "INVALID_SCENARIO",
        issues.join("; "),
        HttpStatus.UNPROCESSABLE_ENTITY,
        { issues },
      );
  }

  async list() {
    const rows = await this.store.collection(workforceScenarios).find({});
    return rows
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map((s) => ({
        id: s.id,
        name: s.name,
        from: s.from,
        months: s.months,
        budget: s.budget,
        changes: s.changes.length,
        updatedAt: s.updatedAt,
      }));
  }

  async get(orgId: string, id: string) {
    const s = await this.store.collection(workforceScenarios).findById(id);
    if (!s)
      throw new NotFoundException({
        error: "NOT_FOUND",
        message: "Scenario not found",
      });
    return this.run(orgId, s);
  }

  /** Run a scenario without saving it. */
  async simulate(orgId: string, body: ScenarioBody) {
    await this.validate(orgId, body);
    return this.run(orgId, { id: null, ...body, budget: body.budget ?? null });
  }

  private async run(
    orgId: string,
    s: Pick<
      WorkforceScenarioDoc,
      "name" | "from" | "months" | "budget" | "changes"
    > & { id: string | null },
  ) {
    const { employees, averageRate, codes } = await this.staff(orgId, s.from);
    const depts = await this.departments(orgId);
    const baseline = salaryForecast(
      employees,
      [],
      s.from,
      s.months,
      averageRate,
    );
    const scenario = salaryForecast(
      employees,
      s.changes,
      s.from,
      s.months,
      averageRate,
    );
    const who = new Map(
      employees.map((e) => [e.id, `${e.name} (${codes.get(e.id)})`]),
    );
    return {
      id: s.id,
      name: s.name,
      from: s.from,
      to: addMonths(s.from, s.months - 1),
      months: s.months,
      budget: s.budget,
      changes: s.changes.map((c) => ({
        ...c,
        describe:
          c.kind === "HIRE"
            ? `Hire ${c.count} × ${c.label}${c.departmentId ? ` (${depts.get(c.departmentId)?.name ?? "removed department"})` : ""} at ${new D(c.monthlyGross).toFixed(2)} a month from ${monthName(c.month)}`
            : c.kind === "LEAVER"
              ? `${who.get(c.employeeId) ?? "An employee"} leaves from ${monthName(c.month)}`
              : `${new D(c.percent).toFixed(2)}% increment${c.departmentId ? ` for ${depts.get(c.departmentId)?.name ?? "a removed department"}` : " for everyone"} from ${monthName(c.month)}`,
      })),
      comparison: compareWorkforce(baseline, scenario, s.budget),
      byDepartment: this.deptView(
        depts,
        Object.fromEntries(
          [
            ...new Set(
              scenario.months.flatMap((m) => Object.keys(m.byDepartment)),
            ),
          ].map((k) => [
            k,
            scenario.months
              .reduce((a, m) => a.plus(m.byDepartment[k] ?? 0), new D(0))
              .toFixed(2),
          ]),
        ),
      ),
    };
  }

  async create(orgId: string, actor: { id: string }, body: ScenarioBody) {
    await this.validate(orgId, body);
    const id = await this.prisma.$transaction(async (tx) => {
      const doc = (await this.store.collection(workforceScenarios).insertOne({
        name: body.name.trim(),
        from: body.from,
        months: body.months,
        budget: body.budget ? new D(body.budget).toFixed(2) : null,
        changes: body.changes,
        createdById: actor.id,
        createdAt: new Date(),
        updatedAt: new Date(),
      } as never)) as unknown as WorkforceScenarioDoc;
      await this.audit.append(tx, {
        orgId,
        actorId: actor.id,
        action: "payroll.workforce_scenario_saved",
        entityType: "workforce_scenario",
        entityId: doc.id,
        data: {
          name: doc.name,
          changes: body.changes.length,
          budget: doc.budget,
        },
      });
      return doc.id;
    });
    return this.get(orgId, id);
  }

  async update(
    orgId: string,
    actor: { id: string },
    id: string,
    body: ScenarioBody,
  ) {
    await this.validate(orgId, body);
    const s = await this.store.collection(workforceScenarios).findById(id);
    if (!s)
      throw new NotFoundException({
        error: "NOT_FOUND",
        message: "Scenario not found",
      });
    await this.prisma.$transaction(async (tx) => {
      await this.store
        .collection(workforceScenarios)
        .updateOne(
          { id },
          {
            $set: {
              name: body.name.trim(),
              from: body.from,
              months: body.months,
              budget: body.budget ? new D(body.budget).toFixed(2) : null,
              changes: body.changes,
              updatedAt: new Date(),
            },
          },
        );
      await this.audit.append(tx, {
        orgId,
        actorId: actor.id,
        action: "payroll.workforce_scenario_saved",
        entityType: "workforce_scenario",
        entityId: id,
        data: {
          name: body.name,
          changes: body.changes.length,
          budget: body.budget ?? null,
        },
      });
    });
    return this.get(orgId, id);
  }

  async remove(orgId: string, actor: { id: string }, id: string) {
    const s = await this.store.collection(workforceScenarios).findById(id);
    if (!s)
      throw new NotFoundException({
        error: "NOT_FOUND",
        message: "Scenario not found",
      });
    await this.prisma.$transaction(async (tx) => {
      await this.store.collection(workforceScenarios).deleteMany({ id });
      await this.audit.append(tx, {
        orgId,
        actorId: actor.id,
        action: "payroll.workforce_scenario_deleted",
        entityType: "workforce_scenario",
        entityId: id,
        data: { name: s.name },
      });
    });
    return { deleted: true };
  }
}
