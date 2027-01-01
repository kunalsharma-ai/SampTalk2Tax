import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
} from "@nestjs/common";
import { ApiBearerAuth, ApiBody, ApiTags } from "@nestjs/swagger";
import { z } from "zod";
import {
  AuthUser,
  CurrentOrg,
  CurrentUser,
  OrgContext,
  RequireFeature,
  RequirePermission,
} from "../auth/decorators";
import { openApi, ZodPipe } from "../common/zod";
import { PayrollReimbursementsService } from "./payroll-reimbursements.service";

const IncludeBody = z
  .object({ claimIds: z.array(z.uuid()).min(1).max(200) })
  .strict();

/** Approved expense claims paid with salaries in a pay run (PAY-009). */
@ApiTags("payroll")
@ApiBearerAuth()
@RequireFeature("PAYROLL")
@Controller("v1/orgs/:orgId/payroll/runs/:runId/reimbursements")
export class PayrollReimbursementsController {
  constructor(private readonly reimbursements: PayrollReimbursementsService) {}

  @Get()
  @RequirePermission("payroll.read")
  list(
    @CurrentOrg() org: OrgContext,
    @Param("runId", ParseUUIDPipe) runId: string,
  ) {
    return this.reimbursements.forRun(org, runId);
  }

  /** Add approved claims to a draft run; they are paid with the claimant's salary. */
  @Post()
  @HttpCode(200)
  @RequirePermission("payroll.manage")
  @ApiBody({ schema: openApi(IncludeBody) })
  include(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("runId", ParseUUIDPipe) runId: string,
    @Body(new ZodPipe(IncludeBody)) body: z.infer<typeof IncludeBody>,
  ) {
    return this.reimbursements.include(org, user, runId, body.claimIds);
  }

  /** Take a claim out of a draft run. */
  @Delete(":claimId")
  @RequirePermission("payroll.manage")
  remove(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("runId", ParseUUIDPipe) runId: string,
    @Param("claimId", ParseUUIDPipe) claimId: string,
  ) {
    return this.reimbursements.remove(org, user, runId, claimId);
  }
}
