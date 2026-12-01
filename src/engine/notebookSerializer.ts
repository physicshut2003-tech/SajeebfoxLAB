import type { NotebookCell } from '../types/notebook';

export interface SerializedCellItem {
  cellType: 'code' | 'text';
  code: string;
  inputMode?: 'math' | 'code';
  latex?: string;
}

export interface SerializedNotebookPayload {
  version: 1;
  format: 'wolfram-practice-notebook';
  title: string;
  savedAt: string;
  cells: SerializedCellItem[];
}

export interface ParseNotebookResult {
  ok: true;
  title: string;
  cells: SerializedCellItem[];
}

export interface ParseNotebookError {
  ok: false;
  error: string;
}

/**
 * Serialize notebook cells into clean, portable JSON.
 */
export function serializeNotebookToJson(
  cells: ReadonlyArray<
    Pick<NotebookCell, 'cellType' | 'code' | 'inputMode' | 'latex'>
  >,
  title = 'Untitled-1.nb'
): string {
  const payload: SerializedNotebookPayload = {
    version: 1,
    format: 'wolfram-practice-notebook',
    title,
    savedAt: new Date().toISOString(),
    cells: cells.map((cell) => ({
      cellType: cell.cellType === 'text' ? 'text' : 'code',
      code: typeof cell.code === 'string' ? cell.code : '',
      ...(cell.inputMode ? { inputMode: cell.inputMode } : {}),
      ...(cell.latex !== undefined ? { latex: cell.latex } : {}),
    })),
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Safely parse and validate a saved notebook JSON file without throwing.
 */
export function parseNotebookJson(
  rawText: string
): ParseNotebookResult | ParseNotebookError {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    return { ok: false, error: 'Selected JSON file is empty.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      ok: false,
      error: 'Invalid JSON syntax. Please choose a valid notebook .json file.',
    };
  }

  let rawCells: unknown = null;
  let title = 'Imported.nb';

  if (Array.isArray(parsed)) {
    rawCells = parsed;
  } else if (parsed && typeof parsed === 'object') {
    const record = parsed as Record<string, unknown>;
    if (typeof record.title === 'string' && record.title.trim()) {
      title = record.title.trim().slice(0, 80);
    }
    if (Array.isArray(record.cells)) {
      rawCells = record.cells;
    }
  }

  if (!Array.isArray(rawCells) || rawCells.length === 0) {
    return {
      ok: false,
      error: 'Notebook JSON must contain a non-empty "cells" array.',
    };
  }

  const normalized: SerializedCellItem[] = [];
  for (const item of rawCells) {
    if (typeof item === 'string') {
      normalized.push({ cellType: 'code', code: item });
      continue;
    }
    if (item && typeof item === 'object') {
      const obj = item as Record<string, unknown>;
      const code = typeof obj.code === 'string' ? obj.code : '';
      const cellType =
        obj.cellType === 'text' || obj.type === 'text' || obj.type === 'note'
          ? 'text'
          : 'code';
      const inputMode =
        obj.inputMode === 'math' || obj.inputMode === 'code'
          ? obj.inputMode
          : undefined;
      const latex = typeof obj.latex === 'string' ? obj.latex : undefined;
      normalized.push({
        cellType,
        code,
        ...(inputMode ? { inputMode } : {}),
        ...(latex !== undefined ? { latex } : {}),
      });
    }
  }

  if (normalized.length === 0) {
    return {
      ok: false,
      error: 'No readable notebook cells were found in this JSON file.',
    };
  }

  return { ok: true, title, cells: normalized };
}
