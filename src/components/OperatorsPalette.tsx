import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, ChevronRight, Search, X } from 'lucide-react';
import {
  OPERATOR_SYMBOL_CATEGORIES,
  filterOperatorCategories,
  type OperatorSymbolItem,
} from '../data/operatorsCatalog';

interface OperatorsPaletteProps {
  isOpen: boolean;
  activeInputMode?: 'math' | 'code';
  onClose: () => void;
  onInsertOperator: (item: OperatorSymbolItem) => void;
}

interface HoveredOperator {
  item: OperatorSymbolItem;
  top: number;
  left: number;
}

export function OperatorsPalette({
  isOpen,
  activeInputMode = 'code',
  onClose,
  onInsertOperator,
}: OperatorsPaletteProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [openCategories, setOpenCategories] = useState<Set<string>>(
    () => new Set(['arithmetic-algebraic', 'relations-geometry', 'greek-alphabet'])
  );
  const [hovered, setHovered] = useState<HoveredOperator | null>(null);

  const filteredCategories = useMemo(
    () => filterOperatorCategories(OPERATOR_SYMBOL_CATEGORIES, searchQuery),
    [searchQuery]
  );

  const totalMatches = useMemo(
    () =>
      filteredCategories.reduce(
        (sum, cat) =>
          sum + cat.subgroups.reduce((s, sg) => s + sg.items.length, 0),
        0
      ),
    [filteredCategories]
  );

  if (!isOpen) return null;

  const isSearching = searchQuery.trim().length > 0;

  const toggleCategory = (id: string) => {
    setOpenCategories((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const expandAll = () => {
    setOpenCategories(new Set(OPERATOR_SYMBOL_CATEGORIES.map((c) => c.id)));
  };

  const collapseAll = () => {
    setOpenCategories(new Set());
  };

  return (
    <aside
      aria-label="All Operators & Symbols Palette"
      data-testid="operators-palette-panel"
      className="w-full lg:w-[364px] shrink-0 border-t lg:border-t-0 lg:border-l border-[var(--border-hairline)] bg-[var(--bg-surface)] flex flex-col select-none text-[12px] text-[var(--text-primary)] lg:sticky lg:top-[78px] lg:h-[calc(100vh-78px)]"
    >
      {/* Header */}
      <div className="h-[38px] px-3.5 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <h2 className="font-semibold text-[13px] tracking-tight truncate">
            Operators &amp; Symbols
          </h2>
          <span className="text-[var(--text-muted)]" aria-hidden="true">
            ·
          </span>
          <span className="font-mono text-[11px] text-[var(--text-secondary)] whitespace-nowrap">
            {activeInputMode === 'math' ? '2D Math' : 'Code'}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Operators & Symbols panel"
          data-testid="close-operators-panel"
          className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Live Search + Expand/Collapse */}
      <div className="px-3 py-2 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] shrink-0 space-y-1.5">
        <div className="relative">
          <Search
            className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search symbol, LaTeX, Wolfram name, or Esc alias…"
            aria-label="Search all operators and symbols"
            data-testid="operators-search-input"
            className="w-full pl-8 pr-7 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[11.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-active)] transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear operators search"
              data-testid="operators-search-clear"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="w-3 h-3" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
          <span className="tabular-nums">
            {isSearching
              ? `${totalMatches} ${totalMatches === 1 ? 'match' : 'matches'}`
              : `${totalMatches} operators & symbols`}
          </span>
          {!isSearching && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={expandAll}
                className="hover:text-[var(--text-primary)] cursor-pointer"
              >
                Expand all
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={collapseAll}
                className="hover:text-[var(--text-primary)] cursor-pointer"
              >
                Collapse
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 8 Collapsible Accordion Categories */}
      <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-hairline)]">
        {filteredCategories.length === 0 ? (
          <div className="px-4 py-10 text-center space-y-1.5">
            <p className="text-[12.5px] font-medium text-[var(--text-secondary)]">
              No matching operators or symbols
            </p>
            <p className="text-[11px] text-[var(--text-muted)]">
              Try &ldquo;forall&rdquo;, &ldquo;subset&rdquo;, &ldquo;nabla&rdquo;, &ldquo;lambda&rdquo;, &ldquo;ReplaceAll&rdquo;, or &ldquo;:=&rdquo;.
            </p>
          </div>
        ) : (
          filteredCategories.map((cat) => {
            const expanded = isSearching || openCategories.has(cat.id);
            const itemCount = cat.subgroups.reduce(
              (sum, sg) => sum + sg.items.length,
              0
            );
            const isWolframCodeCat = cat.id === 'wolfram-programming';

            return (
              <section key={cat.id} aria-label={cat.title}>
                <button
                  type="button"
                  onClick={() => toggleCategory(cat.id)}
                  data-testid={`operators-cat-${cat.id}`}
                  aria-expanded={expanded}
                  className="w-full px-3 py-2.5 flex items-center justify-between gap-2 bg-[var(--bg-subtle)]/55 hover:bg-[var(--bg-hover)] text-left cursor-pointer transition-colors"
                >
                  <div className="min-w-0 flex items-center gap-1.5">
                    {expanded ? (
                      <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                    )}
                    <span className="font-mono text-[11px] font-semibold text-[var(--text-muted)] shrink-0 tabular-nums">
                      {cat.index}.
                    </span>
                    <span className="font-semibold text-[12px] text-[var(--text-primary)] truncate">
                      {cat.title}
                    </span>
                  </div>
                  <span className="font-mono tabular-nums text-[10.5px] text-[var(--text-muted)] shrink-0">
                    {itemCount}
                  </span>
                </button>

                {expanded && (
                  <div className="px-3 py-2.5 space-y-2.5 bg-[var(--bg-surface)]">
                    {cat.subgroups.map((sg, sgIdx) => (
                      <div key={sg.title ?? sgIdx} className="space-y-1.5">
                        {sg.title && (
                          <div className="text-[10.5px] font-medium text-[var(--text-muted)]">
                            {sg.title}
                          </div>
                        )}
                        <div
                          className={`grid gap-1 ${
                            isWolframCodeCat ? 'grid-cols-5' : 'grid-cols-6'
                          }`}
                        >
                          {sg.items.map((item) => {
                            const tooltipText = [
                              item.name,
                              item.latex,
                              item.wolframName,
                              item.escAlias ? `Esc ${item.escAlias} Esc` : null,
                            ]
                              .filter(Boolean)
                              .join(' | ');

                            return (
                              <button
                                key={item.id}
                                type="button"
                                data-testid={`op-btn-${item.id}`}
                                title={tooltipText}
                                aria-label={`Insert ${item.name} (${item.glyph})`}
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onInsertOperator(item);
                                }}
                                onMouseEnter={(e) => {
                                  const rect =
                                    e.currentTarget.getBoundingClientRect();
                                  const asideRect =
                                    e.currentTarget
                                      .closest('aside')
                                      ?.getBoundingClientRect();
                                  setHovered({
                                    item,
                                    top: Math.max(
                                      84,
                                      Math.min(
                                        rect.top - 24,
                                        window.innerHeight - 196
                                      )
                                    ),
                                    left: Math.max(
                                      12,
                                      (asideRect ? asideRect.left : rect.left) -
                                        246
                                    ),
                                  });
                                }}
                                onMouseLeave={() => setHovered(null)}
                                className={`h-8 px-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--accent-active)]/10 hover:border-[var(--accent-active)] hover:text-[var(--accent-active)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-active)] flex items-center justify-center cursor-pointer transition-colors whitespace-nowrap overflow-hidden ${
                                  item.isCodeOp
                                    ? 'font-mono text-[11.5px] font-medium'
                                    : 'font-serif text-[15px]'
                                }`}
                              >
                                {item.glyph}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            );
          })
        )}
      </div>

      {/* Persistent Inspector Footer showing Symbol Name | LaTeX | Wolfram Name | Esc Alias */}
      <div
        data-testid="operators-inspector-footer"
        className="px-3.5 py-2 border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[11px] shrink-0"
      >
        {hovered ? (
          <div className="space-y-0.5 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[var(--text-primary)] truncate">
                {hovered.item.name}
              </span>
              <span className="font-mono text-[10.5px] text-[var(--accent-active)] shrink-0">
                {hovered.item.latex}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 text-[10.5px] text-[var(--text-secondary)]">
              <span className="font-mono truncate">
                {hovered.item.wolframName}
              </span>
              {hovered.item.escAlias && (
                <span className="font-mono text-[var(--text-muted)] shrink-0 whitespace-nowrap">
                  Esc {hovered.item.escAlias} Esc
                </span>
              )}
            </div>
          </div>
        ) : (
          <div className="text-[var(--text-muted)] flex items-center justify-between gap-2">
            <span>Click to insert at cursor</span>
            <span className="font-mono text-[10.5px] whitespace-nowrap">
              2D Math &amp; Code
            </span>
          </div>
        )}
      </div>

      {/* Floating Hover Tooltip Card: (Symbol Name | LaTeX | Wolfram Name | Esc Alias) */}
      {hovered &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            data-testid="operator-hover-tooltip"
            style={{
              position: 'fixed',
              top: `${hovered.top}px`,
              left: `${hovered.left}px`,
              zIndex: 85,
            }}
            className="pointer-events-none w-[236px] rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-xl p-3 space-y-2 text-[11.5px]"
          >
            <div className="flex items-center gap-3 pb-2 border-b border-[var(--border-hairline)]">
              <div
                className={`w-11 h-11 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex items-center justify-center shrink-0 text-[var(--text-primary)] ${
                  hovered.item.isCodeOp
                    ? 'font-mono text-[16px] font-semibold'
                    : 'font-serif text-[26px] leading-none'
                }`}
              >
                {hovered.item.glyph}
              </div>
              <div className="min-w-0">
                <div className="font-semibold text-[12px] text-[var(--text-primary)] leading-snug">
                  {hovered.item.name}
                </div>
                <div className="text-[10.5px] text-[var(--text-muted)] truncate">
                  Click to insert in {activeInputMode === 'math' ? '2D Math' : 'Code'}
                </div>
              </div>
            </div>

            <dl className="space-y-1 text-[11px]">
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-[var(--text-muted)] shrink-0">LaTeX</dt>
                <dd className="wolfram-code font-mono text-[var(--text-primary)] truncate">
                  {hovered.item.latex}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-[var(--text-muted)] shrink-0">Wolfram</dt>
                <dd className="wolfram-code font-mono text-[var(--text-primary)] truncate">
                  {hovered.item.wolframName}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-[var(--text-muted)] shrink-0">Esc Alias</dt>
                <dd className="wolfram-code font-mono text-[var(--text-secondary)] truncate">
                  {hovered.item.escAlias ? `Esc ${hovered.item.escAlias} Esc` : '—'}
                </dd>
              </div>
            </dl>
          </div>,
          document.body
        )}
    </aside>
  );
}
