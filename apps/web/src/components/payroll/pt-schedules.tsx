"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { INDIA_STATES } from "@talk2tax/tax-engine";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  Field,
  Input,
  Select,
  Table,
  Td,
  Textarea,
  Th,
} from "@talk2tax/ui";
import { useState } from "react";
import { api } from "@/lib/api";
import { money } from "@/lib/format";

interface Slab {
  above: string | null;
  monthly: string;
  february?: string;
}
interface Schedule {
  id: string;
  stateCode: string;
  state: string;
  effectiveFrom: string;
  slabs: { GENERAL: Slab[]; WOMAN: Slab[] };
  source: string;
  status: "ACTIVE" | "WITHDRAWN";
  withdrawnReason: string | null;
}
interface ScheduleList {
  builtIn: { stateCode: string; state: string }[];
  schedules: Schedule[];
  uncovered: { stateCode: string; state: string; employees: number }[];
}

/** "15000 150" or "25000 200 300" (February) or "- 100" (every salary), one slab a line. */
export function parseSlabs(text: string): {
  slabs: Slab[];
  error: string | null;
} {
  const slabs: Slab[] = [];
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  for (const [i, line] of lines.entries()) {
    const parts = line.split(/[\s,]+/);
    if (parts.length < 2 || parts.length > 3)
      return {
        slabs,
        error: `Line ${i + 1}: write the salary it starts above, then the monthly tax, then the February tax if different`,
      };
    const [above, monthly, february] = parts as [
      string,
      string,
      string | undefined,
    ];
    slabs.push({
      above: above === "-" ? null : above,
      monthly,
      ...(february ? { february } : {}),
    });
  }
  return { slabs, error: null };
}

const describe = (slabs: Slab[]) =>
  slabs.length
    ? slabs
        .map(
          (s) =>
            `${money(s.monthly, "INR")}${s.above ? ` above ${money(s.above, "INR")}` : ""}${s.february ? ` (${money(s.february, "INR")} in February)` : ""}`,
        )
        .join("; ")
    : "Same as general";

