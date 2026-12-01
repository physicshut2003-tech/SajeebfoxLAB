import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
} from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  ArrowRight,
  Check,
  ChevronRight,
  Code2,
  Copy,
  Play,
  Plus,
  Settings,
  Sigma,
  Trash2,
} from 'lucide-react';
import type {
  CellFormatting,
  CellOutputEntry,
  CellStyleName,
  NotebookCell,
} from '../types/notebook';
import {
  validateWolframLive,
  type LiveValidationResult,
} from '../engine/liveValidator';
import { CodeEditor } from './CodeEditor';
import { ErrorBoundary } from './ErrorBoundary';
import {
  MathLiveEditor,
  type MathLiveEditorHandle,
} from './MathLiveEditor';
import { MathOutput } from './MathOutput';
import { PlotRenderer } from './PlotRenderer';
import { ManipulateWidget } from './ManipulateWidget';

interface NotebookCellRowProps {
  cell: NotebookCell;
  index: number;
  totalCells: number;
  theme: 'light' | 'dark';
  userSymbols: string[];
  isActive: boolean;
  isSelected: boolean;
  selectedCount: number;
  shouldFocus: boolean;
  onFocusHandled: () => void;
  onActivate: (id: string) => void;
  onBracketSelect: (id: string, event: MouseEvent<HTMLButtonElement>) => void;
  onChangeCode: (id: string, code: string) => void;
  onChangeLatex: (id: string, latex: string) => void;
  onChangeInputMode: (id: string, mode: 'math' | 'code') => void;
  onChangeCellType: (id: string, cellType: 'code' | 'text', styleName?: CellStyleName) => void;
  onApplyInlineFix: (id: string, fixedCode: string) => void;
  onEvaluate: (id: string, advanceBelow: boolean) => void;
  onAddBelow: (id: string) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  onDeleteSelectedOrCell: (id: string) => void;
  onMove: (id: string, direction: 'up' | 'down') => void;
  onDivideCell: (id: string) => void;
  onMergeWithBelow: (id: string) => void;
  onToggleCollapse: (id: string) => void;
  onToggleInitialization: (id: string) => void;
  onClearCellFormatting: (id: string) => void;
  onOpenFormatting: (id: string) => void;
  onOpenDocs: (symbolName: string) => void;
  onNavigateCell: (index: number, direction: 'prev' | 'next') => void;
  onRegisterTextarea: (id: string, el: HTMLTextAreaElement | null) => void;
  onRegisterMathField: (id: string, handle: MathLiveEditorHandle | null) => void;
}

function getStyleTypographyClasses(styleName?: CellStyleName): string {
  switch (styleName) {
    case 'Title':
      return 'text-[30px] font-bold tracking-tight leading-tight';
    case 'Subtitle':
      return 'text-[19px] font-normal text-[var(--text-secondary)] leading-snug';
    case 'Chapter':
      return 'text-[24px] font-bold tracking-tight leading-snug';
    case 'Subchapter':
      return 'text-[20px] font-semibold text-[var(--text-secondary)] leading-snug';
    case 'Section':
      return 'text-[20px] font-bold tracking-tight leading-snug border-t border-[var(--border-hairline)] pt-2';
    case 'Subsection':
      return 'text-[16px] font-semibold leading-snug';
    case 'Subsubsection':
      return 'text-[14.5px] font-semibold leading-snug';
    case 'Item':
      return 'text-[14px] leading-relaxed pl-3';
    case 'Subitem':
      return 'text-[13.5px] leading-relaxed pl-7 text-[var(--text-secondary)]';
    default:
      return 'text-[14px] leading-relaxed';
  }
}

function getFrameStyle(formatting?: CellFormatting): CSSProperties {
  const s: CSSProperties = {};
  if (formatting?.backgroundColor) {
    s.backgroundColor = formatting.backgroundColor;
  }
  const color = formatting?.frameColor || 'var(--border-strong)';
  switch (formatting?.frameStyle) {
    case 'Thin Frame':
      s.border = `1px solid ${color}`;
      break;
    case 'Medium Frame':
      s.border = `2px solid ${color}`;
      break;
    case 'Dashed Frame':
      s.border = `1.5px dashed ${color}`;
      break;
    case 'Double Frame':
      s.border = `4px double ${color}`;
      break;
    default:
      break;
  }
  return s;
}

