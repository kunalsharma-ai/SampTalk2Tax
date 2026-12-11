import { HttpStatus, Injectable, NotFoundException } from "@nestjs/common";
import {
  D,
  minorUnits,
  purchaseOrderRef,
  purchaseReturnIssues,
  purchaseReturnRef,
  quantityToCredit,
  returnValue,
  type ReturnReason,
} from "@talk2tax/accounting-engine";
import { hasPermission } from "@talk2tax/security";
import { AuditService } from "../audit/audit.service";
import { fromDbDate, toDbDate } from "../common/dates";
import { DocumentStoreService } from "../common/document-store.service";
import { DomainError } from "../common/errors";
import { PrismaService } from "../common/prisma.service";
import { nextCounter } from "../db/counters";
import {
  purchaseReturns,
  type PurchaseReturnDoc,
} from "../db/collections/procurement";
import { storeOf } from "../db/mirror-writes";
import { DocumentsService } from "../ledgers/documents.service";
import { SalesOrg } from "../sales-orders/sales-orders.service";
import { todayIst } from "../tasks/tasks.service";
import { PurchaseOrdersService } from "./purchase-orders.service";

type Actor = { id: string };

export interface ReturnInput {
  returnDate: string;
  reason: ReturnReason;
  note?: string | null;
  /** Prepare a draft vendor credit for the part already billed (the default). */
  raiseCredit?: boolean;
  lines: { orderLineId: string; quantity: string }[];
}

type StoreLike = {
  collection: DocumentStoreService["collection"];
};

/**
 * Purchase returns (PROC-012): goods sent back to the vendor from what a purchase order received.
 * A return lowers what is kept on each line, so what is left to bill falls with it and a bill
 * for the returned goods no longer matches. For goods already billed on posted bills it prepares
 * a draft vendor credit at the order's prices, posted like any vendor credit.
 */
