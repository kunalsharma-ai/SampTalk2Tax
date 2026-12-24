import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
} from "@nestjs/common";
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
import { RevenueIntelligenceService } from "./revenue-intelligence.service";

const ReportQuery = z
  .object({
    targetMargin: z
      .string()
      .regex(/^\d{1,2}(\.\d{1,2})?$/, "A target margin between 0 and 99")
      .optional(),
  })
  .strict();

const ReviewBody = z
  .object({
    key: z.string().trim().min(3).max(300),
    action: z.enum(["DISMISS", "RECOVERED", "REOPEN"]),
    reason: z.string().trim().min(3, "Say why").max(500),
  })
  .strict();

/** Revenue intelligence (LEAK-001..015): revenue leakage with its records, assumptions and recoverable value. */
@ApiTags("revenue-intelligence")
@ApiBearerAuth()
@Controller("v1/orgs/:orgId/revenue-intelligence")
export class RevenueIntelligenceController {
  constructor(private readonly svc: RevenueIntelligenceService) {}

  @Get()
  @RequirePermission("reports.read")
  report(
    @CurrentOrg() org: OrgContext,
    @Query(new ZodPipe(ReportQuery)) q: z.infer<typeof ReportQuery>,
  ) {
    return this.svc.report(org, { targetMarginPercent: q.targetMargin });
  }

  @Get("findings/:key")
  @RequirePermission("reports.read")
  get(@CurrentOrg() org: OrgContext, @Param("key") key: string) {
    return this.svc.get(org, key);
  }

  @Post("reviews")
  @HttpCode(200)
  @RequirePermission("sales.manage")
  @ApiBody({ schema: openApi(ReviewBody) })
  review(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(ReviewBody)) body: z.infer<typeof ReviewBody>,
  ) {
    return this.svc.review(org, user, body);
  }
}
