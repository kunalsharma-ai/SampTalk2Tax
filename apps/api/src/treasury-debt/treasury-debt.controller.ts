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
import { COVENANT_KIND_KEYS, CovenantKind } from "@talk2tax/accounting-engine";
import { z } from "zod";
import {
  AuthUser,
  CurrentOrg,
  CurrentUser,
  OrgContext,
  RequirePermission,
} from "../auth/decorators";
import { ZodPipe } from "../common/zod";
import { TreasuryDebtService } from "./treasury-debt.service";

const Covenant = z
  .object({
    loanId: z.string().uuid().nullable(),
    kind: z.enum(COVENANT_KIND_KEYS as [CovenantKind, ...CovenantKind[]]),
    threshold: z.string().max(25),
    warnPercent: z.number().int().min(0).max(50),
    frequency: z.enum(["QUARTERLY", "HALF_YEARLY", "ANNUAL"]),
    lender: z.string().max(120).nullable().optional(),
    note: z.string().max(500).nullable().optional(),
  })
  .strict();
const TestBody = z
  .object({ note: z.string().max(500).nullable().optional() })
  .strict();
const amount = z.string().regex(/^\d{1,15}(\.\d{1,2})?$/);
const Financing = z
  .object({
    options: z
      .array(
        z
          .object({
            name: z.string().max(80),
            principal: amount,
            annualRate: z.string().regex(/^\d{1,2}(\.\d{1,4})?$/),
            months: z.number().int().min(1).max(480),
            method: z.enum(["EMI", "EQUAL_PRINCIPAL"]),
            feePercent: amount,
            fixedFees: amount,
          })
          .strict(),
      )
      .min(1)
      .max(5),
  })
  .strict();
const Refinancing = z
  .object({
    loanId: z.string().uuid(),
    newRate: z.string().regex(/^\d{1,2}(\.\d{1,4})?$/),
    newMonths: z.number().int().min(1).max(480),
    method: z.enum(["EMI", "EQUAL_PRINCIPAL"]),
    prepaymentPercent: z.string().regex(/^\d{1,3}(\.\d{1,2})?$/),
    fees: amount,
  })
  .strict();

/** Debt: covenants, financing options and refinancing (TRS-018/019/024). */
@ApiTags("treasury")
@ApiBearerAuth()
@Controller("v1/orgs/:orgId/treasury/debt")
export class TreasuryDebtController {
  constructor(private readonly debt: TreasuryDebtService) {}

  @Get()
  @RequirePermission("journals.read")
  overview(@CurrentOrg() org: OrgContext) {
    return this.debt.overview(org);
  }

  @Post("covenants")
  @RequirePermission("loans.manage")
  create(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(Covenant)) body: z.infer<typeof Covenant>,
  ) {
    return this.debt.create(org, user.id, {
      ...body,
      lender: body.lender ?? null,
      note: body.note ?? null,
    });
  }

  @Put("covenants/:covenantId")
  @RequirePermission("loans.manage")
  update(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("covenantId", ParseUUIDPipe) id: string,
    @Body(new ZodPipe(Covenant)) body: z.infer<typeof Covenant>,
  ) {
    return this.debt.update(org, user.id, id, {
      ...body,
      lender: body.lender ?? null,
      note: body.note ?? null,
    });
  }

  @Post("covenants/:covenantId/retire")
  @RequirePermission("loans.manage")
  retire(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("covenantId", ParseUUIDPipe) id: string,
  ) {
    return this.debt.retire(org, user.id, id);
  }

  @Post("covenants/:covenantId/tests")
  @RequirePermission("loans.manage")
  test(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("covenantId", ParseUUIDPipe) id: string,
    @Body(new ZodPipe(TestBody)) body: z.infer<typeof TestBody>,
  ) {
    return this.debt.recordTest(org, user.id, id, body.note ?? null);
  }

  @Post("financing")
  @RequirePermission("journals.read")
  financing(
    @CurrentOrg() org: OrgContext,
    @Body(new ZodPipe(Financing)) body: z.infer<typeof Financing>,
  ) {
    return this.debt.financing(org, body.options);
  }

  @Post("refinancing")
  @RequirePermission("journals.read")
  refinancing(
    @CurrentOrg() org: OrgContext,
    @Body(new ZodPipe(Refinancing)) body: z.infer<typeof Refinancing>,
  ) {
    return this.debt.refinancing(org, body);
  }
}
