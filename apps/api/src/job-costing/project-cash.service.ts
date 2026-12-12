import { HttpStatus, Injectable, NotFoundException } from "@nestjs/common";
import {
  contractorCosts,
  D,
  type ExpectedProjectCash,
  minorUnits,
  projectCashFlow,
  projectClosureChecks,
  projectClosureIssues,
  type ProjectCashEvent,
  projectShare,
} from "@talk2tax/accounting-engine";
import { AuditService } from "../audit/audit.service";
import { fromDbDate, todayIso } from "../common/dates";
import { DocumentStoreService } from "../common/document-store.service";
import { DomainError } from "../common/errors";
import { PrismaService } from "../common/prisma.service";
import {
  allocations,
  contacts,
  documents,
  type DocumentDoc,
} from "../db/collections/sales";
import {
  jobCostSheets,
  type JobCostSheetDoc,
} from "../db/collections/job-costing";
import { PurchaseOrdersService } from "../purchase-orders/purchase-orders.service";
import { JobCostingService, type JobOrg } from "./job-costing.service";
import { ProjectFinanceService } from "./project-finance.service";

type Closure = NonNullable<JobCostSheetDoc["closures"]>[number];

/**
 * Project purchasing, cash flow and closure (PROJ-005, PROJ-006, PROJ-011, PROJ-012, PROJ-019).
 * Bills and invoices count for the lines tagged with the project; payments against them are
 * split by the project's share of the document. Purchase orders are linked to the project and
 * what they still have to bill is the project's commitment.
 */
@Injectable()
export class ProjectCashService {
  constructor(
    private readonly store: DocumentStoreService,
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly jobs: JobCostingService,
    private readonly finance: ProjectFinanceService,
    private readonly orders: PurchaseOrdersService,
  ) {}