/** Professional tax slabs for states that are not built in (PAY-025). */
export function PtSchedulesCard({
  orgId,
  canManage,
}: {
  orgId: string;
  canManage: boolean;
}) {
  const qc = useQueryClient();
  const key = ["pt-schedules", orgId];
  const list = useQuery({
    queryKey: key,
    queryFn: () => api<ScheduleList>(`/v1/orgs/${orgId}/payroll/pt-schedules`),
  });
  const [open, setOpen] = useState(false);
  const [stateCode, setStateCode] = useState("");
  const [effectiveFrom, setEffectiveFrom] = useState("");
  const [general, setGeneral] = useState("");
  const [woman, setWoman] = useState("");
  const [source, setSource] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [withdrawing, setWithdrawing] = useState<Schedule | null>(null);
  const [reason, setReason] = useState("");
  const done = async () => {
    await qc.invalidateQueries({ queryKey: key });
  };
  const add = useMutation({
    mutationFn: (body: {
      stateCode: string;
      effectiveFrom: string;
      slabs: { GENERAL: Slab[]; WOMAN: Slab[] };
      source: string;
    }) =>
      api(`/v1/orgs/${orgId}/payroll/pt-schedules`, { method: "POST", body }),
    onSuccess: async () => {
      setOpen(false);
      setGeneral("");
      setWoman("");
      setSource("");
      await done();
    },
  });
  const withdraw = useMutation({
    mutationFn: (s: Schedule) =>
      api(`/v1/orgs/${orgId}/payroll/pt-schedules/${s.id}/withdraw`, {
        method: "POST",
        body: { reason },
      }),
    onSuccess: async () => {
      setWithdrawing(null);
      setReason("");
      await done();
    },
  });
  const submit = () => {
    const g = parseSlabs(general);
    const w = parseSlabs(woman);
    const error = g.error ?? w.error;
    setFormError(error);
    if (error) return;
    add.mutate({
      stateCode,
      effectiveFrom,
      slabs: { GENERAL: g.slabs, WOMAN: w.slabs },
      source,
    });
  };
  const l = list.data;
  const builtIn = new Set(l?.builtIn.map((b) => b.stateCode) ?? []);
  return (
    <Card className="mt-6">
      <CardHeader
        title="Professional tax for other states"
        description="Maharashtra is built in. For employees working in another state, enter that state's slabs from its Act with the source; pay runs deduct them from the month they apply. Talk2Tax checks the shape and the Rs 2,500 yearly limit, not the rates."
        actions={
          canManage && !open ? (
            <Button size="sm" onClick={() => setOpen(true)}>
              Add a state
            </Button>
          ) : null
        }
      />
      <div className="flex flex-col gap-4 px-5 pb-5">
        {list.error ? (
          <Alert title="Could not load the schedules">
            {list.error.message}
          </Alert>
        ) : null}
        {l?.uncovered.length ? (
          <Alert
            tone="warning"
            title="No professional tax is deducted in these states"
          >
            {l.uncovered
              .map(
                (u) =>
                  `${u.state} (${u.employees} employee${u.employees === 1 ? "" : "s"})`,
              )
              .join(", ")}
            . Add their slabs if professional tax applies there.
          </Alert>
        ) : null}
        {open ? (
          <div className="grid gap-4 rounded-md border border-border p-4 md:grid-cols-2">
            <Field label="State">
              {(p) => (
                <Select
                  {...p}
                  value={stateCode}
                  onChange={(e) => setStateCode(e.target.value)}
                >
                  <option value="">Choose a state</option>
                  {INDIA_STATES.filter((s) => !builtIn.has(s.code)).map((s) => (
                    <option key={s.code} value={s.code}>
                      {s.name}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="Applies from (month)" hint="Like 2027-04">
              {(p) => (
                <Input
                  {...p}
                  type="month"
                  value={effectiveFrom}
                  onChange={(e) => setEffectiveFrom(e.target.value)}
                />
              )}
            </Field>
            <Field
              label="Slabs"
              hint="One a line: monthly salary it starts above, monthly tax, February tax if different. Use - for every salary."
            >
              {(p) => (
                <Textarea
                  {...p}
                  rows={4}
                  placeholder={"15000 150\n25000 200 300"}
                  value={general}
                  onChange={(e) => setGeneral(e.target.value)}
                />
              )}
            </Field>
            <Field
              label="Slabs for women (optional)"
              hint="Only if the state has separate slabs for women"
            >
              {(p) => (
                <Textarea
                  {...p}
                  rows={4}
                  value={woman}
                  onChange={(e) => setWoman(e.target.value)}
                />
              )}
            </Field>
            <div className="md:col-span-2">
              <Field
                label="Source"
                hint="The Act, schedule entry and amendment the slabs come from"
              >
                {(p) => (
                  <Input
                    {...p}
                    value={source}
                    onChange={(e) => setSource(e.target.value)}
                  />
                )}
              </Field>
            </div>
            {formError || add.error ? (
              <div className="md:col-span-2">
                <Alert title="Not saved">
                  {formError ?? add.error?.message}
                </Alert>
              </div>
            ) : null}
            <div className="flex gap-2 md:col-span-2">
              <Button
                loading={add.isPending}
                disabled={
                  !stateCode ||
                  !effectiveFrom ||
                  !general.trim() ||
                  !source.trim()
                }
                onClick={submit}
              >
                Save schedule
              </Button>
              <Button variant="ghost" onClick={() => setOpen(false)}>
                Cancel
              </Button>
            </div>
          </div>
        ) : null}
        {l ? (
          <div className="overflow-x-auto">
            <Table
              className="min-w-[760px]"
              aria-label="Professional tax schedules"
            >
              <thead>
                <tr>
                  <Th>State</Th>
                  <Th>From</Th>
                  <Th>Slabs</Th>
                  <Th>Source</Th>
                  <Th>Status</Th>
                  <Th />
                </tr>
              </thead>
              <tbody>
                {l.schedules.map((s) => (
                  <tr key={s.id}>
                    <Td>{s.state}</Td>
                    <Td className="num">{s.effectiveFrom}</Td>
                    <Td className="text-sm">
                      {describe(s.slabs.GENERAL)}
                      {s.slabs.WOMAN.length ? (
                        <span className="block text-xs text-fg-muted">
                          Women: {describe(s.slabs.WOMAN)}
                        </span>
                      ) : null}
                    </Td>
                    <Td className="text-xs text-fg-muted">{s.source}</Td>
                    <Td>
                      {s.status === "ACTIVE" ? (
                        <Badge tone="positive">In use</Badge>
                      ) : (
                        <Badge>
                          Withdrawn
                          {s.withdrawnReason ? `: ${s.withdrawnReason}` : ""}
                        </Badge>
                      )}
                    </Td>
                    <Td className="text-right">
                      {canManage && s.status === "ACTIVE" ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label={`Withdraw ${s.state} from ${s.effectiveFrom}`}
                          onClick={() => setWithdrawing(s)}
                        >
                          Withdraw
                        </Button>
                      ) : null}
                    </Td>
                  </tr>
                ))}
                {!l.schedules.length ? (
                  <tr>
                    <Td colSpan={6} className="py-6 text-center text-fg-muted">
                      No other states entered.
                    </Td>
                  </tr>
                ) : null}
              </tbody>
            </Table>
          </div>
        ) : null}
        {withdrawing ? (
          <div className="flex flex-wrap items-end gap-2 rounded-md border border-border p-4">
            <Field
              label={`Why withdraw ${withdrawing.state} from ${withdrawing.effectiveFrom}?`}
            >
              {(p) => (
                <Input
                  {...p}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              )}
            </Field>
            <Button
              variant="secondary"
              loading={withdraw.isPending}
              disabled={!reason.trim()}
              onClick={() => withdraw.mutate(withdrawing)}
            >
              Withdraw schedule
            </Button>
            <Button variant="ghost" onClick={() => setWithdrawing(null)}>
              Cancel
            </Button>
            {withdraw.error ? (
              <Alert title="Not withdrawn">{withdraw.error.message}</Alert>
            ) : null}
          </div>
        ) : null}
      </div>
    </Card>
  );
}
