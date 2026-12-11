'use client';
import { Alert, Button, Dialog } from '@talk2tax/ui';
import { useEffect, useRef, useState } from 'react';
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from 'pdfjs-dist';

export interface ViewableFile {
  id: string;
  fileName: string;
  contentType: string;
}

const ZOOMS = [0.5, 0.75, 1, 1.25, 1.5, 2, 3];

/** Loads pdf.js only when a PDF is opened. XFA forms stay off; pdf.js 6 never evaluates code from a file. */
async function openPdf(bytes: ArrayBuffer): Promise<PDFDocumentLoadingTask> {
  const pdfjs = await import('pdfjs-dist');
  if (!pdfjs.GlobalWorkerOptions.workerSrc) pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
  return pdfjs.getDocument({ data: new Uint8Array(bytes), enableXfa: false });
}

/**
 * Document viewer (DS-018): reads a PDF or an image in the app, page by page, with zoom and
 * rotation, without downloading it. PDFs are drawn by pdf.js (no scripts, no forms); images as they are.
 * The file comes from the attachments API, which checks the caller may see the record it belongs to.
 */
export function DocumentViewer({ orgId, file, onClose, record }: { orgId: string; file: ViewableFile | null; onClose: () => void; record?: React.ReactNode }) {
  return (
    <Dialog open={!!file} onOpenChange={(o) => !o && onClose()} title={file?.fileName ?? 'Document'} description={file ? (file.contentType === 'application/pdf' ? 'PDF' : 'Image') : undefined} wide>
      {file ? <ViewerBody key={file.id} orgId={orgId} file={file} record={record} /> : null}
    </Dialog>
  );
}

function ViewerBody({ orgId, file, record }: { orgId: string; file: ViewableFile; record?: React.ReactNode }) {
  const src = `/api/t2t/v1/orgs/${orgId}/attachments/${file.id}/content?inline=1`;
  const isPdf = file.contentType === 'application/pdf';
  const [zoom, setZoom] = useState(2); // index into ZOOMS: 100%
  const [rotation, setRotation] = useState(0);
  const [pageNo, setPageNo] = useState(1);
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(isPdf);

  useEffect(() => {
    if (!isPdf) return;
    let cancelled = false;
    let task: PDFDocumentLoadingTask | null = null;
    (async () => {
      try {
        const res = await fetch(src, { headers: { 'x-t2t-csrf': '1' } });
        if (!res.ok) throw new Error(res.status === 410 ? 'This file was removed.' : 'The file could not be loaded.');
        task = await openPdf(await res.arrayBuffer());
        if (cancelled) return void task.destroy();
        const doc = await task.promise;
        if (!cancelled) setPdf(doc);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error && e.message.startsWith('Th') ? e.message : 'This PDF could not be read. Download it to open it elsewhere.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
      void task?.destroy();
    };
  }, [isPdf, src]);

  const pages = pdf?.numPages ?? 1;
  const scale = ZOOMS[zoom]!;
  return (
    <div className="flex flex-col gap-3">
      <div role="toolbar" aria-label="Document controls" className="flex flex-wrap items-center gap-2 text-sm">
        {isPdf ? (
          <>
            <Button size="sm" variant="secondary" disabled={pageNo <= 1} onClick={() => setPageNo((n) => n - 1)}>
              Previous page
            </Button>
            <span aria-live="polite" data-testid="viewer-page">
              Page {pageNo} of {pages}
            </span>
            <Button size="sm" variant="secondary" disabled={pageNo >= pages} onClick={() => setPageNo((n) => n + 1)}>
              Next page
            </Button>
          </>
        ) : null}
        <span className="mx-1 h-5 w-px bg-border" aria-hidden />
        <Button size="sm" variant="secondary" aria-label="Zoom out" disabled={zoom === 0} onClick={() => setZoom((z) => z - 1)}>
          −
        </Button>
        <span data-testid="viewer-zoom" className="w-12 text-center tabular-nums">
          {Math.round(scale * 100)}%
        </span>
        <Button size="sm" variant="secondary" aria-label="Zoom in" disabled={zoom === ZOOMS.length - 1} onClick={() => setZoom((z) => z + 1)}>
          +
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setZoom(2)}>
          Actual size
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setRotation((r) => (r + 90) % 360)}>
          Rotate
        </Button>
        <span className="flex-1" />
        {record}
        <a className="rounded px-2 py-1 text-xs text-accent hover:underline" href={src.replace('?inline=1', '')} download>
          Download
        </a>
      </div>
      {error ? <Alert title="Could not show the file">{error}</Alert> : null}
      <div className="max-h-[70vh] min-h-[320px] overflow-auto rounded-[var(--t2t-radius)] border border-line bg-surface-sunken p-4" data-testid="viewer-canvas">
        {isPdf ? (
          loading ? (
            <p role="status" className="text-sm text-fg-muted">
              Opening the PDF…
            </p>
          ) : pdf ? (
            <PdfPage pdf={pdf} pageNo={pageNo} scale={scale} rotation={rotation} />
          ) : null
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- the file is served by the API with its own checks, not a static asset
          <img
            src={src}
            alt={file.fileName}
            className="mx-auto block origin-center"
            style={{ width: `${scale * 100}%`, maxWidth: 'none', transform: `rotate(${rotation}deg)` }}
            onError={() => setError('The image could not be loaded.')}
          />
        )}
      </div>
    </div>
  );
}

function PdfPage({ pdf, pageNo, scale, rotation }: { pdf: PDFDocumentProxy; pageNo: number; scale: number; rotation: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let task: { cancel: () => void; promise: Promise<void> } | null = null;
    let live = true;
    (async () => {
      try {
        const page = await pdf.getPage(pageNo);
        if (!live || !canvas.current) return;
        const ratio = window.devicePixelRatio || 1; // not money
        const viewport = page.getViewport({ scale: scale * ratio, rotation: (page.rotate + rotation) % 360 }); // not money
        const c = canvas.current;
        c.width = Math.floor(viewport.width); // not money
        c.height = Math.floor(viewport.height); // not money
        c.style.width = `${Math.floor(viewport.width / ratio)}px`; // not money
        task = page.render({ canvas: c, viewport });
        await task.promise;
        setFailed(false);
      } catch (e) {
        if ((e as { name?: string })?.name !== 'RenderingCancelledException' && live) setFailed(true);
      }
    })();
    return () => {
      live = false;
      task?.cancel();
    };
  }, [pdf, pageNo, scale, rotation]);
  return failed ? <p className="text-sm text-negative">This page could not be drawn.</p> : <canvas ref={canvas} role="img" aria-label={`Page ${pageNo}`} className="mx-auto block bg-white shadow" />;
}
