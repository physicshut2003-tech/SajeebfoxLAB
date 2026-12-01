/**
 * Single-pass Wolfram Language tokenizer and syntax highlighter.
 *
 * Guarantees:
 * - Walks the source string once from index 0 to length (never runs sequential
 *   `.replace()` passes over generated HTML).
 * - Escapes `&`, `<`, `>` before emitting HTML.
 * - Supports nested `(* ... *)` comments, escaped `"..."` strings, built-in
 *   Wolfram functions, constants/numbers, operators/rules, 3-level bracket pair
 *   colorization (`[]`, `{}`, `()`), and user variables/Greek symbols.
 */

export type WolframTokenType =
  | 'comment'
  | 'string'
  | 'function'
  | 'constant'
  | 'operator'
  | 'bracket-0'
  | 'bracket-1'
  | 'bracket-2'
  | 'variable'
  | 'plain';

export interface WolframToken {
  type: WolframTokenType;
  value: string;
}

export const WOLFRAM_BUILTIN_FUNCTIONS = new Set<string>([
  // Plotting & Interactive Visualization
  'Plot',
  'Plot3D',
  'ParametricPlot',
  'ContourPlot',
  'DensityPlot',
  'ListPlot',
  'ListLinePlot',
  'PolarPlot',
  'VectorPlot',
  'StreamPlot',
  'Histogram',
  'BarChart',
  'Show',
  'Manipulate',
  'Animate',
  'Graphics',
  'Graphics3D',
  // Calculus & Analysis
  'Integrate',
  'NIntegrate',
  'D',
  'Dt',
  'DSolve',
  'NDSolve',
  'Limit',
  'Series',
  'Normal',
  'Sum',
  'NSum',
  'Product',
  'NProduct',
  'Residue',
  'LaplaceTransform',
  'InverseLaplaceTransform',
  'FourierTransform',
  'InverseFourierTransform',
  'Grad',
  'Div',
  'Curl',
  'Laplacian',
  // Algebra & Equations
  'Solve',
  'NSolve',
  'FindRoot',
  'Reduce',
  'Eliminate',
  'Simplify',
  'FullSimplify',
  'Expand',
  'Factor',
  'Together',
  'Apart',
  'Collect',
  'Cancel',
  'PolynomialQuotient',
  'PolynomialRemainder',
  'ComplexExpand',
  'TrigExpand',
  'TrigReduce',
  'TrigFactor',
  'PowerExpand',
  'FunctionExpand',
  'Piecewise',
  // Elementary & Special Math Functions
  'Sin',
  'Cos',
  'Tan',
  'Cot',
  'Sec',
  'Csc',
  'ArcSin',
  'ArcCos',
  'ArcTan',
  'ArcCot',
  'ArcSec',
  'ArcCsc',
  'Sinh',
  'Cosh',
  'Tanh',
  'Coth',
  'Sech',
  'Csch',
  'ArcSinh',
  'ArcCosh',
  'ArcTanh',
  'Exp',
  'Log',
  'Log10',
  'Log2',
  'Sqrt',
  'CubeRoot',
  'Surd',
  'Abs',
  'Sign',
  'Floor',
  'Ceiling',
  'Round',
  'Mod',
  'Quotient',
  'Max',
  'Min',
  'Re',
  'Im',
  'Conjugate',
  'Arg',
  'Gamma',
  'Beta',
  'Erf',
  'Erfc',
  'Zeta',
  'BesselJ',
  'LegendreP',
  // Number Theory & Combinatorics
  'GCD',
  'LCM',
  'Prime',
  'PrimeQ',
  'NextPrime',
  'FactorInteger',
  'Divisors',
  'Fibonacci',
  'Binomial',
  'Factorial',
  'Factorial2',
  'PowerMod',
  // Lists, Tables & Functional Programming
  'Table',
  'Range',
  'Array',
  'ConstantArray',
  'Length',
  'Part',
  'First',
  'Last',
  'Rest',
  'Most',
  'Take',
  'Drop',
  'Append',
  'AppendTo',
  'Prepend',
  'PrependTo',
  'Insert',
  'Delete',
  'DeleteCases',
  'DeleteDuplicates',
  'Join',
  'Flatten',
  'Partition',
  'Reverse',
  'Sort',
  'Union',
  'Intersection',
  'Complement',
  'Select',
  'Cases',
  'Count',
  'MemberQ',
  'Map',
  'Apply',
  'Thread',
  'Total',
  'Accumulate',
  'Differences',
  'Nest',
  'NestList',
  'Fold',
  'FoldList',
  'FixedPoint',
  'Mean',
  'Median',
  'StandardDeviation',
  'Variance',
  'Quantile',
  'RandomReal',
  'RandomInteger',
  // Linear Algebra & Matrices
  'MatrixForm',
  'TableForm',
  'TraditionalForm',
  'Det',
  'Inverse',
  'Transpose',
  'ConjugateTranspose',
  'Tr',
  'Dot',
  'Cross',
  'Norm',
  'Normalize',
  'Eigenvalues',
  'Eigenvectors',
  'Eigensystem',
  'CharacteristicPolynomial',
  'LinearSolve',
  'RowReduce',
  'NullSpace',
  'MatrixRank',
  'MatrixPower',
  'MatrixExp',
  'IdentityMatrix',
  'DiagonalMatrix',
  'Dimensions',
  'Diagonal',
  // Evaluation, Control Flow & Programming
  'N',
  'Module',
  'With',
  'Block',
  'If',
  'Which',
  'Switch',
  'Do',
  'For',
  'While',
  'Print',
  'Echo',
  'Timing',
  'AbsoluteTiming',
  'Clear',
  'ClearAll',
  'Evaluate',
  'Hold',
  'ReleaseHold',
  'Set',
  'SetDelayed',
  'Rule',
  'RuleDelayed',
  'ReplaceAll',
  'ReplaceRepeated',
  'Function',
  'Equal',
  'Unequal',
  'And',
  'Or',
  'Not',
  'Xor',
]);

