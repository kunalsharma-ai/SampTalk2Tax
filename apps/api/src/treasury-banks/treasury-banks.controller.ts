import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { FACILITY_KIND_KEYS, FacilityKind } from "@talk2tax/accounting-engine";
import { z } from "zod";
import {
  AuthUser,
  CurrentOrg,
  CurrentUser,
  OrgContext,
  RequirePermission,
} from "../auth/decorators";
import { ZodPipe } from "../common/zod";
import { TreasuryBanksService } from "./treasury-banks.service";

const text = (n: number) => z.string().max(n).nullable().optional();
const Bank = z
  .object({
    name: z.string().min(1).max(120),
    branch: text(120),
    managerName: text(120),
    managerEmail: z.string().email().max(200).nullable().optional(),
    managerPhone: text(40),
    accountIds: z.array(z.string().uuid()).max(50).default([]),
    loanIds: z.array(z.string().uuid()).max(50).default([]),
    facilities: z
      .array(
        z
          .object({
            kind: z.enum(
              FACILITY_KIND_KEYS as [FacilityKind, ...FacilityKind[]],
            ),
            limit: z.string().max(20),
            drawn: z.string().max(20).default("0"),
            annualRate: z.string().max(10).nullable().default(null),
            renewalDate: z.string().max(10).nullable().default(null),
          })
          .strict(),
      )
      .max(20)
      .default([]),
    annualFees: z.string().max(20).default("0"),
    notes: text(1000),
  })
  .strict();

const input = (b: z.infer<typeof Bank>) => ({
  ...b,
  branch: b.branch ?? null,
  managerName: b.managerName ?? null,
  managerEmail: b.managerEmail ?? null,
  managerPhone: b.managerPhone ?? null,
  notes: b.notes ?? null,
});

/** Bank relationships (TRS-017) and treasury risk (TRS-027). */
@ApiTags("treasury")
@ApiBearerAuth()
@Controller("v1/orgs/:orgId/treasury")
export class TreasuryBanksController {
  constructor(private readonly banks: TreasuryBanksService) {}

  @Get("banks")
  @RequirePermission("journals.read")
  list(@CurrentOrg() org: OrgContext) {
    return this.banks.list(org);
  }

  @Post("banks")
  @RequirePermission("loans.manage")
  create(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(Bank)) body: z.infer<typeof Bank>,
  ) {
    return this.banks.create(org, user.id, input(body));
  }

  @Put("banks/:bankId")
  @RequirePermission("loans.manage")
  update(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("bankId", ParseUUIDPipe) id: string,
    @Body(new ZodPipe(Bank)) body: z.infer<typeof Bank>,
  ) {
    return this.banks.update(org, user.id, id, input(body));
  }

  @Post("banks/:bankId/archive")
  @RequirePermission("loans.manage")
  archive(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("bankId", ParseUUIDPipe) id: string,
  ) {
    return this.banks.archive(org, user.id, id);
  }

  @Get("risk")
  @RequirePermission("journals.read")
  risk(@CurrentOrg() org: OrgContext) {
    return this.banks.risks(org);
  }
}
