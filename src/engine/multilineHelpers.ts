/**
 * Pure, framework-agnostic helpers for authentic Wolfram Mathematica multiline
 * cell editing (Code mode & 2D Math mode) and top-level multiline statement
 * splitting for sequential evaluation.
 */

export interface TopLevelWolframChunk {
  source: string;
  /** 0-based starting line index in the original cell source */
  startLineOffset: number;
}

export interface TextEditResult {
  code: string;
  cursor: number;
}

/**
 * Strip trailing Wolfram comments `(* ... *)` and trailing spaces from a snippet
 * so line-continuation checks inspect the actual terminating token.
 */
function stripTrailingCommentsAndSpace(text: string): string {
  let s = text.trimEnd();
  while (s.endsWith('*)')) {
    let depth = 0;
    let openIdx = -1;
    for (let i = s.length - 1; i >= 1; i--) {
      if (s[i] === ')' && s[i - 1] === '*') {
        depth++;
        i--;
      } else if (s[i] === '*' && s[i - 1] === '(') {
        depth--;
        i--;
        if (depth === 0) {
          openIdx = i;
          break;
        }
      }
    }
    if (openIdx === -1) break;
    s = s.slice(0, openIdx).trimEnd();
  }
  return s;
}

/**
 * Return true if a line ending with `trimmedBefore` is syntactically incomplete
 * and therefore continues onto the next line (like Mathematica's Front End).
 */
function endsWithContinuationOperator(trimmedBefore: string): boolean {
  const s = stripTrailingCommentsAndSpace(trimmedBefore);
  if (!s) return false;

  // Postfix or statement-ending operators do NOT continue onto the next line
  if (
    s.endsWith(';') ||
    s.endsWith('++') ||
    s.endsWith('--') ||
    s.endsWith('=.') ||
    s.endsWith('!!') ||
    s.endsWith("'") ||
    s.endsWith('&')
  ) {
    return false;
  }
  // Single factorial `!` (not `!=`) does not continue
  if (s.endsWith('!') && !s.endsWith('!=')) {
    return false;
  }

  // Multi-character binary/assignment/rule operators that require a RHS
  const multiCharOps = [
    ':=',
    '+=',
    '-=',
    '*=',
    '/=',
    '->',
    ':>',
    '/.',
    '//.',
    '//',
    '/@',
    '@@',
    '@@@',
    '@*',
    '==',
    '!=',
    '<=',
    '>=',
    '===',
    '=!=',
    '&&',
    '||',
    ';;',
  ];
  for (const op of multiCharOps) {
    if (s.endsWith(op)) return true;
  }

  // Single-character binary/assignment operators that require a RHS
  const last = s[s.length - 1];
  return (
    last === '+' ||
    last === '-' ||
    last === '*' ||
    last === '/' ||
    last === '^' ||
    last === '=' ||
    last === ',' ||
    last === '@' ||
    last === '<' ||
    last === '>' ||
    last === '±' ||
    last === '∓' ||
    last === '×' ||
    last === '⊗' ||
    last === '⊕' ||
    last === '∪' ||
    last === '∩' ||
    last === '⇒' ||
    last === '⇔' ||
    last === '→' ||
    last === '↦' ||
    last === '≤' ||
    last === '≥' ||
    last === '≠'
  );
}

/**
 * Return true if the next non-blank line begins with a binary/postfix operator
 * that unambiguously continues the previous expression.
 */
function startsWithContinuationOperator(nextRemainder: string): boolean {
  const s = nextRemainder.trimStart();
  if (!s) return false;
  // Do NOT treat unary `+x` or `-x` on a new line as continuation
  if (
    s.startsWith('//.') ||
    s.startsWith('//') ||
    s.startsWith('/.') ||
    s.startsWith('/@') ||
    s.startsWith('@@@') ||
    s.startsWith('@@') ||
    s.startsWith('@*') ||
    s.startsWith('->') ||
    s.startsWith(':>') ||
    s.startsWith('===') ||
    s.startsWith('=!=') ||
    s.startsWith('==') ||
    s.startsWith('!=') ||
    s.startsWith('<=') ||
    s.startsWith('>=') ||
    s.startsWith('&&') ||
    s.startsWith('||') ||
    s.startsWith(':=') ||
    s.startsWith('+=') ||
    s.startsWith('-=') ||
    s.startsWith('*=') ||
    s.startsWith('/=')
  ) {
    return true;
  }
  const first = s[0];
  return first === '*' || first === '/' || first === '^' || first === ',';
}

/**
 * Split a multiline Wolfram Language cell into top-level executable statement
 * chunks while preserving:
 * - Multi-line bracketed expressions (`Plot[\n  Sin[x],\n  {x, 0, Pi}\n]`)
 * - Strings (`"..."`) and nested comments (`(* ... *)`) across lines
 * - Line continuations ending in binary/assignment operators (`:=`, `+`, `->`, etc.)
 * - Exact 0-based `startLineOffset` for accurate error line diagnostics.
 */
