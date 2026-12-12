"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Field,
  Input,
  Select,
  Table,
  Td,
  Th,
  Tr,
} from "@talk2tax/ui";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { ErrorAlert } from "@/components/budgets/error-alert";
import { PageHeader } from "@/components/shell";
import { api, uploadFile } from "@/lib/api";
import {
  expiryText,
  pct,
  type VaultDocument,
  type VaultList,
} from "@/lib/document-vault";
import { useOrg } from "@/lib/org";
import { can } from "@/lib/types";

/**
 * The financial document vault (DOC-001 to DOC-027): file a PDF or photo, find documents by what
 * they say, and see what waits for review or expires soon.
 */
export default function DocumentVaultPage() {
  const { org, orgId } = useOrg();
  const router = useRouter();
  const qc = useQueryClient();
  const [kind, setKind] = useState("");
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [review, setReview] = useState(false);
  const [title, setTitle] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const base = `/v1/orgs/${orgId}/document-vault`;
  const params = new URLSearchParams({
    ...(kind ? { kind } : {}),
    ...(q ? { q } : {}),
    ...(review ? { review: "true" } : {}),
  }).toString();
  const list = useQuery({
    queryKey: ["vault", orgId, params],
    queryFn: () => api<VaultList>(`${base}${params ? `?${params}` : ""}`),
  });
  const expiring = useQuery({
    queryKey: ["vault", orgId, "expiring"],
    queryFn: () => api<VaultList>(`${base}?expiringDays=60`),
  });
  const file = useMutation({
    mutationFn: (f: File) =>
      uploadFile<VaultDocument>(
        `${base}?fileName=${encodeURIComponent(f.name)}${title.trim() ? `&title=${encodeURIComponent(title.trim())}` : ""}`,
        f,
      ),
    onSuccess: (d) => {
      void qc.invalidateQueries({ queryKey: ["vault", orgId] });
      router.push(`/orgs/${orgId}/documents/vault/${d.id}`);
    },
  });
  if (!org) return null;
  const manage = can(org.role, "journals.create");
  return (
    <>
      <PageHeader
        title="Document vault"
        description="Contracts, agreements, invoices, statements, notices, certificates and other financial documents in one place. Each file is read for its kind, numbers, dates, clauses and payments; anything the reading is unsure of waits for you to confirm."
        actions={
          <Link href={`/orgs/${orgId}/documents`}>
            <Button variant="secondary">All attached files</Button>
          </Link>
        }
      />
      {manage ? (
        <Card className="mb-4 p-4">
          <CardHeader title="File a document" />
          <div className="flex flex-wrap items-end gap-3">
            <Field label="Title (optional)">
              {(x) => (
                <Input
                  {...x}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="From the file name"
                />
              )}
            </Field>
            <input
              ref={input}
              type="file"
              aria-label="Document file"
              accept="application/pdf,image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) file.mutate(f);
                e.target.value = "";
              }}
            />
            <Button
              loading={file.isPending}
              onClick={() => input.current?.click()}
            >
              Choose a file
            </Button>
          </div>
          <p className="mt-2 text-xs text-fg-faint">
            PDF, PNG, JPEG or WebP, up to 5 MB. PDFs are read from their text;
            photos and scans by OCR.
          </p>
          <ErrorAlert title="The document was not filed" error={file.error} />
        </Card>
      ) : null}
      {expiring.data?.documents.length ? (
        <Card className="mb-4 p-4">
          <CardHeader title="Expiring documents" />
          <ul
            className="flex flex-col gap-1 text-sm"
            aria-label="Expiring documents"
          >
            {expiring.data.documents.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center gap-2">
                <Badge
                  tone={d.expiry.state === "EXPIRED" ? "negative" : "warning"}
                >
                  {expiryText(d.expiry)}
                </Badge>
                <Link
                  className="text-accent hover:underline"
                  href={`/orgs/${orgId}/documents/vault/${d.id}`}
                >
                  {d.title}
                </Link>
                <span className="text-xs text-fg-muted">{d.kindLabel}</span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
      <Card className="overflow-x-auto p-4">
        <CardHeader title="Vault documents" />
        <form
          aria-label="Find documents"
          className="mb-3 grid grid-cols-1 gap-3 md:grid-cols-4"
          onSubmit={(e) => {
            e.preventDefault();
            setQ(search.trim());
          }}
        >
          <Field
            label="Search"
            hint="Words and their usual synonyms, such as bill for invoice."
          >
            {(x) => (
              <Input
                {...x}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="rent agreement"
              />
            )}
          </Field>
          <Field label="Kind">
            {(x) => (
              <Select
                {...x}
                value={kind}
                onChange={(e) => setKind(e.target.value)}
              >
                <option value="">Every kind</option>
                {list.data?.kinds.map((k) => (
                  <option key={k.key} value={k.key}>
                    {k.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <label className="flex items-end gap-2 pb-2 text-sm">
            <input
              type="checkbox"
              checked={review}
              onChange={(e) => setReview(e.target.checked)}
            />
            Needs review only
          </label>
          <div className="flex items-end">
            <Button type="submit" variant="secondary">
              Search
            </Button>
          </div>
        </form>
        <ErrorAlert title="Could not load the vault" error={list.error} />
        {list.data?.documents.length ? (
          <Table aria-label="Vault documents">
            <thead>
              <tr>
                <Th>Document</Th>
                <Th>Kind</Th>
                <Th>Review</Th>
                <Th>Expiry</Th>
                <Th>Filed</Th>
              </tr>
            </thead>
            <tbody>
              {list.data.documents.map((d) => (
                <Tr key={d.id}>
                  <Td>
                    <Link
                      className="text-accent hover:underline"
                      href={`/orgs/${orgId}/documents/vault/${d.id}`}
                    >
                      {d.title}
                    </Link>
                    <span className="block text-xs text-fg-muted">
                      {d.reference}
                    </span>
                    {d.snippet ? (
                      <span className="block text-xs text-fg-faint">
                        …{d.snippet}…
                      </span>
                    ) : null}
                  </Td>
                  <Td>
                    {d.kindLabel}
                    {!d.kindConfirmed ? (
                      <span className="block text-xs text-fg-faint">
                        read with {pct(d.kindConfidence)} confidence
                      </span>
                    ) : null}
                  </Td>
                  <Td>
                    {d.reviewCount ? (
                      <Badge tone="warning">{d.reviewCount} to check</Badge>
                    ) : (
                      <Badge tone="positive">Checked</Badge>
                    )}
                  </Td>
                  <Td className="text-xs">{expiryText(d.expiry)}</Td>
                  <Td className="text-xs">{d.createdAt.slice(0, 10)}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <p className="mt-2 text-sm text-fg-muted">
            {q || kind || review
              ? "Nothing matches."
              : "No documents filed yet."}
          </p>
        )}
      </Card>
    </>
  );
}
