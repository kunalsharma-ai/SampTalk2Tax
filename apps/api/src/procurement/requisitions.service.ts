import { randomUUID } from "node:crypto";
import { HttpStatus, Injectable, NotFoundException } from "@nestjs/common";
import {
  compareQuotations,
  D,
  minorUnits,
  requisitionDeciderIssue,
  requisitionEstimate,
  requisitionIssues,
  requisitionRefusal,
  procurementPolicyIssues,
  requisitionApprovalRule,
  requisitionApprovalStep,
  type ProcurementApprovalPolicy,
  type RequisitionAction,
  type RequisitionLineInput,
} from "@talk2tax/accounting-engine";
import { isDuplicateKeyError } from "@talk2tax/document-db";
import { hasPermission } from "@talk2tax/security";
import { AuditService } from "../audit/audit.service";
import { fromDbDate, todayIso, toDbDate } from "../common/dates";
import { DocumentStoreService } from "../common/document-store.service";
import { DomainError } from "../common/errors";
import { PrismaService } from "../common/prisma.service";
import { accounts } from "../db/collections/chart";
import { users } from "../db/collections/identity";
import {
  procurementPolicies,
  PurchaseRequisitionDoc,
  purchaseRequisitions,
  requisitionQuotes,
} from "../db/collections/procurement";
import { contacts } from "../db/collections/sales";
import { organizations } from "../db/collections/tenancy";
import { nextCounter } from "../db/counters";
import { PurchaseOrdersService } from "../purchase-orders/purchase-orders.service";
import { SalesOrg } from "../sales-orders/sales-orders.service";
import { MailerService } from "../workflows/email";
import { ProcurementBudgetService } from "./procurement-budget.service";
import { ProcurementInsightsService } from "./procurement-insights.service";

export interface RequisitionInput {
  title: string;
  justification?: string | null;
  neededBy: string;
  lines: RequisitionLineInput[];
}

export interface QuoteRequestInput {
  vendorIds: string[];
  respondBy: string;
  message?: string | null;
}

export interface QuoteInput {
  vendorId: string;
  receivedOn: string;
  validUntil: string;
  leadTimeDays: number;
  reference?: string | null;
  lines: { lineId: string; unitPrice: string }[];
}

type Acc = {
  id: string;
  code: string;
  name: string;
  type: string;
  subtype: string | null;
  isPostable: boolean;
  isActive: boolean;
};
/** Lines are charged to an expense, an inventory account or a fixed asset, as a bill line would be. */
const CHARGEABLE = (a: Acc) =>
  a.isPostable &&
  a.isActive &&
  (a.type === "EXPENSE" ||
    (a.type === "ASSET" &&
      ["INVENTORY", "FIXED_ASSET", "PREPAID"].includes(a.subtype ?? "")));

/**
 * Purchase requisitions, requests for quotation and quotation comparison (PROC-001..005). Anyone
 * who can see purchases may ask to buy; someone with approvals.decide other than the asker
 * approves or rejects; a buyer (purchases.manage) requests quotes from vendors, emailing those
 * with an address, records the quotes, compares them and awards one, which becomes a draft
 * purchase order with the quoted prices. MongoDB only.
 */
@Injectable()
export class RequisitionsService {
  constructor(
    private readonly store: DocumentStoreService,
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly orders: PurchaseOrdersService,
    private readonly mailer: MailerService,
    private readonly budget: ProcurementBudgetService,
    private readonly insights: ProcurementInsightsService,
  ) {}

  private scale(org: SalesOrg) {
    return minorUnits(org.functionalCurrency);
  }

  private invalid(issues: string[], code = "INVALID_REQUISITION"): never {
    throw new DomainError(
      code,
      issues.join("; "),
      HttpStatus.UNPROCESSABLE_ENTITY,
      { issues },
    );
  }

  private refuse(r: PurchaseRequisitionDoc, action: RequisitionAction) {
    const why = requisitionRefusal(r.status, action);
    if (why)
      throw new DomainError("REQUISITION_STATUS", why, HttpStatus.CONFLICT);
  }

