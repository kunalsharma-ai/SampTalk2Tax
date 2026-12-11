import { HttpStatus, Injectable } from "@nestjs/common";
import {
  configurationStatus,
  hiddenAfter,
  INDUSTRIES,
  industryConfiguration,
  type BusinessSize,
  type CostingMethod,
  type Industry,
} from "@talk2tax/accounting-engine";
import { hasPermission } from "@talk2tax/security";
import { ChartService } from "../accounts/chart.service";
import { AuditService } from "../audit/audit.service";
import type { AuthUser, OrgContext } from "../auth/decorators";
import { DocumentStoreService } from "../common/document-store.service";
import { DomainError } from "../common/errors";
import { PrismaService } from "../common/prisma.service";
import { runInOrg } from "../common/tenant-context";
import { inventorySettings } from "../db/collections/inventory-settings";
import { moduleSettings } from "../db/collections/module-settings";
import { orgSetup } from "../db/collections/org-setup";
import { organizations } from "../db/collections/tenancy";
import { ModulesService } from "../modules/modules.service";

export const CONFIGURATION_PARTS = ["costing", "accounts", "modules"] as const;
export type ConfigurationPart = (typeof CONFIGURATION_PARTS)[number];

/**
 * Industry configuration (INV-021; engine industry-configuration.ts): the starting configuration
 * for the organisation's industry (from its setup profile, or one chosen to compare), where the
 * organisation stands against it, and applying it part by part: the default costing method for
 * new stock items, the industry's accounts, and the menu modules. Owners and admins apply it.
 */
@Injectable()
export class IndustryConfigurationService {
  constructor(
    private readonly store: DocumentStoreService,
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly chart: ChartService,
    private readonly modules: ModulesService,
  ) {}

  private async context(orgId: string, chosen?: string | null) {
    const [org, setup, settings, mods] = await Promise.all([
      this.store.collection(organizations).findById(orgId),
      runInOrg(orgId, () => this.store.collection(orgSetup).findOne({})),
      runInOrg(orgId, () =>
        this.store.collection(inventorySettings).findOne({}),
      ),
      runInOrg(orgId, () => this.store.collection(moduleSettings).findOne({})),
    ]);
    const fromSetup = (setup?.industry ?? null) as Industry | null;
    const industry = (chosen ?? fromSetup ?? null) as Industry | null;
    if (industry && !INDUSTRIES.some((i) => i.key === industry))
      throw new DomainError(
        "UNKNOWN_INDUSTRY",
        "Choose one of the listed industries",
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    return {
      countryCode: org?.countryCode ?? "IN",
      fromSetup,
      industry,
      size: (setup?.size ?? null) as BusinessSize | null,
      settings,
      hidden: mods?.hidden ?? [],
    };
  }

  async get(org: OrgContext, chosen?: string | null) {
    const c = await this.context(org.id, chosen);
    const base = {
      industries: INDUSTRIES.map((i) => ({ key: i.key, label: i.label })),
      fromSetup: c.fromSetup,
      industry: c.industry,
      size: c.size,
      defaultCosting: (c.settings?.defaultCostingMethod ??
        "AVERAGE") as CostingMethod,
      configuredFor: c.settings?.industry ?? null,
      canManage: hasPermission(org.role, "org.manage"),
    };
    if (!c.industry) return { ...base, configuration: null, status: null };
    const config = industryConfiguration(c.industry, c.countryCode, c.size);
    const codes = config.accounts.map((a) => a.code);
    const have = await this.chart.find(org.id, { code: { $in: codes } });
    const status = configurationStatus(config, {
      accounts: new Map(
        have.map((a) => [a.code, { name: a.name, type: a.type }]),
      ),
      hidden: c.hidden,
      defaultCosting: base.defaultCosting,
    });
    return { ...base, configuration: config, status };
  }

  async apply(
    org: OrgContext,
    user: AuthUser,
    input: { industry: string; parts: ConfigurationPart[] },
  ) {
    const c = await this.context(org.id, input.industry);
    const config = industryConfiguration(c.industry!, c.countryCode, c.size);
    const parts = [...new Set(input.parts)];
    const done: Record<string, unknown> = {};
    const skipped: string[] = [];
    let varianceAccountId: string | null = null;
    if (
      parts.includes("accounts") ||
      (parts.includes("costing") && config.varianceAccountCode)
    ) {
      const wanted = parts.includes("accounts")
        ? config.accounts
        : config.accounts.filter((a) => a.code === config.varianceAccountCode);
      const added: string[] = [];
      await this.prisma.$transaction(async (tx) => {
        for (const a of wanted) {
          const existing = await this.chart.byCode(org.id, a.code);
          if (
            existing &&
            (existing.name !== a.name || existing.type !== a.type)
          ) {
            skipped.push(
              `${a.code} is already used by "${existing.name}"; ${a.name} was not added`,
            );
            continue;
          }
          const id = existing
            ? existing.id
            : await this.chart.create(
                tx,
                org.id,
                user.id,
                {
                  code: a.code,
                  name: a.name,
                  type: a.type,
                  subtype: a.subtype,
                  description: a.why,
                },
                `industry configuration (${c.industry})`,
              );
          if (!existing) added.push(a.code);
          if (a.code === config.varianceAccountCode) varianceAccountId = id;
        }
      });
      if (parts.includes("accounts")) done.accountsAdded = added;
    }
    if (parts.includes("costing")) {
      if (config.costing === "STANDARD" && !varianceAccountId)
        skipped.push(
          "Standard costing needs a variance account; choose one when you add each item",
        );
      const now = new Date();
      await runInOrg(org.id, () =>
        this.store.collection(inventorySettings).updateOne(
          {},
          {
            $set: {
              defaultCostingMethod: config.costing,
              defaultVarianceAccountId: varianceAccountId,
              industry: c.industry,
              updatedById: user.id,
              updatedAt: now,
            },
            $setOnInsert: { createdAt: now },
          },
          { upsert: true },
        ),
      );
      done.defaultCosting = config.costing;
    }
    if (parts.includes("modules")) {
      const hidden = hiddenAfter(config, c.hidden);
      await this.modules.save(org, user, hidden);
      done.hidden = hidden;
    }
    await this.prisma.$transaction((tx) =>
      this.audit.append(tx, {
        orgId: org.id,
        actorId: user.id,
        action: "org.industry_configuration_applied",
        entityType: "organization",
        entityId: org.id,
        data: { industry: c.industry, parts, ...done, skipped },
      }),
    );
    return {
      ...(await this.get(org, input.industry)),
      applied: parts,
      skipped,
    };
  }

  /** The defaults new stock items take (INV-021). */
  async inventoryDefaults(orgId: string) {
    const s = await runInOrg(orgId, () =>
      this.store.collection(inventorySettings).findOne({}),
    );
    return {
      costingMethod: (s?.defaultCostingMethod ?? "AVERAGE") as CostingMethod,
      varianceAccountId: s?.defaultVarianceAccountId ?? null,
    };
  }
}
