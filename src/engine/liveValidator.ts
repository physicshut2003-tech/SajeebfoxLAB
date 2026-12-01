import {
  validateWolframSyntax,
  type ConfirmedSyntaxErrorKind,
} from './errorDiagnostics';

export type ValidationStatus = 'empty' | 'valid' | 'warning' | 'error';

export interface LiveValidationResult {
  valid: boolean;
  status: ValidationStatus;
  kind?: ConfirmedSyntaxErrorKind;
  line?: number;
  col?: number;
  message: string | null;
  snippetBefore?: string;
  snippetAfter?: string;
  fixedCode?: string;
}

export interface LiveValidationOptions {
  inputMode?: 'math' | 'code';
  rawLatex?: string;
}

function truncateSnippet(s: string, maxLen = 40): string {
  const oneLine = s.replace(/\s+/g, ' ').trim();
  if (oneLine.length <= maxLen) return oneLine;
  return `${oneLine.slice(0, maxLen - 1)}…`;
}

/** Produce a compact before -> after snippet pair for the inline fix bar. */
export function summarizeSnippetDiff(
  original: string,
  fixed: string
): { snippetBefore: string; snippetAfter: string } {
  const origClean = original.replace(/\s+/g, ' ').trim();
  const fixedClean = fixed.replace(/\s+/g, ' ').trim();
  if (origClean.length <= 40 && fixedClean.length <= 40) {
    return { snippetBefore: origClean, snippetAfter: fixedClean };
  }
  let diffStart = 0;
  while (
    diffStart < origClean.length &&
    diffStart < fixedClean.length &&
    origClean[diffStart] === fixedClean[diffStart]
  ) {
    diffStart++;
  }
  const winStart = Math.max(0, diffStart - 10);
  return {
    snippetBefore: truncateSnippet(origClean.slice(winStart)),
    snippetAfter: truncateSnippet(fixedClean.slice(winStart)),
  };
}

/**
 * Zero-false-positive live validator delegating to `validateWolframSyntax`
 * in `errorDiagnostics.ts` (ONLY flags unbalanced brackets, lowercase built-ins
 * followed by `(` or `[`, and single `=` inside `Solve`/`NSolve`/`DSolve`).
 */
export function validateWolframLive(
  code: string,
  options: LiveValidationOptions = {}
): LiveValidationResult {
  const trimmed = code.trim();
  if (!trimmed) {
    return { valid: true, status: 'empty', message: null };
  }

  // While user is actively filling empty 2D Math placeholder boxes, stay neutral
  if (
    options.inputMode === 'math' &&
    options.rawLatex?.includes('\\placeholder{}')
  ) {
    return { valid: true, status: 'empty', message: null };
  }

  const res = validateWolframSyntax(code);
  if (res.valid) {
    return { valid: true, status: 'valid', message: null };
  }

  const snippet = res.fixedCode
    ? summarizeSnippetDiff(code, res.fixedCode)
    : undefined;

  return {
    valid: false,
    status: 'error',
    kind: res.kind,
    line: res.line,
    col: res.col,
    message: res.message,
    fixedCode: res.fixedCode,
    ...snippet,
  };
}
