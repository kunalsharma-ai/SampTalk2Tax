import { Injectable } from "@nestjs/common";
import {
  currencyPositions,
  D,
  fxRiskFindings,
  fxSensitivity,
  minorUnits,
  RatePoint,
  rateMovement,
} from "@talk2tax/accounting-engine";
import { fromDbDate, toDbDate } from "../common/dates";
import { PrismaService } from "../common/prisma.service";
import { todayIst } from "../tasks/tasks.service";
import { FxService } from "./fx.service";

type Org = { id: string; functionalCurrency: string };

export interface FxRiskParams {
  movePercent: string;
  maxOpen: string;
  lossAmount: string;
}

export const DEFAULT_FX_RISK_PARAMS: FxRiskParams = {
  movePercent: "3",
  maxOpen: "0",
  lossAmount: "0",
};

/**
 * Currency risk monitoring (TRS-014) and FX exposure alerts (TRS-022): net positions per currency
 * from the books at the latest rates, rate moves over 30 and 90 days, the effect of ±5% and ±10%
 * moves, and findings against the limits. Read-only: buying or hedging currency happens outside
 * Talk2Tax (TRS-028).
 */
@Injectable()
export class FxRiskService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly fx: FxService,
  ) {}

  async risk(
    org: Org,
    params: FxRiskParams = DEFAULT_FX_RISK_PARAMS,
    today = todayIst(),
  ) {
    const scale = minorUnits(org.functionalCurrency);
    const exposure = await this.fx.exposure(org, today);
    const currencies = [
      ...new Set(exposure.lines.map((l) => l.currency)),
    ].sort();
    const since = new Date(Date.parse(`${today}T00:00:00Z`) - 200 * 86_400_000)
      .toISOString()
      .slice(0, 10); // not money
    const rows = currencies.length
      ? await this.prisma.exchangeRate.findMany({
          where: {
            orgId: org.id,
            currency: { in: currencies },
            date: { gte: toDbDate(since), lte: toDbDate(today) },
          },
        })
      : [];
    const history: Record<string, RatePoint[]> = {};
    for (const c of currencies)
      history[c] = rows
        .filter((r) => r.currency === c)
        .map((r) => ({ date: fromDbDate(r.date), rate: r.rate.toFixed() }));
    // A rate recorded before the window still values the position.
    for (const cur of exposure.currencies)
      if (
        cur.rate &&
        cur.rateDate &&
        !history[cur.currency]?.some((h) => h.date === cur.rateDate)
      )
        history[cur.currency] = [
          ...(history[cur.currency] ?? []),
          { date: cur.rateDate, rate: cur.rate },
        ];
    const positions = currencyPositions(
      exposure.lines.map((l) => ({
        accountId: l.accountId,
        code: l.code,
        name: l.name,
        currency: l.currency,
        foreign: l.foreign,
        carried: l.carried,
      })),
      history,
      today,
      scale,
    );
    const moves = currencies.map((c) =>
      rateMovement(c, history[c] ?? [], today),
    );
    const findings = fxRiskFindings({
      positions,
      moves,
      maxOpen: params.maxOpen,
      movePercent: params.movePercent,
      lossAmount: params.lossAmount,
    });
    const net = positions
      .filter((p) => p.atRate !== null)
      .reduce((t, p) => t.plus(p.atRate!), new D(0));
    return {
      asOf: today,
      currency: org.functionalCurrency,
      params,
      positions,
      moves,
      sensitivity: fxSensitivity(positions, undefined, scale),
      findings,
      totals: {
        net: net.toFixed(scale),
        unrealised: positions
          .reduce((t, p) => t.plus(p.unrealised ?? "0"), new D(0))
          .toFixed(scale),
        open: positions.filter((p) => !new D(p.foreign).isZero()).length,
      },
      lines: exposure.lines,
      note: "Positions are the foreign-currency balances in the books. Expected flows and hedges are not counted. Talk2Tax never buys or sells currency.",
    };
  }
}
