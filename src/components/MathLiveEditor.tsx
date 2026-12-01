import { useCallback, useEffect, useRef, useState } from 'react';
import { MathfieldElement } from 'mathlive';
import type { ValidationStatus } from '../engine/liveValidator';
import { joinMathLines, splitMathLines } from '../engine/multilineHelpers';

// Configure MathLive once so it uses statically bundled CSS fonts (mathlive/fonts.css)
// and never attempts network fetches for /fonts or /sounds.
let mathliveConfigured = false;
function ensureMathLiveConfigured(): void {
  if (mathliveConfigured || typeof window === 'undefined') return;
  mathliveConfigured = true;
  try {
    MathfieldElement.fontsDirectory = null;
    MathfieldElement.soundsDirectory = null;
  } catch {
    // Ignore if already locked by runtime
  }
}

let mathLineKeyCounter = 0;
function nextMathLineKey(): string {
  mathLineKeyCounter += 1;
  return `ml-${mathLineKeyCounter}`;
}

const MATHLIVE_BUILTIN_FUNCS = new Set([
  'sin',
  'cos',
  'tan',
  'cot',
  'sec',
  'csc',
  'arcsin',
  'arccos',
  'arctan',
  'sinh',
  'cosh',
  'tanh',
  'exp',
  'log',
  'ln',
  'lim',
  'det',
  'gcd',
  'lcm',
  'min',
  'max',
  'Re',
  'Im',
  'Sin',
  'Cos',
  'Tan',
  'Cot',
  'Sec',
  'Csc',
  'ArcSin',
  'ArcCos',
  'ArcTan',
  'Sinh',
  'Cosh',
  'Tanh',
  'Exp',
  'Log',
  'Sqrt',
  'Abs',
  'Plot',
  'Plot3D',
  'ParametricPlot',
  'ContourPlot',
  'Manipulate',
  'Integrate',
  'NIntegrate',
  'DSolve',
  'NDSolve',
  'Limit',
  'Series',
  'Sum',
  'Product',
  'Solve',
  'NSolve',
  'FindRoot',
  'Simplify',
  'FullSimplify',
  'Expand',
  'Factor',
  'Table',
  'MatrixForm',
  'Det',
  'Inverse',
  'Eigenvalues',
  'Dot',
  'Cross',
  'Norm',
  'Module',
  'Print',
  'Show',
]);

const MATHLIVE_BIG_OPS = new Set(['∫', '∬', '∭', '∮', '∑', '∏']);
const MATHLIVE_CONST_GLYPHS = new Set(['π', '∞', '°', 'ⅇ', 'ⅈ']);
const MATHLIVE_OP_GLYPHS = new Set([
  '+',
  '-',
  '−',
  '=',
  '≠',
  '≤',
  '≥',
  '→',
  '↦',
  '⇒',
  '⇔',
  '×',
  '·',
  '⋅',
  '±',
  '∓',
  '/',
  '*',
  '<',
  '>',
  '!',
]);

