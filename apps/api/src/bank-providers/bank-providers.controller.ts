import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { AuthUser, CurrentOrg, CurrentUser, OrgContext, RequirePermission } from '../auth/decorators';
import { openApi, ZodPipe } from '../common/zod';
import { BankProvidersService } from './bank-providers.service';

const SettingsBody = z
  .object({
    secretId: z.string().trim().min(8, 'Enter the secret id').max(200),
    secretKey: z.string().trim().min(8, 'Enter the secret key').max(500).nullable().default(null),
    enabled: z.boolean(),
  })
  .strict();
const InstitutionsQuery = z
  .object({
    country: z
      .string()
      .regex(/^[A-Za-z]{2}$/, 'A country is 2 letters, like GB')
      .optional(),
  })
  .strict();
const ConnectBody = z
  .object({
    institutionId: z
      .string()
      .trim()
      .min(2, 'Choose a bank')
      .max(200)
      .regex(/^[A-Za-z0-9_-]+$/, 'Choose a bank from the list'),
    institutionName: z.string().trim().max(300).default(''),
    historyDays: z.number().int().min(1, 'Ask for at least 1 day of history').max(730, 'Banks give at most 730 days of history'),
  })
  .strict();
const LinkBody = z.object({ providerAccountId: z.string().trim().min(1).max(200), accountId: z.string().uuid('Choose a bank account').nullable() }).strict();

/** Banks connected through a banking data provider (UX-013). */
@ApiTags('banking')
@ApiBearerAuth()
@Controller('v1/orgs/:orgId/banking/providers')
export class BankProvidersController {
  constructor(private readonly svc: BankProvidersService) {}

  @Get('settings')
  @RequirePermission('banking.read')
  settings(@CurrentOrg() org: OrgContext) {
    return this.svc.settings(org);
  }

  /** Owners and admins enter the provider keys; the key is sealed and never returned. */
  @Put('settings')
  @RequirePermission('org.manage')
  @ApiBody({ schema: openApi(SettingsBody) })
  saveSettings(@CurrentOrg() org: OrgContext, @CurrentUser() user: AuthUser, @Body(new ZodPipe(SettingsBody)) b: z.infer<typeof SettingsBody>) {
    return this.svc.saveSettings(org, user, b);
  }

  @Get('institutions')
  @RequirePermission('banking.manage')
  institutions(@CurrentOrg() org: OrgContext, @Query(new ZodPipe(InstitutionsQuery)) q: z.infer<typeof InstitutionsQuery>) {
    return this.svc.institutions(org, q.country);
  }

  @Get('connections')
  @RequirePermission('banking.read')
  list(@CurrentOrg() org: OrgContext) {
    return this.svc.list(org);
  }

  @Post('connections')
  @RequirePermission('banking.manage')
  @ApiBody({ schema: openApi(ConnectBody) })
  connect(@CurrentOrg() org: OrgContext, @CurrentUser() user: AuthUser, @Body(new ZodPipe(ConnectBody)) b: z.infer<typeof ConnectBody>) {
    return this.svc.connect(org, user, b);
  }

  @Post('connections/:connectionId/refresh')
  @HttpCode(200)
  @RequirePermission('banking.manage')
  refresh(@CurrentOrg() org: OrgContext, @CurrentUser() user: AuthUser, @Param('connectionId', ParseUUIDPipe) id: string) {
    return this.svc.refresh(org, user, id);
  }

  @Put('connections/:connectionId/accounts')
  @RequirePermission('banking.manage')
  @ApiBody({ schema: openApi(LinkBody) })
  link(@CurrentOrg() org: OrgContext, @CurrentUser() user: AuthUser, @Param('connectionId', ParseUUIDPipe) id: string, @Body(new ZodPipe(LinkBody)) b: z.infer<typeof LinkBody>) {
    return this.svc.linkAccount(org, user, id, b.providerAccountId, b.accountId);
  }

  @Post('connections/:connectionId/sync')
  @HttpCode(200)
  @RequirePermission('banking.manage')
  sync(@CurrentOrg() org: OrgContext, @CurrentUser() user: AuthUser, @Param('connectionId', ParseUUIDPipe) id: string) {
    return this.svc.sync(org, user, id);
  }

  @Delete('connections/:connectionId')
  @RequirePermission('banking.manage')
  remove(@CurrentOrg() org: OrgContext, @CurrentUser() user: AuthUser, @Param('connectionId', ParseUUIDPipe) id: string) {
    return this.svc.remove(org, user, id);
  }
}
