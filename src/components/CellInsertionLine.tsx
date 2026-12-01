import { useEffect, useRef, useState } from 'react';
import { ChevronRight, Plus } from 'lucide-react';
import type { CellStyleName } from '../types/notebook';

export interface CellInsertSpec {
  cellType: 'code' | 'text';
  styleName?: CellStyleName;
  inputMode?: 'code' | 'math';
  isFreeForm?: boolean;
}

interface CellInsertionLineProps {
  insertIndex: number;
  alwaysVisible?: boolean;
  onInsertCell: (index: number, spec: CellInsertSpec) => void;
}

const OTHER_TEXT_STYLES: CellStyleName[] = [
  'Title',
  'Subtitle',
  'Section',
  'Subsection',
  'Subsubsection',
  'Item',
  'Subitem',
];

export function CellInsertionLine({
  insertIndex,
  alwaysVisible = false,
  onInsertCell,
}: CellInsertionLineProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [otherTextOpen, setOtherTextOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setMenuOpen(false);
        setOtherTextOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setOtherTextOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  const choose = (spec: CellInsertSpec) => {
    setMenuOpen(false);
    setOtherTextOpen(false);
    onInsertCell(insertIndex, spec);
  };

  return (
    <div
      ref={containerRef}
      data-testid={`cell-insertion-line-${insertIndex}`}
      className="group/ins relative h-4 flex items-center pl-[58px] sm:pl-[74px] pr-6 select-none"
    >
      {/* Left-margin circular `+` trigger */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setMenuOpen((v) => !v);
          setOtherTextOpen(false);
        }}
        data-testid={`cell-insert-plus-${insertIndex}`}
        aria-label={`Insert cell at position ${insertIndex + 1}`}
        title="Insert a new cell"
        className={`relative z-20 w-5 h-5 -ml-6 mr-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[#dd1100] hover:text-[#dd1100] flex items-center justify-center cursor-pointer transition-opacity duration-150 ${
          alwaysVisible || menuOpen
            ? 'opacity-100'
            : 'opacity-0 group-hover/ins:opacity-100 focus:opacity-100'
        }`}
      >
        <Plus className="w-3 h-3" aria-hidden="true" />
      </button>

      {/* Horizontal clickable insertion bar */}
      <button
        type="button"
        onClick={() =>
          choose({ cellType: 'code', styleName: 'Input', inputMode: 'code' })
        }
        aria-label={`Quick insert Wolfram Language Input cell at position ${insertIndex + 1}`}
        className={`flex-1 h-[2px] rounded-full transition-opacity duration-150 cursor-pointer ${
          alwaysVisible || menuOpen
            ? 'bg-[var(--border-hairline)] hover:bg-[#1d5fa7] opacity-100'
            : 'bg-[#1d5fa7]/55 opacity-0 group-hover/ins:opacity-100'
        }`}
      />

      {/* Wolfram Cloud Cell Type Popup Menu */}
      {menuOpen && (
        <div
          data-testid={`cell-insert-menu-${insertIndex}`}
          className="absolute left-[54px] sm:left-[70px] top-full mt-0.5 z-50 w-60 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-xl py-1 text-[12px] text-[var(--text-primary)]"
        >
          <button
            type="button"
            onClick={() =>
              choose({ cellType: 'code', styleName: 'Input', inputMode: 'code' })
            }
            className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] flex items-center justify-between cursor-pointer"
          >
            <span className="font-medium">Wolfram Language Input</span>
            <span className="text-[10px] text-[var(--text-muted)]">default</span>
          </button>

          <button
            type="button"
            onClick={() =>
              choose({ cellType: 'text', styleName: 'Text' })
            }
            className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            Plain Text
          </button>

          <div
            className="relative"
            onMouseEnter={() => setOtherTextOpen(true)}
          >
            <button
              type="button"
              onClick={() => setOtherTextOpen((v) => !v)}
              className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] flex items-center justify-between cursor-pointer"
            >
              <span>Other Text…</span>
              <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            </button>
            {otherTextOpen && (
              <div className="absolute left-full top-0 ml-0.5 w-40 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-xl py-1 z-50">
                {OTHER_TEXT_STYLES.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => choose({ cellType: 'text', styleName: st })}
                    className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
                  >
                    {st}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="my-1 border-t border-[var(--border-hairline)]" />

          <button
            type="button"
            onClick={() =>
              choose({ cellType: 'code', styleName: 'Input', inputMode: 'math' })
            }
            className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] flex items-center justify-between cursor-pointer"
          >
            <span>2D Visual Math</span>
            <span className="text-[10px] font-mono text-[var(--text-muted)]">
              Ctrl 4
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              choose({
                cellType: 'code',
                styleName: 'Input',
                inputMode: 'code',
                isFreeForm: true,
              })
            }
            className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] flex items-center justify-between cursor-pointer"
          >
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-flex items-center justify-center w-4 h-4 rounded-[2px] bg-[#f58220] text-white text-[11px] font-bold">
                =
              </span>
              <span>Free-form Input</span>
            </span>
            <span className="text-[10px] font-mono text-[var(--text-muted)]">
              Ctrl =
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
