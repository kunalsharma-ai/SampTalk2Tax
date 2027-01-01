"use client";
import { useQuery } from "@tanstack/react-query";
import {
  Badge,
  Card,
  CardHeader,
  Field,
  Select,
  Stat,
  Table,
  Td,
  Th,
  Tr,
} from "@talk2tax/ui";
import { useState } from "react";
import { ErrorAlert } from "@/components/budgets/error-alert";
import { PageHeader } from "@/components/shell";
import { api } from "@/lib/api";
import { dateTime } from "@/lib/format";

type Report = {
  days: number;
  from: string;
  to: string;
  organisations: {
    total: number;
    active: number;
    activeBefore: number;
    new: number;
  };
  people: {
    activeLastDay: number;
    activeLast7Days: number;
    activeLast30Days: number;
    newInWindow: number;
  };
  areas: {
    area: string;
    organisations: number;
    share: string;
    actions: number;
    previousOrganisations: number;
    change: number;
  }[];
  unmapped: { action: string; count: number }[];
};

/** Product analytics (ADMIN-016): counts from the audit trail, no organisation named. */
export default function AdminProductAnalyticsPage() {
  const [days, setDays] = useState("30");
  const q = useQuery({
    queryKey: ["admin-product-analytics", days],
    queryFn: () => api<Report>(`/v1/admin/product-analytics?days=${days}`),
  });
  const r = q.data;
  return (
    <>
      <PageHeader
        title="Product analytics"
        description="Which parts of Talk2Tax organisations use, counted from what members did (the audit trail). Counts only: no organisation is named and no record is read. Platform staff and support actions are left out."
      />
      <div className="mb-4 max-w-xs">
        <Field label="Period">
          {(p) => (
            <Select
              {...p}
              value={days}
              onChange={(e) => setDays(e.target.value)}
            >
              <option value="7">Last 7 days</option>
              <option value="30">Last 30 days</option>
              <option value="90">Last 90 days</option>
            </Select>
          )}
        </Field>
      </div>
      <ErrorAlert title="Could not load product analytics" error={q.error} />
      {r ? (
        <div className="flex flex-col gap-4">
          <div className="grid gap-4 md:grid-cols-4">
            <Stat
              label="Active organisations"
              value={`${r.organisations.active} of ${r.organisations.total}`}
            />
            <Stat
              label="New organisations"
              value={String(r.organisations.new)}
            />
            <Stat
              label="People active today"
              value={String(r.people.activeLastDay)}
            />
            <Stat
              label="People active in 30 days"
              value={String(r.people.activeLast30Days)}
            />
          </div>
          <Card>
            <CardHeader
              title="Use by product area"
              description={`Organisations that did something in each area from ${dateTime(r.from)} to ${dateTime(r.to)}, against the ${r.days} days before. Share is of the ${r.organisations.active} active organisations.`}
            />
            <Table aria-label="Use by product area">
              <thead>
                <tr>
                  <Th>Area</Th>
                  <Th className="num">Organisations</Th>
                  <Th className="num">Share</Th>
                  <Th className="num">Actions</Th>
                  <Th className="num">Before</Th>
                  <Th className="num">Change</Th>
                </tr>
              </thead>
              <tbody>
                {r.areas.map((a) => (
                  <Tr key={a.area}>
                    <Td>{a.area}</Td>
                    <Td className="num">{a.organisations}</Td>
                    <Td className="num">{a.share}%</Td>
                    <Td className="num">{a.actions}</Td>
                    <Td className="num">{a.previousOrganisations}</Td>
                    <Td className="num">
                      {a.change === 0 ? (
                        "—"
                      ) : (
                        <Badge tone={a.change > 0 ? "positive" : "warning"}>
                          {a.change > 0 ? `+${a.change}` : a.change}
                        </Badge>
                      )}
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </Card>
          {r.unmapped.length ? (
            <Card>
              <CardHeader
                title="Actions without an area"
                description="Most used actions that no product area claims yet. Add them to the area map in the engine (product-analytics.ts)."
              />
              <Table aria-label="Actions without an area">
                <thead>
                  <tr>
                    <Th>Action</Th>
                    <Th className="num">Times</Th>
                  </tr>
                </thead>
                <tbody>
                  {r.unmapped.map((u) => (
                    <Tr key={u.action}>
                      <Td className="font-mono text-xs">{u.action}</Td>
                      <Td className="num">{u.count}</Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            </Card>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
