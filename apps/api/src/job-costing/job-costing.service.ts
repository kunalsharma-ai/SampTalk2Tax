import { HttpStatus, Injectable, NotFoundException } from "@nestjs/common";
import { hasPermission, type RoleName } from "@talk2tax/security";
import {
  contractRecognition,
  D,
  JOB_COST_CATEGORIES,
  jobCostSheet,
  jobSheetIssues,
  minorUnits,
  type JobCostCategory,
  type JobCostingKind,
} from "@talk2tax/accounting-engine";
import { AuditService } from "../audit/audit.service";
import { fromDbDate, todayIso, toDbDate } from "../common/dates";
import { DocumentStoreService } from "../common/document-store.service";
import { DomainError } from "../common/errors";
import { PrismaService } from "../common/prisma.service";
import { accounts } from "../db/collections/chart";
import { stockItems, stockMovements } from "../db/collections/inventory";
import {
  jobCostSheets,
  type JobCostSheetDoc,
} from "../db/collections/job-costing";
import { lineSums, postedBetween } from "../db/ledger-queries";
import { holdLock } from "../db/locks";
import { JournalsService } from "../journals/journals.service";

export interface JobOrg {
  id: string;
  role: RoleName;
  functionalCurrency: string;
}

export interface SheetInput {
  projectId: string;
  kind: JobCostingKind;
  budget?: Partial<Record<JobCostCategory, string | null>>;
  categoryAccounts?: { accountId: string; category: JobCostCategory }[];
  serviceUnit?: string | null;
  plannedUnits?: string | null;
  contractValue?: string | null;
  estimatedCost?: string | null;
  revenueAccountId?: string | null;
  contractAssetAccountId?: string | null;
  contractLiabilityAccountId?: string | null;
  note?: string | null;
}

type Acc = {
  id: string;
  code: string;
  name: string;
  type: string;
  subtype: string | null;
  isPostable: boolean;
};

/**
 * Job, service, project and contract costing (INV-017 to INV-020). A cost sheet sets a budget by
 * cost category for a project; actual costs and revenue come from posted journal lines tagged
 * with the project (bills, expense claims, payroll, stock issued to the job, journals). Service
 * sheets record units delivered and give a cost per unit. Contract sheets recognise revenue by
 * stage of completion: the difference from revenue posted goes to the contract asset (earned, not
 * billed) or contract liability (billed, not earned), tagged with the project.
 */
@Injectable()
export class JobCostingService {
  constructor(
    private readonly store: DocumentStoreService,
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly journals: JournalsService,
  ) {}

  private scale(org: JobOrg) {
    return minorUnits(org.functionalCurrency);
  }

  private invalid(issues: string[], code = "INVALID_COST_SHEET"): never {
    throw new DomainError(
      code,
      issues.join("; "),
      HttpStatus.UNPROCESSABLE_ENTITY,
      { issues },
    );
  }

  private can(org: JobOrg) {
    return {
      manage: hasPermission(org.role, "budgets.manage"),
      post: hasPermission(org.role, "journals.post"),
    };
  }

  private async chart(ids: (string | null | undefined)[]) {
    const list = [...new Set(ids.filter((x): x is string => !!x))];
    const rows = list.length
      ? await this.store.collection(accounts).find({ id: { $in: list } })
      : [];
    return new Map(rows.map((a) => [a.id, a as unknown as Acc]));
  }

  private async find(id: string) {
    const s = await this.store.collection(jobCostSheets).findById(id);
    if (!s)
      throw new NotFoundException({
        error: "NOT_FOUND",
        message: "Cost sheet not found",
      });
    return s;
  }

  private async projects(orgId: string, ids?: string[]) {
    const rows = await this.prisma.dimensionValue.findMany({
      where: { orgId, type: "PROJECT", ...(ids ? { id: { in: ids } } : {}) },
      orderBy: { code: "asc" },
    });
    return new Map(rows.map((p) => [p.id, p]));
  }

