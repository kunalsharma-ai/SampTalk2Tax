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
import { EmployeeLoansService } from "./employee-loans.service";

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD");
const money = z
  .string()
  .trim()
  .regex(/^\d{1,12}(\.\d{1,2})?$/, "Expected an amount like 1500.00");
const LoanBody = z
  .object({
    employeeId: z.uuid(),
    kind: z.enum(["ADVANCE", "LOAN"]),
    principal: money,
    monthlyInstalment: money,
    firstRecoveryMonth: z
      .string()
      .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Expected YYYY-MM"),
    issuedOn: isoDate,
    bankAccountId: z.uuid(),
    note: z.string().trim().max(500).nullable().optional(),
  })
  .strict();
const RepayBody = z
  .object({
    date: isoDate,
    amount: money,
    bankAccountId: z.uuid(),
    reference: z.string().trim().min(1).max(100),
  })
  .strict();
const VoidBody = z
  .object({
    date: isoDate.optional(),
    reason: z.string().trim().min(1).max(500),
  })
  .strict();
const ListQuery = z.object({ employeeId: z.uuid().optional() }).strict();

/** Salary advances and employee loans, recovered through pay runs (PAY-013, PAY-014). */
@ApiTags("payroll")
@ApiBearerAuth()
@RequireFeature("PAYROLL")
@Controller("v1/orgs/:orgId/payroll/loans")
export class EmployeeLoansController {
  constructor(private readonly loans: EmployeeLoansService) {}

  @Get()
  @RequirePermission("payroll.read")
  list(
    @CurrentOrg() org: OrgContext,
    @Query(new ZodPipe(ListQuery)) q: z.infer<typeof ListQuery>,
  ) {
    return this.loans.list(org.id, q.employeeId);
  }

  @Get(":loanId")
  @RequirePermission("payroll.read")
  get(
    @CurrentOrg() org: OrgContext,
    @Param("loanId", ParseUUIDPipe) id: string,
  ) {
    return this.loans.get(org.id, id);
  }

  /** Pay an advance or a loan to an employee from a bank or cash account. */
  @Post()
  @RequirePermission("payroll.manage")
  @ApiBody({ schema: openApi(LoanBody) })
  issue(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(LoanBody)) body: z.infer<typeof LoanBody>,
  ) {
    return this.loans.issue(org, user, { ...body, note: body.note ?? null });
  }

  /** The employee pays some or all of it back directly. */
  @Post(":loanId/repay")
  @HttpCode(200)
  @RequirePermission("payroll.manage")
  @ApiBody({ schema: openApi(RepayBody) })
  repay(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("loanId", ParseUUIDPipe) id: string,
    @Body(new ZodPipe(RepayBody)) body: z.infer<typeof RepayBody>,
  ) {
    return this.loans.repay(org, user, id, body);
  }

  /** Cancel a loan paid by mistake, before anything was recovered. */
  @Post(":loanId/void")
  @HttpCode(200)
  @RequirePermission("payroll.manage")
  @ApiBody({ schema: openApi(VoidBody) })
  void(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("loanId", ParseUUIDPipe) id: string,
    @Body(new ZodPipe(VoidBody)) body: z.infer<typeof VoidBody>,
  ) {
    return this.loans.void(org, user, id, {
      date: body.date ?? todayIso(),
      reason: body.reason,
    });
  }
}
