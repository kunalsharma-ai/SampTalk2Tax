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
import { BankVerificationService } from "./bank-verification.service";

const SettingsBody = z
  .object({
    keyId: z.string().trim().min(1, "Enter the key id").max(100),
    keySecret: z.string().trim().max(200).nullish(),
    sourceAccount: z
      .string()
      .trim()
      .regex(/^[0-9\s-]{6,30}$/, "Enter your RazorpayX account number (digits)")
      .nullish(),
    enabled: z.boolean(),
  })
  .strict();

/** The organisation's bank account verification provider (INTG-005): org.manage. */
@ApiTags("bank-verification")
@ApiBearerAuth()
@Controller("v1/orgs/:orgId/bank-verification/settings")
export class BankVerificationSettingsController {
  constructor(private readonly svc: BankVerificationService) {}

  @Get()
  @RequirePermission("org.manage")
  get(@CurrentOrg() org: OrgContext) {
    return this.svc.settings(org);
  }

  @Put()
  @RequirePermission("org.manage")
  @ApiBody({ schema: openApi(SettingsBody) })
  save(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(SettingsBody)) body: z.infer<typeof SettingsBody>,
  ) {
    return this.svc.saveSettings(org, user, {
      keyId: body.keyId,
      keySecret: body.keySecret ?? null,
      sourceAccount: body.sourceAccount ?? null,
      enabled: body.enabled,
    });
  }

  @Delete()
  @RequirePermission("org.manage")
  remove(@CurrentOrg() org: OrgContext, @CurrentUser() user: AuthUser) {
    return this.svc.removeSettings(org, user);
  }
}

/** Checks of a vendor's bank account with the bank. Reading needs purchases.read; checking needs contacts.manage or approvals.decide. */
@ApiTags("contacts")
@ApiBearerAuth()
@Controller("v1/orgs/:orgId/contacts/:contactId/bank-details/checks")
export class BankVerificationChecksController {
  constructor(private readonly svc: BankVerificationService) {}

  @Get()
  @RequirePermission("purchases.read")
  list(
    @CurrentOrg() org: OrgContext,
    @Param("contactId", ParseUUIDPipe) contactId: string,
  ) {
    return this.svc.list(org, contactId);
  }

  @Post()
  @HttpCode(200)
  @RequirePermission("purchases.read")
  start(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("contactId", ParseUUIDPipe) contactId: string,
  ) {
    return this.svc.start(org, user, contactId);
  }

  @Post(":checkId/refresh")
  @HttpCode(200)
  @RequirePermission("purchases.read")
  refresh(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("contactId", ParseUUIDPipe) contactId: string,
    @Param("checkId", ParseUUIDPipe) checkId: string,
  ) {
    return this.svc.refresh(org, user, contactId, checkId);
  }
}
