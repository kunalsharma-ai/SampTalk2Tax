"use client";
import { Button, Card, EmptyState } from "@talk2tax/ui";
import Link from "next/link";

/** Shown on GST pages until the organisation's GST registration is set up, instead of a failed request. */
export function GstNotSetUp({ orgId, children }: { orgId: string; children: string }) {
  return (
    <Card>
      <EmptyState
        title="GST is not set up"
        action={
          <Link href={`/orgs/${orgId}/settings/gst`}>
            <Button>Set up GST</Button>
          </Link>
        }
      >
        {children}
      </EmptyState>
    </Card>
  );
}