  private can(org: SalesOrg, r: PurchaseRequisitionDoc | null, userId: string) {
    const buyer = hasPermission(org.role, "purchases.manage");
    const mine = !r || r.requestedById === userId;
    return {
      edit: !!r && r.status === "DRAFT" && (mine || buyer),
      decide:
        !!r &&
        r.status === "SUBMITTED" &&
        hasPermission(org.role, "approvals.decide") &&
        r.requestedById !== userId &&
        !(r.approvals ?? []).some((a) => a.userId === userId),
      buy: !!r && r.status === "APPROVED" && buyer,
      cancel:
        !!r &&
        ["DRAFT", "SUBMITTED", "APPROVED"].includes(r.status) &&
        (mine || buyer),
    };
  }

  private async find(id: string) {
    const r = await this.store.collection(purchaseRequisitions).findById(id);
    if (!r)
      throw new NotFoundException({
        error: "NOT_FOUND",
        message: "Requisition not found",
      });
    return r;
  }

  private async checkLines(lines: RequisitionLineInput[], errors: string[]) {
    const ids = [...new Set(lines.map((l) => l.accountId).filter(Boolean))];
    const rows = ids.length
      ? ((await this.store
          .collection(accounts)
          .find({ id: { $in: ids } })) as unknown as Acc[])
      : [];
    const ok = new Set(rows.filter(CHARGEABLE).map((a) => a.id));
    lines.forEach((l, i) => {
      if (l.accountId && !ok.has(l.accountId))
        errors.push(
          `Line ${i + 1}: charge it to an expense, inventory, prepaid or fixed asset account`,
        );
    });
  }

  private async content(org: SalesOrg, input: RequisitionInput) {
    const errors = requisitionIssues(input, todayIso());
    await this.checkLines(input.lines ?? [], errors);
    if (errors.length) this.invalid(errors);
    const scale = this.scale(org);
    const est = requisitionEstimate(input.lines, scale);
    return {
      title: input.title.trim(),
      justification: input.justification?.trim() || null,
      neededBy: toDbDate(input.neededBy),
      lines: input.lines.map((l) => ({
        id: randomUUID(),
        description: l.description.trim(),
        quantity: new D(l.quantity).toFixed(),
        unit: l.unit?.trim() || null,
        estimatedUnitPrice: new D(l.estimatedUnitPrice).toFixed(),
        accountId: l.accountId,
      })),
      estimatedTotal: est.total.toFixed(scale),
    };
  }

  async create(org: SalesOrg, actorId: string, input: RequisitionInput) {
    const c = await this.content(org, input);
    const number = await this.prisma.$transaction(
      async (tx) =>
        `PR-${String(await nextCounter(tx, org.id, "doc:REQUISITION")).padStart(6, "0")}`,
    );
    const now = new Date();
    const id = (
      await this.store.collection(purchaseRequisitions).insertOne({
        orgId: org.id,
        number,
        ...c,
        status: "DRAFT",
        requestedById: actorId,
        submittedAt: null,
        decidedById: null,
        decidedAt: null,
        decisionNote: null,
        quoteRequests: [],
        respondBy: null,
        awardedQuoteId: null,
        purchaseOrderId: null,
        cancelReason: null,
        createdAt: now,
        updatedAt: now,
      })
    ).id;
    await this.log(org.id, actorId, "requisition.created", id, {
      number,
      title: c.title,
      estimatedTotal: c.estimatedTotal,
      lines: c.lines.length,
    });
    return this.get(org, actorId, id);
  }

  async update(
    org: SalesOrg,
    actorId: string,
    id: string,
    input: RequisitionInput,
  ) {
    const r = await this.find(id);
    this.refuse(r, "EDIT");
    if (!this.can(org, r, actorId).edit)
      throw new DomainError(
        "FORBIDDEN",
        "Only the person who asked or a buyer can change it",
        HttpStatus.FORBIDDEN,
      );
    const c = await this.content(org, input);
    const done = await this.store
      .collection(purchaseRequisitions)
      .updateOne(
        { id, status: "DRAFT", updatedAt: r.updatedAt },
        { $set: { ...c, updatedAt: new Date() } },
      );
    if (!done.matched)
      throw new DomainError(
        "REQUISITION_CHANGED",
        "The requisition changed while you were editing it; reload and try again",
        HttpStatus.CONFLICT,
      );
    await this.log(org.id, actorId, "requisition.updated", id, {
      number: r.number,
      estimatedTotal: c.estimatedTotal,
      lines: c.lines.length,
    });
    return this.get(org, actorId, id);
  }

