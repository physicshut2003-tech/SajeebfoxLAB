import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
} from 'react';
import { RotateCcw } from 'lucide-react';
import { WolframKernel } from './engine/kernel';
import {
  hasUnfilledPlaceholder,
  isVisualMathFriendly,
  latexToWolfram,
  wolframToLatex,
} from './engine/latexToWolfram';
import {
  parseNotebookJson,
  serializeNotebookToJson,
} from './engine/notebookSerializer';
import type { SpecialCharItem } from './data/specialCharacters';
import type { OperatorSymbolItem } from './data/operatorsCatalog';
import type {
  CellErrorDiagnostic,
  CellFormatting,
  CellStyleName,
  KernelSnapshot,
  NotebookCell,
  RightPanelMode,
  SavedNotebookRecord,
} from './types/notebook';
import { ErrorBoundary } from './components/ErrorBoundary';
import {
  WolframCloudHeader,
  type CloudModalKind,
} from './components/WolframCloudHeader';
import { NotebookCellRow } from './components/NotebookCellRow';
import {
  CellInsertionLine,
  type CellInsertSpec,
} from './components/CellInsertionLine';
import { FormattingPanel } from './components/FormattingPanel';
import {
  MathStructuresPanel,
  type MathStructureInsertPayload,
} from './components/MathStructuresPanel';
import { OperatorsPalette } from './components/OperatorsPalette';
import { SpecialCharactersPanel } from './components/SpecialCharactersPanel';
import {
  DocumentationPanel,
  type DocumentationTab,
} from './components/DocumentationPanel';
import { CloudFilesModal } from './components/CloudFilesModal';
import { ErrorPopup } from './components/ErrorPopup';
import type { MathLiveEditorHandle } from './components/MathLiveEditor';

let cellIdCounter = 0;
function createCellId(): string {
  cellIdCounter += 1;
  return `cell-${cellIdCounter}`;
}

const THEME_STORAGE_KEY = 'wolfram-cloud-studio-theme';
const CLOUD_FILES_STORAGE_KEY = 'wolfram-cloud-saved-files-v1';

const ALT_STYLE_SHORTCUTS: Record<string, CellStyleName> = {
  '1': 'Title',
  '2': 'Subtitle',
  '3': 'Chapter',
  '4': 'Subchapter',
  '5': 'Section',
  '6': 'Subsection',
  '7': 'Subsubsection',
  '8': 'Text',
  '9': 'Code',
};

const TEXT_STYLES = new Set<CellStyleName>([
  'Title',
  'Subtitle',
  'Chapter',
  'Subchapter',
  'Section',
  'Subsection',
  'Subsubsection',
  'Text',
  'Item',
  'Subitem',
]);

function getInitialTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light';
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Ignore restricted storage
  }
  return 'light';
}

function loadSavedFilesFromStorage(): SavedNotebookRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CLOUD_FILES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveSavedFilesToStorage(records: SavedNotebookRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CLOUD_FILES_STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Ignore quota/storage errors
  }
}

const INITIAL_FIBONACCI_PROGRAM = `fibList = {};
n = 1;
While[Fibonacci[n] < 1500,
  AppendTo[fibList, Fibonacci[n]];
  n++
];
primeFibs = Select[DeleteDuplicates[fibList], PrimeQ]
Length[primeFibs]`;

const INITIAL_CELL_SPECS: Array<{
  code: string;
  inputMode: 'code' | 'math';
}> = [
  { code: INITIAL_FIBONACCI_PROGRAM, inputMode: 'code' },
  { code: 'Integrate[Sin[x]^2, {x, 0, Pi}]', inputMode: 'math' },
  { code: 'Plot3D[Sin[Sqrt[x^2 + y^2]], {x, -5, 5}, {y, -5, 5}]', inputMode: 'code' },
];

function createEmptyCell(spec?: CellInsertSpec, initialCode = ''): NotebookCell {
  const cellType = spec?.cellType ?? 'code';
  const styleName: CellStyleName =
    spec?.styleName ?? (cellType === 'text' ? 'Text' : 'Input');
  const inputMode: 'code' | 'math' | undefined =
    cellType === 'code'
      ? (spec?.inputMode ??
        (initialCode.trim() && isVisualMathFriendly(initialCode) ? 'math' : 'code'))
      : undefined;

  return {
    id: createCellId(),
    cellType,
    styleName,
    inputMode,
    isFreeForm: spec?.isFreeForm ?? false,
    latex:
      cellType === 'code' && inputMode === 'math'
        ? initialCode.trim()
          ? wolframToLatex(initialCode)
          : ''
        : undefined,
    code: initialCode,
    executionNumber: null,
    output: null,
    outputs: [],
    printOutputs: [],
    suppressed: false,
    error: null,
    diagnostic: null,
  };
}

function buildInitialNotebook(kernel: WolframKernel): {
  cells: NotebookCell[];
  snapshot: KernelSnapshot;
} {
  kernel.reset();
  const cells: NotebookCell[] = INITIAL_CELL_SPECS.map(({ code, inputMode }) => {
    const res = kernel.evaluateCell(code);
    return {
      id: createCellId(),
      cellType: 'code',
      styleName: 'Input',
      inputMode,
      latex: inputMode === 'math' ? wolframToLatex(code) : undefined,
      code,
      executionNumber: res.executionNumber,
      output: res.value,
      outputs: res.outputs ?? [],
      printOutputs: res.printOutputs ?? [],
      suppressed: res.suppressed,
      error: res.error,
      diagnostic: res.diagnostic ?? null,
    };
  });
  return { cells, snapshot: kernel.getSnapshot() };
}

interface ActiveErrorBanner {
  cellId: string;
  diagnostic: CellErrorDiagnostic;
}

interface UndoDeleteState {
  previousCells: NotebookCell[];
  deletedCount: number;
}

