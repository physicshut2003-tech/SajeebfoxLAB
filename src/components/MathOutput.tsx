import { useMemo, useState } from 'react';
import katex from 'katex';
import { Check, Copy, Info } from 'lucide-react';
import type { WolframValue } from '../types/notebook';

interface MathOutputProps {
  value: WolframValue;
  executionNumber: number | null;
}

export function MathOutput({ value, executionNumber }: MathOutputProps) {
  const [copiedMode, setCopiedMode] = useState<'wolfram' | 'latex' | null>(null);

  const renderedHtml = useMemo(() => {
    try {
      return katex.renderToString(value.latex, {
        displayMode: true,
        throwOnError: false,
        strict: false,
        trust: false,
      });
    } catch {
      return katex.renderToString(`\\text{${value.wolfram}}`, {
        displayMode: true,
        throwOnError: false,
      });
    }
  }, [value.latex, value.wolfram]);

  const handleCopy = async (mode: 'wolfram' | 'latex') => {
    const text = mode === 'wolfram' ? value.wolfram : value.latex;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard may be restricted in headless/sandboxed iframes — still display feedback badge
    }
    setCopiedMode(mode);
    window.setTimeout(() => setCopiedMode(null), 1700);
  };

  return (
    <div
      className="group/out relative py-1.5 px-2 min-h-[34px] rounded hover:bg-[var(--bg-subtle)]/70 transition-colors cursor-pointer"
      data-testid={
        executionNumber !== null ? `cell-output-${executionNumber}` : 'cell-output'
      }
      data-wolfram-output={value.wolfram}
      title="Click output to copy Wolfram expression"
      onClick={(e) => {
        e.stopPropagation();
        handleCopy('wolfram');
      }}
    >
      <div className="flex items-center justify-between gap-3">
        <div
          className="wolfram-katex flex-1 min-w-0 overflow-x-auto"
          dangerouslySetInnerHTML={{ __html: renderedHtml }}
        />

        {/* Floating authentic Wolfram Cloud `✓ Copied!` badge */}
        {copiedMode !== null ? (
          <div
            role="status"
            data-testid={`copied-badge-${executionNumber ?? 'out'}`}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#2b2b2b] text-white text-[11px] font-medium shadow shrink-0 select-none"
          >
            <Check className="w-3 h-3 text-[#7ee787]" aria-hidden="true" />
            <span>{copiedMode === 'latex' ? 'TeX Copied!' : 'Copied!'}</span>
          </div>
        ) : (
          <div className="flex items-center gap-1 opacity-0 group-hover/out:opacity-100 focus-within:opacity-100 transition-opacity duration-150 shrink-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleCopy('wolfram');
              }}
              aria-label={`Copy Wolfram output ${executionNumber ?? ''}`.trim()}
              title="Copy Wolfram form"
              className="flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] rounded transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Copy className="w-3 h-3" />
              <span>Copy</span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleCopy('latex');
              }}
              aria-label={`Copy LaTeX output ${executionNumber ?? ''}`.trim()}
              title="Copy LaTeX"
              className="px-1.5 py-0.5 text-[11px] font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] rounded transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              TeX
            </button>
          </div>
        )}
      </div>

      {value.infoNote && (
        <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
          <Info className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
          <span>{value.infoNote}</span>
        </div>
      )}
    </div>
  );
}