  /** Moves the requisition from one status to another only if nobody else moved it first. */
  private async transition(
    r: PurchaseRequisitionDoc,
    set: Partial<PurchaseRequisitionDoc>,
  ) {
    const done = await this.store
      .collection(purchaseRequisitions)
      .updateOne(
        { id: r.id, status: r.status, updatedAt: r.updatedAt },
        { $set: { ...set, updatedAt: new Date() } },
      );
    if (!done.matched)
      throw new DomainError(
        "REQUISITION_CHANGED",
        "The requisition changed meanwhile; reload and try again",
        HttpStatus.CONFLICT,
      );
  }

  async submit(org: SalesOrg, actorId: string, id: string) {
    const r = await this.find(id);
    this.refuse(r, "SUBMIT");
    if (!this.can(org, r, actorId).edit)
      throw new DomainError(
        "FORBIDDEN",
        "Only the person who asked or a buyer can submit it",
        HttpStatus.FORBIDDEN,
      );
    if (fromDbDate(r.neededBy) < todayIso())
      this.invalid(["The date it is needed by has passed: change it first"]);
    const rule = requisitionApprovalRule(
      await this.policy(org.id),
      r.estimatedTotal,
    );
    await this.transition(r, {
      status: "SUBMITTED",
      submittedAt: new Date(),
      approvals: [],
      approvalsNeeded: rule.approvalsNeeded,
      seniorNeeded: rule.seniorNeeded,
    });
    await this.log(org.id, actorId, "requisition.submitted", id, {
      number: r.number,
      estimatedTotal: r.estimatedTotal,
    });
    return this.get(org, actorId, id);
  }

  async decide(
    org: SalesOrg,
    actorId: string,
    id: string,
    input: { decision: "APPROVE" | "REJECT"; note?: string | null },
  ) {
    const r = await this.find(id);
    this.refuse(r, "DECIDE");
    const self = requisitionDeciderIssue(r.requestedById, actorId);
    if (self)
      throw new DomainError("OWN_REQUISITION", self, HttpStatus.FORBIDDEN);
    // PROC-008: the hierarchy fixed when it was sent for approval.
    const given = r.approvals ?? [];
    const step = requisitionApprovalStep(
      {
        requestedById: r.requestedById,
        approvals: given,
        approvalsNeeded: r.approvalsNeeded ?? 1,
        seniorNeeded: r.seniorNeeded ?? false,
      },
      { id: actorId, senior: ["OWNER", "ADMIN"].includes(org.role) },
    );
    if (input.decision === "APPROVE" && step.refusal)
      throw new DomainError(
        "APPROVAL_NOT_ALLOWED",
        step.refusal,
        HttpStatus.FORBIDDEN,
      );
    const note = input.note?.trim() || null;
    if (input.decision === "REJECT" && !note)
      this.invalid(["Say why it is rejected"]);
    // PROC-019/020: approving over the budget is allowed, but only with a reason on record.
    const check =
      input.decision === "APPROVE"
        ? await this.budget.checkRequisition(org, r)
        : null;
    if (check?.overBudget && !note)
      throw new DomainError(
        "OVER_BUDGET_NOTE_REQUIRED",
        `${check.summary} Add a note before approving.`,
        HttpStatus.CONFLICT,
        {
          issues: check.lines
            .filter((l) => l.state === "OVER")
            .map(
              (l) =>
                `${l.account ? `${l.account.code} ${l.account.name}` : "An account"} goes ${l.overBy} over its budget`,
            ),
        },
      );
    const now = new Date();
    const approvals =
      input.decision === "APPROVE"
        ? [...given, { userId: actorId, at: now, note }]
        : given;
    const partly = input.decision === "APPROVE" && !step.final;
    await this.transition(
      r,
      partly
        ? { approvals, overBudgetApproved: !!check?.overBudget }
        : {
            status: input.decision === "APPROVE" ? "APPROVED" : "REJECTED",
            approvals,
            decidedById: actorId,
            decidedAt: now,
            decisionNote: note,
            overBudgetApproved: !!check?.overBudget,
          },
    );
    await this.log(
      org.id,
      actorId,
      partly
        ? "requisition.first_approval"
        : input.decision === "APPROVE"
          ? "requisition.approved"
          : "requisition.rejected",
      id,
      {
        number: r.number,
        note,
        ...(check
          ? {
              budget: {
                fiscalYear: check.fiscalYear,
                overBudget: check.overBudget,
                lines: check.lines.map((l) => ({
                  accountId: l.accountId,
                  requested: l.requested,
                  availableBefore: l.availableBefore,
                  state: l.state,
                })),
              },
            }
          : {}),
      },
    );
    return this.get(org, actorId, id);
  }

