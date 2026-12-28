import { Body, Controller, Get, HttpCode, Post } from "@nestjs/common";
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
import { PayrollValidationService } from "./payroll-validation.service";

const RecordBody = z.discriminatedUnion("action", [
  z
    .object({
      action: z.literal("VALIDATED"),
      validatedBy: z
        .string()
        .trim()
        .min(3, "Name who reviewed the rules")
        .max(120),
      qualification: z.string().trim().max(120).nullable().optional(),
      validatedOn: z.iso.date(),
      note: z.string().trim().min(3, "Say what was reviewed").max(1000),
    })
    .strict(),
  z
    .object({
      action: z.literal("WITHDRAWN"),
      note: z.string().trim().min(3, "Say why").max(1000),
    })
    .strict(),
]);

/** Regulatory validation of the India payroll rules (PAY-026). */
@ApiTags("payroll")
@ApiBearerAuth()
@Controller("v1/orgs/:orgId/payroll/rules-validation")
export class PayrollValidationController {
  constructor(private readonly svc: PayrollValidationService) {}

  @Get()
  @RequirePermission("payroll.read")
  status(@CurrentOrg() org: OrgContext) {
    return this.svc.status(org);
  }

  @Post()
  @HttpCode(200)
  @RequirePermission("org.manage")
  @ApiBody({ schema: openApi(RecordBody) })
  record(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(RecordBody)) body: z.infer<typeof RecordBody>,
  ) {
    return this.svc.record(org, user, body);
  }
}