export default function App() {
  const kernelRef = useRef<WolframKernel | null>(null);
  if (!kernelRef.current) {
    kernelRef.current = new WolframKernel();
  }
  const textareaMapRef = useRef<Map<string, HTMLTextAreaElement>>(new Map());
  const mathFieldMapRef = useRef<Map<string, MathLiveEditorHandle>>(new Map());
  const pendingMathInsertRef = useRef<{ cellId: string; latex: string } | null>(
    null
  );

  const [theme, setTheme] = useState<'light' | 'dark'>(getInitialTheme);
  const [initialState] = useState(() => buildInitialNotebook(kernelRef.current!));
  const [cells, setCells] = useState<NotebookCell[]>(initialState.cells);
  const cellsRef = useRef<NotebookCell[]>(cells);
  cellsRef.current = cells;

  // Undo / Redo stacks for structural cell history
  const [historyPast, setHistoryPast] = useState<NotebookCell[][]>([]);
  const [historyFuture, setHistoryFuture] = useState<NotebookCell[][]>([]);

  const [activeCellId, setActiveCellId] = useState<string>(
    initialState.cells[0]?.id ?? ''
  );
  const [selectedCellIds, setSelectedCellIds] = useState<Set<string>>(new Set());
  const [selectionAnchorId, setSelectionAnchorId] = useState<string | null>(null);
  const [focusCellId, setFocusCellId] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<KernelSnapshot>(initialState.snapshot);

  // Wolfram Cloud UI state
  const [notebookTitle, setNotebookTitle] = useState<string>('(unnamed)');
  const [headerCollapsed, setHeaderCollapsed] = useState(false);
  const [rightPanel, setRightPanel] = useState<RightPanelMode>('none');
  const [docTab, setDocTab] = useState<DocumentationTab>('pdf');
  const [docSymbol, setDocSymbol] = useState<string>('While');
  const [magnification, setMagnification] = useState<number>(100);
  const [activeModal, setActiveModal] = useState<CloudModalKind>(null);
  const [savedFiles, setSavedFiles] = useState<SavedNotebookRecord[]>(
    loadSavedFilesFromStorage
  );
  const [backupJson, setBackupJson] = useState<string>(() =>
    serializeNotebookToJson(initialState.cells, '(unnamed)')
  );

  const [kernelNotice, setKernelNotice] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<ActiveErrorBanner | null>(null);
  const [undoState, setUndoState] = useState<UndoDeleteState | null>(null);

  const hasRightSidebar = rightPanel !== 'none';

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  const showTransientNotice = useCallback((msg: string) => {
    setKernelNotice(msg);
  }, []);

  useEffect(() => {
    if (!kernelNotice) return;
    const timer = window.setTimeout(() => setKernelNotice(null), 2500);
    return () => window.clearTimeout(timer);
  }, [kernelNotice]);

  useEffect(() => {
    if (!undoState) return;
    const timer = window.setTimeout(() => setUndoState(null), 5000);
    return () => window.clearTimeout(timer);
  }, [undoState]);

  const pushHistory = useCallback((previous: NotebookCell[]) => {
    setHistoryPast((p) => [...p.slice(-24), previous]);
    setHistoryFuture([]);
  }, []);

  const syncSnapshot = useCallback(() => {
    if (kernelRef.current) {
      setSnapshot(kernelRef.current.getSnapshot());
    }
  }, []);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const handleRegisterTextarea = useCallback(
    (id: string, el: HTMLTextAreaElement | null) => {
      if (el) textareaMapRef.current.set(id, el);
      else textareaMapRef.current.delete(id);
    },
    []
  );

  const handleRegisterMathField = useCallback(
    (id: string, handle: MathLiveEditorHandle | null) => {
      if (handle) {
        mathFieldMapRef.current.set(id, handle);
        const pending = pendingMathInsertRef.current;
        if (pending && pending.cellId === id) {
          pendingMathInsertRef.current = null;
          window.requestAnimationFrame(() => {
            const liveHandle = mathFieldMapRef.current.get(id);
            liveHandle?.insertLatex(pending.latex);
          });
        }
      } else {
        mathFieldMapRef.current.delete(id);
      }
    },
    []
  );

  const handleOpenDocumentation = useCallback(
    (symbol?: string, tab?: DocumentationTab) => {
      if (symbol) {
        setDocSymbol(symbol);
      }
      setDocTab(tab ?? (symbol ? 'symbols' : 'pdf'));
      setRightPanel('documentation');
    },
    []
  );

  const handleActivateCell = useCallback((id: string) => {
    setActiveCellId(id);
    setSelectedCellIds(new Set());
  }, []);

  const handleUndo = useCallback(() => {
    setHistoryPast((past) => {
      if (past.length === 0) return past;
      const previous = past[past.length - 1];
      setHistoryFuture((f) => [cellsRef.current, ...f.slice(0, 24)]);
      setCells(previous);
      showTransientNotice('Undid last action');
      return past.slice(0, -1);
    });
  }, [showTransientNotice]);

  const handleRedo = useCallback(() => {
    setHistoryFuture((future) => {
      if (future.length === 0) return future;
      const next = future[0];
      setHistoryPast((p) => [...p.slice(-24), cellsRef.current]);
      setCells(next);
      showTransientNotice('Redid action');
      return future.slice(1);
    });
  }, [showTransientNotice]);

  const handleBracketSelect = useCallback(
    (id: string, event: MouseEvent<HTMLButtonElement>) => {
      setActiveCellId(id);
      const isCtrlOrCmd = event.ctrlKey || event.metaKey;
      const isShift = event.shiftKey;

      if (isShift && selectionAnchorId) {
        const anchorIdx = cellsRef.current.findIndex(
          (c) => c.id === selectionAnchorId
        );
        const targetIdx = cellsRef.current.findIndex((c) => c.id === id);
        if (anchorIdx !== -1 && targetIdx !== -1) {
          const [start, end] =
            anchorIdx <= targetIdx
              ? [anchorIdx, targetIdx]
              : [targetIdx, anchorIdx];
          const rangeSet = new Set<string>();
          for (let i = start; i <= end; i++) {
            rangeSet.add(cellsRef.current[i].id);
          }
          setSelectedCellIds(rangeSet);
          return;
        }
      }

      if (isCtrlOrCmd) {
        setSelectedCellIds((prev) => {
          const next = new Set(prev);
          if (next.has(id)) next.delete(id);
          else next.add(id);
          return next;
        });
        setSelectionAnchorId(id);
        return;
      }

      setSelectedCellIds(new Set([id]));
      setSelectionAnchorId(id);
    },
    [selectionAnchorId]
  );

  const deleteCellsByIds = useCallback(
    (idsToDelete: Set<string>) => {
      if (idsToDelete.size === 0) return;
      const prev = cellsRef.current;
      const actuallyDeleting = prev.filter((c) => idsToDelete.has(c.id));
      if (actuallyDeleting.length === 0) return;

      pushHistory(prev);
      let remaining = prev.filter((c) => !idsToDelete.has(c.id));
      if (remaining.length === 0) {
        remaining = [createEmptyCell()];
      }

      setUndoState({
        previousCells: prev,
        deletedCount: actuallyDeleting.length,
      });
      setCells(remaining);

      if (idsToDelete.has(activeCellId)) {
        const firstDeletedIdx = prev.findIndex((c) => idsToDelete.has(c.id));
        const fallback =
          remaining[Math.min(firstDeletedIdx, remaining.length - 1)] ??
          remaining[0];
        if (fallback) setActiveCellId(fallback.id);
      }

      setSelectedCellIds(new Set());
      setErrorBanner((cur) =>
        cur && idsToDelete.has(cur.cellId) ? null : cur
      );
    },
    [activeCellId, pushHistory]
  );

  const handleUndoDelete = useCallback(() => {
    if (!undoState) return;
    setCells(undoState.previousCells);
    setUndoState(null);
    setSelectedCellIds(new Set());
    showTransientNotice('Deleted cells restored');
  }, [undoState, showTransientNotice]);

  const handleChangeCode = useCallback((id: string, code: string) => {
    setCells((prev) => prev.map((c) => (c.id === id ? { ...c, code } : c)));
  }, []);

  const handleChangeLatex = useCallback((id: string, latex: string) => {
    const wolfram = latexToWolfram(latex);
    setCells((prev) =>
      prev.map((c) => (c.id === id ? { ...c, latex, code: wolfram } : c))
    );
  }, []);

  const handleApplyInlineFix = useCallback((id: string, fixedCode: string) => {
    setCells((prev) =>
      prev.map((c) => {
        if (c.id !== id) return c;
        const isMath = c.cellType !== 'text' && (c.inputMode ?? 'code') === 'math';
        return {
          ...c,
          code: fixedCode,
          latex: isMath ? wolframToLatex(fixedCode) : c.latex,
          error: null,
          diagnostic: null,
        };
      })
    );
    setErrorBanner((cur) => (cur?.cellId === id ? null : cur));
  }, []);

  const handleChangeInputMode = useCallback(
    (id: string, mode: 'math' | 'code') => {
      setCells((prev) =>
        prev.map((c) => {
          if (c.id !== id || c.cellType === 'text') return c;
          const currentMode: 'math' | 'code' = c.inputMode ?? 'code';
          if (currentMode === mode) return c;
          if (mode === 'code') {
            const translated =
              c.latex !== undefined && c.latex.trim() !== ''
                ? latexToWolfram(c.latex)
                : c.code;
            return { ...c, inputMode: 'code', code: translated || c.code };
          }
          return {
            ...c,
            inputMode: 'math',
            latex: wolframToLatex(c.code),
          };
        })
      );
      setActiveCellId(id);
      setFocusCellId(id);
    },
    []
  );

  const handleChangeCellType = useCallback(
    (id: string, cellType: 'code' | 'text', styleName?: CellStyleName) => {
      pushHistory(cellsRef.current);
      setCells((prev) =>
        prev.map((c) => {
          if (c.id !== id) return c;
          return {
            ...c,
            cellType,
            styleName: styleName ?? (cellType === 'text' ? 'Text' : 'Input'),
            inputMode: cellType === 'code' ? (c.inputMode ?? 'code') : undefined,
          };
        })
      );
    },
    [pushHistory]
  );

  const handleChangeCellStyle = useCallback(
    (styleName: CellStyleName) => {
      const targetId = activeCellId || cellsRef.current[0]?.id;
      if (!targetId) return;
      pushHistory(cellsRef.current);
      const isTextStyle = TEXT_STYLES.has(styleName);
      setCells((prev) =>
        prev.map((c) => {
          if (c.id !== targetId) return c;
          return {
            ...c,
            cellType: isTextStyle ? 'text' : 'code',
            styleName,
            inputMode: isTextStyle ? undefined : (c.inputMode ?? 'code'),
          };
        })
      );
    },
    [activeCellId, pushHistory]
  );

  const handleUpdateFormatting = useCallback(
    (patch: Partial<CellFormatting>) => {
      const targetId = activeCellId || cellsRef.current[0]?.id;
      if (!targetId) return;
      setCells((prev) =>
        prev.map((c) =>
          c.id === targetId
            ? { ...c, formatting: { ...(c.formatting ?? {}), ...patch } }
            : c
        )
      );
    },
    [activeCellId]
  );

  const handleClearCellFormatting = useCallback((id?: string) => {
    const targetId = id || activeCellId || cellsRef.current[0]?.id;
    if (!targetId) return;
    setCells((prev) =>
      prev.map((c) => (c.id === targetId ? { ...c, formatting: undefined } : c))
    );
  }, [activeCellId]);

  const handleInsertSpecialCharacter = useCallback(
    (item: SpecialCharItem) => {
      const currentCells = cellsRef.current;
      const targetId = activeCellId || currentCells[currentCells.length - 1]?.id;
      if (!targetId) return;

      const currentCell = currentCells.find((c) => c.id === targetId);
      const isMathMode =
        currentCell !== undefined &&
        currentCell.cellType !== 'text' &&
        (currentCell.inputMode ?? 'code') === 'math';

      if (isMathMode) {
        const mfHandle = mathFieldMapRef.current.get(targetId);
        if (mfHandle) {
          mfHandle.insertLatex(item.insertLatex);
          return;
        }
        const nextLatex = `${currentCell.latex ?? ''}${item.insertLatex}`;
        const nextCode = latexToWolfram(nextLatex);
        setCells((prev) =>
          prev.map((c) =>
            c.id === targetId ? { ...c, latex: nextLatex, code: nextCode } : c
          )
        );
        return;
      }

      const el = textareaMapRef.current.get(targetId);
      const currentCode = el ? el.value : (currentCell?.code ?? '');
      const selStart = el ? el.selectionStart : currentCode.length;
      const selEnd = el ? el.selectionEnd : currentCode.length;
      const inserted = item.insertCode;
      const nextCode =
        currentCode.slice(0, selStart) + inserted + currentCode.slice(selEnd);
      const nextCursor = selStart + (item.cursorOffset ?? inserted.length);

      setCells((prev) =>
        prev.map((c) => (c.id === targetId ? { ...c, code: nextCode } : c))
      );

      window.requestAnimationFrame(() => {
        const targetEl = textareaMapRef.current.get(targetId);
        if (targetEl) {
          targetEl.focus();
          targetEl.setSelectionRange(nextCursor, nextCursor);
        }
      });
    },
    [activeCellId]
  );

  const handleInsertMathStructure = useCallback(
    (payload: MathStructureInsertPayload) => {
      const currentCells = cellsRef.current;
      const targetId = activeCellId || currentCells[currentCells.length - 1]?.id;
      const currentCell = currentCells.find((c) => c.id === targetId);

      // If active cell is a text cell (or missing), create a new 2D Math cell below and insert into it
      if (!currentCell || currentCell.cellType === 'text') {
        const idx = currentCell
          ? currentCells.findIndex((c) => c.id === currentCell.id)
          : currentCells.length - 1;
        const newCell = createEmptyCell({
          cellType: 'code',
          styleName: 'Input',
          inputMode: 'math',
        });
        pendingMathInsertRef.current = { cellId: newCell.id, latex: payload.latex };
        pushHistory(currentCells);
        const next = [...currentCells];
        next.splice(idx + 1, 0, newCell);
        setCells(next);
        setActiveCellId(newCell.id);
        setSelectedCellIds(new Set());
        return;
      }

      // Already in 2D Math mode: insert directly at cursor and focus first placeholder box
      if ((currentCell.inputMode ?? 'code') === 'math') {
        const mfHandle = mathFieldMapRef.current.get(currentCell.id);
        if (mfHandle) {
          mfHandle.insertLatex(payload.latex);
          return;
        }
        pendingMathInsertRef.current = {
          cellId: currentCell.id,
          latex: payload.latex,
        };
        setFocusCellId(currentCell.id);
        return;
      }

      // Cell is currently in Code mode: auto-switch to 2D Math mode and insert at end with first box focused
      pendingMathInsertRef.current = {
        cellId: currentCell.id,
        latex: payload.latex,
      };
      setCells((prev) =>
        prev.map((c) => {
          if (c.id !== currentCell.id) return c;
          const baseLatex = c.code.trim() ? wolframToLatex(c.code) : '';
          return {
            ...c,
            inputMode: 'math',
            latex: baseLatex,
          };
        })
      );
      setActiveCellId(currentCell.id);
      showTransientNotice(`Switched cell to 2D Math · Inserted ${payload.name}`);
    },
    [activeCellId, pushHistory, showTransientNotice]
  );

  const handleInsertOperator = useCallback(
    (item: OperatorSymbolItem) => {
      const currentCells = cellsRef.current;
      const targetId = activeCellId || currentCells[currentCells.length - 1]?.id;
      const currentCell = currentCells.find((c) => c.id === targetId);

      // If active cell is a text cell or missing, create a new cell below
      if (!currentCell || currentCell.cellType === 'text') {
        const idx = currentCell
          ? currentCells.findIndex((c) => c.id === currentCell.id)
          : currentCells.length - 1;
        const preferCode = Boolean(item.isCodeOp);
        const newCell: NotebookCell = {
          ...createEmptyCell({
            cellType: 'code',
            styleName: 'Input',
            inputMode: preferCode ? 'code' : 'math',
          }),
          code: preferCode ? item.insertCode : latexToWolfram(item.insertLatex),
          latex: preferCode ? '' : item.insertLatex,
        };
        pushHistory(currentCells);
        const next = [...currentCells];
        next.splice(idx + 1, 0, newCell);
        setCells(next);
        setActiveCellId(newCell.id);
        setFocusCellId(newCell.id);
        setSelectedCellIds(new Set());
        return;
      }

      if ((currentCell.inputMode ?? 'code') === 'math') {
        const mfHandle = mathFieldMapRef.current.get(currentCell.id);
        if (mfHandle) {
          mfHandle.insertLatex(item.insertLatex);
          return;
        }
        const nextLatex = `${currentCell.latex ?? ''}${item.insertLatex}`;
        const nextCode = latexToWolfram(nextLatex);
        setCells((prev) =>
          prev.map((c) =>
            c.id === currentCell.id ? { ...c, latex: nextLatex, code: nextCode } : c
          )
        );
        return;
      }

      const el = textareaMapRef.current.get(currentCell.id);
      const currentCode = el ? el.value : (currentCell.code ?? '');
      const selStart = el ? el.selectionStart : currentCode.length;
      const selEnd = el ? el.selectionEnd : currentCode.length;
      const inserted = item.insertCode;
      const nextCode =
        currentCode.slice(0, selStart) + inserted + currentCode.slice(selEnd);
      const nextCursor = selStart + (item.cursorOffset ?? inserted.length);

      setCells((prev) =>
        prev.map((c) => (c.id === currentCell.id ? { ...c, code: nextCode } : c))
      );

      window.requestAnimationFrame(() => {
        const targetEl = textareaMapRef.current.get(currentCell.id);
        if (targetEl) {
          targetEl.focus();
          targetEl.setSelectionRange(nextCursor, nextCursor);
        }
      });
    },
    [activeCellId, pushHistory]
  );

  const handleEvaluateCell = useCallback(
    (id: string, advanceBelow: boolean, overrideCode?: string) => {
      const kernel = kernelRef.current;
      if (!kernel) return;

      const prev = cellsRef.current;
      const idx = prev.findIndex((c) => c.id === id);
      if (idx === -1) return;

      const target = prev[idx];
      if (target.cellType === 'text') return;

      const sourceCode = overrideCode !== undefined ? overrideCode : target.code;
      const trimmed = sourceCode.trim();
      const nextCells = [...prev];

      let latestError: ActiveErrorBanner | null = null;
      let clearedErrorForId = false;

      const nextLatexForOverride =
        overrideCode !== undefined && (target.inputMode ?? 'code') === 'math'
          ? wolframToLatex(overrideCode)
          : target.latex;

      const hasEmptyBoxes =
        overrideCode === undefined &&
        (target.inputMode ?? 'code') === 'math' &&
        hasUnfilledPlaceholder(target.latex ?? '');

      if (hasEmptyBoxes) {
        const emptyBoxMsg = 'Please fill all empty boxes before evaluating.';
        const diag: CellErrorDiagnostic = {
          title: 'Unfilled Placeholder Box',
          message: emptyBoxMsg,
          line: 1,
          col: 1,
          length: 1,
          lineText: target.code || target.latex || '',
          suggestion:
            'Click each dashed box (or press Tab) and enter a value before pressing Shift+Enter.',
        };
        nextCells[idx] = {
          ...target,
          output: null,
          outputs: [],
          printOutputs: [],
          suppressed: false,
          error: emptyBoxMsg,
          diagnostic: diag,
          isCollapsed: false,
        };
        latestError = { cellId: id, diagnostic: diag };
      } else if (!trimmed) {
        nextCells[idx] = {
          ...target,
          code: sourceCode,
          latex: nextLatexForOverride,
          output: null,
          outputs: [],
          printOutputs: [],
          error: null,
          diagnostic: null,
          suppressed: true,
        };
        clearedErrorForId = true;
      } else {
        const result = kernel.evaluateCell(sourceCode);
        nextCells[idx] = {
          ...target,
          code: sourceCode,
          latex: nextLatexForOverride,
          executionNumber: result.executionNumber,
          output: result.value,
          outputs: result.outputs ?? [],
          printOutputs: result.printOutputs ?? [],
          suppressed: result.suppressed,
          error: result.error,
          diagnostic: result.diagnostic ?? null,
          isCollapsed: false,
        };
        if (result.error && result.diagnostic) {
          latestError = { cellId: id, diagnostic: result.diagnostic };
        } else {
          clearedErrorForId = true;
        }
      }

      let nextActiveId: string | null = null;
      if (advanceBelow && !latestError) {
        const below = nextCells[idx + 1];
        if (
          below &&
          below.cellType !== 'text' &&
          below.code.trim() === '' &&
          below.executionNumber === null
        ) {
          nextActiveId = below.id;
        } else {
          const newCell = createEmptyCell({
            cellType: 'code',
            styleName: 'Input',
            inputMode: 'code',
          });
          nextCells.splice(idx + 1, 0, newCell);
          nextActiveId = newCell.id;
        }
      }

      setCells(nextCells);
      if (nextActiveId) {
        setActiveCellId(nextActiveId);
        setFocusCellId(nextActiveId);
      }

      if (latestError) setErrorBanner(latestError);
      else if (clearedErrorForId) {
        setErrorBanner((cur) => (cur?.cellId === id ? null : cur));
      }

      syncSnapshot();
    },
    [syncSnapshot]
  );

  const handleApplyErrorFix = useCallback(() => {
    if (!errorBanner?.diagnostic.fixedCode) return;
    const { cellId, diagnostic } = errorBanner;
    handleEvaluateCell(cellId, false, diagnostic.fixedCode);
  }, [errorBanner, handleEvaluateCell]);

  const handleRunAll = useCallback(() => {
    const kernel = kernelRef.current;
    if (!kernel) return;
    kernel.reset();
    let firstError: ActiveErrorBanner | null = null;
    const evaluated = cellsRef.current.map((cell) => {
      if (cell.cellType === 'text') return cell;
      if (
        (cell.inputMode ?? 'code') === 'math' &&
        hasUnfilledPlaceholder(cell.latex ?? '')
      ) {
        const emptyBoxMsg = 'Please fill all empty boxes before evaluating.';
        const diag: CellErrorDiagnostic = {
          title: 'Unfilled Placeholder Box',
          message: emptyBoxMsg,
          line: 1,
          col: 1,
          length: 1,
          lineText: cell.code || cell.latex || '',
          suggestion:
            'Click each dashed box (or press Tab) and enter a value before pressing Shift+Enter.',
        };
        if (!firstError) firstError = { cellId: cell.id, diagnostic: diag };
        return {
          ...cell,
          output: null,
          outputs: [],
          printOutputs: [],
          suppressed: false,
          error: emptyBoxMsg,
          diagnostic: diag,
        };
      }
      const trimmed = cell.code.trim();
      if (!trimmed) {
        return {
          ...cell,
          executionNumber: null,
          output: null,
          outputs: [],
          printOutputs: [],
          suppressed: false,
          error: null,
          diagnostic: null,
        };
      }
      const res = kernel.evaluateCell(cell.code);
      if (!firstError && res.error && res.diagnostic) {
        firstError = { cellId: cell.id, diagnostic: res.diagnostic };
      }
      return {
        ...cell,
        executionNumber: res.executionNumber,
        output: res.value,
        outputs: res.outputs ?? [],
        printOutputs: res.printOutputs ?? [],
        suppressed: res.suppressed,
        error: res.error,
        diagnostic: res.diagnostic ?? null,
      };
    });
    setCells(evaluated);
    setErrorBanner(firstError);
    syncSnapshot();
    showTransientNotice('Evaluated all cells');
  }, [syncSnapshot, showTransientNotice]);

  const handleDeleteAllOutput = useCallback(() => {
    pushHistory(cellsRef.current);
    setCells((prev) =>
      prev.map((c) => ({
        ...c,
        executionNumber: null,
        output: null,
        outputs: [],
        printOutputs: [],
        error: null,
        diagnostic: null,
      }))
    );
    setErrorBanner(null);
    showTransientNotice('Deleted all outputs');
  }, [pushHistory, showTransientNotice]);

  const handleRestartSession = useCallback(() => {
    const kernel = kernelRef.current;
    if (!kernel) return;
    kernel.reset();
    setCells((prev) =>
      prev.map((c) => ({
        ...c,
        executionNumber: null,
        output: null,
        outputs: [],
        printOutputs: [],
        suppressed: false,
        error: null,
        diagnostic: null,
      }))
    );
    setErrorBanner(null);
    syncSnapshot();
    showTransientNotice('Kernel session restarted');
  }, [syncSnapshot, showTransientNotice]);

  const handleInsertCellAt = useCallback(
    (insertIndex: number, spec: CellInsertSpec, initialCode = '') => {
      const prev = cellsRef.current;
      pushHistory(prev);
      const newCell = createEmptyCell(spec, initialCode);
      const next = [...prev];
      const clamped = Math.max(0, Math.min(insertIndex, next.length));
      next.splice(clamped, 0, newCell);
      setCells(next);
      setSelectedCellIds(new Set());
      setActiveCellId(newCell.id);
      setFocusCellId(newCell.id);
    },
    [pushHistory]
  );

  const handleAddBelow = useCallback(
    (id: string) => {
      const idx = cellsRef.current.findIndex((c) => c.id === id);
      handleInsertCellAt(idx === -1 ? cellsRef.current.length : idx + 1, {
        cellType: 'code',
        styleName: 'Input',
        inputMode: 'code',
      });
    },
    [handleInsertCellAt]
  );

  const handleInsertAndRunCode = useCallback(
    (code: string) => {
      const kernel = kernelRef.current;
      if (!kernel) return;
      const prev = cellsRef.current;
      pushHistory(prev);
      const res = kernel.evaluateCell(code);
      const newCell: NotebookCell = {
        id: createCellId(),
        cellType: 'code',
        styleName: 'Input',
        inputMode: 'code',
        code,
        executionNumber: res.executionNumber,
        output: res.value,
        outputs: res.outputs ?? [],
        printOutputs: res.printOutputs ?? [],
        suppressed: res.suppressed,
        error: res.error,
        diagnostic: res.diagnostic ?? null,
      };
      setCells([...prev, newCell]);
      setActiveCellId(newCell.id);
      syncSnapshot();
      showTransientNotice('Inserted & evaluated example');
    },
    [pushHistory, syncSnapshot, showTransientNotice]
  );

  const handleDuplicateCell = useCallback(
    (id: string) => {
      const prev = cellsRef.current;
      const idx = prev.findIndex((c) => c.id === id);
      if (idx === -1) return;
      pushHistory(prev);
      const source = prev[idx];
      const cloned: NotebookCell = {
        ...source,
        id: createCellId(),
        executionNumber: null,
        output: null,
        outputs: [],
        printOutputs: [],
        error: null,
        diagnostic: null,
      };
      const next = [...prev];
      next.splice(idx + 1, 0, cloned);
      setCells(next);
      setActiveCellId(cloned.id);
      setFocusCellId(cloned.id);
    },
    [pushHistory]
  );

  const handleDivideCell = useCallback(
    (id: string) => {
      const prev = cellsRef.current;
      const idx = prev.findIndex((c) => c.id === id);
      if (idx === -1) return;
      const target = prev[idx];
      const lines = target.code.split('\n');
      if (lines.length < 2) {
        handleAddBelow(id);
        return;
      }
      pushHistory(prev);
      const splitIdx = Math.ceil(lines.length / 2);
      const firstPart = lines.slice(0, splitIdx).join('\n');
      const secondPart = lines.slice(splitIdx).join('\n');
      const secondCell = createEmptyCell(
        {
          cellType: target.cellType ?? 'code',
          styleName: target.styleName,
          inputMode: target.inputMode ?? 'code',
        },
        secondPart
      );
      const next = [...prev];
      next[idx] = { ...target, code: firstPart };
      next.splice(idx + 1, 0, secondCell);
      setCells(next);
      setActiveCellId(secondCell.id);
      showTransientNotice('Divided cell');
    },
    [pushHistory, handleAddBelow, showTransientNotice]
  );

  const handleMergeWithBelow = useCallback(
    (id: string) => {
      const prev = cellsRef.current;
      const idx = prev.findIndex((c) => c.id === id);
      if (idx === -1 || idx >= prev.length - 1) return;
      pushHistory(prev);
      const current = prev[idx];
      const below = prev[idx + 1];
      const mergedCode = [current.code, below.code].filter(Boolean).join('\n');
      const next = [...prev];
      next[idx] = {
        ...current,
        code: mergedCode,
        latex:
          current.inputMode === 'math'
            ? wolframToLatex(mergedCode)
            : current.latex,
      };
      next.splice(idx + 1, 1);
      setCells(next);
      showTransientNotice('Merged cells');
    },
    [pushHistory, showTransientNotice]
  );

  const handleMoveCell = useCallback(
    (id: string, direction: 'up' | 'down') => {
      const prev = cellsRef.current;
      const idx = prev.findIndex((c) => c.id === id);
      if (idx === -1) return;
      const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= prev.length) return;
      pushHistory(prev);
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(targetIdx, 0, moved);
      setCells(next);
    },
    [pushHistory]
  );

  const handleInsertInputFromAbove = useCallback(() => {
    const prev = cellsRef.current;
    const idx = prev.findIndex((c) => c.id === activeCellId);
    if (idx <= 0) return;
    const above = prev[idx - 1];
    if (!above) return;
    setCells((curr) =>
      curr.map((c) =>
        c.id === activeCellId
          ? {
              ...c,
              code: c.code ? `${c.code}\n${above.code}` : above.code,
            }
          : c
      )
    );
    showTransientNotice('Inserted input from above');
  }, [activeCellId, showTransientNotice]);

  const handleInsertOutputFromAbove = useCallback(() => {
    const prev = cellsRef.current;
    const idx = prev.findIndex((c) => c.id === activeCellId);
    if (idx <= 0) return;
    const above = prev[idx - 1];
    const aboveOut =
      above?.outputs?.[above.outputs.length - 1]?.value.wolfram ??
      above?.output?.wolfram;
    if (!aboveOut) {
      showTransientNotice('No evaluated output in cell above');
      return;
    }
    setCells((curr) =>
      curr.map((c) =>
        c.id === activeCellId
          ? { ...c, code: c.code ? `${c.code}${aboveOut}` : aboveOut }
          : c
      )
    );
    showTransientNotice('Inserted output from above');
  }, [activeCellId, showTransientNotice]);

  const handleNewNotebook = useCallback(
    (preset: 'notebook' | 'chat' | 'alpha' | 'package' | 'text' = 'notebook') => {
      const kernel = kernelRef.current;
      if (kernel) kernel.reset();
      pushHistory(cellsRef.current);
      const firstCell =
        preset === 'text'
          ? createEmptyCell({ cellType: 'text', styleName: 'Text' })
          : preset === 'alpha'
            ? createEmptyCell({
                cellType: 'code',
                styleName: 'Input',
                inputMode: 'code',
                isFreeForm: true,
              })
            : createEmptyCell({
                cellType: 'code',
                styleName: 'Input',
                inputMode: 'code',
              });
      setCells([firstCell]);
      setActiveCellId(firstCell.id);
      setFocusCellId(firstCell.id);
      setNotebookTitle(
        preset === 'package'
          ? 'UntitledPackage.wl'
          : preset === 'chat'
            ? 'Chat Notebook'
            : '(unnamed)'
      );
      setErrorBanner(null);
      syncSnapshot();
      showTransientNotice('Created new notebook');
    },
    [pushHistory, syncSnapshot, showTransientNotice]
  );

  const loadNotebookFromJsonString = useCallback(
    (rawJson: string, noticeLabel?: string) => {
      const parsed = parseNotebookJson(rawJson);
      if (!parsed.ok) {
        showTransientNotice(parsed.error);
        return;
      }
      const kernel = kernelRef.current;
      if (!kernel) return;
      kernel.reset();
      pushHistory(cellsRef.current);

      let firstError: ActiveErrorBanner | null = null;
      const loadedCells: NotebookCell[] = parsed.cells.map((item) => {
        const id = createCellId();
        if (item.cellType === 'text') {
          return {
            id,
            cellType: 'text',
            styleName: 'Text',
            code: item.code,
            executionNumber: null,
            output: null,
            outputs: [],
            printOutputs: [],
            suppressed: false,
            error: null,
            diagnostic: null,
          };
        }
        const trimmed = item.code.trim();
        const resolvedMode: 'math' | 'code' = item.inputMode ?? 'code';
        const resolvedLatex =
          resolvedMode === 'math'
            ? (item.latex ?? (trimmed ? wolframToLatex(item.code) : ''))
            : item.latex;
        if (!trimmed) {
          return {
            id,
            cellType: 'code',
            styleName: 'Input',
            inputMode: resolvedMode,
            latex: resolvedLatex,
            code: item.code,
            executionNumber: null,
            output: null,
            outputs: [],
            printOutputs: [],
            suppressed: false,
            error: null,
            diagnostic: null,
          };
        }
        const res = kernel.evaluateCell(item.code);
        if (!firstError && res.error && res.diagnostic) {
          firstError = { cellId: id, diagnostic: res.diagnostic };
        }
        return {
          id,
          cellType: 'code',
          styleName: 'Input',
          inputMode: resolvedMode,
          latex: resolvedLatex,
          code: item.code,
          executionNumber: res.executionNumber,
          output: res.value,
          outputs: res.outputs ?? [],
          printOutputs: res.printOutputs ?? [],
          suppressed: res.suppressed,
          error: res.error,
          diagnostic: res.diagnostic ?? null,
        };
      });

      setNotebookTitle(parsed.title || '(unnamed)');
      setCells(loadedCells);
      setSelectedCellIds(new Set());
      setErrorBanner(firstError);
      if (loadedCells[0]) setActiveCellId(loadedCells[0].id);
      syncSnapshot();
      showTransientNotice(noticeLabel ?? `Opened ${parsed.title}`);
    },
    [pushHistory, syncSnapshot, showTransientNotice]
  );

  const handleSaveCurrentToCloud = useCallback(() => {
    const json = serializeNotebookToJson(cellsRef.current, notebookTitle);
    setBackupJson(json);
    const rec: SavedNotebookRecord = {
      id: `cloud-${Date.now()}`,
      title: notebookTitle,
      updatedAt: Date.now(),
      cellCount: cellsRef.current.length,
      json,
    };
    setSavedFiles((prev) => {
      const filtered = prev.filter((f) => f.title !== notebookTitle);
      const next = [rec, ...filtered].slice(0, 20);
      saveSavedFilesToStorage(next);
      return next;
    });
    showTransientNotice(`Saved "${notebookTitle}" to Cloud Files`);
  }, [notebookTitle, showTransientNotice]);

  const handleDownloadNotebook = useCallback(() => {
    try {
      const json = serializeNotebookToJson(cellsRef.current, notebookTitle);
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const safeName =
        notebookTitle.replace(/[^a-zA-Z0-9._-]/g, '_') || 'wolfram-notebook';
      const filename = safeName.endsWith('.json')
        ? safeName
        : `${safeName}.nb.json`;
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      showTransientNotice(`Downloaded ${filename}`);
    } catch {
      showTransientNotice('Unable to download notebook');
    }
  }, [notebookTitle, showTransientNotice]);

  const handleUploadNotebookFile = useCallback(
    (file: File) => {
      const reader = new FileReader();
      reader.onload = () => {
        const raw = typeof reader.result === 'string' ? reader.result : '';
        loadNotebookFromJsonString(raw, `Loaded ${file.name}`);
      };
      reader.readAsText(file);
    },
    [loadNotebookFromJsonString]
  );

  // Global keyboard shortcuts (Bracket Delete, Alt+1..9 styles, Ctrl+L, Ctrl+4, Ctrl+=, Ctrl+Z)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inEditable =
        target !== null &&
        (target.tagName === 'TEXTAREA' ||
          target.tagName === 'INPUT' ||
          target.tagName === 'MATH-FIELD' ||
          target.isContentEditable);

      // Bracket Delete/Backspace when cells selected via brackets
      if (selectedCellIds.size > 0 && !inEditable) {
        if (e.key === 'Delete' || e.key === 'Backspace') {
          e.preventDefault();
          deleteCellsByIds(selectedCellIds);
          return;
        }
        if (e.key === 'Escape') {
          setSelectedCellIds(new Set());
          return;
        }
      }

      // Alt + 1..9 Cell Style shortcuts
      if (e.altKey && !e.ctrlKey && !e.metaKey && ALT_STYLE_SHORTCUTS[e.key]) {
        e.preventDefault();
        handleChangeCellStyle(ALT_STYLE_SHORTCUTS[e.key]);
        return;
      }

      // Ctrl/Cmd shortcuts
      if (e.ctrlKey || e.metaKey) {
        if (!inEditable && e.key.toLowerCase() === 'z') {
          e.preventDefault();
          if (e.shiftKey) handleRedo();
          else handleUndo();
          return;
        }
        if (e.key.toLowerCase() === 'l') {
          e.preventDefault();
          if (e.shiftKey) handleInsertOutputFromAbove();
          else handleInsertInputFromAbove();
          return;
        }
        if (e.key === '4') {
          e.preventDefault();
          const cur = cellsRef.current.find((c) => c.id === activeCellId);
          if (cur && cur.cellType !== 'text') {
            handleChangeInputMode(
              cur.id,
              (cur.inputMode ?? 'code') === 'math' ? 'code' : 'math'
            );
          }
          return;
        }
        if (e.key === '=') {
          e.preventDefault();
          setCells((prev) =>
            prev.map((c) =>
              c.id === activeCellId ? { ...c, isFreeForm: !c.isFreeForm } : c
            )
          );
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    selectedCellIds,
    activeCellId,
    deleteCellsByIds,
    handleChangeCellStyle,
    handleUndo,
    handleRedo,
    handleInsertInputFromAbove,
    handleInsertOutputFromAbove,
    handleChangeInputMode,
  ]);

  const userSymbols = useMemo(
    () => snapshot.symbols.map((s) => s.name),
    [snapshot.symbols]
  );

  const activeCell = cells.find((c) => c.id === activeCellId);
  const errorBannerIndex = errorBanner
    ? cells.findIndex((c) => c.id === errorBanner.cellId)
    : -1;
  const evaluatedCount = cells.filter((c) => c.executionNumber !== null).length;

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)] transition-colors duration-150">
      {/* Authentic Two-Tier Wolfram Cloud Header & Document Sub-Toolbar */}
      <WolframCloudHeader
        notebookTitle={notebookTitle}
        onChangeTitle={setNotebookTitle}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        headerCollapsed={headerCollapsed}
        onToggleHeaderCollapsed={() => setHeaderCollapsed((v) => !v)}
        rightPanel={rightPanel}
        onToggleRightPanel={setRightPanel}
        magnification={magnification}
        onChangeMagnification={setMagnification}
        recentFiles={savedFiles}
        canUndo={historyPast.length > 0}
        canRedo={historyFuture.length > 0}
        onNewNotebook={handleNewNotebook}
        onOpenRecentFile={(rec) =>
          loadNotebookFromJsonString(rec.json, `Opened ${rec.title}`)
        }
        onOpenModal={setActiveModal}
        onDuplicateNotebook={() => {
          setNotebookTitle(`${notebookTitle} (Copy)`);
          handleSaveCurrentToCloud();
        }}
        onDownloadNotebook={handleDownloadNotebook}
        onUploadNotebookFile={handleUploadNotebookFile}
        onRevertToBackup={() =>
          loadNotebookFromJsonString(backupJson, 'Reverted to backup')
        }
        onMoveToTrash={() => {
          handleNewNotebook('notebook');
          showTransientNotice('Notebook moved to Trash');
        }}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onEditAction={(action) => {
          const cur = cellsRef.current.find((c) => c.id === activeCellId);
          if (!cur) return;
          if (action === 'copy') {
            navigator.clipboard?.writeText(cur.code).catch(() => {});
            showTransientNotice('Copied cell content');
          } else if (action === 'cut') {
            navigator.clipboard?.writeText(cur.code).catch(() => {});
            handleChangeCode(cur.id, '');
            showTransientNotice('Cut cell content');
          } else if (action === 'paste') {
            navigator.clipboard
              ?.readText()
              .then((txt) => {
                if (txt) handleChangeCode(cur.id, cur.code + txt);
              })
              .catch(() =>
                showTransientNotice('Use Ctrl+V to paste directly into cell')
              );
          }
        }}
        onInsertInputFromAbove={handleInsertInputFromAbove}
        onInsertOutputFromAbove={handleInsertOutputFromAbove}
        onInsertFreeForm={() => {
          const idx = cellsRef.current.findIndex((c) => c.id === activeCellId);
          handleInsertCellAt(idx === -1 ? cellsRef.current.length : idx + 1, {
            cellType: 'code',
            styleName: 'Input',
            inputMode: 'code',
            isFreeForm: true,
          });
        }}
        onInsertTexMath={() => {
          if (activeCell && activeCell.cellType !== 'text') {
            handleChangeInputMode(activeCell.id, 'math');
          } else {
            handleInsertCellAt(cellsRef.current.length, {
              cellType: 'code',
              styleName: 'Input',
              inputMode: 'math',
            });
          }
        }}
        onInsertInputForm={() => {
          const idx = cellsRef.current.findIndex((c) => c.id === activeCellId);
          handleInsertCellAt(idx === -1 ? cellsRef.current.length : idx + 1, {
            cellType: 'code',
            styleName: 'Input',
            inputMode: 'code',
          });
        }}
        onEvaluateActiveCell={() => {
          if (activeCellId) handleEvaluateCell(activeCellId, false);
        }}
        onEvaluateAllCells={handleRunAll}
        onEvaluateInPlace={() => {
          if (activeCellId) handleEvaluateCell(activeCellId, false);
        }}
        onAbortEvaluation={() => showTransientNotice('Evaluation idle')}
        onDeleteAllOutput={handleDeleteAllOutput}
        onRestartSession={handleRestartSession}
        onOpenAllSubgroups={() =>
          setCells((prev) => prev.map((c) => ({ ...c, isCollapsed: false })))
        }
        onCloseAllSubgroups={() =>
          setCells((prev) => prev.map((c) => ({ ...c, isCollapsed: true })))
        }
        onOpenDocumentation={handleOpenDocumentation}
        onShowNotice={showTransientNotice}
      />

      {/* Workspace Body: Pure-White Notebook Canvas + Right Inspector Panels */}
      <div className="flex-1 flex flex-col lg:flex-row w-full min-h-0">
        {/* Main Pure-White Wolfram Cloud Notebook Canvas */}
        <main
          className={`flex-1 min-w-0 overflow-x-auto bg-[var(--bg-canvas)] ${
            errorBanner ? 'pb-56' : 'pb-24'
          }`}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setSelectedCellIds(new Set());
            }
          }}
        >
          {/* Live-Zoomed Notebook Document Container */}
          <div
            data-testid="notebook-zoom-canvas"
            data-magnification={magnification}
            style={{ zoom: magnification / 100 }}
            className="max-w-[1040px] mx-auto px-3 sm:px-8 pt-6 pb-16"
          >
            {/* Top Insertion Line */}
            <CellInsertionLine
              insertIndex={0}
              onInsertCell={handleInsertCellAt}
            />

            {/* Cells + Inter-Cell Insertion Lines */}
            <div className="space-y-1.5" data-testid="notebook-cells">
              {cells.map((cell, index) => (
                <div key={cell.id}>
                  <ErrorBoundary
                    scope="cell"
                    cellIndex={index}
                    resetKey={`${cell.id}-${cell.executionNumber}-${cell.code}`}
                  >
                    <NotebookCellRow
                      cell={cell}
                      index={index}
                      totalCells={cells.length}
                      theme={theme}
                      userSymbols={userSymbols}
                      isActive={cell.id === activeCellId}
                      isSelected={selectedCellIds.has(cell.id)}
                      selectedCount={selectedCellIds.size}
                      shouldFocus={cell.id === focusCellId}
                      onFocusHandled={() => setFocusCellId(null)}
                      onActivate={handleActivateCell}
                      onBracketSelect={handleBracketSelect}
                      onChangeCode={handleChangeCode}
                      onChangeLatex={handleChangeLatex}
                      onChangeInputMode={handleChangeInputMode}
                      onChangeCellType={handleChangeCellType}
                      onApplyInlineFix={handleApplyInlineFix}
                      onEvaluate={handleEvaluateCell}
                      onAddBelow={handleAddBelow}
                      onDuplicate={handleDuplicateCell}
                      onDelete={(id) => deleteCellsByIds(new Set([id]))}
                      onDeleteSelectedOrCell={(id) => {
                        if (selectedCellIds.has(id) && selectedCellIds.size > 0) {
                          deleteCellsByIds(selectedCellIds);
                        } else {
                          deleteCellsByIds(new Set([id]));
                        }
                      }}
                      onMove={handleMoveCell}
                      onDivideCell={handleDivideCell}
                      onMergeWithBelow={handleMergeWithBelow}
                      onToggleCollapse={(id) =>
                        setCells((prev) =>
                          prev.map((c) =>
                            c.id === id
                              ? { ...c, isCollapsed: !c.isCollapsed }
                              : c
                          )
                        )
                      }
                      onToggleInitialization={(id) =>
                        setCells((prev) =>
                          prev.map((c) =>
                            c.id === id
                              ? {
                                  ...c,
                                  isInitialization: !c.isInitialization,
                                }
                              : c
                          )
                        )
                      }
                      onClearCellFormatting={handleClearCellFormatting}
                      onOpenFormatting={(id) => {
                        setActiveCellId(id);
                        setRightPanel('formatting');
                      }}
                      onOpenDocs={handleOpenDocumentation}
                      onNavigateCell={(curIdx, dir) => {
                        const targetIdx = dir === 'prev' ? curIdx - 1 : curIdx + 1;
                        if (targetIdx < 0 || targetIdx >= cells.length) return;
                        setActiveCellId(cells[targetIdx].id);
                        setFocusCellId(cells[targetIdx].id);
                      }}
                      onRegisterTextarea={handleRegisterTextarea}
                      onRegisterMathField={handleRegisterMathField}
                    />
                  </ErrorBoundary>

                  <CellInsertionLine
                    insertIndex={index + 1}
                    alwaysVisible={index === cells.length - 1}
                    onInsertCell={handleInsertCellAt}
                  />
                </div>
              ))}
            </div>
          </div>
        </main>

        {/* Authentic Right-Side Inspector Panels */}
        <FormattingPanel
          isOpen={rightPanel === 'formatting'}
          activeCell={activeCell}
          onClose={() => setRightPanel('none')}
          onChangeStyle={handleChangeCellStyle}
          onUpdateFormatting={handleUpdateFormatting}
          onClearFormatting={() => handleClearCellFormatting()}
        />

        <MathStructuresPanel
          isOpen={rightPanel === 'structures'}
          activeInputMode={
            activeCell && activeCell.cellType !== 'text'
              ? (activeCell.inputMode ?? 'code')
              : 'math'
          }
          onClose={() => setRightPanel('none')}
          onInsertStructure={handleInsertMathStructure}
        />

        <OperatorsPalette
          isOpen={rightPanel === 'operators'}
          activeInputMode={
            activeCell && activeCell.cellType !== 'text'
              ? (activeCell.inputMode ?? 'code')
              : 'code'
          }
          onClose={() => setRightPanel('none')}
          onInsertOperator={handleInsertOperator}
        />

        <SpecialCharactersPanel
          isOpen={rightPanel === 'characters'}
          onClose={() => setRightPanel('none')}
          onInsertCharacter={handleInsertSpecialCharacter}
        />

        <DocumentationPanel
          isOpen={rightPanel === 'documentation'}
          activeTab={docTab}
          onChangeTab={setDocTab}
          symbolName={docSymbol}
          onSelectSymbol={(sym) => {
            setDocSymbol(sym);
            setDocTab('symbols');
          }}
          onClose={() => setRightPanel('none')}
          onInsertAndRunExample={handleInsertAndRunCode}
        />
      </div>

      {/* Cloud Files / Info / Share / Publish / Upgrade / Intro / Insert Modals */}
      <CloudFilesModal
        modal={activeModal}
        onClose={() => setActiveModal(null)}
        notebookTitle={notebookTitle}
        cellCount={cells.length}
        evaluatedCount={evaluatedCount}
        symbolCount={snapshot.symbols.length}
        magnification={magnification}
        savedFiles={savedFiles}
        onSaveCurrentToCloud={handleSaveCurrentToCloud}
        onOpenSavedFile={(rec) =>
          loadNotebookFromJsonString(rec.json, `Opened ${rec.title}`)
        }
        onDeleteSavedFile={(id) => {
          setSavedFiles((prev) => {
            const next = prev.filter((r) => r.id !== id);
            saveSavedFilesToStorage(next);
            return next;
          });
        }}
        onInsertAndRunCode={handleInsertAndRunCode}
        onInsertImageCell={(url, caption) => {
          const prev = cellsRef.current;
          pushHistory(prev);
          const imgCell: NotebookCell = {
            ...createEmptyCell({ cellType: 'text', styleName: 'Text' }, caption),
            imageUrl: url,
          };
          setCells([...prev, imgCell]);
          setActiveCellId(imgCell.id);
          showTransientNotice('Inserted image cell');
        }}
        onInsertHyperlink={(label, url) => {
          const idx = cellsRef.current.findIndex((c) => c.id === activeCellId);
          handleInsertCellAt(
            idx === -1 ? cellsRef.current.length : idx + 1,
            { cellType: 'text', styleName: 'Text' },
            `${label}: ${url}`
          );
          showTransientNotice('Inserted hyperlink');
        }}
      />

      {/* Non-blocking Smart Bottom Error Popup */}
      {errorBanner && errorBannerIndex !== -1 && (
        <ErrorPopup
          cellIndex={errorBannerIndex}
          diagnostic={errorBanner.diagnostic}
          onApplyFix={
            errorBanner.diagnostic.fixedCode ? handleApplyErrorFix : undefined
          }
          onDismiss={() => setErrorBanner(null)}
          onJumpToCell={() => {
            setActiveCellId(errorBanner.cellId);
            setFocusCellId(errorBanner.cellId);
          }}
          hasRightSidebar={hasRightSidebar}
        />
      )}

      {/* Subtle Transient Toast Notice */}
      {kernelNotice && (
        <div
          role="status"
          data-testid="cloud-notice-toast"
          className="fixed bottom-4 right-4 z-50 px-3.5 py-2 rounded bg-[#2b2b2b] text-white text-[12px] shadow-lg border border-white/10"
        >
          {kernelNotice}
        </div>
      )}

      {/* 5-second Undo Delete Toast */}
      {undoState && (
        <div
          role="status"
          data-testid="undo-delete-toast"
          className="fixed top-[84px] left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-4 py-2 rounded bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-md text-xs text-[var(--text-primary)]"
        >
          <span>
            Deleted {undoState.deletedCount}{' '}
            {undoState.deletedCount === 1 ? 'cell' : 'cells'}
          </span>
          <button
            type="button"
            onClick={handleUndoDelete}
            data-testid="undo-delete-btn"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#dd1100] hover:bg-[#b80e00] text-white font-medium cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
            <span>Undo</span>
          </button>
        </div>
      )}
    </div>
  );
}
