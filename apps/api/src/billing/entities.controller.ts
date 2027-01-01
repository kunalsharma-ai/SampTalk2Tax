import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
} from "@nestjs/common";
import { ApiBearerAuth, ApiBody, ApiTags } from "@nestjs/swagger";
import { z } from "zod";
import {
  AllowWhenReadOnly,
  AuthUser,
  CurrentOrg,
  CurrentUser,
  OrgContext,
  RequirePermission,
  RequirePlatform,
} from "../auth/decorators";
import { openApi, ZodPipe } from "../common/zod";
import { EntitiesService } from "./entities.service";

const Price = z
  .object({ monthly: z.string().max(14), annual: z.string().max(14) })
  .strict();
const PricingBody = z
  .object({
    prices: z.object({ INR: Price, USD: Price }).strict(),
    isActive: z.boolean(),
    maxEntities: z.number().int(),
  })
  .strict();
const AddBody = z.object({ orgId: z.string().uuid() }).strict();

/**
 * Multi-entity add-ons (SUBS-021) on the organisation's subscription. Reading needs org.read;
 * adding and taking off need org.manage and, for adding, ownership of both organisations. Works
 * while the books are read-only, like the rest of the subscription.
 */
@ApiTags("subscription")
@ApiBearerAuth()
@Controller("v1/orgs/:orgId/subscription")
export class EntitiesController {
  constructor(private readonly entities: EntitiesService) {}

  @Get("entities")
  @RequirePermission("org.read")
  list(@CurrentOrg() org: OrgContext, @CurrentUser() user: AuthUser) {
    return this.entities.forOrg(org, user);
  }

  @Post("entities")
  @HttpCode(200)
  @RequirePermission("org.manage")
  @AllowWhenReadOnly()
  @ApiBody({ schema: openApi(AddBody) })
  add(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(AddBody)) body: z.infer<typeof AddBody>,
  ) {
    return this.entities.add(org, user, body.orgId);
  }

  @Delete("entities/:entityOrgId")
  @RequirePermission("org.manage")
  @AllowWhenReadOnly()
  remove(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("entityOrgId", ParseUUIDPipe) entityOrgId: string,
  ) {
    return this.entities.remove(org, user, entityOrgId, "REMOVED");
  }

  /** The covered organisation leaves the subscription that pays for it. */
  @Delete("covered-by")
  @RequirePermission("org.manage")
  @AllowWhenReadOnly()
  leave(@CurrentOrg() org: OrgContext, @CurrentUser() user: AuthUser) {
    return this.entities.remove(org, user, org.id, "LEFT");
  }
}

/** The price of an extra entity, set by Talk2Tax. */
@ApiTags("platform")
@ApiBearerAuth()
@Controller("v1/admin/entity-add-on")
export class EntityPricingController {
  constructor(private readonly entities: EntitiesService) {}

  @Get()
  @RequirePlatform("platform.read")
  get() {
    return this.entities.pricing();
  }

  @Put()
  @RequirePlatform("platform.manage")
  @ApiBody({ schema: openApi(PricingBody) })
  save(
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(PricingBody)) body: z.infer<typeof PricingBody>,
  ) {
    return this.entities.savePricing(user, body);
  }
}
