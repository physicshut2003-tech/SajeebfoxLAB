import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type KeyboardEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Info } from 'lucide-react';
import {
  applyEditorMathShortcut,
  applyMatrixShortcut,
  ESC_MARKER,
  findEscAliasSuggestions,
  resolveActiveEscSequence,
  type EscAliasEntry,
} from '../engine/escAliases';
import type { ValidationStatus } from '../engine/liveValidator';
import {
  computeAutoCloseBracketEdit,
  computeEnterEdit,
  computePairedBackspaceEdit,
  computeTabEdit,
  getCursorLineNumber,
} from '../engine/multilineHelpers';
import {
  findActiveFunctionCall,
  getTokenClassName,
  tokenizeWolfram,
} from '../engine/wolframHighlighter';
import {
  applyAutocompleteSelection,
  extractLocalAssignedSymbols,
  getAutocompleteContext,
  type AutocompleteContext,
  type AutocompleteItem,
} from '../engine/wolframAutocomplete';
import { getWolframDoc } from '../data/wolframDocs';
import type { CellFormatting } from '../types/notebook';

const CODE_LINE_HEIGHT_PX = 20;
const CODE_PADDING_TOP_PX = 6;
const CODE_PADDING_LEFT_PX = 10;
const CODE_MIN_HEIGHT_PX = 32;
const MONO_CHAR_WIDTH_PX = 8.42;

interface DropdownCoords {
  top: number;
  left: number;
  placeAbove: boolean;
}

interface CodeEditorProps {
  cellId: string;
  cellIndex: number;
  totalCells: number;
  code: string;
  formatting?: CellFormatting;
  userSymbols?: string[];
  validationStatus: ValidationStatus;
  errorLine: number | null;
  shouldFocus: boolean;
  onFocusHandled: () => void;
  onActivate: () => void;
  onChangeCode: (nextCode: string) => void;
  onEvaluate: (advanceBelow: boolean) => void;
  onNavigateCell: (index: number, direction: 'prev' | 'next') => void;
  onRegisterTextarea: (el: HTMLTextAreaElement | null) => void;
  onOpenDocs?: (symbolName: string) => void;
}

