import { HttpStatus, Injectable, NotFoundException } from "@nestjs/common";
import { addDays } from "@talk2tax/accounting-engine";
import { isDuplicateKeyError } from "@talk2tax/document-db";
import { hasPermission } from "@talk2tax/security";
import {
  type FilingException,
  type FilingRunFacts,
  type FilingSignoff,
  filingRun,
  filingRunRefusal,
} from "@talk2tax/tax-engine";
import { AuditService } from "../audit/audit.service";
import type { AuthUser, OrgContext } from "../auth/decorators";
import { todayIso } from "../common/dates";
import { DocumentStoreService } from "../common/document-store.service";
import { DomainError } from "../common/errors";
import { PrismaService } from "../common/prisma.service";
import {
  type CalendarItem,
  ComplianceService,
} from "../compliance/compliance.service";
import {
  type FilingRunDoc,
  type FilingSignoffDoc,
  filingRuns,
} from "../db/collections/filing-runs";
import { users } from "../db/collections/identity";
import { GstReconciliationService } from "../gst/gst-reconciliation.service";
import { WithholdingService } from "../withholding/withholding.service";

/** The board shows returns due from this many days back to this many days ahead, and older ones still unfiled. */
const BOARD_BACK_DAYS = 60;
const BOARD_AHEAD_DAYS = 45;
const GST_KINDS = new Set(["GSTR1", "GSTR3B"]);
const WITHHOLDING_KINDS: Record<string, "TDS" | "TCS"> = {
  TDS_STATEMENT: "TDS",
  TCS_STATEMENT: "TCS",
};

type Action =
  | "RECORDS"
  | "EXCEPTIONS"
  | "REVIEW"
  | "PACKAGE"
  | "AUTHORISE"
  | "CONFIRM";