export const WOLFRAM_CONSTANTS = new Set<string>([
  'Pi',
  'E',
  'I',
  'Infinity',
  'ComplexInfinity',
  'Indeterminate',
  'Degree',
  'True',
  'False',
  'GoldenRatio',
  'EulerGamma',
  'Catalan',
  'Glaisher',
  'Khinchin',
  'Null',
  'All',
  'Automatic',
  'None',
]);

const UNICODE_CONSTANTS = new Set<string>(['π', '∞', 'ⅈ', 'ⅇ', '°']);

const MULTI_CHAR_OPERATORS = [
  '@@@',
  '===',
  '=!=',
  '//.',
  ':=',
  '->',
  ':>',
  '/.',
  '==',
  '!=',
  '<=',
  '>=',
  '/@',
  '@@',
  '@*',
  '//',
  '&&',
  '||',
  '+=',
  '-=',
  '*=',
  '/=',
  '++',
  '--',
  '=.',
  ';;',
  '!!',
];

const SINGLE_CHAR_OPERATORS = new Set<string>([
  '@',
  '+',
  '-',
  '*',
  '/',
  '^',
  ';',
  '=',
  '<',
  '>',
  '!',
  '&',
  '#',
  '~',
  '±',
  '∓',
  '≠',
  '≤',
  '≥',
  '→',
  '↦',
  '⇒',
  '⇔',
  '×',
  '·',
  '⊗',
  '⊕',
  '∧',
  '∨',
  '¬',
  '∈',
  '∉',
  '⊂',
  '⊆',
  '∪',
  '∩',
]);

const OPEN_BRACKETS = new Set<string>(['[', '{', '(']);
const CLOSE_BRACKETS = new Set<string>([']', '}', ')']);

/** Escape raw HTML entities (`&`, `<`, `>`) before any markup wrapping. */
export function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function isIdentStart(ch: string): boolean {
  if (!ch) return false;
  const code = ch.charCodeAt(0);
  // ASCII letters, $, underscore
  if (
    (code >= 65 && code <= 90) ||
    (code >= 97 && code <= 122) ||
    code === 36 ||
    code === 95
  ) {
    return true;
  }
  // Greek & mathematical letters (excluding unicode constants handled separately)
  if (UNICODE_CONSTANTS.has(ch) || SINGLE_CHAR_OPERATORS.has(ch)) {
    return false;
  }
  return /[\p{L}]/u.test(ch);
}

function isIdentPart(ch: string): boolean {
  if (!ch) return false;
  const code = ch.charCodeAt(0);
  if (
    (code >= 48 && code <= 57) ||
    (code >= 65 && code <= 90) ||
    (code >= 97 && code <= 122) ||
    code === 36 ||
    code === 95
  ) {
    return true;
  }
  if (UNICODE_CONSTANTS.has(ch) || SINGLE_CHAR_OPERATORS.has(ch)) {
    return false;
  }
  return /[\p{L}\p{N}]/u.test(ch);
}

function isDigit(ch: string): boolean {
  if (!ch) return false;
  const c = ch.charCodeAt(0);
  return c >= 48 && c <= 57;
}

/**
 * Single-pass Wolfram Language tokenizer.
 * Every character of `code` is visited exactly once and emitted in order,
 * preserving whitespace, newlines, and exact character offsets.
 */
