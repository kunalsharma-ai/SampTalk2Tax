import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
} from "@nestjs/common";
import { ApiBearerAuth, ApiBody, ApiTags } from "@nestjs/swagger";
import { z } from "zod";
import {
  AuthUser,
  CurrentOrg,
  CurrentUser,
  OrgContext,
  RequireFeature,
  RequirePermission,
} from "../auth/decorators";
import { isoDate, openApi, ZodPipe } from "../common/zod";
import { GroupTreasuryService } from "./group-treasury.service";

const amount = z
  .string()
  .trim()
  .regex(/^\d{1,14}(\.\d{1,4})?$/, "Enter an amount such as 250000.00");
const rate = z
  .string()
  .trim()
  .regex(/^\d{1,2}(\.\d{1,4})?$/, "Enter a rate such as 9.5");
const code = z.string().trim().min(1, "Choose an account").max(20);
const LoanBody = z
  .object({
    lenderOrgId: z.uuid("Choose the lender"),
    borrowerOrgId: z.uuid("Choose the borrower"),
    principal: amount,
    ratePercent: rate,
    startDate: isoDate,
    maturityDate: isoDate,
    description: z
      .string()
      .trim()
      .min(1, "Describe the loan")
      .max(200, "Keep the description under 200 characters"),
    accounts: z
      .object({
        lenderLoan: code,
        lenderBank: code,
        lenderIncome: code,
        borrowerLoan: code,
        borrowerBank: code,
        borrowerExpense: code,
      })
      .strict(),
  })
  .strict();
const EventBody = z
  .object({
    kind: z.enum(["ADVANCE", "INTEREST", "REPAYMENT"]),
    date: isoDate,
    amount: amount.nullish(),
  })
  .strict();
const ReverseBody = z.object({ date: isoDate }).strict();
const PoolBody = z
  .object({
    creditRate: rate,
    debitRate: rate,
    targets: z.record(z.uuid(), amount),
  })
  .strict();

/**
 * Group treasury for a consolidation group owned by this organisation: intercompany loans
 * (TRS-008) and cash pooling analysis (TRS-007). Rights in each member company are checked by the
 * service: journals.read to see a loan, journals.post (or journals.reverse) in both companies to
 * post one, reports.read in every company to see the pool.
 */
@ApiTags("group-treasury")
@ApiBearerAuth()
@RequireFeature("CONSOLIDATION")
@Controller("v1/orgs/:orgId/consolidation/groups/:groupId")
export class GroupTreasuryController {
  constructor(private readonly svc: GroupTreasuryService) {}

  @Get("loans")
  @RequirePermission("reports.read")
  loans(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("groupId", ParseUUIDPipe) groupId: string,
  ) {
    return this.svc.loans(org, user.id, groupId);
  }

  @Post("loans")
  @RequirePermission("reports.read")
  @ApiBody({ schema: openApi(LoanBody) })
  createLoan(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("groupId", ParseUUIDPipe) groupId: string,
    @Body(new ZodPipe(LoanBody)) body: z.infer<typeof LoanBody>,
  ) {
    return this.svc.createLoan(org, user, groupId, body);
  }

  /** Post an advance, an interest charge or a repayment in both companies at once. */
  @Post("loans/:loanId/events")
  @RequirePermission("reports.read")
  @ApiBody({ schema: openApi(EventBody) })
  recordEvent(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("groupId", ParseUUIDPipe) groupId: string,
    @Param("loanId", ParseUUIDPipe) loanId: string,
    @Body(new ZodPipe(EventBody)) body: z.infer<typeof EventBody>,
  ) {
    return this.svc.recordEvent(org, user, groupId, loanId, body);
  }

  @Post("loans/:loanId/events/:eventId/reverse")
  @HttpCode(200)
  @RequirePermission("reports.read")
  @ApiBody({ schema: openApi(ReverseBody) })
  reverseEvent(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("groupId", ParseUUIDPipe) groupId: string,
    @Param("loanId", ParseUUIDPipe) loanId: string,
    @Param("eventId", ParseUUIDPipe) eventId: string,
    @Body(new ZodPipe(ReverseBody)) body: z.infer<typeof ReverseBody>,
  ) {
    return this.svc.reverseEvent(org, user, groupId, loanId, eventId, body);
  }

  @Get("cash-pool")
  @RequirePermission("reports.read")
  pool(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("groupId", ParseUUIDPipe) groupId: string,
  ) {
    return this.svc.pool(org, user.id, groupId);
  }

  @Put("cash-pool")
  @RequirePermission("budgets.manage")
  @ApiBody({ schema: openApi(PoolBody) })
  setPool(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("groupId", ParseUUIDPipe) groupId: string,
    @Body(new ZodPipe(PoolBody)) body: z.infer<typeof PoolBody>,
  ) {
    return this.svc.setPool(org, user, groupId, body);
  }
}
