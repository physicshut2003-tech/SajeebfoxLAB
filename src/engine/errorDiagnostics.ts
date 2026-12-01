import type { CellErrorDiagnostic } from '../types/notebook';

export interface WolframErrorMeta {
  title?: string;
  line?: number;
  col?: number;
  length?: number;
  suggestion?: string;
  fixedCode?: string;
  fixLabel?: string;
}

export class WolframError extends Error {
  public readonly meta: WolframErrorMeta;

  constructor(message: string, meta: WolframErrorMeta = {}) {
    super(message);
    this.name = 'WolframError';
    this.meta = meta;
  }
}

/** Map a 0-based character offset in `source` to 1-based `{ line, col }`. */
export function offsetToLineCol(
  source: string,
  offset: number
): { line: number; col: number } {
  const clamped = Math.max(0, Math.min(offset, source.length));
  let line = 1;
  let col = 1;
  for (let i = 0; i < clamped; i++) {
    if (source[i] === '\n') {
      line += 1;
      col = 1;
    } else {
      col += 1;
    }
  }
  return { line, col };
}

function getLineText(source: string, line: number): string {
  const lines = source.split('\n');
  return lines[Math.max(0, Math.min(line - 1, lines.length - 1))] ?? '';
}

function findPatternLocation(
  source: string,
  regex: RegExp
): { index: number; matchText: string } | null {
  const m = regex.exec(source);
  if (!m || m.index === undefined) return null;
  return { index: m.index, matchText: m[0] };
}

// ---------------------------------------------------------------------------
// Built-in Wolfram Command Dictionary (lowercase -> Proper Wolfram Capitalization)
// ---------------------------------------------------------------------------

const WOLFRAM_BUILTINS: Record<string, string> = {
  // Math & Trig
  sin: 'Sin',
  cos: 'Cos',
  tan: 'Tan',
  cot: 'Cot',
  sec: 'Sec',
  csc: 'Csc',
  arcsin: 'ArcSin',
  arccos: 'ArcCos',
  arctan: 'ArcTan',
  sinh: 'Sinh',
  cosh: 'Cosh',
  tanh: 'Tanh',
  arcsinh: 'ArcSinh',
  arccosh: 'ArcCosh',
  arctanh: 'ArcTanh',
  exp: 'Exp',
  log: 'Log',
  ln: 'Log',
  sqrt: 'Sqrt',
  abs: 'Abs',
  sign: 'Sign',
  round: 'Round',
  floor: 'Floor',
  ceiling: 'Ceiling',
  re: 'Re',
  im: 'Im',
  arg: 'Arg',
  conjugate: 'Conjugate',
  // Algebra & Equations
  solve: 'Solve',
  nsolve: 'NSolve',
  findroot: 'FindRoot',
  simplify: 'Simplify',
  fullsimplify: 'FullSimplify',
  expand: 'Expand',
  factor: 'Factor',
  together: 'Together',
  apart: 'Apart',
  collect: 'Collect',
  cancel: 'Cancel',
  polynomialquotient: 'PolynomialQuotient',
  polynomialremainder: 'PolynomialRemainder',
  reduce: 'Reduce',
  eliminate: 'Eliminate',
  // Calculus & Analysis
  integrate: 'Integrate',
  nintegrate: 'NIntegrate',
  limit: 'Limit',
  series: 'Series',
  normal: 'Normal',
  sum: 'Sum',
  nsum: 'NSum',
  product: 'Product',
  dsolve: 'DSolve',
  ndsolve: 'NDSolve',
  residue: 'Residue',
  laplacetransform: 'LaplaceTransform',
  inverselaplacetransform: 'InverseLaplaceTransform',
  fouriertransform: 'FourierTransform',
  grad: 'Grad',
  div: 'Div',
  curl: 'Curl',
  laplacian: 'Laplacian',
  // Linear Algebra
  matrixform: 'MatrixForm',
  tableform: 'TableForm',
  det: 'Det',
  inverse: 'Inverse',
  transpose: 'Transpose',
  conjugatetranspose: 'ConjugateTranspose',
  tr: 'Tr',
  dot: 'Dot',
  cross: 'Cross',
  norm: 'Norm',
  normalize: 'Normalize',
  eigenvalues: 'Eigenvalues',
  eigenvectors: 'Eigenvectors',
  linearsolve: 'LinearSolve',
  rowreduce: 'RowReduce',
  identitymatrix: 'IdentityMatrix',
  diagonalmatrix: 'DiagonalMatrix',
  dimensions: 'Dimensions',
  // Lists & Functional
  table: 'Table',
  range: 'Range',
  array: 'Array',
  length: 'Length',
  first: 'First',
  last: 'Last',
  rest: 'Rest',
  most: 'Most',
  take: 'Take',
  drop: 'Drop',
  part: 'Part',
  append: 'Append',
  prepend: 'Prepend',
  join: 'Join',
  flatten: 'Flatten',
  reverse: 'Reverse',
  sort: 'Sort',
  union: 'Union',
  intersection: 'Intersection',
  complement: 'Complement',
  map: 'Map',
  apply: 'Apply',
  select: 'Select',
  cases: 'Cases',
  count: 'Count',
  total: 'Total',
  accumulate: 'Accumulate',
  nest: 'Nest',
  nestlist: 'NestList',
  fold: 'Fold',
  foldlist: 'FoldList',
  // Control Flow & Programming
  if: 'If',
  which: 'Which',
  switch: 'Switch',
  do: 'Do',
  for: 'For',
  while: 'While',
  module: 'Module',
  block: 'Block',
  with: 'With',
  print: 'Print',
  echo: 'Echo',
  timing: 'Timing',
  clear: 'Clear',
  clearall: 'ClearAll',
  // Number Theory & Statistics
  primeq: 'PrimeQ',
  prime: 'Prime',
  factorinteger: 'FactorInteger',
  gcd: 'GCD',
  lcm: 'LCM',
  mod: 'Mod',
  quotient: 'Quotient',
  binomial: 'Binomial',
  factorial: 'Factorial',
  fibonacci: 'Fibonacci',
  mean: 'Mean',
  median: 'Median',
  variance: 'Variance',
  standarddeviation: 'StandardDeviation',
  randomreal: 'RandomReal',
  randominteger: 'RandomInteger',
  // Visualization
  plot: 'Plot',
  listplot: 'ListPlot',
  listlineplot: 'ListLinePlot',
  parametricplot: 'ParametricPlot',
  polarplot: 'PolarPlot',
  plot3d: 'Plot3D',
  contourplot: 'ContourPlot',
  densityplot: 'DensityPlot',
  vectorplot: 'VectorPlot',
  histogram: 'Histogram',
  barchart: 'BarChart',
  manipulate: 'Manipulate',
  show: 'Show',
  graphics: 'Graphics',
};

