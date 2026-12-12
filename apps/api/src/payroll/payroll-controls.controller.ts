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
import { PayrollControlsService } from "./payroll-controls.service";

const period = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Expected YYYY-MM");
const PolicyBody = z
  .object({
    requireApproval: z.boolean(),
    netChangeThresholdPercent: z
      .string()
      .regex(/^\d{1,3}(\.\d{1,2})?$/, 'A percentage, e.g. "25"'),
    overtime: z
      .object({
        multiplier: z.string().max(6),
        hoursPerDay: z.string().max(6),
        daysPerMonth: z.string().max(6),
      })
      .strict()
      .optional(),
  })
  .strict();
const AllocationBody = z
  .object({
    splits: z
      .array(
        z
          .object({
            departmentId: z.uuid().nullable(),
            projectId: z.uuid().nullable(),
            percent: z.string().trim().max(6),
          })
          .strict(),
      )
      .min(1)
      .max(10),
  })
  .strict();
const ApproveBody = z
  .object({ note: z.string().trim().max(500).default("") })
  .strict();
const AnalysisQuery = z
  .object({
    from: period.optional(),
    to: period.optional(),
    by: z.enum(["DEPARTMENT", "PROJECT"]).default("DEPARTMENT"),
  })
  .strict();

const monthsBack = (ym: string, n: number) => {
  const [y, m] = ym.split("-").map(Number) as [number, number];
  const t = y * 12 + m - 1 - n; // not money
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`; // not money
};

/** Payroll controls (PAY-019 to PAY-032): approvals, cost allocation, analysis, checks and compliance. */
@ApiTags("payroll")
@ApiBearerAuth()
@RequireFeature("PAYROLL")
@Controller("v1/orgs/:orgId/payroll")
export class PayrollControlsController {
  constructor(private readonly c: PayrollControlsService) {}

  @Get("controls/policy")
  @RequirePermission("payroll.read")
  policy() {
    return this.c.policy();
  }

  /** Whether pay runs need approval before posting, and how big a change in net pay is flagged. */
  @Put("controls/policy")
  @RequirePermission("org.manage")
  @ApiBody({ schema: openApi(PolicyBody) })
  savePolicy(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(PolicyBody)) body: z.infer<typeof PolicyBody>,
  ) {
    return this.c.savePolicy(org.id, user, body);
  }

  @Get("allocations")
  @RequirePermission("payroll.read")
  allocations(@CurrentOrg() org: OrgContext) {
    return this.c.allocations(org.id);
  }

  /** Split an employee's cost across departments and projects; posted pay runs split their cost debits the same way. */
  @Put("allocations/:employeeId")
  @RequirePermission("payroll.manage")
  @ApiBody({ schema: openApi(AllocationBody) })
  saveAllocation(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("employeeId", ParseUUIDPipe) employeeId: string,
    @Body(new ZodPipe(AllocationBody)) body: z.infer<typeof AllocationBody>,
  ) {
    return this.c.saveAllocation(org.id, user, employeeId, body.splits);
  }

  @Delete("allocations/:employeeId")
  @RequirePermission("payroll.manage")
  removeAllocation(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("employeeId", ParseUUIDPipe) employeeId: string,
  ) {
    return this.c.removeAllocation(org.id, user, employeeId);
  }

  /** Checks on a pay run against the month before, and its approvals. */
  @Get("runs/:runId/controls")
  @RequirePermission("payroll.read")
  controls(
    @CurrentOrg() org: OrgContext,
    @Param("runId", ParseUUIDPipe) id: string,
  ) {
    return this.c.controls(org, id);
  }

  /** Approve the payslips as they are now. Someone who prepared or changed the run cannot approve it. */
  @Post("runs/:runId/approve")
  @HttpCode(200)
  @RequirePermission("approvals.decide")
  @ApiBody({ schema: openApi(ApproveBody) })
  approve(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("runId", ParseUUIDPipe) id: string,
    @Body(new ZodPipe(ApproveBody)) body: z.infer<typeof ApproveBody>,
  ) {
    return this.c.approve(org, user, id, body.note);
  }

  /** Payroll cost by department or project and month, from posted runs (default: the last 12 months). */
  @Get("analysis")
  @RequirePermission("payroll.read")
  analysis(
    @CurrentOrg() org: OrgContext,
    @Query(new ZodPipe(AnalysisQuery)) q: z.infer<typeof AnalysisQuery>,
  ) {
    const to = q.to ?? todayIso().slice(0, 7);
    return this.c.analysis(org.id, {
      from: q.from ?? monthsBack(to, 11),
      to,
      by: q.by,
    });
  }

  /** Statutory amounts not yet paid with their due dates, and employee records missing what returns need. */
  @Get("compliance")
  @RequirePermission("payroll.read")
  compliance(@CurrentOrg() org: OrgContext) {
    return this.c.compliance(org);
  }
}