  async cancel(org: SalesOrg, actorId: string, id: string, reason: string) {
    const r = await this.find(id);
    this.refuse(r, "CANCEL");
    if (!this.can(org, r, actorId).cancel)
      throw new DomainError(
        "FORBIDDEN",
        "Only the person who asked or a buyer can cancel it",
        HttpStatus.FORBIDDEN,
      );
    if (!reason?.trim()) this.invalid(["Say why it is cancelled"]);
    await this.transition(r, {
      status: "CANCELLED",
      cancelReason: reason.trim(),
    });
    await this.log(org.id, actorId, "requisition.cancelled", id, {
      number: r.number,
      reason: reason.trim(),
    });
    return this.get(org, actorId, id);
  }

  private async vendors(ids: string[]) {
    const rows = ids.length
      ? await this.store
          .collection(contacts)
          .find({ id: { $in: [...new Set(ids)] } })
      : [];
    return new Map(rows.filter((c) => c.isVendor).map((c) => [c.id, c]));
  }

  /** Asks vendors for quotes: emails those with an address and records every request. */
  async requestQuotes(
    org: SalesOrg,
    actorId: string,
    id: string,
    input: QuoteRequestInput,
  ) {
    const r = await this.find(id);
    this.refuse(r, "REQUEST_QUOTES");
    const errors: string[] = [];
    const ids = [...new Set(input.vendorIds ?? [])];
    if (!ids.length) errors.push("Choose at least one vendor");
    if (ids.length > 20) errors.push("Ask at most 20 vendors at once");
    const found = await this.vendors(ids);
    if (ids.some((v) => !found.has(v)))
      errors.push("Every vendor must be a vendor contact");
    if (input.respondBy < todayIso())
      errors.push("The reply-by date has passed");
    if (input.respondBy > fromDbDate(r.neededBy))
      errors.push("Ask for replies before the date it is needed by");
    if (errors.length) this.invalid(errors);
    const org$ = await this.store.collection(organizations).findById(org.id);
    const asked = new Set(r.quoteRequests.map((q) => q.vendorId));
    const lines = r.lines
      .map(
        (l, i) =>
          `${i + 1}. ${l.description}: ${new D(l.quantity).toFixed()}${l.unit ? ` ${l.unit}` : ""}`,
      )
      .join("\n");
    const requests = [...r.quoteRequests];
    for (const vid of ids.filter((v) => !asked.has(v))) {
      const v = found.get(vid)!;
      let emailedTo: string | null = null;
      let emailError: string | null = null;
      if (v.email) {
        const sent = await this.mailer.send(org.id, {
          to: [v.email],
          subject: `Request for quotation ${r.number}: ${r.title}`,
          text: `Dear ${v.name},\n\n${org$?.name ?? "We"} would like your quotation for the following, needed by ${fromDbDate(r.neededBy)}:\n\n${lines}\n\nPlease reply by ${input.respondBy} with a unit price for each line, how long delivery takes and how long your prices hold.${input.message?.trim() ? `\n\n${input.message.trim()}` : ""}\n\nReference: ${r.number}`,
          messageId: `<rfq-${r.id}-${vid}@talk2tax>`,
          context: { source: "OTHER", approvedByPerson: true, toContact: true },
        });
        if (sent.ok) emailedTo = v.email;
        else emailError = sent.error;
      } else
        emailError =
          "No email address on the vendor: send the request yourself";
      requests.push({ vendorId: vid, emailedTo, emailError });
    }
    await this.transition(r, {
      quoteRequests: requests,
      respondBy: toDbDate(input.respondBy),
    });
    await this.log(org.id, actorId, "requisition.quotes_requested", id, {
      number: r.number,
      vendors: ids.length,
      emailed: requests.filter((q) => q.emailedTo).length,
      respondBy: input.respondBy,
    });
    return this.get(org, actorId, id);
  }