const EQUATION_HEADS = new Set([
  'Solve',
  'NSolve',
  'DSolve',
  'NDSolve',
  'Reduce',
  'FindRoot',
  'Eliminate',
]);

const RANGE_1D_HEADS = new Set([
  'Plot',
  'PolarPlot',
  'ParametricPlot',
  'Integrate',
  'NIntegrate',
  'Sum',
  'NSum',
  'Product',
  'Table',
  'Do',
]);

const RANGE_2D_HEADS = new Set([
  'Plot3D',
  'ContourPlot',
  'DensityPlot',
  'VectorPlot',
]);

// ---------------------------------------------------------------------------
// String / Comment-aware Helpers for Multi-Rule Auto-Fix
// ---------------------------------------------------------------------------

/** Check if an index is inside a string literal "..." or Wolfram comment (* ... *) */
function computeMaskedRegions(src: string): Uint8Array {
  const mask = new Uint8Array(src.length); // 0 = code, 1 = string/comment
  let inString = false;
  let commentDepth = 0;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    const next = src[i + 1];
    if (inString) {
      mask[i] = 1;
      if (ch === '\\' && i + 1 < src.length) {
        mask[++i] = 1;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (commentDepth > 0) {
      mask[i] = 1;
      if (ch === '(' && next === '*') {
        commentDepth++;
        mask[++i] = 1;
      } else if (ch === '*' && next === ')') {
        commentDepth--;
        mask[++i] = 1;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
      mask[i] = 1;
    } else if (ch === '(' && next === '*') {
      commentDepth = 1;
      mask[i] = 1;
      mask[++i] = 1;
    }
  }
  return mask;
}

/** Split top-level comma-separated arguments inside `inner` (respecting brackets & strings). */
function splitTopLevelArgs(inner: string): string[] {
  const mask = computeMaskedRegions(inner);
  const args: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < inner.length; i++) {
    if (mask[i]) continue;
    const ch = inner[i];
    if (ch === '(' || ch === '[' || ch === '{') depth++;
    else if (ch === ')' || ch === ']' || ch === '}') depth = Math.max(0, depth - 1);
    else if (ch === ',' && depth === 0) {
      args.push(inner.slice(start, i));
      start = i + 1;
    }
  }
  args.push(inner.slice(start));
  return args;
}

/** Find matching closing bracket index for opener at `openIdx` (handles `[`, `{`, `(`). */
function findMatchingCloser(src: string, openIdx: number): number {
  const openChar = src[openIdx];
  const closeChar = openChar === '[' ? ']' : openChar === '{' ? '}' : ')';
  const mask = computeMaskedRegions(src);
  let depth = 0;
  for (let i = openIdx; i < src.length; i++) {
    if (mask[i]) continue;
    if (src[i] === openChar) depth++;
    else if (src[i] === closeChar) {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/**
 * Rule A: Close unterminated comments `(* ...` and strings `"..."`.
 */
function fixUnterminatedLiterals(src: string, fixes: string[]): string {
  let out = src;
  let inString = false;
  let commentDepth = 0;
  for (let i = 0; i < out.length; i++) {
    const ch = out[i];
    const next = out[i + 1];
    if (inString) {
      if (ch === '\\') i++;
      else if (ch === '"') inString = false;
    } else if (commentDepth > 0) {
      if (ch === '(' && next === '*') {
        commentDepth++;
        i++;
      } else if (ch === '*' && next === ')') {
        commentDepth--;
        i++;
      }
    } else if (ch === '"') {
      inString = true;
    } else if (ch === '(' && next === '*') {
      commentDepth = 1;
      i++;
    }
  }
  if (inString) {
    out += '"';
    fixes.push('Closed unterminated string literal with `"`');
  }
  if (commentDepth > 0) {
    out += ' *)'.repeat(commentDepth);
    fixes.push('Closed unterminated comment with `*)`');
  }
  return out;
}

/**
 * Rule B: Convert built-in function calls using lowercase names and/or parentheses
 * (including nested calls like `plot(sin(x), ...)` or `d(x^2, x)`) into ProperCase[...]!
 */
function fixBuiltinNamesAndParenCalls(src: string, fixes: string[]): string {
  let current = src;
  let changedCase = false;
  let changedParens = false;

  // Iterate until no more built-in paren/lowercase calls remain (handles arbitrary nesting)
  for (let pass = 0; pass < 12; pass++) {
    let passChanged = false;
    const mask = computeMaskedRegions(current);
    const tokenRegex = /\b([A-Za-z][A-Za-z0-9]*)\s*([([ ])/g;
    let m: RegExpExecArray | null;

    while ((m = tokenRegex.exec(current)) !== null) {
      const idx = m.index;
      if (mask[idx]) continue;

      const rawName = m[1];
      const lower = rawName.toLowerCase();
      // Skip whitespace between ident and delimiter
      let delimIdx = idx + rawName.length;
      while (delimIdx < current.length && /\s/.test(current[delimIdx])) {
        delimIdx++;
      }
      const delim = current[delimIdx];
      if (delim !== '(' && delim !== '[') continue;

      // Single-letter `d` or `n` only treated as D[...] / N[...] when clearly called with [ or (
      let proper: string | undefined = WOLFRAM_BUILTINS[lower];
      if (!proper && (rawName === 'd' || rawName === 'D')) proper = 'D';
      if (!proper && (rawName === 'n' || rawName === 'N')) proper = 'N';
      if (!proper) continue;

      // Special guard for lowercase `d(...)` or `n(...)`: only convert if multi-arg or clearly a call
      if ((rawName === 'd' || rawName === 'n') && delim === '(') {
        const closeIdx = findMatchingCloser(current, delimIdx);
        const inside =
          closeIdx !== -1
            ? current.slice(delimIdx + 1, closeIdx)
            : current.slice(delimIdx + 1);
        // If `n(x + 1)` with no comma, likely implicit multiplication `n * (x + 1)` unless `d(expr, x)`
        if (rawName === 'd' && !inside.includes(',')) continue;
        if (rawName === 'n' && !inside.includes(',') && /[a-z]/i.test(inside) && !/Pi|E|Sqrt|Sin|Cos|Log|Exp/i.test(inside)) {
          continue;
        }
      }

      if (delim === '(') {
        // Don't convert Wolfram comments `(* ... *)`
        if (current[delimIdx + 1] === '*') continue;

        const closeIdx = findMatchingCloser(current, delimIdx);
        if (rawName !== proper) changedCase = true;
        changedParens = true;

        if (closeIdx !== -1) {
          current =
            current.slice(0, idx) +
            proper +
            '[' +
            current.slice(delimIdx + 1, closeIdx) +
            ']' +
            current.slice(closeIdx + 1);
        } else {
          // Unclosed `(`: convert opener to `[` and let bracket balancer close it cleanly
          current =
            current.slice(0, idx) +
            proper +
            '[' +
            current.slice(delimIdx + 1);
        }
        passChanged = true;
        break;
      } else if (delim === '[' && rawName !== proper) {
        changedCase = true;
        current =
          current.slice(0, idx) +
          proper +
          current.slice(idx + rawName.length);
        passChanged = true;
        break;
      }
    }

    if (!passChanged) break;
  }

  if (changedCase) {
    fixes.push('Capitalized Wolfram built-in function name(s)');
  }
  if (changedParens) {
    fixes.push('Converted function parentheses `(...)` to square brackets `[...]`');
  }
  return current;
}

/**
 * Rule C: Balance unclosed or mismatched brackets `[` / `{` / `(` outside strings & comments.
 */
function fixBrackets(src: string, fixes: string[]): string {
  const mask = computeMaskedRegions(src);
  const openerToCloser: Record<string, string> = {
    '[': ']',
    '{': '}',
    '(': ')',
  };
  const closers = new Set([']', '}', ')']);

  const stack: string[] = [];
  const chars: string[] = [];
  let fixedMismatch = false;
  let removedExtra = false;

  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (mask[i]) {
      chars.push(ch);
      continue;
    }

    if (openerToCloser[ch]) {
      stack.push(openerToCloser[ch]);
      chars.push(ch);
    } else if (closers.has(ch)) {
      if (stack.length === 0) {
        // Stray extra closer — drop it
        removedExtra = true;
        continue;
      }
      const expected = stack[stack.length - 1];
      if (ch === expected) {
        stack.pop();
        chars.push(ch);
      } else {
        // Check if expected is deeper in stack (meaning an inner bracket was left unclosed)
        const deeperIdx = stack.lastIndexOf(ch);
        if (deeperIdx !== -1) {
          while (stack.length - 1 > deeperIdx) {
            chars.push(stack.pop()!);
            fixedMismatch = true;
          }
          stack.pop();
          chars.push(ch);
        } else {
          // Wrong closer type (e.g., `Sin[x)` -> `Sin[x]`)
          chars.push(stack.pop()!);
          fixedMismatch = true;
        }
      }
    } else {
      chars.push(ch);
    }
  }

  let closedUnclosed = false;
  if (stack.length > 0) {
    // Insert missing closers before any trailing whitespace/semicolon
    let result = chars.join('');
    const trailingMatch = /(\s*;?\s*)$/.exec(result);
    const tail = trailingMatch ? trailingMatch[1] : '';
    const body = tail ? result.slice(0, result.length - tail.length) : result;
    const closingStr = stack.reverse().join('');
    result = body + closingStr + tail;
    closedUnclosed = true;
    if (fixedMismatch) {
      fixes.push('Fixed mismatched closing bracket(s)');
    }
    if (closedUnclosed) {
      fixes.push(`Added missing closing bracket(s) \`${closingStr}\``);
    }
    if (removedExtra) {
      fixes.push('Removed stray unmatched closing bracket');
    }
    return result;
  }

  if (fixedMismatch) {
    fixes.push('Fixed mismatched closing bracket(s)');
  }
  if (removedExtra) {
    fixes.push('Removed stray unmatched closing bracket');
  }
  return chars.join('');
}

/**
 * Rule D: Replace single `=` with `==` inside equation-solving commands
 * (`Solve`, `NSolve`, `DSolve`, `NDSolve`, `Reduce`, `FindRoot`, `Eliminate`).
 */
function fixEquationsSingleEquals(src: string, fixes: string[]): string {
  let out = src;
  let replacedAny = false;

  const replaceStandaloneEquals = (segment: string): string => {
    const mask = computeMaskedRegions(segment);
    let res = '';
    for (let i = 0; i < segment.length; i++) {
      if (mask[i]) {
        res += segment[i];
        continue;
      }
      if (segment[i] === '=') {
        const prev = i > 0 ? segment[i - 1] : '';
        const next = i + 1 < segment.length ? segment[i + 1] : '';
        const isCompound =
          prev === '=' ||
          prev === '!' ||
          prev === '<' ||
          prev === '>' ||
          prev === ':' ||
          prev === '+' ||
          prev === '-' ||
          prev === '*' ||
          prev === '/' ||
          next === '=' ||
          next === '.' ||
          next === '!' ||
          next === '>';
        if (!isCompound) {
          res += '==';
          replacedAny = true;
          continue;
        }
      }
      res += segment[i];
    }
    return res;
  };

  for (let pass = 0; pass < 6; pass++) {
    let passChanged = false;
    const mask = computeMaskedRegions(out);
    const callRegex = /\b(Solve|NSolve|DSolve|NDSolve|Reduce|FindRoot|Eliminate)\s*\[/g;
    let m: RegExpExecArray | null;
    while ((m = callRegex.exec(out)) !== null) {
      if (mask[m.index]) continue;
      if (!EQUATION_HEADS.has(m[1])) continue;
      const openIdx = out.indexOf('[', m.index + m[1].length);
      const closeIdx = findMatchingCloser(out, openIdx);
      if (closeIdx === -1) continue;

      const inner = out.slice(openIdx + 1, closeIdx);
      const args = splitTopLevelArgs(inner);
      if (args.length === 0) continue;

      const fixedFirstArg = replaceStandaloneEquals(args[0]);
      if (fixedFirstArg !== args[0]) {
        args[0] = fixedFirstArg;
        const rebuiltInner = args.join(',');
        out = out.slice(0, openIdx + 1) + rebuiltInner + out.slice(closeIdx);
        passChanged = true;
        break;
      }
    }
    if (!passChanged) break;
  }

  if (replacedAny) {
    fixes.push('Replaced assignment `=` with equation `==`');
  }
  return out;
}

/**
 * Rule E: Fix flat or missing range arguments in Plot / Integrate / Sum / Table / Plot3D / etc.
 *  - `Plot[x^2, x, 0, 5]` -> `Plot[x^2, {x, 0, 5}]`
 *  - `Plot3D[Sin[x y], x, -2, 2, y, -2, 2]` -> `Plot3D[Sin[x y], {x, -2, 2}, {y, -2, 2}]`
 *  - `Plot[Sin[x]]` -> `Plot[Sin[x], {x, -5, 5}]`
 */
function fixRangeFormatting(src: string, fixes: string[]): string {
  let out = src;
  let wrappedFlatRange = false;
  let addedMissingRange = false;

  const isSimpleVar = (s: string) => /^[A-Za-z\u0370-\u03FF][A-Za-z0-9\u0370-\u03FF]*$/.test(s.trim());

  for (let pass = 0; pass < 6; pass++) {
    let passChanged = false;
    const mask = computeMaskedRegions(out);
    const callRegex = /\b([A-Z][A-Za-z0-9]*)\s*\[/g;
    let m: RegExpExecArray | null;

    while ((m = callRegex.exec(out)) !== null) {
      if (mask[m.index]) continue;
      const head = m[1];
      const is1D = RANGE_1D_HEADS.has(head);
      const is2D = RANGE_2D_HEADS.has(head);
      if (!is1D && !is2D) continue;

      const openIdx = out.indexOf('[', m.index + head.length);
      const closeIdx = findMatchingCloser(out, openIdx);
      if (closeIdx === -1) continue;

      const inner = out.slice(openIdx + 1, closeIdx);
      const args = splitTopLevelArgs(inner);

      // Case 1: 1D flat range `Plot[expr, x, 0, 5]` (4 args where arg[1] is a variable and not `{...}`)
      if (
        is1D &&
        args.length === 4 &&
        !args[1].trim().startsWith('{') &&
        isSimpleVar(args[1])
      ) {
        const rebuilt = `${args[0].trim()}, {${args[1].trim()}, ${args[2].trim()}, ${args[3].trim()}}`;
        out = out.slice(0, openIdx + 1) + rebuilt + out.slice(closeIdx);
        wrappedFlatRange = true;
        passChanged = true;
        break;
      }

      // Case 2: 2D flat ranges `Plot3D[expr, x, -2, 2, y, -2, 2]` (7 args)
      if (
        is2D &&
        args.length === 7 &&
        isSimpleVar(args[1]) &&
        isSimpleVar(args[4])
      ) {
        const rebuilt = `${args[0].trim()}, {${args[1].trim()}, ${args[2].trim()}, ${args[3].trim()}}, {${args[4].trim()}, ${args[5].trim()}, ${args[6].trim()}}`;
        out = out.slice(0, openIdx + 1) + rebuilt + out.slice(closeIdx);
        wrappedFlatRange = true;
        passChanged = true;
        break;
      }

      // Case 3: Missing range on 1-arg Plot / PolarPlot / NIntegrate / Table / Sum / Product
      if (
        args.length === 1 &&
        args[0].trim().length > 0 &&
        (head === 'Plot' ||
          head === 'PolarPlot' ||
          head === 'NIntegrate' ||
          head === 'Table' ||
          head === 'Sum' ||
          head === 'NSum' ||
          head === 'Product')
      ) {
        const defaultRange =
          head === 'PolarPlot'
            ? '{t, 0, 2 Pi}'
            : head === 'NIntegrate'
              ? '{x, 0, 1}'
              : head === 'Table' || head === 'Sum' || head === 'NSum' || head === 'Product'
                ? '{n, 1, 5}'
                : '{x, -5, 5}';
        const rebuilt = `${args[0].trim()}, ${defaultRange}`;
        out = out.slice(0, openIdx + 1) + rebuilt + out.slice(closeIdx);
        addedMissingRange = true;
        passChanged = true;
        break;
      }

      // Case 4: Missing ranges on 1-arg or 2-arg Plot3D / ContourPlot / DensityPlot / VectorPlot
      if (is2D && args.length === 1 && args[0].trim().length > 0) {
        const rebuilt = `${args[0].trim()}, {x, -3, 3}, {y, -3, 3}`;
        out = out.slice(0, openIdx + 1) + rebuilt + out.slice(closeIdx);
        addedMissingRange = true;
        passChanged = true;
        break;
      }
      if (is2D && args.length === 2 && args[1].trim().startsWith('{')) {
        const rebuilt = `${args[0].trim()}, ${args[1].trim()}, {y, -3, 3}`;
        out = out.slice(0, openIdx + 1) + rebuilt + out.slice(closeIdx);
        addedMissingRange = true;
        passChanged = true;
        break;
      }
    }

    if (!passChanged) break;
  }

  if (wrappedFlatRange) {
    fixes.push('Formatted range arguments as `{var, min, max}`');
  }
  if (addedMissingRange) {
    fixes.push('Added missing `{var, min, max}` range specification');
  }
  return out;
}

/**
 * Run the full multi-rule Mathematica auto-fixer across all lines of `source`.
 * Repairs multiple simultaneous mistakes (capitalization, parentheses->brackets,
 * unclosed/mismatched brackets, single `=` in Solve/DSolve, and flat/missing ranges)
 * in a single pass.
 */
export function runMultiRuleAutoFix(source: string): {
  fixedCode: string | null;
  appliedFixes: string[];
} {
  const appliedFixes: string[] = [];
  let working = source;

  // Pass 1: Close unterminated strings/comments
  working = fixUnterminatedLiterals(working, appliedFixes);

  // Pass 2: Capitalize built-ins & convert function `(...)` -> `[...]`
  working = fixBuiltinNamesAndParenCalls(working, appliedFixes);

  // Pass 3: Balance unclosed or mismatched `[`, `{`, `(`
  working = fixBrackets(working, appliedFixes);

  // Pass 4: Convert single `=` -> `==` inside Solve/NSolve/DSolve/NDSolve/Reduce/FindRoot
  working = fixEquationsSingleEquals(working, appliedFixes);

  // Pass 5: Format flat or missing ranges like `Plot[x^2, x, 0, 5]` -> `Plot[x^2, {x, 0, 5}]`
  working = fixRangeFormatting(working, appliedFixes);

  // Pass 6: Re-check brackets if earlier edits left anything unbalanced
  if (working !== source) {
    working = fixBrackets(working, appliedFixes);
  }

  // Deduplicate fix descriptions
  const uniqueFixes = Array.from(new Set(appliedFixes));
  if (working === source || uniqueFixes.length === 0) {
    return { fixedCode: null, appliedFixes: [] };
  }
  return { fixedCode: working, appliedFixes: uniqueFixes };
}

/**
 * Analyze any thrown error against the original cell `source` to produce
 * an actionable line/column diagnostic and multi-issue 1-click auto-fix.
 */
export function buildErrorDiagnostic(
  source: string,
  err: unknown
): CellErrorDiagnostic {
  const rawMsg =
    err instanceof Error ? err.message : 'Evaluation failed unexpectedly.';
  const meta: WolframErrorMeta = err instanceof WolframError ? err.meta : {};

  let title = meta.title ?? 'Evaluation Error';
  let line = meta.line ?? 1;
  let col = meta.col ?? 1;
  let length = meta.length ?? 1;
  let suggestion =
    meta.suggestion ??
    'Check Wolfram Language capitalization, square brackets [...], and argument syntax.';
  let fixedCode = meta.fixedCode;
  let fixLabel = meta.fixLabel;

  // 1. Lowercase built-in function: `use 'Sin[...]' instead of 'sin[...]'`
  const lowerMatch = /use '([A-Za-z][A-Za-z0-9]*)\[[^\]]*\]' instead of '([a-z][A-Za-z0-9]*)\[/.exec(
    rawMsg
  );
  if (lowerMatch) {
    const proper = lowerMatch[1];
    const wrong = lowerMatch[2];
    title = 'Syntax Error: Lowercase function name';
    const loc = findPatternLocation(
      source,
      new RegExp(`\\b${wrong}\\s*\\[`)
    );
    if (loc) {
      const lc = offsetToLineCol(source, loc.index);
      line = lc.line;
      col = lc.col;
      length = wrong.length;
    }
    suggestion = `Built-in Wolfram functions start with a capital letter. Change '${wrong}[...]' to '${proper}[...]'.`;
  }

  // 2. Parentheses instead of square brackets: `use 'Sin[...]' instead of 'Sin(...)'` or `sin(x)`
  const parenMatch = /square brackets:\s*use '([A-Za-z][A-Za-z0-9]*)\[\.\.\.\]' instead of '([A-Za-z][A-Za-z0-9]*)\(\.\.\.\)'/i.exec(
    rawMsg
  );
  if (parenMatch) {
    const proper = parenMatch[1];
    const wrong = parenMatch[2];
    title =
      proper !== wrong
        ? 'Syntax Error: Capitalization & brackets'
        : 'Syntax Error: Parentheses instead of square brackets';
    const loc = findPatternLocation(
      source,
      new RegExp(`\\b${wrong}\\s*\\(`)
    );
    if (loc) {
      const lc = offsetToLineCol(source, loc.index);
      line = lc.line;
      col = lc.col;
      length = wrong.length + 1;
    }
    suggestion = `Wolfram Language uses square brackets for function calls and capitalizes built-ins. Change '${wrong}(...)' to '${proper}[...]'.`;
  }

  // 3. Bracket mismatch (`Expected ']'` / `Expected ')'` / `Expected '}'` / `Unexpected token`)
  const expectedBracket = /Expected '([\]})])'/.exec(rawMsg);
  if (expectedBracket) {
    const missing = expectedBracket[1];
    title = 'Bracket Mismatch';
    const openChar = missing === ']' ? '[' : missing === ')' ? '(' : '{';
    const stack: number[] = [];
    for (let i = 0; i < source.length; i++) {
      if (source[i] === openChar) stack.push(i);
      else if (source[i] === missing && stack.length > 0) stack.pop();
    }
    if (stack.length > 0 && !meta.line) {
      const lc = offsetToLineCol(source, stack[stack.length - 1]);
      line = lc.line;
      col = lc.col;
      length = 1;
    }
    suggestion = `Missing or mismatched closing '${missing}' for '${openChar}'. Balance all brackets to close the expression.`;
  }

  // 4. Division by zero
  if (/division by zero|divide by zero|complexinfinity/i.test(rawMsg)) {
    title = 'Division by Zero';
    const loc = findPatternLocation(source, /\/\s*0(?![.\d])/);
    if (loc) {
      const lc = offsetToLineCol(source, loc.index);
      line = lc.line;
      col = lc.col;
      length = loc.matchText.length;
    }
    suggestion =
      'An expression divided by zero. Check denominators or use Limit[expr, x -> 0] for singular points.';
  }

  // 5. Missing or flat range argument
  if (
    /range|requires 2 arguments|expects 2 arguments|expects \{var, min, max\}|iterator/i.test(
      rawMsg
    )
  ) {
    title = 'Invalid or Missing Range Argument';
    const callLoc = findPatternLocation(
      source,
      /\b(Plot|Plot3D|PolarPlot|ParametricPlot|ContourPlot|DensityPlot|VectorPlot|NIntegrate|Integrate|Table|Sum|NSum|Product)\s*\[/i
    );
    if (callLoc && !meta.line) {
      const lc = offsetToLineCol(source, callLoc.index);
      line = lc.line;
      col = lc.col;
      length = callLoc.matchText.length - 1;
    }
    suggestion =
      'Wrap range specifications in curly braces, e.g. {x, 0, 5}.';
  }

  // 6. Single `=` inside Solve / NSolve / DSolve / Reduce where `==` was intended
  if (
    /\b(Solve|NSolve|Reduce|FindRoot|DSolve|NDSolve)\b/i.test(source) &&
    /equation|cannot assign|invalid assignment|==/i.test(rawMsg)
  ) {
    const eqAssign = /\b(Solve|NSolve|Reduce|FindRoot|DSolve|NDSolve)\s*[[(]([^,\]]*[^=!<>])=([^=>])/i.exec(
      source
    );
    if (eqAssign) {
      title = 'Syntax Error: Use == for equations';
      const eqPos = eqAssign.index + eqAssign[1].length + 1 + eqAssign[2].length;
      const lc = offsetToLineCol(source, eqPos);
      line = lc.line;
      col = lc.col;
      length = 1;
      suggestion =
        "In Wolfram Language, '=' assigns a variable while '==' represents a mathematical equation.";
    }
  }

  // 7. Unterminated comment or string
  if (/unterminated comment/i.test(rawMsg)) {
    title = 'Unterminated Comment';
    suggestion = 'Close the comment block with `*)`.';
  } else if (/unterminated string/i.test(rawMsg)) {
    title = 'Unterminated String';
    suggestion = 'Add a closing double quote `"` to terminate the string literal.';
  }

  // Run the comprehensive Multi-Rule Auto-Fixer so ALL combined issues are fixed in one click!
  const multiFix = runMultiRuleAutoFix(source);
  const appliedFixes = multiFix.appliedFixes;

  if (multiFix.fixedCode) {
    fixedCode = multiFix.fixedCode;
    fixLabel =
      appliedFixes.length > 1
        ? `Auto-Fix ${appliedFixes.length} issues & Run`
        : 'Auto-Fix & Run';
    if (appliedFixes.length > 1) {
      suggestion = appliedFixes.join(' · ') + '.';
    }
  }

  return {
    title,
    message: rawMsg,
    line,
    col,
    length: Math.max(1, length),
    lineText: getLineText(source, line),
    suggestion,
    originalCode: source,
    fixedCode,
    fixLabel,
    appliedFixes: appliedFixes.length > 0 ? appliedFixes : undefined,
  };
}

// ---------------------------------------------------------------------------
// Zero-False-Positive Live Syntax Validator (Strictly 3 Confirmed Error Rules)
// ---------------------------------------------------------------------------

export type ConfirmedSyntaxErrorKind =
  | 'unbalanced-bracket'
  | 'lowercase-builtin'
  | 'single-equals-in-solver';

export interface WolframSyntaxValidationResult {
  valid: boolean;
  kind?: ConfirmedSyntaxErrorKind;
  line?: number;
  col?: number;
  message: string | null;
  fixedCode?: string;
}

const SOLVER_EQ_HEADS = new Set(['Solve', 'NSolve', 'DSolve']);

/**
 * Repair ONLY the 3 confirmed syntax error classes so the inline "Fix" button
 * cleanly repairs confirmed errors without touching unrelated valid code.
 */
function buildConfirmedErrorFix(source: string): string | undefined {
  const fixes: string[] = [];
  let working = source;
  working = fixBuiltinNamesAndParenCalls(working, fixes);
  working = fixBrackets(working, fixes);
  working = fixEquationsSingleEquals(working, fixes);
  if (working !== source) {
    working = fixBrackets(working, fixes);
  }
  return working !== source ? working : undefined;
}

/**
 * Zero-false-positive live Wolfram syntax validator.
 * ONLY flags 3 confirmed errors:
 *   1. Unbalanced brackets `[]`, `{}`, `()` (stack check ignoring strings & comments)
 *   2. Lowercase built-in function followed by `(` or `[` (e.g. `sin(x)`, `plot[`)
 *   3. Single `=` (not `==`, `!=`, `<=`, `>=`, `:=`) inside `Solve`, `NSolve`, or `DSolve`
 *
 * Valid multiline code, `;`, `:=`, `x_`, `/.`, `->`, `2 x`, Greek letters,
 * comments, strings, and user variables (`x`, `y`, `f[x]`, `a = 5`, `sol`)
 * ALWAYS return `{ valid: true, message: null }`.
 */
export function validateWolframSyntax(
  code: string
): WolframSyntaxValidationResult {
  if (!code || !code.trim()) {
    return { valid: true, message: null };
  }

  const mask = computeMaskedRegions(code);

  // Rule 1: Unbalanced Brackets (Stack Algorithm, ignoring strings & comments)
  const openerToCloser: Record<string, string> = {
    '[': ']',
    '{': '}',
    '(': ')',
  };
  const openerLabel: Record<string, string> = {
    '[': 'square bracket `[`',
    '{': 'curly brace `{`',
    '(': 'parenthesis `(`',
  };
  const stack: Array<{ ch: string; idx: number }> = [];

  for (let i = 0; i < code.length; i++) {
    if (mask[i]) continue;
    const ch = code[i];
    if (ch === '[' || ch === '{' || ch === '(') {
      stack.push({ ch, idx: i });
    } else if (ch === ']' || ch === '}' || ch === ')') {
      if (stack.length === 0) {
        const lc = offsetToLineCol(code, i);
        return {
          valid: false,
          kind: 'unbalanced-bracket',
          line: lc.line,
          col: lc.col,
          message: `Unmatched closing '${ch}' at Line ${lc.line}, Col ${lc.col}.`,
          fixedCode: buildConfirmedErrorFix(code),
        };
      }
      const top = stack[stack.length - 1];
      if (openerToCloser[top.ch] !== ch) {
        const lc = offsetToLineCol(code, i);
        return {
          valid: false,
          kind: 'unbalanced-bracket',
          line: lc.line,
          col: lc.col,
          message: `Mismatched '${ch}' at Line ${lc.line}, Col ${lc.col} — expected '${openerToCloser[top.ch]}'.`,
          fixedCode: buildConfirmedErrorFix(code),
        };
      }
      stack.pop();
    }
  }

  if (stack.length > 0) {
    const unclosed = stack[stack.length - 1];
    const lc = offsetToLineCol(code, unclosed.idx);
    return {
      valid: false,
      kind: 'unbalanced-bracket',
      line: lc.line,
      col: lc.col,
      message: `Unclosed ${openerLabel[unclosed.ch]} at Line ${lc.line}, Col ${lc.col}.`,
      fixedCode: buildConfirmedErrorFix(code),
    };
  }

  // Rule 2: Lowercase Built-in Mistake — ONLY known built-ins written lowercase
  // followed by `(` or `[` (never user variables like x, y, f[x], a = 5, sol).
  const lowerCallRegex = /\b([a-z][a-zA-Z0-9]*)\s*([([ ])/g;
  let callMatch: RegExpExecArray | null;
  while ((callMatch = lowerCallRegex.exec(code)) !== null) {
    const idx = callMatch.index;
    if (mask[idx]) continue;
    // Skip if preceded by `.`, `_`, or `$` (e.g. pattern or qualified symbol)
    const prevCh = idx > 0 ? code[idx - 1] : '';
    if (prevCh === '.' || prevCh === '_' || prevCh === '$') continue;

    const rawName = callMatch[1];
    const lower = rawName.toLowerCase();
    const proper = WOLFRAM_BUILTINS[lower];
    if (!proper) continue;

    // Must be followed by `(` or `[` (and not a comment `(*`)
    let delimIdx = idx + rawName.length;
    while (delimIdx < code.length && /\s/.test(code[delimIdx])) delimIdx++;
    const delim = code[delimIdx];
    if (delim !== '(' && delim !== '[') continue;
    if (delim === '(' && code[delimIdx + 1] === '*') continue;

    const lc = offsetToLineCol(code, idx);
    const reason =
      delim === '('
        ? `Use '${proper}[...]' instead of '${rawName}(...)' (Line ${lc.line}, Col ${lc.col}).`
        : `Capitalize built-in '${rawName}' as '${proper}' (Line ${lc.line}, Col ${lc.col}).`;

    return {
      valid: false,
      kind: 'lowercase-builtin',
      line: lc.line,
      col: lc.col,
      message: reason,
      fixedCode: buildConfirmedErrorFix(code),
    };
  }

  // Rule 3: Single `=` (not `==`, `!=`, `<=`, `>=`, `:=`) inside Solve, NSolve, or DSolve
  const solverRegex = /\b(Solve|NSolve|DSolve)\s*\[/g;
  let solverMatch: RegExpExecArray | null;
  while ((solverMatch = solverRegex.exec(code)) !== null) {
    if (mask[solverMatch.index]) continue;
    const head = solverMatch[1];
    if (!SOLVER_EQ_HEADS.has(head)) continue;
    const openIdx = code.indexOf('[', solverMatch.index + head.length);
    if (openIdx === -1) continue;
    const closeIdx = findMatchingCloser(code, openIdx);
    if (closeIdx === -1) continue;

    const inner = code.slice(openIdx + 1, closeIdx);
    const args = splitTopLevelArgs(inner);
    const firstArg = args[0] ?? '';
    const argMask = computeMaskedRegions(firstArg);
    const firstArgOffset = openIdx + 1;

    for (let i = 0; i < firstArg.length; i++) {
      if (argMask[i] || firstArg[i] !== '=') continue;
      const prev = i > 0 ? firstArg[i - 1] : '';
      const next = i + 1 < firstArg.length ? firstArg[i + 1] : '';
      const isCompound =
        prev === '=' ||
        prev === '!' ||
        prev === '<' ||
        prev === '>' ||
        prev === ':' ||
        prev === '+' ||
        prev === '-' ||
        prev === '*' ||
        prev === '/' ||
        next === '=' ||
        next === '>' ||
        next === '.' ||
        next === '!';
      if (!isCompound) {
        const lc = offsetToLineCol(code, firstArgOffset + i);
        return {
          valid: false,
          kind: 'single-equals-in-solver',
          line: lc.line,
          col: lc.col,
          message: `Use '==' instead of '=' inside ${head} (Line ${lc.line}, Col ${lc.col}).`,
          fixedCode: buildConfirmedErrorFix(code),
        };
      }
    }
  }

  return { valid: true, message: null };
}

