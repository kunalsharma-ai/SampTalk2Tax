import { Controller, Get } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { CurrentOrg, OrgContext, RequirePermission } from "../auth/decorators";
import { CashPositionService } from "./cash-position.service";

/** Cash positioning (TRS-002): bank balances as the bank reports them, against the books. */
@ApiTags("treasury")
@ApiBearerAuth()
@Controller("v1/orgs/:orgId/treasury/cash-position")
export class CashPositionController {
  constructor(private readonly svc: CashPositionService) {}

  @Get()
  @RequirePermission("journals.read")
  position(@CurrentOrg() org: OrgContext) {
    return this.svc.position(org);
  }
}
