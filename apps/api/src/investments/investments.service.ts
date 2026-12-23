import { HttpStatus, Injectable } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import {
  D,
  INVESTMENT_KIND_LABELS,
  investmentEventIssues,
  investmentFlags,
  investmentPortfolio,
  investmentPosition,
  minorUnits,
  type InvestmentEvent,
  type InvestmentEventKind,
  type InvestmentKind,
  type JournalLineInput,
  type PortfolioHolding,
} from "@talk2tax/accounting-engine";
import { hasPermission, type RoleName } from "@talk2tax/security";
import { AuditService } from "../audit/audit.service";
import { fromDbDate, todayIso, toDbDate } from "../common/dates";
import { DocumentStoreService } from "../common/document-store.service";
import { DomainError } from "../common/errors";
import { PrismaService } from "../common/prisma.service";
import { accounts } from "../db/collections/chart";
import {
  investments,
  type InvestmentDoc,
  type InvestmentEventDoc,
} from "../db/collections/investments";
import { nextCounter } from "../db/counters";
import { holdLock } from "../db/locks";
import { DepositsService } from "../deposits/deposits.service";
import { JournalsService } from "../journals/journals.service";

export interface InvestmentOrg {
  id: string;
  role: RoleName;
  functionalCurrency: string;
}

export interface InvestmentInput {
  name: string;
  kind: InvestmentKind;
  issuer: string;
  identifier?: string | null;
  maturityDate?: string | null;
  couponRate?: string | null;
  investmentAccountId: string;
  bankAccountId: string;
  incomeAccountId: string;
  gainAccountId: string;
}