const MATHLIVE_SHADOW_CSS = `
  .ML__base,
  .ML__mathlive {
    line-height: 1.2 !important;
    margin: 0 !important;
    padding: 0 !important;
  }
  .ML__text {
    font-family: "JetBrains Mono", "Fira Code", Consolas, monospace !important;
  }
  [data-syn="function"] {
    color: var(--syn-function) !important;
    font-family: "JetBrains Mono", "Fira Code", Consolas, monospace !important;
    font-style: normal !important;
  }
  [data-syn="bigop"] {
    color: var(--syn-function) !important;
  }
  [data-syn="constant"] {
    color: var(--syn-constant) !important;
    font-family: "JetBrains Mono", "Fira Code", Consolas, monospace !important;
    font-style: normal !important;
  }
  [data-syn="operator"] {
    color: var(--syn-operator) !important;
  }
  [data-syn="variable"] {
    color: var(--syn-variable) !important;
    font-family: "JetBrains Mono", "Fira Code", Consolas, monospace !important;
  }
  [data-placeholder-slot="1"],
  .ML__placeholder {
    display: inline-flex !important;
    align-items: center !important;
    justify-content: center !important;
    min-width: 1.05em !important;
    height: 1.05em !important;
    line-height: 1 !important;
    padding: 0 2px !important;
    margin: 0 1.5px !important;
    border: 1.25px dashed var(--ml-placeholder-border, #64748b) !important;
    border-radius: 3px !important;
    background-color: var(--ml-placeholder-fill, rgba(100, 116, 139, 0.08)) !important;
    color: transparent !important;
    vertical-align: middle !important;
    box-sizing: border-box !important;
    transition: border-color 120ms ease, background-color 120ms ease, box-shadow 120ms ease;
  }
  .ML__selected:has(> [data-placeholder-slot="1"]) {
    background: transparent !important;
  }
  .ML__selected [data-placeholder-slot="1"],
  [data-placeholder-slot="1"].ML__selected,
  .ML__placeholder.ML__selected,
  .ML__selected > .ML__placeholder,
  .ML__selected .ML__placeholder,
  .ML__placeholder:focus,
  .ML__placeholder.ML__focused {
    border: 1.5px solid var(--ml-placeholder-focus-border, #0066cc) !important;
    background-color: var(--ml-placeholder-focus-fill, rgba(0, 102, 204, 0.14)) !important;
    box-shadow: 0 0 0 2px var(--ml-placeholder-focus-ring, rgba(0, 102, 204, 0.18)) !important;
  }
`;

/**
 * Non-destructively classify rendered leaf spans inside a MathLive ShadowRoot
 * with `data-syn` attributes so 2D equations match the VS Code Code Mode palette
 * without mutating the underlying LaTeX value or caret behavior.
 */
