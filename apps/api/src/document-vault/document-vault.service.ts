import { HttpStatus, Injectable, NotFoundException } from "@nestjs/common";
import { hasPermission } from "@talk2tax/security";
import {
  KIND_LABEL,
  REVIEW_THRESHOLD,
  VAULT_KINDS,
  checkGstin,
  checkPan,
  classifyDocument,
  compareVersions,
  datesIn,
  expiryState,
  extractClauses,
  extractFields,
  extractObligations,
  mergeExtraction,
  needsReview,
  searchDocuments,
  summariseDocument,
  type FieldKey,
  type StoredField,
} from "@talk2tax/tax-engine";
import { AttachmentsService } from "../attachments/attachments.service";
import { AuditService } from "../audit/audit.service";
import type { OrgContext } from "../auth/decorators";
import { todayIso } from "../common/dates";
import { DocumentStoreService } from "../common/document-store.service";
import { DomainError } from "../common/errors";
import { PrismaService } from "../common/prisma.service";
import { attachments } from "../db/collections/sales";
import {
  vaultDocuments,
  type VaultDocumentDoc,
} from "../db/collections/document-vault";
import { ReceiptReadingService } from "../receipt-reading/receipt-reading.service";

const ref = (n: number) => `VD-${String(n).padStart(3, "0")}`;
export type VaultKindName = (typeof VAULT_KINDS)[number];

export interface VaultUpdate {
  title?: string;
  kind?: VaultKindName;
  contactId?: string | null;
  tags?: string[];
}
export interface FieldDecision {
  action: "CONFIRM" | "CORRECT" | "REJECT";
  value?: string | null;
}

/**
 * The financial document vault (DOC-001 to DOC-027). Each document is filed with its file (kept
 * as an attachment, versions included); its text is read (the PDF's text layer, or OCR of a
 * photo), classified, and its identifiers, amounts, dates, clauses, obligations and expiry read
 * with a confidence. Low-confidence values wait for a person, and what a person confirmed is never
 * replaced by a later reading.
 */
@Injectable()
export class DocumentVaultService {
  constructor(
    private readonly store: DocumentStoreService,
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly files: AttachmentsService,
    private readonly reader: ReceiptReadingService,
  ) {}

  private payrollOk(org: OrgContext) {
    return hasPermission(org.role, "payroll.read");
  }

  private async load(org: OrgContext, id: string) {
    const d = await this.store.collection(vaultDocuments).findById(id);
    if (!d || (d.kind === "PAYROLL" && !this.payrollOk(org)))
      throw new NotFoundException({
        error: "NOT_FOUND",
        message: "Vault document not found",
      });
    return d;
  }

  private async log(
    org: OrgContext,
    actorId: string,
    action: string,
    d: Pick<VaultDocumentDoc, "id" | "number">,
    data: Record<string, unknown>,
  ) {
    await this.prisma.$transaction((tx) =>
      this.audit.append(tx, {
        orgId: org.id,
        actorId,
        action,
        entityType: "vault_document",
        entityId: d.id,
        data: { reference: ref(d.number), ...data },
      }),
    );
  }

  private analyse(text: string, fileName: string, dayFirst: boolean) {
    const kind = classifyDocument(text, fileName);
    return {
      kind,
      fields: extractFields(text, { dayFirst, today: todayIso() }),
      clauses: extractClauses(text),
      obligations: extractObligations(text, dayFirst),
      summary: summariseDocument(text),
    };
  }

  private async dayFirst(org: OrgContext) {
    const o = await this.prisma.organization.findUniqueOrThrow({
      where: { id: org.id },
      select: { countryCode: true },
    });
    return o.countryCode !== "US";
  }

  private view(d: VaultDocumentDoc, today = todayIso()) {
    const exp = expiryState(d.expiresOn, today);
    return {
      id: d.id,
      reference: ref(d.number),
      title: d.title,
      kind: d.kind,
      kindLabel: KIND_LABEL[d.kind as VaultKindName] ?? d.kind,
      kindConfidence: d.kindConfidence,
      kindConfirmed: d.kindConfirmed,
      kindNeedsReview: !d.kindConfirmed && d.kindConfidence < REVIEW_THRESHOLD,
      contactId: d.contactId,
      attachmentId: d.attachmentId,
      textSource: d.textSource,
      textProblem: d.textProblem,
      ocrConfidence: d.ocrConfidence,
      fields: d.fields.map((f) => ({
        ...f,
        needsReview: needsReview(f as StoredField),
      })),
      conflicts: d.conflicts,
      clauses: d.clauses,
      obligations: d.obligations,
      summary: d.summary,
      expiresOn: d.expiresOn,
      expiry: exp,
      tags: d.tags,
      reviewCount:
        d.fields.filter((f) => needsReview(f as StoredField)).length +
        d.conflicts.length +
        (!d.kindConfirmed && d.kindConfidence < REVIEW_THRESHOLD ? 1 : 0),
      createdAt: d.createdAt,
      updatedAt: d.updatedAt,
    };
  }

