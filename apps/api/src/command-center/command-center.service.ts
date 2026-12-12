import { HttpStatus, Injectable } from "@nestjs/common";
import {
  cashRunway,
  commandBalances,
  commandFigures,
  type CommandMetric,
  customerSegments,
  type CustomerSegment,
  D,
  type Dec,
  explainMetric,
  type LedgerMovement,
  minorUnits,
  periodChange,
  previousPeriodOf,
  trendForecast,
} from "@talk2tax/accounting-engine";
import { AlertsService } from "../alerts/alerts.service";
import type { OrgContext } from "../auth/decorators";
import { CfoService } from "../cfo/cfo.service";
import { fromDbDate, todayIso, toDbDate } from "../common/dates";
import { DocumentStoreService } from "../common/document-store.service";
import { DomainError } from "../common/errors";
import { PrismaService } from "../common/prisma.service";
import { accounts } from "../db/collections/chart";
import { financialTags } from "../db/collections/financial-tags";
import { journalEntries } from "../db/collections/ledger";
import { lineSums, postedBetween } from "../db/ledger-queries";
import { KpisService } from "../kpis/kpis.service";
import { ReportsService } from "../reports/reports.service";

export interface CommandFilters {
  from?: string;
  to?: string;
  departmentId?: string;
  projectId?: string;
  tagKey?: string;
  tagValue?: string;
  segment?: CustomerSegment;
  currency?: string;
}

type Acc = {
  id: string;
  code: string;
  name: string;
  type: string;
  subtype: string | null;
};

const shiftMonth = (m: string, by: number) => {
  const [y, mo] = m.split("-").map(Number) as [number, number];
  const d = new Date(Date.UTC(y, mo - 1 + by, 1));
  return d.toISOString().slice(0, 7);
};
const monthEnd = (m: string) => {
  const [y, mo] = m.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(y, mo, 0)).toISOString().slice(0, 10);
};

/**
 * The CEO command centre (CMD-001 to CMD-038). One read of the books for a period and a slice of
 * the business; every widget comes from the same filters, so they always agree (CMD-031). Balance
 * sheet figures (cash, receivables, payables, tax, working capital) are for the whole organisation
 * at the period end: departments, projects and business units are profit and loss tags.
 */
@Injectable()
export class CommandCenterService {
  constructor(
    private readonly store: DocumentStoreService,
    private readonly prisma: PrismaService,
    private readonly kpis: KpisService,
    private readonly reports: ReportsService,
    private readonly cfo: CfoService,
    private readonly alerts: AlertsService,
  ) {}

  private invalid(message: string, code = "INVALID_FILTER"): never {
    throw new DomainError(code, message, HttpStatus.UNPROCESSABLE_ENTITY);
  }

  private async chart() {
    return new Map(
      (
        (await this.store.collection(accounts).find({})) as unknown as Acc[]
      ).map((a) => [a.id, a]),
    );
  }

  /** The period: the fiscal year to date unless given. */
  private async period(org: OrgContext, f: CommandFilters) {
    const today = todayIso();
    const o = await this.prisma.organization.findUniqueOrThrow({
      where: { id: org.id },
      select: { fiscalYearStartMonth: true, countryCode: true, name: true },
    });
    let from = f.from;
    let to = f.to ?? today;
    if (!from) {
      const m = Number(today.slice(5, 7)); // not money
      const y = Number(today.slice(0, 4)); // not money
      const startYear = m >= o.fiscalYearStartMonth ? y : y - 1;
      from = `${startYear}-${String(o.fiscalYearStartMonth).padStart(2, "0")}-01`;
    }
    if (from > to) this.invalid("The start of the period is after its end");
    if (to > today) to = today;
    return { from, to, org: o };
  }

  private lineFilter(
    f: CommandFilters,
    except?: "departmentId" | "projectId" | "tag",
  ) {
    const line: Record<string, unknown> = {};
    if (f.departmentId && except !== "departmentId")
      line.departmentId = f.departmentId;
    if (f.projectId && except !== "projectId") line.projectId = f.projectId;
    if (f.tagKey && f.tagValue && except !== "tag")
      line[`dimensions.${f.tagKey}`] = f.tagValue;
    return line;
  }

