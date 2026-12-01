import { AlertTriangle, ArrowRight, Check, X } from 'lucide-react';
import type { CellErrorDiagnostic } from '../types/notebook';

interface ErrorPopupProps {
  cellIndex: number;
  diagnostic: CellErrorDiagnostic;
  onApplyFix?: () => void;
  onDismiss: () => void;
  onJumpToCell?: () => void;
  hasRightSidebar?: boolean;
}

export function ErrorPopup({
  cellIndex,
  diagnostic,
  onApplyFix,
  onDismiss,
  onJumpToCell,
  hasRightSidebar = false,
}: ErrorPopupProps) {
  const safeCol = Math.max(1, diagnostic.col);
  const lineText = diagnostic.lineText || '';
  const startIdx = Math.min(safeCol - 1, lineText.length);
  const endIdx = Math.min(
    startIdx + Math.max(1, diagnostic.length),
    lineText.length
  );

  const before = lineText.slice(0, startIdx);
  const highlighted = lineText.slice(startIdx, endIdx);
  const after = lineText.slice(endIdx);

  const hasAutoFix = Boolean(diagnostic.fixedCode && onApplyFix);
  const originalPreview = diagnostic.originalCode ?? lineText;
  const fixedPreview = diagnostic.fixedCode ?? '';
  const fixCount = diagnostic.appliedFixes?.length ?? 0;

  return (
    <div
      role="alert"
      aria-live="polite"
      data-testid="smart-error-popup"
      className={`fixed bottom-4 left-4 z-40 pointer-events-none flex justify-center transition-all duration-200 ${
        hasRightSidebar ? 'right-4 lg:right-[344px]' : 'right-4'
      }`}
    >
      <div className="pointer-events-auto w-full max-w-2xl rounded-lg bg-[var(--bg-surface)] border border-[var(--status-error)]/45 shadow-md overflow-hidden">
        {/* Top bar */}
        <div className="px-4 py-2.5 bg-[var(--status-error)]/8 border-b border-[var(--border-hairline)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <AlertTriangle
              className="w-4 h-4 text-[var(--status-error)] shrink-0"
              aria-hidden="true"
            />
            <span className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
              {diagnostic.title}
            </span>
            <button
              type="button"
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onJumpToCell?.();
              }}
              className="wolfram-code font-mono text-[11px] text-[var(--status-error)] hover:underline underline-offset-2 shrink-0 cursor-pointer"
              title="Focus faulty cell"
            >
              Cell {cellIndex + 1} · Line {diagnostic.line}, Col {diagnostic.col}
            </button>
          </div>

          <button
            type="button"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onDismiss();
            }}
            aria-label="Dismiss error popup"
            className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] rounded transition-colors cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="px-4 py-3 space-y-2.5">
          <p className="text-xs text-[var(--text-primary)] leading-relaxed">
            {diagnostic.message}
          </p>

          {/* Before -> After Preview when an auto-fix is available */}
          {hasAutoFix ? (
            <div
              data-testid="error-before-after-preview"
              className="rounded bg-[var(--bg-canvas)] border border-[var(--border-hairline)] overflow-hidden"
            >
              <div className="px-3 py-1.5 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2 text-[11px]">
                <span className="font-mono text-[var(--text-muted)] flex items-center gap-1.5">
                  <span className="text-[var(--status-error)] font-medium">Before</span>
                  <ArrowRight className="w-3 h-3 text-[var(--text-muted)]" aria-hidden="true" />
                  <span className="text-[var(--status-valid)] font-medium">After</span>
                </span>
                {fixCount > 1 && (
                  <span className="font-mono text-[var(--text-secondary)]">
                    {fixCount} fixes ready
                  </span>
                )}
              </div>

              <div className="divide-y divide-[var(--border-hairline)] overflow-x-auto">
                {/* Before block */}
                <div className="px-3 py-1.5 bg-[var(--status-error)]/6 flex items-start gap-2.5">
                  <span className="wolfram-code font-mono text-[11px] text-[var(--status-error)] select-none shrink-0 pt-0.5">
                    -
                  </span>
                  <pre className="wolfram-code font-mono text-xs leading-relaxed text-[var(--status-error)] whitespace-pre-wrap break-all m-0">
                    {originalPreview}
                  </pre>
                </div>

                {/* After block */}
                <div className="px-3 py-1.5 bg-[var(--status-valid)]/6 flex items-start gap-2.5">
                  <span className="wolfram-code font-mono text-[11px] text-[var(--status-valid)] select-none shrink-0 pt-0.5">
                    +
                  </span>
                  <pre className="wolfram-code font-mono text-xs leading-relaxed text-[var(--status-valid)] whitespace-pre-wrap break-all m-0">
                    {fixedPreview}
                  </pre>
                </div>
              </div>
            </div>
          ) : (
            lineText.length > 0 && (
              <div className="rounded bg-[var(--bg-canvas)] border border-[var(--border-hairline)] px-3 py-2 overflow-x-auto">
                <div className="wolfram-code font-mono text-xs leading-relaxed flex items-baseline gap-3 whitespace-pre">
                  <span className="text-[var(--text-muted)] select-none tabular-nums">
                    {diagnostic.line}
                  </span>
                  <span className="text-[var(--text-primary)]">
                    {before}
                    {highlighted ? (
                      <span className="text-[var(--status-error)] bg-[var(--status-error)]/12 underline decoration-[var(--status-error)] decoration-wavy underline-offset-4 rounded-[2px] px-[1px]">
                        {highlighted}
                      </span>
                    ) : (
                      <span className="inline-block w-1.5 h-3.5 bg-[var(--status-error)]/50 align-middle" />
                    )}
                    {after}
                  </span>
                </div>
              </div>
            )
          )}

          {/* Suggestion + 1-click Auto-Fix & Run */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-0.5">
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              <span className="text-[var(--text-primary)] font-medium">Suggested fix: </span>
              {diagnostic.suggestion}
            </p>

            {hasAutoFix && (
              <button
                type="button"
                onMouseDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  onApplyFix?.();
                }}
                data-testid="error-apply-fix-btn"
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md bg-[var(--accent-primary)] hover:opacity-90 text-[var(--accent-contrast)] text-xs font-medium transition-opacity cursor-pointer whitespace-nowrap shrink-0"
              >
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Auto-Fix &amp; Run</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
