import { HttpStatus, Injectable, NotFoundException } from "@nestjs/common";
import {
  BILLING_CURRENCIES,
  BillingCurrency,
  BillingInterval,
  coveredSubscription,
  coverageRefusal,
  dec,
  DEFAULT_MAX_ENTITIES,
  entityLines,
  entityPriceProblems,
  type EntityPrices,
} from "@talk2tax/accounting-engine";
import { randomUUID } from "node:crypto";
import { AuditService } from "../audit/audit.service";
import type { AuthUser, OrgContext } from "../auth/decorators";
import { DocumentStoreService } from "../common/document-store.service";
import { DomainError } from "../common/errors";
import { PrismaService, Tx, withSystemAccess } from "../common/prisma.service";
import { runAsSystem, runInOrg } from "../common/tenant-context";
import {
  entityCoverage,
  entityPricing,
  type EntityCoverageDoc,
} from "../db/collections/entity-coverage";
import { memberships, organizations } from "../db/collections/tenancy";
import { BillingService } from "./billing.service";
import { contractInForce } from "./contract-terms";
import { coverOf } from "./entity-cover";

/**
 * Multi-entity add-ons (SUBS-021). Talk2Tax prices an extra entity; an owner of two
 * organisations puts one on the other's paid subscription. The covered organisation's own
 * subscription then mirrors the paying one (plan, add-on modules, status and period), so every
 * check of plan, modules, limits and access treats it the same, and it is charged one line on the
 * paying organisation's renewal invoices. Taking it off leaves it running to the end of the period
 * already paid for, after which it needs a plan of its own.
 */
