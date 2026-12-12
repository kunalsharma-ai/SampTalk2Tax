"use client";
import { chartCursor, chartSeries } from "@talk2tax/design-system";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { money } from "@/lib/format";
import { isMotionReduced } from "@/lib/motion";

export interface TrendPoint {
  month: string;
  revenue: string | null;
  expenses: string | null;
  netProfit: string | null;
  forecast?: boolean;
}

/**
 * Revenue and expenses by month with net profit, then the forecast months. Numbers become floats
 * only to place marks; tooltips show the exact decimal strings.
 */
export function CommandTrendChart({
  data,
  currency,
}: {
  data: TrendPoint[];
  currency: string;
}) {
  const rows = data.map((d) => ({
    label: `${new Date(`${d.month}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "short", year: "2-digit", timeZone: "UTC" })}${d.forecast ? " (f)" : ""}`,
    revenue: d.revenue === null ? null : Number(d.revenue), // not money
    expenses: d.expenses === null ? null : Number(d.expenses), // not money
    netProfit: d.netProfit === null ? null : Number(d.netProfit), // not money
    raw: d,
  }));
  const reducedMotion = isMotionReduced();
  const compact = new Intl.NumberFormat("en", {
    notation: "compact",
    maximumFractionDigits: 1,
  });
  return (
    <div
      className="h-72 w-full"
      role="img"
      aria-label="Revenue, expenses and net profit by month, then the forecast. The same figures are in the table below."
    >
      <ResponsiveContainer>
        <ComposedChart
          data={rows}
          margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
        >
          <CartesianGrid
            stroke="var(--t2t-border)"
            strokeDasharray="3 3"
            vertical={false}
          />
          <XAxis
            dataKey="label"
            stroke="var(--t2t-text-faint)"
            tickLine={false}
            axisLine={false}
            fontSize={12}
          />
          <YAxis
            stroke="var(--t2t-text-faint)"
            tickLine={false}
            axisLine={false}
            fontSize={12}
            tickFormatter={(v) => compact.format(v)}
            width={56}
          />
          <Tooltip
            cursor={{ fill: chartCursor }}
            contentStyle={{
              background: "var(--t2t-surface-raised)",
              border: "1px solid var(--t2t-border)",
              borderRadius: 10,
              fontSize: 12,
            }}
            labelStyle={{ color: "var(--t2t-text)" }}
            formatter={(_v, name, item) => {
              const raw = (item.payload as { raw: TrendPoint }).raw;
              const key =
                name === "Revenue"
                  ? "revenue"
                  : name === "Expenses"
                    ? "expenses"
                    : "netProfit";
              return [raw[key] === null ? "" : money(raw[key], currency), name];
            }}
          />
          <Legend
            wrapperStyle={{ fontSize: 12, color: "var(--t2t-text-muted)" }}
          />
          <Bar
            dataKey="revenue"
            name="Revenue"
            fill={chartSeries[0]}
            radius={[4, 4, 0, 0]}
            maxBarSize={28}
            isAnimationActive={!reducedMotion}
          />
          <Bar
            dataKey="expenses"
            name="Expenses"
            fill={chartSeries[1]}
            radius={[4, 4, 0, 0]}
            maxBarSize={28}
            isAnimationActive={!reducedMotion}
          />
          <Line
            dataKey="netProfit"
            name="Net profit"
            stroke={chartSeries[2]}
            strokeWidth={2}
            dot={{ r: 3 }}
            type="monotone"
            isAnimationActive={!reducedMotion}
            connectNulls
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
