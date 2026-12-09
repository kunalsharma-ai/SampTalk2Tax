import { HttpStatus, Injectable } from '@nestjs/common';
import { moduleChoiceIssues, modulesFor, suggestHiddenModules, type BusinessSize, type Industry } from '@talk2tax/accounting-engine';
import { hasPermission } from '@talk2tax/security';
import { AuditService } from '../audit/audit.service';
import type { AuthUser, OrgContext } from '../auth/decorators';
import { DocumentStoreService } from '../common/document-store.service';
import { DomainError } from '../common/errors';
import { PrismaService } from '../common/prisma.service';
import { runInOrg } from '../common/tenant-context';
import { moduleSettings } from '../db/collections/module-settings';
import { orgSetup } from '../db/collections/org-setup';
import { organizations } from '../db/collections/tenancy';

/**
 * Modules an organisation uses (NAV-048): which parts of the menu it shows. Owners and admins
 * turn optional modules off; the books, reports and governance are always on. Hiding a module
 * changes the menu only: its records, permissions and pages stay as they were.
 */
@Injectable()
export class ModulesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly store: DocumentStoreService,
    private readonly audit: AuditService,
  ) {}

  private async country(orgId: string) {
    return (await this.store.collection(organizations).findById(orgId))?.countryCode ?? 'IN';
  }

  async get(org: OrgContext) {
    const [countryCode, doc, setup] = await Promise.all([
      this.country(org.id),
      runInOrg(org.id, () => this.store.collection(moduleSettings).findOne({})),
      runInOrg(org.id, () => this.store.collection(orgSetup).findOne({})),
    ]);
    const offered = modulesFor(countryCode);
    // A module no longer offered here (say, after a country change) is simply not listed.
    const hidden = (doc?.hidden ?? []).filter((k) => offered.some((m) => m.key === k && !m.required));
    const profile = { industry: (setup?.industry ?? null) as Industry | null, size: (setup?.size ?? null) as BusinessSize | null };
    return {
      countryCode,
      canManage: hasPermission(org.role, 'org.manage'),
      modules: offered.map((m) => ({ key: m.key, label: m.label, description: m.description, required: m.required, on: !hidden.includes(m.key) })),
      hidden,
      suggestions: suggestHiddenModules(profile, countryCode).filter((s) => !hidden.includes(s.key)),
      profileSet: !!(profile.industry && profile.size),
      updatedAt: doc?.updatedAt.toISOString() ?? null,
    };
  }

  async save(org: OrgContext, user: AuthUser, hidden: string[]) {
    const countryCode = await this.country(org.id);
    const issues = moduleChoiceIssues(hidden, countryCode);
    if (issues.length) throw new DomainError('VALIDATION_FAILED', issues[0]!, HttpStatus.UNPROCESSABLE_ENTITY, { issues });
    const order = modulesFor(countryCode).map((m) => m.key);
    const sorted = [...hidden].sort((a, b) => order.indexOf(a) - order.indexOf(b));
    const before = await runInOrg(org.id, () => this.store.collection(moduleSettings).findOne({}));
    const was = before?.hidden ?? [];
    if (was.length === sorted.length && was.every((k, i) => k === sorted[i])) return this.get(org);
    const now = new Date();
    await runInOrg(org.id, () =>
      this.store.collection(moduleSettings).updateOne({}, { $set: { hidden: sorted, updatedById: user.id, updatedAt: now }, $setOnInsert: { createdAt: now } }, { upsert: true }),
    );
    await this.prisma.$transaction((tx) =>
      this.audit.append(tx, {
        orgId: org.id,
        actorId: user.id,
        action: 'org.modules_changed',
        entityType: 'organization',
        entityId: org.id,
        data: { turnedOff: sorted.filter((k) => !was.includes(k)), turnedOn: was.filter((k) => !sorted.includes(k)), hidden: sorted },
      }),
    );
    return this.get(org);
  }
}
