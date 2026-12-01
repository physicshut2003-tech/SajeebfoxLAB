import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  BookOpen,
  ChevronDown,
  Download,
  FileText,
  Moon,
  Play,
  Plus,
  RotateCcw,
  Sigma,
  Sun,
  Upload,
} from 'lucide-react';

export type StudioTheme = 'light' | 'dark';

interface TopToolbarProps {
  theme: StudioTheme;
  onToggleTheme: () => void;
  onRunAll: () => void;
  onAddCodeCell: () => void;
  onAddNoteCell: () => void;
  onRestartKernel: () => void;
  onSaveJson: () => void;
  onLoadJson: (file: File) => void;
  isPaletteOpen: boolean;
  onTogglePalette: () => void;
  isReferenceOpen: boolean;
  onToggleReference: () => void;
  symbolCount: number;
}

export function TopToolbar({
  theme,
  onToggleTheme,
  onRunAll,
  onAddCodeCell,
  onAddNoteCell,
  onRestartKernel,
  onSaveJson,
  onLoadJson,
  isPaletteOpen,
  onTogglePalette,
  isReferenceOpen,
  onToggleReference,
  symbolCount,
}: TopToolbarProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onLoadJson(file);
    }
    e.target.value = '';
  };

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [menuOpen]);

  return (
    <header className="sticky top-0 z-30 bg-[var(--bg-surface)]/95 backdrop-blur-sm border-b border-[var(--border-hairline)]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
        {/* Left: Clean, understated academic wordmark */}
        <div className="flex items-center gap-2 shrink-0" data-testid="brand-wordmark">
          <span className="text-[15px] font-semibold tracking-tight text-[var(--text-primary)] whitespace-nowrap">
            Sajeeb FOX
          </span>
          <span className="px-1.5 py-0.5 text-[10px] font-mono font-medium tracking-wider uppercase rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] leading-none select-none">
            LAB
          </span>
        </div>

        {/* Right: Uncluttered primary controls + grouped secondary menu */}
        <nav
          aria-label="Notebook toolbar"
          className="flex items-center gap-1.5"
        >
          <button
            type="button"
            onClick={onRunAll}
            data-testid="toolbar-run-all"
            title="Evaluate all cells sequentially"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[var(--accent-contrast)] bg-[var(--accent-primary)] hover:opacity-90 rounded-md transition-opacity duration-150 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-active)]"
          >
            <Play className="w-3 h-3 fill-current" aria-hidden="true" />
            <span>Run All</span>
          </button>

          <button
            type="button"
            onClick={onAddCodeCell}
            data-testid="toolbar-add-code"
            title="Insert new code cell below active cell"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] rounded-md transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5 text-[var(--text-secondary)]" aria-hidden="true" />
            <span>Code</span>
          </button>

          <button
            type="button"
            onClick={onAddNoteCell}
            data-testid="toolbar-add-note"
            title="Insert new text note cell below active cell"
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] rounded-md transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0"
          >
            <FileText className="w-3.5 h-3.5 text-[var(--text-secondary)]" aria-hidden="true" />
            <span>Note</span>
          </button>

          <div
            className="h-4 w-px bg-[var(--border-hairline)] mx-1 shrink-0"
            aria-hidden="true"
          />

          <button
            type="button"
            onClick={onTogglePalette}
            aria-expanded={isPaletteOpen}
            data-testid="toolbar-palette-toggle"
            title="Toggle 2D Math Palette"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
              isPaletteOpen
                ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)] border-[var(--border-strong)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] border-transparent'
            }`}
          >
            <Sigma className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden md:inline">Math Palette</span>
          </button>

          <button
            type="button"
            onClick={onToggleReference}
            aria-expanded={isReferenceOpen}
            data-testid="toolbar-ref-toggle"
            title="Toggle kernel symbols and syntax reference"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
              isReferenceOpen
                ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)] border-[var(--border-strong)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] border-transparent'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden md:inline">
              Ref{symbolCount > 0 ? ` (${symbolCount})` : ''}
            </span>
          </button>

          {/* Grouped Secondary Menu: Save JSON, Load JSON, Restart Kernel */}
          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              data-testid="toolbar-more-menu"
              title="Notebook file & kernel actions"
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                menuOpen
                  ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)] border-[var(--border-strong)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] border-transparent'
              }`}
            >
              <span>Notebook</span>
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            </button>

            {menuOpen && (
              <div
                role="menu"
                data-testid="toolbar-more-dropdown"
                className="absolute right-0 mt-1.5 w-48 rounded-md bg-[var(--bg-surface)] border border-[var(--border-strong)] py-1 z-50 shadow-sm"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onSaveJson();
                  }}
                  data-testid="toolbar-save-json"
                  className="w-full px-3 py-2 text-left text-xs text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[var(--text-secondary)]" aria-hidden="true" />
                  <span>Save Notebook (JSON)</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    fileInputRef.current?.click();
                  }}
                  data-testid="toolbar-load-json"
                  className="w-full px-3 py-2 text-left text-xs text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 text-[var(--text-secondary)]" aria-hidden="true" />
                  <span>Load Notebook (JSON)</span>
                </button>

                <div className="my-1 border-t border-[var(--border-hairline)]" />

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onRestartKernel();
                  }}
                  data-testid="toolbar-restart-kernel"
                  className="w-full px-3 py-2 text-left text-xs text-[var(--status-error)] hover:bg-[var(--bg-hover)] flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Restart Kernel</span>
                </button>
              </div>
            )}
          </div>

          <div
            className="h-4 w-px bg-[var(--border-hairline)] mx-0.5 shrink-0"
            aria-hidden="true"
          />

          {/* Clean Light / Dark Studio Theme Toggle */}
          <button
            type="button"
            onClick={onToggleTheme}
            data-testid="toolbar-theme-toggle"
            aria-label={
              theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'
            }
            title={
              theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'
            }
            className="inline-flex items-center gap-1.5 px-2 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] rounded-md transition-colors duration-150 cursor-pointer shrink-0"
          >
            {theme === 'light' ? (
              <Moon className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Sun className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">
              {theme === 'light' ? 'Dark' : 'Light'}
            </span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            aria-label="Load notebook JSON file"
            data-testid="load-json-input"
            className="sr-only"
          />
        </nav>
      </div>
    </header>
  );
}
