import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, ChevronRight, Search, X } from 'lucide-react';
import {
  SPECIAL_CHAR_CATEGORIES,
  type SpecialCharItem,
} from '../data/specialCharacters';

interface SpecialCharactersPanelProps {
  isOpen: boolean;
  onClose: () => void;
  onInsertCharacter: (item: SpecialCharItem) => void;
}

interface HoveredPreview {
  item: SpecialCharItem;
  top: number;
  left: number;
}

export function SpecialCharactersPanel({
  isOpen,
  onClose,
  onInsertCharacter,
}: SpecialCharactersPanelProps) {
  const [openCategories, setOpenCategories] = useState<Set<string>>(
    () => new Set(['common', 'greek'])
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [hovered, setHovered] = useState<HoveredPreview | null>(null);

  const filteredCategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return SPECIAL_CHAR_CATEGORIES;
    return SPECIAL_CHAR_CATEGORIES.map((cat) => ({
      ...cat,
      subgroups: cat.subgroups
        .map((sg) => ({
          ...sg,
          items: sg.items.filter(
            (it) =>
              it.glyph.toLowerCase().includes(q) ||
              it.name.toLowerCase().includes(q) ||
              (it.escAlias && it.escAlias.toLowerCase().includes(q))
          ),
        }))
        .filter((sg) => sg.items.length > 0),
    })).filter((cat) => cat.subgroups.length > 0);
  }, [searchQuery]);

  if (!isOpen) return null;

  const toggleCategory = (id: string) => {
    setOpenCategories((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <aside
      aria-label="Special Characters panel"
      data-testid="special-characters-panel"
      className="w-full lg:w-[276px] shrink-0 border-t lg:border-t-0 lg:border-l border-[var(--border-hairline)] bg-[var(--bg-surface)] flex flex-col select-none text-[12px] text-[var(--text-primary)]"
    >
      {/* Header */}
      <div className="h-[38px] px-3.5 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] flex items-center justify-between shrink-0">
        <span className="font-semibold text-[13px] tracking-tight">
          Special Characters
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Special Characters panel"
          className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Filter input */}
      <div className="px-3 py-2 border-b border-[var(--border-hairline)] shrink-0">
        <div className="relative">
          <Search
            className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter symbols or aliases…"
            aria-label="Filter special characters"
            className="w-full pl-7 pr-2 py-1 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[11.5px] focus:outline-none focus:border-[var(--accent-active)]"
          />
        </div>
      </div>

      {/* 10 Collapsible Accordion Categories */}
      <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-hairline)]">
        {filteredCategories.map((cat) => {
          const expanded =
            searchQuery.trim().length > 0 || openCategories.has(cat.id);
          return (
            <div key={cat.id}>
              <button
                type="button"
                onClick={() => toggleCategory(cat.id)}
                data-testid={`char-category-${cat.id}`}
                aria-expanded={expanded}
                className="w-full px-3 py-2 flex items-center justify-between gap-2 bg-[var(--bg-subtle)]/50 hover:bg-[var(--bg-hover)] text-left cursor-pointer transition-colors"
              >
                <div className="min-w-0 flex items-center gap-1.5 truncate">
                  {expanded ? (
                    <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                  )}
                  <span className="font-medium text-[12px] truncate">
                    {cat.label}
                  </span>
                  {cat.previewHint && (
                    <span className="text-[11px] text-[var(--text-muted)] truncate">
                      {cat.previewHint}
                    </span>
                  )}
                </div>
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
                      <div className="grid grid-cols-6 gap-1">
                        {sg.items.map((item) => (
                          <button
                            key={`${cat.id}-${item.name}-${item.glyph}`}
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                            }}
                            onClick={(e) => {
                              e.stopPropagation();
                              onInsertCharacter(item);
                            }}
                            onMouseEnter={(e) => {
                              const rect = e.currentTarget.getBoundingClientRect();
                              setHovered({
                                item,
                                top: Math.max(
                                  56,
                                  Math.min(rect.top - 24, window.innerHeight - 165)
                                ),
                                left: Math.max(12, rect.left - 196),
                              });
                            }}
                            onMouseLeave={() => setHovered(null)}
                            aria-label={`Insert ${item.name} (${item.glyph})`}
                            className="h-8 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--accent-active)]/10 hover:border-[var(--accent-active)] hover:text-[var(--accent-active)] flex items-center justify-center text-[14px] font-serif cursor-pointer transition-colors"
                          >
                            {item.glyph}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Floating Hover Magnification Preview Card */}
      {hovered &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            data-testid="char-hover-preview"
            style={{
              position: 'fixed',
              top: `${hovered.top}px`,
              left: `${hovered.left}px`,
              zIndex: 85,
            }}
            className="pointer-events-none w-[184px] rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-xl p-3 text-center space-y-1.5"
          >
            <div className="text-[38px] leading-none font-serif text-[var(--text-primary)] py-1">
              {hovered.item.glyph}
            </div>
            <div className="text-[12px] font-semibold text-[var(--text-primary)] truncate">
              {hovered.item.name}
            </div>
            <div className="wolfram-code font-mono text-[10.5px] text-[var(--text-secondary)] truncate">
              {hovered.item.fullName}
            </div>
            {hovered.item.escAlias && (
              <div className="inline-flex items-center gap-1 text-[10px] text-[var(--text-muted)] bg-[var(--bg-subtle)] px-2 py-0.5 rounded border border-[var(--border-hairline)]">
                <kbd className="font-mono">Esc</kbd>
                <span className="font-mono text-[var(--text-primary)]">
                  {hovered.item.escAlias}
                </span>
                <kbd className="font-mono">Esc</kbd>
              </div>
            )}
          </div>,
          document.body
        )}
    </aside>
  );
}
