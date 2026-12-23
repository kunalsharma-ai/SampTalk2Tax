import { Body, Controller, Get, Put } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { z } from "zod";
import {
  AuthUser,
  CurrentOrg,
  CurrentUser,
  OrgContext,
  RequirePermission,
} from "../auth/decorators";
import { ZodPipe } from "../common/zod";
import { TreasuryLiquidityService } from "./treasury-liquidity.service";

const whole = (lo: number, hi: number) => z.number().int().min(lo).max(hi);
const PolicyBody = z
  .object({
    reserveMonths: whole(1, 24),
    targetDso: whole(0, 365),
    targetDpo: whole(0, 365),
    targetDio: whole(0, 365),
    staleStatementDays: whole(1, 90),
    depositStep: z.string().regex(/^[0-9]{1,15}(\.[0-9]{1,2})?$/),
  })
  .strict();

/** Treasury liquidity (TRS-003/005/006/020/021/025/026). Read-only advice; nothing moves money. */
@ApiTags("treasury")
@ApiBearerAuth()
@Controller("v1/orgs/:orgId/treasury/liquidity")
export class TreasuryLiquidityController {
  constructor(private readonly liquidity: TreasuryLiquidityService) {}

  @Get()
  @RequirePermission("reports.read")
  get(@CurrentOrg() org: OrgContext) {
    return this.liquidity.liquidity(org);
  }

  @Get("policy")
  @RequirePermission("reports.read")
  policy(@CurrentOrg() org: OrgContext) {
    return this.liquidity.policyOut(org);
  }

  @Put("policy")
  @RequirePermission("budgets.manage")
  setPolicy(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(PolicyBody)) body: z.infer<typeof PolicyBody>,
  ) {
    return this.liquidity.setPolicy(org, user.id, body);
  }
}
