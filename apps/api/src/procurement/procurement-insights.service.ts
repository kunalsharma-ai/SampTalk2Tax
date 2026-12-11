import { accounts } from "../db/collections/chart";
import { Injectable } from "@nestjs/common";
import {
  D,
  DUPLICATE_WINDOW_DAYS,
  minorUnits,
  possibleDuplicates,
  procurementSavings,
  type BilledLine,
  purchaseOrderRef,
  requisitionEstimate,
  SUPPLIER_HISTORY_DAYS,
  suggestVendors,
  type ProcurementRecord,
  type SupplyRecord,
} from "@talk2tax/accounting-engine";
import { fromDbDate, todayIso, toDbDate } from "../common/dates";
import { DocumentStoreService } from "../common/document-store.service";
import { PrismaService } from "../common/prisma.service";
import {
  PurchaseRequisitionDoc,
  purchaseRequisitions,
} from "../db/collections/procurement";

type Org = { id: string; functionalCurrency: string };
const back = (today: string, days: number) =>
  new Date(Date.parse(`${today}T00:00:00Z`) - days * 86_400_000)
    .toISOString()
    .slice(0, 10);

/**
 * Possible duplicate purchases and suggested vendors for a requisition (PROC-028, PROC-021), from
 * the organisation's own requisitions, purchase orders and posted bills. No AI; nothing changes.
 */