  /** The expiry a document carries: a confirmed expiry field wins; otherwise a confident reading. */
  private expiryOf(fields: StoredField[]): string | null {
    const f = fields.find(
      (x) => x.key === "expiryDate" && x.status !== "REJECTED",
    );
    if (!f) return null;
    return f.status === "CONFIRMED" ||
      f.status === "CORRECTED" ||
      !needsReview(f)
      ? f.value
      : null;
  }

  async list(
    org: OrgContext,
    q: { kind?: string; q?: string; review?: boolean; expiringDays?: number },
  ) {
    const filter: Record<string, unknown> = {};
    if (q.kind) filter.kind = q.kind;
    if (!this.payrollOk(org))
      filter.kind =
        q.kind === "PAYROLL" ? "__none__" : (q.kind ?? { $ne: "PAYROLL" });
    const docs = await this.store
      .collection(vaultDocuments)
      .find(filter, { sort: { createdAt: -1 }, limit: 500 });
    const today = todayIso();
    let rows = docs.map((d) => ({
      ...this.view(d, today),
      snippet: null as string | null,
      score: null as number | null,
    }));
    if (q.review) rows = rows.filter((r) => r.reviewCount > 0);
    if (q.expiringDays != null)
      rows = rows
        .filter(
          (r) =>
            r.expiry.daysLeft != null && r.expiry.daysLeft <= q.expiringDays!,
        )
        .sort((a, b) => (a.expiry.daysLeft ?? 0) - (b.expiry.daysLeft ?? 0));
    if (q.q?.trim()) {
      const byId = new Map(rows.map((r) => [r.id, r]));
      const found = searchDocuments(
        q.q,
        docs
          .filter((d) => byId.has(d.id))
          .map((d) => ({
            id: d.id,
            title: `${d.title} ${KIND_LABEL[d.kind as VaultKindName] ?? ""} ${d.tags.join(" ")}`,
            text: d.text,
          })),
      );
      rows = found.map((f) => ({
        ...byId.get(f.doc.id)!,
        snippet: f.snippet,
        score: f.score,
      }));
    }
    return {
      kinds: VAULT_KINDS.map((k) => ({ key: k, label: KIND_LABEL[k] })),
      documents: rows.map(
        ({ fields, clauses: _c, obligations: _o, summary: _s, ...r }) => ({
          ...r,
          fieldsCount: fields.length,
        }),
      ),
    };
  }

  async get(org: OrgContext, actor: { id: string }, id: string) {
    const d = await this.load(org, id);
    const files = await this.files.list(
      org,
      actor,
      "VAULT_DOCUMENT",
      id,
      false,
    );
    return { ...this.view(d), files };
  }

  async file(
    org: OrgContext,
    actor: { id: string },
    input: { fileName: string; title?: string | null; content: Buffer },
  ) {
    if (!input.content.length)
      throw new DomainError("EMPTY_FILE", "The file is empty");
    const number = await this.store.nextTenantSequence("vault_document");
    const now = new Date();
    const title =
      input.title?.trim() ||
      input.fileName
        .replace(/\.[a-z0-9]+$/i, "")
        .replace(/[_-]+/g, " ")
        .trim()
        .slice(0, 200) ||
      ref(number);
    const d = await this.store.collection(vaultDocuments).insertOne({
      number,
      title,
      kind: "OTHER",
      kindConfidence: 0,
      kindConfirmed: false,
      contactId: null,
      attachmentId: null,
      text: "",
      textSource: "NONE",
      textProblem: null,
      ocrConfidence: null,
      fields: [],
      conflicts: [],
      clauses: [],
      obligations: [],
      summary: [],
      expiresOn: null,
      tags: [],
      createdById: actor.id,
      createdAt: now,
      updatedAt: now,
    });
    let att: { id: string };
    try {
      att = await this.files.upload(org, actor, {
        entityType: "VAULT_DOCUMENT",
        entityId: d.id,
        fileName: input.fileName,
        content: input.content,
      });
    } catch (e) {
      // A refused file (type, size, virus scan) leaves no empty record behind.
      await this.store.collection(vaultDocuments).deleteOne({ id: d.id });
      throw e;
    }
    await this.read(org, d.id, att.id, input.content, input.fileName);
    const saved = await this.load(org, d.id);
    await this.log(org, actor.id, "vault_document.filed", saved, {
      title,
      kind: saved.kind,
      fileName: input.fileName,
    });
    return this.get(org, actor, d.id);
  }

