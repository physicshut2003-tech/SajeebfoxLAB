import { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

export const DOCUMENTATION_PDF_URL = '/assets/aistudio/Combined_ba919e21.pdf';

interface PdfChapter {
  label: string;
  page: number;
}

const PDF_CHAPTERS: PdfChapter[] = [
  { label: 'পর্ব ১: মৌলিক গাণিতিক অপারেশন (p.1)', page: 1 },
  { label: 'পর্ব ২: বীজগণিত ও সরলীকরণ (p.6)', page: 6 },
  { label: 'পর্ব ৩: সমীকরণ সমাধান ও মান বসানো (p.11)', page: 11 },
  { label: 'পর্ব ৪: ত্রিকোণমিতি, লগারিদম ও সূচকীয় (p.16)', page: 16 },
  { label: 'পর্ব ৫: ক্যালকুলাস — সীমা ও অন্তরীকরণ (p.21)', page: 21 },
  { label: 'পর্ব ৬: ক্যালকুলাস — সমাকলন ও ODE (p.26)', page: 26 },
  { label: 'পর্ব ৭: ভেক্টর ও ম্যাট্রিক্স (p.31)', page: 31 },
  { label: 'পর্ব ৮: ২ডি ও ৩ডি গ্রাফ ও প্লটিং (p.36)', page: 36 },
  { label: 'পর্ব ৯: জটিল সংখ্যা ও সংখ্যাতত্ত্ব (p.40)', page: 40 },
  { label: 'পর্ব ১০: ধারা, যোগফল ও লিস্ট তৈরি (p.45)', page: 45 },
  { label: 'পর্ব ১১: পরিসংখ্যান ও সম্ভাব্যতা (p.49)', page: 49 },
  { label: 'পর্ব ১২: নিজস্ব ফাংশন ও প্রোগ্রামিং (p.54)', page: 54 },
  { label: 'পর্ব ১৩: অ্যানিমেশন, কার্ভ ফিটিং ও ভেক্টর ফিল্ড (p.59)', page: 59 },
  { label: 'পর্ব ১৪: ট্রান্সফর্ম, ইমেজ ও প্যারালাল (p.64)', page: 64 },
  { label: 'পর্ব ১৫: কমান্ড, লিস্ট ও টেক্সট খোঁজা (p.69)', page: 69 },
  { label: 'পর্ব ১৬: সব ধরনের লুপ ও পুনরাবৃত্তি (p.74)', page: 74 },
  { label: 'পূর্ণাঙ্গ কমান্ড রেফারেন্স গাইড ১–৮০ (p.79)', page: 79 },
];

function getActiveChapterPage(currentPage: number): number {
  let active = PDF_CHAPTERS[0].page;
  for (const ch of PDF_CHAPTERS) {
    if (ch.page <= currentPage) active = ch.page;
    else break;
  }
  return active;
}

export function PdfManualViewer() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pdfDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);
  const renderTaskRef = useRef<pdfjsLib.RenderTask | null>(null);

  const [numPages, setNumPages] = useState<number>(0);
  const [pageNumber, setPageNumber] = useState<number>(1);
  const [pageInput, setPageInput] = useState<string>('1');
  const [zoom, setZoom] = useState<number>(1);
  const [containerWidth, setContainerWidth] = useState<number>(380);
  const [loadingDoc, setLoadingDoc] = useState<boolean>(true);
  const [renderingPage, setRenderingPage] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Measure available width so pages always fit cleanly without clipping
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    let rafId = 0;
    const updateWidth = () => {
      // Use outer container width minus padding + scrollbar allowance so vertical
      // scrollbar toggles never oscillate clientWidth in a ResizeObserver loop.
      const measured = el.getBoundingClientRect().width;
      const next = Math.max(240, Math.floor(measured - 38));
      setContainerWidth((prev) => (Math.abs(prev - next) <= 2 ? prev : next));
    };
    updateWidth();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        updateWidth();
      });
    });
    observer.observe(el);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, []);

  // Load PDF document once via fetch -> Uint8Array (avoids relative-URL issues in pdfjs-dist v5)
  useEffect(() => {
    let cancelled = false;
    const abortController = new AbortController();
    let loadingTask: pdfjsLib.PDFDocumentLoadingTask | null = null;

    setLoadingDoc(true);
    setError(null);

    fetch(DOCUMENTATION_PDF_URL, { signal: abortController.signal })
      .then((res) => {
        if (!res.ok) {
          throw new Error(`Failed to fetch PDF (${res.status})`);
        }
        return res.arrayBuffer();
      })
      .then((buffer) => {
        if (cancelled) return null;
        loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
        return loadingTask.promise;
      })
      .then((doc) => {
        if (!doc) return;
        if (cancelled) {
          doc.cleanup().catch(() => {});
          return;
        }
        pdfDocRef.current = doc;
        setNumPages(doc.numPages);
        setLoadingDoc(false);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(
          err instanceof Error ? err.message : 'Unable to load documentation PDF.'
        );
        setLoadingDoc(false);
      });

    return () => {
      cancelled = true;
      abortController.abort();
      renderTaskRef.current?.cancel();
      if (pdfDocRef.current) {
        pdfDocRef.current.cleanup().catch(() => {});
        pdfDocRef.current = null;
      }
      loadingTask?.destroy().catch(() => {});
    };
  }, []);

  useEffect(() => {
    setPageInput(String(pageNumber));
  }, [pageNumber]);

  // Render active page to high-DPI canvas
  useEffect(() => {
    const doc = pdfDocRef.current;
    const canvas = canvasRef.current;
    if (!doc || !canvas || numPages === 0) return;

    let cancelled = false;
    setRenderingPage(true);

    if (renderTaskRef.current) {
      try {
        renderTaskRef.current.cancel();
      } catch {
        // Ignore cancellation race
      }
    }

    doc
      .getPage(pageNumber)
      .then((page) => {
        if (cancelled) return;
        const baseViewport = page.getViewport({ scale: 1 });
        const fitScale = containerWidth / baseViewport.width;
        const cssScale = Math.max(0.4, fitScale * zoom);
        const viewport = page.getViewport({ scale: cssScale });
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        const renderContext = {
          canvasContext: ctx,
          canvas,
          viewport,
          transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined,
        };

        const task = page.render(renderContext);
        renderTaskRef.current = task;
        return task.promise;
      })
      .then(() => {
        if (!cancelled) {
          setRenderingPage(false);
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (
          err &&
          typeof err === 'object' &&
          'name' in err &&
          (err as { name?: string }).name === 'RenderingCancelledException'
        ) {
          return;
        }
        setError('Could not render this PDF page.');
        setRenderingPage(false);
      });

    return () => {
      cancelled = true;
    };
  }, [numPages, pageNumber, zoom, containerWidth]);

  const goToPage = (target: number) => {
    if (numPages === 0) return;
    const clamped = Math.max(1, Math.min(numPages, target));
    setPageNumber(clamped);
    containerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const commitPageInput = () => {
    const parsed = parseInt(pageInput, 10);
    if (Number.isFinite(parsed)) {
      goToPage(parsed);
    } else {
      setPageInput(String(pageNumber));
    }
  };

  return (
    <div
      data-testid="pdf-manual-viewer"
      className="flex-1 flex flex-col min-h-0 bg-[var(--bg-subtle)]"
    >
      {/* Chapter Quick-Jump Bar */}
      <div className="px-3 py-2 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] shrink-0">
        <select
          aria-label="Jump to PDF chapter"
          data-testid="pdf-chapter-select"
          value={getActiveChapterPage(pageNumber)}
          onChange={(e) => goToPage(Number(e.target.value))}
          className="w-full px-2 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-[11.5px] focus:outline-none focus:border-[#dd1100] cursor-pointer"
        >
          {PDF_CHAPTERS.map((ch) => (
            <option key={ch.page} value={ch.page}>
              {ch.label}
            </option>
          ))}
        </select>
      </div>

      {/* Page Navigation + Zoom + Download Toolbar */}
      <div className="px-3 py-1.5 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] flex items-center justify-between gap-1.5 text-[11.5px] shrink-0 flex-wrap">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => goToPage(pageNumber - 1)}
            disabled={pageNumber <= 1 || loadingDoc}
            aria-label="Previous PDF page"
            data-testid="pdf-prev-page"
            className="p-1 rounded border border-[var(--border-strong)] hover:bg-[var(--bg-hover)] disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <div className="flex items-center gap-1">
            <input
              type="text"
              inputMode="numeric"
              aria-label="Current PDF page"
              data-testid="pdf-page-input"
              value={pageInput}
              onChange={(e) => setPageInput(e.target.value)}
              onBlur={commitPageInput}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitPageInput();
              }}
              className="w-10 px-1 py-0.5 text-center font-mono text-[11.5px] rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--text-primary)] focus:outline-none focus:border-[#dd1100]"
            />
            <span
              data-testid="pdf-total-pages"
              className="text-[var(--text-muted)] font-mono"
            >
              / {numPages || '…'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => goToPage(pageNumber + 1)}
            disabled={numPages === 0 || pageNumber >= numPages || loadingDoc}
            aria-label="Next PDF page"
            data-testid="pdf-next-page"
            className="p-1 rounded border border-[var(--border-strong)] hover:bg-[var(--bg-hover)] disabled:opacity-40 cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.2).toFixed(1)))}
            disabled={zoom <= 0.6}
            aria-label="Zoom out PDF"
            className="p-1 rounded border border-[var(--border-strong)] hover:bg-[var(--bg-hover)] disabled:opacity-40 cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <span className="min-w-[38px] text-center font-mono text-[11px] text-[var(--text-secondary)]">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.2, +(z + 0.2).toFixed(1)))}
            disabled={zoom >= 2.2}
            aria-label="Zoom in PDF"
            className="p-1 rounded border border-[var(--border-strong)] hover:bg-[var(--bg-hover)] disabled:opacity-40 cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <a
            href={DOCUMENTATION_PDF_URL}
            download="SAJEEB-FOXlab-Mathematica-Manual.pdf"
            aria-label="Download Documentation PDF"
            title="Download PDF"
            className="ml-1 inline-flex items-center gap-1 px-2 py-1 rounded border border-[var(--border-strong)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-[11px] font-medium"
          >
            <Download className="w-3 h-3" aria-hidden="true" />
            <span>PDF</span>
          </a>
        </div>
      </div>

      {/* Scrollable High-DPI PDF Page Canvas */}
      <div
        ref={containerRef}
        className="flex-1 overflow-auto p-3 flex flex-col items-center"
      >
        {loadingDoc && (
          <div className="py-12 flex flex-col items-center gap-2 text-[var(--text-muted)]">
            <Loader2 className="w-5 h-5 animate-spin text-[#dd1100]" />
            <span className="text-[12px]">Loading PDF manual…</span>
          </div>
        )}

        {error && (
          <div className="p-4 rounded border border-[var(--status-error)]/40 bg-[var(--bg-surface)] text-center space-y-2 max-w-xs">
            <p className="text-[12px] text-[var(--status-error)]">{error}</p>
            <a
              href={DOCUMENTATION_PDF_URL}
              download="SAJEEB-FOXlab-Mathematica-Manual.pdf"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#dd1100] text-white text-[11.5px] font-medium"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download PDF</span>
            </a>
          </div>
        )}

        {!loadingDoc && !error && (
          <div className="relative bg-white shadow-md border border-black/10 rounded-[2px] overflow-hidden shrink-0">
            <canvas
              ref={canvasRef}
              data-testid="pdf-page-canvas"
              data-page={pageNumber}
              className="block"
            />
            {renderingPage && (
              <div className="absolute top-2 right-2 px-2 py-0.5 rounded bg-black/65 text-white text-[10px] flex items-center gap-1">
                <Loader2 className="w-3 h-3 animate-spin" />
                <span>Rendering…</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
