import { HttpStatus, Injectable, NotFoundException } from "@nestjs/common";
import {
  MIGRATION_FILE_LABEL,
  MIGRATION_SOURCE_LABEL,
  OPENING_REFERENCE,
  SOURCE_DATE_ORDER,
  isTallyXml,
  migrationGrid,
  tallyXmlGrid,
  migrationPlanHash,
  minorUnits,
  planMigration,
  readMigrationFile,
  sourceAccounts,
  sourceTaxes,
  suggestAccountMapping,
  suggestContactMapping,
  type DateOrder,
  type MigrationFileKind,
  type MigrationSource,
} from "@talk2tax/accounting-engine";
import { createHash, randomUUID } from "node:crypto";
import { AccountsService } from "../accounts/accounts.service";
import { AuditService } from "../audit/audit.service";
import type { AuthUser, OrgContext } from "../auth/decorators";
import { fromDbDate, todayIso } from "../common/dates";
import { DocumentStoreService } from "../common/document-store.service";
import { DomainError } from "../common/errors";
import { PrismaService } from "../common/prisma.service";
import { ContactsService } from "../contacts/contacts.service";
import {
  dataMigrations,
  type DataMigrationDoc,
  type MigrationFileDoc,
} from "../db/collections/data-migrations";
import { organizations } from "../db/collections/tenancy";
import { JournalsService } from "../journals/journals.service";
import { OpeningBalancesService } from "../opening-balances/opening-balances.service";
import { isXlsx, readXlsx } from "./xlsx";

/** A text file's contents: Tally writes UTF-16 with a byte order mark; everything else is read as UTF-8. */
function fileText(content: Buffer): string {
  if (content.length >= 2 && content[0] === 0xff && content[1] === 0xfe)
    return content.subarray(2).toString("utf16le");
  if (content.length >= 2 && content[0] === 0xfe && content[1] === 0xff) {
    const swapped = Buffer.from(content.subarray(2, content.length - (content.length % 2)));
    swapped.swap16();
    return swapped.toString("utf16le");
  }
  return content.toString("utf8");
}

type ContactChoice = DataMigrationDoc["contactMap"][number];

/**
 * Data migration (MIGR-001..020): staged files from another accounting system, the mapping
 * decisions, a preview of exactly what would be posted, and a commit that only adds journals:
 * the opening balances and one journal per source entry. Uncommitted work can be discarded; a
 * committed migration can only be reversed, which posts reversing journals. Existing records are
 * never changed.
 */