  private invalid(issues: string[], code = "INVALID_PROJECT"): never {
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

  /** Invoices and bills with lines tagged with the project, their project share and what is settled. */
  async projectDocuments(org: JobOrg, projectId: string) {
    const scale = minorUnits(org.functionalCurrency);
    const docs = (await this.store.collection(documents).find(
      {
        kind: { $in: ["INVOICE", "BILL"] },
        status: { $in: ["DRAFT", "POSTED"] },
        "lines.projectId": projectId,
      } as never,
      { sort: { issueDate: 1, createdAt: 1 } },
    )) as DocumentDoc[];
    const allocs = docs.length
      ? await this.store.collection(allocations).find({
          targetId: { $in: docs.map((d) => d.id) },
          removedOn: null,
        })
      : [];
    const names = new Map(
      (
        await this.store.collection(contacts).find({
          id: { $in: [...new Set(docs.map((d) => d.contactId))] },
        })
      ).map((c) => [c.id, c.name]),
    );
    return docs.map((d) => {
      const share = projectShare(d.lines, projectId);
      const mine = allocs.filter((a) => a.targetId === d.id);
      const settled = mine.reduce((x, a) => x.plus(a.amount), new D(0));
      const rate = new D(d.exchangeRate || "1");
      const fx = (x: InstanceType<typeof D>) =>
        x.times(share.share).times(rate).toDecimalPlaces(scale);
      return {
        doc: d,
        contactName: names.get(d.contactId) ?? "",
        share: share.share,
        projectAmount: share.projectGross.times(rate).toDecimalPlaces(scale),
        paid: fx(settled),
        outstanding: fx(new D(d.total).minus(settled)),
        /** Still open for the project, in the document's own currency. */
        openForeign: new D(d.total)
          .minus(settled)
          .times(share.share)
          .toDecimalPlaces(minorUnits(d.currency)),
        payments: mine
          .filter((a) => a.paymentId)
          .map((a) => ({
            date: fromDbDate(a.date),
            paymentId: a.paymentId!,
            amount: fx(new D(a.amount)),
          })),
      };
    });
  }

  private async linkedOrders(org: JobOrg, s: JobCostSheetDoc) {
    const out = [];
    for (const oid of s.purchaseOrderIds ?? []) {
      try {
        out.push(await this.orders.get(org, oid));
      } catch {
        // A deleted draft order drops off the project.
      }
    }
    return out;
  }

  async get(org: JobOrg, id: string) {
    const scale = minorUnits(org.functionalCurrency);
    const s = await this.sheet(id);
    const detail = await this.jobs.get(org, id);
    const fin = await this.finance.get(org, id);
    const docs = await this.projectDocuments(org, s.projectId);
    const posted = docs.filter((d) => d.doc.status === "POSTED");
    const bills = posted.filter((d) => d.doc.kind === "BILL");
    const invoices = posted.filter((d) => d.doc.kind === "INVOICE");
    const orders = await this.linkedOrders(org, s);
    const cur = org.functionalCurrency;
    const today = todayIso();

    // Contractors: the project's lines on bills that go to the subcontractors category.
    const subAccounts = new Set(
      detail.categoryAccounts
        .filter((c) => c.category === "SUBCONTRACT")
        .map((c) => c.account.id),
    );
    const contractorBills = bills
      .map((b) => {
        const sub = projectShare(
          b.doc.lines.filter((l) => subAccounts.has(l.accountId)),
          s.projectId,
        ).projectGross;
        if (sub.isZero() || b.projectAmount.isZero()) return null;
        const part = sub
          .times(b.doc.exchangeRate || "1")
          .toDecimalPlaces(scale);
        return {
          vendorId: b.doc.contactId,
          vendorName: b.contactName,
          amount: part.toFixed(scale),
          paid: b.paid
            .times(part)
            .div(b.projectAmount)
            .toDecimalPlaces(scale)
            .toFixed(scale),
        };
      })
      .filter((x) => x !== null);

    // Cash flow: actual payments split by share, then what is still expected.
    const actual: ProjectCashEvent[] = [
      ...invoices.flatMap((d) =>
        d.payments.map((p) => ({
          date: p.date,
          direction: "IN" as const,
          amount: p.amount.toFixed(),
        })),
      ),
      ...bills.flatMap((d) =>
        d.payments.map((p) => ({
          date: p.date,
          direction: "OUT" as const,
          amount: p.amount.toFixed(),
        })),
      ),
    ];
    const expected: ExpectedProjectCash[] = [
      ...invoices
        .filter((d) => d.outstanding.gt(0))
        .map((d) => ({
          date: fromDbDate(d.doc.dueDate),
          direction: "IN" as const,
          amount: d.outstanding.toFixed(),
          source: "INVOICE" as const,
        })),
      ...bills
        .filter((d) => d.outstanding.gt(0))
        .map((d) => ({
          date: fromDbDate(d.doc.dueDate),
          direction: "OUT" as const,
          amount: d.outstanding.toFixed(),
          source: "BILL" as const,
        })),
      ...fin.milestones
        .filter((m) => m.status !== "INVOICED")
        .map((m) => ({
          date: m.dueDate ?? today,
          direction: "IN" as const,
          amount: m.amount,
          source: "MILESTONE" as const,
        })),
      ...orders
        .filter((o) => o.currency === cur && new D(o.toBill).gt(0))
        .map((o) => ({
          date: o.expectedDate ?? today,
          direction: "OUT" as const,
          amount: o.toBill,
          source: "PURCHASE_ORDER" as const,
        })),
    ];
    if (new D(fin.time.unbilled ?? "0").gt(0))
      expected.push({
        date: today,
        direction: "IN",
        amount: fin.time.unbilled!,
        source: "INVOICE",
      });
    const flow = projectCashFlow(
      { actual, expected, asOf: today, monthsAhead: 3 },
      scale,
    );

    // Bills raised from a linked order that do not carry the project.
    const untagged = orders.flatMap((o) =>
      o.bills
        .filter(
          (b) => b.status !== "VOID" && !docs.some((d) => d.doc.id === b.id),
        )
        .map((b) => ({
          id: b.id,
          number: b.number,
          order: o.reference,
          total: b.total,
        })),
    );

    const checks = this.closureChecks(fin, detail, docs, orders, cur);
    const m = (x: InstanceType<typeof D>) => x.toFixed(scale);
    return {
      sheetId: s.id,
      kind: s.kind,
      status: s.status,
      project: detail.project,
      purchaseOrders: orders.map((o) => ({
        id: o.id,
        reference: o.reference,
        vendor: o.contact,
        state: o.state,
        orderDate: o.orderDate,
        expectedDate: o.expectedDate,
        currency: o.currency,
        total: o.total,
        toBill: o.toBill,
      })),
      committed: m(
        orders
          .filter((o) => o.currency === cur)
          .reduce((x, o) => x.plus(o.toBill), new D(0)),
      ),
      untaggedBills: untagged,
      bills: bills.map((b) => ({
        id: b.doc.id,
        number: b.doc.number,
        vendorInvoice: b.doc.reference,
        vendor: { id: b.doc.contactId, name: b.contactName },
        issueDate: fromDbDate(b.doc.issueDate),
        dueDate: fromDbDate(b.doc.dueDate),
        currency: b.doc.currency,
        projectAmount: m(b.projectAmount),
        sharePercent: b.share.times(100).toFixed(1), // not money
        paid: m(b.paid),
        outstanding: m(b.outstanding),
        overdue: b.outstanding.gt(0) && fromDbDate(b.doc.dueDate) < today,
      })),
      vendorPayments: bills
        .flatMap((b) =>
          b.payments.map((p) => ({
            date: p.date,
            paymentId: p.paymentId,
            billId: b.doc.id,
            billNumber: b.doc.number,
            vendor: b.contactName,
            amount: m(p.amount),
          })),
        )
        .sort((a, b) => b.date.localeCompare(a.date)),
      contractors: contractorCosts(contractorBills).map((c) => ({
        vendorId: c.vendorId,
        vendorName: c.vendorName,
        bills: c.bills,
        amount: m(c.amount),
        paid: m(c.paid),
        outstanding: m(c.outstanding),
      })),
      subcontractAccounts: subAccounts.size,
      cashFlow: {
        months: flow.months.map((x) => ({
          month: x.month,
          received: m(x.received),
          paid: m(x.paid),
          expectedIn: m(x.expectedIn),
          expectedOut: m(x.expectedOut),
          net: m(x.net),
          cumulative: m(x.cumulative),
        })),
        received: m(flow.received),
        paid: m(flow.paid),
        expectedIn: m(flow.expectedIn),
        expectedOut: m(flow.expectedOut),
        position: m(flow.position),
        lowest: m(flow.lowest),
        lowestMonth: flow.lowestMonth,
      },
      closure: {
        checks: checks.map((c) => ({
          key: c.key,
          blocking: c.blocking,
          amount: m(c.amount),
          detail: c.detail,
        })),
        history: (s.closures ?? []).map((c) => ({
          closedOn: fromDbDate(c.closedOn),
          note: c.note,
          waived: c.waived,
          snapshot: c.snapshot,
          reopenedOn: c.reopenedOn ? fromDbDate(c.reopenedOn) : null,
        })),
      },
      totals: detail.totals,
      can: detail.can,
    };
  }

  private closureChecks(
    fin: Awaited<ReturnType<ProjectFinanceService["get"]>>,
    detail: Awaited<ReturnType<JobCostingService["get"]>>,
    docs: Awaited<ReturnType<ProjectCashService["projectDocuments"]>>,
    orders: Awaited<ReturnType<ProjectCashService["linkedOrders"]>>,
    cur: string,
  ) {
    const sum = (xs: { amount: InstanceType<typeof D> }[]) => ({
      count: xs.length,
      amount: xs.reduce((x, y) => x.plus(y.amount), new D(0)).toFixed(),
    });
    const drafts = docs.filter(
      (d) => d.doc.kind === "INVOICE" && d.doc.status === "DRAFT",
    );
    const posted = docs.filter((d) => d.doc.status === "POSTED");
    const notInvoiced = fin.milestones.filter((m) => m.status !== "INVOICED");
    const openOrders = orders.filter(
      (o) => new D(o.toBill).gt(0) && o.currency === cur,
    );
    return projectClosureChecks({
      unbilledTime: fin.time.unbilled ?? "0",
      labourNotPosted: fin.time.costToPost ?? "0",
      milestonesNotInvoiced: sum(
        notInvoiced.map((m) => ({ amount: new D(m.amount) })),
      ),
      draftInvoices: sum(drafts.map((d) => ({ amount: d.projectAmount }))),
      purchaseOrdersToBill: sum(
        openOrders.map((o) => ({ amount: new D(o.toBill) })),
      ),
      contractUnrecognised: detail.contract?.now
        ? new D(detail.contract.now.adjustment).abs().toFixed()
        : null,
      unpaidInvoices: sum(
        posted
          .filter((d) => d.doc.kind === "INVOICE" && d.outstanding.gt(0))
          .map((d) => ({ amount: d.outstanding })),
      ),
      unpaidBills: sum(
        posted
          .filter((d) => d.doc.kind === "BILL" && d.outstanding.gt(0))
          .map((d) => ({ amount: d.outstanding })),
      ),
    });
  }

  async linkOrder(org: JobOrg, actorId: string, id: string, orderId: string) {
    const s = await this.sheet(id);
    if (s.status !== "OPEN")
      this.invalid(["This project is closed; reopen it first"], "SHEET_CLOSED");
    const o = await this.orders.get(org, orderId);
    if ((s.purchaseOrderIds ?? []).includes(orderId))
      this.invalid(["That purchase order is already on the project"]);
    const other = await this.store
      .collection(jobCostSheets)
      .findOne({ purchaseOrderIds: orderId } as never);
    if (other)
      this.invalid([
        `${o.reference} is already linked to another project; unlink it there first`,
      ]);
    await this.save(
      org,
      actorId,
      s,
      {
        purchaseOrderIds: [...(s.purchaseOrderIds ?? []), orderId],
      },
      "job_cost_sheet.order_linked",
      { orderId, reference: o.reference },
    );
    return this.get(org, id);
  }

  async unlinkOrder(org: JobOrg, actorId: string, id: string, orderId: string) {
    const s = await this.sheet(id);
    if (!(s.purchaseOrderIds ?? []).includes(orderId))
      throw new NotFoundException({
        error: "NOT_FOUND",
        message: "That purchase order is not on the project",
      });
    await this.save(
      org,
      actorId,
      s,
      {
        purchaseOrderIds: (s.purchaseOrderIds ?? []).filter(
          (x) => x !== orderId,
        ),
      },
      "job_cost_sheet.order_unlinked",
      { orderId },
    );
    return this.get(org, id);
  }

  /** Close the project: settle what is left, or say why in a note. The figures at closing are kept. */
  async close(
    org: JobOrg,
    actorId: string,
    id: string,
    input: { date: string; note?: string | null },
  ) {
    const s = await this.sheet(id);
    if (s.status !== "OPEN")
      this.invalid(["This project is already closed"], "SHEET_CLOSED");
    if (input.date > todayIso())
      this.invalid(["A project cannot be closed on a future date"]);
    const view = await this.get(org, id);
    const checks = view.closure.checks.map((c) => ({
      ...c,
      amount: new D(c.amount),
    }));
    const issues = projectClosureIssues(checks, input.note);
    if (issues.length) this.invalid(issues, "CLOSURE_BLOCKED");
    const closure: Closure = {
      closedOn: new Date(`${input.date}T00:00:00Z`),
      closedById: actorId,
      note: input.note?.trim() || null,
      waived: checks.filter((c) => c.blocking).map((c) => c.key),
      snapshot: {
        budget: view.totals.budget,
        cost: view.totals.cost,
        revenue: view.totals.revenue,
        margin: view.totals.margin,
        cashPosition: view.cashFlow.position,
      },
      reopenedOn: null,
      reopenedById: null,
    };
    await this.save(
      org,
      actorId,
      s,
      {
        status: "CLOSED",
        closures: [...(s.closures ?? []), closure],
      },
      "job_cost_sheet.closed",
      {
        date: input.date,
        waived: closure.waived,
        snapshot: closure.snapshot,
      },
    );
    return this.get(org, id);
  }

  async reopen(org: JobOrg, actorId: string, id: string) {
    const s = await this.sheet(id);
    if (s.status !== "CLOSED")
      this.invalid(["This project is open"], "SHEET_OPEN");
    const list = [...(s.closures ?? [])];
    const last = list.at(-1);
    if (last)
      list[list.length - 1] = {
        ...last,
        reopenedOn: new Date(`${todayIso()}T00:00:00Z`),
        reopenedById: actorId,
      };
    await this.save(
      org,
      actorId,
      s,
      { status: "OPEN", closures: list },
      "job_cost_sheet.reopened",
      {},
    );
    return this.get(org, id);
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
}
