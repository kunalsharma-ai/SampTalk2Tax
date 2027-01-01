import { Injectable, NotFoundException } from "@nestjs/common";
import {
  budgetSimulation,
  fiscalYearForDate,
  minorUnits,
} from "@talk2tax/accounting-engine";
import { BudgetsService } from "../budgets/budgets.service";
import { PrismaService } from "../common/prisma.service";
import { TwinService } from "./twin.service";

const STATUS_ORDER: Record<string, number> = {
  APPROVED: 0,
  SUBMITTED: 1,
  DRAFT: 2,
  SUPERSEDED: 3,
};

/**
 * Budget simulations (WAR-007): a saved scenario's projection against a budget, month by month.
 * The scenario is re-run against the latest actuals, as on its page; the budget is read as saved.
 * Nothing is written.
 */
@Injectable()
export class BudgetSimulationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly twin: TwinService,
    private readonly budgets: BudgetsService,
  ) {}

  async simulate(orgId: string, scenarioId: string, budgetId?: string) {
    const org = await this.prisma.organization.findUniqueOrThrow({
      where: { id: orgId },
      select: { functionalCurrency: true, fiscalYearStartMonth: true },
    });
    const scale = minorUnits(org.functionalCurrency);
    const detail = await this.twin.get(orgId, scenarioId);
    const projected = detail.result.projection.months;
    const years = [
      ...new Set(
        projected.map((m) =>
          fiscalYearForDate(`${m.month}-01`, org.fiscalYearStartMonth),
        ),
      ),
    ];
    const list = years.length
      ? await this.prisma.budget.findMany({
          where: { orgId, fiscalYear: { in: years } },
          orderBy: [{ fiscalYear: "asc" }, { version: "desc" }],
        })
      : [];
    const budgets = list.map((b) => ({
      id: b.id,
      fiscalYear: b.fiscalYear,
      version: b.version,
      name: b.name,
      status: b.status as string,
    }));
    let chosen = budgetId ? budgets.find((b) => b.id === budgetId) : undefined;
    if (budgetId && !chosen)
      throw new NotFoundException({
        error: "NOT_FOUND",
        message:
          "That budget does not cover any month of this scenario. Choose one from the list.",
      });
    if (!chosen) {
      // The first fiscal year the scenario reaches that has a budget: its approved version, else its newest.
      const firstYear = budgets[0]?.fiscalYear;
      chosen = budgets
        .filter((b) => b.fiscalYear === firstYear)
        .sort(
          (a, b) =>
            STATUS_ORDER[a.status] - STATUS_ORDER[b.status] ||
            b.version - a.version,
        )[0];
    }
    const base = {
      currency: org.functionalCurrency,
      scenario: {
        id: detail.scenario.id,
        name: detail.scenario.name,
        version: detail.scenario.version,
        status: detail.scenario.status,
      },
      projectedFrom: projected[0]?.month ?? null,
      projectedTo: projected[projected.length - 1]?.month ?? null,
      budgets,
    };
    if (!chosen) return { ...base, budget: null, simulation: null };
    const b = await this.budgets.get(orgId, chosen.id);
    const simulation = budgetSimulation({
      scenario: projected,
      noChange: detail.baseline.projection.months,
      budget: {
        months: b.periods.map((p) => p.startDate.slice(0, 7)),
        revenue: b.totals.revenue,
        expenses: b.totals.expenses,
      },
      scale,
    });
    return { ...base, budget: chosen, simulation };
  }
}