export function NotebookCellRow({
  cell,
  index,
  totalCells,
  theme,
  userSymbols,
  isActive,
  isSelected,
  selectedCount,
  shouldFocus,
  onFocusHandled,
  onActivate,
  onBracketSelect,
  onChangeCode,
  onChangeLatex,
  onChangeInputMode,
  onChangeCellType,
  onApplyInlineFix,
  onEvaluate,
  onAddBelow,
  onDuplicate,
  onDelete,
  onDeleteSelectedOrCell,
  onDivideCell,
  onMergeWithBelow,
  onToggleCollapse,
  onToggleInitialization,
  onClearCellFormatting,
  onOpenFormatting,
  onOpenDocs,
  onNavigateCell,
  onRegisterTextarea,
  onRegisterMathField,
}: NotebookCellRowProps) {
  const noteTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const gearBtnRef = useRef<HTMLButtonElement | null>(null);
  const contextMenuRef = useRef<HTMLDivElement | null>(null);
  const [contextMenuCoords, setContextMenuCoords] = useState<{
    top: number;
    left: number;
  } | null>(null);

  const isTextCell = cell.cellType === 'text';
  const inputMode: 'math' | 'code' = isTextCell
    ? 'code'
    : (cell.inputMode ?? 'code');

  const [liveValidation, setLiveValidation] = useState<LiveValidationResult>(
    () =>
      isTextCell
        ? { valid: true, status: 'empty', message: null }
        : validateWolframLive(cell.code, {
            inputMode,
            rawLatex: cell.latex,
          })
  );

  const isFirstValidationRef = useRef(true);

  useEffect(() => {
    if (isTextCell) {
      setLiveValidation({ valid: true, status: 'empty', message: null });
      return;
    }
    if (isFirstValidationRef.current) {
      isFirstValidationRef.current = false;
      setLiveValidation(
        validateWolframLive(cell.code, {
          inputMode,
          rawLatex: cell.latex,
        })
      );
      return;
    }
    setLiveValidation((prev) =>
      prev.status === 'error'
        ? { valid: true, status: 'empty', message: null }
        : prev
    );
    const timer = window.setTimeout(() => {
      setLiveValidation(
        validateWolframLive(cell.code, {
          inputMode,
          rawLatex: cell.latex,
        })
      );
    }, 700);
    return () => window.clearTimeout(timer);
  }, [cell.code, cell.latex, inputMode, isTextCell]);

  // Close gear context menu on outside click / Esc
  useEffect(() => {
    if (!contextMenuCoords) return;
    const onDown = (e: globalThis.MouseEvent) => {
      const target = e.target as Node;
      if (
        contextMenuRef.current?.contains(target) ||
        gearBtnRef.current?.contains(target)
      ) {
        return;
      }
      setContextMenuCoords(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setContextMenuCoords(null);
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [contextMenuCoords]);

  const handleEvaluateNow = useCallback(
    (advanceBelow: boolean) => {
      if (!isTextCell) {
        setLiveValidation(
          validateWolframLive(cell.code, {
            inputMode,
            rawLatex: cell.latex,
          })
        );
      }
      onEvaluate(cell.id, advanceBelow);
    },
    [cell.code, cell.id, cell.latex, inputMode, isTextCell, onEvaluate]
  );

  const handleRegisterMf = useCallback(
    (handle: MathLiveEditorHandle | null) => {
      onRegisterMathField(cell.id, handle);
    },
    [cell.id, onRegisterMathField]
  );

  const handleRegisterCodeTextarea = useCallback(
    (el: HTMLTextAreaElement | null) => {
      onRegisterTextarea(cell.id, el);
    },
    [cell.id, onRegisterTextarea]
  );

  useEffect(() => {
    if (!isTextCell) return;
    const el = noteTextareaRef.current;
    if (!el) return;
    el.style.height = '0px';
    el.style.height = `${Math.max(el.scrollHeight, 34)}px`;
  }, [cell.code, cell.styleName, cell.formatting?.fontSize, isTextCell]);

  useEffect(() => {
    if (shouldFocus && isTextCell && noteTextareaRef.current) {
      noteTextareaRef.current.focus();
      const len = noteTextareaRef.current.value.length;
      noteTextareaRef.current.setSelectionRange(len, len);
      onFocusHandled();
    }
  }, [shouldFocus, isTextCell, onFocusHandled]);

  const openGearMenu = (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (contextMenuCoords) {
      setContextMenuCoords(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const menuWidth = 216;
    const menuHeight = 360;
    const left = Math.max(12, Math.min(rect.left - menuWidth - 4, window.innerWidth - menuWidth - 12));
    const top = Math.max(54, Math.min(rect.top, window.innerHeight - menuHeight - 12));
    setContextMenuCoords({ top, left });
  };

  const handleBracketClick = (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    onBracketSelect(cell.id, e);
  };

  const handleQuickFix = (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (!liveValidation.fixedCode) return;
    const fixed = liveValidation.fixedCode;
    setLiveValidation(validateWolframLive(fixed, { inputMode }));
    onApplyInlineFix(cell.id, fixed);
  };

  const fmt = cell.formatting;
  const frameStyle = getFrameStyle(fmt);
  const dingbat =
    fmt?.dingbat && fmt.dingbat !== 'None'
      ? fmt.dingbat
      : cell.styleName === 'Item'
        ? '•'
        : cell.styleName === 'Subitem'
          ? '◦'
          : null;

  const textInlineStyle: CSSProperties = {
    fontFamily: fmt?.fontFamily,
    fontSize: fmt?.fontSize ? `${fmt.fontSize}px` : undefined,
    fontWeight: fmt?.bold ? 700 : undefined,
    fontStyle: fmt?.italic ? 'italic' : undefined,
    textDecoration: fmt?.underline ? 'underline' : undefined,
    color: fmt?.textColor,
    textAlign: fmt?.alignment,
  };

  // Build normalized output entries list (supports multi-output cells like Fibonacci program!)
  const outputEntries: CellOutputEntry[] =
    cell.outputs && cell.outputs.length > 0
      ? cell.outputs
      : cell.output
        ? [{ executionNumber: cell.executionNumber ?? 1, value: cell.output }]
        : [];

  const hasOutputs = outputEntries.length > 0 || Boolean(cell.error);
  const hasPrints = (cell.printOutputs?.length ?? 0) > 0;
  const inLabel =
    cell.executionNumber !== null ? `In[${cell.executionNumber}]:=` : 'In[ ]:=';
  const errorLine =
    cell.diagnostic?.line ??
    (liveValidation.status === 'error' ? (liveValidation.line ?? null) : null);

  // Authentic Wolfram Cloud Gear Context Menu (Portal)
  const gearContextMenu =
    contextMenuCoords && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={contextMenuRef}
            data-testid={`cell-gear-menu-${index + 1}`}
            style={{
              position: 'fixed',
              top: `${contextMenuCoords.top}px`,
              left: `${contextMenuCoords.left}px`,
              zIndex: 75,
            }}
            className="w-[216px] rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xl py-1 text-[12px] select-none"
          >
            {!isTextCell && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setContextMenuCoords(null);
                    handleEvaluateNow(false);
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] flex items-center justify-between cursor-pointer"
                >
                  <span>Evaluate Cell</span>
                  <span className="text-[10px] font-mono text-[var(--text-muted)]">
                    Shift ↵
                  </span>
                </button>
                <div className="my-1 border-t border-[var(--border-hairline)]" />
              </>
            )}

            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(cell.code).catch(() => {});
                onDelete(cell.id);
                setContextMenuCoords(null);
              }}
              className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              Cut
            </button>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(cell.code).catch(() => {});
                setContextMenuCoords(null);
              }}
              className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              Copy
            </button>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard
                  ?.writeText(cell.latex ?? cell.code)
                  .catch(() => {});
                setContextMenuCoords(null);
              }}
              className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              Copy as LaTeX
            </button>
            <button
              type="button"
              onClick={() => {
                onDuplicate(cell.id);
                setContextMenuCoords(null);
              }}
              className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              Duplicate Cell
            </button>

            <div className="my-1 border-t border-[var(--border-hairline)]" />

            {!isTextCell ? (
              <button
                type="button"
                onClick={() => {
                  onChangeInputMode(cell.id, inputMode === 'math' ? 'code' : 'math');
                  setContextMenuCoords(null);
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                Convert to {inputMode === 'math' ? 'Wolfram Code' : '2D Visual Math'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onChangeCellType(cell.id, 'code', 'Input');
                  setContextMenuCoords(null);
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                Convert to Wolfram Input
              </button>
            )}

            {!isTextCell && (
              <button
                type="button"
                onClick={() => {
                  onToggleInitialization(cell.id);
                  setContextMenuCoords(null);
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] flex items-center justify-between cursor-pointer"
              >
                <span>Initialization Cell</span>
                {cell.isInitialization && (
                  <Check className="w-3.5 h-3.5 text-[#dd1100]" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                onClearCellFormatting(cell.id);
                setContextMenuCoords(null);
              }}
              className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              Clear Formatting
            </button>

            <button
              type="button"
              onClick={() => {
                onOpenFormatting(cell.id);
                setContextMenuCoords(null);
              }}
              className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              Formatting…
            </button>

            <div className="my-1 border-t border-[var(--border-hairline)]" />

            <button
              type="button"
              onClick={() => {
                onDivideCell(cell.id);
                setContextMenuCoords(null);
              }}
              className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
            >
              Divide Cell
            </button>
            {index < totalCells - 1 && (
              <button
                type="button"
                onClick={() => {
                  onMergeWithBelow(cell.id);
                  setContextMenuCoords(null);
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                Merge with Cell Below
              </button>
            )}
            <button
              type="button"
              disabled={totalCells <= 1}
              onClick={() => {
                onDelete(cell.id);
                setContextMenuCoords(null);
              }}
              className="w-full px-3 py-1.5 text-left text-[var(--status-error)] hover:bg-[var(--bg-hover)] disabled:opacity-40 cursor-pointer"
            >
              Delete Cell
            </button>
          </div>,
          document.body
        )
      : null;

  // TEXT / HEADING / IMAGE CELL
  if (isTextCell) {
    return (
      <section
        aria-label={`${cell.styleName ?? 'Text'} cell ${index + 1}`}
        data-testid={`notebook-cell-${index + 1}`}
        data-active={isActive ? 'true' : 'false'}
        data-bracket-selected={isSelected ? 'true' : 'false'}
        onClick={() => onActivate(cell.id)}
        className={`group/cell relative flex items-stretch gap-2 sm:gap-3 rounded transition-colors ${
          isSelected
            ? 'bg-[#1d5fa7]/[0.06] ring-1 ring-[#1d5fa7]/40'
            : ''
        }`}
      >
        {/* Left empty gutter aligned with In[n]:= */}
        <div className="w-[58px] sm:w-[74px] shrink-0" />

        {/* Text / Heading / Image Body */}
        <div
          style={frameStyle}
          className={`flex-1 min-w-0 rounded px-2 py-1 transition-colors ${
            isActive && !fmt?.frameStyle
              ? 'ring-1 ring-[var(--border-hairline)]'
              : ''
          }`}
        >
          {cell.imageUrl && (
            <div className="mb-2">
              <img
                src={cell.imageUrl}
                alt={cell.code || 'Notebook figure'}
                className="max-w-full max-h-[360px] rounded border border-[var(--border-hairline)] object-contain"
              />
            </div>
          )}

          <div className="flex items-start gap-2">
            {dingbat && (
              <span
                aria-hidden="true"
                className="select-none pt-1 text-[var(--text-secondary)] shrink-0"
              >
                {dingbat}
              </span>
            )}
            <textarea
              ref={noteTextareaRef}
              value={cell.code}
              onChange={(e) => onChangeCode(cell.id, e.target.value)}
              onFocus={() => onActivate(cell.id)}
              rows={1}
              style={textInlineStyle}
              aria-label={`${cell.styleName ?? 'Text'} cell ${index + 1}`}
              placeholder={
                cell.styleName && cell.styleName !== 'Text'
                  ? `Enter ${cell.styleName}…`
                  : 'Enter text commentary…'
              }
              className={`block w-full resize-none bg-transparent focus:outline-none text-[var(--text-primary)] placeholder:text-[var(--text-muted)] ${getStyleTypographyClasses(
                cell.styleName
              )}`}
            />
          </div>
        </div>

        {/* Right-side Bracket + Gear Icon */}
        <div className="relative flex items-stretch gap-0.5 shrink-0 pr-1">
          <button
            ref={gearBtnRef}
            type="button"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={openGearMenu}
            data-testid={`cell-gear-btn-${index + 1}`}
            aria-label={`Cell ${index + 1} menu`}
            title="Cell options"
            className={`self-start mt-1 p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer transition-opacity ${
              isActive || contextMenuCoords
                ? 'opacity-100'
                : 'opacity-0 group-hover/cell:opacity-100 focus:opacity-100'
            }`}
          >
            <Settings className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={handleBracketClick}
            data-testid={`cell-bracket-${index + 1}`}
            aria-label={`Select text cell bracket ${index + 1}`}
            className="self-stretch w-3 flex items-stretch justify-end cursor-pointer"
          >
            <span
              className={`block w-2 rounded-tr-[1px] rounded-br-[1px] transition-colors ${
                isSelected
                  ? 'border-t-2 border-r-2 border-b-2 border-[#1d5fa7]'
                  : isActive
                    ? 'border-t border-r border-b border-[var(--text-muted)]'
                    : 'border-t border-r border-b border-[var(--border-strong)] group-hover/cell:border-[var(--text-secondary)]'
              }`}
            />
          </button>
        </div>

        {gearContextMenu}
      </section>
    );
  }

  // CODE / 2D MATH CELL
  const validationStatus = liveValidation.status;
  const showInlineSuggestion =
    validationStatus === 'error' && Boolean(liveValidation.message);

  return (
    <section
      aria-label={`Notebook cell ${index + 1}`}
      data-testid={`notebook-cell-${index + 1}`}
      data-active={isActive ? 'true' : 'false'}
      data-bracket-selected={isSelected ? 'true' : 'false'}
      data-validation={validationStatus}
      onClick={() => onActivate(cell.id)}
      className={`group/cell relative flex items-stretch gap-2 sm:gap-3 rounded transition-colors ${
        isSelected ? 'bg-[#1d5fa7]/[0.06] ring-1 ring-[#1d5fa7]/40' : ''
      }`}
    >
      {/* Left + Center stacked rows */}
      <div className="flex-1 min-w-0 flex flex-col gap-1">
        {/* INPUT ROW */}
        <div className="flex items-start gap-2 sm:gap-3">
          {/* Left gutter: In[n]:= muted blue-gray Wolfram Cloud label */}
          <div className="w-[58px] sm:w-[74px] shrink-0 pt-[7px] text-right select-none">
            <span
              data-testid={`in-label-${index + 1}`}
              className="font-mono text-[11.5px] sm:text-[12px] tabular-nums tracking-tight text-[var(--gutter-label)]"
            >
              {inLabel}
            </span>
          </div>

          {/* Input cell surface — flat pure Wolfram Cloud canvas unless framed or active */}
          <div
            data-testid={`cell-card-${index + 1}`}
            style={frameStyle}
            className={`relative flex-1 min-w-0 rounded-[3px] transition-colors ${
              cell.isInitialization
                ? 'bg-[var(--bg-subtle)]/75 border-l-2 border-l-[#1d5fa7]'
                : ''
            } ${
              !fmt?.frameStyle
                ? validationStatus === 'error' || cell.error
                  ? 'border border-[var(--status-error)]/60'
                  : isActive
                    ? 'border border-[var(--border-hairline)] bg-[var(--bg-surface)]'
                    : 'border border-transparent hover:border-[var(--border-hairline)]'
                : ''
            }`}
          >
            {/* Compact Top-Right Floating Cell Action Strip (Strictly z-20 pointer-events-auto) */}
            <div
              data-testid={`cell-actions-${index + 1}`}
              className={`relative z-20 pointer-events-auto flex items-center justify-between gap-2 px-2 py-0.5 border-b transition-opacity duration-150 ${
                isActive
                  ? 'opacity-100 border-[var(--border-hairline)]/70 bg-[var(--bg-subtle)]/65'
                  : 'opacity-0 group-hover/cell:opacity-100 focus-within:opacity-100 border-transparent bg-transparent'
              }`}
            >
              {/* Left: Compact 2D Math / Code switch + Free-form badge */}
              <div className="flex items-center gap-1.5">
                {cell.isFreeForm && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[2px] bg-[#f58220] text-white text-[10px] font-bold">
                    = Free-form
                  </span>
                )}
                <div
                  role="group"
                  aria-label={`Input mode for cell ${index + 1}`}
                  className="inline-flex items-center rounded bg-[var(--bg-canvas)] border border-[var(--border-hairline)] p-0.5"
                >
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onChangeInputMode(cell.id, 'code');
                    }}
                    data-testid={`mode-code-btn-${index + 1}`}
                    aria-pressed={inputMode === 'code'}
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[2px] text-[10.5px] font-medium cursor-pointer pointer-events-auto ${
                      inputMode === 'code'
                        ? 'bg-[#2b2b2b] text-white dark:bg-[#e5e7eb] dark:text-[#111]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Code2 className="w-3 h-3" aria-hidden="true" />
                    <span>Code</span>
                  </button>
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onChangeInputMode(cell.id, 'math');
                    }}
                    data-testid={`mode-2d-btn-${index + 1}`}
                    aria-pressed={inputMode === 'math'}
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[2px] text-[10.5px] font-medium cursor-pointer pointer-events-auto ${
                      inputMode === 'math'
                        ? 'bg-[#2b2b2b] text-white dark:bg-[#e5e7eb] dark:text-[#111]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Sigma className="w-3 h-3" aria-hidden="true" />
                    <span>2D Math</span>
                  </button>
                </div>

                {cell.isInitialization && (
                  <span className="text-[10px] font-mono text-[#1d5fa7] dark:text-[#6cb6ff]">
                    Init
                  </span>
                )}
              </div>

              {/* Right: Play, Add Below, Duplicate, Delete */}
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleEvaluateNow(false);
                  }}
                  data-testid={`run-cell-btn-${index + 1}`}
                  aria-label={`Run cell ${index + 1}`}
                  title="Evaluate cell (Shift + Enter)"
                  className="p-1 text-[var(--text-primary)] hover:text-[#dd1100] hover:bg-[var(--bg-hover)] rounded cursor-pointer pointer-events-auto"
                >
                  <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onAddBelow(cell.id);
                  }}
                  data-testid={`add-below-btn-${index + 1}`}
                  aria-label={`Add cell below cell ${index + 1}`}
                  title="Add cell below"
                  className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] rounded cursor-pointer pointer-events-auto"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onDuplicate(cell.id);
                  }}
                  data-testid={`duplicate-cell-btn-${index + 1}`}
                  aria-label={`Duplicate cell ${index + 1}`}
                  title="Duplicate cell"
                  className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] rounded cursor-pointer pointer-events-auto"
                >
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete(cell.id);
                  }}
                  disabled={totalCells <= 1}
                  data-testid={`delete-cell-btn-${index + 1}`}
                  aria-label={`Delete cell ${index + 1}`}
                  title="Delete cell"
                  className="p-1 text-[var(--text-muted)] hover:text-[var(--status-error)] hover:bg-[var(--bg-hover)] disabled:opacity-30 rounded cursor-pointer pointer-events-auto"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Editor Surface: Code Mode OR 2D Visual MathLive */}
            <div className="flex items-start">
              {dingbat && (
                <span
                  aria-hidden="true"
                  className="select-none pl-2 pt-1.5 text-[var(--text-secondary)] shrink-0"
                >
                  {dingbat}
                </span>
              )}
              <div className="flex-1 min-w-0">
                {inputMode === 'math' ? (
                  <div>
                    <ErrorBoundary
                      scope="cell"
                      cellIndex={index}
                      resetKey={`${cell.id}-mathfield`}
                    >
                      <MathLiveEditor
                        value={cell.latex ?? ''}
                        cellIndex={index}
                        validationStatus={validationStatus}
                        shouldFocus={shouldFocus}
                        onFocusHandled={onFocusHandled}
                        onActivate={() => onActivate(cell.id)}
                        onChangeLatex={(nextLatex) =>
                          onChangeLatex(cell.id, nextLatex)
                        }
                        onEvaluate={handleEvaluateNow}
                        onRegisterHandle={handleRegisterMf}
                      />
                    </ErrorBoundary>
                    <div
                      data-testid={`wolfram-preview-${index + 1}`}
                      className="wolfram-code px-2.5 py-1 border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)]/65 flex items-start gap-2 text-[11px] font-mono overflow-x-auto"
                    >
                      <span className="text-[var(--text-muted)] shrink-0 select-none">
                        Wolfram →
                      </span>
                      <span className="text-[var(--text-secondary)] whitespace-pre-wrap">
                        {cell.code.trim() ||
                          'Type /, ^, _, \\sqrt, \\int, or pick from 2D Structures / Operators…'}
                      </span>
                    </div>
                  </div>
                ) : (
                  <CodeEditor
                    cellId={cell.id}
                    cellIndex={index}
                    totalCells={totalCells}
                    code={cell.code}
                    formatting={cell.formatting}
                    userSymbols={userSymbols}
                    validationStatus={validationStatus}
                    errorLine={errorLine}
                    shouldFocus={shouldFocus}
                    onFocusHandled={onFocusHandled}
                    onActivate={() => onActivate(cell.id)}
                    onChangeCode={(nextCode) => onChangeCode(cell.id, nextCode)}
                    onEvaluate={handleEvaluateNow}
                    onNavigateCell={onNavigateCell}
                    onRegisterTextarea={handleRegisterCodeTextarea}
                    onOpenDocs={onOpenDocs}
                  />
                )}
              </div>
            </div>

            {/* Compact 1-Line Inline Fix Bar — ONLY shown for confirmed syntax errors */}
            {showInlineSuggestion && (
              <div
                role="status"
                data-testid={`inline-suggestion-bar-${index + 1}`}
                className="relative z-20 pointer-events-auto px-2.5 py-1 border-t border-[var(--status-error)]/30 bg-[var(--status-error)]/[0.06] flex items-center justify-between gap-2 text-[11.5px]"
              >
                <div className="flex items-center gap-1.5 min-w-0 truncate">
                  <AlertCircle
                    className="w-3.5 h-3.5 text-[var(--status-error)] shrink-0"
                    aria-hidden="true"
                  />
                  <span className="text-[var(--text-primary)] truncate">
                    {liveValidation.message}
                  </span>
                  {liveValidation.snippetBefore && liveValidation.snippetAfter && (
                    <span className="wolfram-code hidden sm:inline-flex items-center gap-1 font-mono text-[11px] px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-hairline)] shrink-0">
                      <span className="text-[var(--status-error)]">
                        {liveValidation.snippetBefore}
                      </span>
                      <ArrowRight className="w-3 h-3 text-[var(--text-muted)] shrink-0" />
                      <span className="text-[var(--status-valid)] font-medium">
                        {liveValidation.snippetAfter}
                      </span>
                    </span>
                  )}
                </div>
                {liveValidation.fixedCode && (
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                    }}
                    onClick={handleQuickFix}
                    data-testid={`inline-fix-btn-${index + 1}`}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#dd1100] hover:bg-[#b80e00] text-white text-[11px] font-medium cursor-pointer shrink-0"
                  >
                    <Check className="w-3 h-3" aria-hidden="true" />
                    <span>Fix</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Inner Input Bracket */}
          <button
            type="button"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={handleBracketClick}
            aria-label={`Select input cell ${index + 1}`}
            className="self-stretch w-2.5 flex items-stretch justify-end cursor-pointer"
          >
            <span
              className={`block w-2 rounded-tr-[1px] rounded-br-[1px] transition-colors ${
                isSelected
                  ? 'border-t-2 border-r-2 border-b-2 border-[#1d5fa7]'
                  : isActive
                    ? 'border-t border-r border-b border-[var(--text-muted)]'
                    : 'border-t border-r border-b border-[var(--border-strong)]/80 group-hover/cell:border-[var(--text-secondary)]'
              }`}
            />
          </button>
        </div>

        {/* COLLAPSED INDICATOR */}
        {cell.isCollapsed && hasOutputs && (
          <div className="flex items-center gap-2 sm:gap-3 pl-[66px] sm:pl-[86px]">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleCollapse(cell.id);
              }}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <ChevronRight className="w-3 h-3" />
              <span>
                {outputEntries.length} collapsed{' '}
                {outputEntries.length === 1 ? 'output' : 'outputs'}
              </span>
            </button>
          </div>
        )}

        {/* PRINT / ECHO SIDE-EFFECT OUTPUTS */}
        {!cell.isCollapsed && hasPrints && (
          <div className="flex items-start gap-2 sm:gap-3">
            <div className="w-[58px] sm:w-[74px] shrink-0 pt-1 text-right select-none">
              <span className="font-mono text-[11px] text-[var(--gutter-label)]">
                Print:
              </span>
            </div>
            <div
              data-testid={`cell-prints-${index + 1}`}
              className="wolfram-code flex-1 min-w-0 px-2.5 py-1 font-mono text-[13px] text-[var(--text-primary)] space-y-0.5"
            >
              {cell.printOutputs!.map((line, i) => (
                <div key={i} className="whitespace-pre-wrap break-words">
                  {line}
                </div>
              ))}
            </div>
            <div className="w-2.5 shrink-0" />
          </div>
        )}

        {/* ERROR OUTPUT ROW */}
        {!cell.isCollapsed && cell.error && (
          <div className="flex items-start gap-2 sm:gap-3">
            <div className="w-[58px] sm:w-[74px] shrink-0 pt-2 text-right select-none">
              <span
                data-testid={`out-label-${index + 1}`}
                className="font-mono text-[11.5px] text-[var(--status-error)]"
              >
                Error:
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <div
                role="alert"
                data-testid={`cell-error-${index + 1}`}
                className="wolfram-code flex items-start gap-2 px-3 py-2 rounded bg-[var(--status-error)]/[0.06] border border-[var(--status-error)]/35 text-[var(--status-error)] text-[12.5px] leading-relaxed font-mono"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{cell.error}</span>
              </div>
            </div>
            <div className="w-2.5 shrink-0" />
          </div>
        )}

        {/* SEQUENTIAL OUTPUT ROWS (`Out[n]=`, `Out[n+1]=`, ...) */}
        {!cell.isCollapsed &&
          !cell.error &&
          outputEntries.map((entry, entryIdx) => {
            const isTallVisual =
              entry.value.kind === 'plot' || entry.value.kind === 'manipulate';
            return (
              <div
                key={`${entry.executionNumber}-${entryIdx}`}
                className={`flex gap-2 sm:gap-3 ${
                  isTallVisual ? 'items-start' : 'items-center'
                }`}
              >
                <div
                  className={`w-[58px] sm:w-[74px] shrink-0 text-right select-none ${
                    isTallVisual ? 'pt-2.5' : ''
                  }`}
                >
                  <span
                    data-testid={
                      entryIdx === 0
                        ? `out-label-${index + 1}`
                        : `out-label-${index + 1}-${entryIdx + 1}`
                    }
                    className="font-mono text-[11.5px] sm:text-[12px] tabular-nums tracking-tight text-[var(--gutter-label)]"
                  >
                    Out[{entry.executionNumber}]=
                  </span>
                </div>

                <div className="flex-1 min-w-0">
                  {entry.value.kind === 'plot' && entry.value.plotData ? (
                    <ErrorBoundary
                      scope="cell"
                      cellIndex={index}
                      resetKey={`${cell.id}-${entry.executionNumber}-${cell.code}`}
                    >
                      <PlotRenderer
                        plotData={entry.value.plotData}
                        theme={theme}
                      />
                    </ErrorBoundary>
                  ) : entry.value.kind === 'manipulate' &&
                    entry.value.manipulateData ? (
                    <ErrorBoundary
                      scope="cell"
                      cellIndex={index}
                      resetKey={`${cell.id}-${entry.executionNumber}-${cell.code}`}
                    >
                      <ManipulateWidget
                        manipulateData={entry.value.manipulateData}
                        executionNumber={entry.executionNumber}
                        theme={theme}
                      />
                    </ErrorBoundary>
                  ) : (
                    <ErrorBoundary
                      scope="cell"
                      cellIndex={index}
                      resetKey={`${cell.id}-${entry.executionNumber}-${cell.code}`}
                    >
                      <MathOutput
                        value={entry.value}
                        executionNumber={entry.executionNumber}
                      />
                    </ErrorBoundary>
                  )}
                </div>

                {/* Inner Output Bracket */}
                <button
                  type="button"
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={handleBracketClick}
                  aria-label={`Select output ${entry.executionNumber}`}
                  className="self-stretch w-2.5 flex items-stretch justify-end cursor-pointer"
                >
                  <span
                    className={`block w-2 rounded-tr-[1px] rounded-br-[1px] transition-colors ${
                      isSelected
                        ? 'border-t-2 border-r-2 border-b-2 border-[#1d5fa7]'
                        : isActive
                          ? 'border-t border-r border-b border-[var(--text-muted)]/80'
                          : 'border-t border-r border-b border-[var(--border-strong)]/80 group-hover/cell:border-[var(--text-secondary)]'
                    }`}
                  />
                </button>
              </div>
            );
          })}
      </div>

      {/* Outer Cell Group Bracket + Gear Context Trigger (Far Right) */}
      <div className="relative flex items-stretch gap-0.5 -ml-1 pr-1 shrink-0">
        <button
          type="button"
          onMouseDown={(e) => e.stopPropagation()}
          onClick={handleBracketClick}
          onDoubleClick={(e) => {
            e.stopPropagation();
            if (hasOutputs) onToggleCollapse(cell.id);
          }}
          data-testid={`cell-bracket-${index + 1}`}
          aria-label={`Select cell group ${index + 1}`}
          title="Click to select · Double-click to collapse/expand outputs"
          className="self-stretch w-2.5 flex items-stretch justify-end cursor-pointer"
        >
          <span
            className={`block w-2 rounded-tr-[1px] rounded-br-[1px] transition-colors ${
              isSelected
                ? 'border-t-2 border-r-2 border-b-2 border-[#1d5fa7]'
                : isActive
                  ? 'border-t border-r border-b border-[var(--text-muted)]'
                  : 'border-t border-r border-b border-[var(--border-strong)]/80 group-hover/cell:border-[var(--text-secondary)]'
            }`}
          />
        </button>

        {/* Gear Context Trigger `⚙` */}
        <button
          ref={gearBtnRef}
          type="button"
          onMouseDown={(e) => e.stopPropagation()}
          onClick={openGearMenu}
          data-testid={`cell-gear-btn-${index + 1}`}
          aria-label={`Open cell ${index + 1} options menu`}
          title="Cell context menu"
          className={`self-start mt-1 p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer transition-opacity ${
            isActive || contextMenuCoords
              ? 'opacity-100'
              : 'opacity-0 group-hover/cell:opacity-100 focus:opacity-100'
          }`}
        >
          <Settings className="w-3.5 h-3.5" aria-hidden="true" />
        </button>

        {/* Floating quick-delete button when bracket-selected */}
        {isSelected && (
          <button
            type="button"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onDeleteSelectedOrCell(cell.id);
            }}
            data-testid={`bracket-delete-btn-${index + 1}`}
            aria-label={
              selectedCount > 1
                ? `Delete ${selectedCount} selected cells`
                : `Delete selected cell ${index + 1}`
            }
            className="absolute left-full ml-1 top-1/2 -translate-y-1/2 z-20 p-1 rounded bg-[var(--bg-surface)] border border-[#1d5fa7] text-[#1d5fa7] hover:border-[var(--status-error)] hover:text-[var(--status-error)] shadow-sm cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {gearContextMenu}
    </section>
  );
}
