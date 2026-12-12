import { HttpStatus, Injectable, NotFoundException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import {
  currencyExposure,
  D,
  fieldworkIssues,
  minorUnits,
  RESEARCH_ACCOUNTS,
  researchActuals,
  type ResearchCostType,
  researchQuote,
  researchQuoteIssues,
  type ResearchQuoteInput,
  supplierBudgets,
} from "@talk2tax/accounting-engine";
import { ChartService } from "../accounts/chart.service";
import { AuditService } from "../audit/audit.service";
import { fromDbDate, todayIso, toDbDate } from "../common/dates";
import { DocumentStoreService } from "../common/document-store.service";
import { DomainError } from "../common/errors";
import { PrismaService } from "../common/prisma.service";
import { contacts } from "../db/collections/sales";
import {
  jobCostSheets,
  type JobCostSheetDoc,
} from "../db/collections/job-costing";
import { SalesOrdersService } from "../sales-orders/sales-orders.service";
import { JobCostingService, type JobOrg } from "./job-costing.service";
import { ProjectCashService } from "./project-cash.service";

type Research = NonNullable<JobCostSheetDoc["research"]>;

/**
 * Market research template (PROJ-020 to PROJ-033): research quotations built bottom-up, sample
 * supplier budgets, fieldwork (interviews and completes), costs by research type, cost per
 * interview and per complete, supplier payments, margin quoted against actual and currency
 * exposure. It is optional: the accounts are added only when a person applies the template, and a
 * project uses it only once a research quotation is saved on it.
 */
@Injectable()
export class ResearchService {
  constructor(
    private readonly store: DocumentStoreService,
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly chart: ChartService,
    private readonly jobs: JobCostingService,
    private readonly cash: ProjectCashService,
    private readonly sales: SalesOrdersService,
  ) {}

  private invalid(issues: string[], code = "INVALID_RESEARCH"): never {
    throw new DomainError(
      code,
      issues.join("; "),
      HttpStatus.UNPROCESSABLE_ENTITY,
      { issues },
    );
  }

  private async sheet(id: string) {
    const s = await this.store.collection(jobCostSheets).findById(id);
    if (!s)
      throw new NotFoundException({
        error: "NOT_FOUND",
        message: "Cost sheet not found",
      });
    return s;
  }

  private research(s: JobCostSheetDoc): Research {
    return s.research ?? { quote: null, quotationId: null, fieldwork: [] };
  }

  /** The template's accounts: present, missing, or their code taken by something else. */
  async template(org: JobOrg) {
    const rows = [];
    for (const a of RESEARCH_ACCOUNTS) {
      const e = await this.chart.byCode(org.id, a.code);
      rows.push({
        code: a.code,
        name: a.name,
        costType: a.costType,
        why: a.why,
        state: !e
          ? "MISSING"
          : e.name === a.name && e.type === "EXPENSE"
            ? "PRESENT"
            : "CODE_TAKEN",
        accountId: e && e.name === a.name ? e.id : null,
        takenBy: e && e.name !== a.name ? e.name : null,
      });
    }
    return {
      accounts: rows,
      applied: rows.every((r) => r.state === "PRESENT"),
    };
  }

  async applyTemplate(org: JobOrg, actorId: string) {
    const t = await this.template(org);
    const added: string[] = [];
    await this.prisma.$transaction(async (tx) => {
      for (const a of RESEARCH_ACCOUNTS) {
        if (t.accounts.find((r) => r.code === a.code)!.state !== "MISSING")
          continue;
        await this.chart.create(
          tx,
          org.id,
          actorId,
          {
            code: a.code,
            name: a.name,
            type: "EXPENSE",
            subtype: "COST_OF_SALES",
            description: a.why,
          },
          "market research template",
        );
        added.push(a.code);
      }
      await this.audit.append(tx, {
        orgId: org.id,
        actorId,
        action: "research_template.applied",
        entityType: "organisation",
        entityId: org.id,
        data: { added },
      });
    });
    return { ...(await this.template(org)), added };
  }

  private async accountsByType(org: JobOrg) {
    const t = await this.template(org);
    const by = new Map<string, Exclude<ResearchCostType, "OTHER">>();
    for (const r of t.accounts)
      if (r.accountId) by.set(r.accountId, r.costType);
    return by;
  }

  async get(org: JobOrg, id: string) {
    const scale = minorUnits(org.functionalCurrency);
    const s = await this.sheet(id);
    const r = this.research(s);
    const detail = await this.jobs.get(org, id);
    const types = await this.accountsByType(org);
    const costs: Partial<Record<ResearchCostType, string>> = {};
    for (const b of detail.byAccount) {
      const t = b.category === "REVENUE" ? undefined : types.get(b.account.id);
      if (t) costs[t] = new D(costs[t] ?? "0").plus(b.amount).toFixed();
    }
    // The rest of the project's cost (labour, overhead) is project management.
    const other = new D(detail.totals.cost).minus(
      Object.values(costs).reduce((x, v) => x.plus(v!), new D(0)),
    );
    const quote = r.quote ? researchQuote(r.quote, scale) : null;
    const interviews = r.fieldwork.reduce(
      (x, f) => x.plus(f.interviews),
      new D(0),
    );
    const completes = r.fieldwork.reduce(
      (x, f) => x.plus(f.completes),
      new D(0),
    );
    const actual = researchActuals(
      {
        costs,
        otherProjectCost: other.toFixed(),
        revenue: detail.totals.revenue,
        interviews: interviews.toFixed(),
        completes: completes.toFixed(),
        quote,
        quotedCompletes: r.quote?.completes ?? null,
      },
      scale,
    );
    // Suppliers: bills and payments for the project by vendor, completes from fieldwork.
    const docs = await this.cash.projectDocuments(org, s.projectId);
    const bills = docs.filter(
      (d) => d.doc.kind === "BILL" && d.doc.status === "POSTED",
    );
    const plans = r.quote?.suppliers ?? [];
    const vendorIds = [
      ...new Set([
        ...plans.map((p) => p.vendorId),
        ...r.fieldwork.flatMap((f) => (f.vendorId ? [f.vendorId] : [])),
        ...bills
          .filter((b) =>
            b.doc.lines.some((l) => types.get(l.accountId) === "SAMPLE"),
          )
          .map((b) => b.doc.contactId),
      ]),
    ];
    const rows = supplierBudgets(
      plans,
      vendorIds.map((v) => {
        const mine = bills.filter((b) => b.doc.contactId === v);
        return {
          vendorId: v,
          completes: r.fieldwork
            .filter((f) => f.vendorId === v)
            .reduce((x, f) => x.plus(f.completes), new D(0))
            .toFixed(),
          billed: mine
            .reduce((x, b) => x.plus(b.projectAmount), new D(0))
            .toFixed(),
          paid: mine.reduce((x, b) => x.plus(b.paid), new D(0)).toFixed(),
        };
      }),
      scale,
    );
    const names = new Map(
      (
        await this.store.collection(contacts).find({ id: { $in: vendorIds } })
      ).map((c) => [c.id, c.name]),
    );
    // Currency exposure: open foreign-currency invoices and bills of the project.
    const foreign = docs.filter(
      (d) =>
        d.doc.status === "POSTED" &&
        d.doc.currency !== org.functionalCurrency &&
        d.openForeign.gt(0),
    );
    const rates = new Map<string, string>();
    for (const c of new Set(foreign.map((d) => d.doc.currency))) {
      const row = await this.prisma.exchangeRate.findFirst({
        where: {
          orgId: org.id,
          currency: c,
          date: { lte: toDbDate(todayIso()) },
        },
        orderBy: { date: "desc" },
      });
      if (row) rates.set(c, row.rate.toFixed());
    }
    const exposure = currencyExposure(
      foreign.map((d) => ({
        currency: d.doc.currency,
        direction: d.doc.kind === "INVOICE" ? "RECEIVABLE" : "PAYABLE",
        open: d.openForeign.toFixed(),
        bookedRate: d.doc.exchangeRate,
      })),
      rates,
      scale,
    );
    const m = (x: InstanceType<typeof D> | null) =>
      x ? x.toFixed(scale) : null;
    const people = new Map(
      (
        await this.prisma.user.findMany({
          where: {
            id: { in: [...new Set(r.fieldwork.map((f) => f.createdById))] },
          },
          select: { id: true, name: true },
        })
      ).map((u) => [u.id, u.name]),
    );
    return {
      sheetId: s.id,
      status: s.status,
      project: detail.project,
      customerSet: !!(await this.customerOf(org.id, s.projectId)),
      template: await this.template(org),
      quoteInput: r.quote,
      quote: quote
        ? {
            costs: Object.fromEntries(
              Object.entries(quote.costs).map(([k, v]) => [
                k,
                v.toFixed(scale),
              ]),
            ),
            totalCost: m(quote.totalCost),
            price: m(quote.price),
            margin: m(quote.margin),
            costPerComplete: m(quote.costPerComplete),
            pricePerComplete: m(quote.pricePerComplete),
            interviewsNeeded: quote.interviewsNeeded,
            blendedSampleCost: m(quote.blendedSampleCost),
          }
        : null,
      quotationId: r.quotationId,
      fieldwork: {
        interviews: interviews.toFixed(),
        completes: completes.toFixed(),
        entries: r.fieldwork
          .map((f) => ({
            id: f.id,
            date: fromDbDate(f.date),
            vendor: f.vendorId
              ? { id: f.vendorId, name: names.get(f.vendorId) ?? "" }
              : null,
            interviews: f.interviews,
            completes: f.completes,
            note: f.note,
            by: people.get(f.createdById) ?? "",
          }))
          .sort((a, b) => b.date.localeCompare(a.date)),
      },
      actuals: {
        lines: actual.lines.map((l) => ({
          costType: l.costType,
          quoted: m(l.quoted),
          actual: m(l.actual),
          variance: m(l.variance),
        })),
        totalCost: m(actual.totalCost),
        revenue: detail.totals.revenue,
        costPerInterview: m(actual.costPerInterview),
        costPerComplete: m(actual.costPerComplete),
        quotedCostPerComplete: m(actual.quotedCostPerComplete),
        completesLeft: actual.completesLeft?.toFixed() ?? null,
        margin: m(actual.margin),
        marginPercent: actual.marginPercent?.toFixed(1) ?? null,
        quotedMarginPercent: actual.quotedMarginPercent?.toFixed(1) ?? null,
      },
      suppliers: rows.map((x) => ({
        vendor: { id: x.vendorId, name: names.get(x.vendorId) ?? "" },
        plannedCompletes: x.plannedCompletes.toFixed(),
        costPerComplete: x.costPerComplete.toFixed(),
        budget: m(x.budget),
        completes: x.completes.toFixed(),
        billed: m(x.billed),
        paid: m(x.paid),
        outstanding: m(x.outstanding),
        remaining: m(x.remaining),
        toBill: m(x.toBill),
        over: x.over,
      })),
      exposure: exposure.map((e) => ({
        currency: e.currency,
        receivable: e.receivable.toFixed(minorUnits(e.currency)),
        payable: e.payable.toFixed(minorUnits(e.currency)),
        net: e.net.toFixed(minorUnits(e.currency)),
        booked: m(e.booked),
        currentRate: e.currentRate?.toFixed() ?? null,
        current: m(e.current),
        unrealised: m(e.unrealised),
      })),
      can: detail.can,
    };
  }

  private async customerOf(orgId: string, projectId: string) {
    const p = await this.prisma.dimensionValue.findFirst({
      where: { id: projectId, orgId },
    });
    return p?.contactId ?? null;
  }

  private async save(
    org: JobOrg,
    actorId: string,
    s: JobCostSheetDoc,
    set: Partial<JobCostSheetDoc>,
    action: string,
    data: Record<string, unknown>,
  ) {
    await this.prisma.$transaction(async (tx) => {
      const r = await this.store
        .collection(jobCostSheets)
        .updateOne(
          { id: s.id, updatedAt: s.updatedAt },
          { $set: { ...set, updatedAt: new Date() } },
        );
      if (!r.matched)
        throw new DomainError(
          "SHEET_CHANGED",
          "The project changed while you were working on it; reload and try again",
          HttpStatus.CONFLICT,
        );
      await this.audit.append(tx, {
        orgId: org.id,
        actorId,
        action,
        entityType: "job_cost_sheet",
        entityId: s.id,
        data: { projectId: s.projectId, ...data },
      });
    });
  }

  private open(s: JobCostSheetDoc) {
    if (s.status !== "OPEN")
      this.invalid(["This project is closed; reopen it first"], "SHEET_CLOSED");
  }

  /** Save the research quotation; the template's accounts join the sheet's cost categories. */
  async saveQuote(
    org: JobOrg,
    actorId: string,
    id: string,
    input: ResearchQuoteInput,
  ) {
    const s = await this.sheet(id);
    this.open(s);
    const errors = researchQuoteIssues(input);
    const vendors = await this.store
      .collection(contacts)
      .find({ id: { $in: input.suppliers.map((x) => x.vendorId) } });
    if (vendors.length !== new Set(input.suppliers.map((x) => x.vendorId)).size)
      errors.push("Choose each supplier from your vendors");
    if (errors.length) this.invalid(errors, "INVALID_RESEARCH_QUOTE");
    const clean = (x: string) => new D(x.trim()).toFixed();
    const quote: NonNullable<Research["quote"]> = {
      completes: clean(input.completes),
      incidencePercent: clean(input.incidencePercent),
      lengthMinutes: clean(input.lengthMinutes),
      suppliers: input.suppliers.map((x) => ({
        vendorId: x.vendorId,
        completes: clean(x.completes),
        costPerComplete: clean(x.costPerComplete),
      })),
      incentivePerComplete: clean(input.incentivePerComplete),
      programming: clean(input.programming),
      dataProcessing: clean(input.dataProcessing),
      otherCosts: clean(input.otherCosts),
      managementPercent: clean(input.managementPercent),
      marginPercent: clean(input.marginPercent),
    };
    const t = await this.template(org);
    const mapped = new Set(s.categoryAccounts.map((c) => c.accountId));
    const categoryAccounts = [
      ...s.categoryAccounts,
      ...RESEARCH_ACCOUNTS.flatMap((a) => {
        const accountId = t.accounts.find((r) => r.code === a.code)?.accountId;
        return accountId && !mapped.has(accountId)
          ? [{ accountId, category: a.category }]
          : [];
      }),
    ];
    const priced = researchQuote(quote, minorUnits(org.functionalCurrency));
    await this.save(
      org,
      actorId,
      s,
      {
        research: { ...this.research(s), quote },
        categoryAccounts,
        expectedRevenue: priced.price.toFixed(
          minorUnits(org.functionalCurrency),
        ),
      },
      "research_quote.saved",
      { completes: quote.completes, price: priced.price.toFixed() },
    );
    return this.get(org, id);
  }

  /** A draft sales quotation for the client at the quoted price. */
  async makeQuotation(
    org: JobOrg,
    actorId: string,
    id: string,
    input: { date: string; validUntil: string; accountId: string },
  ) {
    const s = await this.sheet(id);
    const r = this.research(s);
    if (!r.quote)
      this.invalid(["Save the research quotation first"], "NO_RESEARCH_QUOTE");
    const customer = await this.customerOf(org.id, s.projectId);
    if (!customer)
      this.invalid(
        ["Give the project a customer under Departments and projects first"],
        "NO_CUSTOMER",
      );
    const p = researchQuote(r.quote, minorUnits(org.functionalCurrency));
    const detail = await this.jobs.get(org, id);
    const q = await this.sales.createQuote(
      org,
      { id: actorId },
      {
        contactId: customer,
        issueDate: input.date,
        validUntil: input.validUntil,
        reference: `${detail.project.code} research study`,
        lines: [
          {
            accountId: input.accountId,
            description: `${detail.project.name}: ${r.quote.completes} completes, ${r.quote.lengthMinutes} minute interview`,
            quantity: "1",
            unitPrice: p.price.toFixed(minorUnits(org.functionalCurrency)),
          },
        ],
      },
    );
    const fresh = await this.sheet(id);
    await this.save(
      org,
      actorId,
      fresh,
      { research: { ...this.research(fresh), quotationId: q.id } },
      "research_quote.quotation_drafted",
      { quotationId: q.id },
    );
    return { quotationId: q.id, research: await this.get(org, id) };
  }

  async recordFieldwork(
    org: JobOrg,
    actorId: string,
    id: string,
    input: {
      date: string;
      vendorId?: string | null;
      interviews: string;
      completes: string;
      note?: string | null;
    },
  ) {
    const s = await this.sheet(id);
    this.open(s);
    const r = this.research(s);
    const errors = fieldworkIssues(input, todayIso());
    if (
      input.vendorId &&
      !(await this.store.collection(contacts).findById(input.vendorId))
    )
      errors.push("Choose the supplier from your vendors");
    if (!errors.length) {
      const total = (k: "interviews" | "completes") =>
        r.fieldwork
          .filter((f) => (f.vendorId ?? null) === (input.vendorId ?? null))
          .reduce((x, f) => x.plus(f[k]), new D(input[k]));
      if (total("interviews").lt(0) || total("completes").lt(0))
        errors.push("That would take the fieldwork below zero");
    }
    if (errors.length) this.invalid(errors, "INVALID_FIELDWORK");
    const entry: Research["fieldwork"][number] = {
      id: randomUUID(),
      date: toDbDate(input.date),
      vendorId: input.vendorId ?? null,
      interviews: String(Number(input.interviews)), // not money
      completes: String(Number(input.completes)), // not money
      note: input.note?.trim() || null,
      createdById: actorId,
      createdAt: new Date(),
    };
    await this.save(
      org,
      actorId,
      s,
      { research: { ...r, fieldwork: [...r.fieldwork, entry] } },
      "research_fieldwork.recorded",
      { interviews: entry.interviews, completes: entry.completes },
    );
    return this.get(org, id);
  }

  /** Research studies with their quoted and actual margin and cost per complete (PROJ-029). */
  async list(org: JobOrg) {
    const scale = minorUnits(org.functionalCurrency);
    const sheets = await this.store
      .collection(jobCostSheets)
      .find({ "research.quote": { $ne: null } } as never, {
        sort: { createdAt: -1 },
      });
    const rows = [];
    for (const s of sheets) {
      if (!s.research?.quote) continue;
      const g = await this.get(org, s.id);
      rows.push({
        sheetId: s.id,
        project: g.project,
        status: s.status,
        price: g.quote!.price,
        quotedMarginPercent: g.actuals.quotedMarginPercent,
        revenue: g.actuals.revenue,
        cost: g.actuals.totalCost,
        marginPercent: g.actuals.marginPercent,
        completes: g.fieldwork.completes,
        quotedCompletes: s.research.quote.completes,
        costPerComplete: g.actuals.costPerComplete,
        quotedCostPerComplete: g.quote!.costPerComplete,
      });
    }
    return { studies: rows, template: await this.template(org), scale };
  }
}
