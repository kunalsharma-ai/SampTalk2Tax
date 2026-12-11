import { Body, Controller, Get, HttpCode, Post, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiBody, ApiTags } from "@nestjs/swagger";
import { z } from "zod";
import {
  AuthUser,
  CurrentOrg,
  CurrentUser,
  OrgContext,
  RequirePermission,
} from "../auth/decorators";
import { openApi, ZodPipe } from "../common/zod";
import {
  CONFIGURATION_PARTS,
  IndustryConfigurationService,
} from "./industry-configuration.service";

const Query_ = z
  .object({ industry: z.string().trim().max(40).optional() })
  .strict();
const ApplyBody = z
  .object({
    industry: z.string().trim().min(1, "Choose the industry").max(40),
    parts: z
      .array(
        z.enum(CONFIGURATION_PARTS, {
          message: "Choose costing, accounts or modules",
        }),
      )
      .min(1, "Choose what to apply")
      .max(3),
  })
  .strict();

/** Industry configuration (INV-021): a starting configuration that fits the industry. */
@ApiTags("industry-configuration")
@ApiBearerAuth()
@Controller("v1/orgs/:orgId/industry-configuration")
export class IndustryConfigurationController {
  constructor(private readonly service: IndustryConfigurationService) {}

  /** The configuration for the organisation's industry (or ?industry= to compare) and where it stands. */
  @Get()
  @RequirePermission("org.read")
  get(
    @CurrentOrg() org: OrgContext,
    @Query(new ZodPipe(Query_)) q: z.infer<typeof Query_>,
  ) {
    return this.service.get(org, q.industry ?? null);
  }

  /** Applies the chosen parts: default costing, the industry's accounts, the menu modules. */
  @Post("apply")
  @HttpCode(200)
  @RequirePermission("org.manage")
  @ApiBody({ schema: openApi(ApplyBody) })
  apply(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(ApplyBody)) b: z.infer<typeof ApplyBody>,
  ) {
    return this.service.apply(org, user, b);
  }
}