  /** Posted lines tagged with the project, by account. */
  private async ledger(orgId: string, projectId: string) {
    const sums = await lineSums(this.store, orgId, {
      entry: postedBetween(null, null, { excludeClosing: true }),
      line: { projectId },
      by: { accountId: "lines.accountId" },
    });
    const chart = await this.chart(sums.map((s) => s.key.accountId as string));
    return {
      chart,
      lines: sums
        .map((s) => {
          const a = chart.get(s.key.accountId as string);
          return a
            ? {
                accountId: a.id,
                type: a.type,
                subtype: a.subtype,
                debit: s.debit.toFixed(),
                credit: s.credit.toFixed(),
              }
            : null;
        })
        .filter((x): x is NonNullable<typeof x> => !!x),
    };
  }

  private units(s: JobCostSheetDoc) {
    return s.deliveries.reduce((t, d) => t.plus(d.units), new D(0));
  }

  private compute(
    org: JobOrg,
    s: JobCostSheetDoc,
    lines: Awaited<ReturnType<JobCostingService["ledger"]>>["lines"],
  ) {
    const scale = this.scale(org);
    return jobCostSheet(
      {
        kind: s.kind,
        budget: s.budget,
        categoryOf: Object.fromEntries(
          s.categoryAccounts.map((c) => [c.accountId, c.category]),
        ),
        plannedUnits: s.plannedUnits,
        unitsDelivered: this.units(s).toFixed(),
      },
      lines,
      scale,
    );
  }

  private contract(
    org: JobOrg,
    s: JobCostSheetDoc,
    sheet: ReturnType<JobCostingService["compute"]>,
  ) {
    if (s.kind !== "CONTRACT" || !s.contractValue) return null;
    const last = s.recognitions.at(-1);
    return contractRecognition(
      {
        contractValue: s.contractValue,
        estimatedCost: s.estimatedCost ?? sheet.budget.toFixed(),
        costToDate: sheet.cost.toFixed(),
        revenueToDate: sheet.revenue.toFixed(),
        assetBalance: last?.assetAfter ?? "0",
        liabilityBalance: last?.liabilityAfter ?? "0",
      },
      this.scale(org),
    );
  }

  async list(org: JobOrg) {
    const scale = this.scale(org);
    const sheets = await this.store
      .collection(jobCostSheets)
      .find({}, { sort: { createdAt: -1 } });
    const projects = await this.projects(org.id);
    const rows = [];
    for (const s of sheets) {
      const sheet = this.compute(
        org,
        s,
        (await this.ledger(org.id, s.projectId)).lines,
      );
      const p = projects.get(s.projectId);
      rows.push({
        id: s.id,
        kind: s.kind,
        status: s.status,
        project: p
          ? { id: p.id, code: p.code, name: p.name }
          : { id: s.projectId, code: "", name: "" },
        budget: sheet.budget.toFixed(scale),
        cost: sheet.cost.toFixed(scale),
        revenue: sheet.revenue.toFixed(scale),
        margin: sheet.margin.toFixed(scale),
        overruns: sheet.overruns,
      });
    }
    const used = new Set(sheets.map((s) => s.projectId));
    return {
      can: this.can(org),
      sheets: rows,
      /** Projects without a cost sheet, for the form. */
      projectsWithout: [...projects.values()]
        .filter((p) => p.isActive && !used.has(p.id))
        .map((p) => ({ id: p.id, code: p.code, name: p.name })),
    };
  }