  async recordQuote(
    org: SalesOrg,
    actorId: string,
    id: string,
    input: QuoteInput,
  ) {
    const r = await this.find(id);
    this.refuse(r, "RECORD_QUOTE");
    const errors: string[] = [];
    if (!(await this.vendors([input.vendorId])).has(input.vendorId))
      errors.push("Choose a vendor contact");
    if (input.receivedOn > todayIso())
      errors.push("The quote cannot be received in the future");
    if (input.validUntil < input.receivedOn)
      errors.push("The quote must be valid on the day it was received");
    if (
      !Number.isInteger(input.leadTimeDays) ||
      input.leadTimeDays < 0 ||
      input.leadTimeDays > 365
    )
      errors.push("Give the delivery time in days, 0 to 365");
    const lineIds = new Set(r.lines.map((l) => l.id));
    const priced = (input.lines ?? []).filter((l) => l.unitPrice?.trim());
    if (!priced.length) errors.push("Give a price for at least one line");
    if (priced.some((l) => !lineIds.has(l.lineId)))
      errors.push("A price is for a line that is not on the requisition");
    if (new Set(priced.map((l) => l.lineId)).size !== priced.length)
      errors.push("A line is priced twice");
    if (priced.some((l) => !/^\d{1,12}(\.\d{1,6})?$/.test(l.unitPrice.trim())))
      errors.push("Give each unit price as an amount like 250.00");
    if (errors.length) this.invalid(errors);
    try {
      await this.store.collection(requisitionQuotes).insertOne({
        orgId: org.id,
        requisitionId: id,
        vendorId: input.vendorId,
        receivedOn: toDbDate(input.receivedOn),
        validUntil: toDbDate(input.validUntil),
        leadTimeDays: input.leadTimeDays,
        reference: input.reference?.trim() || null,
        lines: priced.map((l) => ({
          lineId: l.lineId,
          unitPrice: new D(l.unitPrice.trim()).toFixed(),
        })),
        createdById: actorId,
        createdAt: new Date(),
      });
    } catch (e) {
      if (isDuplicateKeyError(e))
        throw new DomainError(
          "QUOTE_EXISTS",
          "This vendor already has a quote on the requisition: remove it to record a new one",
          HttpStatus.CONFLICT,
        );
      throw e;
    }
    await this.log(org.id, actorId, "requisition.quote_recorded", id, {
      number: r.number,
      vendorId: input.vendorId,
      lines: priced.length,
    });
    return this.get(org, actorId, id);
  }

  async removeQuote(
    org: SalesOrg,
    actorId: string,
    id: string,
    quoteId: string,
  ) {
    const r = await this.find(id);
    this.refuse(r, "RECORD_QUOTE");
    const q = await this.store
      .collection(requisitionQuotes)
      .findOne({ id: quoteId, requisitionId: id });
    if (!q)
      throw new NotFoundException({
        error: "NOT_FOUND",
        message: "Quote not found",
      });
    await this.store.collection(requisitionQuotes).deleteOne({ id: quoteId });
    await this.log(org.id, actorId, "requisition.quote_removed", id, {
      number: r.number,
      vendorId: q.vendorId,
    });
    return this.get(org, actorId, id);
  }