@Injectable()
export class EntitiesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly store: DocumentStoreService,
    private readonly audit: AuditService,
    private readonly billing: BillingService,
  ) {}

  private system<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(async (tx) =>
      withSystemAccess(tx, () => fn(tx)),
    );
  }

  private pricingDoc() {
    return this.store.collection(entityPricing).findOne({ key: "ENTITY" });
  }

  private async names(ids: string[]) {
    const rows = ids.length
      ? await this.store.collection(organizations).find({ id: { $in: ids } })
      : [];
    return new Map(rows.map((o) => [o.id, o.name]));
  }

  // ------------------------------------------------------------------ platform

  async pricing() {
    const p = await this.pricingDoc();
    const covered = await runAsSystem(() =>
      this.store.collection(entityCoverage).count({}),
    );
    return {
      prices: p?.prices ?? null,
      isActive: p?.isActive ?? false,
      maxEntities: p?.maxEntities ?? DEFAULT_MAX_ENTITIES,
      covered,
    };
  }

  async savePricing(
    actor: AuthUser,
    input: { prices: EntityPrices; isActive: boolean; maxEntities: number },
  ) {
    const problems = entityPriceProblems(input.prices, input.maxEntities);
    if (problems.length)
      throw new DomainError(
        "ENTITY_PRICE_INVALID",
        problems.join("; "),
        HttpStatus.UNPROCESSABLE_ENTITY,
        { problems },
      );
    const prices = Object.fromEntries(
      BILLING_CURRENCIES.map((c) => [
        c,
        { monthly: input.prices[c].monthly, annual: input.prices[c].annual },
      ]),
    );
    const before = await this.pricingDoc();
    const now = new Date();
    await this.system(async (tx) => {
      await this.store
        .collection(entityPricing)
        .updateOne(
          { key: "ENTITY" },
          {
            $set: {
              prices,
              isActive: input.isActive,
              maxEntities: input.maxEntities,
              updatedById: actor.id,
              updatedAt: now,
            },
            $setOnInsert: { createdAt: now },
          },
          { upsert: true },
        );
      await this.audit.append(tx, {
        orgId: null,
        actorId: actor.id,
        action: "platform.entity_add_on_saved",
        entityType: "add_on",
        entityId: "ENTITY",
        data: {
          prices,
          isActive: input.isActive,
          maxEntities: input.maxEntities,
          before: before
            ? {
                prices: before.prices,
                isActive: before.isActive,
                maxEntities: before.maxEntities,
              }
            : null,
        },
      });
    });
    return this.pricing();
  }

  // ------------------------------------------------------------------ organisation

  private async isOwner(orgId: string, userId: string) {
    const m = await runInOrg(orgId, () =>
      this.store.collection(memberships).findOne({ userId }),
    );
    return m?.role === "OWNER";
  }

  private async facts(
    tx: Tx,
    parentOrgId: string,
    childOrgId: string,
    userId: string,
    parentRole: string,
  ) {
    const [ps, cs] = [
      await tx.subscription.findUnique({ where: { orgId: parentOrgId } }),
      await tx.subscription.findUnique({ where: { orgId: childOrgId } }),
    ];
    if (!ps || !cs)
      throw new NotFoundException({
        error: "NOT_FOUND",
        message: "Organisation not found",
      });
    const coverage = this.store.collection(entityCoverage);
    const offer = await this.pricingDoc();
    return {
      ps,
      cs,
      facts: {
        parent: {
          orgId: parentOrgId,
          status: ps.status,
          underContract: !!(await contractInForce(tx, ps)),
          coveredBy:
            (await coverage.findOne({ orgId: parentOrgId }))?.parentOrgId ??
            null,
          covering: await coverage.count({ parentOrgId }),
        },
        child: {
          orgId: childOrgId,
          status: cs.status,
          paidUntil: cs.currentPeriodEnd,
          contract: !!(await contractInForce(tx, cs)),
          coveredBy:
            (await coverage.findOne({ orgId: childOrgId }))?.parentOrgId ??
            null,
          covering: await coverage.count({ parentOrgId: childOrgId }),
        },
        offer: offer
          ? { isActive: offer.isActive, maxEntities: offer.maxEntities }
          : null,
        ownsBoth:
          parentRole === "OWNER" && (await this.isOwner(childOrgId, userId)),
        now: new Date(),
      },
    };
  }

  /** The entities on this organisation's subscription, what they cost, and which others could be added. */
  async forOrg(org: OrgContext, user: AuthUser) {
    const s = await this.prisma.subscription.findUnique({
      where: { orgId: org.id },
    });
    if (!s)
      throw new NotFoundException({
        error: "NOT_FOUND",
        message: "This organisation has no subscription",
      });
    const currency = s.currency as BillingCurrency;
    const interval = (s.billingInterval ?? "MONTHLY") as BillingInterval;
    const p = await this.pricingDoc();
    const cover = await coverOf(this.store, org.id);
    const rows = await runAsSystem(() =>
      this.store
        .collection(entityCoverage)
        .find({ parentOrgId: org.id }, { sort: { createdAt: 1 } }),
    );
    // Organisations this person owns that are not this one: each with whether it could be added.
    const owned =
      org.role === "OWNER"
        ? await runAsSystem(() =>
            this.store
              .collection(memberships)
              .find({ userId: user.id, role: "OWNER" }),
          )
        : [];
    const candidateIds = owned
      .map((m) => m.orgId)
      .filter((id) => id !== org.id && !rows.some((r) => r.orgId === id));
    const names = await this.names([
      ...rows.map((r) => r.orgId),
      ...candidateIds,
      ...(cover ? [cover.parentOrgId] : []),
    ]);
    const users = rows.length
      ? await this.prisma.user.findMany({
          where: { id: { in: [...new Set(rows.map((r) => r.addedById))] } },
          select: { id: true, name: true },
        })
      : [];
    const who = new Map(users.map((u) => [u.id, u.name]));
    const lines = p?.prices[currency]
      ? entityLines(
          rows.map((r) => ({
            orgId: r.orgId,
            name: names.get(r.orgId) ?? "Organisation",
          })),
          p.prices as EntityPrices,
          currency,
          interval,
        )
      : [];
    const candidates = cover
      ? []
      : await this.prisma.$transaction(async (tx) =>
          withSystemAccess(tx, async () => {
            const out: {
              orgId: string;
              name: string;
              refusal: string | null;
            }[] = [];
            for (const id of candidateIds.filter((i) => names.has(i))) {
              const { facts } = await this.facts(
                tx,
                org.id,
                id,
                user.id,
                org.role,
              );
              out.push({
                orgId: id,
                name: names.get(id)!,
                refusal: coverageRefusal(facts)?.message ?? null,
              });
            }
            return out;
          }),
        );
    return {
      offer:
        p && p.isActive && p.prices[currency]
          ? {
              currency,
              monthly: p.prices[currency].monthly,
              annual: p.prices[currency].annual,
              maxEntities: p.maxEntities,
            }
          : null,
      coveredBy: cover
        ? {
            orgId: cover.parentOrgId,
            name: names.get(cover.parentOrgId) ?? "Organisation",
            since: cover.createdAt.toISOString(),
          }
        : null,
      entities: rows.map((r, i) => ({
        orgId: r.orgId,
        name: names.get(r.orgId) ?? "Organisation",
        since: r.createdAt.toISOString(),
        addedBy: who.get(r.addedById) ?? "Former member",
        price: lines[i]?.price ?? null,
      })),
      interval,
      renewalTotal: lines
        .reduce((t, l) => t.plus(l.price), dec("0"))
        .toFixed(2),
      candidates,
      canManage: org.role === "OWNER",
    };
  }

  /** Puts another organisation the same person owns on this organisation's subscription. */
  async add(org: OrgContext, user: AuthUser, childOrgId: string) {
    await this.system(async (tx) => {
      const { ps, facts } = await this.facts(
        tx,
        org.id,
        childOrgId,
        user.id,
        org.role,
      );
      const refusal = coverageRefusal(facts);
      if (refusal)
        throw new DomainError(
          refusal.code,
          refusal.message,
          refusal.code === "NOT_OWNER_OF_BOTH"
            ? HttpStatus.FORBIDDEN
            : HttpStatus.CONFLICT,
        );
      const names = await this.names([org.id, childOrgId]);
      await this.store
        .collection(entityCoverage)
        .insertOne({
          id: randomUUID(),
          parentOrgId: org.id,
          orgId: childOrgId,
          addedById: user.id,
          createdAt: new Date(),
        } as EntityCoverageDoc);
      await tx.subscription.update({
        where: { orgId: childOrgId },
        data: coveredSubscription(
          ps,
          names.get(org.id) ?? "another organisation",
        ),
      });
      await this.billing.event(tx, org.id, user.id, "ENTITY_ADDED", {
        orgId: childOrgId,
        name: names.get(childOrgId),
      });
      await this.billing.event(tx, childOrgId, user.id, "COVERED", {
        by: org.id,
        name: names.get(org.id),
      });
      await this.audit.append(tx, {
        orgId: org.id,
        actorId: user.id,
        action: "subscription.entity_added",
        entityType: "subscription",
        entityId: org.id,
        data: { orgId: childOrgId },
      });
      await this.audit.append(tx, {
        orgId: childOrgId,
        actorId: user.id,
        action: "subscription.covered",
        entityType: "subscription",
        entityId: childOrgId,
        data: { by: org.id },
      });
    });
    return this.forOrg(org, user);
  }

  /** Takes an organisation off the subscription paying for it: from the paying side, or the covered side leaving. */
  async remove(
    org: OrgContext,
    user: AuthUser,
    childOrgId: string,
    reason: "REMOVED" | "LEFT",
  ) {
    await this.system(async (tx) => {
      const cover = await this.store
        .collection(entityCoverage)
        .findOne({ orgId: childOrgId });
      const parentOrgId = reason === "LEFT" ? cover?.parentOrgId : org.id;
      if (!cover || cover.parentOrgId !== parentOrgId)
        throw new NotFoundException({
          error: "NOT_FOUND",
          message:
            reason === "LEFT"
              ? "This organisation is not on another’s subscription"
              : "That organisation is not on this subscription",
        });
      const names = await this.names([cover.parentOrgId, childOrgId]);
      await this.store
        .collection(entityCoverage)
        .deleteOne({ orgId: childOrgId });
      const cs = await tx.subscription.findUniqueOrThrow({
        where: { orgId: childOrgId },
      });
      // It runs to the end of the period already paid for, then needs a plan of its own.
      const now = new Date();
      const paidUntil =
        cs.currentPeriodEnd && cs.currentPeriodStart
          ? {
              currentPeriodStart: cs.currentPeriodStart,
              currentPeriodEnd: cs.currentPeriodEnd,
            }
          : {
              currentPeriodStart: new Date(now.getTime() - 1000),
              currentPeriodEnd: now,
            }; // covered by a complimentary plan: no period to run on
      await tx.subscription.update({
        where: { orgId: childOrgId },
        data: {
          status: "CANCELLED",
          billingInterval: cs.billingInterval ?? "MONTHLY",
          price: cs.price ?? "0.00",
          ...paidUntil,
          paymentReference:
            `Was covered by ${names.get(cover.parentOrgId) ?? "another organisation"}`.slice(
              0,
              200,
            ),
        },
      });
      await this.billing.event(
        tx,
        cover.parentOrgId,
        user.id,
        "ENTITY_REMOVED",
        { orgId: childOrgId, name: names.get(childOrgId), by: reason },
      );
      await this.billing.event(tx, childOrgId, user.id, "COVER_ENDED", {
        by: cover.parentOrgId,
        name: names.get(cover.parentOrgId),
        runsUntil: paidUntil.currentPeriodEnd.toISOString(),
      });
      await this.audit.append(tx, {
        orgId: cover.parentOrgId,
        actorId: user.id,
        action: "subscription.entity_removed",
        entityType: "subscription",
        entityId: cover.parentOrgId,
        data: { orgId: childOrgId, reason },
      });
      await this.audit.append(tx, {
        orgId: childOrgId,
        actorId: user.id,
        action: "subscription.cover_ended",
        entityType: "subscription",
        entityId: childOrgId,
        data: { by: cover.parentOrgId, reason },
      });
    });
    return this.forOrg(org, user);
  }

  // ------------------------------------------------------------------ billing hooks

  /** After the paying organisation's subscription changes, the entities it covers follow it. */
  async syncChildrenInTx(tx: Tx, parentOrgId: string) {
    const rows = await runAsSystem(() =>
      this.store.collection(entityCoverage).find({ parentOrgId }),
    );
    if (!rows.length) return;
    const ps = await tx.subscription.findUniqueOrThrow({
      where: { orgId: parentOrgId },
    });
    const name =
      (await this.names([parentOrgId])).get(parentOrgId) ??
      "another organisation";
    for (const r of rows)
      await tx.subscription.update({
        where: { orgId: r.orgId },
        data: coveredSubscription(ps, name),
      });
  }

  /** Whether another organisation's subscription pays for this one (its own renewals are not issued). */
  async isCovered(orgId: string) {
    return !!(await coverOf(this.store, orgId));
  }

  /** Refuses starting a plan or contract of its own while another organisation's subscription covers this one. */
  async refuseIfCovered(orgId: string) {
    const c = await coverOf(this.store, orgId);
    if (!c) return;
    const name =
      (await this.names([c.parentOrgId])).get(c.parentOrgId) ??
      "another organisation";
    throw new DomainError(
      "COVERED_BY_ANOTHER",
      `This organisation is on ${name}’s subscription. An owner takes it off there (or leaves here) before choosing a plan of its own.`,
      HttpStatus.CONFLICT,
      { by: c.parentOrgId },
    );
  }

  /** An enterprise contract sets its own price: refused for an organisation on another's subscription or paying for entities. */
  async refuseForContract(orgId: string) {
    await this.refuseIfCovered(orgId);
    const covering = await runAsSystem(() =>
      this.store.collection(entityCoverage).count({ parentOrgId: orgId }),
    );
    if (covering)
      throw new DomainError(
        "COVERS_ENTITIES",
        `This organisation's subscription covers ${covering} other organisation${covering === 1 ? "" : "s"}; take them off, or put them in the contract's terms, first`,
        HttpStatus.CONFLICT,
        { covering },
      );
  }

  /** The renewal invoice's lines for the entities covered, at the extra-entity price. */
  async renewalLines(
    parentOrgId: string,
    currency: BillingCurrency,
    interval: BillingInterval,
  ) {
    const rows = await runAsSystem(() =>
      this.store
        .collection(entityCoverage)
        .find({ parentOrgId }, { sort: { createdAt: 1 } }),
    );
    if (!rows.length) return [];
    const p = await this.pricingDoc();
    if (!p?.prices[currency])
      throw new DomainError(
        "ENTITY_PRICE_MISSING",
        `Extra entities have no ${currency} price`,
        HttpStatus.CONFLICT,
      );
    const names = await this.names(rows.map((r) => r.orgId));
    return entityLines(
      rows.map((r) => ({
        orgId: r.orgId,
        name: names.get(r.orgId) ?? "Organisation",
      })),
      p.prices as EntityPrices,
      currency,
      interval,
    );
  }
}
