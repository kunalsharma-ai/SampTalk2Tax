import { Body, Controller, Get, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { AuthUser, CurrentOrg, CurrentUser, OrgContext, RequirePermission } from '../auth/decorators';
import { openApi, ZodPipe } from '../common/zod';
import { ModulesService } from './modules.service';

const ModulesBody = z.object({ hidden: z.array(z.string().max(40)).max(20) }).strict();

/** Modules an organisation uses (NAV-048): which parts of the menu it shows. */
@ApiTags('modules')
@ApiBearerAuth()
@Controller('v1/orgs/:orgId/modules')
export class ModulesController {
  constructor(private readonly modules: ModulesService) {}

  /** Every module offered here, whether it is on, and what the setup profile suggests turning off. */
  @Get()
  @RequirePermission('org.read')
  get(@CurrentOrg() org: OrgContext) {
    return this.modules.get(org);
  }

  /** Turns optional modules off (the ones listed) and every other one on. */
  @Put()
  @RequirePermission('org.manage')
  @ApiBody({ schema: openApi(ModulesBody) })
  save(@CurrentOrg() org: OrgContext, @CurrentUser() user: AuthUser, @Body(new ZodPipe(ModulesBody)) body: z.infer<typeof ModulesBody>) {
    return this.modules.save(org, user, body.hidden);
  }
}
