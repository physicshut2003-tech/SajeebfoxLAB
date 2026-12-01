import { memo, useMemo, useState } from 'react';
import katex from 'katex';
import { ChevronDown, ChevronRight, Grid3X3, Search, X } from 'lucide-react';
import {
  MATH_STRUCTURE_CATEGORIES,
  MATRIX_BRACKET_OPTIONS,
  buildMatrixLatex,
  filterMathStructureCategories,
  toKatexPreviewLatex,
  type MathStructureItem,
  type MatrixBracketType,
} from '../data/mathStructures';

export interface MathStructureInsertPayload {
  name: string;
  latex: string;
  wolframHint?: string;
}

interface MathStructuresPanelProps {
  isOpen: boolean;
  activeInputMode?: 'math' | 'code';
  onClose: () => void;
  onInsertStructure: (payload: MathStructureInsertPayload) => void;
}

const katexHtmlCache = new Map<string, string>();

function renderPreviewHtml(latex: string, previewOverride?: string): string {
  const key = previewOverride ?? latex;
  const cached = katexHtmlCache.get(key);
  if (cached !== undefined) return cached;
  try {
    const html = katex.renderToString(
      toKatexPreviewLatex(latex, previewOverride),
      {
        throwOnError: false,
        displayMode: false,
        strict: false,
      }
    );
    katexHtmlCache.set(key, html);
    return html;
  } catch {
    return key;
  }
}