  /** Reads a file's text and merges what it says into the record, keeping what people decided. */
  private async read(
    org: OrgContext,
    id: string,
    attachmentId: string,
    bytes: Buffer,
    fileName: string,
  ) {
    const d = await this.store.collection(vaultDocuments).findById(id);
    if (!d) return null;
    const t = await this.reader.textOf(bytes);
    const a = this.analyse(t.text, fileName, await this.dayFirst(org));
    const merged = mergeExtraction(
      d.fields as StoredField[],
      t.text.trim() ? a.fields : [],
    );
    const kind = d.kindConfirmed
      ? { kind: d.kind, confidence: d.kindConfidence }
      : a.kind;
    const set: Partial<VaultDocumentDoc> = {
      attachmentId,
      text: t.text,
      textSource: t.text.trim() ? t.source : "NONE",
      textProblem: t.problem,
      ocrConfidence: t.confidence,
      kind: kind.kind,
      kindConfidence: kind.confidence,
      fields: merged.fields,
      conflicts: merged.conflicts,
      clauses: a.clauses,
      obligations: a.obligations,
      summary: a.summary,
      expiresOn: this.expiryOf(merged.fields),
      updatedAt: new Date(),
    };
    // OCR text is less sure than a text layer: hold its values below the review threshold when the engine was unsure.
    if (t.source === "OCR" && t.confidence != null && t.confidence < 80)
      set.fields = merged.fields.map((f) =>
        f.status === "SUGGESTED"
          ? { ...f, confidence: Math.min(f.confidence, 0.6) }
          : f,
      );
    await this.store
      .collection(vaultDocuments)
      .updateOne({ id }, { $set: set });
    return { previousText: d.text, text: t.text };
  }

  async newVersion(
    org: OrgContext,
    actor: { id: string },
    id: string,
    input: { fileName: string; note: string; content: Buffer },
  ) {
    const d = await this.load(org, id);
    if (!d.attachmentId)
      throw new DomainError(
        "NO_FILE",
        "This document has no file to replace",
        HttpStatus.CONFLICT,
      );
    const att = await this.files.newVersion(org, actor, d.attachmentId, input);
    const r = await this.read(org, id, att.id, input.content, input.fileName);
    const after = await this.load(org, id);
    const diff = compareVersions(r?.previousText ?? "", r?.text ?? "");
    await this.log(org, actor.id, "vault_document.new_version", after, {
      fileName: input.fileName,
      note: input.note,
      added: diff.added,
      removed: diff.removed,
      conflicts: after.conflicts.length,
    });
    return {
      ...(await this.get(org, actor, id)),
      comparison: { added: diff.added, removed: diff.removed },
    };
  }

  /** Two versions of the document's file compared line by line (DOC-023). */
  async compare(
    org: OrgContext,
    actor: { id: string },
    id: string,
    fromId: string,
    toId: string,
  ) {
    await this.load(org, id);
    const own = await this.store
      .collection(attachments)
      .find({
        id: { $in: [fromId, toId] },
        entityType: "VAULT_DOCUMENT",
        entityId: id,
      });
    if (own.length !== (fromId === toId ? 1 : 2))
      throw new NotFoundException({
        error: "NOT_FOUND",
        message: "Those files are not versions of this document",
      });
    const [a, b] = await Promise.all([
      this.files.content(org, actor, fromId),
      this.files.content(org, actor, toId),
    ]);
    const [ta, tb] = await Promise.all([
      this.reader.textOf(Buffer.from(a.content)),
      this.reader.textOf(Buffer.from(b.content)),
    ]);
    return compareVersions(ta.text, tb.text);
  }