const monthsBetween = (from: string, to: string) => {
  const out: string[] = [];
  for (let m = from.slice(0, 7); m <= to.slice(0, 7); ) {
    out.push(m);
    const [y, mo] = m.split("-").map(Number) as [number, number];
    m = mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, "0")}`;
  }
  return out;
};

/**
 * Filing runs (WFLOW-022): a return from the deadline to the stored confirmation. The calendar
 * says what is due; the run records who confirmed the records, explained the exceptions, reviewed
 * (never the preparer), prepared the package and authorised submission; the confirmation is the
 * compliance filing with the portal's acknowledgement number. Talk2Tax never files a return.
 */
@Injectable()
export class FilingRunsService {
  constructor(
    private readonly store: DocumentStoreService,
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly compliance: ComplianceService,
    private readonly gstRecon: GstReconciliationService,
    private readonly withholding: WithholdingService,
  ) {}

  private async returnsDue(
    org: OrgContext,
    today: string,
  ): Promise<CalendarItem[]> {
    const cal = await this.compliance.calendar(
      org.id,
      addDays(today, -BOARD_BACK_DAYS),
      addDays(today, BOARD_AHEAD_DAYS),
    );
    return [...cal.overdueBefore, ...cal.items].filter(
      (i) => i.nature === "RETURN",
    );
  }

  private async item(
    org: OrgContext,
    key: string,
    today: string,
  ): Promise<CalendarItem> {
    const it = (await this.returnsDue(org, today)).find((i) => i.key === key);
    if (!it)
      throw new NotFoundException({
        error: "NOT_FOUND",
        message: `${key} is not a return in the compliance calendar that is unfiled, recent or due in the next ${BOARD_AHEAD_DAYS} days`,
      });
    return it;
  }

  /** The reconciliation built for this kind of return, as exceptions; null where none is built. */
  private async reconcile(
    org: OrgContext,
    it: {
      kind: string;
      periodFrom: string;
      periodTo: string;
      periodLabel: string;
    },
  ): Promise<FilingRunFacts["reconciliation"]> {
    if (GST_KINDS.has(it.kind)) {
      const months = monthsBetween(it.periodFrom, it.periodTo);
      if (months.length > 3) return null;
      const exceptions: FilingException[] = [];
      for (const m of months) {
        try {
          const r = await this.gstRecon.month(org, m);
          if (!r.agrees)
            exceptions.push({
              severity: "HIGH",
              message: `${m}: the GST in the books does not agree with the documents`,
            });
          for (const d of r.discrepancies)
            exceptions.push({
              severity: d.severity,
              message: `${d.documentNumber ?? m}: ${d.message}`,
            });
        } catch (e) {
          if (e instanceof DomainError)
            return {
              source: "GST reconciliation",
              exceptions: [{ severity: "HIGH", message: e.message }],
            };
          throw e;
        }
      }
      return { source: "GST reconciliation", exceptions };
    }
    const wk = WITHHOLDING_KINDS[it.kind];
    if (wk) {
      try {
        const r = await this.withholding.register(
          org,
          wk,
          it.periodFrom,
          it.periodTo,
        );
        const pending = r.totals.pending;
        return {
          source: `${wk} register`,
          exceptions:
            Number(pending) > 0
              ? [
                  {
                    severity: "HIGH",
                    message: `${pending} ${wk} deducted in ${it.periodLabel} is not deposited yet`,
                  },
                ]
              : [],
        }; // not money: comparison only
      } catch (e) {
        if (e instanceof DomainError)
          return {
            source: `${wk} register`,
            exceptions: [{ severity: "HIGH", message: e.message }],
          };
        throw e;
      }
    }
    return null;
  }

  private async names(ids: (string | null | undefined)[]) {
    const list = [...new Set(ids.filter((x): x is string => !!x))];
    if (!list.length) return new Map<string, string>();
    return new Map(
      (
        await this.store
          .collection(users)
          .find({ id: { $in: list } }, { projection: { id: 1, name: 1 } })
      ).map((u) => [u.id, u.name]),
    );
  }

  private facts(
    it: Pick<CalendarItem, "name" | "periodLabel" | "dueDate" | "filing">,
    run: FilingRunDoc | null,
    recon: FilingRunFacts["reconciliation"],
    names: Map<string, string>,
    today: string,
  ): FilingRunFacts {
    const s = (x: FilingSignoffDoc | null | undefined): FilingSignoff | null =>
      x
        ? {
            byId: x.byId,
            by: names.get(x.byId) ?? "Former member",
            at: x.at.toISOString(),
            note: x.note,
          }
        : null;
    return {
      name: it.name,
      periodLabel: it.periodLabel,
      dueDate: it.dueDate,
      today,
      reconciliation: recon,
      records: s(run?.records),
      exceptionsNote: s(run?.exceptionsNote),
      review: s(run?.review),
      package: run?.package
        ? {
            at: run.package.at.toISOString(),
            fingerprint: run.package.fingerprint,
          }
        : null,
      authorisation: s(run?.authorisation),
      filing: it.filing
        ? { filedOn: it.filing.filedOn, reference: it.filing.reference }
        : null,
      cancelled: run?.status === "CANCELLED",
    };
  }

  private open(key: string) {
    return this.store
      .collection(filingRuns)
      .findOne(
        { obligationKey: key, status: { $in: ["OPEN", "FILED"] } },
        { sort: { createdAt: -1 } },
      );
  }

  /** Returns due in the last 60 days, older ones still unfiled, and the next 45 days, with their runs. */
  async board(org: OrgContext, today = todayIso()) {
    const items = await this.returnsDue(org, today);
    const runs = await this.store
      .collection(filingRuns)
      .find({
        obligationKey: { $in: items.map((i) => i.key) },
        status: { $in: ["OPEN", "FILED"] },
      });
    const byKey = new Map(runs.map((r) => [r.obligationKey, r]));
    const names = await this.names(
      runs.flatMap((r) => [
        r.records?.byId,
        r.exceptionsNote?.byId,
        r.review?.byId,
        r.authorisation?.byId,
      ]),
    );
    const rows = items
      .filter((i) => !i.filing || byKey.has(i.key) || i.dueDate >= today)
      .map((i) => {
        const run = byKey.get(i.key) ?? null;
        // Without a run, the reconciliation is not worked out for the board: it runs on the run's page.
        const r = filingRun(this.facts(i, run, null, names, today));
        return {
          key: i.key,
          kind: i.kind,
          name: i.name,
          periodLabel: i.periodLabel,
          dueDate: i.dueDate,
          daysLeft: i.daysLeft,
          filed: !!i.filing,
          run: run
            ? { id: run.id, status: run.status, current: r.current }
            : null,
        };
      })
      .sort(
        (a, b) =>
          a.dueDate.localeCompare(b.dueDate) || a.name.localeCompare(b.name),
      );
    return {
      today,
      summary: {
        returns: rows.length,
        notStarted: rows.filter((r) => !r.filed && !r.run).length,
        inProgress: rows.filter((r) => r.run?.status === "OPEN").length,
        filed: rows.filter((r) => r.filed).length,
      },
      items: rows,
      can: {
        prepare: hasPermission(org.role, "accounts.manage"),
        authorise: hasPermission(org.role, "org.manage"),
      },
    };
  }

  async get(org: OrgContext, key: string, today = todayIso()) {
    const it = await this.item(org, key, today);
    const run = await this.open(key);
    const recon = await this.reconcile(org, it);
    const names = await this.names([
      run?.records?.byId,
      run?.exceptionsNote?.byId,
      run?.review?.byId,
      run?.authorisation?.byId,
      run?.package?.byId,
    ]);
    const facts = this.facts(it, run, recon, names, today);
    const r = filingRun(facts);
    return {
      obligation: {
        key: it.key,
        kind: it.kind,
        name: it.name,
        periodLabel: it.periodLabel,
        periodFrom: it.periodFrom,
        periodTo: it.periodTo,
        dueDate: it.dueDate,
        daysLeft: it.daysLeft,
        source: it.source,
        filing: it.filing,
      },
      run: run
        ? {
            id: run.id,
            status: run.status,
            preparerId: run.records?.byId ?? null,
            package: run.package
              ? {
                  at: run.package.at.toISOString(),
                  by: names.get(run.package.byId) ?? "Former member",
                  contents: run.package.contents,
                }
              : null,
          }
        : null,
      reconciliation: recon,
      ...r,
      can: {
        prepare: hasPermission(org.role, "accounts.manage"),
        authorise: hasPermission(org.role, "org.manage"),
      },
    };
  }

  async start(
    org: OrgContext,
    user: AuthUser,
    key: string,
    today = todayIso(),
  ) {
    const it = await this.item(org, key, today);
    if (it.filing)
      throw new DomainError(
        "ALREADY_FILED",
        `${it.name} for ${it.periodLabel} is already filed`,
        HttpStatus.CONFLICT,
      );
    const now = new Date();
    try {
      await this.prisma.$transaction(async (tx) => {
        const row = await this.store.collection(filingRuns).insertOne({
          obligationKey: it.key,
          kind: it.kind,
          name: it.name,
          period: it.period,
          periodLabel: it.periodLabel,
          periodFrom: it.periodFrom,
          periodTo: it.periodTo,
          dueDate: it.dueDate,
          status: "OPEN",
          records: null,
          exceptionsNote: null,
          review: null,
          package: null,
          authorisation: null,
          filingId: null,
          cancelledReason: null,
          cancelledById: null,
          createdById: user.id,
          createdAt: now,
          updatedAt: now,
        });
        await this.audit.append(tx, {
          orgId: org.id,
          actorId: user.id,
          action: "filing_run.started",
          entityType: "filing_run",
          entityId: row.id,
          data: { key: it.key, dueDate: it.dueDate },
        });
      });
    } catch (e) {
      if (isDuplicateKeyError(e))
        throw new DomainError(
          "RUN_EXISTS",
          `${it.name} for ${it.periodLabel} is already being prepared`,
          HttpStatus.CONFLICT,
        );
      throw e;
    }
    return this.get(org, key, today);
  }

  private async current(org: OrgContext, key: string, today: string) {
    const it = await this.item(org, key, today);
    const run = await this.open(key);
    if (!run || run.status !== "OPEN")
      throw new DomainError(
        "NO_RUN",
        `Start preparing ${it.name} for ${it.periodLabel} first`,
        HttpStatus.CONFLICT,
      );
    const recon = await this.reconcile(org, it);
    const names = await this.names([run.records?.byId]);
    return { it, run, recon, facts: this.facts(it, run, recon, names, today) };
  }

  private refuse(action: Action, facts: FilingRunFacts, userId: string) {
    const why = filingRunRefusal(action, facts, userId);
    if (why) throw new DomainError("STEP_REFUSED", why, HttpStatus.CONFLICT);
  }

  private async save(
    org: OrgContext,
    user: AuthUser,
    run: FilingRunDoc,
    set: Partial<FilingRunDoc>,
    action: string,
    data: Record<string, unknown>,
  ) {
    await this.prisma.$transaction(async (tx) => {
      const r = await this.store
        .collection(filingRuns)
        .updateOne(
          { id: run.id, status: "OPEN", updatedAt: run.updatedAt },
          { $set: { ...set, updatedAt: new Date() } },
        );
      if (!r.matched)
        throw new DomainError(
          "CHANGED",
          "The filing run changed meanwhile; reload and try again",
          HttpStatus.CONFLICT,
        );
      await this.audit.append(tx, {
        orgId: org.id,
        actorId: user.id,
        action,
        entityType: "filing_run",
        entityId: run.id,
        data: { key: run.obligationKey, ...data },
      });
    });
  }

  /** Records confirmed, exceptions explained, or reviewed: a sign-off with an optional note (required for exceptions). */
  async sign(
    org: OrgContext,
    user: AuthUser,
    key: string,
    step: "RECORDS" | "EXCEPTIONS" | "REVIEW",
    note: string | null,
    today = todayIso(),
  ) {
    const { run, facts } = await this.current(org, key, today);
    this.refuse(step, facts, user.id);
    const text = note?.trim() || null;
    if (step === "EXCEPTIONS" && (!text || text.length < 3))
      throw new DomainError(
        "NOTE_REQUIRED",
        "Say how each exception was corrected or why it is right",
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    const field =
      step === "RECORDS"
        ? "records"
        : step === "EXCEPTIONS"
          ? "exceptionsNote"
          : "review";
    await this.save(
      org,
      user,
      run,
      { [field]: { byId: user.id, at: new Date(), note: text } },
      `filing_run.${step === "RECORDS" ? "records_confirmed" : step === "EXCEPTIONS" ? "exceptions_explained" : "reviewed"}`,
      { note: text },
    );
    return this.get(org, key, today);
  }

  /** The filing package: what the return is prepared on, kept as it stood. */
  async preparePackage(
    org: OrgContext,
    user: AuthUser,
    key: string,
    today = todayIso(),
  ) {
    const { it, run, recon, facts } = await this.current(org, key, today);
    this.refuse("PACKAGE", facts, user.id);
    const r = filingRun(facts);
    const names = await this.names([
      run.records?.byId,
      run.exceptionsNote?.byId,
      run.review?.byId,
    ]);
    const who = (x: FilingSignoffDoc | null) =>
      x
        ? {
            by: names.get(x.byId) ?? "Former member",
            at: x.at.toISOString(),
            note: x.note,
          }
        : null;
    const contents = {
      return: {
        key: it.key,
        name: it.name,
        period: it.periodLabel,
        from: it.periodFrom,
        to: it.periodTo,
        dueDate: it.dueDate,
      },
      reconciliation: recon
        ? { source: recon.source, exceptions: recon.exceptions }
        : null,
      records: who(run.records),
      exceptionsExplained: who(run.exceptionsNote),
      review: who(run.review),
      preparedOn: today,
    };
    await this.save(
      org,
      user,
      run,
      {
        package: {
          byId: user.id,
          at: new Date(),
          fingerprint: r.fingerprint,
          contents,
        },
      },
      run.package
        ? "filing_run.package_reprepared"
        : "filing_run.package_prepared",
      {
        fingerprint: r.fingerprint,
        exceptions: recon?.exceptions.length ?? null,
      },
    );
    return this.get(org, key, today);
  }

  async authorise(
    org: OrgContext,
    user: AuthUser,
    key: string,
    note: string | null,
    today = todayIso(),
  ) {
    const { run, facts } = await this.current(org, key, today);
    this.refuse("AUTHORISE", facts, user.id);
    const text = note?.trim() || null;
    await this.save(
      org,
      user,
      run,
      { authorisation: { byId: user.id, at: new Date(), note: text } },
      "filing_run.authorised",
      { note: text },
    );
    return this.get(org, key, today);
  }

  /** Store the confirmation: the compliance filing with the portal's acknowledgement number. */
  async confirm(
    org: OrgContext,
    user: AuthUser,
    key: string,
    input: { filedOn: string; reference: string; note?: string | null },
    today = todayIso(),
  ) {
    const { run, facts } = await this.current(org, key, today);
    this.refuse("CONFIRM", facts, user.id);
    const filing = await this.compliance.markFiled(org.id, user, {
      key,
      filedOn: input.filedOn,
      reference: input.reference,
      note: input.note ?? null,
    });
    await this.save(
      org,
      user,
      run,
      { status: "FILED", filingId: filing.id },
      "filing_run.confirmed",
      {
        filingId: filing.id,
        filedOn: input.filedOn,
        reference: input.reference.trim(),
      },
    );
    return this.get(org, key, today);
  }

  async cancel(
    org: OrgContext,
    user: AuthUser,
    key: string,
    reason: string,
    today = todayIso(),
  ) {
    const { run } = await this.current(org, key, today);
    await this.save(
      org,
      user,
      run,
      {
        status: "CANCELLED",
        cancelledReason: reason.trim(),
        cancelledById: user.id,
      },
      "filing_run.cancelled",
      { reason: reason.trim() },
    );
    return this.get(org, key, today);
  }
}
