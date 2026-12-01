import { useState } from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  ChevronDown,
  X,
} from 'lucide-react';
import type {
  CellDingbat,
  CellFormatting,
  CellFrameStyle,
  CellStyleName,
  NotebookCell,
} from '../types/notebook';
import { HsvColorPicker } from './HsvColorPicker';

interface StyleOption {
  name: CellStyleName;
  shortcut?: string;
  previewClass: string;
}

const CELL_STYLE_OPTIONS: StyleOption[] = [
  { name: 'Title', shortcut: 'Alt 1', previewClass: 'text-[20px] font-bold tracking-tight' },
  { name: 'Subtitle', shortcut: 'Alt 2', previewClass: 'text-[15px] font-normal text-[var(--text-secondary)]' },
  { name: 'Chapter', shortcut: 'Alt 3', previewClass: 'text-[17px] font-semibold' },
  { name: 'Subchapter', shortcut: 'Alt 4', previewClass: 'text-[15px] font-semibold text-[var(--text-secondary)]' },
  { name: 'Section', shortcut: 'Alt 5', previewClass: 'text-[16px] font-bold' },
  { name: 'Subsection', shortcut: 'Alt 6', previewClass: 'text-[14px] font-semibold' },
  { name: 'Subsubsection', shortcut: 'Alt 7', previewClass: 'text-[13px] font-semibold' },
  { name: 'Text', shortcut: 'Alt 8', previewClass: 'text-[13px] font-normal' },
  { name: 'Code', shortcut: 'Alt 9', previewClass: 'text-[12.5px] font-mono' },
  { name: 'Input', previewClass: 'text-[12.5px] font-mono font-semibold' },
  { name: 'Output', previewClass: 'text-[12.5px] font-mono text-[var(--text-secondary)]' },
  { name: 'Item', previewClass: 'text-[13px] pl-1' },
  { name: 'Subitem', previewClass: 'text-[12.5px] pl-3 text-[var(--text-secondary)]' },
];

const FONT_FAMILIES = [
  { label: 'Source Sans Pro', value: '"IBM Plex Sans", "Source Sans Pro", sans-serif' },
  { label: 'Source Code Pro', value: '"JetBrains Mono", "Source Code Pro", monospace' },
  { label: 'JetBrains Mono', value: '"JetBrains Mono", monospace' },
  { label: 'Georgia', value: 'Georgia, serif' },
  { label: 'Times New Roman', value: '"Times New Roman", Times, serif' },
  { label: 'Arial', value: 'Arial, Helvetica, sans-serif' },
  { label: 'Courier New', value: '"Courier New", Courier, monospace' },
];

const FRAME_STYLES: CellFrameStyle[] = [
  'No Frame',
  'Thin Frame',
  'Medium Frame',
  'Dashed Frame',
  'Double Frame',
];

const DINGBATS: CellDingbat[] = ['None', '•', '▪', '▸', '★', '◆'];

interface FormattingPanelProps {
  isOpen: boolean;
  activeCell: NotebookCell | undefined;
  onClose: () => void;
  onChangeStyle: (styleName: CellStyleName) => void;
  onUpdateFormatting: (patch: Partial<CellFormatting>) => void;
  onClearFormatting: () => void;
}