export function splitTopLevelWolframChunks(input: string): TopLevelWolframChunk[] {
  const normalized = input.replace(/\r\n/g, '\n');
  const chunks: TopLevelWolframChunk[] = [];

  let inString = false;
  let commentDepth = 0;
  let bracketDepth = 0;

  let chunkStartIdx = 0;
  let chunkStartLine = 0;
  let currentLine = 0;
  let hasNonWsInChunk = false;

  const pushChunk = (endIdx: number) => {
    const raw = normalized.slice(chunkStartIdx, endIdx);
    const trimmed = raw.trim();
    if (!trimmed) return;
    // Compute the first non-blank line offset inside `raw`
    const leadingWsMatch = raw.match(/^[ \t\n]*/);
    const leadingNewlines = leadingWsMatch
      ? (leadingWsMatch[0].match(/\n/g) ?? []).length
      : 0;
    chunks.push({
      source: trimmed,
      startLineOffset: chunkStartLine + leadingNewlines,
    });
  };

  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    const next = normalized[i + 1];

    if (inString) {
      if (ch === '\\') {
        if (next === '\n') currentLine++;
        i++;
      } else if (ch === '"') {
        inString = false;
      } else if (ch === '\n') {
        currentLine++;
      }
      continue;
    }

    if (commentDepth > 0) {
      if (ch === '(' && next === '*') {
        commentDepth++;
        i++;
      } else if (ch === '*' && next === ')') {
        commentDepth--;
        i++;
      } else if (ch === '\n') {
        currentLine++;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
      hasNonWsInChunk = true;
      continue;
    }

    if (ch === '(' && next === '*') {
      commentDepth = 1;
      i++;
      continue;
    }

    if (ch === '[' || ch === '(' || ch === '{') {
      bracketDepth++;
      hasNonWsInChunk = true;
      continue;
    }

    if (ch === ']' || ch === ')' || ch === '}') {
      bracketDepth = Math.max(0, bracketDepth - 1);
      hasNonWsInChunk = true;
      continue;
    }

    if (ch === '\n') {
      const nextLine = currentLine + 1;
      if (bracketDepth === 0 && hasNonWsInChunk) {
        const currentText = normalized.slice(chunkStartIdx, i);
        const remainder = normalized.slice(i + 1);
        if (
          !endsWithContinuationOperator(currentText) &&
          !startsWithContinuationOperator(remainder)
        ) {
          pushChunk(i);
          chunkStartIdx = i + 1;
          chunkStartLine = nextLine;
          hasNonWsInChunk = false;
        }
      } else if (!hasNonWsInChunk) {
        // Advance start past leading blank lines
        chunkStartIdx = i + 1;
        chunkStartLine = nextLine;
      }
      currentLine = nextLine;
      continue;
    }

    if (ch !== ' ' && ch !== '\t') {
      hasNonWsInChunk = true;
    }
  }

  pushChunk(normalized.length);
  return chunks;
}

const MATCHING_CLOSER: Record<string, string> = {
  '[': ']',
  '{': '}',
  '(': ')',
};

/**
 * Compute the next code string and caret offset when pressing `Enter` in
 * Code mode:
 * - ALWAYS inserts a newline inside the same cell (never evaluates).
 * - Preserves current line's leading indentation.
 * - Automatically indents by +2 spaces after `[`, `{`, `(`, `:=`, `->`, `:>`.
 * - When pressed directly between matching brackets (e.g. `Plot[|]`), expands
 *   cleanly onto an indented middle line with the closing bracket below.
 */
export function computeEnterEdit(
  code: string,
  selectionStart: number,
  selectionEnd: number
): TextEditResult {
  const lineStart = code.lastIndexOf('\n', Math.max(0, selectionStart - 1)) + 1;
  const lineBeforeCursor = code.slice(lineStart, selectionStart);
  const indentMatch = lineBeforeCursor.match(/^[ \t]*/);
  const baseIndent = indentMatch ? indentMatch[0] : '';

  const trimmedBefore = lineBeforeCursor.trimEnd();
  const lastChar = trimmedBefore[trimmedBefore.length - 1] ?? '';
  const shouldIndent =
    lastChar === '[' ||
    lastChar === '{' ||
    lastChar === '(' ||
    trimmedBefore.endsWith(':=') ||
    trimmedBefore.endsWith('->') ||
    trimmedBefore.endsWith(':>');

  const nextChar = code[selectionEnd] ?? '';
  const isBetweenMatchingPair =
    selectionStart === selectionEnd &&
    Boolean(MATCHING_CLOSER[lastChar]) &&
    nextChar === MATCHING_CLOSER[lastChar];

  if (isBetweenMatchingPair) {
    const innerIndent = `${baseIndent}  `;
    const inserted = `\n${innerIndent}\n${baseIndent}`;
    const nextCode =
      code.slice(0, selectionStart) + inserted + code.slice(selectionEnd);
    return {
      code: nextCode,
      cursor: selectionStart + 1 + innerIndent.length,
    };
  }

  const nextIndent = shouldIndent ? `${baseIndent}  ` : baseIndent;
  const inserted = `\n${nextIndent}`;
  const nextCode =
    code.slice(0, selectionStart) + inserted + code.slice(selectionEnd);
  return {
    code: nextCode,
    cursor: selectionStart + inserted.length,
  };
}