function applyMathLiveSyntaxColoring(mf: MathfieldElement): void {
  const root = mf.shadowRoot;
  if (!root) return;

  if (!root.querySelector('style[data-wolfram-math-theme="1"]')) {
    const styleEl = document.createElement('style');
    styleEl.setAttribute('data-wolfram-math-theme', '1');
    styleEl.textContent = MATHLIVE_SHADOW_CSS;
    root.appendChild(styleEl);
  }

  const base = root.querySelector('.ML__base');
  if (!base) return;

  // Gather leaf text-bearing spans in document order
  const leaves: HTMLElement[] = [];
  const allSpans = base.querySelectorAll('span');
  for (let i = 0; i < allSpans.length; i++) {
    const el = allSpans[i] as HTMLElement;
    if (el.childElementCount > 0) continue;
    const txt = (el.textContent ?? '').trim();
    if (!txt) continue;
    // Detect MathLive placeholder glyph spans (`▢`, `□`, `⬚`) and tag as dashed input slots
    if (txt === '▢' || txt === '□' || txt === '⬚') {
      if (el.getAttribute('data-placeholder-slot') !== '1') {
        el.setAttribute('data-placeholder-slot', '1');
      }
      if (el.hasAttribute('data-syn')) {
        el.removeAttribute('data-syn');
      }
      continue;
    } else if (el.hasAttribute('data-placeholder-slot')) {
      el.removeAttribute('data-placeholder-slot');
    }
    // Skip stretchy delimiter / radical / strut / placeholder glyphs
    if (
      el.classList.contains('ML__sqrt-sign') ||
      el.classList.contains('ML__delim') ||
      el.classList.contains('ML__pstrut') ||
      el.classList.contains('ML__frac-line') ||
      el.classList.contains('ML__overline-line') ||
      el.closest('.ML__placeholder')
    ) {
      continue;
    }
    leaves.push(el);
  }

  // First pass: tag individual spans
  for (let i = 0; i < leaves.length; i++) {
    const el = leaves[i];
    const txt = (el.textContent ?? '').trim();
    const cls = el.className || '';
    const parentCls = el.parentElement?.className || '';

    let syn = '';

    if (MATHLIVE_BIG_OPS.has(txt)) {
      syn = 'bigop';
    } else if (
      MATHLIVE_BUILTIN_FUNCS.has(txt) ||
      ((cls.includes('ML__mop') || parentCls.includes('ML__mop')) &&
        /^[A-Za-z]+$/.test(txt))
    ) {
      syn = 'function';
    } else if (/^[0-9]+(?:\.[0-9]*)?$|^\.[0-9]+$/.test(txt) || MATHLIVE_CONST_GLYPHS.has(txt)) {
      syn = 'constant';
    } else if (
      MATHLIVE_OP_GLYPHS.has(txt) ||
      cls.includes('ML__mbin') ||
      cls.includes('ML__mrel') ||
      parentCls.includes('ML__mbin') ||
      parentCls.includes('ML__mrel')
    ) {
      if (!/^[()[\]{},;]$/.test(txt)) {
        syn = 'operator';
      }
    } else if (/^[A-Za-z\u0370-\u03FFℏ∇]+$/.test(txt)) {
      syn = 'variable';
    }

    if (syn) {
      if (el.getAttribute('data-syn') !== syn) {
        el.setAttribute('data-syn', syn);
      }
    } else if (el.hasAttribute('data-syn')) {
      el.removeAttribute('data-syn');
    }
  }

  // Second pass: detect multi-span ASCII words inside the same parent (e.g. `s`,`i`,`n` or `P`,`l`,`o`,`t` or `P`,`i`)
  let idx = 0;
  while (idx < leaves.length) {
    const first = leaves[idx];
    const parent = first.parentElement;
    if (!parent || !/^[A-Za-z0-9]$/.test((first.textContent ?? '').trim())) {
      idx++;
      continue;
    }
    let end = idx + 1;
    let word = (first.textContent ?? '').trim();
    while (
      end < leaves.length &&
      leaves[end].parentElement === parent &&
      leaves[end - 1].nextElementSibling === leaves[end] &&
      /^[A-Za-z0-9]$/.test((leaves[end].textContent ?? '').trim())
    ) {
      word += (leaves[end].textContent ?? '').trim();
      end++;
    }
    if (word.length >= 2) {
      if (MATHLIVE_BUILTIN_FUNCS.has(word)) {
        for (let k = idx; k < end; k++) {
          if (leaves[k].getAttribute('data-syn') !== 'function') {
            leaves[k].setAttribute('data-syn', 'function');
          }
        }
      } else if (word === 'Pi' || word === 'Infinity' || word === 'True' || word === 'False') {
        for (let k = idx; k < end; k++) {
          if (leaves[k].getAttribute('data-syn') !== 'constant') {
            leaves[k].setAttribute('data-syn', 'constant');
          }
        }
      }
    }
    idx = end;
  }
}

interface MathLineItem {
  key: string;
  latex: string;
}

export interface MathLiveEditorHandle {
  focus: () => void;
  insertLatex: (template: string) => void;
  getValue: () => string;
  setValue: (latex: string) => void;
}

interface MathLiveEditorProps {
  value: string;
  cellIndex: number;
  validationStatus?: ValidationStatus;
  shouldFocus?: boolean;
  onFocusHandled?: () => void;
  onActivate: () => void;
  onChangeLatex: (latex: string) => void;
  onEvaluate: (advanceBelow: boolean) => void;
  onRegisterHandle: (handle: MathLiveEditorHandle | null) => void;
}

interface MathLiveLineRowProps {
  lineKey: string;
  lineIndex: number;
  totalLines: number;
  cellIndex: number;
  value: string;
  validationStatus: ValidationStatus;
  onFocusLine: (lineIndex: number) => void;
  onChangeLine: (lineIndex: number, latex: string) => void;
  onInsertLineBelow: (lineIndex: number) => void;
  onRemoveEmptyLine: (lineIndex: number) => void;
  onMoveFocusLine: (targetIndex: number, edge: 'start' | 'end') => void;
  onEvaluate: (advanceBelow: boolean) => void;
  onRegisterLineEl: (lineKey: string, mf: MathfieldElement | null) => void;
}

