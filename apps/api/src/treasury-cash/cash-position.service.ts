import { Injectable } from "@nestjs/common";
import {
  cashPosition,
  closingBalance,
  D,
  minorUnits,
  type CashPositionAccount,
} from "@talk2tax/accounting-engine";
import type { OrgContext } from "../auth/decorators";
import { fromDbDate } from "../common/dates";
import { DocumentStoreService } from "../common/document-store.service";
import {
  bankStatementImports,
  bankStatementLines,
} from "../db/collections/banking";
import {
  bankFeedConnections,
  bankFeedDeliveries,
} from "../db/collections/bank-feeds";
import { LoansService } from "../loans/loans.service";
import { todayIst } from "../tasks/tasks.service";

/**
 * Cash positioning (TRS-002): each bank account's balance as the bank last reported it (from a bank
 * feed or an imported statement with a running balance), against what the books carry, with how
 * fresh it is and what the statement lines not yet in the books explain of the gap.
 */
@Injectable()
export class CashPositionService {
  constructor(
    private readonly store: DocumentStoreService,
    private readonly loans: LoansService,
  ) {}

  async position(org: OrgContext, now = new Date()) {
    const today = todayIst();
    const treasury = await this.loans.treasury(org);
    const feeds = await this.store
      .collection(bankFeedConnections)
      .find({ status: "ACTIVE" });
    const accounts: CashPositionAccount[] = [];
    for (const a of treasury.cash.accounts) {
      const bank = a.kind === "BANK" ? await this.bankBalance(a.id) : null;
      const unmatched = await this.store
        .collection(bankStatementLines)
        .find({ accountId: a.id, status: "UNMATCHED" });
      const moneyIn = unmatched
        .filter((l) => new D(l.amount).gt(0))
        .reduce((t, l) => t.plus(l.amount), new D(0));
      const moneyOut = unmatched
        .filter((l) => new D(l.amount).lt(0))
        .reduce((t, l) => t.minus(l.amount), new D(0));
      const mine = feeds.filter((f) => f.accountId === a.id);
      const last =
        mine
          .map((f) => f.lastAcceptedAt)
          .filter((d): d is Date => !!d)
          .sort((x, y) => y.getTime() - x.getTime())[0] ?? null;
      accounts.push({
        id: a.id,
        code: a.code,
        name: a.name,
        currency: a.currency,
        book: a.currencyBalance,
        bank,
        unmatched: {
          count: unmatched.length,
          moneyIn: moneyIn.toFixed(),
          moneyOut: moneyOut.toFixed(),
        },
        feed: mine.length
          ? {
              expectEveryHours: Math.min(
                ...mine.map((f) => f.expectEveryHours),
              ),
              lastAcceptedAt: last ? last.toISOString() : null,
            }
          : null,
      });
    }
    const result = cashPosition(accounts, {
      now: now.toISOString(),
      today,
      scaleOf: minorUnits,
    });
    return {
      asOf: today,
      at: now.toISOString(),
      functionalCurrency: org.functionalCurrency,
      ...result,
      counts: {
        accounts: result.accounts.length,
        fromBank: result.accounts.filter((r) => r.positionFrom === "BANK")
          .length,
        current: result.accounts.filter((r) => r.freshness === "CURRENT")
          .length,
        stale: result.accounts.filter((r) => r.freshness === "STALE").length,
      },
    };
  }

  /** The bank's latest running balance for an account, and whether a feed or a file gave it. */
  private async bankBalance(
    accountId: string,
  ): Promise<CashPositionAccount["bank"]> {
    const lines = this.store.collection(bankStatementLines);
    const latest = (
      await lines.find(
        { accountId, balance: { $nin: [null, ""] } },
        { sort: { date: -1 }, limit: 1 },
      )
    )[0];
    if (!latest) return null;
    const day = await lines.find({
      accountId,
      date: latest.date,
      balance: { $nin: [null, ""] },
    });
    const close = closingBalance(
      day.map((l) => ({
        id: l.id,
        date: fromDbDate(l.date),
        amount: l.amount,
        balance: l.balance ?? null,
      })),
    );
    if (!close) return null;
    const line = day.find((l) => l.id === close.lineId)!;
    const delivery = (
      await this.store
        .collection(bankFeedDeliveries)
        .find({ importId: line.importId }, { limit: 1 })
    )[0];
    if (delivery)
      return {
        balance: close.balance,
        date: close.date,
        source: "FEED",
        receivedAt: delivery.receivedAt.toISOString(),
      };
    const file = await this.store
      .collection(bankStatementImports)
      .findOne({ id: line.importId });
    return {
      balance: close.balance,
      date: close.date,
      source: "FILE",
      receivedAt: (file?.createdAt ?? line.createdAt).toISOString(),
    };
  }
}
