import { Injectable } from "@nestjs/common";
import {
  batchBalances,
  costLayers,
  D,
  layersAgree,
  type CostingMethod,
  type CostLayer,
} from "@talk2tax/accounting-engine";
import { fromDbDate } from "../common/dates";
import { DocumentStoreService } from "../common/document-store.service";
import { StockItemDoc, stockMovements } from "../db/collections/inventory";

/**
 * Cost layers of FIFO and batch items (INV-010/013; engine cost-layers.ts): rebuilt from the
 * item's live movements since its costing method was set. Average items have none.
 */
@Injectable()
export class CostLayersService {
  constructor(private readonly store: DocumentStoreService) {}

  methodOf(item: Pick<StockItemDoc, "costingMethod">): CostingMethod {
    return item.costingMethod ?? "AVERAGE";
  }

  async layers(item: StockItemDoc): Promise<CostLayer[]> {
    const m = this.methodOf(item);
    if (m !== "FIFO" && m !== "BATCH") return [];
    const filter: Record<string, unknown> = {
      itemId: item.id,
      reversedAt: null,
    };
    if (item.costingSince) filter.createdAt = { $gt: item.costingSince };
    const moves = await this.store
      .collection(stockMovements)
      .find(filter, { sort: { date: 1, createdAt: 1 } });
    return costLayers(
      moves.map((m) => ({
        id: m.id,
        date: fromDbDate(m.date),
        quantity: m.quantity,
        value: m.value,
        batch: m.batch ?? null,
        addsTo:
          m.kind === "LANDED_COST" ? (m.landedCost?.receiptId ?? null) : null,
        draws: m.draws ?? null,
      })),
    );
  }

  /** What the item page shows: open layers with the movement that opened each, and batch totals. */
  async describe(item: StockItemDoc, scale: number) {
    const method = this.methodOf(item);
    if (method !== "FIFO" && method !== "BATCH")
      return {
        costingMethod: method,
        layers: [],
        batches: [],
        layersAgree: true,
      };
    const layers = await this.layers(item);
    const numbers = new Map(
      (
        await this.store
          .collection(stockMovements)
          .find({ id: { $in: layers.map((l) => l.id) } })
      ).map((m) => [m.id, m.number]),
    );
    return {
      costingMethod: method,
      layers: layers.map((l) => ({
        movementId: l.id,
        number: numbers.get(l.id) ?? "",
        date: l.date,
        batch: l.batch,
        received: l.received.toFixed(),
        quantity: l.quantity.toFixed(),
        value: l.value.toFixed(scale),
        unitCost: l.quantity.gt(0)
          ? l.value
              .dividedBy(l.quantity)
              .toDecimalPlaces(Math.max(scale, 4))
              .toFixed(Math.max(scale, 4))
          : new D(0).toFixed(Math.max(scale, 4)),
      })),
      batches: method === "BATCH" ? batchBalances(layers, scale) : [],
      layersAgree: layersAgree(layers, item),
    };
  }
}
