import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  ChevronUp,
  FileCode2,
  FolderOpen,
  LayoutPanelLeft,
  Moon,
  Search,
  Sun,
  User,
  Check,
} from 'lucide-react';
import type { RightPanelMode, SavedNotebookRecord } from '../types/notebook';

export type CloudModalKind =
  | null
  | 'cloud-files'
  | 'file-info'
  | 'share'
  | 'publish'
  | 'upgrade'
  | 'language-intro'
  | 'insert-image'
  | 'insert-hyperlink';

interface WolframCloudHeaderProps {
  notebookTitle: string;
  onChangeTitle: (title: string) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  headerCollapsed: boolean;
  onToggleHeaderCollapsed: () => void;
  rightPanel: RightPanelMode;
  onToggleRightPanel: (panel: RightPanelMode) => void;
  magnification: number;
  onChangeMagnification: (mag: number) => void;
  recentFiles: SavedNotebookRecord[];
  canUndo: boolean;
  canRedo: boolean;
  onNewNotebook: (preset?: 'notebook' | 'chat' | 'alpha' | 'package' | 'text') => void;
  onOpenRecentFile: (record: SavedNotebookRecord) => void;
  onOpenModal: (modal: CloudModalKind) => void;
  onDuplicateNotebook: () => void;
  onDownloadNotebook: () => void;
  onUploadNotebookFile: (file: File) => void;
  onRevertToBackup: () => void;
  onMoveToTrash: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onEditAction: (action: 'cut' | 'copy' | 'paste') => void;
  onInsertInputFromAbove: () => void;
  onInsertOutputFromAbove: () => void;
  onInsertFreeForm: () => void;
  onInsertTexMath: () => void;
  onInsertInputForm: () => void;
  onEvaluateActiveCell: () => void;
  onEvaluateAllCells: () => void;
  onEvaluateInPlace: () => void;
  onAbortEvaluation: () => void;
  onDeleteAllOutput: () => void;
  onRestartSession: () => void;
  onOpenAllSubgroups: () => void;
  onCloseAllSubgroups: () => void;
  onOpenDocumentation: (symbol?: string, tab?: 'pdf' | 'symbols') => void;
  onShowNotice: (msg: string) => void;
}

type OpenMenuId =
  | null
  | 'quick-links'
  | 'file'
  | 'edit'
  | 'insert'
  | 'evaluation'
  | 'view';

const MAGNIFICATIONS = [50, 75, 100, 125, 150, 200, 300];

