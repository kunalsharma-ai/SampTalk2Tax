import { ProcurementInsightsService } from "./procurement-insights.service";
import { Controller, Get, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { z } from "zod";
import { CurrentOrg, OrgContext, RequirePermission } from "../auth/decorators";
import { ZodPipe } from "../common/zod";
import { ProcurementBudgetService } from "./procurement-budget.service";

const Query_ = z
  .object({
    fiscalYear: z.coerce
      .number()
      .int()
      .min(2000, "Choose a fiscal year")
      .max(2100, "Choose a fiscal year")
      .optional(),
  })
  .strict();

/** Purchase commitments against the approved budget (PROC-009/017/020). Read only. */
@ApiTags("procurement")
@ApiBearerAuth()
@Controller("v1/orgs/:orgId/procurement/commitments")
export class CommitmentsController {
  constructor(private readonly budget: ProcurementBudgetService) {}

  @Get()
  @RequirePermission("purchases.read")
  overview(
    @CurrentOrg() org: OrgContext,
    @Query(new ZodPipe(Query_)) q: z.infer<typeof Query_>,
  ) {
    return this.budget.overview(org, q.fiscalYear);
  }
}

/** Savings from lower vendor prices and expected repeat purchases (PROC-026/027). Read only. */
@ApiTags("procurement")
@ApiBearerAuth()
@Controller("v1/orgs/:orgId/procurement/savings")
export class ProcurementSavingsController {
  constructor(private readonly insights: ProcurementInsightsService) {}

  @Get()
  @RequirePermission("purchases.read")
  savings(@CurrentOrg() org: OrgContext) {
    return this.insights.savings(org);
  }
}
