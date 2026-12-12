import { HttpStatus, Injectable, NotFoundException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import {
  D,
  minorUnits,
  projectBudgetWarnings,
  projectForecast,
  projectMilestoneIssues,
  revenueLeakage,
  timeEntryIssues,
  timeSummary,
} from "@talk2tax/accounting-engine";
import { AuditService } from "../audit/audit.service";
import { fromDbDate, todayIso, toDbDate } from "../common/dates";
import { DocumentStoreService } from "../common/document-store.service";
import { DomainError } from "../common/errors";
import { PrismaService, type Tx } from "../common/prisma.service";
import { accounts } from "../db/collections/chart";
import { users } from "../db/collections/identity";
import {
  jobCostSheets,
  type JobCostSheetDoc,
} from "../db/collections/job-costing";
import { timeEntries, type TimeEntryDoc } from "../db/collections/time-entries";
import { holdLock } from "../db/locks";
import { JournalsService } from "../journals/journals.service";
import { DocumentsService } from "../ledgers/documents.service";
import { JobCostingService, type JobOrg } from "./job-costing.service";

type Acc = {
  id: string;
  code: string;
  name: string;
  type: string;
  isPostable: boolean;
};
type Milestone = NonNullable<JobCostSheetDoc["milestones"]>[number];

export interface TimeInput {
  date: string;
  hours: string;
  personId?: string | null;
  costRate: string;
  billRate?: string | null;
  billable: boolean;
  description?: string | null;
}

/**
 * Project finance (PROJ-007 to PROJ-018) on a cost sheet: time recorded against the project and
 * its labour cost posted to it (Dr the labour account tagged with the project, Cr the account the
 * cost is moved from), billable time and billing milestones invoiced to the project's customer as
 * draft sales invoices tagged with the project, the estimated and forecast profitability, revenue
 * slipping through and budget warnings.
 */
@Injectable()
export class ProjectFinanceService {
  constructor(
    private readonly store: DocumentStoreService,
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly journals: JournalsService,
    private readonly documents: DocumentsService,
    private readonly jobs: JobCostingService,
  ) {}

  private scale(org: JobOrg) {
    return minorUnits(org.functionalCurrency);
  }

  private invalid(issues: string[], code = "INVALID_PROJECT_FINANCE"): never {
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

  /** Invoices that still count: drafts and posted ones (a deleted or void invoice frees what it billed). */
  private async liveInvoices(ids: (string | null | undefined)[]) {
    const list = [...new Set(ids.filter((x): x is string => !!x))];
    if (!list.length)
      return new Map<string, { status: string; number: string | null }>();
    const rows = await this.prisma.document.findMany({
      where: { id: { in: list } },
      select: { id: true, status: true, number: true },
    });
    return new Map(
      rows
        .filter((r) => r.status !== "VOID")
        .map((r) => [r.id, { status: r.status as string, number: r.number }]),
    );
  }

  private async account(id: string | null | undefined) {
    if (!id) return null;
    return (await this.store
      .collection(accounts)
      .findById(id)) as unknown as Acc | null;
  }

  async get(org: JobOrg, id: string) {
    const scale = this.scale(org);
    const detail = await this.jobs.get(org, id);
    const s = await this.sheet(id);
    const entries = await this.store
      .collection(timeEntries)
      .find({ projectId: s.projectId }, { sort: { date: -1, createdAt: -1 } });
    const milestones = s.milestones ?? [];
    const invoices = await this.liveInvoices([
      ...entries.map((e) => e.documentId),
      ...milestones.map((m) => m.documentId),
    ]);
    const people = new Map(
      (
        await this.store
          .collection(users)
          .find({ id: { $in: [...new Set(entries.map((e) => e.personId))] } })
      ).map((u) => [u.id, u.name]),
    );
    const invoiced = (e: TimeEntryDoc) =>
      !!e.documentId && invoices.has(e.documentId);
    const t = timeSummary(
      entries.map((e) => ({
        date: fromDbDate(e.date),
        hours: e.hours,
        costRate: e.costRate,
        billRate: e.billRate,
        billable: e.billable,
        costPosted: !!e.costEntryId,
        invoiced: invoiced(e),
      })),
      scale,
    );
    const mStatus = (m: Milestone) =>
      m.status === "INVOICED" && !(m.documentId && invoices.has(m.documentId))
        ? "REACHED"
        : m.status;
    const expectedRevenue =
      detail.contract?.value ??
      s.expectedRevenue ??
      (milestones.length
        ? milestones.reduce((x, m) => x.plus(m.amount), new D(0)).toFixed(scale)
        : null);
    const forecast = projectForecast(
      {
        expectedRevenue,
        budget: detail.totals.budget,
        costToDate: detail.totals.cost,
        revenueToDate: detail.totals.revenue,
        budgetLeft: detail.categories.map((c) => c.remaining),
        startDate: detail.project.startDate,
        endDate: detail.project.endDate,
        asOf: todayIso(),
      },
      scale,
    );
    const overBudget = detail.categories.reduce(
      (x, c) =>
        c.over && new D(c.budget).gt(0)
          ? x.plus(new D(c.actual).minus(c.budget))
          : x,
      new D(0),
    );
    const leakage = revenueLeakage({
      asOf: todayIso(),
      graceDays: 30,
      unbilledTime: entries
        .filter((e) => e.billable && !invoiced(e))
        .map((e) => ({
          date: fromDbDate(e.date),
          value: new D(e.hours)
            .times(e.billRate ?? 0)
            .toDecimalPlaces(scale)
            .toFixed(),
        })),
      milestones: milestones.map((m) => ({
        name: m.name,
        amount: m.amount,
        dueDate: m.dueDate ? fromDbDate(m.dueDate) : null,
        status: mStatus(m),
        invoicePosted:
          m.documentId && invoices.has(m.documentId)
            ? invoices.get(m.documentId)!.status === "POSTED"
            : null,
      })),
      overBudget: s.kind === "CONTRACT" ? null : overBudget.toFixed(scale),
    });
    const f = (x: InstanceType<typeof D> | null) =>
      x ? x.toFixed(scale) : null;
    return {
      sheetId: s.id,
      kind: s.kind,
      status: s.status,
      project: detail.project,
      customerSet: !!(await this.customerOf(org.id, s.projectId)),
      time: {
        hours: t.hours.toFixed(),
        billableHours: t.billableHours.toFixed(),
        billableShare: t.billableShare?.toFixed(1) ?? null,
        cost: f(t.cost),
        costToPost: f(t.costToPost),
        billableValue: f(t.billableValue),
        unbilled: f(t.unbilled),
        entries: entries.map((e) => ({
          id: e.id,
          date: fromDbDate(e.date),
          person: { id: e.personId, name: people.get(e.personId) ?? "" },
          hours: new D(e.hours).toFixed(),
          costRate: e.costRate,
          billRate: e.billRate,
          billable: e.billable,
          description: e.description,
          cost: new D(e.hours)
            .times(e.costRate)
            .toDecimalPlaces(scale)
            .toFixed(scale),
          costPosted: !!e.costEntryId,
          invoice:
            e.documentId && invoices.has(e.documentId)
              ? { id: e.documentId, ...invoices.get(e.documentId)! }
              : null,
        })),
      },
      milestones: milestones.map((m) => ({
        id: m.id,
        name: m.name,
        amount: new D(m.amount).toFixed(scale),
        dueDate: m.dueDate ? fromDbDate(m.dueDate) : null,
        reachedOn: m.reachedOn ? fromDbDate(m.reachedOn) : null,
        status: mStatus(m),
        invoice:
          m.documentId && invoices.has(m.documentId)
            ? { id: m.documentId, ...invoices.get(m.documentId)! }
            : null,
      })),
      expectedRevenue,
      forecast: {
        estimatedMargin: f(forecast.estimatedMargin),
        costAtCompletion: f(forecast.costAtCompletion),
        trendCostAtCompletion: f(forecast.trendCostAtCompletion),
        elapsedPercent: forecast.elapsedPercent?.toFixed(1) ?? null,
        spentPercent: forecast.spentPercent?.toFixed(1) ?? null,
        forecastMargin: f(forecast.forecastMargin),
        overrun: f(forecast.overrun),
      },
      leakage: leakage.map((l) => ({
        kind: l.kind,
        amount: l.amount.toFixed(scale),
        detail: l.detail,
      })),
      warnings: projectBudgetWarnings(detail.categories, 90).map((w) => ({
        category: w.category,
        usedPercent: w.usedPercent.toFixed(1),
        over: w.over,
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

  private open(s: JobCostSheetDoc) {
    if (s.status !== "OPEN")
      this.invalid(
        ["This cost sheet is closed; reopen it first"],
        "SHEET_CLOSED",
      );
  }

  async recordTime(org: JobOrg, actorId: string, id: string, input: TimeInput) {
    const s = await this.sheet(id);
    this.open(s);
    const errors = timeEntryIssues(
      { ...input, billRate: input.billRate ?? null },
      todayIso(),
    );
    const personId = input.personId || actorId;
    if (
      !(await this.prisma.membership.findFirst({
        where: { orgId: org.id, userId: personId },
      }))
    )
      errors.push("Choose a member of the organisation");
    if (errors.length) this.invalid(errors, "INVALID_TIME");
    await this.prisma.$transaction(async (tx) => {
      const eid = (
        await this.store.collection(timeEntries).insertOne({
          orgId: org.id,
          projectId: s.projectId,
          personId,
          date: toDbDate(input.date),
          hours: new D(input.hours.trim()).toFixed(),
          costRate: new D(input.costRate.trim()).toFixed(),
          billRate:
            input.billable && input.billRate?.trim()
              ? new D(input.billRate.trim()).toFixed()
              : null,
          billable: input.billable,
          description: input.description?.trim() || null,
          costEntryId: null,
          documentId: null,
          createdById: actorId,
          createdAt: new Date(),
        })
      ).id;
      await this.audit.append(tx, {
        orgId: org.id,
        actorId,
        action: "time_entry.recorded",
        entityType: "time_entry",
        entityId: eid,
        data: {
          projectId: s.projectId,
          date: input.date,
          hours: input.hours.trim(),
          billable: input.billable,
        },
      });
    });
    return this.get(org, id);
  }

  async deleteTime(org: JobOrg, actorId: string, id: string, entryId: string) {
    const s = await this.sheet(id);
    const e = await this.store.collection(timeEntries).findById(entryId);
    if (!e || e.projectId !== s.projectId)
      throw new NotFoundException({
        error: "NOT_FOUND",
        message: "Time entry not found",
      });
    const live = await this.liveInvoices([e.documentId]);
    if (e.costEntryId || (e.documentId && live.has(e.documentId)))
      this.invalid(
        ["This time has been posted or invoiced, so it stays on record"],
        "TIME_LOCKED",
      );
    await this.prisma.$transaction(async (tx) => {
      await this.store.collection(timeEntries).deleteOne({ id: entryId });
      await this.audit.append(tx, {
        orgId: org.id,
        actorId,
        action: "time_entry.deleted",
        entityType: "time_entry",
        entityId: entryId,
        data: { projectId: s.projectId, hours: e.hours },
      });
    });
    return this.get(org, id);
  }

  /** Post the labour cost of time not yet posted: Dr labour (tagged with the project), Cr where it is moved from. */
  async postLabourCost(
    org: JobOrg,
    actorId: string,
    id: string,
    input: { date: string; labourAccountId: string; fromAccountId: string },
  ) {
    const scale = this.scale(org);
    const errors: string[] = [];
    if (input.date > todayIso())
      errors.push("Labour cost cannot be posted for a future date");
    const [lab, from] = [
      await this.account(input.labourAccountId),
      await this.account(input.fromAccountId),
    ];
    if (!lab || !lab.isPostable || lab.type !== "EXPENSE")
      errors.push(
        "Charge the labour to an expense account, such as salaries or direct labour",
      );
    if (
      !from ||
      !from.isPostable ||
      !["EXPENSE", "LIABILITY"].includes(from.type)
    )
      errors.push(
        "Move the cost from an expense account (such as labour recharged) or an accrual",
      );
    if (lab && from && lab.id === from.id)
      errors.push("Choose two different accounts");
    if (errors.length) this.invalid(errors);
    await this.prisma.$transaction(async (tx) => {
      await holdLock(`project-time:${id}`);
      const s = await this.sheet(id);
      this.open(s);
      const todo = await this.store
        .collection(timeEntries)
        .find({
          projectId: s.projectId,
          costEntryId: null,
          date: { $lte: toDbDate(input.date) },
        });
      const total = todo.reduce(
        (x, e) =>
          x.plus(new D(e.hours).times(e.costRate).toDecimalPlaces(scale)),
        new D(0),
      );
      if (total.isZero())
        this.invalid(
          ["There is no unposted time up to that date"],
          "NOTHING_TO_POST",
        );
      const p = await this.prisma.dimensionValue.findFirst({
        where: { id: s.projectId, orgId: org.id },
      });
      const hours = todo.reduce((x, e) => x.plus(e.hours), new D(0)).toFixed();
      const label = `${p?.code ?? ""} labour: ${hours} hours to ${input.date}`;
      const entry = await this.journals.postSystemEntry(
        tx,
        org,
        { id: actorId },
        {
          date: input.date,
          source: "ALLOCATION",
          memo: label,
          reference: p?.code,
          lines: [
            {
              accountId: lab!.id,
              debit: total.toFixed(scale),
              description: label,
              projectId: s.projectId,
            },
            {
              accountId: from!.id,
              credit: total.toFixed(scale),
              description: label,
            },
          ],
        },
      );
      await this.store
        .collection(timeEntries)
        .updateMany(
          { id: { $in: todo.map((e) => e.id) }, costEntryId: null },
          { $set: { costEntryId: entry.id } },
        );
      await this.audit.append(tx, {
        orgId: org.id,
        actorId,
        action: "time_entry.cost_posted",
        entityType: "job_cost_sheet",
        entityId: id,
        data: {
          entries: todo.length,
          hours,
          amount: total.toFixed(scale),
          entryNumber: entry.entryNumber,
        },
      });
    });
    return this.get(org, id);
  }

  private async draftInvoice(
    tx: Tx,
    org: JobOrg,
    actorId: string,
    s: JobCostSheetDoc,
    date: string,
    accountId: string,
    lines: { description: string; quantity: string; unitPrice: string }[],
    memo: string,
  ) {
    const contactId = await this.customerOf(org.id, s.projectId);
    if (!contactId)
      this.invalid(
        [
          "Set the project's customer under Departments and projects before invoicing",
        ],
        "NO_CUSTOMER",
      );
    const a = await this.account(accountId);
    if (!a || !a.isPostable || a.type !== "REVENUE")
      this.invalid(["Choose the revenue account to invoice to"]);
    return this.documents.createDraftInTx(
      tx,
      org as never,
      { id: actorId },
      "SALES",
      {
        kind: "INVOICE",
        contactId: contactId!,
        issueDate: date,
        memo,
        lines: lines.map((l) => ({
          accountId,
          description: l.description.slice(0, 500),
          quantity: l.quantity,
          unitPrice: l.unitPrice,
          projectId: s.projectId,
        })),
      },
    );
  }

  /** Bill time not yet invoiced, up to a date, on a draft invoice to the project's customer. */
  async invoiceTime(
    org: JobOrg,
    actorId: string,
    id: string,
    input: { date: string; accountId: string },
  ) {
    if (input.date > todayIso())
      this.invalid(["Date the invoice today or earlier"]);
    let documentId = "";
    await this.prisma.$transaction(async (tx) => {
      await holdLock(`project-time:${id}`);
      const s = await this.sheet(id);
      this.open(s);
      const all = await this.store
        .collection(timeEntries)
        .find(
          {
            projectId: s.projectId,
            billable: true,
            date: { $lte: toDbDate(input.date) },
          },
          { sort: { date: 1, createdAt: 1 } },
        );
      const live = await this.liveInvoices(all.map((e) => e.documentId));
      const todo = all.filter((e) => !(e.documentId && live.has(e.documentId)));
      if (!todo.length)
        this.invalid(
          ["There is no billable time left to invoice up to that date"],
          "NOTHING_TO_INVOICE",
        );
      const people = new Map(
        (
          await this.store
            .collection(users)
            .find({ id: { $in: [...new Set(todo.map((e) => e.personId))] } })
        ).map((u) => [u.id, u.name]),
      );
      const p = await this.prisma.dimensionValue.findFirst({
        where: { id: s.projectId, orgId: org.id },
      });
      const doc = await this.draftInvoice(
        tx,
        org,
        actorId,
        s,
        input.date,
        input.accountId,
        todo.map((e) => ({
          description: `${fromDbDate(e.date)} ${people.get(e.personId) ?? ""}${e.description ? `: ${e.description}` : ""}`,
          quantity: new D(e.hours).toFixed(),
          unitPrice: new D(e.billRate ?? 0).toFixed(),
        })),
        `${p?.code ?? ""} ${p?.name ?? ""}: time to ${input.date}`,
      );
      documentId = doc.id;
      await this.store
        .collection(timeEntries)
        .updateMany(
          { id: { $in: todo.map((e) => e.id) } },
          { $set: { documentId: doc.id } },
        );
      await this.audit.append(tx, {
        orgId: org.id,
        actorId,
        action: "time_entry.invoiced",
        entityType: "job_cost_sheet",
        entityId: id,
        data: { entries: todo.length, documentId: doc.id },
      });
    });
    return { documentId, finance: await this.get(org, id) };
  }

  async addMilestone(
    org: JobOrg,
    actorId: string,
    id: string,
    input: { name: string; amount: string; dueDate?: string | null },
  ) {
    const s = await this.sheet(id);
    this.open(s);
    const errors = projectMilestoneIssues(input);
    if (errors.length) this.invalid(errors, "INVALID_MILESTONE");
    const m: Milestone = {
      id: randomUUID(),
      name: input.name.trim(),
      amount: new D(input.amount.trim()).toFixed(),
      dueDate: input.dueDate ? toDbDate(input.dueDate) : null,
      status: "PLANNED",
      reachedOn: null,
      documentId: null,
    };
    await this.saveMilestones(
      org,
      actorId,
      s,
      [...(s.milestones ?? []), m],
      "project_milestone.added",
      { name: m.name, amount: m.amount },
    );
    return this.get(org, id);
  }

  private async saveMilestones(
    org: JobOrg,
    actorId: string,
    s: JobCostSheetDoc,
    milestones: Milestone[],
    action: string,
    data: Record<string, unknown>,
    tx?: Tx,
  ) {
    const run = async (t: Tx) => {
      const r = await this.store
        .collection(jobCostSheets)
        .updateOne(
          { id: s.id, updatedAt: s.updatedAt },
          { $set: { milestones, updatedAt: new Date() } },
        );
      if (!r.matched)
        throw new DomainError(
          "SHEET_CHANGED",
          "The sheet changed meanwhile; try again",
          HttpStatus.CONFLICT,
        );
      await this.audit.append(t, {
        orgId: org.id,
        actorId,
        action,
        entityType: "job_cost_sheet",
        entityId: s.id,
        data,
      });
    };
    if (tx) await run(tx);
    else await this.prisma.$transaction(run);
  }

  private milestone(s: JobCostSheetDoc, mid: string) {
    const m = (s.milestones ?? []).find((x) => x.id === mid);
    if (!m)
      throw new NotFoundException({
        error: "NOT_FOUND",
        message: "Milestone not found",
      });
    return m;
  }

  async reachMilestone(
    org: JobOrg,
    actorId: string,
    id: string,
    mid: string,
    input: { date: string },
  ) {
    const s = await this.sheet(id);
    this.open(s);
    const m = this.milestone(s, mid);
    if (m.status !== "PLANNED")
      this.invalid(
        [`${m.name} is already ${m.status.toLowerCase()}`],
        "MILESTONE_DONE",
      );
    if (input.date > todayIso())
      this.invalid(["A milestone cannot be reached in the future"]);
    await this.saveMilestones(
      org,
      actorId,
      s,
      (s.milestones ?? []).map((x) =>
        x.id === mid
          ? { ...x, status: "REACHED", reachedOn: toDbDate(input.date) }
          : x,
      ),
      "project_milestone.reached",
      { name: m.name, date: input.date },
    );
    return this.get(org, id);
  }

  async deleteMilestone(org: JobOrg, actorId: string, id: string, mid: string) {
    const s = await this.sheet(id);
    const m = this.milestone(s, mid);
    if (m.status !== "PLANNED")
      this.invalid(
        ["Only a milestone not yet reached can be removed"],
        "MILESTONE_DONE",
      );
    await this.saveMilestones(
      org,
      actorId,
      s,
      (s.milestones ?? []).filter((x) => x.id !== mid),
      "project_milestone.removed",
      { name: m.name },
    );
    return this.get(org, id);
  }

  /** Invoice a reached milestone (or one whose invoice was deleted or voided) on a draft invoice. */
  async invoiceMilestone(
    org: JobOrg,
    actorId: string,
    id: string,
    mid: string,
    input: { date: string; accountId: string },
  ) {
    if (input.date > todayIso())
      this.invalid(["Date the invoice today or earlier"]);
    let documentId = "";
    await this.prisma.$transaction(async (tx) => {
      await holdLock(`project-milestones:${id}`);
      const s = await this.sheet(id);
      this.open(s);
      const m = this.milestone(s, mid);
      const live = await this.liveInvoices([m.documentId]);
      if (m.status === "PLANNED")
        this.invalid(
          [`Mark ${m.name} reached before invoicing it`],
          "MILESTONE_NOT_REACHED",
        );
      if (m.status === "INVOICED" && m.documentId && live.has(m.documentId))
        this.invalid([`${m.name} is already invoiced`], "MILESTONE_DONE");
      const p = await this.prisma.dimensionValue.findFirst({
        where: { id: s.projectId, orgId: org.id },
      });
      const doc = await this.draftInvoice(
        tx,
        org,
        actorId,
        s,
        input.date,
        input.accountId,
        [
          {
            description: `${p?.code ?? ""} milestone: ${m.name}`,
            quantity: "1",
            unitPrice: m.amount,
          },
        ],
        `${p?.code ?? ""} ${p?.name ?? ""}: ${m.name}`,
      );
      documentId = doc.id;
      await this.saveMilestones(
        org,
        actorId,
        s,
        (s.milestones ?? []).map((x) =>
          x.id === mid ? { ...x, status: "INVOICED", documentId: doc.id } : x,
        ),
        "project_milestone.invoiced",
        { name: m.name, documentId: doc.id },
        tx,
      );
    });
    return { documentId, finance: await this.get(org, id) };
  }

  async setExpectedRevenue(
    org: JobOrg,
    actorId: string,
    id: string,
    input: { expectedRevenue: string | null },
  ) {
    const s = await this.sheet(id);
    const v = input.expectedRevenue?.trim() || null;
    if (v && !/^\d{1,13}(\.\d{1,4})?$/.test(v))
      this.invalid(["Give the expected revenue as an amount like 150000"]);
    await this.prisma.$transaction(async (tx) => {
      await this.store
        .collection(jobCostSheets)
        .updateOne(
          { id },
          {
            $set: {
              expectedRevenue: v ? new D(v).toFixed() : null,
              updatedAt: new Date(),
            },
          },
        );
      await this.audit.append(tx, {
        orgId: org.id,
        actorId,
        action: "job_cost_sheet.expected_revenue_set",
        entityType: "job_cost_sheet",
        entityId: s.id,
        data: { expectedRevenue: v },
      });
    });
    return this.get(org, id);
  }

  /** Every open sheet's categories at or above `threshold` percent of budget (PROJ-017 alert). */
  async budgetWarnings(org: JobOrg, threshold: number) {
    const sheets = await this.store
      .collection(jobCostSheets)
      .find({ status: "OPEN" });
    const out = [];
    for (const s of sheets) {
      const d = await this.jobs.get(org, s.id);
      const w = projectBudgetWarnings(d.categories, threshold);
      if (w.length)
        out.push({
          sheetId: s.id,
          project: d.project,
          totals: d.totals,
          warnings: w.map((x) => ({
            category: x.category,
            usedPercent: x.usedPercent.toFixed(1),
            over: x.over,
          })),
          categories: d.categories,
        });
    }
    return out;
  }

  /** Members time can be recorded for. */
  async people(org: JobOrg) {
    const ms = await this.prisma.membership.findMany({
      where: { orgId: org.id },
      select: { userId: true },
    });
    const us = await this.store
      .collection(users)
      .find({ id: { $in: ms.map((m) => m.userId) } });
    const last = new Map<
      string,
      { costRate: string; billRate: string | null }
    >();
    for (const e of await this.store
      .collection(timeEntries)
      .find({}, { sort: { createdAt: 1 } }))
      last.set(e.personId, { costRate: e.costRate, billRate: e.billRate });
    return us
      .map((u) => ({
        id: u.id,
        name: u.name,
        lastRates: last.get(u.id) ?? null,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }
}