@Injectable()
export class ProcurementInsightsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly store: DocumentStoreService,
  ) {}

  async forRequisition(
    org: Org,
    r: PurchaseRequisitionDoc,
    today = todayIso(),
  ) {
    const scale = minorUnits(org.functionalCurrency);
    const lines = r.lines.map((l) => ({
      lineId: l.id,
      description: l.description,
      accountId: l.accountId,
    }));
    const dupFrom = back(today, DUPLICATE_WINDOW_DAYS);
    const histFrom = back(today, SUPPLIER_HISTORY_DAYS);

    const [reqs, orders, bills] = await Promise.all([
      this.store.collection(purchaseRequisitions).find({
        status: { $in: ["DRAFT", "SUBMITTED", "APPROVED"] },
        createdAt: { $gte: new Date(`${dupFrom}T00:00:00Z`) },
      }),
      this.prisma.purchaseOrder.findMany({
        where: {
          orgId: org.id,
          status: { in: ["DRAFT", "ISSUED"] },
          orderDate: { gte: toDbDate(dupFrom) },
        },
        include: { lines: true },
      }),
      this.prisma.document.findMany({
        where: {
          orgId: org.id,
          kind: "BILL",
          status: "POSTED",
          issueDate: { gte: toDbDate(histFrom) },
        },
        select: {
          id: true,
          number: true,
          contactId: true,
          issueDate: true,
          exchangeRate: true,
          lines: {
            select: {
              description: true,
              accountId: true,
              quantity: true,
              unitPrice: true,
            },
          },
        },
      }),
    ]);
    const vendorIds = [
      ...new Set([
        ...orders.map((o) => o.contactId),
        ...bills.map((b) => b.contactId),
      ]),
    ];
    const vendors = new Map(
      (vendorIds.length
        ? await this.prisma.contact.findMany({
            where: { orgId: org.id, id: { in: vendorIds } },
            select: { id: true, name: true },
          })
        : []
      ).map((c) => [c.id, c.name]),
    );

    const records: ProcurementRecord[] = [];
    for (const q of reqs) {
      if (q.id === r.id) continue;
      const est = requisitionEstimate(q.lines, scale);
      q.lines.forEach((l, i) =>
        records.push({
          kind: "REQUISITION",
          id: q.id,
          reference: q.number,
          date: q.createdAt.toISOString().slice(0, 10),
          status: q.status,
          description: l.description,
          accountId: l.accountId,
          quantity: new D(l.quantity).toFixed(),
          amount: est.lines[i]!.toFixed(scale),
          vendor: null,
        }),
      );
    }
    for (const o of orders) {
      if (o.id === r.purchaseOrderId) continue;
      for (const l of o.lines)
        records.push({
          kind: "ORDER",
          id: o.id,
          reference: purchaseOrderRef(o.number),
          date: fromDbDate(o.orderDate),
          status: o.status,
          description: l.description ?? "",
          accountId: l.accountId,
          quantity: l.quantity.toString(),
          amount: new D(l.netAmount.toString()).toFixed(scale),
          vendor: vendors.get(o.contactId) ?? null,
        });
    }
    const history: SupplyRecord[] = [];
    for (const b of bills) {
      const date = fromDbDate(b.issueDate);
      for (const l of b.lines) {
        if (!l.description) continue;
        const unit = new D(l.unitPrice.toString()).times(
          b.exchangeRate.toString(),
        );
        history.push({
          vendorId: b.contactId,
          vendorName: vendors.get(b.contactId) ?? "Vendor",
          date,
          description: l.description,
          accountId: l.accountId,
          unitPrice: unit.toDecimalPlaces(scale).toFixed(),
        });
        if (date >= dupFrom)
          records.push({
            kind: "BILL",
            id: b.id,
            reference: b.number ?? "Bill",
            date,
            status: "POSTED",
            description: l.description,
            accountId: l.accountId,
            quantity: l.quantity.toString(),
            amount: unit.times(l.quantity.toString()).toFixed(scale),
            vendor: vendors.get(b.contactId) ?? null,
          });
      }
    }
    const dup = possibleDuplicates(lines, records, today);
    const lineName = new Map(r.lines.map((l) => [l.id, l.description]));
    return {
      duplicates: {
        summary: dup.summary,
        windowDays: DUPLICATE_WINDOW_DAYS,
        matches: dup.matches.map((m) => ({
          kind: m.kind,
          id: m.id,
          reference: m.reference,
          date: m.date,
          status: m.status,
          description: m.description,
          quantity: m.quantity,
          amount: m.amount,
          vendor: m.vendor,
          line: lineName.get(m.lineId) ?? "",
          words: dup.describe(m),
        })),
      },
      suggestedVendors: suggestVendors(lines, history).map((s) => ({
        ...s,
        lastPrices: s.lastPrices.map((p) => ({
          ...p,
          line: lineName.get(p.lineId) ?? "",
        })),
      })),
    };
  }

  /** Savings from buying at the lowest price, and repeat purchases (PROC-026, PROC-027). */
  async savings(org: Org, today = todayIso()) {
    const scale = minorUnits(org.functionalCurrency);
    const from = back(today, SUPPLIER_HISTORY_DAYS);
    const bills = await this.prisma.document.findMany({
      where: {
        orgId: org.id,
        kind: "BILL",
        status: "POSTED",
        issueDate: { gte: toDbDate(from) },
      },
      select: {
        id: true,
        contactId: true,
        issueDate: true,
        exchangeRate: true,
        lines: {
          select: {
            description: true,
            accountId: true,
            quantity: true,
            unitPrice: true,
          },
        },
      },
      orderBy: { issueDate: "desc" },
      take: 2000,
    });
    const vendorIds = [...new Set(bills.map((b) => b.contactId))];
    const vendors = new Map(
      (vendorIds.length
        ? await this.prisma.contact.findMany({
            where: { orgId: org.id, id: { in: vendorIds } },
            select: { id: true, name: true },
          })
        : []
      ).map((c) => [c.id, c.name]),
    );
    const lines: BilledLine[] = bills.flatMap((b) =>
      b.lines
        .filter((l) => l.description)
        .map((l) => ({
          billId: b.id,
          vendorId: b.contactId,
          vendorName: vendors.get(b.contactId) ?? "Vendor",
          date: fromDbDate(b.issueDate),
          description: l.description!,
          accountId: l.accountId,
          quantity: l.quantity.toString(),
          unitPrice: new D(l.unitPrice.toString())
            .times(b.exchangeRate.toString())
            .toFixed(),
        })),
    );
    const items = procurementSavings(lines, today, scale);
    const chart = items.length
      ? ((await this.store
          .collection(accounts)
          .find({
            id: { $in: [...new Set(items.map((i) => i.accountId))] },
          })) as unknown as { id: string; code: string; name: string }[])
      : [];
    const acc = new Map(
      chart.map((a) => [a.id, { code: a.code, name: a.name }]),
    );
    const soon = back(today, -30);
    const withAccount = items.map((i) => ({
      ...i,
      account: acc.get(i.accountId) ?? { code: "", name: "Account" },
    }));
    return {
      currency: org.functionalCurrency,
      from,
      to: today,
      summary: {
        saving: items
          .reduce((t, i) => t.plus(i.saving), new D(0))
          .toFixed(scale),
        itemsWithSaving: items.filter((i) => new D(i.saving).gt(0)).length,
        repeatItems: items.filter((i) => i.repeat).length,
        dueSoon: items.filter((i) => i.repeat && i.repeat.nextExpected <= soon)
          .length,
      },
      savings: withAccount.filter((i) => new D(i.saving).gt(0)),
      repeats: withAccount
        .filter((i) => i.repeat)
        .sort((a, b) =>
          a.repeat!.nextExpected.localeCompare(b.repeat!.nextExpected),
        ),
    };
  }
}
