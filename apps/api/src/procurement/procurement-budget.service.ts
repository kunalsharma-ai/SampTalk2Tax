import { Injectable } from "@nestjs/common";
import {
  budgetAvailability,
  D,
  type Dec,
  fiscalYearForDate,
  minorUnits,
  openLineValue,
  purchaseOrderRef,
  requisitionBudgetCheck,
  requisitionEstimate,
} from "@talk2tax/accounting-engine";
import { BudgetsService } from "../budgets/budgets.service";
import { fromDbDate, todayIso } from "../common/dates";
import { DocumentStoreService } from "../common/document-store.service";
import { PrismaService } from "../common/prisma.service";
import { accounts } from "../db/collections/chart";
import {
  PurchaseRequisitionDoc,
  purchaseRequisitions,
} from "../db/collections/procurement";
import { lineProgress } from "../purchase-orders/matching";

type Org = { id: string; functionalCurrency: string };

/**
 * Purchase commitments and budget availability (PROC-009, PROC-017, PROC-019, PROC-020). Issued
 * purchase orders commit what is still to bill on them (net of tax), approved requisitions not yet
 * ordered commit their estimate; both count in the fiscal year of the expected delivery (orders) or
 * the date needed (requisitions). What is left on each account is the approved budget for that year
 * less what is posted and committed. Nothing here changes the books.
 */