function MathLiveLineRow({
  lineKey,
  lineIndex,
  totalLines,
  cellIndex,
  value,
  validationStatus,
  onFocusLine,
  onChangeLine,
  onInsertLineBelow,
  onRemoveEmptyLine,
  onMoveFocusLine,
  onEvaluate,
  onRegisterLineEl,
}: MathLiveLineRowProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const mfRef = useRef<MathfieldElement | null>(null);
  const lastLocalValueRef = useRef<string>(value);

  const metaRef = useRef({
    lineIndex,
    totalLines,
    onFocusLine,
    onChangeLine,
    onInsertLineBelow,
    onRemoveEmptyLine,
    onMoveFocusLine,
    onEvaluate,
  });
  metaRef.current = {
    lineIndex,
    totalLines,
    onFocusLine,
    onChangeLine,
    onInsertLineBelow,
    onRemoveEmptyLine,
    onMoveFocusLine,
    onEvaluate,
  };

  useEffect(() => {
    ensureMathLiveConfigured();
    const host = hostRef.current;
    if (!host) return;

    const mf = new MathfieldElement();
    mf.className = 'wolfram-mathfield';
    mf.setAttribute('virtual-keyboard-mode', 'manual');
    mf.setAttribute('data-validation', validationStatus);
    mf.setAttribute('data-math-line', String(metaRef.current.lineIndex + 1));
    mf.setAttribute(
      'aria-label',
      `2D math equation input for cell ${cellIndex + 1}, line ${metaRef.current.lineIndex + 1}`
    );
    mf.setAttribute(
      'data-testid',
      metaRef.current.lineIndex === 0
        ? `mathlive-field-${cellIndex + 1}`
        : `mathlive-field-${cellIndex + 1}-line-${metaRef.current.lineIndex + 1}`
    );

    try {
      mf.mathVirtualKeyboardPolicy = 'manual';
      mf.smartFence = true;
      mf.smartSuperscript = true;
      mf.smartMode = false;
      mf.removeExtraneousParentheses = false;
      mf.inlineShortcuts = {
        ...mf.inlineShortcuts,
        pi: '\\pi',
        inf: '\\infty',
        int: '\\int_{\\placeholder{}}^{\\placeholder{}} \\placeholder{} \\, d\\placeholder{}',
        sum: '\\sum_{\\placeholder{}=\\placeholder{}}^{\\placeholder{}} \\placeholder{}',
        prod: '\\prod_{\\placeholder{}=\\placeholder{}}^{\\placeholder{}} \\placeholder{}',
        lim: '\\lim_{\\placeholder{} \\to \\placeholder{}} \\placeholder{}',
        sqrt: '\\sqrt{\\placeholder{}}',
        hb: '\\hbar',
        del: '\\nabla',
      };
    } catch {
      // Safe fallback if a MathLive property is read-only
    }

    mf.value = value;
    lastLocalValueRef.current = value;

    const handleInput = () => {
      const next = mf.value ?? '';
      lastLocalValueRef.current = next;
      metaRef.current.onChangeLine(metaRef.current.lineIndex, next);
    };

    const handleFocus = () => {
      metaRef.current.onFocusLine(metaRef.current.lineIndex);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const cur = metaRef.current;

      // Shift + Enter: evaluate ALL lines in the cell sequentially
      if (e.key === 'Enter' && e.shiftKey) {
        e.preventDefault();
        e.stopPropagation();
        cur.onEvaluate(true);
        return;
      }

      // Ctrl/Cmd + Enter: evaluate cell in-place
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        e.stopPropagation();
        cur.onEvaluate(false);
        return;
      }

      // Tab / Shift + Tab: jump cleanly forward/backward through \placeholder{} boxes
      if (e.key === 'Tab' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const hasPlaceholder = (mf.value ?? '').includes('\\placeholder');
        if (hasPlaceholder) {
          e.preventDefault();
          e.stopPropagation();
          try {
            const moved = Boolean(
              mf.executeCommand(
                e.shiftKey ? 'moveToPreviousPlaceholder' : 'moveToNextPlaceholder'
              )
            );
            if (!moved && !e.shiftKey) {
              mf.executeCommand('moveAfterParent');
            }
          } catch {
            // Safe fallback if MathLive cannot jump further
          }
          return;
        }
      }

      // Tab / Shift + Tab: jump cleanly forward/backward through \placeholder{} boxes
      if (e.key === 'Tab' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const hasPlaceholder = (mf.value ?? '').includes('\\placeholder');
        if (hasPlaceholder) {
          e.preventDefault();
          e.stopPropagation();
          try {
            const moved = Boolean(
              mf.executeCommand(
                e.shiftKey ? 'moveToPreviousPlaceholder' : 'moveToNextPlaceholder'
              )
            );
            if (!moved && !e.shiftKey) {
              mf.executeCommand('moveAfterParent');
            }
          } catch {
            // Safe fallback if MathLive cannot jump further
          }
          return;
        }
      }

      // Plain Enter (Return): insert a new 2D equation line below inside the SAME cell
      if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) {
        // If user is currently completing a `\command` inside MathLive LaTeX mode, let MathLive accept it
        if (mf.mode === 'latex') {
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        cur.onInsertLineBelow(cur.lineIndex);
        return;
      }

      // Backspace on an empty line removes that line and moves focus to end of previous line
      if (
        e.key === 'Backspace' &&
        !e.shiftKey &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        cur.lineIndex > 0 &&
        (mf.value ?? '').trim() === ''
      ) {
        e.preventDefault();
        e.stopPropagation();
        cur.onRemoveEmptyLine(cur.lineIndex);
        return;
      }

      // ArrowUp / ArrowDown: navigate inside stacked 2D math first; at boundary, move across lines
      if (
        (e.key === 'ArrowUp' || e.key === 'ArrowDown') &&
        !e.shiftKey &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        cur.totalLines > 1
      ) {
        const isUp = e.key === 'ArrowUp';
        const canMoveToSibling = isUp
          ? cur.lineIndex > 0
          : cur.lineIndex < cur.totalLines - 1;
        if (!canMoveToSibling) return;

        const prevPos = mf.position;
        let movedInside = false;
        try {
          movedInside = Boolean(mf.executeCommand(isUp ? 'moveUp' : 'moveDown'));
        } catch {
          movedInside = false;
        }
        e.preventDefault();
        e.stopPropagation();

        if (!movedInside || mf.position === prevPos) {
          cur.onMoveFocusLine(
            isUp ? cur.lineIndex - 1 : cur.lineIndex + 1,
            isUp ? 'end' : 'start'
          );
        }
      }
    };

    // Observe Shadow DOM renders so coding font & VS Code syntax colors stay synced live
    let rafId = 0;
    let mountRetries = 0;
    let observer: MutationObserver | null = null;
    const scheduleColorPass = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        if (!mf.shadowRoot || !mf.shadowRoot.querySelector('.ML__base')) {
          if (mountRetries < 12) {
            mountRetries += 1;
            scheduleColorPass();
          }
          return;
        }
        mountRetries = 0;
        if (observer) observer.disconnect();
        applyMathLiveSyntaxColoring(mf);
        if (observer && mf.shadowRoot) {
          observer.observe(mf.shadowRoot, {
            childList: true,
            subtree: true,
            characterData: true,
          });
        }
      });
    };

    const handleInputAndColor = () => {
      handleInput();
      scheduleColorPass();
    };
    const handleFocusAndColor = () => {
      handleFocus();
      scheduleColorPass();
    };
    const handleBlurOrChange = () => {
      scheduleColorPass();
    };

    mf.addEventListener('input', handleInputAndColor);
    mf.addEventListener('focus', handleFocusAndColor);
    mf.addEventListener('blur', handleBlurOrChange);
    mf.addEventListener('change', handleBlurOrChange);
    mf.addEventListener('selection-change', handleBlurOrChange);
    mf.addEventListener('mount', handleBlurOrChange);
    mf.addEventListener('keydown', handleKeyDown, { capture: true });

    host.innerHTML = '';
    host.appendChild(mf);
    mfRef.current = mf;
    onRegisterLineEl(lineKey, mf);

    if (typeof MutationObserver !== 'undefined') {
      observer = new MutationObserver(() => {
        scheduleColorPass();
      });
    }
    scheduleColorPass();

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      if (observer) observer.disconnect();
      onRegisterLineEl(lineKey, null);
      mf.removeEventListener('input', handleInputAndColor);
      mf.removeEventListener('focus', handleFocusAndColor);
      mf.removeEventListener('blur', handleBlurOrChange);
      mf.removeEventListener('change', handleBlurOrChange);
      mf.removeEventListener('selection-change', handleBlurOrChange);
      mf.removeEventListener('mount', handleBlurOrChange);
      mf.removeEventListener('keydown', handleKeyDown, { capture: true });
      mfRef.current = null;
      host.innerHTML = '';
    };
    // Mount once per stable lineKey
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lineKey, onRegisterLineEl]);

  // Keep attributes synced when cell or line index changes
  useEffect(() => {
    const mf = mfRef.current;
    if (!mf) return;
    mf.setAttribute('data-math-line', String(lineIndex + 1));
    mf.setAttribute(
      'aria-label',
      `2D math equation input for cell ${cellIndex + 1}, line ${lineIndex + 1}`
    );
    mf.setAttribute(
      'data-testid',
      lineIndex === 0
        ? `mathlive-field-${cellIndex + 1}`
        : `mathlive-field-${cellIndex + 1}-line-${lineIndex + 1}`
    );
  }, [cellIndex, lineIndex]);

  // Sync validation color status
  useEffect(() => {
    const mf = mfRef.current;
    if (!mf) return;
    mf.setAttribute('data-validation', validationStatus);
  }, [validationStatus]);

  // Sync external updates (e.g., Fix, mode switch, Load JSON) without clobbering active typing
  useEffect(() => {
    const mf = mfRef.current;
    if (!mf) return;
    if (value !== lastLocalValueRef.current && mf.value !== value) {
      mf.value = value;
      lastLocalValueRef.current = value;
      window.requestAnimationFrame(() => applyMathLiveSyntaxColoring(mf));
    }
  }, [value]);

  const showGutter = totalLines > 1;

  return (
    <div
      data-testid={`mathlive-line-row-${cellIndex + 1}-${lineIndex + 1}`}
      className="flex items-center min-h-[24px] m-0 p-0 border-0"
      onClick={(e) => {
        e.stopPropagation();
        onFocusLine(lineIndex);
        mfRef.current?.focus();
      }}
    >
      {showGutter && (
        <div
          aria-hidden="true"
          data-testid={`math-line-num-${cellIndex + 1}-${lineIndex + 1}`}
          className="w-[28px] shrink-0 pr-2 text-right font-mono text-[11px] leading-[20px] tabular-nums text-[var(--text-muted)] border-r border-[var(--border-hairline)] mr-2.5 select-none self-stretch flex items-center justify-end"
        >
          {lineIndex + 1}
        </div>
      )}
      <div
        ref={hostRef}
        className="relative z-10 flex-1 min-w-0 m-0 p-0 cursor-text flex items-center border-0"
      />
    </div>
  );
}

