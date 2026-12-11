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
import { WarehousesService } from "./warehouses.service";
import { LandedCostsService } from "./landed-costs.service";
import { StockReturnsService } from "./stock-returns.service";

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
    costingMethod: z.enum(["AVERAGE", "FIFO", "BATCH", "STANDARD"], { message: "Choose average, FIFO, batch or standard costing" }).optional(),
    standardCost: z.string().trim().max(24, "Use a cost like 125.50").nullish(),
    varianceAccountId: z.string().uuid("Choose the variance account").nullish(),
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
    costingMethod: z.enum(["AVERAGE", "FIFO", "BATCH", "STANDARD"], { message: "Choose average, FIFO, batch or standard costing" }).optional(),
    standardCost: z.string().trim().max(24, "Use a cost like 125.50").nullish(),
    varianceAccountId: z.string().uuid("Choose the variance account").nullish(),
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
    warehouseId: z.string().uuid("Choose a warehouse").nullish(),
    batch: text(40),
    projectId: z.string().uuid("Choose the job or project").nullish(),
  })
  .strict();
const StandardBody = z
  .object({
    standardCost: z.string().trim().max(24, "Use a cost like 125.50"),
    date,
    reason: z.string().trim().min(1, "Say why the standard cost is changing").max(500, "Keep it under 500 characters"),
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

  /** Revise a standard-costed item's standard cost (INV-011); stock on hand is revalued. */
  @Post("items/:id/standard-cost")
  @HttpCode(200)
  @RequirePermission("journals.post")
  @ApiBody({ schema: openApi(StandardBody) })
  reviseStandard(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("id", new ZodPipe(id)) itemId: string,
    @Body(new ZodPipe(StandardBody)) b: z.infer<typeof StandardBody>,
  ) {
    return this.inventory.reviseStandard(org, user.id, itemId, b);
  }
}

const WarehouseBody = z
  .object({
    code: z.string().trim().min(1, "Give the warehouse a code").max(40, "Keep the code under 40 characters"),
    name: z.string().trim().min(1, "Give the warehouse a name").max(200, "Keep the name under 200 characters"),
    address: text(500),
  })
  .strict();
const WarehouseChangeBody = z
  .object({
    name: z.string().trim().max(200, "Keep the name under 200 characters").optional(),
    address: text(500),
    status: z.enum(["ACTIVE", "ARCHIVED"]).optional(),
  })
  .strict();
const TransferBody = z
  .object({
    fromWarehouseId: z.string().uuid("Choose where the stock is").nullable(),
    toWarehouseId: z.string().uuid("Choose where the stock goes"),
    quantity,
    date,
    note: text(500),
  })
  .strict();
const CancelBody = z.object({ reason: z.string().trim().min(1, "Say why the transfer is being cancelled").max(500, "Keep it under 500 characters") }).strict();
const wid = z.string().uuid("Not a warehouse id");

/** Warehouses and transfers between them (INV-004). */
@ApiTags("inventory")
@ApiBearerAuth()
@Controller("v1/orgs/:orgId/inventory")
export class WarehousesController {
  constructor(private readonly warehouses: WarehousesService) {}

  @Get("warehouses")
  @RequirePermission("journals.read")
  list(@CurrentOrg() org: OrgContext) {
    return this.warehouses.list(org);
  }

  @Get("warehouses/:id")
  @RequirePermission("journals.read")
  get(@CurrentOrg() org: OrgContext, @Param("id", new ZodPipe(wid)) warehouseId: string) {
    return this.warehouses.get(org, warehouseId);
  }

  @Post("warehouses")
  @RequirePermission("accounts.manage")
  @ApiBody({ schema: openApi(WarehouseBody) })
  create(@CurrentOrg() org: OrgContext, @CurrentUser() user: AuthUser, @Body(new ZodPipe(WarehouseBody)) b: z.infer<typeof WarehouseBody>) {
    return this.warehouses.create(org, user.id, b);
  }

  @Put("warehouses/:id")
  @RequirePermission("accounts.manage")
  @ApiBody({ schema: openApi(WarehouseChangeBody) })
  update(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("id", new ZodPipe(wid)) warehouseId: string,
    @Body(new ZodPipe(WarehouseChangeBody)) b: z.infer<typeof WarehouseChangeBody>,
  ) {
    return this.warehouses.update(org, user.id, warehouseId, b);
  }

  /** Move stock of an item between warehouses; nothing posts, the value moves with it. */
  @Post("items/:id/transfers")
  @RequirePermission("journals.post")
  @ApiBody({ schema: openApi(TransferBody) })
  transfer(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("id", new ZodPipe(id)) itemId: string,
    @Body(new ZodPipe(TransferBody)) b: z.infer<typeof TransferBody>,
  ) {
    return this.warehouses.transfer(org, user.id, itemId, b);
  }

  @Post("items/:id/transfers/:transferId/cancel")
  @HttpCode(200)
  @RequirePermission("journals.post")
  @ApiBody({ schema: openApi(CancelBody) })
  async cancel(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("id", new ZodPipe(id)) itemId: string,
    @Param("transferId", new ZodPipe(z.string().uuid("Not a transfer id"))) transferId: string,
    @Body(new ZodPipe(CancelBody)) b: z.infer<typeof CancelBody>,
  ) {
    await this.warehouses.cancelTransfer(org, user.id, itemId, transferId, b.reason);
    return { ok: true };
  }
}

const LandedCostBody = z
  .object({
    date,
    description: z.string().trim().min(1, "Say what the cost is, such as freight or customs duty").max(200, "Keep it under 200 characters"),
    amount: z.string().trim().max(24, "Use an amount like 1500.50"),
    basis: z.enum(["VALUE", "QUANTITY"], { message: "Spread it by value or by quantity" }),
    counterAccountId: z.string().uuid("Choose where it was paid from or is owed"),
    reference: text(60),
    receiptIds: z.array(z.string().uuid("Not a receipt id")).min(1, "Choose the receipts the cost relates to").max(100),
  })
  .strict();
const ReceiptsQuery = z.object({ days: z.coerce.number().int().min(7).max(366).optional() });

/** Landed costs spread over stock receipts (INV-009). */
@ApiTags("inventory")
@ApiBearerAuth()
@Controller("v1/orgs/:orgId/inventory/landed-costs")
export class LandedCostsController {
  constructor(private readonly landed: LandedCostsService) {}

  @Get()
  @RequirePermission("journals.read")
  list(@CurrentOrg() org: OrgContext) {
    return this.landed.list(org);
  }

  /** Recent receipts a landed cost can be added to. */
  @Get("receipts")
  @RequirePermission("journals.read")
  receipts(@CurrentOrg() org: OrgContext, @Query(new ZodPipe(ReceiptsQuery)) q: z.infer<typeof ReceiptsQuery>) {
    return this.landed.receipts(org, q.days);
  }

  @Post()
  @RequirePermission("journals.post")
  @ApiBody({ schema: openApi(LandedCostBody) })
  post(@CurrentOrg() org: OrgContext, @CurrentUser() user: AuthUser, @Body(new ZodPipe(LandedCostBody)) b: z.infer<typeof LandedCostBody>) {
    return this.landed.post(org, user.id, b);
  }
}

const ReturnBody = z
  .object({
    kind: z.enum(["CUSTOMER", "VENDOR"], { message: "Say whether a customer returned the goods or they go back to the vendor" }),
    movementId: z.string().uuid("Choose the movement the goods are returned against"),
    quantity,
    date,
    reference: text(60),
    note: text(500),
    warehouseId: z.string().uuid("Choose a warehouse").nullish(),
  })
  .strict();

/** Customer returns and returns to vendors of stock (INV-006, INV-007). */
@ApiTags("inventory")
@ApiBearerAuth()
@Controller("v1/orgs/:orgId/inventory/items/:id/returns")
export class StockReturnsController {
  constructor(private readonly returns: StockReturnsService) {}

  @Post()
  @RequirePermission("journals.post")
  @ApiBody({ schema: openApi(ReturnBody) })
  post(
    @CurrentOrg() org: OrgContext,
    @CurrentUser() user: AuthUser,
    @Param("id", new ZodPipe(id)) itemId: string,
    @Body(new ZodPipe(ReturnBody)) b: z.infer<typeof ReturnBody>,
  ) {
    return this.returns.post(org, user.id, itemId, b);
  }
}
