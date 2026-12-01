import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  FileCode2,
  FolderOpen,
  Play,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { SavedNotebookRecord } from '../types/notebook';
import type { CloudModalKind } from './WolframCloudHeader';

interface CloudFilesModalProps {
  modal: CloudModalKind;
  onClose: () => void;
  notebookTitle: string;
  cellCount: number;
  evaluatedCount: number;
  symbolCount: number;
  magnification: number;
  savedFiles: SavedNotebookRecord[];
  onSaveCurrentToCloud: () => void;
  onOpenSavedFile: (record: SavedNotebookRecord) => void;
  onDeleteSavedFile: (id: string) => void;
  onInsertAndRunCode: (code: string) => void;
  onInsertImageCell: (url: string, caption: string) => void;
  onInsertHyperlink: (label: string, url: string) => void;
}

const LANGUAGE_INTRO_EXAMPLES = [
  {
    title: 'Prime Fibonacci Numbers (While + Select + PrimeQ)',
    description:
      'Collect Fibonacci numbers below 1500, remove duplicates, filter primes, and count them.',
    code: 'fibList = {};\nn = 1;\nWhile[Fibonacci[n] < 1500,\n  AppendTo[fibList, Fibonacci[n]];\n  n++\n];\nprimeFibs = Select[DeleteDuplicates[fibList], PrimeQ]\nLength[primeFibs]',
  },
  {
    title: 'Symbolic Calculus (Integrate)',
    description: 'Compute an exact definite integral using Wolfram Language.',
    code: 'Integrate[Sin[x]^2, {x, 0, Pi}]',
  },
  {
    title: '3D Surface Visualization (Plot3D)',
    description: 'Render an interactive 3D wave surface you can orbit and zoom.',
    code: 'Plot3D[Sin[Sqrt[x^2 + y^2]], {x, -5, 5}, {y, -5, 5}]',
  },
  {
    title: 'Interactive Sliders (Manipulate)',
    description: 'Explore amplitude and frequency dynamically with live controls.',
    code: 'Manipulate[Plot[A Sin[w x], {x, -2 Pi, 2 Pi}], {A, 1, 5}, {w, 1, 5}]',
  },
];