  async get(org: JobOrg, id: string) {
    const scale = this.scale(org);
    const s = await this.find(id);
    const p = (await this.projects(org.id, [s.projectId])).get(s.projectId);
    const { chart, lines } = await this.ledger(org.id, s.projectId);
    const sheet = this.compute(org, s, lines);
    const c = this.contract(org, s, sheet);
    const issued = await this.store
      .collection(stockMovements)
      .find(
        { projectId: s.projectId, reversedAt: null },
        { sort: { date: 1, createdAt: 1 } },
      );
    const items = new Map(
      (
        await this.store
          .collection(stockItems)
          .find({ id: { $in: [...new Set(issued.map((m) => m.itemId))] } })
      ).map((i) => [i.id, i]),
    );
    const extra = await this.chart([
      s.revenueAccountId,
      s.contractAssetAccountId,
      s.contractLiabilityAccountId,
      ...s.categoryAccounts.map((x) => x.accountId),
    ]);
    const acc = (aid: string | null) => {
      if (!aid) return null;
      const a = chart.get(aid) ?? extra.get(aid);
      return a
        ? { id: a.id, code: a.code, name: a.name }
        : { id: aid, code: "", name: "" };
    };
    const units = this.units(s);
    return {
      id: s.id,
      kind: s.kind,
      status: s.status,
      note: s.note,
      project: p
        ? {
            id: p.id,
            code: p.code,
            name: p.name,
            customer: p.customer,
            startDate: p.startDate ? fromDbDate(p.startDate) : null,
            endDate: p.endDate ? fromDbDate(p.endDate) : null,
          }
        : {
            id: s.projectId,
            code: "",
            name: "",
            customer: null,
            startDate: null,
            endDate: null,
          },
      categories: sheet.categories.map((x) => ({
        category: x.category,
        budget: x.budget.toFixed(scale),
        actual: x.actual.toFixed(scale),
        remaining: x.remaining.toFixed(scale),
        usedPercent: x.usedPercent?.toFixed(1) ?? null,
        over: x.over,
      })),
      totals: {
        budget: sheet.budget.toFixed(scale),
        cost: sheet.cost.toFixed(scale),
        revenue: sheet.revenue.toFixed(scale),
        margin: sheet.margin.toFixed(scale),
        marginPercent: sheet.marginPercent?.toFixed(1) ?? null,
      },
      overruns: sheet.overruns,
      byAccount: sheet.byAccount
        .map((b) => ({
          account: acc(b.accountId)!,
          category: b.category,
          amount: b.amount.toFixed(scale),
        }))
        .sort((a, b) => a.account.code.localeCompare(b.account.code)),
      categoryAccounts: s.categoryAccounts.map((x) => ({
        account: acc(x.accountId)!,
        category: x.category,
      })),
      service:
        s.kind === "SERVICE"
          ? {
              unit: s.serviceUnit,
              plannedUnits: s.plannedUnits,
              delivered: units.toFixed(),
              unitCost: sheet.unitCost?.toFixed(4) ?? null,
              budgetUnitCost: sheet.budgetUnitCost?.toFixed(4) ?? null,
              deliveries: s.deliveries.map((d) => ({
                date: fromDbDate(d.date),
                units: d.units,
                note: d.note,
              })),
            }
          : null,
      contract:
        s.kind === "CONTRACT"
          ? {
              value: s.contractValue,
              estimatedCost: s.estimatedCost,
              estimateUsed: s.estimatedCost ?? sheet.budget.toFixed(scale),
              accounts: {
                revenue: acc(s.revenueAccountId),
                asset: acc(s.contractAssetAccountId),
                liability: acc(s.contractLiabilityAccountId),
              },
              now: c
                ? {
                    percentComplete: c.percentComplete.toFixed(2),
                    earned: c.earned.toFixed(scale),
                    adjustment: c.adjustment.toFixed(scale),
                    assetAfter: c.assetAfter.toFixed(scale),
                    liabilityAfter: c.liabilityAfter.toFixed(scale),
                    expectedLoss: c.expectedLoss?.toFixed(scale) ?? null,
                    issues: c.issues,
                  }
                : null,
              recognitions: s.recognitions.map((r) => ({
                ...r,
                date: fromDbDate(r.date),
                createdAt: r.createdAt,
              })),
            }
          : null,
      stockIssued: issued.map((m) => {
        const i = items.get(m.itemId);
        return {
          id: m.id,
          number: m.number,
          date: fromDbDate(m.date),
          item: i
            ? { id: i.id, code: i.code, name: i.name, unit: i.unit }
            : { id: m.itemId, code: "", name: "", unit: "" },
          quantity: new D(m.quantity).negated().toFixed(),
          value: new D(m.value).negated().toFixed(scale),
        };
      }),
      can: this.can(org),
    };
  }

