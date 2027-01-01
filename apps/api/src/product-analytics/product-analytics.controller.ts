import { Controller, Get, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { z } from "zod";
import { RequirePlatform } from "../auth/decorators";
import { ZodPipe } from "../common/zod";
import { ProductAnalyticsService } from "./product-analytics.service";

const Query_ = z
  .object({ days: z.enum(["7", "30", "90"]).default("30") })
  .strict();

/** Product analytics for platform staff (ADMIN-016): counts only, no organisation named. */
@ApiTags("admin")
@ApiBearerAuth()
@Controller("v1/admin/product-analytics")
export class ProductAnalyticsController {
  constructor(private readonly analytics: ProductAnalyticsService) {}

  @Get()
  @RequirePlatform("platform.read")
  report(@Query(new ZodPipe(Query_)) q: z.infer<typeof Query_>) {
    return this.analytics.report(Number(q.days) as 7 | 30 | 90);
  }
}
