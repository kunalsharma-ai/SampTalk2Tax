import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiTags } from '@nestjs/swagger';
import { CIS_STATUSES } from '@talk2tax/tax-engine';
import { z } from 'zod';
import { AuthUser, CurrentOrg, CurrentUser, OrgContext, RequirePermission } from '../auth/decorators';
import { DomainError } from '../common/errors';
import { openApi, ZodPipe } from '../common/zod';
import { CisService } from './cis.service';

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a date');
const money = z.string().regex(/^\d{1,12}(\.\d{1,2})?$/, 'Enter an amount');
const SettingsBody = z.object({ payeReference: z.string().max(20), accountsOfficeReference: z.string().max(20) }).strict();
const SubcontractorBody = z
  .object({ status: z.enum(CIS_STATUSES), utr: z.string().max(14).nullable().default(null), verification: z.string().max(16).nullable().default(null), verifiedOn: date.nullable().default(null) })
  .strict();
const DeductBody = z.object({ materials: money.default('0'), date }).strict();
const FileBody = z.object({ filedOn: date, reference: z.string().max(100).default('') }).strict();

function monthKey(v: unknown): string | undefined {
  if (v === undefined) return undefined;
  // A query string can arrive as an array (?month=a&month=b): only a plain string is a month.
  if (typeof v !== 'string' || Array.isArray(v)) throw new DomainError('VALIDATION_FAILED', 'A tax month is YYYY-MM, the month it ends in');
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(v)) throw new DomainError('VALIDATION_FAILED', 'A tax month is YYYY-MM, the month it ends in');
  return v;
}

/** UK Construction Industry Scheme (TAX-037): subcontractors, deductions, monthly returns and statements. */
@ApiTags('tax')
@ApiBearerAuth()
@Controller('v1/orgs/:orgId/tax/cis')
export class CisController {
  constructor(private readonly cis: CisService) {}

  @Get('settings')
  @RequirePermission('accounts.read')
  settings(@CurrentOrg() org: OrgContext) {
    return this.cis.getSettings(org);
  }

  @Put('settings')
  @RequirePermission('accounts.manage')
  @ApiBody({ schema: openApi(SettingsBody) })
  saveSettings(@CurrentOrg() org: OrgContext, @CurrentUser() user: AuthUser, @Body(new ZodPipe(SettingsBody)) body: z.infer<typeof SettingsBody>) {
    return this.cis.saveSettings(org, user, body);
  }

  @Get('subcontractors')
  @RequirePermission('accounts.read')
  subcontractors(@CurrentOrg() org: OrgContext) {
    return this.cis.subcontractors(org);
  }

  /** Marks a vendor as a CIS subcontractor, or changes its verification. The UTR is kept as its last 4 digits only. */
  @Put('subcontractors/:contactId')
  @RequirePermission('accounts.manage')
  @ApiBody({ schema: openApi(SubcontractorBody) })
  saveSubcontractor(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param('contactId', ParseUUIDPipe) contactId: string,
    @Body(new ZodPipe(SubcontractorBody)) body: z.infer<typeof SubcontractorBody>,
  ) {
    return this.cis.saveSubcontractor(org, user, contactId, body);
  }

  /** A tax month (YYYY-MM, the month it ends in; the current one when left out). */
  @Get('month')
  @RequirePermission('accounts.read')
  month(@CurrentOrg() org: OrgContext, @Query('month') month?: string) {
    return this.cis.month(org, monthKey(month));
  }

  @Post('bills/:billId/deduction')
  @RequirePermission('journals.post')
  @ApiBody({ schema: openApi(DeductBody) })
  deduct(@CurrentOrg() org: OrgContext, @CurrentUser() user: AuthUser, @Param('billId', ParseUUIDPipe) billId: string, @Body(new ZodPipe(DeductBody)) body: z.infer<typeof DeductBody>) {
    return this.cis.deduct(org, user, billId, body);
  }

  @Post('returns/:month/file')
  @HttpCode(200)
  @RequirePermission('accounts.manage')
  @ApiBody({ schema: openApi(FileBody) })
  file(@CurrentOrg() org: OrgContext, @CurrentUser() user: AuthUser, @Param('month') month: string, @Body(new ZodPipe(FileBody)) body: z.infer<typeof FileBody>) {
    return this.cis.fileReturn(org, user, monthKey(month)!, body);
  }

  @Get('statements/:month/:contactId')
  @RequirePermission('accounts.read')
  statement(@CurrentOrg() org: OrgContext, @Param('month') month: string, @Param('contactId', ParseUUIDPipe) contactId: string) {
    return this.cis.statement(org, monthKey(month)!, contactId);
  }
}