export function CodeEditor({
  cellIndex,
  totalCells,
  code,
  formatting,
  userSymbols = [],
  errorLine,
  shouldFocus,
  onFocusHandled,
  onActivate,
  onChangeCode,
  onEvaluate,
  onNavigateCell,
  onRegisterTextarea,
  onOpenDocs,
}: CodeEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [isFocused, setIsFocused] = useState(false);
  const [caretPos, setCaretPos] = useState(0);
  const [activeLine, setActiveLine] = useState(1);
  const [escMarkerPos, setEscMarkerPos] = useState<number | null>(null);
  const [escPrefix, setEscPrefix] = useState('');
  const [shiftEnterHint, setShiftEnterHint] = useState(false);

  // Autocomplete dropdown state
  const [autocomplete, setAutocomplete] = useState<AutocompleteContext | null>(
    null
  );
  const [acSelectedIdx, setAcSelectedIdx] = useState(0);
  const [acCoords, setAcCoords] = useState<DropdownCoords | null>(null);

  // Active function floating micro-toolbar (`⌄` templates | `ⓘ` docs)
  const [microCoords, setMicroCoords] = useState<{ top: number; left: number } | null>(
    null
  );
  const [templateMenuOpen, setTemplateMenuOpen] = useState(false);

  const highlightedTokens = useMemo(() => tokenizeWolfram(code), [code]);

  // Set of defined user symbols (assigned locally in this cell OR already defined in kernel)
  const definedSymbolSet = useMemo(() => {
    const set = new Set<string>(userSymbols);
    for (const s of extractLocalAssignedSymbols(code)) {
      set.add(s);
    }
    return set;
  }, [code, userSymbols]);

  // Active function call & matching `[` `]` bracket highlight
  const activeCall = useMemo(
    () => (isFocused ? findActiveFunctionCall(code, caretPos) : null),
    [isFocused, code, caretPos]
  );

  // Register textarea ref with parent notebook
  useEffect(() => {
    onRegisterTextarea(textareaRef.current);
    return () => onRegisterTextarea(null);
  }, [onRegisterTextarea]);

  const effectiveFontSize = formatting?.fontSize ?? 14;
  const effectiveLineHeight = Math.max(20, Math.round(effectiveFontSize * 1.45));

  // Shared font style applied identically to both <pre> and <textarea> so caret never drifts
  const sharedEditorStyle = useMemo<CSSProperties>(() => {
    const s: CSSProperties = {
      fontSize: `${effectiveFontSize}px`,
      lineHeight: `${effectiveLineHeight}px`,
      padding: `${CODE_PADDING_TOP_PX}px ${CODE_PADDING_LEFT_PX}px`,
    };
    if (formatting?.fontFamily) s.fontFamily = formatting.fontFamily;
    if (formatting?.bold) s.fontWeight = 700;
    if (formatting?.italic) s.fontStyle = 'italic';
    if (formatting?.underline) s.textDecoration = 'underline';
    if (formatting?.alignment) s.textAlign = formatting.alignment;
    return s;
  }, [
    effectiveFontSize,
    effectiveLineHeight,
    formatting?.fontFamily,
    formatting?.bold,
    formatting?.italic,
    formatting?.underline,
    formatting?.alignment,
  ]);

  const lastObservedWidthRef = useRef<number>(-1);

  const syncHeight = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = '0px';
    const nextHeight = `${Math.max(el.scrollHeight, CODE_MIN_HEIGHT_PX)}px`;
    el.style.height = nextHeight;
  }, []);

  useLayoutEffect(() => {
    syncHeight();
  }, [code, sharedEditorStyle, syncHeight]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    let rafId = 0;
    lastObservedWidthRef.current = Math.round(el.getBoundingClientRect().width);
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      const nextWidth = entry
        ? Math.round(entry.contentRect.width)
        : Math.round(el.getBoundingClientRect().width);
      if (nextWidth === lastObservedWidthRef.current) return;
      lastObservedWidthRef.current = nextWidth;
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        syncHeight();
      });
    });
    ro.observe(el);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [syncHeight]);

  const computeCaretCoords = useCallback(
    (el: HTMLTextAreaElement, value: string, caretOffset: number): DropdownCoords => {
      const rect = el.getBoundingClientRect();
      const clamped = Math.max(0, Math.min(caretOffset, value.length));
      const lineIdx = getCursorLineNumber(value, clamped) - 1;
      const lineStart = value.lastIndexOf('\n', Math.max(0, clamped - 1)) + 1;
      const col = clamped - lineStart;
      const charW = (effectiveFontSize / 14) * MONO_CHAR_WIDTH_PX;

      const rawLeft = rect.left + CODE_PADDING_LEFT_PX + col * charW;
      const maxLeft = Math.max(12, window.innerWidth - 368);
      const left = Math.max(12, Math.min(rawLeft, maxLeft));

      const lineBottom =
        rect.top + CODE_PADDING_TOP_PX + (lineIdx + 1) * effectiveLineHeight + 4;
      const lineTop =
        rect.top + CODE_PADDING_TOP_PX + lineIdx * effectiveLineHeight - 4;

      const estimatedHeight = 250;
      const placeAbove =
        lineBottom + estimatedHeight > window.innerHeight - 16 &&
        lineTop - estimatedHeight > 16;

      return {
        top: placeAbove ? lineTop : lineBottom,
        left,
        placeAbove,
      };
    },
    [effectiveFontSize, effectiveLineHeight]
  );

  // Update floating micro-toolbar coordinates cleanly above the active function so code below stays legible
  useEffect(() => {
    if (!isFocused || !activeCall || autocomplete || !textareaRef.current) {
      setMicroCoords(null);
      setTemplateMenuOpen(false);
      return;
    }
    const el = textareaRef.current;
    const rect = el.getBoundingClientRect();
    const clamped = Math.max(0, Math.min(activeCall.nameStart, code.length));
    const lineIdx = getCursorLineNumber(code, clamped) - 1;
    const lineStart = code.lastIndexOf('\n', Math.max(0, clamped - 1)) + 1;
    const col = clamped - lineStart;
    const charW = (effectiveFontSize / 14) * MONO_CHAR_WIDTH_PX;
    const left = Math.max(12, rect.left + CODE_PADDING_LEFT_PX + col * charW);
    const aboveTop =
      rect.top + CODE_PADDING_TOP_PX + lineIdx * effectiveLineHeight - 26;
    const belowTop =
      rect.top + CODE_PADDING_TOP_PX + (lineIdx + 1) * effectiveLineHeight + 2;
    setMicroCoords({
      top: aboveTop >= 82 ? aboveTop : belowTop,
      left,
    });
  }, [isFocused, activeCall, autocomplete, code, effectiveFontSize, effectiveLineHeight]);

  const dismissAutocomplete = useCallback(() => {
    setAutocomplete(null);
    setAcCoords(null);
    setAcSelectedIdx(0);
  }, []);

  useEffect(() => {
    if (!autocomplete && !microCoords) return;
    const handleDismiss = () => {
      dismissAutocomplete();
      setTemplateMenuOpen(false);
    };
    window.addEventListener('scroll', handleDismiss, true);
    window.addEventListener('resize', handleDismiss);
    return () => {
      window.removeEventListener('scroll', handleDismiss, true);
      window.removeEventListener('resize', handleDismiss);
    };
  }, [autocomplete, microCoords, dismissAutocomplete]);

  useEffect(() => {
    if (!shiftEnterHint) return;
    const t = window.setTimeout(() => setShiftEnterHint(false), 3200);
    return () => window.clearTimeout(t);
  }, [shiftEnterHint]);

  useEffect(() => {
    if (shouldFocus && textareaRef.current) {
      const el = textareaRef.current;
      el.focus();
      const len = el.value.length;
      el.setSelectionRange(len, len);
      setCaretPos(len);
      setActiveLine(getCursorLineNumber(el.value, len));
      onFocusHandled();
    }
  }, [shouldFocus, onFocusHandled]);

  useEffect(() => {
    if (escMarkerPos !== null && code[escMarkerPos] !== ESC_MARKER) {
      setEscMarkerPos(null);
      setEscPrefix('');
    }
  }, [code, escMarkerPos]);

  const updateCaretFromEl = useCallback((el: HTMLTextAreaElement | null) => {
    if (!el) return;
    setCaretPos(el.selectionStart);
    setActiveLine(getCursorLineNumber(el.value, el.selectionStart));
  }, []);

  const applyEditAndCursor = useCallback(
    (nextCode: string, nextCursor: number) => {
      onChangeCode(nextCode);
      setCaretPos(nextCursor);
      setActiveLine(getCursorLineNumber(nextCode, nextCursor));
      window.requestAnimationFrame(() => {
        const el = textareaRef.current;
        if (el) {
          el.focus();
          el.setSelectionRange(nextCursor, nextCursor);
          syncHeight();
        }
      });
    },
    [onChangeCode, syncHeight]
  );

  const commitAutocompleteItem = useCallback(
    (item: AutocompleteItem) => {
      if (!autocomplete) return;
      const result = applyAutocompleteSelection(
        code,
        autocomplete.startOffset,
        autocomplete.endOffset,
        item
      );
      dismissAutocomplete();
      applyEditAndCursor(result.code, result.cursor);
    },
    [autocomplete, code, dismissAutocomplete, applyEditAndCursor]
  );

  const applyTemplateFromMicro = (syntax: string) => {
    if (!activeCall) return;
    const replaceStart = activeCall.nameStart;
    const replaceEnd =
      activeCall.closeBracket !== null
        ? activeCall.closeBracket + 1
        : activeCall.openBracket !== null
          ? activeCall.openBracket + 1
          : activeCall.nameEnd;
    const nextCode =
      code.slice(0, replaceStart) + syntax + code.slice(replaceEnd);
    const openIdx = syntax.indexOf('[');
    const nextCursor =
      replaceStart + (openIdx !== -1 ? openIdx + 1 : syntax.length);
    setTemplateMenuOpen(false);
    applyEditAndCursor(nextCode, nextCursor);
  };

  const applySuggestion = (entry: EscAliasEntry) => {
    if (escMarkerPos === null || !textareaRef.current) return;
    const cursorEnd = Math.max(
      escMarkerPos + 1,
      textareaRef.current.selectionStart
    );
    const nextCode =
      code.slice(0, escMarkerPos) + entry.insert + code.slice(cursorEnd);
    const nextCursor =
      escMarkerPos + (entry.cursorOffset ?? entry.insert.length);
    setEscMarkerPos(null);
    setEscPrefix('');
    dismissAutocomplete();
    applyEditAndCursor(nextCode, nextCursor);
  };

  const handleChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    const el = e.target;
    const val = el.value;
    const caret = el.selectionStart;
    onChangeCode(val);
    setCaretPos(caret);
    setActiveLine(getCursorLineNumber(val, caret));

    let inEscMode = false;
    if (escMarkerPos !== null) {
      if (val[escMarkerPos] !== ESC_MARKER || caret <= escMarkerPos) {
        setEscMarkerPos(null);
        setEscPrefix('');
      } else {
        setEscPrefix(val.slice(escMarkerPos + 1, caret));
        inEscMode = true;
      }
    }

    if (inEscMode) {
      dismissAutocomplete();
      return;
    }

    const ctx = getAutocompleteContext(val, caret, 8, userSymbols);
    if (ctx && ctx.matches.length > 0) {
      setAutocomplete(ctx);
      setAcSelectedIdx(0);
      setAcCoords(computeCaretCoords(el, val, ctx.startOffset));
    } else {
      dismissAutocomplete();
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    const el = e.currentTarget;
    const selStart = el.selectionStart;
    const selEnd = el.selectionEnd;

    // 0. Autocomplete navigation
    if (autocomplete && autocomplete.matches.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setAcSelectedIdx((idx) => (idx + 1) % autocomplete.matches.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setAcSelectedIdx(
          (idx) =>
            (idx - 1 + autocomplete.matches.length) % autocomplete.matches.length
        );
        return;
      }
      if (
        (e.key === 'Tab' || e.key === 'Enter') &&
        !e.shiftKey &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey
      ) {
        e.preventDefault();
        const chosen =
          autocomplete.matches[acSelectedIdx] ?? autocomplete.matches[0];
        if (chosen) commitAutocompleteItem(chosen);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        dismissAutocomplete();
        return;
      }
    }

    // 1. Live Esc <alias> Esc symbol entry
    if (e.key === 'Escape') {
      e.preventDefault();
      dismissAutocomplete();
      setTemplateMenuOpen(false);
      if (escMarkerPos !== null && code[escMarkerPos] === ESC_MARKER) {
        const result = resolveActiveEscSequence(code, escMarkerPos, selStart);
        setEscMarkerPos(null);
        setEscPrefix('');
        applyEditAndCursor(result.code, result.cursor);
      } else {
        const nextCode =
          code.slice(0, selStart) + ESC_MARKER + code.slice(selEnd);
        setEscMarkerPos(selStart);
        setEscPrefix('');
        applyEditAndCursor(nextCode, selStart + 1);
      }
      return;
    }

    // 2. Shift + Enter evaluates ALL lines sequentially
    if (e.key === 'Enter' && e.shiftKey) {
      e.preventDefault();
      setEscMarkerPos(null);
      setEscPrefix('');
      dismissAutocomplete();
      setTemplateMenuOpen(false);
      setShiftEnterHint(false);
      onEvaluate(true);
      return;
    }

    // 3. Tab / Shift + Tab indentation
    if (e.key === 'Tab') {
      e.preventDefault();
      dismissAutocomplete();
      const res = computeTabEdit(code, selStart, selEnd, e.shiftKey);
      applyEditAndCursor(res.code, res.cursor);
      return;
    }

    // 4. Plain Enter inserts newline + shows helpful Shift+Enter hint if single-line non-empty
    if (
      e.key === 'Enter' &&
      !e.shiftKey &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey
    ) {
      e.preventDefault();
      setEscMarkerPos(null);
      setEscPrefix('');
      dismissAutocomplete();
      if (code.trim().length > 0 && !code.includes('\n')) {
        setShiftEnterHint(true);
      }
      const res = computeEnterEdit(code, selStart, selEnd);
      applyEditAndCursor(res.code, res.cursor);
      return;
    }

    // 5. Auto-close `[]`, `{}`, `()` and paired Backspace
    if (!e.ctrlKey && !e.metaKey && !e.altKey) {
      const bracketEdit = computeAutoCloseBracketEdit(
        code,
        selStart,
        selEnd,
        e.key
      );
      if (bracketEdit) {
        e.preventDefault();
        dismissAutocomplete();
        applyEditAndCursor(bracketEdit.code, bracketEdit.cursor);
        return;
      }

      if (e.key === 'Backspace' && !e.shiftKey) {
        const pairDelete = computePairedBackspaceEdit(code, selStart, selEnd);
        if (pairDelete) {
          e.preventDefault();
          dismissAutocomplete();
          applyEditAndCursor(pairDelete.code, pairDelete.cursor);
          return;
        }
      }
    }

    // 6. Math & Matrix Keyboard Shortcuts
    if ((e.ctrlKey || e.metaKey) && !e.altKey) {
      if (e.key === '/') {
        e.preventDefault();
        dismissAutocomplete();
        const res = applyEditorMathShortcut(code, selStart, selEnd, 'fraction');
        applyEditAndCursor(res.code, res.cursor);
        return;
      }
      if (e.key === '6' || e.key === '^') {
        e.preventDefault();
        dismissAutocomplete();
        const res = applyEditorMathShortcut(code, selStart, selEnd, 'power');
        applyEditAndCursor(res.code, res.cursor);
        return;
      }
      if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        dismissAutocomplete();
        const res = applyEditorMathShortcut(code, selStart, selEnd, 'subscript');
        applyEditAndCursor(res.code, res.cursor);
        return;
      }
      if (e.key === '2') {
        e.preventDefault();
        dismissAutocomplete();
        const res = applyEditorMathShortcut(code, selStart, selEnd, 'sqrt');
        applyEditAndCursor(res.code, res.cursor);
        return;
      }
      if (e.key === ',') {
        const matCol = applyMatrixShortcut(code, selStart, 'column');
        if (matCol) {
          e.preventDefault();
          dismissAutocomplete();
          applyEditAndCursor(matCol.code, matCol.cursor);
          return;
        }
      }
      if (e.key === 'Enter') {
        const matRow = applyMatrixShortcut(code, selStart, 'row');
        if (matRow) {
          e.preventDefault();
          dismissAutocomplete();
          applyEditAndCursor(matRow.code, matRow.cursor);
          return;
        }
        e.preventDefault();
        setEscMarkerPos(null);
        setEscPrefix('');
        dismissAutocomplete();
        onEvaluate(false);
        return;
      }
    }

    if (
      e.key === 'ArrowUp' &&
      !e.shiftKey &&
      selStart === 0 &&
      selEnd === 0 &&
      cellIndex > 0
    ) {
      e.preventDefault();
      dismissAutocomplete();
      onNavigateCell(cellIndex, 'prev');
    } else if (
      e.key === 'ArrowDown' &&
      !e.shiftKey &&
      selStart === el.value.length &&
      selEnd === el.value.length &&
      cellIndex < totalCells - 1
    ) {
      e.preventDefault();
      dismissAutocomplete();
      onNavigateCell(cellIndex, 'next');
    }
  };

  const lineCount = Math.max(1, code.split('\n').length);
  const clampedActiveLine = Math.min(activeLine, lineCount);
  const escSuggestions =
    escMarkerPos !== null ? findEscAliasSuggestions(escPrefix, 6) : [];
  const needsTrailingSpace = code.endsWith('\n');

  // Render tokens with character-accurate Wolfram Cloud lime-green active function + bracket highlight
  const renderedOverlayTokens = useMemo(() => {
    let offset = 0;
    return highlightedTokens.map((tok, idx) => {
      const tokStart = offset;
      const tokEnd = offset + tok.value.length;
      offset = tokEnd;

      const isLimeName =
        activeCall !== null &&
        tokStart === activeCall.nameStart &&
        tokEnd === activeCall.nameEnd;
      const isLimeBracket =
        activeCall !== null &&
        tok.value.length === 1 &&
        (tokStart === activeCall.openBracket ||
          tokStart === activeCall.closeBracket);

      const isUndefinedSymbol =
        tok.type === 'variable' && !definedSymbolSet.has(tok.value);

      let className =
        tok.type === 'plain'
          ? 'syn-plain'
          : isUndefinedSymbol
            ? 'syn-undefined-symbol'
            : getTokenClassName(tok.type);

      if (isLimeName || isLimeBracket) {
        className = `${className} wc-active-call-highlight`;
      }

      return (
        <span
          key={idx}
          className={className}
          style={
            formatting?.textColor && !isLimeName && !isLimeBracket
              ? { color: formatting.textColor }
              : undefined
          }
        >
          {tok.value}
        </span>
      );
    });
  }, [highlightedTokens, activeCall, definedSymbolSet, formatting?.textColor]);

  // Floating 2-button Wolfram Cloud micro-toolbar (`⌄` templates | `ⓘ` open docs)
  const activeCallDoc = activeCall ? getWolframDoc(activeCall.name) : null;
  const activeCallMicroBar =
    isFocused &&
    activeCall &&
    microCoords &&
    !autocomplete &&
    typeof document !== 'undefined'
      ? createPortal(
          <div
            data-testid={`active-fn-toolbar-${cellIndex + 1}`}
            style={{
              position: 'fixed',
              top: `${microCoords.top}px`,
              left: `${microCoords.left}px`,
              zIndex: 55,
            }}
            className="inline-flex flex-col items-start"
          >
            <div className="inline-flex items-center rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-md overflow-hidden">
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  setTemplateMenuOpen((v) => !v);
                }}
                data-testid={`active-fn-templates-btn-${cellIndex + 1}`}
                title={`Syntax templates for ${activeCall.name}`}
                aria-label={`Show syntax templates for ${activeCall.name}`}
                className="px-1.5 py-0.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] border-r border-[var(--border-hairline)] cursor-pointer flex items-center"
              >
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenDocs?.(activeCall.name);
                }}
                data-testid={`active-fn-docs-btn-${cellIndex + 1}`}
                title={`Open Documentation Center for ${activeCall.name}`}
                aria-label={`Open Documentation for ${activeCall.name}`}
                className="px-1.5 py-0.5 text-[#1d5fa7] dark:text-[#6cb6ff] hover:bg-[var(--bg-hover)] cursor-pointer flex items-center"
              >
                <Info className="w-3.5 h-3.5" />
              </button>
            </div>

            {templateMenuOpen && activeCallDoc && (
              <div className="mt-1 min-w-[240px] max-w-[340px] rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-xl py-1 text-[11.5px]">
                <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] border-b border-[var(--border-hairline)]">
                  {activeCallDoc.name} Templates
                </div>
                {activeCallDoc.usages.map((u, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      applyTemplateFromMicro(u.syntax);
                    }}
                    className="w-full px-2.5 py-1.5 text-left hover:bg-[var(--bg-hover)] cursor-pointer space-y-0.5"
                  >
                    <div className="wolfram-code font-mono font-semibold text-[var(--text-primary)]">
                      {u.syntax}
                    </div>
                    <div className="text-[10.5px] text-[var(--text-muted)] line-clamp-2">
                      {u.description}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>,
          document.body
        )
      : null;

  const autocompleteDropdown =
    isFocused &&
    autocomplete &&
    autocomplete.matches.length > 0 &&
    acCoords &&
    typeof document !== 'undefined'
      ? createPortal(
          <div
            role="listbox"
            aria-label="Wolfram command autocomplete"
            data-testid={`code-autocomplete-${cellIndex + 1}`}
            style={{
              position: 'fixed',
              top: `${acCoords.top}px`,
              left: `${acCoords.left}px`,
              transform: acCoords.placeAbove ? 'translateY(-100%)' : undefined,
              zIndex: 60,
            }}
            className="w-[356px] max-w-[calc(100vw-24px)] rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-lg overflow-hidden"
          >
            <div className="max-h-[240px] overflow-y-auto py-1">
              {autocomplete.matches.map((item, idx) => {
                const isSelected = idx === acSelectedIdx;
                const prefixLen = autocomplete.prefix.length;
                const matchedPart = item.name.slice(0, prefixLen);
                const remainderPart = item.name.slice(prefixLen);
                return (
                  <div
                    key={item.name}
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setAcSelectedIdx(idx)}
                    className={`w-full px-2.5 py-1 flex items-center justify-between gap-2 transition-colors ${
                      isSelected
                        ? 'bg-[var(--bg-hover)]'
                        : 'hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    <button
                      type="button"
                      data-testid={`autocomplete-item-${item.name}`}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        commitAutocompleteItem(item);
                      }}
                      className="min-w-0 flex-1 text-left flex items-baseline gap-2 truncate cursor-pointer py-0.5"
                    >
                      <span
                        className={`wolfram-code font-mono text-[12.5px] shrink-0 ${
                          item.kind === 'constant'
                            ? 'syn-constant'
                            : item.kind === 'symbol'
                              ? 'syn-undefined-symbol'
                              : 'syn-function'
                        }`}
                      >
                        <strong className="font-semibold underline decoration-current/40 underline-offset-2">
                          {matchedPart}
                        </strong>
                        {remainderPart}
                      </span>
                      <span className="wolfram-code font-mono text-[11px] text-[var(--text-muted)] truncate">
                        {item.signature}
                      </span>
                    </button>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[10px] font-sans text-[var(--text-muted)]">
                        {item.category}
                      </span>
                      {item.kind === 'function' && onOpenDocs && (
                        <button
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenDocs(item.name);
                          }}
                          title={`Documentation for ${item.name}`}
                          aria-label={`Open documentation for ${item.name}`}
                          className="p-0.5 rounded text-[#1d5fa7] dark:text-[#6cb6ff] hover:bg-[var(--bg-surface)] cursor-pointer"
                        >
                          <Info className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="px-2.5 py-1 border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)]/75 flex items-center justify-between text-[10px] text-[var(--text-muted)] select-none">
              <span>↑↓ navigate · Tab / Enter insert</span>
              <span>Esc close</span>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <div>
      <div className="flex items-stretch bg-transparent">
        {/* Subtle line-number gutter (shown for multiline code) */}
        {lineCount > 1 && (
          <div
            aria-hidden="true"
            data-testid={`code-line-gutter-${cellIndex + 1}`}
            style={{
              lineHeight: `${effectiveLineHeight}px`,
              paddingTop: `${CODE_PADDING_TOP_PX}px`,
              paddingBottom: `${CODE_PADDING_TOP_PX}px`,
            }}
            className="vscode-code-gutter min-w-[32px] shrink-0 text-right border-r border-[var(--border-hairline)]/70 text-[var(--text-muted)]/75 select-none"
          >
            {Array.from({ length: lineCount }, (_, lineIdx) => {
              const lineNum = lineIdx + 1;
              const isFaulty = errorLine === lineNum;
              const isCursorLine = isFocused && clampedActiveLine === lineNum;
              return (
                <div
                  key={lineNum}
                  className={
                    isFaulty
                      ? 'text-[var(--status-error)] font-semibold'
                      : isCursorLine
                        ? 'text-[var(--text-primary)] font-medium'
                        : ''
                  }
                >
                  {lineNum}
                </div>
              );
            })}
          </div>
        )}

        {/* Seamless Code Canvas — pixel-locked <pre> behind transparent <textarea> */}
        <div className="relative flex-1 min-w-0">
          {isFocused && lineCount > 1 && (
            <div
              aria-hidden="true"
              data-testid={`active-line-highlight-${cellIndex + 1}`}
              data-active-line={clampedActiveLine}
              style={{
                top: `${CODE_PADDING_TOP_PX + (clampedActiveLine - 1) * effectiveLineHeight}px`,
                height: `${effectiveLineHeight}px`,
                backgroundColor: 'var(--editor-active-line)',
              }}
              className="pointer-events-none z-0 absolute left-0 right-0"
            />
          )}

          {errorLine !== null && errorLine >= 1 && errorLine <= lineCount && (
            <div
              aria-hidden="true"
              data-testid={`error-line-highlight-${cellIndex + 1}`}
              style={{
                top: `${CODE_PADDING_TOP_PX + (errorLine - 1) * effectiveLineHeight}px`,
                height: `${effectiveLineHeight}px`,
              }}
              className="pointer-events-none z-0 absolute left-0 right-0 bg-[var(--status-error)]/[0.08] flex items-center"
            >
              <span className="w-[2px] h-full bg-[var(--status-error)]" />
            </div>
          )}

          {/* Layer 1: Syntax Highlighted <pre> Overlay */}
          <pre
            aria-hidden="true"
            data-testid={`code-highlight-${cellIndex + 1}`}
            style={sharedEditorStyle}
            className="vscode-code-layer vscode-code-highlight"
          >
            {renderedOverlayTokens}
            {needsTrailingSpace ? ' ' : null}
          </pre>

          {/* Layer 10: Transparent Input <textarea> */}
          <textarea
            ref={textareaRef}
            value={code}
            onChange={handleChange}
            onFocus={(e) => {
              setIsFocused(true);
              onActivate();
              updateCaretFromEl(e.currentTarget);
            }}
            onBlur={() => {
              setIsFocused(false);
              dismissAutocomplete();
              setTemplateMenuOpen(false);
            }}
            onClick={(e) => {
              updateCaretFromEl(e.currentTarget);
              dismissAutocomplete();
            }}
            onKeyUp={(e) => updateCaretFromEl(e.currentTarget)}
            onSelect={(e) => updateCaretFromEl(e.currentTarget)}
            onKeyDown={handleKeyDown}
            rows={1}
            spellCheck={false}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            style={sharedEditorStyle}
            data-testid={`code-textarea-${cellIndex + 1}`}
            aria-label={`Wolfram code input for cell ${cellIndex + 1}`}
            placeholder="Type Wolfram Language code… (Shift + Enter to evaluate)"
            className="vscode-code-layer vscode-code-textarea"
          />
        </div>
      </div>

      {/* Authentic Wolfram Cloud Shift+Enter reminder toast */}
      {shiftEnterHint && (
        <div className="px-2.5 py-1 text-[11px] text-[var(--text-muted)] bg-[var(--bg-subtle)]/80 border-t border-[var(--border-hairline)] select-none">
          To evaluate an input, hold down the <strong>Shift</strong> key and press{' '}
          <strong>Enter</strong>.
        </div>
      )}

      {/* Live Esc-alias completion strip */}
      {escMarkerPos !== null && (
        <div
          data-testid="esc-alias-bar"
          className="relative z-20 px-2.5 py-1.5 border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)] flex items-center flex-wrap gap-2 text-[11px]"
        >
          <span className="wolfram-code font-mono text-[var(--accent-active)] shrink-0">
            Esc {escPrefix || '…'} Esc
          </span>
          <span className="text-[var(--border-strong)]" aria-hidden="true">
            |
          </span>
          {escSuggestions.length > 0 ? (
            <div className="flex items-center flex-wrap gap-1.5">
              {escSuggestions.map((entry) => (
                <button
                  key={entry.alias}
                  type="button"
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    applySuggestion(entry);
                  }}
                  title={`${entry.name} — Esc ${entry.alias} Esc`}
                  className="wolfram-code inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] text-[var(--text-primary)] font-mono cursor-pointer transition-colors"
                >
                  <span className="text-[var(--accent-active)]">
                    {entry.insert}
                  </span>
                  <span className="text-[var(--text-muted)] text-[10px]">
                    {entry.alias}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <span className="text-[var(--text-muted)]">
              No alias match — press Esc to cancel
            </span>
          )}
        </div>
      )}

      {activeCallMicroBar}
      {autocompleteDropdown}
    </div>
  );
}