@Injectable()
export class PurchaseReturnsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly store: DocumentStoreService,
    private readonly orders: PurchaseOrdersService,
    private readonly documents: DocumentsService,
    private readonly audit: AuditService,
  ) {}

  private invalid(issues: string[], code = "PURCHASE_RETURN_INVALID"): never {
    throw new DomainError(code, issues.join("; "), HttpStatus.UNPROCESSABLE_ENTITY, {
      issues,
    });
  }

  async record(org: SalesOrg, actor: Actor, orderId: string, input: ReturnInput) {
    const id = await this.prisma.$transaction(async (tx) => {
      const { o, lines } = await this.orders.lock(tx, org.id, orderId);
      if (o.status === "DRAFT" || o.status === "CANCELLED")
        this.invalid(
          [`${purchaseOrderRef(o.number)} is ${o.status.toLowerCase()}; only goods received on an issued order can be returned`],
          "PURCHASE_ORDER_STATE",
        );
      const issues: string[] = [];
      if (input.returnDate < fromDbDate(o.orderDate))
        issues.push("Goods cannot be returned before the order date");
      if (input.returnDate > todayIst())
        issues.push("A return cannot be dated in the future");
      // lock() gives what is kept (received less returned); the rules want what was received.
      const returnable = lines.map((l) => ({
        id: l.id,
        lineNo: l.lineNo,
        received: new D(l.received).plus(l.returned).toFixed(),
        returned: l.returned,
        billed: l.posted,
      }));
      issues.push(
        ...purchaseReturnIssues(returnable, input.lines, input.reason, input.note),
      );
      if (issues.length) this.invalid(issues);

      const scale = minorUnits(o.currency);
      const chosen = input.lines.map((r) => {
        const l = lines.find((x) => x.id === r.orderLineId)!;
        const q = new D(r.quantity.trim()).toFixed();
        const credit = quantityToCredit(returnable.find((x) => x.id === l.id)!, q);
        return { l, quantity: q, credit: credit.toFixed() };
      });
      const value = returnValue(
        chosen.map((c) => ({
          quantity: c.quantity,
          orderQuantity: c.l.line.quantity.toString(),
          netAmount: c.l.line.netAmount.toString(),
          taxAmount: c.l.line.taxAmount.toString(),
        })),
        scale,
      );

      const number = await nextCounter(tx, org.id, "purchase_return");
      const ref = purchaseReturnRef(number);
      const toCredit = chosen.filter((c) => new D(c.credit).gt(0));
      let vendorCreditId: string | null = null;
      if (toCredit.length && input.raiseCredit !== false) {
        const doc = await this.documents.createDraftInTx(tx, org, actor, "PURCHASES", {
          kind: "VENDOR_CREDIT",
          contactId: o.contactId,
          issueDate: input.returnDate,
          reference: ref,
          memo: `${ref} · goods returned on ${purchaseOrderRef(o.number)}`,
          placeOfSupply: o.placeOfSupply,
          currency: o.currency,
          lines: toCredit.map((c) => ({
            accountId: c.l.line.accountId,
            description: c.l.line.description ?? undefined,
            quantity: c.credit,
            unitPrice: c.l.line.unitPrice.toFixed(),
            taxRateId: c.l.line.taxRateId,
            hsnCode: c.l.line.hsnCode,
          })),
        });
        vendorCreditId = doc.id;
      }

      const now = new Date();
      const saved = await (storeOf<StoreLike>(tx) ?? this.store)
        .collection(purchaseReturns)
        .insertOne({
          orgId: org.id,
          number,
          orderId: o.id,
          vendorId: o.contactId,
          returnDate: toDbDate(input.returnDate),
          reason: input.reason,
          note: input.note?.trim() || null,
          lines: chosen.map((c) => ({
            orderLineId: c.l.id,
            lineNo: c.l.lineNo,
            quantity: c.quantity,
            creditQuantity: c.credit,
          })),
          value,
          vendorCreditId,
          status: "RECORDED",
          createdById: actor.id,
          createdAt: now,
          cancelledById: null,
          cancelledAt: null,
          cancelReason: null,
        } as Omit<PurchaseReturnDoc, "id">);
      await this.audit.append(tx, {
        orgId: org.id,
        actorId: actor.id,
        action: "purchase_return.recorded",
        entityType: "purchase_return",
        entityId: saved.id,
        data: {
          reference: ref,
          order: purchaseOrderRef(o.number),
          reason: input.reason,
          value,
          vendorCreditId,
          lines: chosen.map((c) => ({ lineNo: c.l.lineNo, quantity: c.quantity, credit: c.credit })),
        },
      });
      return saved.id;
    });
    return { returnId: id, order: await this.orders.get(org, orderId) };
  }

  /**
   * A return entered by mistake. Its vendor credit must still be a draft (it is deleted with it);
   * once posted, void the credit first.
   */
  async cancel(org: SalesOrg, actor: Actor, orderId: string, returnId: string, reason: string) {
    await this.prisma.$transaction(async (tx) => {
      const { o } = await this.orders.lock(tx, org.id, orderId);
      const coll = (storeOf<StoreLike>(tx) ?? this.store).collection(purchaseReturns);
      const r = await coll.findOne({ id: returnId, orderId });
      if (!r) throw new NotFoundException({ error: "NOT_FOUND", message: "Purchase return not found" });
      if (r.status === "CANCELLED") this.invalid(["This return is already cancelled"], "RETURN_CANCELLED");
      if (r.vendorCreditId) {
        const credit = await tx.document.findFirst({
          where: { id: r.vendorCreditId, orgId: org.id },
          select: { id: true, status: true, number: true },
        });
        if (credit && credit.status === "POSTED")
          this.invalid(
            [`Its vendor credit ${credit.number ?? ""} is posted; void it first`.replace("  ", " ")],
            "RETURN_CREDITED",
          );
        if (credit && credit.status === "DRAFT") await this.documents.deleteDraftInTx(tx, org, actor, "PURCHASES", credit.id);
      }
      await coll.updateOne(
        { id: returnId, status: "RECORDED" },
        { $set: { status: "CANCELLED", cancelledById: actor.id, cancelledAt: new Date(), cancelReason: reason.trim() } },
      );
      await this.audit.append(tx, {
        orgId: org.id,
        actorId: actor.id,
        action: "purchase_return.cancelled",
        entityType: "purchase_return",
        entityId: returnId,
        data: { reference: purchaseReturnRef(r.number), order: purchaseOrderRef(o.number), reason: reason.trim() },
      });
    });
    return this.orders.get(org, orderId);
  }

  private async out(org: SalesOrg, rows: PurchaseReturnDoc[]) {
    const orderIds = [...new Set(rows.map((r) => r.orderId))];
    const vendorIds = [...new Set(rows.map((r) => r.vendorId))];
    const creditIds = rows.flatMap((r) => (r.vendorCreditId ? [r.vendorCreditId] : []));
    const userIds = [...new Set(rows.map((r) => r.createdById))];
    const [orders, vendors, credits, users] = await Promise.all([
      orderIds.length
        ? this.prisma.purchaseOrder.findMany({ where: { orgId: org.id, id: { in: orderIds } }, select: { id: true, number: true, currency: true } })
        : [],
      vendorIds.length ? this.prisma.contact.findMany({ where: { orgId: org.id, id: { in: vendorIds } }, select: { id: true, name: true } }) : [],
      creditIds.length
        ? this.prisma.document.findMany({ where: { orgId: org.id, id: { in: creditIds } }, select: { id: true, number: true, status: true, total: true } })
        : [],
      userIds.length ? this.prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, name: true } }) : [],
    ]);
    const order = new Map(orders.map((x) => [x.id, x]));
    const vendor = new Map(vendors.map((x) => [x.id, x.name]));
    const credit = new Map(credits.map((x) => [x.id, x]));
    const user = new Map(users.map((x) => [x.id, x.name]));
    return rows.map((r) => {
      const o = order.get(r.orderId);
      const c = r.vendorCreditId ? credit.get(r.vendorCreditId) : undefined;
      return {
        id: r.id,
        reference: purchaseReturnRef(r.number),
        order: { id: r.orderId, reference: o ? purchaseOrderRef(o.number) : null },
        vendor: { id: r.vendorId, name: vendor.get(r.vendorId) ?? null },
        returnDate: fromDbDate(r.returnDate),
        reason: r.reason,
        note: r.note,
        currency: o?.currency ?? org.functionalCurrency,
        value: new D(r.value).toFixed(minorUnits(o?.currency ?? org.functionalCurrency)),
        lines: r.lines,
        credited: r.lines.some((l) => new D(l.creditQuantity).gt(0)),
        vendorCredit: c
          ? { id: c.id, number: c.number, status: c.status, total: c.total.toFixed(minorUnits(o?.currency ?? org.functionalCurrency)) }
          : null,
        status: r.status,
        recordedBy: user.get(r.createdById) ?? null,
        createdAt: r.createdAt.toISOString(),
        cancelledAt: r.cancelledAt?.toISOString() ?? null,
        cancelReason: r.cancelReason,
      };
    });
  }

  /** The returns of one order, newest first. */
  async forOrder(org: SalesOrg, orderId: string) {
    const rows = await this.store.collection(purchaseReturns).find({ orderId }, { sort: { number: -1 } });
    return this.out(org, rows);
  }

  /** Every return, newest first, with what still waits on a vendor credit. */
  async list(org: SalesOrg, f: { status?: "RECORDED" | "CANCELLED" | "ALL" }) {
    const status = f.status ?? "RECORDED";
    const rows = await this.store
      .collection(purchaseReturns)
      .find(status === "ALL" ? {} : { status }, { sort: { number: -1 }, limit: 500 });
    const returns = await this.out(org, rows);
    const live = returns.filter((r) => r.status === "RECORDED");
    const scale = minorUnits(org.functionalCurrency);
    return {
      returns,
      totals: {
        count: live.length,
        value: live
          .filter((r) => r.currency === org.functionalCurrency)
          .reduce((t, r) => t.plus(r.value), new D(0))
          .toFixed(scale),
        creditsInDraft: live.filter((r) => r.vendorCredit?.status === "DRAFT").length,
        billedWithoutCredit: live.filter((r) => r.credited && !r.vendorCredit).length,
      },
      can: { manage: hasPermission(org.role, "purchases.manage") },
    };
  }
}
