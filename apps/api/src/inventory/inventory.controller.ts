import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  Query,
} from "@nestjs/common";
import { ApiBearerAuth, ApiBody, ApiTags } from "@nestjs/swagger";
import { z } from "zod";
import {
  AuthUser,
  CurrentOrg,
  CurrentUser,
  OrgContext,
  RequirePermission,
} from "../auth/decorators";
import { openApi, ZodPipe } from "../common/zod";
import { InventoryService } from "./inventory.service";

const id = z.string().uuid("Not a stock item id");
const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date like 2026-04-01");
const quantity = z.string().trim().max(20, "Use a quantity like 12.5");
const text = (max: number) =>
  z.string().trim().max(max, `Keep it under ${max} characters`).nullish();
const ItemBody = z
  .object({
    code: z
      .string()
      .trim()
      .min(1, "Give the item a code (SKU)")
      .max(40, "Keep the code under 40 characters"),
    name: z
      .string()
      .trim()
      .min(1, "Give the item a name")
      .max(200, "Keep the name under 200 characters"),
    unit: z
      .string()
      .trim()
      .min(1, "Give the unit, such as pcs or kg")
      .max(20, "Keep the unit under 20 characters"),
    inventoryAccountId: z.string().uuid("Choose the inventory account"),
    cogsAccountId: z.string().uuid("Choose the cost of sales account"),
    reorderLevel: quantity.nullish(),
  })
  .strict();
const ItemChangeBody = z
  .object({
    name: z
      .string()
      .trim()
      .max(200, "Keep the name under 200 characters")
      .optional(),
    unit: z
      .string()
      .trim()
      .max(20, "Keep the unit under 20 characters")
      .optional(),
    cogsAccountId: z
      .string()
      .uuid("Choose the cost of sales account")
      .optional(),
    reorderLevel: quantity.nullish(),
    status: z.enum(["ACTIVE", "ARCHIVED"]).optional(),
  })
  .strict();
const MovementBody = z
  .object({
    kind: z.enum(["RECEIPT", "ISSUE", "WRITE_OFF", "ADJUSTMENT"]),
    date,
    quantity,
    unitCost: z.string().trim().max(24, "Use a cost like 125.50").nullish(),
    counterAccountId: z.string().uuid("Choose the other account").nullish(),
    reference: text(60),
    note: text(500),
  })
  .strict();
const ReverseBody = z
  .object({
    date,
    reason: z
      .string()
      .trim()
      .min(1, "Say why it is being reversed")
      .max(500, "Keep it under 500 characters"),
  })
  .strict();
const ListQuery = z.object({ archived: z.enum(["true", "false"]).optional() });
const ValuationQuery = z.object({ asOf: date.optional() });

@ApiTags("inventory")
@ApiBearerAuth()
@Controller("v1/orgs/:orgId/inventory")
export class InventoryController {
  constructor(private readonly inventory: InventoryService) {}

  /** Stock items with quantity on hand, value at average cost and what is below its reorder level. */
  @Get("items")
  @RequirePermission("journals.read")
  list(
    @CurrentOrg() org: OrgContext,
    @Query(new ZodPipe(ListQuery)) q: z.infer<typeof ListQuery>,
  ) {
    return this.inventory.list(org, { includeArchived: q.archived === "true" });
  }

  /** Accounts the forms offer, by role. */
  @Get("accounts")
  @RequirePermission("journals.read")
  accounts() {
    return this.inventory.accountChoices();
  }

  /** Stock value at a date by item and by inventory account, against the ledger. */
  @Get("valuation")
  @RequirePermission("journals.read")
  valuation(
    @CurrentOrg() org: OrgContext,
    @Query(new ZodPipe(ValuationQuery)) q: z.infer<typeof ValuationQuery>,
  ) {
    return this.inventory.valuation(org, q.asOf);
  }

  /** One item with every movement. */
  @Get("items/:id")
  @RequirePermission("journals.read")
  get(
    @CurrentOrg() org: OrgContext,
    @Param("id", new ZodPipe(id)) itemId: string,
  ) {
    return this.inventory.getItem(org, itemId);
  }

  /** Add a stock item (nothing on hand until a receipt or count). */
  @Post("items")
  @RequirePermission("accounts.manage")
  @ApiBody({ schema: openApi(ItemBody) })
  create(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(ItemBody)) b: z.infer<typeof ItemBody>,
  ) {
    return this.inventory.createItem(org, user.id, b);
  }

  /** Change an item's name, unit, cost of sales account or reorder level, or archive it. */
  @Put("items/:id")
  @RequirePermission("accounts.manage")
  @ApiBody({ schema: openApi(ItemChangeBody) })
  update(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("id", new ZodPipe(id)) itemId: string,
    @Body(new ZodPipe(ItemChangeBody)) b: z.infer<typeof ItemChangeBody>,
  ) {
    return this.inventory.updateItem(org, user.id, itemId, b);
  }

  /** Record a receipt, issue, write-off or stock count, and post its value. */
  @Post("items/:id/movements")
  @RequirePermission("journals.post")
  @ApiBody({ schema: openApi(MovementBody) })
  move(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("id", new ZodPipe(id)) itemId: string,
    @Body(new ZodPipe(MovementBody)) b: z.infer<typeof MovementBody>,
  ) {
    return this.inventory.move(org, user.id, itemId, b);
  }

  /** Reverse the item's latest movement. */
  @Post("items/:id/reverse")
  @HttpCode(200)
  @RequirePermission("journals.post")
  @ApiBody({ schema: openApi(ReverseBody) })
  reverse(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("id", new ZodPipe(id)) itemId: string,
    @Body(new ZodPipe(ReverseBody)) b: z.infer<typeof ReverseBody>,
  ) {
    return this.inventory.reverseLatest(org, user.id, itemId, b);
  }
}