/**
 * Compute the next code string and caret offset when pressing `Tab` (or
 * `Shift + Tab`) in Code mode:
 * - `Tab`: inserts 2 spaces at cursor (or replaces active selection).
 * - `Shift + Tab`: removes up to 2 leading spaces from the current line.
 */
export function computeTabEdit(
  code: string,
  selectionStart: number,
  selectionEnd: number,
  shiftKey = false
): TextEditResult {
  if (!shiftKey) {
    const nextCode =
      code.slice(0, selectionStart) + '  ' + code.slice(selectionEnd);
    return {
      code: nextCode,
      cursor: selectionStart + 2,
    };
  }

  const lineStart = code.lastIndexOf('\n', Math.max(0, selectionStart - 1)) + 1;
  const lineAfterStart = code.slice(lineStart);
  let removeCount = 0;
  if (lineAfterStart.startsWith('  ')) removeCount = 2;
  else if (lineAfterStart.startsWith(' ') || lineAfterStart.startsWith('\t')) {
    removeCount = 1;
  }

  if (removeCount === 0) {
    return { code, cursor: selectionStart };
  }

  const nextCode =
    code.slice(0, lineStart) + code.slice(lineStart + removeCount);
  const nextCursor = Math.max(lineStart, selectionStart - removeCount);
  return {
    code: nextCode,
    cursor: nextCursor,
  };
}

/** Split a cell's stored multiline LaTeX string into an array of lines (at least 1). */
export function splitMathLines(latex: string | undefined): string[] {
  if (!latex) return [''];
  const normalized = latex.replace(/\r\n/g, '\n');
  return normalized.split('\n');
}

/** Join an array of 2D Math lines into a single newline-delimited string. */
export function joinMathLines(lines: string[]): string {
  return lines.length === 0 ? '' : lines.join('\n');
}

const CLOSING_BRACKETS = new Set([']', '}', ')']);

/**
 * VS Code-style bracket auto-close & overtype for `[]`, `{}`, `()`.
 * - Opening bracket `[`, `{`, `(` wraps an active selection, or inserts the
 *   matched pair with cursor inside when no text is selected.
 * - Closing bracket `]`, `}`, `)` skips over an identical existing closing
 *   bracket directly ahead of the caret to prevent duplicate closers.
 */
export function computeAutoCloseBracketEdit(
  code: string,
  selectionStart: number,
  selectionEnd: number,
  key: string
): TextEditResult | null {
  const closer = MATCHING_CLOSER[key];
  if (closer) {
    if (selectionStart !== selectionEnd) {
      const selected = code.slice(selectionStart, selectionEnd);
      const nextCode =
        code.slice(0, selectionStart) +
        key +
        selected +
        closer +
        code.slice(selectionEnd);
      return {
        code: nextCode,
        cursor: selectionEnd + 1,
      };
    }
    const nextCode =
      code.slice(0, selectionStart) + key + closer + code.slice(selectionEnd);
    return {
      code: nextCode,
      cursor: selectionStart + 1,
    };
  }

  if (
    CLOSING_BRACKETS.has(key) &&
    selectionStart === selectionEnd &&
    code[selectionStart] === key
  ) {
    return {
      code,
      cursor: selectionStart + 1,
    };
  }

  return null;
}

/**
 * When pressing Backspace directly inside an empty matched pair `[]`, `{}`, or `()`,
 * delete both brackets cleanly.
 */
export function computePairedBackspaceEdit(
  code: string,
  selectionStart: number,
  selectionEnd: number
): TextEditResult | null {
  if (selectionStart !== selectionEnd || selectionStart <= 0) return null;
  const prevChar = code[selectionStart - 1];
  const nextChar = code[selectionStart];
  if (MATCHING_CLOSER[prevChar] && MATCHING_CLOSER[prevChar] === nextChar) {
    return {
      code: code.slice(0, selectionStart - 1) + code.slice(selectionStart + 1),
      cursor: selectionStart - 1,
    };
  }
  return null;
}

/** Return the 1-based line number for a 0-based cursor offset. */
export function getCursorLineNumber(code: string, offset: number): number {
  const clamped = Math.max(0, Math.min(offset, code.length));
  let line = 1;
  for (let i = 0; i < clamped; i++) {
    if (code[i] === '\n') line++;
  }
  return line;
}