  private async checkInput(
    org: JobOrg,
    input: Omit<SheetInput, "projectId">,
    errors: string[],
  ) {
    const budget = Object.fromEntries(
      Object.entries(input.budget ?? {})
        .filter(([, v]) => v != null && String(v).trim() !== "")
        .map(([k, v]) => [k, String(v).trim()]),
    );
    errors.push(
      ...jobSheetIssues({
        kind: input.kind,
        budget,
        plannedUnits: input.plannedUnits,
        serviceUnit: input.serviceUnit,
        contractValue: input.contractValue,
        estimatedCost: input.estimatedCost,
      }),
    );
    const chart = await this.chart([
      ...(input.categoryAccounts ?? []).map((c) => c.accountId),
      input.revenueAccountId,
      input.contractAssetAccountId,
      input.contractLiabilityAccountId,
    ]);
    for (const c of input.categoryAccounts ?? []) {
      const a = chart.get(c.accountId);
      if (!a || a.type !== "EXPENSE")
        errors.push("Only expense accounts can be put in a cost category");
      if (!(JOB_COST_CATEGORIES as readonly string[]).includes(c.category))
        errors.push(`${c.category} is not a cost category`);
    }
    if (input.kind === "CONTRACT") {
      const ok = (
        id: string | null | undefined,
        rule: (a: Acc) => boolean,
        msg: string,
      ) => {
        const a = id ? chart.get(id) : undefined;
        if (!a || !a.isPostable || !rule(a)) errors.push(msg);
      };
      ok(
        input.revenueAccountId,
        (a) => a.type === "REVENUE",
        "Choose the revenue account contract revenue is recognised in",
      );
      ok(
        input.contractAssetAccountId,
        (a) => a.type === "ASSET",
        "Choose an asset account for revenue earned but not yet billed (contract asset)",
      );
      ok(
        input.contractLiabilityAccountId,
        (a) => a.type === "LIABILITY",
        "Choose a liability account for amounts billed before they are earned (contract liability)",
      );
    }
    const clean = (v: string | null | undefined) =>
      v?.trim() ? new D(v.trim()).toFixed() : null;
    return {
      kind: input.kind,
      budget: Object.fromEntries(
        Object.entries(budget)
          .filter(([k]) =>
            (JOB_COST_CATEGORIES as readonly string[]).includes(k),
          )
          .map(([k, v]) => [k, /^\d/.test(v) ? new D(v).toFixed() : v]),
      ),
      categoryAccounts: input.categoryAccounts ?? [],
      serviceUnit:
        input.kind === "SERVICE" ? input.serviceUnit?.trim() || null : null,
      plannedUnits:
        input.kind === "SERVICE" && /^\d/.test(input.plannedUnits?.trim() ?? "")
          ? clean(input.plannedUnits)
          : null,
      contractValue:
        input.kind === "CONTRACT" &&
        /^\d/.test(input.contractValue?.trim() ?? "")
          ? clean(input.contractValue)
          : null,
      estimatedCost:
        input.kind === "CONTRACT" &&
        /^\d/.test(input.estimatedCost?.trim() ?? "")
          ? clean(input.estimatedCost)
          : null,
      revenueAccountId:
        input.kind === "CONTRACT" ? (input.revenueAccountId ?? null) : null,
      contractAssetAccountId:
        input.kind === "CONTRACT"
          ? (input.contractAssetAccountId ?? null)
          : null,
      contractLiabilityAccountId:
        input.kind === "CONTRACT"
          ? (input.contractLiabilityAccountId ?? null)
          : null,
      note: input.note?.trim() || null,
    };
  }

  async create(org: JobOrg, actorId: string, input: SheetInput) {
    const errors: string[] = [];
    const p = (await this.projects(org.id, [input.projectId])).get(
      input.projectId,
    );
    if (!p) errors.push("Choose a project from Departments and projects");
    else if (!p.isActive) errors.push(`${p.code} is no longer active`);
    const values = await this.checkInput(org, input, errors);
    if (
      !errors.length &&
      (await this.store
        .collection(jobCostSheets)
        .findOne({ projectId: input.projectId }))
    )
      errors.push(`${p!.code} already has a cost sheet`);
    if (errors.length) this.invalid(errors);
    return this.prisma.$transaction(async (tx) => {
      const now = new Date();
      const id = (
        await this.store.collection(jobCostSheets).insertOne({
          orgId: org.id,
          projectId: input.projectId,
          ...values,
          deliveries: [],
          recognitions: [],
          status: "OPEN",
          createdById: actorId,
          createdAt: now,
          updatedAt: now,
        })
      ).id;
      await this.audit.append(tx, {
        orgId: org.id,
        actorId,
        action: "job_cost_sheet.created",
        entityType: "job_cost_sheet",
        entityId: id,
        data: { project: p!.code, kind: input.kind, budget: values.budget },
      });
      return { id };
    });
  }

