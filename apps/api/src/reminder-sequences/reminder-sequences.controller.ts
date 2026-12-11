import { Body, Controller, Get, HttpCode, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiTags } from '@nestjs/swagger';
import { REMINDER_TONES, REPLY_KINDS } from '@talk2tax/accounting-engine';
import { z } from 'zod';
import { AuthUser, CurrentOrg, CurrentUser, OrgContext, RequirePermission } from '../auth/decorators';
import { openApi, ZodPipe } from '../common/zod';
import { ReminderSequencesService } from './reminder-sequences.service';

const Stage = z.object({ days: z.number().int(), tone: z.enum(REMINDER_TONES), subject: z.string().max(150), body: z.string().max(4000) }).strict();
const SequenceBody = z.object({ enabled: z.boolean(), stages: z.array(Stage).min(1).max(5) }).strict();
const ReplyBody = z
  .object({
    contactId: z.string().uuid('Choose a customer'),
    kind: z.enum(REPLY_KINDS),
    promisedFor: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a date')
      .nullable()
      .default(null),
    note: z.string().max(1000).default(''),
  })
  .strict();

/** Reminder sequences (AR-024): staged payment reminders, and what customers said in reply. */
@ApiTags('collections')
@ApiBearerAuth()
@Controller('v1/orgs/:orgId/collections')
export class ReminderSequencesController {
  constructor(private readonly sequences: ReminderSequencesService) {}

  /** The stages, whether the sequence is on, who is due a reminder today, what was sent and the replies. */
  @Get('sequence')
  @RequirePermission('collections.manage')
  overview(@CurrentOrg() org: OrgContext) {
    return this.sequences.overview(org);
  }

  @Put('sequence')
  @RequirePermission('collections.manage')
  @ApiBody({ schema: openApi(SequenceBody) })
  save(@CurrentOrg() org: OrgContext, @CurrentUser() user: AuthUser, @Body(new ZodPipe(SequenceBody)) body: z.infer<typeof SequenceBody>) {
    return this.sequences.save(org, user, body);
  }

  /** Sends the reminders due today now, instead of waiting for the background run. */
  @Post('sequence/send')
  @HttpCode(200)
  @RequirePermission('collections.manage')
  send(@CurrentOrg() org: OrgContext, @CurrentUser() user: AuthUser) {
    return this.sequences.sendNow(org, user);
  }

  @Get('replies')
  @RequirePermission('collections.manage')
  replies(@CurrentOrg() org: OrgContext, @Query('contactId') contactId?: string) {
    return this.sequences.replies(org.id, undefined, contactId && /^[0-9a-f-]{36}$/.test(contactId) ? contactId : undefined);
  }

  @Post('replies')
  @RequirePermission('collections.manage')
  @ApiBody({ schema: openApi(ReplyBody) })
  record(@CurrentOrg() org: OrgContext, @CurrentUser() user: AuthUser, @Body(new ZodPipe(ReplyBody)) body: z.infer<typeof ReplyBody>) {
    return this.sequences.recordReply(org, user, body);
  }
}