const KatexPreview = memo(function KatexPreview({
  latex,
  previewOverride,
  className = '',
}: {
  latex: string;
  previewOverride?: string;
  className?: string;
}) {
  const html = useMemo(
    () => renderPreviewHtml(latex, previewOverride),
    [latex, previewOverride]
  );
  return (
    <span
      className={`structures-katex-preview inline-flex items-center justify-center max-w-full overflow-hidden ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
});

interface DynamicMatrixBuilderProps {
  onInsert: (payload: MathStructureInsertPayload) => void;
}

function DynamicMatrixBuilder({ onInsert }: DynamicMatrixBuilderProps) {
  const [rows, setRows] = useState<number>(2);
  const [cols, setCols] = useState<number>(2);
  const [bracket, setBracket] = useState<MatrixBracketType>('pmatrix');

  const generatedLatex = useMemo(
    () => buildMatrixLatex(rows, cols, bracket),
    [rows, cols, bracket]
  );

  const activeBracket =
    MATRIX_BRACKET_OPTIONS.find((b) => b.id === bracket) ??
    MATRIX_BRACKET_OPTIONS[0];

  return (
    <div
      data-testid="dynamic-matrix-builder"
      className="rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 p-2.5 space-y-2.5"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[var(--text-primary)]">
          <Grid3X3 className="w-3.5 h-3.5 text-[var(--accent-active)]" aria-hidden="true" />
          <span>Dynamic Matrix Builder</span>
        </div>
        <span className="font-mono tabular-nums text-[11px] text-[var(--text-muted)]">
          {rows}×{cols} {activeBracket.id}
        </span>
      </div>

      {/* Rows x Cols selectors */}
      <div className="grid grid-cols-2 gap-2">
        <label className="flex items-center justify-between gap-1.5 px-2 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[11px]">
          <span className="text-[var(--text-secondary)]">Rows</span>
          <select
            aria-label="Matrix rows"
            data-testid="matrix-rows-select"
            value={rows}
            onChange={(e) => setRows(Number(e.target.value))}
            className="font-mono tabular-nums text-[11.5px] font-semibold bg-transparent text-[var(--text-primary)] focus:outline-none cursor-pointer"
          >
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>

        <label className="flex items-center justify-between gap-1.5 px-2 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[11px]">
          <span className="text-[var(--text-secondary)]">Cols</span>
          <select
            aria-label="Matrix columns"
            data-testid="matrix-cols-select"
            value={cols}
            onChange={(e) => setCols(Number(e.target.value))}
            className="font-mono tabular-nums text-[11.5px] font-semibold bg-transparent text-[var(--text-primary)] focus:outline-none cursor-pointer"
          >
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Bracket Type Segmented Picker */}
      <div
        role="group"
        aria-label="Matrix bracket type"
        className="grid grid-cols-5 gap-1"
      >
        {MATRIX_BRACKET_OPTIONS.map((opt) => {
          const active = opt.id === bracket;
          return (
            <button
              key={opt.id}
              type="button"
              data-testid={`matrix-bracket-${opt.id}`}
              aria-pressed={active}
              title={opt.description}
              onMouseDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              onClick={() => setBracket(opt.id)}
              className={`h-7 rounded border text-[11.5px] font-mono transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'border-[var(--accent-active)] bg-[var(--accent-active)]/10 text-[var(--accent-active)] font-semibold'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {/* Live KaTeX Matrix Preview */}
      <div
        data-testid="dynamic-matrix-preview"
        className="min-h-[54px] max-h-[132px] overflow-auto rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-2 flex items-center justify-center"
      >
        <KatexPreview latex={generatedLatex} className="text-[12px]" />
      </div>

      <button
        type="button"
        data-testid="insert-dynamic-matrix-btn"
        onMouseDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        onClick={(e) => {
          e.stopPropagation();
          onInsert({
            name: `${rows}×${cols} ${activeBracket.description}`,
            latex: generatedLatex,
            wolframHint:
              activeBracket.wolframWrapper === 'Det'
                ? `Det[${rows}×${cols} Matrix]`
                : `${rows}×${cols} Matrix`,
          });
        }}
        className="w-full py-1.5 px-3 rounded bg-[var(--accent-primary)] hover:opacity-90 text-[var(--accent-contrast)] text-[11.5px] font-medium cursor-pointer transition-opacity whitespace-nowrap"
      >
        Insert {rows}×{cols} Matrix ({activeBracket.label})
      </button>
    </div>
  );
}

export function MathStructuresPanel({
  isOpen,
  activeInputMode = 'math',
  onClose,
  onInsertStructure,
}: MathStructuresPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [openCategories, setOpenCategories] = useState<Set<string>>(
    () => new Set(['fractions-powers-roots', 'integrals'])
  );
  const [hoveredItem, setHoveredItem] = useState<MathStructureItem | null>(null);

  const filteredCategories = useMemo(
    () => filterMathStructureCategories(MATH_STRUCTURE_CATEGORIES, searchQuery),
    [searchQuery]
  );

  const totalMatches = useMemo(
    () => filteredCategories.reduce((sum, cat) => sum + cat.items.length, 0),
    [filteredCategories]
  );

  if (!isOpen) return null;

  const toggleCategory = (id: string) => {
    setOpenCategories((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const isSearching = searchQuery.trim().length > 0;

  return (
    <aside
      aria-label="2D Math Structures Drawer"
      data-testid="math-structures-panel"
      className="w-full lg:w-[364px] shrink-0 border-t lg:border-t-0 lg:border-l border-[var(--border-hairline)] bg-[var(--bg-surface)] flex flex-col select-none text-[12px] text-[var(--text-primary)] lg:sticky lg:top-[78px] lg:h-[calc(100vh-78px)]"
    >
      {/* Header */}
      <div className="h-[38px] px-3.5 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <h2 className="font-semibold text-[13px] tracking-tight truncate">
            2D Math Structures
          </h2>
          <span className="text-[var(--text-muted)]" aria-hidden="true">
            ·
          </span>
          <span className="font-mono text-[11px] text-[var(--text-secondary)] whitespace-nowrap">
            {activeInputMode === 'math' ? '2D Math' : 'Auto → 2D'}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close 2D Math Structures panel"
          data-testid="close-structures-panel"
          className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Live Search Bar */}
      <div className="px-3 py-2 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] shrink-0">
        <div className="relative">
          <Search
            className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search fraction, definite integral, matrix, partial…"
            aria-label="Search 2D math structures"
            data-testid="structures-search-input"
            className="w-full pl-8 pr-7 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[11.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-active)] transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear structures search"
              data-testid="structures-search-clear"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="w-3 h-3" aria-hidden="true" />
            </button>
          )}
        </div>
        {isSearching && (
          <div className="mt-1.5 text-[11px] text-[var(--text-muted)]">
            {totalMatches} {totalMatches === 1 ? 'structure' : 'structures'} matching &ldquo;{searchQuery.trim()}&rdquo;
          </div>
        )}
      </div>

      {/* Collapsible Accordion Categories A–F */}
      <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-hairline)]">
        {filteredCategories.length === 0 ? (
          <div className="px-4 py-10 text-center space-y-1.5">
            <p className="text-[12.5px] font-medium text-[var(--text-secondary)]">
              No matching 2D structures
            </p>
            <p className="text-[11px] text-[var(--text-muted)]">
              Try &ldquo;fraction&rdquo;, &ldquo;definite integral&rdquo;, &ldquo;power&rdquo;, &ldquo;matrix&rdquo;, &ldquo;limit&rdquo;, or &ldquo;partial&rdquo;.
            </p>
          </div>
        ) : (
          filteredCategories.map((cat) => {
            const expanded = isSearching || openCategories.has(cat.id);
            return (
              <section key={cat.id} aria-label={cat.title}>
                <button
                  type="button"
                  onClick={() => toggleCategory(cat.id)}
                  data-testid={`structures-cat-${cat.id}`}
                  aria-expanded={expanded}
                  className="w-full px-3 py-2.5 flex items-center justify-between gap-2 bg-[var(--bg-subtle)]/55 hover:bg-[var(--bg-hover)] text-left cursor-pointer transition-colors"
                >
                  <div className="min-w-0 flex items-center gap-1.5">
                    {expanded ? (
                      <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                    )}
                    <span className="font-mono text-[11px] font-semibold text-[var(--text-muted)] shrink-0">
                      {cat.code}.
                    </span>
                    <span className="font-semibold text-[12px] text-[var(--text-primary)] truncate">
                      {cat.title}
                    </span>
                  </div>
                  <span className="font-mono tabular-nums text-[10.5px] text-[var(--text-muted)] shrink-0">
                    {cat.items.length}
                  </span>
                </button>

                {expanded && (
                  <div className="px-3 py-2.5 space-y-2.5 bg-[var(--bg-surface)]">
                    {/* Inline Dynamic Matrix Builder for Category E */}
                    {cat.hasMatrixBuilder && (
                      <DynamicMatrixBuilder onInsert={onInsertStructure} />
                    )}

                    {/* KaTeX Visual Template Grid */}
                    <div className="grid grid-cols-2 gap-1.5">
                      {cat.items.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          data-testid={`structure-btn-${item.id}`}
                          aria-label={`Insert ${item.name}`}
                          title={
                            item.wolframHint
                              ? `${item.name} — ${item.wolframHint}`
                              : item.name
                          }
                          onMouseDown={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                          }}
                          onMouseEnter={() => setHoveredItem(item)}
                          onMouseLeave={() => setHoveredItem(null)}
                          onClick={(e) => {
                            e.stopPropagation();
                            onInsertStructure({
                              name: item.name,
                              latex: item.latex,
                              wolframHint: item.wolframHint,
                            });
                          }}
                          className={`group min-h-[56px] px-2 py-2 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)]/60 hover:border-[var(--accent-active)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-active)] flex flex-col items-center justify-between gap-1 cursor-pointer transition-colors ${
                            item.wide ? 'col-span-2' : ''
                          }`}
                        >
                          <div className="flex-1 w-full flex items-center justify-center py-0.5 text-[var(--text-math)]">
                            <KatexPreview
                              latex={item.latex}
                              previewOverride={item.previewLatex}
                            />
                          </div>
                          <span className="w-full text-center text-[10px] leading-tight text-[var(--text-muted)] group-hover:text-[var(--text-primary)] truncate">
                            {item.name}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            );
          })
        )}
      </div>

      {/* Footer Tooltip / Navigation Hint */}
      <div className="px-3.5 py-2 border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[11px] shrink-0">
        {hoveredItem ? (
          <div className="flex items-center justify-between gap-2 min-w-0">
            <span className="font-medium text-[var(--text-primary)] truncate">
              {hoveredItem.name}
            </span>
            {hoveredItem.wolframHint && (
              <span className="wolfram-code font-mono text-[10.5px] text-[var(--text-secondary)] shrink-0 truncate max-w-[140px]">
                {hoveredItem.wolframHint}
              </span>
            )}
          </div>
        ) : (
          <div className="text-[var(--text-muted)] flex items-center justify-between gap-2">
            <span>Click to insert at cursor</span>
            <span className="font-mono text-[10.5px] whitespace-nowrap">
              Tab / ⇧Tab boxes
            </span>
          </div>
        )}
      </div>
    </aside>
  );
}