export function MathLiveEditor({
  value,
  cellIndex,
  validationStatus = 'empty',
  shouldFocus = false,
  onFocusHandled,
  onActivate,
  onChangeLatex,
  onEvaluate,
  onRegisterHandle,
}: MathLiveEditorProps) {
  const [lines, setLines] = useState<MathLineItem[]>(() =>
    splitMathLines(value).map((latex) => ({ key: nextMathLineKey(), latex }))
  );
  const linesRef = useRef<MathLineItem[]>(lines);
  linesRef.current = lines;

  const lineElMapRef = useRef<Map<string, MathfieldElement>>(new Map());
  const activeLineIdxRef = useRef<number>(0);
  const lastEmittedRef = useRef<string>(value);
  const pendingFocusRef = useRef<{ index: number; edge: 'start' | 'end' } | null>(
    null
  );

  const callbacksRef = useRef({
    onActivate,
    onChangeLatex,
    onEvaluate,
    onFocusHandled,
  });
  callbacksRef.current = {
    onActivate,
    onChangeLatex,
    onEvaluate,
    onFocusHandled,
  };

  const focusLineElement = useCallback(
    (targetIdx: number, edge: 'start' | 'end' = 'end') => {
      const clamped = Math.max(
        0,
        Math.min(targetIdx, linesRef.current.length - 1)
      );
      const item = linesRef.current[clamped];
      if (!item) return;
      activeLineIdxRef.current = clamped;
      const mf = lineElMapRef.current.get(item.key);
      if (!mf) return;
      try {
        mf.focus();
        mf.executeCommand(
          edge === 'end' ? 'moveToMathfieldEnd' : 'moveToMathfieldStart'
        );
      } catch {
        // Ignore focus/caret errors on detached elements
      }
    },
    []
  );

  const handleRegisterLineEl = useCallback(
    (lineKey: string, mf: MathfieldElement | null) => {
      if (mf) {
        lineElMapRef.current.set(lineKey, mf);
      } else {
        lineElMapRef.current.delete(lineKey);
      }
    },
    []
  );

  // Execute deferred focus immediately after React mounts a newly inserted or sibling line
  useEffect(() => {
    if (!pendingFocusRef.current) return;
    const { index, edge } = pendingFocusRef.current;
    pendingFocusRef.current = null;
    window.requestAnimationFrame(() => {
      focusLineElement(index, edge);
    });
  }, [lines, focusLineElement]);

  // Sync external `value` updates (e.g., Code -> 2D Math switch, Inline Fix, Load JSON)
  useEffect(() => {
    if (value === lastEmittedRef.current) return;
    lastEmittedRef.current = value;
    const incoming = splitMathLines(value);
    setLines((prev) =>
      incoming.map((latex, idx) => ({
        key: prev[idx]?.key ?? nextMathLineKey(),
        latex,
      }))
    );
  }, [value]);

  const commitLines = useCallback((nextLines: MathLineItem[]) => {
    const safe =
      nextLines.length > 0 ? nextLines : [{ key: nextMathLineKey(), latex: '' }];
    linesRef.current = safe;
    setLines(safe);
    const joined = joinMathLines(safe.map((l) => l.latex));
    lastEmittedRef.current = joined;
    callbacksRef.current.onChangeLatex(joined);
  }, []);

  const handleFocusLine = useCallback((lineIndex: number) => {
    activeLineIdxRef.current = lineIndex;
    callbacksRef.current.onActivate();
  }, []);

  const handleChangeLine = useCallback(
    (lineIndex: number, nextLatex: string) => {
      const next = linesRef.current.map((item, idx) =>
        idx === lineIndex ? { ...item, latex: nextLatex } : item
      );
      commitLines(next);
    },
    [commitLines]
  );

  const handleInsertLineBelow = useCallback(
    (lineIndex: number) => {
      const next = [...linesRef.current];
      const newLine: MathLineItem = { key: nextMathLineKey(), latex: '' };
      next.splice(lineIndex + 1, 0, newLine);
      pendingFocusRef.current = { index: lineIndex + 1, edge: 'start' };
      activeLineIdxRef.current = lineIndex + 1;
      commitLines(next);
    },
    [commitLines]
  );

  const handleRemoveEmptyLine = useCallback(
    (lineIndex: number) => {
      if (lineIndex <= 0 || linesRef.current.length <= 1) return;
      const next = linesRef.current.filter((_, idx) => idx !== lineIndex);
      pendingFocusRef.current = { index: lineIndex - 1, edge: 'end' };
      activeLineIdxRef.current = lineIndex - 1;
      commitLines(next);
    },
    [commitLines]
  );

  const handleMoveFocusLine = useCallback(
    (targetIndex: number, edge: 'start' | 'end') => {
      focusLineElement(targetIndex, edge);
    },
    [focusLineElement]
  );

  // Register unified handle with parent App for MathPalette template insertion & cell focus
  useEffect(() => {
    const handle: MathLiveEditorHandle = {
      focus: () => {
        focusLineElement(activeLineIdxRef.current, 'end');
      },
      insertLatex: (template: string) => {
        const idx = Math.max(
          0,
          Math.min(activeLineIdxRef.current, linesRef.current.length - 1)
        );
        const item = linesRef.current[idx];
        const mf = item ? lineElMapRef.current.get(item.key) : undefined;
        if (mf) {
          try {
            mf.focus();
            mf.executeCommand([
              'insert',
              template,
              {
                insertionMode: 'replaceSelection',
                selectionMode: 'placeholder',
              },
            ]);
            const nextLineLatex = mf.value ?? '';
            const next = linesRef.current.map((l, i) =>
              i === idx ? { ...l, latex: nextLineLatex } : l
            );
            commitLines(next);
            window.requestAnimationFrame(() => applyMathLiveSyntaxColoring(mf));
            return;
          } catch {
            // Fallback below
          }
        }
        const next = linesRef.current.map((l, i) =>
          i === idx ? { ...l, latex: `${l.latex}${template}` } : l
        );
        commitLines(next);
      },
      getValue: () => joinMathLines(linesRef.current.map((l) => l.latex)),
      setValue: (latex: string) => {
        const incoming = splitMathLines(latex);
        const next = incoming.map((l, idx) => ({
          key: linesRef.current[idx]?.key ?? nextMathLineKey(),
          latex: l,
        }));
        commitLines(next);
      },
    };
    onRegisterHandle(handle);
    return () => onRegisterHandle(null);
  }, [onRegisterHandle, focusLineElement, commitLines]);

  // Focus when requested (e.g., after Shift+Enter inserts a new cell below)
  useEffect(() => {
    if (shouldFocus) {
      window.requestAnimationFrame(() => {
        focusLineElement(0, 'end');
        callbacksRef.current.onFocusHandled?.();
      });
    }
  }, [shouldFocus, focusLineElement]);

  return (
    <div
      data-testid={`mathlive-host-${cellIndex + 1}`}
      data-line-count={lines.length}
      className="mathlive-lines-container w-full overflow-x-auto"
    >
      {lines.map((item, lineIndex) => (
        <MathLiveLineRow
          key={item.key}
          lineKey={item.key}
          lineIndex={lineIndex}
          totalLines={lines.length}
          cellIndex={cellIndex}
          value={item.latex}
          validationStatus={validationStatus}
          onFocusLine={handleFocusLine}
          onChangeLine={handleChangeLine}
          onInsertLineBelow={handleInsertLineBelow}
          onRemoveEmptyLine={handleRemoveEmptyLine}
          onMoveFocusLine={handleMoveFocusLine}
          onEvaluate={(advanceBelow) => callbacksRef.current.onEvaluate(advanceBelow)}
          onRegisterLineEl={handleRegisterLineEl}
        />
      ))}
    </div>
  );
}
