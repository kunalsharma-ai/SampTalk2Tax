import { Controller, Get } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { RequirePlatform } from "../auth/decorators";
import { PlatformIntegrationsService } from "./platform-integrations.service";

/** Integration health across organisations (ADMIN-014), for platform staff. Connection metadata only. */
@ApiTags("admin")
@ApiBearerAuth()
@Controller("v1/admin/integrations")
export class PlatformIntegrationsController {
  constructor(private readonly integrations: PlatformIntegrationsService) {}

  @Get("health")
  @RequirePlatform("platform.read")
  health() {
    return this.integrations.health();
  }
}