export function CloudFilesModal({
  modal,
  onClose,
  notebookTitle,
  cellCount,
  evaluatedCount,
  symbolCount,
  magnification,
  savedFiles,
  onSaveCurrentToCloud,
  onOpenSavedFile,
  onDeleteSavedFile,
  onInsertAndRunCode,
  onInsertImageCell,
  onInsertHyperlink,
}: CloudFilesModalProps) {
  const [copiedLink, setCopiedLink] = useState(false);
  const [shareAccess, setShareAccess] = useState<'private' | 'view' | 'edit'>('view');
  const [imageUrl, setImageUrl] = useState('');
  const [imageCaption, setImageCaption] = useState('');
  const [linkLabel, setLinkLabel] = useState('Wolfram Language Documentation');
  const [linkUrl, setLinkUrl] = useState('https://reference.wolfram.com/language/');

  useEffect(() => {
    if (!modal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modal, onClose]);

  if (!modal) return null;

  if (modal === 'upgrade') {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="সাজীব কে চা খাওয়াও"
        data-testid="cloud-modal-upgrade"
        onClick={onClose}
        className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-[360px] rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xl px-8 py-10 text-center"
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute top-2.5 right-2.5 p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
          <p
            data-testid="upgrade-tea-message"
            className="text-[20px] font-semibold tracking-tight text-[var(--text-primary)]"
          >
            সাজীব কে চা খাওয়াও
          </p>
        </div>
      </div>
    );
  }

  const shareUrl = `${typeof window !== 'undefined' ? window.location.origin : 'https://sajeebfoxlab.local'}/obj/${encodeURIComponent(
    notebookTitle.replace(/\s+/g, '-')
  )}`;

  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid={`cloud-modal-${modal}`}
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[540px] max-h-[84vh] rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Modal Header */}
        <div className="px-4 py-3 bg-[#2b2b2b] text-white flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-[13.5px]">
            <svg
              viewBox="0 0 24 24"
              className="w-4 h-4 text-[#dd1100]"
              aria-hidden="true"
            >
              <polygon
                fill="currentColor"
                points="12,1 14.8,7.4 21.8,6.6 17.2,12 21.8,17.4 14.8,16.6 12,23 9.2,16.6 2.2,17.4 6.8,12 2.2,6.6 9.2,7.4"
              />
            </svg>
            <span>
              {modal === 'cloud-files' && 'Cloud Files'}
              {modal === 'file-info' && 'Notebook File Info'}
              {modal === 'share' && 'Share Notebook'}
              {modal === 'publish' && 'Publish to Cloud'}
              {modal === 'language-intro' && 'Wolfram Language Introduction'}
              {modal === 'insert-image' && 'Insert Image'}
              {modal === 'insert-hyperlink' && 'Insert Hyperlink'}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1 rounded text-white/70 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 text-[13px] space-y-4">
          {modal === 'cloud-files' && (
            <>
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-hairline)]">
                <div className="text-[12px] text-[var(--text-secondary)]">
                  Saved notebooks in your browser cloud workspace
                </div>
                <button
                  type="button"
                  onClick={onSaveCurrentToCloud}
                  data-testid="save-to-cloud-btn"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#dd1100] hover:bg-[#b80e00] text-white text-[12px] font-medium cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Save Current</span>
                </button>
              </div>

              {savedFiles.length === 0 ? (
                <div className="py-8 text-center text-[var(--text-muted)] space-y-2">
                  <FolderOpen className="w-8 h-8 mx-auto opacity-40" />
                  <p>No saved notebooks yet. Click "Save Current" to store this notebook.</p>
                </div>
              ) : (
                <div className="divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)] rounded">
                  {savedFiles.map((rec) => (
                    <div
                      key={rec.id}
                      className="px-3 py-2.5 flex items-center justify-between gap-3 hover:bg-[var(--bg-subtle)]"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onOpenSavedFile(rec);
                          onClose();
                        }}
                        className="flex items-center gap-2.5 min-w-0 text-left flex-1 cursor-pointer"
                      >
                        <FileCode2 className="w-4 h-4 text-[#dd1100] shrink-0" />
                        <div className="min-w-0">
                          <div className="font-medium truncate">{rec.title}</div>
                          <div className="text-[11px] text-[var(--text-muted)]">
                            {rec.cellCount} cells ·{' '}
                            {new Date(rec.updatedAt).toLocaleString()}
                          </div>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSavedFile(rec.id)}
                        aria-label={`Delete ${rec.title}`}
                        className="p-1.5 text-[var(--text-muted)] hover:text-[var(--status-error)] rounded hover:bg-[var(--bg-hover)] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {modal === 'file-info' && (
            <div className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2 text-[12.5px] bg-[var(--bg-subtle)] p-3 rounded border border-[var(--border-hairline)]">
                <div className="text-[var(--text-muted)]">Document Title</div>
                <div className="font-medium">{notebookTitle}</div>
                <div className="text-[var(--text-muted)]">Total Cells</div>
                <div className="font-mono">{cellCount}</div>
                <div className="text-[var(--text-muted)]">Evaluated Cells</div>
                <div className="font-mono">{evaluatedCount}</div>
                <div className="text-[var(--text-muted)]">Kernel Symbols</div>
                <div className="font-mono">{symbolCount}</div>
                <div className="text-[var(--text-muted)]">Magnification</div>
                <div className="font-mono">{magnification}%</div>
              </div>
            </div>
          )}

          {modal === 'share' && (
            <div className="space-y-3">
              <p className="text-[12.5px] text-[var(--text-secondary)]">
                Configure access permissions and share a link to{' '}
                <strong>{notebookTitle}</strong>.
              </p>
              <div className="flex gap-2">
                {(['private', 'view', 'edit'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setShareAccess(mode)}
                    className={`flex-1 py-1.5 px-2.5 rounded border text-[12px] capitalize cursor-pointer ${
                      shareAccess === mode
                        ? 'border-[#dd1100] bg-[#dd1100]/10 text-[#dd1100] font-semibold'
                        : 'border-[var(--border-strong)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    {mode === 'private'
                      ? 'Private'
                      : mode === 'view'
                        ? 'Anyone can view'
                        : 'Anyone can edit'}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  readOnly
                  value={shareUrl}
                  className="flex-1 px-2.5 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] font-mono text-[11.5px]"
                />
                <button
                  type="button"
                  onClick={() => copyText(shareUrl)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#1d5fa7] hover:opacity-90 text-white text-[12px] font-medium cursor-pointer"
                >
                  {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedLink ? 'Copied' : 'Copy Link'}</span>
                </button>
              </div>
            </div>
          )}

          {modal === 'publish' && (
            <div className="space-y-3">
              <p className="text-[12.5px] text-[var(--text-secondary)]">
                Publish a public snapshot of <strong>{notebookTitle}</strong> and save a backup copy to Cloud Files.
              </p>
              <div className="p-3 rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)] space-y-2">
                <div className="text-[11px] font-medium text-[var(--text-muted)]">
                  Published Cloud URL
                </div>
                <div className="font-mono text-[12px] break-all">{shareUrl}</div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onSaveCurrentToCloud();
                    copyText(shareUrl);
                  }}
                  className="px-3.5 py-1.5 rounded bg-[#dd1100] hover:bg-[#b80e00] text-white text-[12px] font-medium cursor-pointer"
                >
                  {copiedLink ? 'Published & Copied URL!' : 'Publish & Copy URL'}
                </button>
              </div>
            </div>
          )}

          {modal === 'language-intro' && (
            <div className="space-y-3">
              <p className="text-[12.5px] text-[var(--text-secondary)]">
                Click any Wolfram Language example below to insert it into your notebook and evaluate it immediately.
              </p>
              {LANGUAGE_INTRO_EXAMPLES.map((ex) => (
                <div
                  key={ex.title}
                  className="p-3 rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 space-y-2"
                >
                  <div className="font-semibold text-[12.5px]">{ex.title}</div>
                  <p className="text-[11.5px] text-[var(--text-secondary)]">
                    {ex.description}
                  </p>
                  <pre className="wolfram-code font-mono text-[11.5px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded p-2 overflow-x-auto">
                    {ex.code}
                  </pre>
                  <button
                    type="button"
                    onClick={() => {
                      onInsertAndRunCode(ex.code);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#dd1100] hover:bg-[#b80e00] text-white text-[11.5px] font-medium cursor-pointer"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    <span>Insert &amp; Run</span>
                  </button>
                </div>
              ))}
            </div>
          )}

          {modal === 'insert-image' && (
            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-[11.5px] font-medium text-[var(--text-secondary)]">
                  Image URL or upload from device
                </label>
                <input
                  type="url"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://example.com/diagram.png"
                  className="w-full px-2.5 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[12.5px]"
                />
              </div>
              <div>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === 'string') {
                        setImageUrl(reader.result);
                        if (!imageCaption) setImageCaption(file.name);
                      }
                    };
                    reader.readAsDataURL(file);
                  }}
                  className="text-[12px]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11.5px] font-medium text-[var(--text-secondary)]">
                  Caption (optional)
                </label>
                <input
                  type="text"
                  value={imageCaption}
                  onChange={(e) => setImageCaption(e.target.value)}
                  placeholder="Figure caption"
                  className="w-full px-2.5 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[12.5px]"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3 py-1.5 rounded border border-[var(--border-strong)] text-[12px] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!imageUrl.trim()}
                  onClick={() => {
                    onInsertImageCell(imageUrl.trim(), imageCaption.trim());
                    setImageUrl('');
                    setImageCaption('');
                    onClose();
                  }}
                  className="px-3 py-1.5 rounded bg-[#dd1100] disabled:opacity-40 text-white text-[12px] font-medium cursor-pointer"
                >
                  Insert Image
                </button>
              </div>
            </div>
          )}

          {modal === 'insert-hyperlink' && (
            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-[11.5px] font-medium text-[var(--text-secondary)]">
                  Link Label
                </label>
                <input
                  type="text"
                  value={linkLabel}
                  onChange={(e) => setLinkLabel(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[12.5px]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11.5px] font-medium text-[var(--text-secondary)]">
                  URL
                </label>
                <input
                  type="url"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[12.5px]"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3 py-1.5 rounded border border-[var(--border-strong)] text-[12px] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!linkUrl.trim()}
                  onClick={() => {
                    onInsertHyperlink(
                      linkLabel.trim() || linkUrl.trim(),
                      linkUrl.trim()
                    );
                    onClose();
                  }}
                  className="px-3 py-1.5 rounded bg-[#dd1100] disabled:opacity-40 text-white text-[12px] font-medium cursor-pointer"
                >
                  Insert Hyperlink
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