  async update(
    org: JobOrg,
    actorId: string,
    id: string,
    input: Omit<SheetInput, "projectId"> & { status?: "OPEN" | "CLOSED" },
  ) {
    const s = await this.find(id);
    const errors: string[] = [];
    if (input.kind !== s.kind && (s.deliveries.length || s.recognitions.length))
      errors.push(
        "Units or revenue have been recorded on this sheet; its costing cannot change",
      );
    if (input.status && input.status !== s.status)
      errors.push(
        "Close or reopen the project from its closure page, which checks what is left first",
      );
    const values = await this.checkInput(org, input, errors);
    if (errors.length) this.invalid(errors);
    await this.prisma.$transaction(async (tx) => {
      const r = await this.store
        .collection(jobCostSheets)
        .updateOne(
          { id, updatedAt: s.updatedAt },
          {
            $set: {
              ...values,
              status: input.status ?? s.status,
              updatedAt: new Date(),
            },
          },
        );
      if (!r.matched)
        throw new DomainError(
          "SHEET_CHANGED",
          "The sheet changed while you were editing it; reload and try again",
          HttpStatus.CONFLICT,
        );
      await this.audit.append(tx, {
        orgId: org.id,
        actorId,
        action: "job_cost_sheet.updated",
        entityType: "job_cost_sheet",
        entityId: id,
        data: {
          kind: values.kind,
          budget: values.budget,
          status: input.status ?? s.status,
        },
      });
    });
    return this.get(org, id);
  }

  /** SERVICE: record units delivered. */
  async deliver(
    org: JobOrg,
    actorId: string,
    id: string,
    input: { date: string; units: string; note?: string | null },
  ) {
    const s = await this.find(id);
    const errors: string[] = [];
    if (s.kind !== "SERVICE")
      errors.push("Units are recorded only on service costing sheets");
    if (s.status !== "OPEN") errors.push("This sheet is closed");
    const u = input.units?.trim() ?? "";
    if (!/^-?\d{1,12}(\.\d{1,4})?$/.test(u) || new D(u).isZero())
      errors.push(
        "Give the units delivered, such as 40 (a negative number corrects an earlier entry)",
      );
    else if (this.units(s).plus(u).lt(0))
      errors.push("That would take the units delivered below zero");
    if (input.date > todayIso())
      errors.push("Units cannot be recorded for a future date");
    if (errors.length) this.invalid(errors);
    await this.prisma.$transaction(async (tx) => {
      const r = await this.store
        .collection(jobCostSheets)
        .updateOne(
          { id, updatedAt: s.updatedAt },
          {
            $set: {
              deliveries: [
                ...s.deliveries,
                {
                  date: toDbDate(input.date),
                  units: new D(u).toFixed(),
                  note: input.note?.trim() || null,
                  createdById: actorId,
                  createdAt: new Date(),
                },
              ],
              updatedAt: new Date(),
            },
          },
        );
      if (!r.matched)
        throw new DomainError(
          "SHEET_CHANGED",
          "The sheet changed meanwhile; try again",
          HttpStatus.CONFLICT,
        );
      await this.audit.append(tx, {
        orgId: org.id,
        actorId,
        action: "job_cost_sheet.units_recorded",
        entityType: "job_cost_sheet",
        entityId: id,
        data: { date: input.date, units: new D(u).toFixed() },
      });
    });
    return this.get(org, id);
  }