export function WolframCloudHeader({
  notebookTitle,
  onChangeTitle,
  theme,
  onToggleTheme,
  headerCollapsed,
  onToggleHeaderCollapsed,
  rightPanel,
  onToggleRightPanel,
  magnification,
  onChangeMagnification,
  recentFiles,
  canUndo,
  canRedo,
  onNewNotebook,
  onOpenRecentFile,
  onOpenModal,
  onDuplicateNotebook,
  onDownloadNotebook,
  onUploadNotebookFile,
  onRevertToBackup,
  onMoveToTrash,
  onUndo,
  onRedo,
  onEditAction,
  onInsertInputFromAbove,
  onInsertOutputFromAbove,
  onInsertFreeForm,
  onInsertTexMath,
  onInsertInputForm,
  onEvaluateActiveCell,
  onEvaluateAllCells,
  onEvaluateInPlace,
  onAbortEvaluation,
  onDeleteAllOutput,
  onRestartSession,
  onOpenAllSubgroups,
  onCloseAllSubgroups,
  onOpenDocumentation,
  onShowNotice,
}: WolframCloudHeaderProps) {
  const [openMenu, setOpenMenu] = useState<OpenMenuId>(null);
  const [fileSubmenu, setFileSubmenu] = useState<'none' | 'new' | 'new-web' | 'recent' | 'email'>('none');
  const [viewSubmenu, setViewSubmenu] = useState<'none' | 'magnification'>('none');
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(notebookTitle);
  const headerRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setTitleDraft(notebookTitle);
  }, [notebookTitle]);

  useEffect(() => {
    if (!openMenu) return;
    const handleOutside = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
        setFileSubmenu('none');
        setViewSubmenu('none');
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
        setFileSubmenu('none');
        setViewSubmenu('none');
      }
    };
    window.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      window.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [openMenu]);

  const closeMenus = () => {
    setOpenMenu(null);
    setFileSubmenu('none');
    setViewSubmenu('none');
  };

  const toggleMenu = (menu: OpenMenuId) => {
    setFileSubmenu('none');
    setViewSubmenu('none');
    setOpenMenu((prev) => (prev === menu ? null : menu));
  };

  const commitTitle = () => {
    const clean = titleDraft.trim() || '(unnamed)';
    onChangeTitle(clean);
    setEditingTitle(false);
  };

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-40 select-none shrink-0"
      data-testid="wolfram-cloud-header"
    >
      {/* Hidden JSON loader input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,.nb.json,application/json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onUploadNotebookFile(f);
          e.currentTarget.value = '';
        }}
      />

      {/* TIER 1: Collapsible Dark Wolfram Cloud Product Bar (#2b2b2b) */}
      {!headerCollapsed && (
        <div
          data-testid="product-header-bar"
          className="h-[40px] bg-[#2b2b2b] text-[#e5e5e5] px-3 sm:px-4 flex items-center justify-between gap-3 border-b border-black/40 text-[12px]"
        >
          {/* Left: Red Spikey Emblem + WOLFRAM CLOUD */}
          <div className="flex items-center gap-2 min-w-0">
            <svg
              viewBox="0 0 24 24"
              className="w-5 h-5 text-[#dd1100] shrink-0"
              aria-hidden="true"
            >
              <polygon
                fill="currentColor"
                points="12,1 14.8,7.4 21.8,6.6 17.2,12 21.8,17.4 14.8,16.6 12,23 9.2,16.6 2.2,17.4 6.8,12 2.2,6.6 9.2,7.4"
              />
            </svg>
            <span
              data-testid="brand-title"
              className="font-semibold tracking-[0.06em] text-[13px] text-white whitespace-nowrap"
            >
              SAJEEB <span className="font-normal text-[#d4d4d4]">FOXlab</span>
            </span>
          </div>

          {/* Right: UPGRADE, Documentation, Language Intro, Quick Links, Cloud Files, Search, Profile */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 text-[11.5px] shrink-0">
            <button
              type="button"
              onClick={() => onOpenModal('upgrade')}
              data-testid="upgrade-btn"
              className="px-2.5 py-1 rounded-[2px] bg-[#dd1100] hover:bg-[#c10f00] text-white text-[10.5px] font-semibold tracking-wider uppercase cursor-pointer transition-colors whitespace-nowrap"
            >
              UPGRADE ▸
            </button>

            <button
              type="button"
              onClick={() => onOpenDocumentation(undefined, 'pdf')}
              data-testid="top-documentation-btn"
              className="hidden sm:inline-flex items-center px-1.5 py-1 text-[#d4d4d4] hover:text-white cursor-pointer whitespace-nowrap"
            >
              Documentation
            </button>

            <button
              type="button"
              onClick={() => onOpenModal('language-intro')}
              data-testid="language-intro-btn"
              className="hidden lg:inline-flex items-center px-1.5 py-1 text-[#d4d4d4] hover:text-white cursor-pointer whitespace-nowrap"
            >
              Language Intro
            </button>

            {/* Quick Links dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => toggleMenu('quick-links')}
                data-testid="quick-links-btn"
                className="hidden md:inline-flex items-center gap-1 px-1.5 py-1 text-[#d4d4d4] hover:text-white cursor-pointer whitespace-nowrap"
              >
                <span>Quick Links</span>
                <ChevronDown className="w-3 h-3 opacity-80" />
              </button>
              {openMenu === 'quick-links' && (
                <div className="absolute right-0 top-full mt-1 w-52 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-lg py-1 z-50 text-[12px]">
                  <button
                    type="button"
                    onClick={() => {
                      onNewNotebook('notebook');
                      closeMenus();
                    }}
                    className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
                  >
                    New Wolfram Notebook
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onOpenDocumentation(undefined, 'pdf');
                      closeMenus();
                    }}
                    className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
                  >
                    Documentation Center
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onToggleRightPanel('structures');
                      closeMenus();
                    }}
                    className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
                  >
                    2D Math Structures
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onToggleRightPanel('operators');
                      closeMenus();
                    }}
                    className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
                  >
                    All Operators &amp; Symbols
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onToggleRightPanel('characters');
                      closeMenus();
                    }}
                    className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
                  >
                    Special Characters Palette
                  </button>
                  <div className="my-1 border-t border-[var(--border-hairline)]" />
                  <button
                    type="button"
                    onClick={() => {
                      onToggleTheme();
                      closeMenus();
                    }}
                    className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] flex items-center justify-between cursor-pointer"
                  >
                    <span>
                      {theme === 'light' ? 'Switch to Dark Theme' : 'Switch to Light Theme'}
                    </span>
                    {theme === 'light' ? (
                      <Moon className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                    ) : (
                      <Sun className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                    )}
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => onOpenModal('cloud-files')}
              data-testid="cloud-files-btn"
              className="inline-flex items-center gap-1 px-1.5 py-1 text-[#d4d4d4] hover:text-white cursor-pointer whitespace-nowrap"
            >
              <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Cloud Files</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenDocumentation('While', 'symbols')}
              aria-label="Search Documentation"
              title="Search Documentation"
              className="p-1.5 text-[#d4d4d4] hover:text-white rounded hover:bg-white/10 cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => onOpenModal('file-info')}
              aria-label="Account and notebook info"
              title="Account & Notebook Info"
              className="p-1.5 text-[#d4d4d4] hover:text-white rounded hover:bg-white/10 cursor-pointer"
            >
              <User className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* TIER 2: Document Sub-Toolbar (#f5f5f5 light / #1b1f26 dark) */}
      <div
        data-testid="document-subtoolbar"
        className="h-[38px] bg-[var(--toolbar-bg)] text-[var(--text-primary)] border-b border-[var(--border-hairline)] px-3 sm:px-4 flex items-center justify-between gap-2 text-[12px]"
      >
        {/* Left: Notebook icon + editable title `(unnamed)` */}
        <div className="flex items-center gap-2 min-w-0">
          <FileCode2
            className="w-4 h-4 text-[#dd1100] shrink-0"
            aria-hidden="true"
          />
          {editingTitle ? (
            <input
              type="text"
              value={titleDraft}
              autoFocus
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={commitTitle}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitTitle();
                if (e.key === 'Escape') {
                  setTitleDraft(notebookTitle);
                  setEditingTitle(false);
                }
              }}
              aria-label="Notebook title"
              className="px-1.5 py-0.5 text-[12.5px] font-medium bg-[var(--bg-surface)] border border-[var(--accent-active)] rounded focus:outline-none w-44"
            />
          ) : (
            <button
              type="button"
              onClick={() => setEditingTitle(true)}
              data-testid="notebook-title-btn"
              title="Click to rename notebook"
              className="text-[12.5px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] px-1.5 py-0.5 rounded truncate max-w-[160px] sm:max-w-[240px] cursor-pointer"
            >
              {notebookTitle}
            </button>
          )}
        </div>

        {/* Right: Classic Wolfram Cloud Menus */}
        <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
          {/* Sidebar panel toggle ⊞ */}
          <button
            type="button"
            onClick={() =>
              onToggleRightPanel(
                rightPanel === 'none' ? 'formatting' : 'none'
              )
            }
            aria-label="Toggle right inspector panel"
            title="Toggle side panel"
            className={`p-1.5 rounded hover:bg-[var(--bg-hover)] cursor-pointer transition-colors ${
              rightPanel !== 'none'
                ? 'bg-[var(--bg-hover)] text-[var(--accent-active)]'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            <LayoutPanelLeft className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          {/* FILE MENU */}
          <div className="relative">
            <button
              type="button"
              onClick={() => toggleMenu('file')}
              data-testid="menu-file"
              className={`inline-flex items-center gap-0.5 px-2 py-1 rounded hover:bg-[var(--bg-hover)] cursor-pointer ${
                openMenu === 'file' ? 'bg-[var(--bg-hover)] font-medium' : ''
              }`}
            >
              <span>File</span>
              <ChevronDown className="w-3 h-3 opacity-70" />
            </button>

            {openMenu === 'file' && (
              <div
                data-testid="menu-file-dropdown"
                className="absolute right-0 sm:left-0 top-full mt-1 w-52 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-lg py-1 z-50 text-[12px]"
              >
                {/* New ▸ */}
                <div
                  className="relative"
                  onMouseEnter={() => setFileSubmenu('new')}
                >
                  <button
                    type="button"
                    onClick={() => setFileSubmenu('new')}
                    className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] flex items-center justify-between cursor-pointer"
                  >
                    <span>New</span>
                    <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                  </button>

                  {(fileSubmenu === 'new' || fileSubmenu === 'new-web') && (
                    <div className="absolute left-full top-0 ml-0.5 w-48 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-lg py-1 z-50">
                      <button
                        type="button"
                        onClick={() => {
                          onNewNotebook('notebook');
                          closeMenus();
                        }}
                        className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
                      >
                        Notebook
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onNewNotebook('chat');
                          closeMenus();
                        }}
                        className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
                      >
                        Chat Notebook
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onNewNotebook('alpha');
                          closeMenus();
                        }}
                        className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
                      >
                        Wolfram|Alpha Notebook
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onNewNotebook('package');
                          closeMenus();
                        }}
                        className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
                      >
                        Package (.wl)
                      </button>
                      <div
                        className="relative"
                        onMouseEnter={() => setFileSubmenu('new-web')}
                      >
                        <button
                          type="button"
                          onClick={() => setFileSubmenu('new-web')}
                          className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] flex items-center justify-between cursor-pointer"
                        >
                          <span>Text/Web File</span>
                          <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                        </button>
                        {fileSubmenu === 'new-web' && (
                          <div className="absolute left-full top-0 ml-0.5 w-36 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-lg py-1 z-50">
                            {['JavaScript', 'Text', 'XML', 'CSS', 'HTML'].map(
                              (ext) => (
                                <button
                                  key={ext}
                                  type="button"
                                  onClick={() => {
                                    onNewNotebook('text');
                                    onShowNotice(`Created new ${ext} file`);
                                    closeMenus();
                                  }}
                                  className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
                                >
                                  {ext}
                                </button>
                              )
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Recent Files ▸ */}
                <div
                  className="relative"
                  onMouseEnter={() => setFileSubmenu('recent')}
                >
                  <button
                    type="button"
                    onClick={() => setFileSubmenu('recent')}
                    className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] flex items-center justify-between cursor-pointer"
                  >
                    <span>Recent Files</span>
                    <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                  </button>
                  {fileSubmenu === 'recent' && (
                    <div className="absolute left-full top-0 ml-0.5 w-52 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-lg py-1 z-50">
                      {recentFiles.length === 0 ? (
                        <div className="px-3 py-1.5 text-[11px] text-[var(--text-muted)]">
                          No saved files yet
                        </div>
                      ) : (
                        recentFiles.slice(0, 6).map((rf) => (
                          <button
                            key={rf.id}
                            type="button"
                            onClick={() => {
                              onOpenRecentFile(rf);
                              closeMenus();
                            }}
                            className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] truncate cursor-pointer"
                          >
                            {rf.title}
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onOpenModal('cloud-files');
                    closeMenus();
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  Browse Cloud Files
                </button>

                <div className="my-1 border-t border-[var(--border-hairline)]" />

                <button
                  type="button"
                  onClick={() => {
                    onDuplicateNotebook();
                    closeMenus();
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  Duplicate
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDownloadNotebook();
                    closeMenus();
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  Download
                </button>
                <button
                  type="button"
                  onClick={() => {
                    fileInputRef.current?.click();
                    closeMenus();
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  Open Local File…
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDownloadNotebook();
                    onShowNotice('Downloaded notebook file for Wolfram Desktop');
                    closeMenus();
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  Open in Desktop
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onOpenModal('share');
                    closeMenus();
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  Email to…
                </button>
                <button
                  type="button"
                  onClick={() => {
                    closeMenus();
                    window.print();
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  Open as PDF
                </button>

                <div className="my-1 border-t border-[var(--border-hairline)]" />

                <button
                  type="button"
                  onClick={() => {
                    onMoveToTrash();
                    closeMenus();
                  }}
                  className="w-full px-3 py-1.5 text-left text-[var(--status-error)] hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  Move to Trash
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onOpenModal('file-info');
                    closeMenus();
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  File Info
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onRevertToBackup();
                    closeMenus();
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  Revert to Backup
                </button>
              </div>
            )}
          </div>

          {/* EDIT MENU */}
          <div className="relative">
            <button
              type="button"
              onClick={() => toggleMenu('edit')}
              data-testid="menu-edit"
              className={`inline-flex items-center gap-0.5 px-2 py-1 rounded hover:bg-[var(--bg-hover)] cursor-pointer ${
                openMenu === 'edit' ? 'bg-[var(--bg-hover)] font-medium' : ''
              }`}
            >
              <span>Edit</span>
              <ChevronDown className="w-3 h-3 opacity-70" />
            </button>
            {openMenu === 'edit' && (
              <div className="absolute right-0 sm:left-0 top-full mt-1 w-48 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-lg py-1 z-50 text-[12px]">
                <button
                  type="button"
                  disabled={!canUndo}
                  onClick={() => {
                    onUndo();
                    closeMenus();
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] disabled:opacity-40 flex items-center justify-between cursor-pointer"
                >
                  <span>Undo</span>
                  <span className="text-[10.5px] font-mono text-[var(--text-muted)]">
                    Ctrl Z
                  </span>
                </button>
                <button
                  type="button"
                  disabled={!canRedo}
                  onClick={() => {
                    onRedo();
                    closeMenus();
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] disabled:opacity-40 flex items-center justify-between cursor-pointer"
                >
                  <span>Redo</span>
                  <span className="text-[10.5px] font-mono text-[var(--text-muted)]">
                    Ctrl ⇧ Z
                  </span>
                </button>
                <div className="my-1 border-t border-[var(--border-hairline)]" />
                <button
                  type="button"
                  onClick={() => {
                    onEditAction('cut');
                    closeMenus();
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] flex items-center justify-between cursor-pointer"
                >
                  <span>Cut</span>
                  <span className="text-[10.5px] font-mono text-[var(--text-muted)]">
                    Ctrl X
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onEditAction('copy');
                    closeMenus();
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] flex items-center justify-between cursor-pointer"
                >
                  <span>Copy</span>
                  <span className="text-[10.5px] font-mono text-[var(--text-muted)]">
                    Ctrl C
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onEditAction('paste');
                    closeMenus();
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] flex items-center justify-between cursor-pointer"
                >
                  <span>Paste</span>
                  <span className="text-[10.5px] font-mono text-[var(--text-muted)]">
                    Ctrl V
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* FORMAT DIRECT TOGGLE */}
          <button
            type="button"
            onClick={() => {
              closeMenus();
              onToggleRightPanel(
                rightPanel === 'formatting' ? 'none' : 'formatting'
              );
            }}
            data-testid="menu-format"
            className={`px-2 py-1 rounded hover:bg-[var(--bg-hover)] cursor-pointer transition-colors whitespace-nowrap ${
              rightPanel === 'formatting'
                ? 'bg-[var(--bg-hover)] text-[#dd1100] font-semibold'
                : ''
            }`}
          >
            Format
          </button>

          {/* 2D STRUCTURES DIRECT TOGGLE */}
          <button
            type="button"
            onClick={() => {
              closeMenus();
              onToggleRightPanel(
                rightPanel === 'structures' ? 'none' : 'structures'
              );
            }}
            data-testid="menu-structures"
            className={`px-2 py-1 rounded hover:bg-[var(--bg-hover)] cursor-pointer transition-colors whitespace-nowrap ${
              rightPanel === 'structures'
                ? 'bg-[var(--bg-hover)] text-[#dd1100] font-semibold'
                : ''
            }`}
          >
            2D Structures
          </button>

          {/* ALL OPERATORS & SYMBOLS DIRECT TOGGLE */}
          <button
            type="button"
            onClick={() => {
              closeMenus();
              onToggleRightPanel(
                rightPanel === 'operators' ? 'none' : 'operators'
              );
            }}
            data-testid="menu-operators"
            className={`px-2 py-1 rounded hover:bg-[var(--bg-hover)] cursor-pointer transition-colors whitespace-nowrap ${
              rightPanel === 'operators'
                ? 'bg-[var(--bg-hover)] text-[#dd1100] font-semibold'
                : ''
            }`}
          >
            Operators
          </button>

          {/* INSERT MENU */}
          <div className="relative">
            <button
              type="button"
              onClick={() => toggleMenu('insert')}
              data-testid="menu-insert"
              className={`inline-flex items-center gap-0.5 px-2 py-1 rounded hover:bg-[var(--bg-hover)] cursor-pointer ${
                openMenu === 'insert' ? 'bg-[var(--bg-hover)] font-medium' : ''
              }`}
            >
              <span>Insert</span>
              <ChevronDown className="w-3 h-3 opacity-70" />
            </button>
            {openMenu === 'insert' && (
              <div
                data-testid="menu-insert-dropdown"
                className="absolute right-0 sm:left-0 top-full mt-1 w-60 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-lg py-1 z-50 text-[12px]"
              >
                <button
                  type="button"
                  onClick={() => {
                    onOpenModal('insert-hyperlink');
                    closeMenus();
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  Hyperlink…
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onOpenModal('insert-image');
                    closeMenus();
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  Image…
                </button>
                <button
                  type="button"
                  data-testid="insert-2d-structures-item"
                  onClick={() => {
                    onToggleRightPanel('structures');
                    closeMenus();
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  2D Math Structures
                </button>
                <button
                  type="button"
                  data-testid="insert-operators-item"
                  onClick={() => {
                    onToggleRightPanel('operators');
                    closeMenus();
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  All Operators &amp; Symbols
                </button>
                <button
                  type="button"
                  data-testid="insert-special-chars-item"
                  onClick={() => {
                    onToggleRightPanel('characters');
                    closeMenus();
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  Special Characters
                </button>
                <div className="my-1 border-t border-[var(--border-hairline)]" />
                <button
                  type="button"
                  onClick={() => {
                    onInsertInputFromAbove();
                    closeMenus();
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] flex items-center justify-between cursor-pointer"
                >
                  <span>Input from Above</span>
                  <span className="text-[10.5px] font-mono text-[var(--text-muted)]">
                    Ctrl L
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onInsertOutputFromAbove();
                    closeMenus();
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] flex items-center justify-between cursor-pointer"
                >
                  <span>Output from Above</span>
                  <span className="text-[10.5px] font-mono text-[var(--text-muted)]">
                    Ctrl ⇧ L
                  </span>
                </button>
                <div className="my-1 border-t border-[var(--border-hairline)]" />
                <button
                  type="button"
                  onClick={() => {
                    onInsertFreeForm();
                    closeMenus();
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] flex items-center justify-between cursor-pointer"
                >
                  <span>Inline Free-form Input</span>
                  <span className="text-[10.5px] font-mono text-[var(--text-muted)]">
                    Ctrl =
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onInsertTexMath();
                    closeMenus();
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] flex items-center justify-between cursor-pointer"
                >
                  <span>TeX Math Formula</span>
                  <span className="text-[10.5px] font-mono text-[var(--text-muted)]">
                    Ctrl 4
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onInsertInputForm();
                    closeMenus();
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  Inline InputForm-based Input
                </button>
              </div>
            )}
          </div>

          {/* EVALUATION MENU */}
          <div className="relative">
            <button
              type="button"
              onClick={() => toggleMenu('evaluation')}
              data-testid="menu-evaluation"
              className={`inline-flex items-center gap-0.5 px-2 py-1 rounded hover:bg-[var(--bg-hover)] cursor-pointer ${
                openMenu === 'evaluation' ? 'bg-[var(--bg-hover)] font-medium' : ''
              }`}
            >
              <span>Evaluation</span>
              <ChevronDown className="w-3 h-3 opacity-70" />
            </button>
            {openMenu === 'evaluation' && (
              <div
                data-testid="menu-evaluation-dropdown"
                className="absolute right-0 sm:left-0 top-full mt-1 w-56 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-lg py-1 z-50 text-[12px]"
              >
                <button
                  type="button"
                  onClick={() => {
                    onEvaluateActiveCell();
                    closeMenus();
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] flex items-center justify-between cursor-pointer"
                >
                  <span>Evaluate Cells</span>
                  <span className="text-[10.5px] font-mono text-[var(--text-muted)]">
                    Shift ↵
                  </span>
                </button>
                <button
                  type="button"
                  data-testid="eval-all-menu-item"
                  onClick={() => {
                    onEvaluateAllCells();
                    closeMenus();
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  Evaluate All Cells
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onEvaluateInPlace();
                    closeMenus();
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] flex items-center justify-between cursor-pointer"
                >
                  <span>Evaluate in Place</span>
                  <span className="text-[10.5px] font-mono text-[var(--text-muted)]">
                    Ctrl ⇧ ↵
                  </span>
                </button>
                <div className="my-1 border-t border-[var(--border-hairline)]" />
                <button
                  type="button"
                  onClick={() => {
                    onAbortEvaluation();
                    closeMenus();
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  Abort Evaluation
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteAllOutput();
                    closeMenus();
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  Delete All Output
                </button>
                <div className="my-1 border-t border-[var(--border-hairline)]" />
                <button
                  type="button"
                  onClick={() => {
                    onRestartSession();
                    closeMenus();
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  Restart Session
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onRestartSession();
                    closeMenus();
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  Quit Kernel
                </button>
              </div>
            )}
          </div>

          {/* VIEW MENU */}
          <div className="relative">
            <button
              type="button"
              onClick={() => toggleMenu('view')}
              data-testid="menu-view"
              className={`inline-flex items-center gap-0.5 px-2 py-1 rounded hover:bg-[var(--bg-hover)] cursor-pointer ${
                openMenu === 'view' ? 'bg-[var(--bg-hover)] font-medium' : ''
              }`}
            >
              <span>View</span>
              <ChevronDown className="w-3 h-3 opacity-70" />
            </button>
            {openMenu === 'view' && (
              <div
                data-testid="menu-view-dropdown"
                className="absolute right-0 top-full mt-1 w-52 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-lg py-1 z-50 text-[12px]"
              >
                <button
                  type="button"
                  onClick={() => {
                    onOpenAllSubgroups();
                    closeMenus();
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  Open All Subgroups
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onCloseAllSubgroups();
                    closeMenus();
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  Close All Subgroups
                </button>
                <div className="my-1 border-t border-[var(--border-hairline)]" />

                {/* Magnification ▸ */}
                <div
                  className="relative"
                  onMouseEnter={() => setViewSubmenu('magnification')}
                >
                  <button
                    type="button"
                    data-testid="view-magnification-trigger"
                    onClick={() => setViewSubmenu('magnification')}
                    className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] flex items-center justify-between cursor-pointer"
                  >
                    <span>Magnification ({magnification}%)</span>
                    <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                  </button>
                  {viewSubmenu === 'magnification' && (
                    <div
                      data-testid="magnification-submenu"
                      className="absolute right-full top-0 mr-0.5 w-32 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-lg py-1 z-50"
                    >
                      {MAGNIFICATIONS.map((mag) => (
                        <button
                          key={mag}
                          type="button"
                          data-testid={`mag-option-${mag}`}
                          onClick={() => {
                            onChangeMagnification(mag);
                            closeMenus();
                          }}
                          className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] flex items-center justify-between cursor-pointer"
                        >
                          <span>{mag}%</span>
                          {magnification === mag && (
                            <Check className="w-3.5 h-3.5 text-[#dd1100]" />
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="my-1 border-t border-[var(--border-hairline)]" />
                <button
                  type="button"
                  onClick={() => {
                    onToggleTheme();
                    closeMenus();
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] flex items-center justify-between cursor-pointer"
                >
                  <span>{theme === 'light' ? 'Dark Mode' : 'Light Mode'}</span>
                  {theme === 'light' ? (
                    <Moon className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                  ) : (
                    <Sun className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                  )}
                </button>
              </div>
            )}
          </div>

          {/* HELP */}
          <button
            type="button"
            onClick={() => {
              closeMenus();
              onOpenDocumentation(undefined, 'pdf');
            }}
            data-testid="menu-help"
            className={`hidden sm:inline-flex px-2 py-1 rounded hover:bg-[var(--bg-hover)] cursor-pointer ${
              rightPanel === 'documentation'
                ? 'bg-[var(--bg-hover)] text-[#dd1100] font-semibold'
                : ''
            }`}
          >
            Help
          </button>

          {/* SHARE & PUBLISH */}
          <button
            type="button"
            onClick={() => {
              closeMenus();
              onOpenModal('share');
            }}
            className="hidden md:inline-flex px-2 py-1 rounded hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            Share
          </button>

          <button
            type="button"
            onClick={() => {
              closeMenus();
              onOpenModal('publish');
            }}
            className="hidden md:inline-flex px-2 py-1 rounded hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            Publish
          </button>

          {/* Hide / Show Product Header chevron (`^` / `v`) */}
          <button
            type="button"
            onClick={onToggleHeaderCollapsed}
            data-testid="toggle-product-header-btn"
            aria-label={
              headerCollapsed ? 'Show product header' : 'Hide product header'
            }
            title={
              headerCollapsed ? 'Show product header' : 'Hide product header'
            }
            className="ml-1 p-1 rounded border border-transparent hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] cursor-pointer"
          >
            {headerCollapsed ? (
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
