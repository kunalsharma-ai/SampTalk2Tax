"use client";
import { Badge, Card, CardHeader, Table, Td, Th, Tr } from "@talk2tax/ui";
import { Money } from "@/components/money";
import { date } from "@/lib/format";
import { COSTING_LABEL, type StockItemDetail } from "@/lib/inventory";

/**
 * The open cost layers of a FIFO or batch item (INV-010/013): each receipt still holding stock,
 * oldest first, with what is left of it and at what cost. Batch items also show totals per batch.
 */
export function CostLayersCard({
  i,
  cur,
}: {
  i: StockItemDetail;
  cur: string;
}) {
  if (i.costingMethod !== "FIFO" && i.costingMethod !== "BATCH") return null;
  return (
    <Card className="mt-4 overflow-x-auto">
      <div className="p-4 pb-0">
        <CardHeader
          title="Cost layers"
          description={`${COSTING_LABEL[i.costingMethod]}. Each receipt still in stock, oldest first: ${
            i.costingMethod === "FIFO"
              ? "issues take from the top."
              : "issues take from the batch you choose."
          }`}
          actions={
            i.layersAgree ? (
              <Badge tone="positive">Agrees with the item</Badge>
            ) : (
              <Badge tone="negative">Differs from the item</Badge>
            )
          }
        />
      </div>
      {i.costingMethod === "BATCH" && i.batches.length ? (
        <Table aria-label="Batches on hand">
          <thead>
            <tr>
              <Th>Batch</Th>
              <Th numeric>On hand</Th>
              <Th numeric>Unit cost</Th>
              <Th numeric>Value</Th>
            </tr>
          </thead>
          <tbody>
            {i.batches.map((b) => (
              <Tr key={b.batch}>
                <Td>{b.batch}</Td>
                <Td numeric className="num">
                  {b.quantity} {i.unit}
                </Td>
                <Td numeric>
                  <Money value={b.unitCost} currency={cur} />
                </Td>
                <Td numeric>
                  <Money value={b.value} currency={cur} />
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      ) : null}
      <Table aria-label="Cost layers">
        <thead>
          <tr>
            <Th>Came in</Th>
            <Th>Movement</Th>
            <Th>Batch</Th>
            <Th numeric>Received</Th>
            <Th numeric>Left</Th>
            <Th numeric>Unit cost</Th>
            <Th numeric>Value</Th>
          </tr>
        </thead>
        <tbody>
          {i.layers.map((l) => (
            <Tr key={l.movementId}>
              <Td className="whitespace-nowrap">{date(l.date)}</Td>
              <Td>{l.number}</Td>
              <Td>{l.batch ?? "—"}</Td>
              <Td numeric className="num">
                {l.received}
              </Td>
              <Td numeric className="num">
                {l.quantity}
              </Td>
              <Td numeric>
                <Money value={l.unitCost} currency={cur} />
              </Td>
              <Td numeric>
                <Money value={l.value} currency={cur} />
              </Td>
            </Tr>
          ))}
        </tbody>
      </Table>
      {!i.layers.length ? (
        <p className="p-4 text-sm text-fg-muted">
          Nothing on hand: the next receipt opens the first layer.
        </p>
      ) : null}
    </Card>
  );
}