@Injectable()
export class DataMigrationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly store: DocumentStoreService,
    private readonly audit: AuditService,
    private readonly accounts: AccountsService,
    private readonly contacts: ContactsService,
    private readonly journals: JournalsService,
    private readonly opening: OpeningBalancesService,
  ) {}

  private col() {
    return this.store.collection(dataMigrations);
  }

  private async load(id: string) {
    const m = await this.col().findById(id);
    if (!m) throw new NotFoundException("Migration not found");
    return m;
  }

  private draft(m: DataMigrationDoc) {
    if (m.status !== "DRAFT")
      throw new DomainError(
        "MIGRATION_NOT_DRAFT",
        `This migration is ${m.status.toLowerCase()}; start a new one to bring in more.`,
        HttpStatus.CONFLICT,
      );
  }

  private summary(m: DataMigrationDoc) {
    return {
      id: m.id,
      name: m.name,
      source: m.source,
      sourceLabel: MIGRATION_SOURCE_LABEL[m.source],
      status: m.status,
      files: m.files.map((f) => ({
        kind: f.kind,
        fileName: f.fileName,
        lines: f.lines.length,
      })),
      journals: m.journalIds.length + (m.openingJournalId ? 1 : 0),
      createdAt: m.createdAt.toISOString(),
      committedAt: m.committedAt?.toISOString() ?? null,
    };
  }

  async list() {
    const rows = await this.col().find({}, { sort: { createdAt: -1 } });
    return { migrations: rows.map((m) => this.summary(m)) };
  }

  async create(
    org: OrgContext,
    user: AuthUser,
    input: { name: string; source: MigrationSource; dateOrder?: DateOrder },
  ) {
    const now = new Date();
    const m = await this.prisma.$transaction(async (tx) => {
      const doc = await this.col().insertOne({
        id: randomUUID(),
        orgId: org.id,
        name: input.name,
        source: input.source,
        dateOrder: input.dateOrder ?? SOURCE_DATE_ORDER[input.source],
        status: "DRAFT",
        openingDate: null,
        replaceOpening: false,
        files: [],
        accountMap: [],
        taxMap: [],
        contactMap: [],
        planHash: null,
        openingJournalId: null,
        journalIds: [],
        contactIds: [],
        committedAt: null,
        committedById: null,
        reversedAt: null,
        reversedById: null,
        createdById: user.id,
        createdAt: now,
        updatedAt: now,
      });
      await this.audit.append(tx, {
        orgId: org.id,
        actorId: user.id,
        action: "data_migration.created",
        entityType: "data_migration",
        entityId: doc.id,
        data: { name: input.name, source: input.source },
      });
      return doc;
    });
    return this.get(org, m.id);
  }

  /** Reads an uploaded file (CSV or Excel) and stages it, replacing an earlier file of the same kind. */
  async upload(
    org: OrgContext,
    user: AuthUser,
    id: string,
    input: { kind: MigrationFileKind; fileName: string; content: Buffer },
  ) {
    const m = await this.load(id);
    this.draft(m);
    if (!input.content.length)
      throw new DomainError("EMPTY_FILE", "The file is empty");
    let grid: string[][];
    let skipped: string[] | undefined;
    const text = isXlsx(input.content) ? null : fileText(input.content);
    const format: MigrationFileDoc["format"] =
      text === null ? "XLSX" : isTallyXml(text) ? "TALLY_XML" : "CSV";
    try {
      if (format === "TALLY_XML") {
        const tally = tallyXmlGrid(text!, input.kind);
        grid = tally.grid;
        skipped = tally.skipped;
      } else
        grid =
          format === "XLSX"
            ? readXlsx(input.content)
            : migrationGrid(text!);
    } catch (e) {
      throw new DomainError(
        "UNREADABLE_FILE",
        format === "TALLY_XML"
          ? `The Tally file could not be read: ${(e as Error).message}.`
          : `The file could not be read: ${(e as Error).message}. Save it as CSV or .xlsx, or export XML from Tally.`,
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }
    const read = readMigrationFile(m.source, input.kind, grid, m.dateOrder);
    const file: MigrationFileDoc = {
      id: randomUUID(),
      kind: input.kind,
      fileName: input.fileName,
      format,
      sha256: createHash("sha256").update(input.content).digest("hex"),
      bytes: input.content.length,
      columns: read.columns,
      ignored: read.ignored,
      issues: read.issues.map((i) => ({ row: i.row, message: i.message })),
      lines: read.lines,
      ...(skipped ? { skipped } : {}),
      uploadedById: user.id,
      uploadedAt: new Date(),
    };
    await this.prisma.$transaction(async (tx) => {
      await this.col().updateOne(
        { id, status: "DRAFT" },
        {
          $set: {
            files: [...m.files.filter((f) => f.kind !== input.kind), file],
            planHash: null,
            updatedAt: new Date(),
          },
        },
      );
      await this.audit.append(tx, {
        orgId: org.id,
        actorId: user.id,
        action: "data_migration.file_added",
        entityType: "data_migration",
        entityId: id,
        data: {
          kind: input.kind,
          fileName: input.fileName,
          format,
          sha256: file.sha256,
          lines: read.lines.length,
          problems: read.issues.length,
        },
      });
    });
    return this.get(org, id);
  }

  async removeFile(
    org: OrgContext,
    user: AuthUser,
    id: string,
    kind: MigrationFileKind,
  ) {
    const m = await this.load(id);
    this.draft(m);
    if (!m.files.some((f) => f.kind === kind))
      throw new NotFoundException("No file of that kind");
    await this.prisma.$transaction(async (tx) => {
      await this.col().updateOne(
        { id, status: "DRAFT" },
        {
          $set: {
            files: m.files.filter((f) => f.kind !== kind),
            planHash: null,
            updatedAt: new Date(),
          },
        },
      );
      await this.audit.append(tx, {
        orgId: org.id,
        actorId: user.id,
        action: "data_migration.file_removed",
        entityType: "data_migration",
        entityId: id,
        data: { kind },
      });
    });
    return this.get(org, id);
  }

  /** Saves mapping decisions (only the keys sent change) and the opening date. */
  async setMapping(
    org: OrgContext,
    user: AuthUser,
    id: string,
    input: {
      accounts?: { key: string; accountId: string | null }[];
      taxes?: { code: string; taxRateId: string | null }[];
      contacts?: ContactChoice[];
      openingDate?: string | null;
      replaceOpening?: boolean;
    },
  ) {
    const m = await this.load(id);
    this.draft(m);
    const accountIds = new Set(
      (
        await this.prisma.account.findMany({
          where: { orgId: org.id },
          select: { id: true },
        })
      ).map((a) => a.id),
    );
    for (const a of input.accounts ?? [])
      if (a.accountId && !accountIds.has(a.accountId))
        throw new DomainError(
          "UNKNOWN_ACCOUNT",
          `No such account for "${a.key}"`,
          HttpStatus.UNPROCESSABLE_ENTITY,
        );
    const rateIds = new Set(
      (
        await this.prisma.taxRate.findMany({
          where: { orgId: org.id },
          select: { id: true },
        })
      ).map((t) => t.id),
    );
    for (const t of input.taxes ?? [])
      if (t.taxRateId && !rateIds.has(t.taxRateId))
        throw new DomainError(
          "UNKNOWN_TAX_RATE",
          `No such tax rate for "${t.code}"`,
          HttpStatus.UNPROCESSABLE_ENTITY,
        );
    const contactIds = new Set(
      (
        await this.prisma.contact.findMany({
          where: { orgId: org.id },
          select: { id: true },
        })
      ).map((c) => c.id),
    );
    for (const c of input.contacts ?? []) {
      if (
        c.action === "MATCH" &&
        (!c.contactId || !contactIds.has(c.contactId))
      )
        throw new DomainError(
          "UNKNOWN_CONTACT",
          `Choose an existing contact for "${c.name}"`,
          HttpStatus.UNPROCESSABLE_ENTITY,
        );
    }
    const merge = <T, K extends keyof T>(
      old: T[],
      add: T[] | undefined,
      key: K,
    ) =>
      add
        ? [...old.filter((o) => !add.some((a) => a[key] === o[key])), ...add]
        : old;
    // Each save changes only what it names, onto the latest mapping: two quick changes (a contact's
    // action, then the opening date) must not overwrite each other. Compare and set on updatedAt.
    let current = m;
    for (let attempt = 0; ; attempt++) {
      const saved = await this.saveMapping(org, user, id, current, input, merge);
      if (saved) break;
      if (attempt >= 4)
        throw new DomainError(
          "MIGRATION_BUSY",
          "The mapping was changed at the same moment; try again",
          HttpStatus.CONFLICT,
        );
      current = await this.load(id);
      this.draft(current);
    }
    return this.get(org, id);
  }

  private async saveMapping(
    org: OrgContext,
    user: AuthUser,
    id: string,
    m: DataMigrationDoc,
    input: {
      accounts?: { key: string; accountId: string | null }[];
      taxes?: { code: string; taxRateId: string | null }[];
      contacts?: ContactChoice[];
      openingDate?: string | null;
      replaceOpening?: boolean;
    },
    merge: <T, K extends keyof T>(old: T[], add: T[] | undefined, key: K) => T[],
  ): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const r = await this.col().updateOne(
        { id, status: "DRAFT", updatedAt: m.updatedAt },
        {
          $set: {
            accountMap: merge(m.accountMap, input.accounts, "key"),
            taxMap: merge(m.taxMap, input.taxes, "code"),
            contactMap: merge(
              m.contactMap,
              input.contacts?.map((c) => ({
                ...c,
                contactId: c.action === "MATCH" ? c.contactId : null,
              })),
              "name",
            ),
            openingDate:
              input.openingDate === undefined
                ? m.openingDate
                : input.openingDate,
            replaceOpening: input.replaceOpening ?? m.replaceOpening,
            planHash: null,
            updatedAt: new Date(),
          },
        },
      );
      if (!r.matched) return false;
      await this.audit.append(tx, {
        orgId: org.id,
        actorId: user.id,
        action: "data_migration.mapped",
        entityType: "data_migration",
        entityId: id,
        data: {
          accounts: input.accounts ?? [],
          taxes: input.taxes ?? [],
          contacts: input.contacts ?? [],
          openingDate: input.openingDate,
          replaceOpening: input.replaceOpening,
        },
      });
      return true;
    });
  }

  /** The migration with its files, mapping (suggestions filled in) and the preview of what would be posted. */
  async get(org: OrgContext, id: string) {
    const m = await this.load(id);
    const ctx = await this.context(org, m);
    return {
      ...this.summary(m),
      dateOrder: m.dateOrder,
      openingDate: m.openingDate,
      replaceOpening: m.replaceOpening,
      currency: org.functionalCurrency,
      files: m.files.map((f) => ({
        id: f.id,
        kind: f.kind,
        kindLabel: MIGRATION_FILE_LABEL[f.kind],
        fileName: f.fileName,
        format: f.format,
        sha256: f.sha256,
        lines: f.lines.length,
        columns: f.columns,
        ignored: f.ignored,
        skipped: f.skipped ?? [],
        issues: f.issues,
        sample: f.lines.slice(0, 5),
        uploadedAt: f.uploadedAt.toISOString(),
      })),
      mapping: {
        accounts: ctx.accountRows,
        taxes: ctx.taxRows,
        contacts: ctx.contactRows,
      },
      choices: {
        accounts: ctx.chart
          .filter(
            (a) => a.isPostable && a.isActive && !ctx.controlIds.includes(a.id),
          )
          .map((a) => ({ id: a.id, code: a.code, name: a.name })),
        taxRates: ctx.rates.map((r) => ({ id: r.id, name: r.name })),
        contacts: ctx.contactList,
      },
      existingOpening: ctx.existingOpening,
      preview:
        m.status === "DRAFT"
          ? {
              ...ctx.plan,
              entries: ctx.plan.entries.slice(0, 50),
              planHash: ctx.hash,
            }
          : null,
      committed:
        m.status === "DRAFT"
          ? null
          : {
              openingJournalId: m.openingJournalId,
              journalIds: m.journalIds,
              contactIds: m.contactIds,
              committedAt: m.committedAt?.toISOString() ?? null,
              reversedAt: m.reversedAt?.toISOString() ?? null,
            },
    };
  }

  private async context(org: OrgContext, m: DataMigrationDoc) {
    const file = (k: MigrationFileKind) =>
      m.files.find((f) => f.kind === k)?.lines ?? [];
    const opening = file("OPENING");
    const transactions = file("TRANSACTIONS");
    const closing = file("CLOSING");
    const chart = (await this.accounts.list(org.id, {
      includeInactive: true,
    })) as {
      id: string;
      code: string;
      name: string;
      isPostable: boolean;
      isActive: boolean;
    }[];
    const o = await this.store.collection(organizations).findById(org.id);
    const controlIds = [
      o?.arAccountId,
      o?.apAccountId,
      o?.claimsAccountId,
    ].filter((x): x is string => !!x);
    const rates = await this.prisma.taxRate.findMany({
      where: { orgId: org.id },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    });
    const contactList = (
      await this.prisma.contact.findMany({
        where: { orgId: org.id },
        select: { id: true, name: true },
        orderBy: { name: "asc" },
      })
    ).map((c) => ({ id: c.id, name: c.name }));
    const chosenAccounts = Object.fromEntries(
      m.accountMap.map((a) => [a.key, a.accountId]),
    );
    const accountRows = suggestAccountMapping(
      sourceAccounts([
        { lines: opening },
        { lines: transactions },
        { lines: closing },
      ]),
      chart,
      chosenAccounts,
    );
    const chosenTaxes = Object.fromEntries(
      m.taxMap.map((t) => [t.code, t.taxRateId]),
    );
    const taxRows = sourceTaxes(transactions, chosenTaxes);
    const contactRows = suggestContactMapping(
      transactions,
      contactList,
      Object.fromEntries(
        m.contactMap.map((c) => [
          c.name,
          { action: c.action, contactId: c.contactId },
        ]),
      ),
    );
    const existing = await this.prisma.journalEntry.findMany({
      where: { orgId: org.id, status: "POSTED", source: "MIGRATION" as never },
      select: {
        date: true,
        totalDebit: true,
        reference: true,
        entryNumber: true,
      },
    });
    const scale = minorUnits(org.functionalCurrency);
    const plan = planMigration({
      functionalCurrency: org.functionalCurrency,
      scale,
      openingDate: m.openingDate,
      opening,
      transactions,
      closing,
      accountMap: Object.fromEntries(
        accountRows.map((a) => [a.key, a.accountId]),
      ),
      taxMap: chosenTaxes,
      taxNames: Object.fromEntries(rates.map((r) => [r.id, r.name])),
      contactMap: Object.fromEntries(
        contactRows.map((c) => [
          c.name,
          { action: c.action, contactId: c.contactId },
        ]),
      ),
      accounts: chart,
      controlIds,
      existing: existing.map((e) => ({
        date: fromDbDate(e.date),
        total: e.totalDebit.toFixed(scale),
        reference: e.reference,
        entryNumber: e.entryNumber,
      })),
    });
    // Every date posted to needs an open period.
    const periods = await this.prisma.fiscalPeriod.findMany({
      where: { orgId: org.id },
      select: { startDate: true, endDate: true, status: true, name: true },
    });
    const periodFor = (d: string) =>
      periods.find(
        (p) => fromDbDate(p.startDate) <= d && d <= fromDbDate(p.endDate),
      );
    const checkDate = (
      d: string,
      file: MigrationFileKind,
      row: number,
      what: string,
    ) => {
      const p = periodFor(d);
      if (!p)
        plan.blocking.push({
          file,
          row,
          message: `${what} is dated ${d}, which no financial year covers. Add the financial year first.`,
        });
      else if (p.status !== "OPEN")
        plan.blocking.push({
          file,
          row,
          message: `${what} is dated ${d}, in ${p.name}, which is ${p.status.toLowerCase()}.`,
        });
    };
    if (plan.opening?.date)
      checkDate(plan.opening.date, "OPENING", 0, "The opening balance");
    for (const e of plan.entries)
      checkDate(
        e.date,
        "TRANSACTIONS",
        e.firstRow,
        `Entry ${e.reference.replace(/^MIG /, "")}`,
      );
    const current = await this.journals.currentByReference(
      org.id,
      "OPENING",
      OPENING_REFERENCE,
    );
    const existingOpening = current
      ? {
          journalId: current.id,
          entryNumber: current.entryNumber,
          date: current.date,
        }
      : null;
    if (plan.opening && existingOpening && !m.replaceOpening)
      plan.blocking.push({
        file: "OPENING",
        row: 0,
        message: `Opening balances are already in the books (JE-${existingOpening.entryNumber}). Choose to replace them: the current journal is reversed, not changed.`,
      });
    for (const f of m.files)
      for (const i of f.issues)
        plan.blocking.push({ file: f.kind, row: i.row, message: i.message });
    plan.summary.blocking = plan.blocking.length;
    plan.ready =
      plan.blocking.length === 0 &&
      (plan.entries.length > 0 || (plan.opening?.lines.length ?? 0) > 0);
    return {
      plan,
      hash: migrationPlanHash(plan),
      accountRows,
      taxRows,
      contactRows,
      chart,
      controlIds,
      rates,
      contactList,
      existingOpening,
    };
  }

  /** Posts the previewed plan: contacts first, then the opening balances and every entry in one transaction. */
  async commit(
    org: OrgContext,
    user: AuthUser,
    id: string,
    input: { planHash: string },
  ) {
    const m = await this.load(id);
    this.draft(m);
    const ctx = await this.context(org, m);
    if (!ctx.plan.ready)
      throw new DomainError(
        "MIGRATION_NOT_READY",
        ctx.plan.blocking[0]?.message ?? "Nothing to post",
        HttpStatus.CONFLICT,
        { issues: ctx.plan.blocking.slice(0, 50) },
      );
    if (ctx.hash !== input.planHash)
      throw new DomainError(
        "PLAN_CHANGED",
        "The files or mapping changed since this preview. Look at the preview again before posting.",
        HttpStatus.CONFLICT,
      );
    const openingPlan =
      ctx.plan.opening && ctx.plan.opening.lines.length
        ? await this.opening.prepare(org, user, ctx.plan.opening.lines)
        : null;
    const contactIds: string[] = [];
    const created = new Map<string, string>();
    for (const s of ctx.plan.summary.contactsToCreate) {
      const c = await this.contacts.create(org, user, {
        name: s.name,
        isCustomer: s.as === "CUSTOMER",
        isVendor: s.as === "VENDOR",
      });
      contactIds.push(c.id);
      created.set(s.name, c.id);
    }
    const contactMap = ctx.contactRows.map((c) => ({
      name: c.name,
      action: c.action,
      contactId: created.get(c.name) ?? c.contactId,
    }));
    const result = await this.prisma.$transaction(async (tx) => {
      let openingJournalId: string | null = null;
      if (openingPlan)
        openingJournalId = await this.opening.setInTx(tx, org, user, {
          date: ctx.plan.opening!.date!,
          plan: openingPlan,
          auditData: { migrationId: id },
        });
      const journalIds: string[] = [];
      for (const e of ctx.plan.entries) {
        const j = await this.journals.postSystemEntry(tx, org, user, {
          date: e.date,
          memo: e.memo,
          reference: e.reference,
          source: "MIGRATION",
          lines: e.lines.map((l) => ({
            accountId: l.accountId,
            debit: l.debit === "0" ? undefined : l.debit,
            credit: l.credit === "0" ? undefined : l.credit,
            currency: l.currency,
            exchangeRate: l.exchangeRate,
            description: l.description || undefined,
          })),
        });
        journalIds.push(j.id);
      }
      const now = new Date();
      await this.col().updateOne(
        { id, status: "DRAFT" },
        {
          $set: {
            status: "COMMITTED",
            planHash: ctx.hash,
            openingJournalId,
            journalIds,
            contactIds,
            contactMap,
            accountMap: ctx.accountRows.map((a) => ({
              key: a.key,
              accountId: a.accountId,
            })),
            committedAt: now,
            committedById: user.id,
            updatedAt: now,
          },
        },
      );
      await this.audit.append(tx, {
        orgId: org.id,
        actorId: user.id,
        action: "data_migration.committed",
        entityType: "data_migration",
        entityId: id,
        data: {
          planHash: ctx.hash,
          entries: journalIds.length,
          opening: openingJournalId,
          contactsCreated: contactIds.length,
          total: ctx.plan.summary.total,
        },
      });
      return { openingJournalId, journalIds };
    });
    return {
      ...(await this.get(org, id)),
      posted: {
        opening: result.openingJournalId,
        entries: result.journalIds.length,
        contactsCreated: contactIds.length,
      },
    };
  }

  /** Throws away staged files and choices; nothing was posted (MIGR-018). */
  async discard(org: OrgContext, user: AuthUser, id: string) {
    const m = await this.load(id);
    this.draft(m);
    await this.prisma.$transaction(async (tx) => {
      await this.col().updateOne(
        { id, status: "DRAFT" },
        {
          $set: {
            status: "DISCARDED",
            files: m.files.map((f) => ({ ...f, lines: [] })),
            planHash: null,
            updatedAt: new Date(),
          },
        },
      );
      await this.audit.append(tx, {
        orgId: org.id,
        actorId: user.id,
        action: "data_migration.discarded",
        entityType: "data_migration",
        entityId: id,
        data: {
          files: m.files.map((f) => ({
            kind: f.kind,
            fileName: f.fileName,
            sha256: f.sha256,
          })),
        },
      });
    });
    return this.get(org, id);
  }

  /** Takes a committed migration back by reversing every journal it posted, on today's date or the entry's date if later. */
  async reverse(org: OrgContext, user: AuthUser, id: string) {
    const m = await this.load(id);
    if (m.status !== "COMMITTED")
      throw new DomainError(
        "MIGRATION_NOT_COMMITTED",
        "Only a committed migration can be reversed",
        HttpStatus.CONFLICT,
      );
    const today = todayIso();
    const current = await this.journals.currentByReference(
      org.id,
      "OPENING",
      OPENING_REFERENCE,
    );
    if (m.openingJournalId && current?.id !== m.openingJournalId)
      throw new DomainError(
        "OPENING_REPLACED",
        "The opening balances this migration posted have been replaced since; reverse the later ones first.",
        HttpStatus.CONFLICT,
      );
    await this.prisma.$transaction(async (tx) => {
      for (const jid of [...m.journalIds].reverse()) {
        const e = await this.prisma.journalEntry.findFirst({
          where: { id: jid, orgId: org.id },
          select: { date: true },
        });
        const d = e ? fromDbDate(e.date) : today;
        await this.journals.reverseSystemEntry(tx, org, user, jid, {
          date: d > today ? d : today,
          memo: `Migration "${m.name}" reversed`,
        });
      }
      if (m.openingJournalId && current)
        await this.journals.reverseInTx(tx, org, user, m.openingJournalId, {
          date: current.date,
          memo: `Migration "${m.name}" reversed`,
        });
      const now = new Date();
      await this.col().updateOne(
        { id, status: "COMMITTED" },
        {
          $set: {
            status: "REVERSED",
            reversedAt: now,
            reversedById: user.id,
            updatedAt: now,
          },
        },
      );
      await this.audit.append(tx, {
        orgId: org.id,
        actorId: user.id,
        action: "data_migration.reversed",
        entityType: "data_migration",
        entityId: id,
        data: { entries: m.journalIds.length, opening: m.openingJournalId },
      });
    });
    return this.get(org, id);
  }

  /** The migration audit report (MIGR-019): files with their fingerprints, decisions, checks and what was posted. */
  async report(org: OrgContext, id: string) {
    const m = await this.load(id);
    const ctx = await this.context(org, m);
    const events = await this.prisma.auditEvent.findMany({
      where: { orgId: org.id, entityType: "data_migration", entityId: id },
      select: { action: true, actorId: true, createdAt: true },
      orderBy: { createdAt: "asc" },
    });
    const people = await this.prisma.user.findMany({
      where: {
        id: {
          in: [
            ...new Set(
              events.map((e) => e.actorId).filter((x): x is string => !!x),
            ),
          ],
        },
      },
      select: { id: true, name: true },
    });
    const nameOf = new Map(people.map((p) => [p.id, p.name]));
    const journals =
      m.journalIds.length || m.openingJournalId
        ? await this.prisma.journalEntry.findMany({
            where: {
              orgId: org.id,
              id: {
                in: [
                  ...m.journalIds,
                  ...(m.openingJournalId ? [m.openingJournalId] : []),
                ],
              },
            },
            select: {
              id: true,
              entryNumber: true,
              date: true,
              reference: true,
              totalDebit: true,
            },
          })
        : [];
    const scale = minorUnits(org.functionalCurrency);
    return {
      migration: this.summary(m),
      currency: org.functionalCurrency,
      files: m.files.map((f) => ({
        kind: f.kind,
        fileName: f.fileName,
        format: f.format,
        sha256: f.sha256,
        bytes: f.bytes,
        lines: f.lines.length,
        problems: f.issues.length,
        uploadedAt: f.uploadedAt.toISOString(),
      })),
      mapping: {
        accounts: ctx.accountRows.map((a) => ({
          source: a.key,
          account: ctx.chart.find((c) => c.id === a.accountId)
            ? `${ctx.chart.find((c) => c.id === a.accountId)!.code} ${ctx.chart.find((c) => c.id === a.accountId)!.name}`
            : null,
          how: a.how,
        })),
        taxes: ctx.taxRows.map((t) => ({
          source: t.code,
          taxRate: t.taxRateId
            ? (ctx.rates.find((r) => r.id === t.taxRateId)?.name ?? null)
            : t.mapped
              ? "No tax"
              : null,
        })),
        contacts: ctx.contactRows.map((c) => ({
          source: c.name,
          action: c.action,
          contact:
            ctx.contactList.find((x) => x.id === c.contactId)?.name ?? null,
        })),
      },
      checks:
        m.status === "DRAFT"
          ? {
              blocking: ctx.plan.blocking,
              warnings: ctx.plan.warnings,
              reconciliation: ctx.plan.reconciliation,
              duplicates: ctx.plan.duplicates,
            }
          : null,
      posted: journals
        .map((j) => ({
          entryNumber: j.entryNumber,
          date: fromDbDate(j.date),
          reference: j.reference,
          total: j.totalDebit.toFixed(scale),
        }))
        .sort((a, b) => (a.entryNumber ?? 0) - (b.entryNumber ?? 0)),
      history: events.map((e) => ({
        action: e.action,
        by: e.actorId ? (nameOf.get(e.actorId) ?? "A former member") : null,
        at: e.createdAt.toISOString(),
      })),
    };
  }

  async reportCsv(org: OrgContext, id: string) {
    const r = await this.report(org, id);
    const q = (v: unknown) => {
      const s = v === null || v === undefined ? "" : String(v);
      return /[",\n]/.test(s) || /^[=+\-@]/.test(s)
        ? `"${s.replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`
        : s;
    };
    const rows: unknown[][] = [
      ["Migration", r.migration.name],
      ["Source", r.migration.sourceLabel],
      ["Status", r.migration.status],
      [],
      ["File", "Kind", "Format", "SHA-256", "Lines", "Problems", "Uploaded"],
      ...r.files.map((f) => [
        f.fileName,
        f.kind,
        f.format,
        f.sha256,
        f.lines,
        f.problems,
        f.uploadedAt,
      ]),
      [],
      ["Source account", "Mapped to", "How"],
      ...r.mapping.accounts.map((a) => [a.source, a.account, a.how]),
      [],
      ["Source tax code", "Tax rate"],
      ...r.mapping.taxes.map((t) => [t.source, t.taxRate]),
      [],
      ["Name in source", "Action", "Contact"],
      ...r.mapping.contacts.map((c) => [c.source, c.action, c.contact]),
      [],
      ["Journal", "Date", "Reference", `Total (${r.currency})`],
      ...r.posted.map((p) => [
        p.entryNumber ? `JE-${p.entryNumber}` : "",
        p.date,
        p.reference,
        p.total,
      ]),
      [],
      ["Action", "By", "At"],
      ...r.history.map((h) => [h.action, h.by, h.at]),
    ];
    return rows.map((row) => row.map(q).join(",")).join("\n") + "\n";
  }
}
