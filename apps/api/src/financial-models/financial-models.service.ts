import { HttpStatus, Injectable, NotFoundException } from "@nestjs/common";
import {
  D,
  commandFigures,
  compareModelRuns,
  minorUnits,
  modelBreakEven,
  modelIssues,
  modelOpeningFromBalances,
  modelSensitivity,
  rollUpModel,
  runFinancialModel,
  shiftModelMonth,
  unitEconomics,
  type Dec,
  type ModelAssumptions,
  type ModelMonth,
  type ModelOpening,
} from "@talk2tax/accounting-engine";
import { AuditService } from "../audit/audit.service";
import type { OrgContext } from "../auth/decorators";
import { todayIso, toDbDate } from "../common/dates";
import { DocumentStoreService } from "../common/document-store.service";
import { DomainError } from "../common/errors";
import { PrismaService } from "../common/prisma.service";
import { accounts } from "../db/collections/chart";
import {
  financialModels,
  type FinancialModelDoc,
  type FinancialModelVersion,
} from "../db/collections/financial-models";
import { lineSums, postedBetween } from "../db/ledger-queries";

type Acc = { id: string; type: string; subtype: string | null };
type Scenario = FinancialModelVersion["scenario"];
export interface VersionInput {
  scenario: Scenario;
  note: string;
  assumptions: ModelAssumptions;
  /** Hand-entered opening balances; left out, they are read from the books at the end of last month. */
  opening?: ModelOpening | null;
}

const ref = (n: number) => `FM-${String(n).padStart(3, "0")}`;
const monthEnd = (ym: string) => {
  const [y, m] = ym.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
};

/**
 * Three-statement financial models (FPA-005 to FPA-034): driver-based projections whose
 * assumptions flow through the income statement, balance sheet and cash flow, opened from the
 * books, kept as immutable versions, compared, stressed driver by driver and rolled forward.
 */
