import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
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
import { ProjectFinanceService } from "./project-finance.service";

const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date like 2026-04-01");
const num = z.string().trim().max(24);
const TimeBody = z
  .object({
    date,
    hours: num,
    personId: z.string().uuid("Choose the person").nullish(),
    costRate: num,
    billRate: num.nullish(),
    billable: z.boolean(),
    description: z
      .string()
      .trim()
      .max(300, "Keep it under 300 characters")
      .nullish(),
  })
  .strict();
const PostCostBody = z
  .object({
    date,
    labourAccountId: z.string().uuid("Choose the labour account"),
    fromAccountId: z.string().uuid("Choose the account the cost is moved from"),
  })
  .strict();
const InvoiceBody = z
  .object({ date, accountId: z.string().uuid("Choose the revenue account") })
  .strict();
const MilestoneBody = z
  .object({
    name: z.string().trim().max(120, "Keep the name under 120 characters"),
    amount: num,
    dueDate: date.nullish(),
  })
  .strict();
const ReachBody = z.object({ date }).strict();
const RevenueBody = z.object({ expectedRevenue: num.nullable() }).strict();
const id = new ZodPipe(z.string().uuid("Not a cost sheet id"));
const sub = new ZodPipe(z.string().uuid("Not an id"));

/** Project finance on a cost sheet (PROJ-007 to PROJ-018): time, milestones, invoicing, forecast, leakage. */
@ApiTags("project-finance")
@ApiBearerAuth()
@Controller("v1/orgs/:orgId/job-costing/sheets/:id/finance")
export class ProjectFinanceController {
  constructor(private readonly pf: ProjectFinanceService) {}

  @Get()
  @RequirePermission("journals.read")
  get(@CurrentOrg() org: OrgContext, @Param("id", id) sheetId: string) {
    return this.pf.get(org, sheetId);
  }

  @Get("people")
  @RequirePermission("journals.read")
  people(@CurrentOrg() org: OrgContext) {
    return this.pf.people(org);
  }

  @Post("time")
  @HttpCode(200)
  @RequirePermission("budgets.manage")
  @ApiBody({ schema: openApi(TimeBody) })
  time(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("id", id) sheetId: string,
    @Body(new ZodPipe(TimeBody)) b: z.infer<typeof TimeBody>,
  ) {
    return this.pf.recordTime(org, user.id, sheetId, b);
  }

  @Delete("time/:entryId")
  @RequirePermission("budgets.manage")
  deleteTime(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("id", id) sheetId: string,
    @Param("entryId", sub) entryId: string,
  ) {
    return this.pf.deleteTime(org, user.id, sheetId, entryId);
  }

  @Post("time/post-cost")
  @HttpCode(200)
  @RequirePermission("journals.post")
  @ApiBody({ schema: openApi(PostCostBody) })
  postCost(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("id", id) sheetId: string,
    @Body(new ZodPipe(PostCostBody)) b: z.infer<typeof PostCostBody>,
  ) {
    return this.pf.postLabourCost(org, user.id, sheetId, b);
  }

  @Post("time/invoice")
  @HttpCode(200)
  @RequirePermission("sales.manage")
  @ApiBody({ schema: openApi(InvoiceBody) })
  invoiceTime(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("id", id) sheetId: string,
    @Body(new ZodPipe(InvoiceBody)) b: z.infer<typeof InvoiceBody>,
  ) {
    return this.pf.invoiceTime(org, user.id, sheetId, b);
  }

  @Post("milestones")
  @HttpCode(200)
  @RequirePermission("budgets.manage")
  @ApiBody({ schema: openApi(MilestoneBody) })
  addMilestone(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("id", id) sheetId: string,
    @Body(new ZodPipe(MilestoneBody)) b: z.infer<typeof MilestoneBody>,
  ) {
    return this.pf.addMilestone(org, user.id, sheetId, b);
  }

  @Post("milestones/:mid/reached")
  @HttpCode(200)
  @RequirePermission("budgets.manage")
  @ApiBody({ schema: openApi(ReachBody) })
  reach(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("id", id) sheetId: string,
    @Param("mid", sub) mid: string,
    @Body(new ZodPipe(ReachBody)) b: z.infer<typeof ReachBody>,
  ) {
    return this.pf.reachMilestone(org, user.id, sheetId, mid, b);
  }

  @Delete("milestones/:mid")
  @RequirePermission("budgets.manage")
  deleteMilestone(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("id", id) sheetId: string,
    @Param("mid", sub) mid: string,
  ) {
    return this.pf.deleteMilestone(org, user.id, sheetId, mid);
  }

  @Post("milestones/:mid/invoice")
  @HttpCode(200)
  @RequirePermission("sales.manage")
  @ApiBody({ schema: openApi(InvoiceBody) })
  invoiceMilestone(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("id", id) sheetId: string,
    @Param("mid", sub) mid: string,
    @Body(new ZodPipe(InvoiceBody)) b: z.infer<typeof InvoiceBody>,
  ) {
    return this.pf.invoiceMilestone(org, user.id, sheetId, mid, b);
  }

  @Put("expected-revenue")
  @RequirePermission("budgets.manage")
  @ApiBody({ schema: openApi(RevenueBody) })
  revenue(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("id", id) sheetId: string,
    @Body(new ZodPipe(RevenueBody)) b: z.infer<typeof RevenueBody>,
  ) {
    return this.pf.setExpectedRevenue(org, user.id, sheetId, b);
  }
}