export function tokenizeWolfram(code: string): WolframToken[] {
  const tokens: WolframToken[] = [];
  const len = code.length;
  let i = 0;
  let bracketDepth = 0;

  const pushToken = (type: WolframTokenType, value: string) => {
    if (!value) return;
    const prev = tokens[tokens.length - 1];
    if (prev && prev.type === type && type === 'plain') {
      prev.value += value;
    } else {
      tokens.push({ type, value });
    }
  };

  while (i < len) {
    const ch = code[i];
    const next = code[i + 1];

    // 1. Nested Wolfram comments: (* ... *)
    if (ch === '(' && next === '*') {
      const start = i;
      let depth = 1;
      i += 2;
      while (i < len && depth > 0) {
        if (code[i] === '(' && code[i + 1] === '*') {
          depth++;
          i += 2;
        } else if (code[i] === '*' && code[i + 1] === ')') {
          depth--;
          i += 2;
        } else {
          i++;
        }
      }
      pushToken('comment', code.slice(start, i));
      continue;
    }

    // 2. String literals: "..." with backslash escapes
    if (ch === '"') {
      const start = i;
      i++;
      while (i < len) {
        if (code[i] === '\\' && i + 1 < len) {
          i += 2;
        } else if (code[i] === '"') {
          i++;
          break;
        } else {
          i++;
        }
      }
      pushToken('string', code.slice(start, i));
      continue;
    }

    // 3. Numbers: 42, 3.14, .5, 1.2e-5
    if (isDigit(ch) || (ch === '.' && isDigit(next))) {
      const start = i;
      let hasDot = ch === '.';
      i++;
      while (i < len) {
        const c = code[i];
        if (isDigit(c)) {
          i++;
        } else if (c === '.' && !hasDot && code[i + 1] !== '.') {
          hasDot = true;
          i++;
        } else {
          break;
        }
      }
      // Scientific notation e.g. 1e-6 or 2.5E+3
      if (i < len && (code[i] === 'e' || code[i] === 'E')) {
        const expSign = code[i + 1];
        const expDigitIdx =
          expSign === '+' || expSign === '-' ? i + 2 : i + 1;
        if (isDigit(code[expDigitIdx])) {
          i = expDigitIdx + 1;
          while (i < len && isDigit(code[i])) i++;
        }
      }
      pushToken('constant', code.slice(start, i));
      continue;
    }

    // 4. Unicode math constants (π, ∞, ⅈ, ⅇ, °)
    if (UNICODE_CONSTANTS.has(ch)) {
      pushToken('constant', ch);
      i++;
      continue;
    }

    // 5. Identifiers: built-in functions, constants, or user variables/Greek symbols
    if (isIdentStart(ch)) {
      const start = i;
      i++;
      while (i < len && isIdentPart(code[i])) {
        i++;
      }
      const word = code.slice(start, i);
      // Pattern blanks like x_ or x__ should color the variable part cleanly
      if (WOLFRAM_BUILTIN_FUNCTIONS.has(word)) {
        pushToken('function', word);
      } else if (WOLFRAM_CONSTANTS.has(word)) {
        pushToken('constant', word);
      } else {
        pushToken('variable', word);
      }
      continue;
    }

    // 6. Bracket pair colorization: [], {}, ()
    if (OPEN_BRACKETS.has(ch)) {
      const level = (bracketDepth % 3) as 0 | 1 | 2;
      bracketDepth++;
      pushToken(`bracket-${level}`, ch);
      i++;
      continue;
    }
    if (CLOSE_BRACKETS.has(ch)) {
      bracketDepth = Math.max(0, bracketDepth - 1);
      const level = (bracketDepth % 3) as 0 | 1 | 2;
      pushToken(`bracket-${level}`, ch);
      i++;
      continue;
    }

    // 7. Multi-character operators & rules (:=, ->, :>, /., //., ==, !=, <=, >=, /@, @@, //, etc.)
    let matchedMulti = '';
    for (const op of MULTI_CHAR_OPERATORS) {
      if (code.startsWith(op, i)) {
        matchedMulti = op;
        break;
      }
    }
    if (matchedMulti) {
      pushToken('operator', matchedMulti);
      i += matchedMulti.length;
      continue;
    }

    // 8. Single-character operators
    if (SINGLE_CHAR_OPERATORS.has(ch)) {
      pushToken('operator', ch);
      i++;
      continue;
    }

    // 9. Whitespace, commas, newlines, punctuation
    pushToken('plain', ch);
    i++;
  }

  return tokens;
}

export function getTokenClassName(type: WolframTokenType): string {
  switch (type) {
    case 'comment':
      return 'syn-comment';
    case 'string':
      return 'syn-string';
    case 'function':
      return 'syn-function';
    case 'constant':
      return 'syn-constant';
    case 'operator':
      return 'syn-operator';
    case 'bracket-0':
      return 'syn-bracket-0';
    case 'bracket-1':
      return 'syn-bracket-1';
    case 'bracket-2':
      return 'syn-bracket-2';
    case 'variable':
      return 'syn-variable';
    default:
      return 'syn-plain';
  }
}

