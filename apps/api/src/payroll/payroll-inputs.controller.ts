import {
  Body,
  Controller,
  Delete,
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
import { openApi, ZodPipe } from "../common/zod";
import { PayrollInputsService } from "./payroll-inputs.service";
import { PayrollService } from "./payroll.service";

const period = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Expected YYYY-MM");
const text = (max: number) => z.string().trim().max(max).nullable().optional();
const InputBody = z
  .object({
    employeeId: z.uuid(),
    period,
    kind: z.enum(["COMMISSION", "OVERTIME", "INCENTIVE", "ARREARS"]),
    description: z.string().trim().min(1).max(140),
    hours: text(8),
    rate: text(16),
    base: text(16),
    amount: text(16),
    countsAsWages: z.boolean().optional(),
  })
  .strict();
const AttendanceBody = z
  .object({ period, csv: z.string().min(1).max(500_000), fileName: text(200) })
  .strict();
const PeriodQuery = z.object({ period }).strict();

/** Commissions, overtime, incentives and arrears (PAY-008, PAY-010), attendance (PAY-012) and overtime prediction (PAY-029). */
@ApiTags("payroll")
@ApiBearerAuth()
@RequireFeature("PAYROLL")
@Controller("v1/orgs/:orgId/payroll")
export class PayrollInputsController {
  constructor(
    private readonly inputs: PayrollInputsService,
    private readonly payroll: PayrollService,
  ) {}

  @Get("inputs")
  @RequirePermission("payroll.read")
  list(
    @CurrentOrg() org: OrgContext,
    @Query(new ZodPipe(PeriodQuery)) q: z.infer<typeof PeriodQuery>,
  ) {
    return this.inputs.list(org.id, q.period);
  }

  /** Add variable pay for a month; the month's draft payslip is worked out again. */
  @Post("inputs")
  @RequirePermission("payroll.manage")
  @ApiBody({ schema: openApi(InputBody) })
  async create(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(InputBody)) body: z.infer<typeof InputBody>,
  ) {
    const x = await this.inputs.create(org.id, user, body);
    const run = await this.payroll.refreshDraftPayslip(
      org.id,
      x.employeeId,
      x.period,
    );
    return { ...x, refreshedRun: run };
  }

  @Delete("inputs/:inputId")
  @RequirePermission("payroll.manage")
  async remove(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("inputId", ParseUUIDPipe) id: string,
  ) {
    const x = await this.inputs.remove(org.id, user, id);
    const run = await this.payroll.refreshDraftPayslip(
      org.id,
      x.employeeId,
      x.period,
    );
    return { removed: true, refreshedRun: run };
  }

  /** Attendance for a month as CSV (employee code, days present, unpaid absence, overtime hours). */
  @Post("attendance/import")
  @HttpCode(200)
  @RequirePermission("payroll.manage")
  @ApiBody({ schema: openApi(AttendanceBody) })
  async importAttendance(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(AttendanceBody)) body: z.infer<typeof AttendanceBody>,
  ) {
    const r = await this.inputs.importAttendance(org.id, user, body);
    let run: string | null = null;
    for (const id of r.employeeIds)
      run =
        (await this.payroll.refreshDraftPayslip(org.id, id, body.period)) ??
        run;
    return { ...r, refreshedRun: run };
  }

  @Get("overtime-forecast")
  @RequirePermission("payroll.read")
  overtimeForecast(@CurrentOrg() org: OrgContext) {
    return this.inputs.overtimeForecast(org.id);
  }
}
