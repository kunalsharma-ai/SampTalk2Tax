import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentOrg, OrgContext, RequirePermission } from '../auth/decorators';
import { RiskChecksService } from './risk-checks.service';

/** Risk checks (RISK-006, 009, 010, 011). Payroll findings appear only with payroll.read. */
@ApiTags('risk-checks')
@ApiBearerAuth()
@Controller('v1/orgs/:orgId/risk-checks')
export class RiskChecksController {
  constructor(private readonly svc: RiskChecksService) {}

  @Get()
  @RequirePermission('audit.read')
  report(@CurrentOrg() org: OrgContext) {
    return this.svc.report(org);
  }
}