export function FormattingPanel({
  isOpen,
  activeCell,
  onClose,
  onChangeStyle,
  onUpdateFormatting,
  onClearFormatting,
}: FormattingPanelProps) {
  const [styleMenuOpen, setStyleMenuOpen] = useState(false);

  if (!isOpen) return null;

  const currentStyle: CellStyleName =
    activeCell?.styleName ??
    (activeCell?.cellType === 'text' ? 'Text' : 'Input');
  const fmt = activeCell?.formatting ?? {};
  const fontSize = fmt.fontSize ?? (activeCell?.cellType === 'text' ? 14 : 14);
  const currentFont =
    fmt.fontFamily ??
    (activeCell?.cellType === 'text'
      ? FONT_FAMILIES[0].value
      : FONT_FAMILIES[1].value);

  return (
    <aside
      aria-label="Formatting panel"
      data-testid="formatting-panel"
      className="w-full lg:w-[274px] shrink-0 border-t lg:border-t-0 lg:border-l border-[var(--border-hairline)] bg-[var(--bg-surface)] flex flex-col select-none text-[12px] text-[var(--text-primary)]"
    >
      {/* Panel Header */}
      <div className="h-[38px] px-3.5 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] flex items-center justify-between shrink-0">
        <span className="font-semibold text-[13px] tracking-tight">
          Formatting
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Formatting panel"
          className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Scrollable Controls */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        {/* Cell Style Dropdown with live typography previews + Alt 1..9 */}
        <div className="space-y-1.5 relative">
          <div className="text-[11px] font-medium text-[var(--text-secondary)]">
            Cell Style
          </div>
          <button
            type="button"
            onClick={() => setStyleMenuOpen((prev) => !prev)}
            data-testid="formatting-style-trigger"
            className="w-full px-2.5 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] flex items-center justify-between text-[12.5px] font-medium cursor-pointer"
          >
            <span>{currentStyle}</span>
            <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)]" />
          </button>

          {styleMenuOpen && (
            <div
              data-testid="formatting-style-menu"
              className="mt-1 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-lg max-h-[260px] overflow-y-auto py-1"
            >
              {CELL_STYLE_OPTIONS.map((opt) => (
                <button
                  key={opt.name}
                  type="button"
                  data-testid={`style-option-${opt.name}`}
                  onClick={() => {
                    onChangeStyle(opt.name);
                    setStyleMenuOpen(false);
                  }}
                  className={`w-full px-3 py-1.5 text-left flex items-center justify-between gap-2 hover:bg-[var(--bg-hover)] cursor-pointer ${
                    currentStyle === opt.name
                      ? 'bg-[var(--accent-active)]/10 text-[var(--accent-active)]'
                      : ''
                  }`}
                >
                  <span className={opt.previewClass}>
                    {opt.name === 'Item'
                      ? '• Item'
                      : opt.name === 'Subitem'
                        ? '◦ Subitem'
                        : opt.name}
                  </span>
                  {opt.shortcut && (
                    <span className="text-[10px] font-mono text-[var(--text-muted)] shrink-0">
                      {opt.shortcut}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={onClearFormatting}
            data-testid="clear-formatting-btn"
            className="w-full mt-1.5 py-1.5 px-2.5 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[11.5px] font-medium text-[var(--text-primary)] cursor-pointer transition-colors"
          >
            Clear Formatting
          </button>
        </div>

        {/* Font Family */}
        <div className="space-y-1.5 pt-2 border-t border-[var(--border-hairline)]">
          <div className="text-[11px] font-medium text-[var(--text-secondary)]">
            Font Family
          </div>
          <div className="rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] max-h-[126px] overflow-y-auto divide-y divide-[var(--border-hairline)]/60">
            {FONT_FAMILIES.map((f) => {
              const active = currentFont === f.value;
              return (
                <button
                  key={f.label}
                  type="button"
                  onClick={() => onUpdateFormatting({ fontFamily: f.value })}
                  style={{ fontFamily: f.value }}
                  className={`w-full px-2.5 py-1.5 text-left text-[12px] hover:bg-[var(--bg-hover)] cursor-pointer transition-colors ${
                    active
                      ? 'bg-[var(--accent-active)]/12 text-[var(--accent-active)] font-semibold'
                      : 'text-[var(--text-primary)]'
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Font Size + B/I/U */}
        <div className="space-y-2.5 pt-2 border-t border-[var(--border-hairline)]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-[var(--text-secondary)]">
              Font Size
            </span>
            <div className="flex items-center gap-1">
              <input
                type="number"
                min={8}
                max={72}
                value={fontSize}
                onChange={(e) => {
                  const n = Math.max(8, Math.min(72, Number(e.target.value) || 14));
                  onUpdateFormatting({ fontSize: n });
                }}
                aria-label="Font size"
                className="w-12 px-1.5 py-1 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] font-mono text-[11.5px] text-center"
              />
              <button
                type="button"
                onClick={() =>
                  onUpdateFormatting({ fontSize: Math.max(8, fontSize - 2) })
                }
                aria-label="Decrease font size"
                className="px-2 py-1 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[11px] font-medium cursor-pointer"
              >
                A⁻
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateFormatting({ fontSize: Math.min(72, fontSize + 2) })
                }
                aria-label="Increase font size"
                className="px-2 py-1 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[11px] font-medium cursor-pointer"
              >
                A⁺
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-[var(--text-secondary)]">
              Face
            </span>
            <div className="inline-flex rounded border border-[var(--border-strong)] overflow-hidden">
              <button
                type="button"
                onClick={() => onUpdateFormatting({ bold: !fmt.bold })}
                aria-pressed={Boolean(fmt.bold)}
                aria-label="Toggle bold"
                className={`w-8 py-1 font-bold text-[12px] cursor-pointer transition-colors ${
                  fmt.bold
                    ? 'bg-[var(--accent-active)] text-white'
                    : 'bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                B
              </button>
              <button
                type="button"
                onClick={() => onUpdateFormatting({ italic: !fmt.italic })}
                aria-pressed={Boolean(fmt.italic)}
                aria-label="Toggle italic"
                className={`w-8 py-1 italic font-serif text-[12px] border-x border-[var(--border-strong)] cursor-pointer transition-colors ${
                  fmt.italic
                    ? 'bg-[var(--accent-active)] text-white'
                    : 'bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                I
              </button>
              <button
                type="button"
                onClick={() => onUpdateFormatting({ underline: !fmt.underline })}
                aria-pressed={Boolean(fmt.underline)}
                aria-label="Toggle underline"
                className={`w-8 py-1 underline text-[12px] cursor-pointer transition-colors ${
                  fmt.underline
                    ? 'bg-[var(--accent-active)] text-white'
                    : 'bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                U
              </button>
            </div>
          </div>
        </div>

        {/* Colors & Background with Interactive HSV Color Picker */}
        <div className="space-y-2 pt-2 border-t border-[var(--border-hairline)]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[var(--text-secondary)]">
              Text Color
            </span>
            <HsvColorPicker
              value={fmt.textColor}
              label="Text color picker"
              testId="text-color-picker"
              onChange={(color) => onUpdateFormatting({ textColor: color })}
            />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[var(--text-secondary)]">
              Background
            </span>
            <HsvColorPicker
              value={fmt.backgroundColor}
              label="Background color picker"
              testId="bg-color-picker"
              onChange={(color) => onUpdateFormatting({ backgroundColor: color })}
            />
          </div>
        </div>

        {/* Alignment */}
        <div className="flex items-center justify-between pt-2 border-t border-[var(--border-hairline)]">
          <span className="text-[11px] font-medium text-[var(--text-secondary)]">
            Alignment
          </span>
          <div className="inline-flex rounded border border-[var(--border-strong)] overflow-hidden">
            {(
              [
                { value: 'left', icon: AlignLeft, label: 'Align left' },
                { value: 'center', icon: AlignCenter, label: 'Align center' },
                { value: 'right', icon: AlignRight, label: 'Align right' },
                { value: 'justify', icon: AlignJustify, label: 'Justify' },
              ] as const
            ).map(({ value, icon: Icon, label }, idx) => {
              const active = (fmt.alignment ?? 'left') === value;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => onUpdateFormatting({ alignment: value })}
                  aria-label={label}
                  aria-pressed={active}
                  className={`p-1.5 cursor-pointer transition-colors ${
                    idx > 0 ? 'border-l border-[var(--border-strong)]' : ''
                  } ${
                    active
                      ? 'bg-[var(--accent-active)] text-white'
                      : 'bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              );
            })}
          </div>
        </div>

        {/* Frame Style + Frame Color */}
        <div className="space-y-1.5 pt-2 border-t border-[var(--border-hairline)]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[var(--text-secondary)]">
              Frame Style
            </span>
            <HsvColorPicker
              value={fmt.frameColor}
              label="Frame color picker"
              testId="frame-color-picker"
              onChange={(color) => onUpdateFormatting({ frameColor: color })}
            />
          </div>
          <select
            value={fmt.frameStyle ?? 'No Frame'}
            onChange={(e) =>
              onUpdateFormatting({
                frameStyle: e.target.value as CellFrameStyle,
              })
            }
            aria-label="Cell frame style"
            className="w-full px-2 py-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[12px] cursor-pointer"
          >
            {FRAME_STYLES.map((fs) => (
              <option key={fs} value={fs}>
                {fs}
              </option>
            ))}
          </select>
        </div>

        {/* Dingbat */}
        <div className="space-y-1.5 pt-2 border-t border-[var(--border-hairline)]">
          <div className="text-[11px] font-medium text-[var(--text-secondary)]">
            Dingbat
          </div>
          <div className="grid grid-cols-6 gap-1">
            {DINGBATS.map((d) => {
              const active = (fmt.dingbat ?? 'None') === d;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => onUpdateFormatting({ dingbat: d })}
                  className={`py-1 rounded border text-[12px] cursor-pointer transition-colors ${
                    active
                      ? 'border-[var(--accent-active)] bg-[var(--accent-active)]/12 text-[var(--accent-active)] font-semibold'
                      : 'border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  {d === 'None' ? '—' : d}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </aside>
  );
}