  /** Awards a quote: a draft purchase order with the quoted prices, for the buyer to check and issue. */
  async award(
    org: SalesOrg,
    actorId: string,
    id: string,
    input: { quoteId: string; reason?: string | null },
  ) {
    const r = await this.find(id);
    this.refuse(r, "AWARD");
    const q = await this.store
      .collection(requisitionQuotes)
      .findOne({ id: input.quoteId, requisitionId: id });
    if (!q)
      throw new NotFoundException({
        error: "NOT_FOUND",
        message: "Quote not found",
      });
    const price = new Map(q.lines.map((l) => [l.lineId, l.unitPrice]));
    const missing = r.lines.filter((l) => !price.has(l.id));
    if (missing.length)
      this.invalid(
        [
          `This quote does not price ${missing.map((l) => l.description).join(", ")}`,
        ],
        "QUOTE_INCOMPLETE",
      );
    if (fromDbDate(q.validUntil) < todayIso())
      this.invalid(
        ["This quote has expired: ask the vendor to renew it"],
        "QUOTE_EXPIRED",
      );
    const comparison = await this.comparison(org, r);
    const reason = input.reason?.trim() || null;
    if (
      comparison.recommendedId &&
      comparison.recommendedId !== q.id &&
      !reason
    )
      this.invalid(
        ["Say why you are not taking the recommended quote"],
        "REASON_REQUIRED",
      );
    // Claim the requisition first, so two buyers cannot both raise an order from it.
    await this.transition(r, { status: "ORDERED", awardedQuoteId: q.id });
    const claimed = await this.find(id);
    let orderId: string;
    try {
      const order = await this.orders.create(
        org,
        { id: actorId },
        {
          contactId: q.vendorId,
          orderDate: todayIso(),
          expectedDate: new Date(
            Date.parse(`${todayIso()}T00:00:00Z`) + q.leadTimeDays * 86_400_000,
          )
            .toISOString()
            .slice(0, 10),
          reference: r.number,
          memo: `${r.number}: ${r.title}`.slice(0, 500),
          lines: r.lines.map((l) => ({
            accountId: l.accountId,
            description: l.description,
            quantity: l.quantity,
            unitPrice: price.get(l.id)!,
          })),
        },
      );
      orderId = order.id;
    } catch (e) {
      await this.store.collection(purchaseRequisitions).updateOne(
        { id, status: "ORDERED", updatedAt: claimed.updatedAt },
        {
          $set: {
            status: "APPROVED",
            awardedQuoteId: null,
            updatedAt: new Date(),
          },
        },
      );
      throw e;
    }
    await this.store
      .collection(purchaseRequisitions)
      .updateOne(
        { id },
        { $set: { purchaseOrderId: orderId, updatedAt: new Date() } },
      );
    await this.log(org.id, actorId, "requisition.awarded", id, {
      number: r.number,
      quoteId: q.id,
      vendorId: q.vendorId,
      purchaseOrderId: orderId,
      recommended: comparison.recommendedId === q.id,
      reason,
    });
    return this.get(org, actorId, id);
  }

  private async comparison(org: SalesOrg, r: PurchaseRequisitionDoc) {
    const quotes = await this.store
      .collection(requisitionQuotes)
      .find({ requisitionId: r.id }, { sort: { receivedOn: 1 } });
    const names = await this.vendors(quotes.map((q) => q.vendorId));
    return compareQuotations(
      r.lines.map((l) => ({ id: l.id, quantity: l.quantity })),
      r.estimatedTotal,
      fromDbDate(r.neededBy),
      quotes.map((q) => ({
        id: q.id,
        vendorId: q.vendorId,
        vendorName: names.get(q.vendorId)?.name ?? "Vendor",
        receivedOn: fromDbDate(q.receivedOn),
        validUntil: fromDbDate(q.validUntil),
        leadTimeDays: q.leadTimeDays,
        prices: Object.fromEntries(q.lines.map((l) => [l.lineId, l.unitPrice])),
      })),
      todayIso(),
      this.scale(org),
    );
  }