/**
 * Single-pass HTML renderer (escapes `&`, `<`, `>` on raw token text first;
 * never performs sequential `.replace()` over HTML markup).
 * Appends a trailing space when `code` ends with `\n` so `<pre>` height stays
 * locked to `<textarea>`.
 */
export function highlightWolframHtml(code: string): string {
  const tokens = tokenizeWolfram(code);
  let out = '';
  for (const tok of tokens) {
    const escaped = escapeHtml(tok.value);
    if (tok.type === 'plain') {
      out += escaped;
    } else {
      out += `<span class="${getTokenClassName(tok.type)}">${escaped}</span>`;
    }
  }
  if (code.endsWith('\n')) {
    out += ' ';
  }
  return out;
}

export interface ActiveFunctionCall {
  name: string;
  nameStart: number;
  nameEnd: number;
  openBracket: number | null;
  closeBracket: number | null;
}

/**
 * Locate the innermost enclosing Wolfram function call `Func[...]` around `cursor`
 * (or a built-in function name directly under/before the caret), returning exact
 * character offsets for Wolfram Cloud's lime-green active function & bracket highlight.
 */
export function findActiveFunctionCall(
  code: string,
  cursor: number
): ActiveFunctionCall | null {
  const len = code.length;
  if (len === 0) return null;
  const clamped = Math.max(0, Math.min(cursor, len));

  // Scan brackets ignoring strings and (* comments *)
  const openStack: Array<{ pos: number; name: string; nameStart: number; nameEnd: number }> = [];
  const bracketPairs: Array<{
    name: string;
    nameStart: number;
    nameEnd: number;
    openBracket: number;
    closeBracket: number | null;
  }> = [];

  let inString = false;
  let commentDepth = 0;

  for (let i = 0; i < len; i++) {
    const ch = code[i];
    const next = code[i + 1];
    if (inString) {
      if (ch === '\\') {
        i++;
      } else if (ch === '"') {
        inString = false;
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
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
      continue;
    }
    if (ch === '(' && next === '*') {
      commentDepth = 1;
      i++;
      continue;
    }

    if (ch === '[') {
      // Check identifier immediately before `[`
      let end = i;
      while (end > 0 && code[end - 1] === ' ') end--;
      let start = end;
      while (start > 0 && /[A-Za-z0-9$]/.test(code[start - 1])) start--;
      const name = code.slice(start, end);
      if (name && /^[A-Z][A-Za-z0-9$]*$/.test(name)) {
        openStack.push({ pos: i, name, nameStart: start, nameEnd: end });
      } else {
        openStack.push({ pos: i, name: '', nameStart: i, nameEnd: i });
      }
    } else if (ch === ']') {
      const top = openStack.pop();
      if (top && top.name) {
        bracketPairs.push({
          name: top.name,
          nameStart: top.nameStart,
          nameEnd: top.nameEnd,
          openBracket: top.pos,
          closeBracket: i,
        });
      }
    }
  }

  // Unclosed calls still on stack
  for (const top of openStack) {
    if (top.name) {
      bracketPairs.push({
        name: top.name,
        nameStart: top.nameStart,
        nameEnd: top.nameEnd,
        openBracket: top.pos,
        closeBracket: null,
      });
    }
  }

  // Pick the innermost enclosing call where cursor sits inside `[ ... ]` or right on the function name
  let best: ActiveFunctionCall | null = null;
  let bestSpan = Infinity;

  for (const call of bracketPairs) {
    const endPos = call.closeBracket !== null ? call.closeBracket + 1 : len;
    const onNameOrInside =
      clamped > call.nameStart && clamped <= endPos;
    const atExactStartOutsideBracket =
      clamped === call.nameStart && (call.nameStart === 0 || code[call.nameStart - 1] !== '[');
    if (onNameOrInside || atExactStartOutsideBracket) {
      const span = endPos - call.nameStart;
      if (span <= bestSpan) {
        bestSpan = span;
        best = call;
      }
    }
  }

  if (best) return best;

  // Fallback: cursor sits directly on or at the end of a known built-in name (e.g. `While|`)
  let start = clamped;
  while (start > 0 && /[A-Za-z0-9]/.test(code[start - 1])) start--;
  let end = clamped;
  while (end < len && /[A-Za-z0-9]/.test(code[end])) end++;
  const word = code.slice(start, end);
  if (word && WOLFRAM_BUILTIN_FUNCTIONS.has(word)) {
    return {
      name: word,
      nameStart: start,
      nameEnd: end,
      openBracket: null,
      closeBracket: null,
    };
  }

  return null;
}
