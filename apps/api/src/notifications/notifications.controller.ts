import { Controller, Get, HttpCode, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentOrg, CurrentUser, OrgContext, RequirePermission } from '../auth/decorators';
import { NotificationsService } from './notifications.service';

/** The notification center (DS-019): what needs this person's attention in this organisation. */
@ApiTags('notifications')
@ApiBearerAuth()
@Controller('v1/orgs/:orgId/notifications')
export class NotificationsController {
  constructor(private readonly svc: NotificationsService) {}

  @Get()
  @RequirePermission('org.read')
  center(@CurrentOrg() org: OrgContext, @CurrentUser() user: AuthUser) {
    return this.svc.center(org, user);
  }

  @Post('seen')
  @HttpCode(200)
  @RequirePermission('org.read')
  seen(@CurrentOrg() org: OrgContext, @CurrentUser() user: AuthUser) {
    return this.svc.markSeen(org, user);
  }
}
