import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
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
  RequireFeature,
  RequirePermission,
} from "../auth/decorators";
import { todayIso } from "../common/dates";
import { openApi, ZodPipe } from "../common/zod";
import { EmployeeBenefitsService } from "./employee-benefits.service";

const period = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Expected YYYY-MM");
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD");
const PlanBody = z
  .object({
    name: z.string().trim().min(1).max(120),
    kind: z.enum(["GRATUITY", "INSURANCE", "MONTHLY"]),
    amount: z.string().trim().max(16).nullable().optional(),
    startMonth: period.nullable().optional(),
    coverMonths: z.number().int().min(1).max(60).nullable().optional(),
    ceiling: z.string().trim().max(16).nullable().optional(),
    employeeIds: z.array(z.uuid()).max(5000).nullable().optional(),
    paidOn: isoDate.nullable().optional(),
    bankAccountId: z.uuid().nullable().optional(),
  })
  .strict();
const PeriodQuery = z.object({ period }).strict();
const PeriodBody = z.object({ period }).strict();
const EndBody = z.object({ endMonth: period }).strict();
const VoidBody = z
  .object({
    date: isoDate.optional(),
    reason: z.string().trim().min(1).max(500),
  })
  .strict();

/** Employee benefits accounting (PAY-015): gratuity provision, insurance premiums and monthly benefits. */
@ApiTags("payroll")
@ApiBearerAuth()
@RequireFeature("PAYROLL")
@Controller("v1/orgs/:orgId/payroll/benefits")
export class EmployeeBenefitsController {
  constructor(private readonly benefits: EmployeeBenefitsService) {}

  /** Plans, the month's accrual (or its posting), the gratuity register and past postings. */
  @Get()
  @RequirePermission("payroll.read")
  overview(
    @CurrentOrg() org: OrgContext,
    @Query(new ZodPipe(PeriodQuery)) q: z.infer<typeof PeriodQuery>,
  ) {
    return this.benefits.overview(org.id, q.period);
  }

  @Post("plans")
  @RequirePermission("payroll.manage")
  @ApiBody({ schema: openApi(PlanBody) })
  create(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(PlanBody)) body: z.infer<typeof PlanBody>,
  ) {
    return this.benefits.createPlan(org, user, body);
  }

  @Post("plans/:planId/end")
  @HttpCode(200)
  @RequirePermission("payroll.manage")
  @ApiBody({ schema: openApi(EndBody) })
  end(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("planId", ParseUUIDPipe) id: string,
    @Body(new ZodPipe(EndBody)) body: z.infer<typeof EndBody>,
  ) {
    return this.benefits.endPlan(org.id, user, id, body.endMonth);
  }

  /** Post a month's benefits in one journal. */
  @Post("postings")
  @RequirePermission("payroll.manage")
  @ApiBody({ schema: openApi(PeriodBody) })
  post(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(PeriodBody)) body: z.infer<typeof PeriodBody>,
  ) {
    return this.benefits.post(org, user, body.period);
  }

  @Post("postings/:postingId/void")
  @HttpCode(200)
  @RequirePermission("payroll.manage")
  @ApiBody({ schema: openApi(VoidBody) })
  void(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("postingId", ParseUUIDPipe) id: string,
    @Body(new ZodPipe(VoidBody)) body: z.infer<typeof VoidBody>,
  ) {
    return this.benefits.void(org, user, id, {
      date: body.date ?? todayIso(),
      reason: body.reason,
    });
  }
}