  private async plByAccount(
    orgId: string,
    from: string,
    to: string,
    line: Record<string, unknown>,
    extraBy: Record<string, string> = {},
  ) {
    return lineSums(this.store, orgId, {
      entry: postedBetween(toDbDate(from), toDbDate(to), {
        excludeClosing: true,
      }),
      line,
      by: { accountId: "lines.accountId", ...extraBy },
    });
  }

  private movements(
    rows: { key: Record<string, unknown>; debit: Dec; credit: Dec }[],
    chart: Map<string, Acc>,
    types: string[],
  ): LedgerMovement[] {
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

  /** Display currency: functional amounts divided by the latest rate (functional per unit). */
  private async converter(
    org: OrgContext,
    currency: string | undefined,
    to: string,
  ) {
    const functional = org.functionalCurrency;
    if (!currency || currency === functional)
      return {
        currency: functional,
        rate: null as string | null,
        rateDate: null as string | null,
        conv: (d: Dec) => d,
      };
    const row = await this.prisma.exchangeRate.findFirst({
      where: { orgId: org.id, currency, date: { lte: toDbDate(to) } },
      orderBy: { date: "desc" },
    });
    if (!row)
      this.invalid(
        `There is no exchange rate for ${currency} on or before ${to}; add one under Currencies`,
        "NO_RATE",
      );
    const rate = new D(row.rate.toFixed());
    return {
      currency,
      rate: rate.toFixed(),
      rateDate: fromDbDate(row.date),
      conv: (d: Dec) => new D(d).div(rate),
    };
  }

  async dashboard(org: OrgContext, userId: string, f: CommandFilters) {
    const { from, to, org: o } = await this.period(org, f);
    const prev = previousPeriodOf(from, to);
    const cx = await this.converter(org, f.currency, to);
    const scale = minorUnits(cx.currency);
    const m = (d: Dec | string | null | undefined) =>
      d === null || d === undefined ? null : cx.conv(new D(d)).toFixed(scale);
    const chart = await this.chart();
    const line = this.lineFilter(f);
    const [cur, before] = await Promise.all([
      this.plByAccount(org.id, from, to, line),
      this.plByAccount(org.id, prev.from, prev.to, line),
    ]);
    const pl = commandFigures(
      this.movements(cur, chart, ["REVENUE", "EXPENSE"]),
    );
    const plPrev = commandFigures(
      this.movements(before, chart, ["REVENUE", "EXPENSE"]),
    );

    // Balances at the end of the period, whole organisation.
    const bal = await lineSums(this.store, org.id, {
      entry: postedBetween(null, toDbDate(to)),
      by: { accountId: "lines.accountId" },
    });
    const b = commandBalances(
      this.movements(bal, chart, ["ASSET", "LIABILITY"]),
    );
    // Cash change in each of the 3 months before the period end, for the runway.
    const endMonth = to.slice(0, 7);
    const cashIds = [...chart.values()]
      .filter(
        (a) =>
          a.type === "ASSET" && (a.subtype === "CASH" || a.subtype === "BANK"),
      )
      .map((a) => a.id);
    const cashMonths = cashIds.length
      ? await lineSums(this.store, org.id, {
          entry: postedBetween(
            toDbDate(`${shiftMonth(endMonth, -3)}-01`),
            toDbDate(monthEnd(shiftMonth(endMonth, -1))),
          ),
          line: { accountId: { $in: cashIds } },
          by: { month: { $dateToString: { date: "$date", format: "%Y-%m" } } },
        })
      : [];
    const changes = [1, 2, 3].map((k) => {
      const mm = shiftMonth(endMonth, -k);
      const r = cashMonths.find((x) => x.key.month === mm);
      return r ? r.debit.minus(r.credit) : new D(0);
    });
    const runway = cashRunway(b.cash, changes);

    // Monthly trend inside the period (at most 24 months shown) and a 3-month forecast.
    const byMonth = await lineSums(this.store, org.id, {
      entry: postedBetween(toDbDate(from), toDbDate(to), {
        excludeClosing: true,
      }),
      line,
      by: {
        accountId: "lines.accountId",
        month: { $dateToString: { date: "$date", format: "%Y-%m" } },
      } as never,
    });
    const months: string[] = [];
    for (let mm = from.slice(0, 7); mm <= endMonth; mm = shiftMonth(mm, 1))
      months.push(mm);
    const trend = months.slice(-24).map((mm) => {
      const fig = commandFigures(
        this.movements(
          byMonth.filter((r) => r.key.month === mm),
          chart,
          ["REVENUE", "EXPENSE"],
        ),
      );
      return {
        month: mm,
        revenue: fig.revenue,
        expenses: fig.revenue.plus(fig.otherIncome).minus(fig.netProfit),
        netProfit: fig.netProfit,
      };
    });
    // Forecast from complete months only (the current month is not over).
    const complete = trend
      .filter((t) => monthEnd(t.month) <= todayIso() && monthEnd(t.month) <= to)
      .slice(-6);
    const fRev = trendForecast(
      complete.map((t) => t.revenue),
      3,
      scale,
    );
    const fProfit = trendForecast(
      complete.map((t) => t.netProfit),
      3,
      scale,
    );
    const lastComplete = complete.at(-1)?.month ?? endMonth;
    const forecast = fRev
      ? fRev.map((r, i) => ({
          month: shiftMonth(lastComplete, i + 1),
          revenue: m(r),
          netProfit: m(fProfit![i]!),
        }))
      : [];

    // Slices: departments, projects, business units (a financial tag).
    const slice = async (
      by: Record<string, string>,
      except: "departmentId" | "projectId" | "tag",
    ) => {
      const rows = await this.plByAccount(
        org.id,
        from,
        to,
        this.lineFilter(f, except),
        by,
      );
      const out = new Map<string, LedgerMovement[]>();
      for (const r of rows) {
        const k = r.key.value as string | null | undefined;
        if (!k) continue;
        out.set(k, [
          ...(out.get(k) ?? []),
          ...this.movements([r], chart, ["REVENUE", "EXPENSE"]),
        ]);
      }
      return out;
    };
    const dims = await this.prisma.dimensionValue.findMany({
      where: { orgId: org.id },
      select: { id: true, code: true, name: true, type: true, isActive: true },
      orderBy: { code: "asc" },
    });
    const dimRows = async (type: "DEPARTMENT" | "PROJECT") => {
      const by = await slice(
        {
          value:
            type === "DEPARTMENT" ? "lines.departmentId" : "lines.projectId",
        },
        type === "DEPARTMENT" ? "departmentId" : "projectId",
      );
      return dims
        .filter((d) => d.type === type && by.has(d.id))
        .map((d) => {
          const fig = commandFigures(by.get(d.id)!);
          const expenses = fig.revenue
            .plus(fig.otherIncome)
            .minus(fig.netProfit);
          return {
            id: d.id,
            code: d.code,
            name: d.name,
            revenue: m(fig.revenue)!,
            expenses: m(expenses)!,
            profit: m(fig.netProfit)!,
            marginPercent: fig.revenue.gt(0)
              ? fig.netProfit.div(fig.revenue).times(100).toFixed(1)
              : null,
          };
        })
        .sort((a, b) => new D(b.profit).comparedTo(a.profit));
    };
    const tags = (await this.store
      .collection(financialTags)
      .find({ isActive: true }, { sort: { label: 1 } })) as {
      key: string;
      label: string;
      values: { code: string; name: string }[];
    }[];
    const unitTag =
      tags.find((t) => t.key === f.tagKey) ??
      tags.find((t) => /unit|division|segment/i.test(`${t.key} ${t.label}`)) ??
      tags[0] ??
      null;
    let units: {
      code: string;
      name: string;
      revenue: string;
      expenses: string;
      profit: string;
    }[] = [];
    if (unitTag) {
      const by = await slice(
        { value: `lines.dimensions.${unitTag.key}` },
        "tag",
      );
      units = unitTag.values
        .filter((v) => by.has(v.code))
        .map((v) => {
          const fig = commandFigures(by.get(v.code)!);
          return {
            code: v.code,
            name: v.name,
            revenue: m(fig.revenue)!,
            expenses: m(
              fig.revenue.plus(fig.otherIncome).minus(fig.netProfit),
            )!,
            profit: m(fig.netProfit)!,
          };
        });
    }

    // Customers and segments, vendors.
    const cust = await this.kpis.customerRevenue(org.id, from, to, 2, 1000);
    const custRows = [...cust.top];
    const countries = new Map(
      (
        await this.prisma.contact.findMany({
          where: { orgId: org.id, id: { in: custRows.map((c) => c.id) } },
          select: { id: true, countryCode: true },
        })
      ).map((c) => [c.id, c.countryCode ?? null]),
    );
    const segments = customerSegments(
      custRows.map((c) => ({
        id: c.id,
        revenue: c.revenue,
        countryCode: countries.get(c.id) ?? null,
      })),
      o.countryCode,
    );
    const inSegment = custRows.filter(
      (c) => !f.segment || segments.get(c.id)?.includes(f.segment),
    );
    const segmentRevenue = inSegment.reduce(
      (x, c) => x.plus(c.revenue),
      new D(0),
    );
    const vendors = await this.reports.vendorSpend(org.id, { from, to });

    // Health, recommendations and risk alerts (whole organisation, today).
    const [assessment, alerts] = await Promise.all([
      this.cfo.assessment(org as never),
      this.alerts.list(org.id, { status: "ACTIVE", fresh: false }),
    ]);

    const tile = (
      key: string,
      label: string,
      cur: Dec,
      prevV: Dec | null,
      opts: { better?: "HIGHER" | "LOWER"; scope?: "SLICE" | "ORG" } = {},
    ) => {
      const ch = prevV ? periodChange(cur, prevV) : null;
      return {
        key,
        label,
        value: m(cur)!,
        previous: prevV ? m(prevV) : null,
        change: ch ? m(ch.change) : null,
        changePercent: ch?.percent?.toFixed(1) ?? null,
        better: opts.better ?? "HIGHER",
        scope: opts.scope ?? "SLICE",
      };
    };
    const sliced = !!(
      f.departmentId ||
      f.projectId ||
      (f.tagKey && f.tagValue)
    );
    const opts = await this.options(org, userId, tags);
    return {
      organisation: { id: org.id, name: o.name, countryCode: o.countryCode },
      period: { from, to, previous: prev },
      filters: {
        departmentId: f.departmentId ?? null,
        projectId: f.projectId ?? null,
        tagKey: f.tagKey ?? null,
        tagValue: f.tagValue ?? null,
        segment: f.segment ?? null,
        currency: cx.currency,
      },
      currency: {
        display: cx.currency,
        functional: org.functionalCurrency,
        rate: cx.rate,
        rateDate: cx.rateDate,
      },
      /** Widgets that cannot be split by the filters in force, and why. */
      notSplit: [
        ...(sliced
          ? [
              "Cash, receivables, payables, tax and working capital are for the whole organisation: they are not tagged by department, project or business unit.",
            ]
          : []),
        ...(f.segment
          ? [
              "Customer segments split revenue and customers only; costs and profit are not tagged by customer.",
            ]
          : []),
        ...(sliced
          ? ["Top customers and vendors are for the whole organisation."]
          : []),
        "The health score, recommendations and risk alerts are for the whole organisation today.",
      ],
      tiles: [
        f.segment
          ? {
              ...tile("revenue", "Total revenue", segmentRevenue, null),
              note: `Customers in the segment`,
            }
          : tile("revenue", "Total revenue", pl.revenue, plPrev.revenue),
        tile("grossProfit", "Gross profit", pl.grossProfit, plPrev.grossProfit),
        tile("ebitda", "EBITDA", pl.ebitda, plPrev.ebitda),
        tile("netProfit", "Net profit", pl.netProfit, plPrev.netProfit),
        tile(
          "operatingExpenses",
          "Operating expenses",
          pl.operatingExpenses,
          plPrev.operatingExpenses,
          { better: "LOWER" },
        ),
        tile("cash", "Cash balance", b.cash, null, { scope: "ORG" }),
        tile("receivables", "Receivables", b.receivables, null, {
          better: "LOWER",
          scope: "ORG",
        }),
        tile("payables", "Payables", b.payables, null, {
          better: "LOWER",
          scope: "ORG",
        }),
        tile("workingCapital", "Working capital", b.workingCapital, null, {
          scope: "ORG",
        }),
        tile("taxLiabilities", "Tax liabilities", b.taxLiabilities, null, {
          better: "LOWER",
          scope: "ORG",
        }),
      ],
      runway: {
        months: runway.months?.toFixed(1) ?? null,
        averageMonthlyChange: m(runway.averageChange),
        basis:
          "The average change in cash and bank over the three months before the period end.",
      },
      margins: {
        gross: pl.revenue.gt(0)
          ? pl.grossProfit.div(pl.revenue).times(100).toFixed(1)
          : null,
        net: pl.revenue.gt(0)
          ? pl.netProfit.div(pl.revenue).times(100).toFixed(1)
          : null,
      },
      trend: trend.map((t) => ({
        month: t.month,
        revenue: m(t.revenue)!,
        expenses: m(t.expenses)!,
        netProfit: m(t.netProfit)!,
      })),
      forecast: {
        months: forecast,
        method:
          "Straight-line trend of up to six complete months in the period, carried three months ahead. A trend, not a plan.",
        basedOn: complete.length,
      },
      health: {
        score: assessment.health.score,
        grade: assessment.health.grade,
        components: assessment.health.components,
        headline: assessment.headline,
      },
      recommendations: assessment.recommendations.slice(0, 5),
      alerts: {
        critical: alerts.summary.critical,
        open: alerts.summary.open + alerts.summary.acknowledged,
        top: alerts.alerts.slice(0, 5).map((a) => ({
          id: a.id,
          title: a.title,
          severity: a.severity,
          ruleName: a.ruleName,
          amount: m(a.amount),
        })),
      },
      departments: await dimRows("DEPARTMENT"),
      projects: await dimRows("PROJECT"),
      businessUnits: unitTag
        ? { tag: { key: unitTag.key, label: unitTag.label }, rows: units }
        : null,
      customers: {
        top: inSegment.slice(0, 5).map((c) => ({
          id: c.id,
          name: c.name,
          revenue: m(c.revenue)!,
          segments: segments.get(c.id) ?? [],
        })),
        count: inSegment.length,
      },
      vendors: {
        top: vendors.vendors.slice(0, 5).map((v) => ({
          id: v.id,
          name: v.name,
          amount: m(v.amount)!,
          share: v.share,
        })),
        total: m(vendors.total),
      },
      options: opts,
    };
  }

  private async options(
    org: OrgContext,
    userId: string,
    tags: {
      key: string;
      label: string;
      values: { code: string; name: string }[];
    }[],
  ) {
    const [dims, members, rates] = await Promise.all([
      this.prisma.dimensionValue.findMany({
        where: { orgId: org.id, isActive: true },
        select: { id: true, code: true, name: true, type: true },
        orderBy: { code: "asc" },
      }),
      this.prisma.membership.findMany({
        where: { userId },
        select: { orgId: true },
      }),
      this.prisma.exchangeRate.findMany({
        where: { orgId: org.id },
        select: { currency: true },
      }),
    ]);
    return {
      departments: dims
        .filter((d) => d.type === "DEPARTMENT")
        .map(({ type: _t, ...d }) => d),
      projects: dims
        .filter((d) => d.type === "PROJECT")
        .map(({ type: _t, ...d }) => d),
      tags: tags.map((t) => ({
        key: t.key,
        label: t.label,
        values: t.values.map((v) => ({ code: v.code, name: v.name })),
      })),
      organisations: (
        await this.prisma.organization.findMany({
          where: { id: { in: members.map((x) => x.orgId) } },
          select: {
            id: true,
            name: true,
            countryCode: true,
            functionalCurrency: true,
          },
        })
      )
        .map((x) => ({
          id: x.id,
          name: x.name,
          countryCode: x.countryCode,
          currency: x.functionalCurrency,
        }))
        .sort((a, b) => a.name.localeCompare(b.name)),
      currencies: [
        org.functionalCurrency,
        ...[...new Set(rates.map((r) => r.currency))]
          .filter((c) => c !== org.functionalCurrency)
          .sort(),
      ],
      segments: [
        "KEY",
        "OTHER",
        "DOMESTIC",
        "INTERNATIONAL",
      ] as CustomerSegment[],
    };
  }

  /**
   * Why a figure moved (CMD-033 to CMD-038): the figure now and in the period before, each
   * account's part in the change, the largest postings behind the top accounts, what to look
   * into and what could be done.
   */
  async explain(org: OrgContext, metric: CommandMetric, f: CommandFilters) {
    const { from, to } = await this.period(org, f);
    const prev = previousPeriodOf(from, to);
    const cx = await this.converter(org, f.currency, to);
    const scale = minorUnits(cx.currency);
    const m = (d: Dec | null) =>
      d === null ? null : cx.conv(d).toFixed(scale);
    const chart = await this.chart();
    const line = this.lineFilter(f);
    const [cur, before] = await Promise.all([
      this.plByAccount(org.id, from, to, line),
      this.plByAccount(org.id, prev.from, prev.to, line),
    ]);
    const ids = new Set(
      [...cur, ...before].map((r) => String(r.key.accountId)),
    );
    const sumOf = (rows: typeof cur, id: string) => {
      const r = rows.find((x) => String(x.key.accountId) === id);
      return r ? r : null;
    };
    const net = (r: ReturnType<typeof sumOf>, type: string) =>
      r
        ? (type === "REVENUE"
            ? r.credit.minus(r.debit)
            : r.debit.minus(r.credit)
          ).toFixed()
        : "0";
    const movs = [...ids].flatMap((id) => {
      const a = chart.get(id);
      if (!a || (a.type !== "REVENUE" && a.type !== "EXPENSE")) return [];
      return [
        {
          accountId: id,
          code: a.code,
          name: a.name,
          type: a.type,
          subtype: a.subtype,
          current: net(sumOf(cur, id), a.type),
          previous: net(sumOf(before, id), a.type),
        },
      ];
    });
    const e = explainMetric(metric, movs, minorUnits(org.functionalCurrency));
    // Supporting transactions: the largest postings to the top three accounts in the period.
    const top = e.contributors.slice(0, 3).map((c) => c.accountId);
    const entries = top.length
      ? await this.store.collection(journalEntries).find(
          {
            status: "POSTED",
            type: { $ne: "CLOSING" },
            date: { $gte: toDbDate(from), $lte: toDbDate(to) },
            lines: { $elemMatch: { accountId: { $in: top }, ...line } },
          } as never,
          { sort: { date: -1 }, limit: 300 },
        )
      : [];
    const postings = entries
      .flatMap((je) =>
        je.lines
          .filter(
            (l) =>
              top.includes(l.accountId) &&
              Object.entries(line).every(([k, v]) =>
                k.startsWith("dimensions.")
                  ? l.dimensions?.[k.slice(11)] === v
                  : (l as unknown as Record<string, unknown>)[k] === v,
              ),
          )
          .map((l) => ({
            entryId: je.id,
            entryNumber: je.entryNumber,
            date: fromDbDate(je.date),
            memo: je.memo ?? l.description,
            source: je.source,
            account: {
              id: l.accountId,
              code: chart.get(l.accountId)?.code ?? "",
              name: chart.get(l.accountId)?.name ?? "",
            },
            amount: new D(l.functionalDebit).minus(l.functionalCredit).abs(),
          })),
      )
      .sort((a, b) => b.amount.comparedTo(a.amount))
      .slice(0, 10)
      .map((p) => ({ ...p, amount: m(p.amount)! }));
    return {
      metric,
      period: { from, to, previous: prev },
      currency: cx.currency,
      current: m(e.current),
      previous: m(e.previous),
      change: m(e.change),
      percent: e.percent?.toFixed(1) ?? null,
      contributors: e.contributors.map((c) => ({
        accountId: c.accountId,
        code: c.code,
        name: c.name,
        current: m(c.current),
        previous: m(c.previous),
        change: m(c.change),
        share: c.share?.toFixed(1) ?? null,
      })),
      transactions: postings,
      investigate: e.investigate,
      actions: e.actions,
    };
  }
}
