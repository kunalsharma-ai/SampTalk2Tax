import { Body, Controller, Get, Put, Query } from "@nestjs/common";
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
import { PayrollCalendarService } from "./payroll-calendar.service";

const SettingsBody = z
  .object({
    payDay: z.discriminatedUnion("kind", [
      z.object({ kind: z.literal("LAST_WORKING_DAY") }).strict(),
      z
        .object({ kind: z.literal("DAY_OF_MONTH"), day: z.number().int() })
        .strict(),
      z
        .object({ kind: z.literal("DAY_OF_NEXT_MONTH"), day: z.number().int() })
        .strict(),
    ]),
    inputsCutoffDays: z.number().int(),
    approvalDays: z.number().int(),
    weekend: z.array(z.number().int()).max(3),
  })
  .strict();
const CalendarQuery = z
  .object({
    from: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Expected YYYY-MM"),
    months: z.coerce.number().int().min(1).max(24).optional(),
  })
  .strict();

/** Payroll calendars (PAY-004). */
@ApiTags("payroll")
@ApiBearerAuth()
@RequireFeature("PAYROLL")
@Controller("v1/orgs/:orgId/payroll/calendar")
export class PayrollCalendarController {
  constructor(private readonly calendar: PayrollCalendarService) {}

  /** Pay day, inputs cut-off and approval dates month by month, with each month's run and statutory payments. */
  @Get()
  @RequirePermission("payroll.read")
  get(
    @CurrentOrg() org: OrgContext,
    @Query(new ZodPipe(CalendarQuery)) q: z.infer<typeof CalendarQuery>,
  ) {
    return this.calendar.calendar(org.id, q.from, q.months ?? 12);
  }

  @Put("settings")
  @RequirePermission("org.manage")
  @ApiBody({ schema: openApi(SettingsBody) })
  save(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(SettingsBody)) body: z.infer<typeof SettingsBody>,
  ) {
    return this.calendar.saveSettings(org.id, user, body);
  }
}