  async list(
    org: SalesOrg,
    userId: string,
    f: { status?: string; mine?: boolean },
  ) {
    const filter: Record<string, unknown> = {};
    if (f.status) filter.status = f.status;
    if (f.mine) filter.requestedById = userId;
    const rows = await this.store
      .collection(purchaseRequisitions)
      .find(filter, { sort: { createdAt: -1 }, limit: 500 });
    const names = await this.names(rows.map((r) => r.requestedById));
    const count = (s: string) => rows.filter((r) => r.status === s).length;
    return {
      items: rows.map((r) => ({
        id: r.id,
        number: r.number,
        title: r.title,
        neededBy: fromDbDate(r.neededBy),
        estimatedTotal: new D(r.estimatedTotal).toFixed(this.scale(org)),
        status: r.status,
        requestedBy: names.get(r.requestedById) ?? null,
        mine: r.requestedById === userId,
        lines: r.lines.length,
        purchaseOrderId: r.purchaseOrderId,
      })),
      counts: {
        waiting: count("SUBMITTED"),
        toSource: count("APPROVED"),
        ordered: count("ORDERED"),
      },
      can: {
        create: true,
        decide: hasPermission(org.role, "approvals.decide"),
        buy: hasPermission(org.role, "purchases.manage"),
      },
    };
  }

  async get(org: SalesOrg, userId: string, id: string) {
    const r = await this.find(id);
    const scale = this.scale(org);
    const quotes = await this.store
      .collection(requisitionQuotes)
      .find({ requisitionId: id }, { sort: { receivedOn: 1 } });
    const vendors = await this.vendors([
      ...quotes.map((q) => q.vendorId),
      ...r.quoteRequests.map((q) => q.vendorId),
    ]);
    const names = await this.names(
      [r.requestedById, r.decidedById].filter((x): x is string => !!x),
    );
    const chart = (await this.store.collection(accounts).find({
      id: { $in: [...new Set(r.lines.map((l) => l.accountId))] },
    })) as unknown as Acc[];
    const acc = new Map(chart.map((a) => [a.id, a]));
    const est = requisitionEstimate(r.lines, scale);
    const order = r.purchaseOrderId
      ? await this.orders.get(org, r.purchaseOrderId).catch(() => null)
      : null;
    return {
      id: r.id,
      number: r.number,
      title: r.title,
      justification: r.justification,
      neededBy: fromDbDate(r.neededBy),
      status: r.status,
      estimatedTotal: new D(r.estimatedTotal).toFixed(scale),
      lines: r.lines.map((l, i) => ({
        ...l,
        quantity: new D(l.quantity).toFixed(),
        estimatedUnitPrice: new D(l.estimatedUnitPrice).toFixed(),
        estimate: est.lines[i].toFixed(scale),
        account: acc.get(l.accountId)
          ? {
              id: l.accountId,
              code: acc.get(l.accountId)!.code,
              name: acc.get(l.accountId)!.name,
            }
          : null,
      })),
      requestedBy: names.get(r.requestedById) ?? null,
      requestedById: r.requestedById,
      submittedAt: r.submittedAt,
      decidedBy: r.decidedById ? (names.get(r.decidedById) ?? null) : null,
      decidedAt: r.decidedAt,
      decisionNote: r.decisionNote,
      respondBy: r.respondBy ? fromDbDate(r.respondBy) : null,
      quoteRequests: r.quoteRequests.map((q) => ({
        ...q,
        vendorName: vendors.get(q.vendorId)?.name ?? "Vendor",
        quoted: quotes.some((x) => x.vendorId === q.vendorId),
      })),
      quotes: quotes.map((q) => ({
        id: q.id,
        vendorId: q.vendorId,
        vendorName: vendors.get(q.vendorId)?.name ?? "Vendor",
        receivedOn: fromDbDate(q.receivedOn),
        validUntil: fromDbDate(q.validUntil),
        leadTimeDays: q.leadTimeDays,
        reference: q.reference,
        lines: q.lines.map((l) => ({
          lineId: l.lineId,
          unitPrice: new D(l.unitPrice).toFixed(),
        })),
      })),
      comparison: await this.comparison(org, r),
      awardedQuoteId: r.awardedQuoteId,
      purchaseOrder: order
        ? { id: order.id, reference: order.reference, status: order.status }
        : null,
      cancelReason: r.cancelReason,
      overBudgetApproved: !!r.overBudgetApproved,
      approval: await this.approvalOut(org.id, r),
      budgetCheck: ["DRAFT", "SUBMITTED", "APPROVED"].includes(r.status)
        ? await this.budget.checkRequisition(org, r)
        : null,
      insights: ["DRAFT", "SUBMITTED", "APPROVED"].includes(r.status)
        ? await this.insights.forRequisition(org, r)
        : null,
      can: this.can(org, r, userId),
    };
  }