export interface InvestmentEventInput {
  kind: InvestmentEventKind;
  date: string;
  units?: string | null;
  amount?: string | null;
  price?: string | null;
  incomeKind?: "DIVIDEND" | "INTEREST" | "OTHER" | null;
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
const RULES: Record<
  "investment" | "bank" | "income" | "gain",
  { ok: (a: Acc) => boolean; label: string }
> = {
  investment: {
    ok: (a) =>
      a.type === "ASSET" &&
      ["OTHER_CURRENT_ASSET", "OTHER_NON_CURRENT_ASSET"].includes(
        a.subtype ?? "",
      ),
    label: "investment account (an other current or non-current asset)",
  },
  bank: {
    ok: (a) => a.type === "ASSET" && ["BANK", "CASH"].includes(a.subtype ?? ""),
    label: "bank account (a bank or cash account)",
  },
  income: {
    ok: (a) => a.type === "REVENUE" && a.subtype === "OTHER_INCOME",
    label: "income account (other income)",
  },
  gain: {
    ok: (a) => a.type === "REVENUE" && a.subtype === "OTHER_INCOME",
    label: "gain or loss account (other income)",
  },
};

/**
 * Investment tracking (TRS-012): holdings at weighted-average cost, each trade and income receipt
 * posted to the books, recorded market prices showing the gain not yet realised, and a portfolio
 * view with fixed deposits alongside. Talk2Tax records what was bought and sold; it never trades
 * (TRS-028).
 */
@Injectable()
export class InvestmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly store: DocumentStoreService,
    private readonly audit: AuditService,
    private readonly journals: JournalsService,
    private readonly deposits: DepositsService,
  ) {}

  private scale(org: InvestmentOrg) {
    return minorUnits(org.functionalCurrency);
  }

  private events(d: InvestmentDoc): InvestmentEvent[] {
    const s = (v: string | null) => (v === null ? null : new D(v).toFixed());
    return d.events.map((e) => ({
      id: e.id,
      kind: e.kind,
      date: fromDbDate(e.date),
      units: s(e.units),
      amount: s(e.amount),
      price: s(e.price),
      reversedOn: e.reversedOn ? fromDbDate(e.reversedOn) : null,
    }));
  }

  private summary(d: InvestmentDoc, today: string, scale: number) {
    const events = this.events(d);
    const position = investmentPosition(events, today, scale);
    const yearAgo = new Date(
      Date.parse(`${today}T00:00:00Z`) - 365 * 86_400_000,
    )
      .toISOString()
      .slice(0, 10); // not money
    const last12 = investmentPosition(events, today, scale, yearAgo);
    const maturityDate = d.maturityDate ? fromDbDate(d.maturityDate) : null;
    return {
      id: d.id,
      number: d.number,
      name: d.name,
      kind: d.kind,
      kindLabel: INVESTMENT_KIND_LABELS[d.kind],
      issuer: d.issuer,
      identifier: d.identifier,
      maturityDate,
      couponRate: d.couponRate === null ? null : new D(d.couponRate).toFixed(),
      position,
      income12m: last12.income,
      realised12m: last12.realised,
      flags: investmentFlags(position, { maturityDate }, today),
      held: !new D(position.units).isZero(),
    };
  }

  async list(org: InvestmentOrg, today = todayIso()) {
    const scale = this.scale(org);
    const docs = await this.store
      .collection(investments)
      .find({}, { sort: { number: 1 } });
    const items = docs.map((d) => this.summary(d, today, scale));
    const fds = await this.deposits.list(org);
    const holdings: PortfolioHolding[] = [
      ...items
        .filter((i) => i.held)
        .map((i) => ({
          id: i.id,
          name: i.name,
          kind: i.kind,
          issuer: i.issuer,
          maturityDate: i.maturityDate,
          cost: i.position.cost,
          value: i.position.marketValue ?? i.position.cost,
          priced: i.position.marketValue !== null,
          income12m: i.income12m,
        })),
      ...fds.items
        .filter((f) => f.status === "OPEN")
        .map((f) => ({
          id: f.id,
          name: `${f.number} ${f.name}`,
          kind: "FIXED_DEPOSIT" as const,
          issuer: f.institution,
          maturityDate: f.maturityDate,
          cost: f.principal,
          value: new D(f.principal).plus(f.earnedToDate).toFixed(scale),
          priced: true,
          income12m: "0",
        })),
    ];
    return {
      asOf: today,
      items,
      portfolio: investmentPortfolio(holdings, today, scale),
      deposits: fds.items.filter((f) => f.status === "OPEN").length,
      realised12m: items
        .reduce((t, i) => t.plus(i.realised12m), new D(0))
        .toFixed(scale),
      can: { manage: hasPermission(org.role, "loans.manage") },
      note: "Investments are kept at cost. Market values come from the prices you record and are shown, not posted. Talk2Tax never buys or sells.",
    };
  }

  private async find(id: string) {
    const d = await this.store.collection(investments).findById(id);
    if (!d)
      throw new DomainError(
        "NOT_FOUND",
        "Investment not found",
        HttpStatus.NOT_FOUND,
      );
    return d;
  }

  private async chart(ids: string[]) {
    const rows = (await this.store
      .collection(accounts)
      .find({ id: { $in: [...new Set(ids)] } })) as unknown as Acc[];
    return new Map(rows.map((a) => [a.id, a]));
  }

  async get(org: InvestmentOrg, id: string, today = todayIso()) {
    const d = await this.find(id);
    const chart = await this.chart([
      d.investmentAccountId,
      d.bankAccountId,
      d.incomeAccountId,
      d.gainAccountId,
    ]);
    const acc = (aid: string) => {
      const a = chart.get(aid);
      return a ? { id: a.id, code: a.code, name: a.name } : null;
    };
    const live = d.events.filter((e) => !e.reversedOn && e.kind !== "PRICE");
    const latest = live.at(-1);
    const scale = this.scale(org);
    const f = (v: string | null, s?: number) =>
      v === null
        ? null
        : s === undefined
          ? new D(v).toFixed()
          : new D(v).toFixed(s);
    return {
      ...this.summary(d, today, scale),
      accounts: {
        investment: acc(d.investmentAccountId),
        bank: acc(d.bankAccountId),
        income: acc(d.incomeAccountId),
        gain: acc(d.gainAccountId),
      },
      events: d.events.map((e) => ({
        id: e.id,
        kind: e.kind,
        date: fromDbDate(e.date),
        units: f(e.units),
        amount: f(e.amount, scale),
        price: f(e.price),
        cost: f(e.cost, scale),
        gain: f(e.gain, scale),
        incomeKind: e.incomeKind,
        entryId: e.entryId,
        reversedOn: e.reversedOn ? fromDbDate(e.reversedOn) : null,
        canReverse:
          !e.reversedOn && (e.kind === "PRICE" || latest?.id === e.id),
      })),
      can: { manage: hasPermission(org.role, "loans.manage") },
    };
  }

  async create(org: InvestmentOrg, actorId: string, input: InvestmentInput) {
    const issues: string[] = [];
    if (!input.name.trim()) issues.push("Give the investment a name");
    if (!input.issuer.trim()) issues.push("Name the issuer or fund house");
    if (input.couponRate && !/^\d{1,2}(\.\d{1,4})?$/.test(input.couponRate))
      issues.push("Enter the rate as a percentage such as 7.25");
    const chart = await this.chart([
      input.investmentAccountId,
      input.bankAccountId,
      input.incomeAccountId,
      input.gainAccountId,
    ]);
    for (const [key, aid] of [
      ["investment", input.investmentAccountId],
      ["bank", input.bankAccountId],
      ["income", input.incomeAccountId],
      ["gain", input.gainAccountId],
    ] as const) {
      const a = chart.get(aid);
      if (!a || !a.isActive || !a.isPostable || !RULES[key].ok(a))
        issues.push(`Choose an active ${RULES[key].label}`);
    }
    if (issues.length)
      throw new DomainError(
        "VALIDATION_FAILED",
        issues[0]!,
        HttpStatus.UNPROCESSABLE_ENTITY,
        { issues },
      );
    const doc = await this.prisma.$transaction(async (tx) => {
      const number = `INV-${String(await nextCounter(tx, org.id, "doc:INVESTMENT")).padStart(6, "0")}`;
      const d = await this.store.collection(investments).insertOne({
        number,
        name: input.name.trim(),
        kind: input.kind,
        issuer: input.issuer.trim(),
        identifier: input.identifier?.trim() || null,
        maturityDate: input.maturityDate ? toDbDate(input.maturityDate) : null,
        couponRate: input.couponRate || null,
        investmentAccountId: input.investmentAccountId,
        bankAccountId: input.bankAccountId,
        incomeAccountId: input.incomeAccountId,
        gainAccountId: input.gainAccountId,
        events: [],
        createdById: actorId,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      await this.audit.append(tx, {
        orgId: org.id,
        actorId,
        action: "investment.created",
        entityType: "investment",
        entityId: d.id,
        data: { number, name: d.name, kind: d.kind, issuer: d.issuer },
      });
      return d;
    });
    return this.get(org, doc.id);
  }

  async record(
    org: InvestmentOrg,
    actorId: string,
    id: string,
    input: InvestmentEventInput,
    today = todayIso(),
  ) {
    const scale = this.scale(org);
    if (input.date > today)
      throw new DomainError(
        "VALIDATION_FAILED",
        "Record what has happened: the date cannot be in the future",
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    await this.prisma.$transaction(async (tx) => {
      await holdLock(`investments:${id}`);
      const d = await this.find(id);
      const events = this.events(d);
      const issues = investmentEventIssues(events, input, scale);
      if (input.kind === "INCOME" && !input.incomeKind)
        issues.push("Say whether the income is a dividend, interest or other");
      if (issues.length)
        throw new DomainError(
          "VALIDATION_FAILED",
          issues[0]!,
          HttpStatus.UNPROCESSABLE_ENTITY,
          { issues },
        );
      let entry: { id: string; entryNumber: number } | null = null;
      let cost: string | null = null;
      let gain: string | null = null;
      const amount =
        input.kind === "PRICE" ? null : new D(input.amount!).toFixed(scale);
      if (input.kind !== "PRICE") {
        let lines: JournalLineInput[];
        if (input.kind === "BUY") {
          lines = [
            {
              accountId: d.investmentAccountId,
              debit: amount!,
              description: `${input.units} units of ${d.name}`,
            },
            {
              accountId: d.bankAccountId,
              credit: amount!,
              description: `Bought ${d.name}`,
            },
          ];
        } else if (input.kind === "INCOME") {
          lines = [
            {
              accountId: d.bankAccountId,
              debit: amount!,
              description: `${input.incomeKind === "DIVIDEND" ? "Dividend" : input.incomeKind === "INTEREST" ? "Interest" : "Income"} from ${d.name}`,
            },
            {
              accountId: d.incomeAccountId,
              credit: amount!,
              description: d.name,
            },
          ];
        } else {
          const after = investmentPosition(
            [
              ...events,
              {
                id: "new",
                kind: "SELL",
                date: input.date,
                units: input.units!,
                amount: amount!,
                price: null,
              },
            ],
            input.date,
            scale,
          );
          const sale = after.sales.at(-1)!;
          cost = sale.cost;
          gain = sale.gain;
          const g = new D(gain);
          lines = [
            {
              accountId: d.bankAccountId,
              debit: amount!,
              description: `Sold ${input.units} units of ${d.name}`,
            },
            {
              accountId: d.investmentAccountId,
              credit: cost,
              description: `Cost of ${input.units} units sold`,
            },
          ];
          if (g.gt(0))
            lines.push({
              accountId: d.gainAccountId,
              credit: g.toFixed(scale),
              description: `Gain on sale of ${d.name}`,
            });
          if (g.lt(0))
            lines.push({
              accountId: d.gainAccountId,
              debit: g.negated().toFixed(scale),
              description: `Loss on sale of ${d.name}`,
            });
        }
        const what = { BUY: "bought", SELL: "sold", INCOME: "income" }[
          input.kind
        ];
        entry = await this.journals.postSystemEntry(
          tx,
          org,
          { id: actorId },
          {
            date: input.date,
            source: "BANK",
            memo: `${d.number} ${what}: ${d.name}`,
            reference: d.number,
            lines,
          },
        );
      }
      const e: InvestmentEventDoc = {
        id: randomUUID(),
        kind: input.kind,
        date: toDbDate(input.date),
        units: input.units ? new D(input.units).toFixed() : null,
        amount,
        price: input.kind === "PRICE" ? new D(input.price!).toFixed() : null,
        cost,
        gain,
        incomeKind:
          input.kind === "INCOME" ? (input.incomeKind ?? "OTHER") : null,
        entryId: entry?.id ?? null,
        reversedOn: null,
        reversalEntryId: null,
        createdById: actorId,
        createdAt: new Date(),
      };
      await this.store
        .collection(investments)
        .updateOne(
          { id },
          { $push: { events: e }, $set: { updatedAt: new Date() } },
        );
      await this.audit.append(tx, {
        orgId: org.id,
        actorId,
        action:
          input.kind === "PRICE"
            ? "investment.price_recorded"
            : "investment.trade_posted",
        entityType: "investment",
        entityId: id,
        data: {
          number: d.number,
          kind: input.kind,
          date: input.date,
          units: e.units,
          amount,
          price: e.price,
          gain,
          entryNumber: entry?.entryNumber ?? null,
        },
      });
    });
    return this.get(org, id);
  }

  /** Reverses the latest trade or income (its journal too), or withdraws a price. */
  async reverse(
    org: InvestmentOrg,
    actorId: string,
    id: string,
    eventId: string,
    input: { date: string },
  ) {
    await this.prisma.$transaction(async (tx) => {
      await holdLock(`investments:${id}`);
      const d = await this.find(id);
      const e = d.events.find((x) => x.id === eventId);
      if (!e)
        throw new DomainError(
          "NOT_FOUND",
          "Event not found",
          HttpStatus.NOT_FOUND,
        );
      if (e.reversedOn)
        throw new DomainError(
          "ALREADY_REVERSED",
          "This is already reversed",
          HttpStatus.CONFLICT,
        );
      const latest = d.events
        .filter((x) => !x.reversedOn && x.kind !== "PRICE")
        .at(-1);
      if (e.kind !== "PRICE" && latest?.id !== e.id)
        throw new DomainError(
          "NOT_LATEST",
          "Reverse the later trades first: only the latest trade can be reversed",
          HttpStatus.CONFLICT,
        );
      if (input.date < fromDbDate(e.date))
        throw new DomainError(
          "VALIDATION_FAILED",
          "The reversal cannot be dated before the trade",
          HttpStatus.UNPROCESSABLE_ENTITY,
        );
      const rev = e.entryId
        ? await this.journals.reverseSystemEntry(
            tx,
            org,
            { id: actorId },
            e.entryId,
            {
              date: input.date,
              memo: `Reversal of ${d.number} ${e.kind.toLowerCase()}`,
            },
          )
        : null;
      const events = d.events.map((x) =>
        x.id === e.id
          ? {
              ...x,
              reversedOn: toDbDate(
                e.kind === "PRICE" ? fromDbDate(e.date) : input.date,
              ),
              reversalEntryId: rev?.id ?? null,
            }
          : x,
      );
      await this.store
        .collection(investments)
        .updateOne({ id }, { $set: { events, updatedAt: new Date() } });
      await this.audit.append(tx, {
        orgId: org.id,
        actorId,
        action: "investment.event_reversed",
        entityType: "investment",
        entityId: id,
        data: {
          number: d.number,
          eventId,
          kind: e.kind,
          date: input.date,
          reversalEntryNumber: rev?.entryNumber ?? null,
        },
      });
    });
    return this.get(org, id);
  }

  /** Accounts that fit each role, for the form. */
  async accountChoices() {
    const rows = (await this.store
      .collection(accounts)
      .find(
        { isPostable: true, isActive: true },
        { sort: { code: 1 } },
      )) as unknown as Acc[];
    const pick = (k: keyof typeof RULES) =>
      rows
        .filter(RULES[k].ok)
        .map((a) => ({ id: a.id, code: a.code, name: a.name }));
    return {
      investment: pick("investment"),
      bank: pick("bank"),
      income: pick("income"),
      gain: pick("gain"),
    };
  }
}