@Injectable()
export class FinancialModelsService {
  constructor(
    private readonly store: DocumentStoreService,
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private invalid(issues: string[]): never {
    throw new DomainError(
      "INVALID_MODEL",
      issues.join("; "),
      HttpStatus.UNPROCESSABLE_ENTITY,
      { issues },
    );
  }

  private async chart() {
    return new Map(
      (
        (await this.store.collection(accounts).find({})) as unknown as Acc[]
      ).map((a) => [a.id, a]),
    );
  }

  private async movements(
    orgId: string,
    from: string | null,
    to: string,
    types: string[],
    excludeClosing = false,
  ) {
    const chart = await this.chart();
    const rows = await lineSums(this.store, orgId, {
      entry: postedBetween(from ? toDbDate(from) : null, toDbDate(to), {
        excludeClosing,
      }),
      by: { accountId: "lines.accountId" },
    });
    return rows.flatMap((r) => {
      const a = chart.get(String(r.key.accountId));
      return a && types.includes(a.type)
        ? [
            {
              type: a.type,
              subtype: a.subtype,
              debit: r.debit.toFixed(),
              credit: r.credit.toFixed(),
            },
          ]
        : [];
    });
  }

  /** The opening balance sheet at a date, read from posted journals. */
  async openingAt(org: OrgContext, asOf: string): Promise<ModelOpening> {
    return modelOpeningFromBalances(
      await this.movements(org.id, null, asOf, ["ASSET", "LIABILITY"]),
    );
  }

  /** A starting point from the books: last month's closing balances and the last three months' run rate. */
  async suggestion(org: OrgContext) {
    const thisMonth = todayIso().slice(0, 7);
    const last = shiftModelMonth(thisMonth, -1);
    const asOf = monthEnd(last);
    const opening = await this.openingAt(org, asOf);
    const pl = commandFigures(
      await this.movements(
        org.id,
        `${shiftModelMonth(thisMonth, -3)}-01`,
        asOf,
        ["REVENUE", "EXPENSE"],
        true,
      ),
    );
    const scale = minorUnits(org.functionalCurrency);
    const avg = (d: Dec) => d.div(3).toFixed(scale);
    const revenue = pl.revenue.div(3);
    const cogs = pl.costOfSales.div(3);
    const days = (bal: string, flow: Dec, fallback: number) =>
      flow.gt(0)
        ? Math.min(365, Math.round(new D(bal).div(flow).times(30).toNumber()))
        : fallback; // not money (day counts)
    const assumptions: ModelAssumptions = {
      startMonth: thisMonth,
      months: 12,
      monthlyRevenue: avg(pl.revenue),
      revenueGrowthPercent: "0",
      grossMarginPercent: pl.revenue.gt(0)
        ? pl.grossProfit.div(pl.revenue).times(100).toFixed(1)
        : "50",
      opex: pl.operatingExpenses.gt(0)
        ? [
            {
              name: "Operating costs (last 3 months' average)",
              monthly: avg(pl.operatingExpenses),
              yearlyIncreasePercent: "0",
            },
          ]
        : [],
      headcount: [],
      capex: [],
      existingDepreciation: avg(pl.depreciation),
      receivableDays: days(opening.receivables, revenue, 30),
      inventoryDays: days(opening.inventory, cogs, 0),
      payableDays: days(opening.payables, cogs, 30),
      taxRatePercent: "25",
      interestRatePercent: "0",
      debtRepaymentMonthly: "0",
    };
    return {
      opening,
      openingAsOf: asOf,
      assumptions,
      basis: `Opening balances at ${asOf}; revenue, margin and costs are the average of the three months to then. The tax rate is a placeholder: set yours.`,
    };
  }

  private async load(id: string) {
    const m = await this.store.collection(financialModels).findById(id);
    if (!m)
      throw new NotFoundException({
        error: "NOT_FOUND",
        message: "Financial model not found",
      });
    return m;
  }

  private versionOf(m: FinancialModelDoc, n?: number) {
    const v =
      n == null
        ? m.versions[m.versions.length - 1]
        : m.versions.find((x) => x.version === n);
    if (!v)
      throw new NotFoundException({
        error: "NOT_FOUND",
        message: `Version ${n} not found`,
      });
    return v;
  }

  private run(v: FinancialModelVersion) {
    return runFinancialModel(
      v.opening as unknown as ModelOpening,
      v.assumptions as unknown as ModelAssumptions,
    );
  }

  private money(org: OrgContext) {
    const scale = minorUnits(org.functionalCurrency);
    const f = (x: Dec) => x.toFixed(scale);
    const obj = (o: Record<string, Dec>) =>
      Object.fromEntries(Object.entries(o).map(([k, v]) => [k, f(v)]));
    return { f, obj };
  }

  private async fiscalStart(org: OrgContext) {
    const o = await this.prisma.organization.findUniqueOrThrow({
      where: { id: org.id },
      select: { fiscalYearStartMonth: true },
    });
    return o.fiscalYearStartMonth;
  }

  private summary(m: FinancialModelDoc) {
    const v = m.versions[m.versions.length - 1]!;
    const a = v.assumptions as unknown as ModelAssumptions;
    return {
      id: m.id,
      reference: ref(m.number),
      name: m.name,
      versions: m.versions.length,
      scenario: v.scenario,
      startMonth: a.startMonth,
      months: a.months,
      updatedAt: m.updatedAt,
    };
  }

  async list() {
    const all = await this.store
      .collection(financialModels)
      .find({}, { sort: { updatedAt: -1 } });
    return all.map((m) => this.summary(m));
  }

  async get(org: OrgContext, id: string, version?: number) {
    const m = await this.load(id);
    const v = this.versionOf(m, version);
    const r = this.run(v);
    const { f, obj } = this.money(org);
    const fy = await this.fiscalStart(org);
    const month = (x: ModelMonth) => ({
      month: x.month,
      headcount: x.headcount,
      income: obj(x.income),
      balance: obj(x.balance),
      cashFlow: obj(x.cashFlow),
    });
    const be = modelBreakEven(r, v.assumptions as unknown as ModelAssumptions);
    return {
      ...this.summary(m),
      version: { ...v, assumptions: v.assumptions, opening: v.opening },
      history: m.versions.map((x) => ({
        version: x.version,
        scenario: x.scenario,
        note: x.note,
        createdAt: x.createdAt,
        startMonth: (x.assumptions as unknown as ModelAssumptions).startMonth,
      })),
      openingEquity: f(r.openingEquity),
      balanced: r.balanced,
      months: r.months.map(month),
      quarters: rollUpModel(r.months, "QUARTER", fy).map((q) => ({
        period: q.period,
        months: q.months,
        income: obj(q.income),
        cashFlow: obj(q.cashFlow),
        balance: obj(q.balance),
      })),
      years: rollUpModel(r.months, "YEAR", fy).map((q) => ({
        period: q.period,
        months: q.months,
        income: obj(q.income),
        cashFlow: obj(q.cashFlow),
        balance: obj(q.balance),
      })),
      breakEven: {
        ...be,
        breakEvenMonthlyRevenue: be.breakEvenMonthlyRevenue
          ? f(be.breakEvenMonthlyRevenue)
          : null,
      },
    };
  }

  private checked(input: VersionInput, opening: ModelOpening) {
    const issues = modelIssues(input.assumptions, opening);
    if (!input.note.trim()) issues.push("Say what this version is for");
    if (issues.length) this.invalid(issues);
  }

  async create(
    org: OrgContext,
    actorId: string,
    input: VersionInput & { name: string },
  ) {
    const asOf = input.opening
      ? null
      : monthEnd(shiftModelMonth(input.assumptions.startMonth, -1));
    const opening = input.opening ?? (await this.openingAt(org, asOf!));
    this.checked(input, opening);
    const number = await this.store.nextTenantSequence("financial_model");
    const now = new Date();
    const m = await this.store.collection(financialModels).insertOne({
      number,
      name: input.name.trim(),
      versions: [
        {
          version: 1,
          scenario: input.scenario,
          note: input.note.trim(),
          assumptions: input.assumptions as never,
          opening: opening as never,
          openingAsOf: asOf,
          createdById: actorId,
          createdAt: now,
        },
      ],
      createdById: actorId,
      createdAt: now,
      updatedAt: now,
    });
    await this.log(org, actorId, "financial_model.created", m, {
      name: m.name,
      scenario: input.scenario,
      openingAsOf: asOf,
    });
    return this.get(org, m.id);
  }

  private async log(
    org: OrgContext,
    actorId: string,
    action: string,
    m: Pick<FinancialModelDoc, "id" | "number">,
    data: Record<string, unknown>,
  ) {
    await this.prisma.$transaction((tx) =>
      this.audit.append(tx, {
        orgId: org.id,
        actorId,
        action,
        entityType: "financial_model",
        entityId: m.id,
        data: { reference: ref(m.number), ...data },
      }),
    );
  }

  /** A new version: the earlier ones stay as they were (FPA-022). */
  async addVersion(
    org: OrgContext,
    actorId: string,
    id: string,
    input: VersionInput & { refreshOpening?: boolean },
  ) {
    const m = await this.load(id);
    const prev = m.versions[m.versions.length - 1]!;
    let opening = input.opening ?? (prev.opening as unknown as ModelOpening);
    let asOf = input.opening ? null : prev.openingAsOf;
    if (input.refreshOpening) {
      asOf = monthEnd(shiftModelMonth(input.assumptions.startMonth, -1));
      opening = await this.openingAt(org, asOf);
    }
    this.checked(input, opening);
    const v: FinancialModelVersion = {
      version: prev.version + 1,
      scenario: input.scenario,
      note: input.note.trim(),
      assumptions: input.assumptions as never,
      opening: opening as never,
      openingAsOf: asOf,
      createdById: actorId,
      createdAt: new Date(),
    };
    const r = await this.store
      .collection(financialModels)
      .updateOne(
        { id, "versions.version": { $ne: v.version } },
        { $push: { versions: v }, $set: { updatedAt: new Date() } },
      );
    if (!r.modified)
      throw new DomainError(
        "VERSION_CONFLICT",
        "Someone saved a version at the same time; reload and try again",
        HttpStatus.CONFLICT,
      );
    await this.log(org, actorId, "financial_model.version_added", m, {
      version: v.version,
      scenario: v.scenario,
      note: v.note,
    });
    return this.get(org, id);
  }

  /**
   * A rolling forecast (FPA-005): the latest version moved to start this month, opened from the
   * books at the end of last month, over the same number of months.
   */
  async rollForward(org: OrgContext, actorId: string, id: string) {
    const m = await this.load(id);
    const prev = m.versions[m.versions.length - 1]!;
    const a = prev.assumptions as unknown as ModelAssumptions;
    const start = todayIso().slice(0, 7);
    if (a.startMonth >= start)
      throw new DomainError(
        "ALREADY_CURRENT",
        "The latest version already starts this month or later",
        HttpStatus.CONFLICT,
      );
    return this.addVersion(org, actorId, id, {
      scenario: prev.scenario,
      note: `Rolled forward to ${start}`,
      assumptions: { ...a, startMonth: start },
      refreshOpening: true,
    });
  }

  async compare(org: OrgContext, id: string, a: number, b: number) {
    const m = await this.load(id);
    const { f } = this.money(org);
    const rows = compareModelRuns(
      this.run(this.versionOf(m, a)),
      this.run(this.versionOf(m, b)),
    );
    return {
      a,
      b,
      rows: rows.map((r) => ({
        metric: r.metric,
        a: r.metric === "endingHeadcount" ? r.a.toFixed(0) : f(r.a),
        b: r.metric === "endingHeadcount" ? r.b.toFixed(0) : f(r.b),
        change:
          r.metric === "endingHeadcount" ? r.change.toFixed(0) : f(r.change),
      })),
    };
  }

  async sensitivity(
    org: OrgContext,
    id: string,
    version: number | undefined,
    step: number,
  ) {
    const m = await this.load(id);
    const v = this.versionOf(m, version);
    const s = modelSensitivity(
      v.opening as unknown as ModelOpening,
      v.assumptions as unknown as ModelAssumptions,
      step,
    );
    const { f } = this.money(org);
    const t = (x: { netIncome: Dec; endingCash: Dec; lowestCash: Dec }) => ({
      netIncome: f(x.netIncome),
      endingCash: f(x.endingCash),
      lowestCash: f(x.lowestCash),
    });
    return {
      version: v.version,
      stepPercent: step,
      base: t(s.base),
      rows: s.rows.map((r) => ({
        driver: r.driver,
        low: t(r.low),
        high: t(r.high),
        netIncomeSwing: f(r.netIncomeSwing),
        endingCashSwing: f(r.endingCashSwing),
      })),
    };
  }

  unitEconomics(
    org: OrgContext,
    input: {
      revenuePerCustomerMonthly: string;
      grossMarginPercent: string;
      monthlyChurnPercent: string;
      acquisitionCost: string;
    },
  ) {
    const u = unitEconomics(input);
    const { f } = this.money(org);
    return {
      contributionPerMonth: f(u.contributionPerMonth),
      lifetimeMonths: u.lifetimeMonths?.toFixed(1) ?? null,
      lifetimeValue: u.lifetimeValue ? f(u.lifetimeValue) : null,
      ltvToCac: u.ltvToCac?.toFixed(2) ?? null,
      paybackMonths: u.paybackMonths?.toFixed(1) ?? null,
      healthy: u.healthy,
    };
  }
}
