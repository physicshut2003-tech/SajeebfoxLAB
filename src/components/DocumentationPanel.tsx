import { useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  FileText,
  Maximize2,
  Minimize2,
  Play,
  Search,
  X,
} from 'lucide-react';
import {
  getWolframDoc,
  searchWolframDocs,
} from '../data/wolframDocs';
import { PdfManualViewer } from './PdfManualViewer';

export type DocumentationTab = 'pdf' | 'symbols';

interface DocumentationPanelProps {
  isOpen: boolean;
  activeTab: DocumentationTab;
  onChangeTab: (tab: DocumentationTab) => void;
  symbolName: string;
  onSelectSymbol: (symbol: string) => void;
  onClose: () => void;
  onInsertAndRunExample: (code: string) => void;
}

export function DocumentationPanel({
  isOpen,
  activeTab,
  onChangeTab,
  symbolName,
  onSelectSymbol,
  onClose,
  onInsertAndRunExample,
}: DocumentationPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [detailsOpen, setDetailsOpen] = useState(true);
  const [examplesOpen, setExamplesOpen] = useState(true);
  const [seeAlsoDropdown, setSeeAlsoDropdown] = useState(false);
  const [guidesDropdown, setGuidesDropdown] = useState(false);
  const [wideMode, setWideMode] = useState(false);

  if (!isOpen) return null;

  const doc = getWolframDoc(symbolName || 'While');
  const searchMatches = searchQuery.trim()
    ? searchWolframDocs(searchQuery)
    : [];

  return (
    <aside
      aria-label="SAJEEB FOXlab Documentation Center"
      data-testid="documentation-panel"
      className={`w-full shrink-0 border-t lg:border-t-0 lg:border-l border-[var(--border-hairline)] bg-[var(--bg-surface)] flex flex-col text-[12.5px] text-[var(--text-primary)] lg:h-[calc(100vh-78px)] lg:sticky lg:top-[78px] transition-[width] duration-150 ${
        activeTab === 'pdf'
          ? wideMode
            ? 'lg:w-[680px]'
            : 'lg:w-[500px]'
          : wideMode
            ? 'lg:w-[520px]'
            : 'lg:w-[376px]'
      }`}
    >
      {/* Dark Documentation Center Header */}
      <div className="bg-[#2b2b2b] text-white px-3.5 py-2.5 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <svg
            viewBox="0 0 24 24"
            className="w-4 h-4 shrink-0 text-[#dd1100]"
            aria-hidden="true"
          >
            <polygon
              fill="currentColor"
              points="12,1 14.8,7.4 21.8,6.6 17.2,12 21.8,17.4 14.8,16.6 12,23 9.2,16.6 2.2,17.4 6.8,12 2.2,6.6 9.2,7.4"
            />
          </svg>
          <div className="leading-tight truncate">
            <div className="text-[9.5px] font-semibold tracking-[0.1em] text-white/75">
              SAJEEB FOXlab
            </div>
            <div className="text-[12.5px] font-semibold text-white">
              Documentation Center
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setWideMode((v) => !v)}
            aria-label={wideMode ? 'Restore panel width' : 'Expand panel width'}
            title={wideMode ? 'Restore width' : 'Expand width'}
            className="hidden lg:inline-flex p-1 rounded text-white/70 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            {wideMode ? (
              <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Documentation Center"
            data-testid="close-docs-btn"
            className="p-1 rounded text-white/70 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Mode Switch Tabs: PDF Manual | Symbol Reference */}
      <div
        role="tablist"
        aria-label="Documentation sections"
        className="grid grid-cols-2 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] shrink-0 text-[12px]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'pdf'}
          data-testid="docs-tab-pdf"
          onClick={() => onChangeTab('pdf')}
          className={`px-3 py-2 inline-flex items-center justify-center gap-1.5 font-medium border-b-2 cursor-pointer transition-colors ${
            activeTab === 'pdf'
              ? 'border-[#dd1100] text-[var(--text-primary)] bg-[var(--bg-surface)]'
              : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <FileText className="w-3.5 h-3.5 text-[#dd1100]" aria-hidden="true" />
          <span>PDF Manual</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'symbols'}
          data-testid="docs-tab-symbols"
          onClick={() => onChangeTab('symbols')}
          className={`px-3 py-2 inline-flex items-center justify-center gap-1.5 font-medium border-b-2 cursor-pointer transition-colors ${
            activeTab === 'symbols'
              ? 'border-[#dd1100] text-[var(--text-primary)] bg-[var(--bg-surface)]'
              : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5 text-[#1d5fa7]" aria-hidden="true" />
          <span>Symbol Reference</span>
        </button>
      </div>

      {activeTab === 'pdf' ? (
        <PdfManualViewer />
      ) : (
        <>
          {/* Search Bar */}
          <div className="px-3.5 py-2 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] relative shrink-0">
            <div className="relative">
              <Search
                className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && searchQuery.trim()) {
                    const target = searchMatches[0] ?? searchQuery.trim();
                    onSelectSymbol(target);
                    setSearchQuery('');
                  }
                }}
                placeholder="Search Wolfram Documentation (e.g. While, Plot)..."
                aria-label="Search Wolfram Documentation"
                className="w-full pl-8 pr-2.5 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[12px] focus:outline-none focus:border-[#dd1100]"
              />
            </div>

            {searchQuery.trim() && (
              <div className="absolute left-3.5 right-3.5 top-full mt-0.5 z-30 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-lg max-h-[200px] overflow-y-auto py-1">
                {searchMatches.length > 0 ? (
                  searchMatches.map((sym) => (
                    <button
                      key={sym}
                      type="button"
                      onClick={() => {
                        onSelectSymbol(sym);
                        setSearchQuery('');
                      }}
                      className="w-full px-3 py-1.5 text-left font-mono text-[12px] hover:bg-[var(--bg-hover)] text-[var(--accent-active)] cursor-pointer"
                    >
                      {sym}
                    </button>
                  ))
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      onSelectSymbol(searchQuery.trim());
                      setSearchQuery('');
                    }}
                    className="w-full px-3 py-1.5 text-left text-[11.5px] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
                  >
                    Open reference for "{searchQuery.trim()}"
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Scrollable Documentation Article */}
          <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-4">
            {/* Top Reference Navigation: See Also ▾ | Related Guides ▾ */}
            <div className="flex items-center gap-3 text-[11.5px] border-b border-[var(--border-hairline)] pb-2 relative">
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setSeeAlsoDropdown((v) => !v);
                setGuidesDropdown(false);
              }}
              className="inline-flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <span>See Also</span>
              <ChevronDown className="w-3 h-3" />
            </button>
            {seeAlsoDropdown && (
              <div className="absolute left-0 top-full mt-1 z-20 min-w-[148px] rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-md py-1">
                {doc.seeAlso.map((sym) => (
                  <button
                    key={sym}
                    type="button"
                    onClick={() => {
                      onSelectSymbol(sym);
                      setSeeAlsoDropdown(false);
                    }}
                    className="w-full px-3 py-1 text-left font-mono text-[11.5px] text-[#1d5fa7] dark:text-[#6cb6ff] hover:bg-[var(--bg-hover)] cursor-pointer"
                  >
                    {sym}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setGuidesDropdown((v) => !v);
                setSeeAlsoDropdown(false);
              }}
              className="inline-flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <span>Related Guides</span>
              <ChevronDown className="w-3 h-3" />
            </button>
            {guidesDropdown && (
              <div className="absolute left-0 top-full mt-1 z-20 min-w-[200px] rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-md py-1">
                {doc.relatedGuides.map((g) => (
                  <div
                    key={g}
                    className="px-3 py-1 text-[11.5px] text-[var(--text-secondary)]"
                  >
                    {g}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Symbol Title */}
        <div>
          <div className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#dd1100]">
            {doc.category}
          </div>
          <h2
            data-testid="doc-symbol-title"
            className="text-[26px] font-bold tracking-tight text-[var(--text-primary)] leading-tight mt-0.5"
          >
            {doc.name}
          </h2>
        </div>

        {/* Authentic Blue-Bordered Usage Box */}
        <div className="rounded-sm border border-[#c7daf0] dark:border-[#2a4a6e] border-l-4 border-l-[#1d5fa7] bg-[#f4f8fc] dark:bg-[#132030] p-3 space-y-2.5">
          {doc.usages.map((u, idx) => (
            <div key={idx} className="space-y-0.5">
              <div className="wolfram-code font-mono text-[13px] font-semibold text-[var(--text-primary)]">
                {u.syntax}
              </div>
              <p className="text-[12px] text-[var(--text-secondary)] leading-relaxed">
                {u.description}
              </p>
            </div>
          ))}
        </div>

        {/* Collapsible Details Section */}
        <div className="border-t border-[var(--border-hairline)] pt-2.5">
          <button
            type="button"
            onClick={() => setDetailsOpen((v) => !v)}
            className="flex items-center gap-1.5 font-semibold text-[13px] text-[var(--text-primary)] cursor-pointer"
          >
            {detailsOpen ? (
              <ChevronDown className="w-3.5 h-3.5 text-[#dd1100]" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 text-[#dd1100]" />
            )}
            <span>Details</span>
          </button>
          {detailsOpen && (
            <ul className="mt-2 space-y-1.5 pl-4 list-disc text-[12px] text-[var(--text-secondary)] leading-relaxed">
              {doc.details.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          )}
        </div>

        {/* Collapsible Examples Section with Insert & Run */}
        <div className="border-t border-[var(--border-hairline)] pt-2.5">
          <button
            type="button"
            onClick={() => setExamplesOpen((v) => !v)}
            className="flex items-center gap-1.5 font-semibold text-[13px] text-[var(--text-primary)] cursor-pointer"
          >
            {examplesOpen ? (
              <ChevronDown className="w-3.5 h-3.5 text-[#dd1100]" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 text-[#dd1100]" />
            )}
            <span>Examples</span>
          </button>
          {examplesOpen && (
            <div className="mt-2.5 space-y-3">
              {doc.examples.map((ex, i) => (
                <div
                  key={i}
                  className="rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5 space-y-2"
                >
                  <p className="text-[11.5px] text-[var(--text-secondary)]">
                    {ex.description}
                  </p>
                  <pre className="wolfram-code font-mono text-[11.5px] leading-relaxed bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded p-2 overflow-x-auto text-[var(--text-primary)]">
                    {ex.code}
                  </pre>
                  {ex.expectedOutput && (
                    <div className="text-[11px] font-mono text-[var(--text-muted)]">
                      Out: {ex.expectedOutput}
                    </div>
                  )}
                  <button
                    type="button"
                    data-testid={`doc-insert-example-${i}`}
                    onClick={() => onInsertAndRunExample(ex.code)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#dd1100] hover:bg-[#b80e00] text-white text-[11px] font-medium cursor-pointer transition-colors"
                  >
                    <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                    <span>Insert &amp; Run</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* See Also Links */}
        <div className="border-t border-[var(--border-hairline)] pt-2.5 space-y-1.5">
          <div className="font-semibold text-[12px] text-[var(--text-primary)]">
            See Also
          </div>
          <div className="flex flex-wrap gap-x-2.5 gap-y-1">
            {doc.seeAlso.map((sym) => (
              <button
                key={sym}
                type="button"
                onClick={() => onSelectSymbol(sym)}
                className="font-mono text-[11.5px] text-[#1d5fa7] dark:text-[#6cb6ff] hover:underline cursor-pointer"
              >
                {sym}
              </button>
            ))}
          </div>
          <div className="pt-2 text-[10.5px] text-[var(--text-muted)]">
            Introduced in {doc.introduced}
          </div>
        </div>
          </div>
        </>
      )}
    </aside>
  );
}