@Injectable()
export class ProcurementBudgetService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly store: DocumentStoreService,
    private readonly budgets: BudgetsService,
  ) {}

  private async startMonth(orgId: string) {
    const o = await this.prisma.organization.findUniqueOrThrow({
      where: { id: orgId },
      select: { fiscalYearStartMonth: true },
    });
    return o.fiscalYearStartMonth;
  }

  /** The fiscal year a requisition is checked in: the year of the date it is needed by. */
  async fiscalYearOf(orgId: string, isoDate: string) {
    return fiscalYearForDate(isoDate, await this.startMonth(orgId));
  }

  /** Everything committed and spent in one fiscal year, by account, leaving one requisition out. */
  async availability(
    org: Org,
    fiscalYear: number,
    excludeRequisitionId?: string,
  ) {
    const scale = minorUnits(org.functionalCurrency);
    const startMonth = await this.startMonth(org.id);
    const periods = this.budgets.periods(fiscalYear, startMonth);
    const from = periods[0]!.startDate;
    const to = periods[11]!.endDate;
    const inYear = (iso: string) => iso >= from && iso <= to;

    const budget = await this.prisma.budget.findFirst({
      where: { orgId: org.id, fiscalYear, status: "APPROVED" },
      orderBy: { version: "desc" },
    });
    const budgetByAccount = new Map<string, Dec>();
    if (budget) {
      const lines = await this.prisma.budgetLine.findMany({
        where: { orgId: org.id, budgetId: budget.id },
        select: { accountId: true, amount: true },
      });
      for (const l of lines)
        budgetByAccount.set(
          l.accountId,
          (budgetByAccount.get(l.accountId) ?? new D(0)).plus(
            l.amount.toString(),
          ),
        );
    }
    const actuals = await this.budgets.actuals(org.id, from, to);

    const orders = await this.prisma.purchaseOrder.findMany({
      where: { orgId: org.id, status: "ISSUED" },
      include: { lines: true },
      orderBy: { number: "asc" },
    });
    const live = orders.filter((o) =>
      inYear(fromDbDate(o.expectedDate ?? o.orderDate)),
    );
    const progress = await lineProgress(
      this.prisma,
      org.id,
      live.flatMap((o) => o.lines.map((l) => l.id)),
    );
    const vendorIds = [...new Set(live.map((o) => o.contactId))];
    const vendors = new Map(
      (vendorIds.length
        ? await this.prisma.contact.findMany({
            where: { orgId: org.id, id: { in: vendorIds } },
            select: { id: true, name: true },
          })
        : []
      ).map((c) => [c.id, c.name]),
    );
    const orderItems: {
      orderId: string;
      reference: string;
      vendor: string;
      date: string;
      accountId: string;
      amount: string;
    }[] = [];
    for (const o of live) {
      const perAccount = new Map<string, Dec>();
      for (const l of o.lines) {
        const v = openLineValue({
          quantity: l.quantity.toString(),
          netAmount: l.netAmount.toString(),
          billed: (progress.posted.get(l.id) ?? new D(0)).toFixed(),
        });
        if (v.gt(0))
          perAccount.set(
            l.accountId,
            (perAccount.get(l.accountId) ?? new D(0)).plus(v),
          );
      }
      for (const [accountId, v] of perAccount) {
        orderItems.push({
          orderId: o.id,
          reference: purchaseOrderRef(o.number),
          vendor: vendors.get(o.contactId) ?? "Vendor",
          date: fromDbDate(o.expectedDate ?? o.orderDate),
          accountId,
          amount: v.toDecimalPlaces(scale).toFixed(scale),
        });
      }
    }

    const reqs = (
      await this.store
        .collection(purchaseRequisitions)
        .find({ status: "APPROVED" }, { sort: { number: 1 } })
    ).filter(
      (r) => r.id !== excludeRequisitionId && inYear(fromDbDate(r.neededBy)),
    );
    const reqItems: {
      requisitionId: string;
      number: string;
      title: string;
      date: string;
      accountId: string;
      amount: string;
    }[] = [];
    for (const r of reqs) {
      for (const [accountId, v] of this.byAccount(r, scale))
        reqItems.push({
          requisitionId: r.id,
          number: r.number,
          title: r.title,
          date: fromDbDate(r.neededBy),
          accountId,
          amount: v.toFixed(scale),
        });
    }

    const sumBy = (items: { accountId: string; amount: string }[]) => {
      const m = new Map<string, Dec>();
      for (const i of items)
        m.set(i.accountId, (m.get(i.accountId) ?? new D(0)).plus(i.amount));
      return m;
    };
    const ordered = sumBy(orderItems);
    const requisitioned = sumBy(reqItems);
    const ids = new Set([
      ...budgetByAccount.keys(),
      ...ordered.keys(),
      ...requisitioned.keys(),
    ]);
    const actualOf = (id: string) =>
      [...(actuals.get(id)?.values() ?? [])].reduce(
        (t, v) => t.plus(v),
        new D(0),
      );
    const rows = budgetAvailability(
      [...ids].map((accountId) => ({
        accountId,
        budget: budgetByAccount.has(accountId)
          ? budgetByAccount.get(accountId)!.toFixed()
          : null,
        actual: actualOf(accountId).toFixed(),
        ordered: (ordered.get(accountId) ?? new D(0)).toFixed(),
        requisitioned: (requisitioned.get(accountId) ?? new D(0)).toFixed(),
      })),
      scale,
    );
    return {
      fiscalYear,
      from,
      to,
      budget: budget
        ? { id: budget.id, name: budget.name, version: budget.version }
        : null,
      rows,
      orders: orderItems,
      requisitions: reqItems,
    };
  }

  /** A requisition's estimate by account. */
  private byAccount(r: Pick<PurchaseRequisitionDoc, "lines">, scale: number) {
    const est = requisitionEstimate(r.lines, scale);
    const m = new Map<string, Dec>();
    r.lines.forEach((l, i) =>
      m.set(l.accountId, (m.get(l.accountId) ?? new D(0)).plus(est.lines[i]!)),
    );
    return m;
  }

  private async accountNames(ids: string[]) {
    const rows = ids.length
      ? ((await this.store
          .collection(accounts)
          .find({ id: { $in: [...new Set(ids)] } })) as unknown as {
          id: string;
          code: string;
          name: string;
          type: string;
        }[])
      : [];
    return new Map(rows.map((a) => [a.id, a]));
  }

  /** The commitments page: availability by account, with names, and what is committed. */
  async overview(org: Org, fiscalYear?: number) {
    const startMonth = await this.startMonth(org.id);
    const current = fiscalYearForDate(todayIso(), startMonth);
    const year = fiscalYear ?? current;
    const a = await this.availability(org, year);
    const names = await this.accountNames(a.rows.map((r) => r.accountId));
    const scale = minorUnits(org.functionalCurrency);
    const account = (id: string) => {
      const n = names.get(id);
      return n
        ? { id, code: n.code, name: n.name }
        : { id, code: "", name: "Account" };
    };
    const rows = a.rows
      .map((r) => ({ ...r, account: account(r.accountId) }))
      .sort((x, y) => x.account.code.localeCompare(y.account.code));
    const total = (k: "ordered" | "requisitioned" | "committed") =>
      rows.reduce((t, r) => t.plus(r[k]), new D(0)).toFixed(scale);
    return {
      currency: org.functionalCurrency,
      fiscalYear: year,
      currentFiscalYear: current,
      years: [current - 1, current, current + 1],
      from: a.from,
      to: a.to,
      budget: a.budget,
      totals: {
        ordered: total("ordered"),
        requisitioned: total("requisitioned"),
        committed: total("committed"),
        over: rows.filter((r) => r.state === "OVER").length,
        near: rows.filter((r) => r.state === "NEAR").length,
      },
      accounts: rows,
      orders: a.orders.map((o) => ({ ...o, account: account(o.accountId) })),
      requisitions: a.requisitions.map((r) => ({
        ...r,
        account: account(r.accountId),
      })),
    };
  }

  /** The budget check shown to an approver and enforced when a requisition is approved. */
  async checkRequisition(org: Org, r: PurchaseRequisitionDoc) {
    const scale = minorUnits(org.functionalCurrency);
    const year = await this.fiscalYearOf(org.id, fromDbDate(r.neededBy));
    const a = await this.availability(org, year, r.id);
    const check = requisitionBudgetCheck(
      year,
      [...this.byAccount(r, scale)].map(([accountId, amount]) => ({
        accountId,
        amount,
      })),
      a.rows,
      scale,
    );
    const names = await this.accountNames(check.lines.map((l) => l.accountId));
    return {
      ...check,
      budget: a.budget,
      lines: check.lines.map((l) => {
        const n = names.get(l.accountId);
        return {
          ...l,
          account: n ? { id: l.accountId, code: n.code, name: n.name } : null,
        };
      }),
    };
  }
}