  /** CONTRACT: post revenue up to the stage of completion against the contract asset or liability. */
  async recognise(
    org: JobOrg,
    actorId: string,
    id: string,
    input: { date: string },
  ) {
    const scale = this.scale(org);
    if (input.date > todayIso())
      this.invalid(["Revenue cannot be recognised for a future date"]);
    await this.prisma.$transaction(async (tx) => {
      await holdLock(`job-cost-sheet:${id}`);
      const s = await this.find(id);
      if (s.kind !== "CONTRACT")
        this.invalid([
          "Revenue is recognised by stage of completion only on contract costing sheets",
        ]);
      if (s.status !== "OPEN") this.invalid(["This sheet is closed"]);
      const sheet = this.compute(
        org,
        s,
        (await this.ledger(org.id, s.projectId)).lines,
      );
      const c = this.contract(org, s, sheet)!;
      if (c.adjustment.isZero() || c.issues.length)
        this.invalid(c.issues, "NOTHING_TO_RECOGNISE");
      const p = (await this.projects(org.id, [s.projectId])).get(s.projectId)!;
      const label = `${p.code} revenue to ${c.percentComplete.toFixed(2)}% complete`;
      const line = (
        accountId: string,
        amount: InstanceType<typeof D>,
        debitWhenPositive: boolean,
      ) =>
        amount.isZero()
          ? []
          : [
              {
                accountId,
                [amount.gt(0) === debitWhenPositive ? "debit" : "credit"]:
                  amount.abs().toFixed(scale),
                description: label,
                projectId: s.projectId,
              },
            ];
      const entry = await this.journals.postSystemEntry(
        tx,
        org,
        { id: actorId },
        {
          date: input.date,
          source: "ACCRUAL",
          memo: label,
          reference: p.code,
          lines: [
            ...line(s.contractAssetAccountId!, c.assetChange, true),
            ...line(s.contractLiabilityAccountId!, c.liabilityChange, false),
            ...line(s.revenueAccountId!, c.adjustment, false),
          ],
        },
      );
      const r = await this.store.collection(jobCostSheets).updateOne(
        { id, updatedAt: s.updatedAt },
        {
          $set: {
            recognitions: [
              ...s.recognitions,
              {
                date: toDbDate(input.date),
                percentComplete: c.percentComplete.toFixed(2),
                earned: c.earned.toFixed(scale),
                adjustment: c.adjustment.toFixed(scale),
                assetAfter: c.assetAfter.toFixed(scale),
                liabilityAfter: c.liabilityAfter.toFixed(scale),
                entryId: entry.id,
                createdById: actorId,
                createdAt: new Date(),
              },
            ],
            updatedAt: new Date(),
          },
        },
      );
      if (!r.matched)
        throw new DomainError(
          "SHEET_CHANGED",
          "The sheet changed meanwhile; try again",
          HttpStatus.CONFLICT,
        );
      await this.audit.append(tx, {
        orgId: org.id,
        actorId,
        action: "job_cost_sheet.revenue_recognised",
        entityType: "job_cost_sheet",
        entityId: id,
        data: {
          date: input.date,
          percentComplete: c.percentComplete.toFixed(2),
          adjustment: c.adjustment.toFixed(scale),
          entryNumber: entry.entryNumber,
        },
      });
    });
    return this.get(org, id);
  }

  /** Accounts the forms offer. */
  async accountChoices() {
    const all = (await this.store
      .collection(accounts)
      .find(
        { isActive: true, isPostable: true },
        { sort: { code: 1 } },
      )) as unknown as Acc[];
    const pick = (ok: (a: Acc) => boolean) =>
      all
        .filter(ok)
        .map((a) => ({
          id: a.id,
          code: a.code,
          name: a.name,
          subtype: a.subtype,
        }));
    return {
      expense: pick((a) => a.type === "EXPENSE"),
      revenue: pick((a) => a.type === "REVENUE"),
      asset: pick(
        (a) =>
          a.type === "ASSET" &&
          ![
            "BANK",
            "CASH",
            "FIXED_ASSET",
            "ACCUMULATED_DEPRECIATION",
            "INVENTORY",
          ].includes(a.subtype ?? ""),
      ),
      liability: pick((a) => a.type === "LIABILITY"),
    };
  }
}