  private fieldIssues(key: string, value: string): string[] {
    if (key === "gstin") return checkGstin(value).issues;
    if (key === "pan") return checkPan(value).issues;
    if (["documentDate", "dueDate", "expiryDate"].includes(key))
      return /^\d{4}-\d{2}-\d{2}$/.test(value) && datesIn(value).length
        ? []
        : ["Enter the date as YYYY-MM-DD"];
    if (key === "totalAmount")
      return /^\d+(\.\d{1,4})?$/.test(value)
        ? []
        : ["Enter the amount as digits, like 59000.00"];
    if (key === "currency")
      return /^[A-Z]{3}$/.test(value)
        ? []
        : ["Enter a three-letter currency code"];
    return value.trim() ? [] : ["Enter a value"];
  }

  async decideField(
    org: OrgContext,
    actor: { id: string },
    id: string,
    key: FieldKey,
    input: FieldDecision,
  ) {
    const d = await this.load(org, id);
    const fields = [...(d.fields as StoredField[])];
    const i = fields.findIndex((f) => f.key === key);
    const value = input.value?.trim() ?? "";
    if (input.action === "CORRECT") {
      const issues = this.fieldIssues(key, value);
      if (issues.length)
        throw new DomainError(
          "INVALID_FIELD",
          issues.join("; "),
          HttpStatus.UNPROCESSABLE_ENTITY,
          { issues },
        );
    }
    if (i < 0 && input.action !== "CORRECT")
      throw new NotFoundException({
        error: "NOT_FOUND",
        message: "Nothing was read for that field",
      });
    const before = i >= 0 ? fields[i]!.value : null;
    const decided = { decidedById: actor.id, decidedAt: new Date() };
    const next =
      input.action === "CONFIRM"
        ? { ...fields[i]!, status: "CONFIRMED" as const, ...decided }
        : input.action === "REJECT"
          ? { ...fields[i]!, status: "REJECTED" as const, ...decided }
          : {
              key,
              value,
              confidence: 1,
              source: "Entered by a person",
              issues: [],
              status: "CORRECTED" as const,
              ...decided,
            };
    if (i >= 0) fields[i] = next as StoredField;
    else fields.push(next as StoredField);
    const conflicts = d.conflicts.filter((c) => c.key !== key);
    await this.store
      .collection(vaultDocuments)
      .updateOne(
        { id },
        {
          $set: {
            fields,
            conflicts,
            expiresOn: this.expiryOf(fields),
            updatedAt: new Date(),
          },
        },
      );
    await this.log(
      org,
      actor.id,
      `vault_document.field_${({ CONFIRM: "confirmed", CORRECT: "corrected", REJECT: "rejected" } as const)[input.action]}`,
      d,
      { key, before, after: input.action === "REJECT" ? null : next.value },
    );
    return this.get(org, actor, id);
  }

  async update(
    org: OrgContext,
    actor: { id: string },
    id: string,
    input: VaultUpdate,
  ) {
    const d = await this.load(org, id);
    if (input.kind === "PAYROLL" && !this.payrollOk(org))
      throw new DomainError(
        "FORBIDDEN",
        "Filing payroll documents needs payroll read",
        HttpStatus.FORBIDDEN,
      );
    if (input.contactId) {
      const c = await this.prisma.contact.findFirst({
        where: { id: input.contactId, orgId: org.id },
      });
      if (!c)
        throw new DomainError(
          "INVALID_CONTACT",
          "Choose a contact of this organisation",
        );
    }
    const set: Partial<VaultDocumentDoc> = { updatedAt: new Date() };
    if (input.title !== undefined) set.title = input.title.trim() || d.title;
    if (input.kind)
      Object.assign(set, {
        kind: input.kind,
        kindConfirmed: true,
        kindConfidence: 1,
      });
    if (input.contactId !== undefined) set.contactId = input.contactId;
    if (input.tags)
      set.tags = [
        ...new Set(input.tags.map((t) => t.trim()).filter(Boolean)),
      ].slice(0, 10);
    await this.store
      .collection(vaultDocuments)
      .updateOne({ id }, { $set: set });
    await this.log(org, actor.id, "vault_document.updated", d, {
      changed: Object.keys(set).filter((k) => k !== "updatedAt"),
      kind: input.kind ?? null,
    });
    return this.get(org, actor, id);
  }
}
