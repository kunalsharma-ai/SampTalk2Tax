"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Button,
  Card,
  CardHeader,
  Select,
  Table,
  Td,
  Th,
  Tr,
} from "@talk2tax/ui";
import { useState } from "react";
import { ErrorAlert } from "@/components/budgets/error-alert";
import { Money } from "@/components/money";
import { api } from "@/lib/api";
import { dateTime } from "@/lib/format";

export interface SubscriptionEntities {
  offer: {
    currency: string;
    monthly: string;
    annual: string;
    maxEntities: number;
  } | null;
  coveredBy: { orgId: string; name: string; since: string } | null;
  entities: {
    orgId: string;
    name: string;
    since: string;
    addedBy: string;
    price: string | null;
  }[];
  interval: "MONTHLY" | "ANNUAL";
  renewalTotal: string;
  candidates: { orgId: string; name: string; refusal: string | null }[];
  canManage: boolean;
}

/**
 * Multi-entity add-ons (SUBS-021): the other organisations this subscription pays for, or the one
 * paying for this organisation. Adding needs an owner of both organisations.
 */
export function EntitiesCard({
  orgId,
  manage,
  onChanged,
}: {
  orgId: string;
  manage: boolean;
  onChanged: () => void;
}) {
  const qc = useQueryClient();
  const url = `/v1/orgs/${orgId}/subscription/entities`;
  const key = ["subscription-entities", orgId];
  const q = useQuery({
    queryKey: key,
    queryFn: () => api<SubscriptionEntities>(url),
  });
  const [chosen, setChosen] = useState("");
  const done = (r: SubscriptionEntities) => {
    qc.setQueryData(key, r);
    setChosen("");
    onChanged();
  };
  const add = useMutation({
    mutationFn: () =>
      api<SubscriptionEntities>(url, {
        method: "POST",
        body: { orgId: chosen },
      }),
    onSuccess: done,
  });
  const remove = useMutation({
    mutationFn: (id: string) =>
      api<SubscriptionEntities>(`${url}/${id}`, { method: "DELETE" }),
    onSuccess: done,
  });
  const leave = useMutation({
    mutationFn: () =>
      api<SubscriptionEntities>(`/v1/orgs/${orgId}/subscription/covered-by`, {
        method: "DELETE",
      }),
    onSuccess: done,
  });
  const d = q.data;
  if (!d)
    return <ErrorAlert title="Could not load the entities" error={q.error} />;
  if (!d.coveredBy && !d.offer && !d.entities.length) return null;
  const per = d.interval === "ANNUAL" ? "year" : "month";
  const addable = d.candidates.filter((c) => !c.refusal);
  return (
    <Card className="mb-6" aria-label="Other entities">
      <CardHeader
        title="Other entities"
        description={
          d.offer
            ? `Put your other organisations, such as group companies or separately registered branches, on this subscription for ${d.offer.currency} ${d.offer.monthly} a month or ${d.offer.annual} a year each. Each uses this plan and its add-on modules, and is charged as a line on this subscription's renewal invoice.`
            : "The organisations this subscription pays for."
        }
      />
      <div className="px-5 pb-5">
        {d.coveredBy ? (
          <>
            <Alert
              tone="accent"
              title={`On ${d.coveredBy.name}’s subscription`}
            >
              This organisation uses {d.coveredBy.name}’s plan and is paid for
              there, since {dateTime(d.coveredBy.since)}. Leaving keeps it
              running to the end of the period already paid for; after that it
              needs a plan of its own.
            </Alert>
            {manage ? (
              <div className="mt-3">
                <Button
                  size="sm"
                  variant="secondary"
                  loading={leave.isPending}
                  onClick={() => leave.mutate()}
                >
                  Leave {d.coveredBy.name}’s subscription
                </Button>
              </div>
            ) : null}
          </>
        ) : (
          <>
            {d.entities.length ? (
              <Table>
                <thead>
                  <tr>
                    <Th>Organisation</Th>
                    <Th>Added</Th>
                    <Th numeric>Each {per}</Th>
                    <Th>
                      <span className="sr-only">Take off</span>
                    </Th>
                  </tr>
                </thead>
                <tbody>
                  {d.entities.map((e) => (
                    <Tr key={e.orgId}>
                      <Td>{e.name}</Td>
                      <Td className="text-sm">
                        {dateTime(e.since)} by {e.addedBy}
                      </Td>
                      <Td numeric>
                        {e.price && d.offer ? (
                          <Money value={e.price} currency={d.offer.currency} />
                        ) : (
                          "—"
                        )}
                      </Td>
                      <Td className="text-right">
                        {manage ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            loading={
                              remove.isPending && remove.variables === e.orgId
                            }
                            onClick={() => remove.mutate(e.orgId)}
                          >
                            Take off
                          </Button>
                        ) : null}
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            ) : (
              <p className="text-sm text-fg-muted">
                No other organisations on this subscription.
              </p>
            )}
            {d.entities.length && d.offer ? (
              <p className="mt-2 text-sm">
                Added to each renewal:{" "}
                <Money value={d.renewalTotal} currency={d.offer.currency} /> a{" "}
                {per}. Taking one off keeps it running to the end of the period
                already paid for.
              </p>
            ) : null}
            {d.canManage && d.offer ? (
              d.candidates.length ? (
                <div className="mt-4 flex flex-wrap items-end gap-3">
                  <label className="flex flex-col gap-1 text-sm">
                    Organisation to add
                    <Select
                      value={chosen}
                      onChange={(e) => setChosen(e.target.value)}
                    >
                      <option value="">Choose…</option>
                      {d.candidates.map((c) => (
                        <option
                          key={c.orgId}
                          value={c.orgId}
                          disabled={!!c.refusal}
                        >
                          {c.name}
                          {c.refusal ? ` (${c.refusal})` : ""}
                        </option>
                      ))}
                    </Select>
                  </label>
                  <Button
                    size="sm"
                    disabled={!chosen}
                    loading={add.isPending}
                    onClick={() => add.mutate()}
                  >
                    Add to this subscription
                  </Button>
                  {!addable.length ? (
                    <p className="basis-full text-xs text-fg-muted">
                      {d.candidates[0].refusal}
                    </p>
                  ) : null}
                </div>
              ) : (
                <p className="mt-3 text-xs text-fg-muted">
                  You own no other organisation that could be added.
                </p>
              )
            ) : d.offer && !d.canManage ? (
              <p className="mt-3 text-xs text-fg-muted">
                Owners add their other organisations.
              </p>
            ) : null}
          </>
        )}
        <div className="mt-3">
          <ErrorAlert
            title="Not changed"
            error={add.error ?? remove.error ?? leave.error}
          />
        </div>
      </div>
    </Card>
  );
}