  private async approvalOut(orgId: string, r: PurchaseRequisitionDoc) {
    const waiting = r.status === "DRAFT";
    const rule = waiting
      ? requisitionApprovalRule(await this.policy(orgId), r.estimatedTotal)
      : requisitionApprovalRule(
          {
            secondApprovalFrom: (r.approvalsNeeded ?? 1) > 1 ? "0.01" : null,
            seniorApprovalFrom: r.seniorNeeded ? "0.01" : null,
          },
          r.estimatedTotal,
        );
    const given = r.approvals ?? [];
    const names = await this.names(given.map((a) => a.userId));
    return {
      needed: rule.approvalsNeeded,
      seniorNeeded: rule.seniorNeeded,
      summary: rule.summary,
      given: given.map((a) => ({
        name: names.get(a.userId) ?? "Former member",
        at: a.at,
        note: a.note,
      })),
    };
  }

  // ------------------------------------------------------------------ approval hierarchy (PROC-008)

  async policy(orgId: string): Promise<ProcurementApprovalPolicy | null> {
    const p = await this.store
      .collection(procurementPolicies)
      .findOne({ orgId });
    return p
      ? {
          secondApprovalFrom: p.secondApprovalFrom,
          seniorApprovalFrom: p.seniorApprovalFrom,
        }
      : null;
  }

  async policyOut(org: SalesOrg) {
    const p = await this.policy(org.id);
    return {
      secondApprovalFrom: p?.secondApprovalFrom ?? null,
      seniorApprovalFrom: p?.seniorApprovalFrom ?? null,
      currency: org.functionalCurrency,
      can: { manage: hasPermission(org.role, "org.manage") },
    };
  }

  async setPolicy(
    org: SalesOrg,
    actorId: string,
    input: ProcurementApprovalPolicy,
  ) {
    const next = {
      secondApprovalFrom: input.secondApprovalFrom?.trim() || null,
      seniorApprovalFrom: input.seniorApprovalFrom?.trim() || null,
    };
    const issues = procurementPolicyIssues(next);
    if (issues.length) this.invalid(issues, "INVALID_POLICY");
    const before = await this.policy(org.id);
    const now = new Date();
    const col = this.store.collection(procurementPolicies);
    const done = await col.updateOne(
      { orgId: org.id },
      { $set: { ...next, updatedById: actorId, updatedAt: now } },
    );
    if (!done.matched) {
      try {
        await col.insertOne({
          orgId: org.id,
          ...next,
          updatedById: actorId,
          createdAt: now,
          updatedAt: now,
        });
      } catch (e) {
        if (!isDuplicateKeyError(e)) throw e;
        await col.updateOne(
          { orgId: org.id },
          { $set: { ...next, updatedById: actorId, updatedAt: now } },
        );
      }
    }
    await this.prisma.$transaction((tx) =>
      this.audit.append(tx, {
        orgId: org.id,
        actorId,
        action: "procurement_policy.changed",
        entityType: "procurement_policy",
        entityId: org.id,
        data: { before, after: next },
      }),
    );
    return this.policyOut(org);
  }

  /** Accounts a line may be charged to, for the form. */
  async accountChoices() {
    const rows = (await this.store
      .collection(accounts)
      .find(
        { isPostable: true, isActive: true },
        { sort: { code: 1 } },
      )) as unknown as Acc[];
    return rows
      .filter(CHARGEABLE)
      .map((a) => ({ id: a.id, code: a.code, name: a.name }));
  }

  private async names(ids: string[]) {
    const unique = [...new Set(ids)];
    const rows = unique.length
      ? await this.store.collection(users).find({ id: { $in: unique } })
      : [];
    return new Map(rows.map((u) => [u.id, u.name]));
  }

  private log(
    orgId: string,
    actorId: string,
    action: string,
    entityId: string,
    data: Record<string, unknown>,
  ) {
    return this.prisma.$transaction((tx) =>
      this.audit.append(tx, {
        orgId,
        actorId,
        action,
        entityType: "purchase_requisition",
        entityId,
        data,
      }),
    );
  }
}
