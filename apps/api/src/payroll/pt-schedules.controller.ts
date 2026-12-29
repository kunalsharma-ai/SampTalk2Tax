import {
  Body,
  Controller,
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
import { PtSchedulesService } from "./pt-schedules.service";

const amount = z
  .string()
  .trim()
  .regex(/^\d{1,6}(\.\d{1,2})?$/, "Expected an amount like 200");
const Slab = z
  .object({
    above: amount.nullable(),
    monthly: amount,
    february: amount.optional(),
  })
  .strict();
const ScheduleBody = z
  .object({
    stateCode: z.string().regex(/^\d{2}$/),
    effectiveFrom: z
      .string()
      .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Expected YYYY-MM"),
    slabs: z
      .object({
        GENERAL: z.array(Slab).min(1).max(20),
        WOMAN: z.array(Slab).max(20).optional(),
      })
      .strict(),
    source: z.string().trim().min(1).max(500),
  })
  .strict();
const WithdrawBody = z
  .object({ reason: z.string().trim().min(1).max(500) })
  .strict();

/** Professional tax slabs for states that are not built in (PAY-025). */
@ApiTags("payroll")
@ApiBearerAuth()
@RequireFeature("PAYROLL")
@Controller("v1/orgs/:orgId/payroll/pt-schedules")
export class PtSchedulesController {
  constructor(private readonly schedules: PtSchedulesService) {}

  @Get()
  @RequirePermission("payroll.read")
  list(@CurrentOrg() org: OrgContext) {
    return this.schedules.list(org.id);
  }

  @Post()
  @RequirePermission("payroll.manage")
  @ApiBody({ schema: openApi(ScheduleBody) })
  create(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(ScheduleBody)) body: z.infer<typeof ScheduleBody>,
  ) {
    return this.schedules.create(org.id, user, {
      ...body,
      slabs: { GENERAL: body.slabs.GENERAL, WOMAN: body.slabs.WOMAN ?? [] },
    });
  }

  @Post(":scheduleId/withdraw")
  @HttpCode(200)
  @RequirePermission("payroll.manage")
  @ApiBody({ schema: openApi(WithdrawBody) })
  withdraw(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("scheduleId", ParseUUIDPipe) id: string,
    @Body(new ZodPipe(WithdrawBody)) body: z.infer<typeof WithdrawBody>,
  ) {
    return this.schedules.withdraw(org.id, user, id, body.reason);
  }
}
