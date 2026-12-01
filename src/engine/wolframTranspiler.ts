import nerdamer from 'nerdamer';
import { create, all } from 'mathjs';
import type {
  ManipulateControlSpec,
  PlotPayload,
  WolframValue,
} from '../types/notebook';
import {
  sampleParametric2D,
  samplePlot2D,
  sampleSurfaceGrid,
} from './plotSampler';
import {
  decodeAliasesToLatex,
  decodeAliasesToWolfram,
  encodeUnicodeIdentForNerdamer,
  isSymbolicUnicodeIdentChar,
  normalizeWolframUnicode,
} from './unicodeSymbols';
import {
  evalCrossProduct,
  evalDet,
  evalDotProduct,
  evalDoubleFactorial,
  evalInverse,
  evalNorm,
  evalTensorProduct,
  evalTranspose,
  type LinearOpHelpers,
} from './wolframLinearOps';
import { splitTopLevelWolframChunks } from './multilineHelpers';
import { WolframError, offsetToLineCol } from './errorDiagnostics';
import {
  evalExtendedCommand,
  makeUnevaluatedSymbolicCall,
  type WolframEngineBridge,
} from './wolframEngine';

export { WolframError };

// ---------------------------------------------------------------------------
// AST Definitions
// ---------------------------------------------------------------------------

export type UnaryOp = '+' | '-' | '!' | '√' | '++' | '--' | '±' | '∓';
export type PostfixOp = '!' | '!!' | '++' | '--' | '=.' | 'ᵀ' | '†';
export type BinaryOp =
  | '+'
  | '-'
  | '*'
  | '/'
  | '^'
  | '.'
  | '×'
  | '⊗'
  | '⊕'
  | '±'
  | '∓'
  | '=='
  | '!='
  | '<'
  | '>'
  | '<='
  | '>='
  | '==='
  | '=!='
  | '&&'
  | '||'
  | '⊻'
  | '⇒'
  | '⇔'
  | '∈'
  | '∉'
  | '∪'
  | '∩'
  | '⊂'
  | '∝'
  | '≈'
  | '->'
  | ':>'
  | '/.'
  | '//.'
  | '='
  | ':='
  | '+='
  | '-='
  | '*='
  | '/='
  | '@'
  | '//'
  | '/@'
  | '@@'
  | '@@@'
  | '@*'
  | '/*'
  | '≅'
  | '≡'
  | '≢'
  | '∼'
  | '≃'
  | '≍'
  | '≪'
  | '≫'
  | '≺'
  | '≻'
  | '⪯'
  | '⪰'
  | '≜'
  | '≔'
  | '≕'
  | '⊥'
  | '∥'
  | '∦'
  | '∘'
  | '∗'
  | '⋆'
  | '∙'
  | '‡'
  | '≀'
  | '⊙'
  | '⊖'
  | '⊘'
  | '←'
  | '↔'
  | '⇐'
  | '↦'
  | '↪'
  | '↩'
  | '↠'
  | '↑'
  | '↓'
  | '↕'
  | '⇑'
  | '⇓'
  | '⇕'
  | '↗'
  | '↘'
  | '↙'
  | '↖'
  | '⇌'
  | '⟹'
  | '⟸'
  | '⟺'
  | '⇝'
  | '∋'
  | '∌'
  | '⊃'
  | '⊆'
  | '⊇'
  | '⊄'
  | '⊊'
  | '⊋'
  | '∖'
  | '⊎'
  | '⊔'
  | '⊓'
  | '⊼'
  | '⊽'
  | '⊢'
  | '⊣'
  | '⊨'
  | '∴'
  | '∵';

/** LaTeX formatting map for universal symbolic Unicode infix operators */
const SYMBOLIC_INFIX_LATEX: Record<string, string> = {
  '≅': '\\cong',
  '≡': '\\equiv',
  '≢': '\\not\\equiv',
  '∼': '\\sim',
  '≃': '\\simeq',
  '≍': '\\asymp',
  '≪': '\\ll',
  '≫': '\\gg',
  '≺': '\\prec',
  '≻': '\\succ',
  '⪯': '\\preceq',
  '⪰': '\\succeq',
  '≜': '\\triangleq',
  '≔': '\\coloneqq',
  '≕': '\\eqqcolon',
  '⊥': '\\perp',
  '∥': '\\parallel',
  '∦': '\\nparallel',
  '∘': '\\circ',
  '∗': '\\ast',
  '⋆': '\\star',
  '∙': '\\bullet',
  '‡': '\\ddagger',
  '≀': '\\wr',
  '⊙': '\\odot',
  '⊖': '\\ominus',
  '⊘': '\\oslash',
  '←': '\\leftarrow',
  '↔': '\\leftrightarrow',
  '⇐': '\\Leftarrow',
  '↦': '\\mapsto',
  '↪': '\\hookrightarrow',
  '↩': '\\hookleftarrow',
  '↠': '\\twoheadrightarrow',
  '↑': '\\uparrow',
  '↓': '\\downarrow',
  '↕': '\\updownarrow',
  '⇑': '\\Uparrow',
  '⇓': '\\Downarrow',
  '⇕': '\\Updownarrow',
  '↗': '\\nearrow',
  '↘': '\\searrow',
  '↙': '\\swarrow',
  '↖': '\\nwarrow',
  '⇌': '\\rightleftharpoons',
  '⟹': '\\Longrightarrow',
  '⟸': '\\Longleftarrow',
  '⟺': '\\Longleftrightarrow',
  '⇝': '\\leadsto',
  '∋': '\\ni',
  '∌': '\\not\\ni',
  '⊃': '\\supset',
  '⊆': '\\subseteq',
  '⊇': '\\supseteq',
  '⊄': '\\not\\subset',
  '⊊': '\\subsetneq',
  '⊋': '\\supsetneq',
  '∖': '\\setminus',
  '⊎': '\\uplus',
  '⊔': '\\sqcup',
  '⊓': '\\sqcap',
  '⊼': '\\barwedge',
  '⊽': '\\veebar',
  '⊢': '\\vdash',
  '⊣': '\\dashv',
  '⊨': '\\models',
  '∴': '\\therefore',
  '∵': '\\because',
};

export type AstNode =
  | { type: 'Number'; value: string }
  | { type: 'String'; value: string }
  | { type: 'Ident'; name: string }
  | { type: 'Pattern'; name: string }
  | { type: 'Slot'; index: number | 'all' }
  | { type: 'Percent'; mode: 'relative'; depth: number }
  | { type: 'Percent'; mode: 'absolute'; index: number }
  | { type: 'List'; elements: AstNode[] }
  | { type: 'Association'; entries: Array<{ key: AstNode; value: AstNode }> }
  | { type: 'AngleBracket'; elements: AstNode[] }
  | { type: 'Norm'; arg: AstNode }
  | { type: 'Span'; start: AstNode | null; end: AstNode | null; step: AstNode | null }
  | { type: 'Part'; target: AstNode; indices: AstNode[] }
  | { type: 'Derivative'; target: AstNode; order: number }
  | { type: 'Function'; params?: string[]; body: AstNode }
  | { type: 'Call'; head: string; args: AstNode[] }
  | { type: 'Invoke'; callee: AstNode; args: AstNode[] }
  | { type: 'Unary'; op: UnaryOp; arg: AstNode }
  | { type: 'Postfix'; op: PostfixOp; arg: AstNode }
  | { type: 'Binary'; op: BinaryOp; left: AstNode; right: AstNode };

export interface ParsedProgram {
  statements: AstNode[];
  suppressed: boolean;
}

// ---------------------------------------------------------------------------
// Built-in Tables (Strict Wolfram Capitalization)
// ---------------------------------------------------------------------------

/** Built-in mathematical functions mapped to Nerdamer function names */
const MATH_FUNCTION_MAP: Record<string, string> = {
  Sin: 'sin',
  Cos: 'cos',
  Tan: 'tan',
  Cot: 'cot',
  Sec: 'sec',
  Csc: 'csc',
  Sinh: 'sinh',
  Cosh: 'cosh',
  Tanh: 'tanh',
  ArcSin: 'asin',
  ArcCos: 'acos',
  ArcTan: 'atan',
  ArcSinh: 'asinh',
  ArcCosh: 'acosh',
  ArcTanh: 'atanh',
  Exp: 'exp',
  Log: 'log',
  Sqrt: 'sqrt',
  Abs: 'abs',
  Floor: 'floor',
  Ceiling: 'ceil',
  Round: 'round',
  Mod: 'mod',
  GCD: 'gcd',
  LCM: 'lcm',
  Factorial: 'factorial',
  Re: 'realpart',
  Im: 'imagpart',
  Conjugate: 'conjugate',
};

/** Built-in symbolic commands handled by the transpiler/evaluator */
const COMMAND_BUILTINS = new Set<string>([
  'D',
  'Integrate',
  'ContourIntegrate',
  'Limit',
  'Series',
  'Normal',
  'Simplify',
  'FullSimplify',
  'Expand',
  'Factor',
  'Solve',
  'NSolve',
  'N',
  'Table',
  'Sum',
  'Product',
  'Clear',
  'Apart',
  'Together',
  'TrigExpand',
  'TrigReduce',
  'Det',
  'Inverse',
  'Transpose',
  'ConjugateTranspose',
  'Dot',
  'Cross',
  'Norm',
  'TensorProduct',
  'Grad',
  'Div',
  'Curl',
  'Laplacian',
  'Plus',
  'Times',
  'Power',
  'List',
  'Length',
  'First',
  'Last',
  'Rest',
  'Most',
  'Reverse',
  'Sort',
  'Total',
  'Range',
  'Map',
  'Apply',
  'Function',
  'Part',
  'Not',
  'And',
  'Or',
  'Xor',
  'Implies',
  'Equivalent',
  'ForAll',
  'Exists',
  'Union',
  'Intersection',
  'Element',
  'Subset',
  'Plot',
  'ParametricPlot',
  'Plot3D',
  'ContourPlot',
  'Manipulate',
  // Extended Algebra & Equations
  'FindRoot',
  'Collect',
  'Cancel',
  'PolynomialQuotient',
  'PolynomialRemainder',
  'Reduce',
  'Eliminate',
  // Extended Calculus & Analysis
  'NIntegrate',
  'NSum',
  'DSolve',
  'NDSolve',
  'Residue',
  'LaplaceTransform',
  'InverseLaplaceTransform',
  'FourierTransform',
  // Extended Linear Algebra
  'MatrixForm',
  'TableForm',
  'Tr',
  'Normalize',
  'Eigenvalues',
  'Eigenvectors',
  'LinearSolve',
  'RowReduce',
  'IdentityMatrix',
  'DiagonalMatrix',
  'Dimensions',
  // Extended Lists & Functional
  'Array',
  'Take',
  'Drop',
  'Append',
  'AppendTo',
  'Prepend',
  'PrependTo',
  'Join',
  'Flatten',
  'Delete',
  'DeleteCases',
  'DeleteDuplicates',
  'First',
  'Last',
  'Rest',
  'Most',
  'Sort',
  'Reverse',
  'Union',
  'Intersection',
  'Apply',
  'Complement',
  'Select',
  'Cases',
  'Count',
  'Accumulate',
  'Nest',
  'NestList',
  'Fold',
  'FoldList',
  // Control Flow & Programming
  'If',
  'Which',
  'Switch',
  'Do',
  'For',
  'While',
  'Module',
  'Block',
  'With',
  'Print',
  'Echo',
  'Timing',
  'ClearAll',
  // Number Theory & Statistics
  'PrimeQ',
  'EvenQ',
  'OddQ',
  'Prime',
  'FactorInteger',
  'GCD',
  'LCM',
  'Mod',
  'Quotient',
  'Binomial',
  'Factorial',
  'Factorial2',
  'Fibonacci',
  'Mean',
  'Median',
  'Variance',
  'StandardDeviation',
  'RandomReal',
  'RandomInteger',
  'Round',
  'Floor',
  'Ceiling',
  'Re',
  'Im',
  'Arg',
  'Conjugate',
  // Extended Visualization
  'ListPlot',
  'ListLinePlot',
  'PolarPlot',
  'DensityPlot',
  'VectorPlot',
  'Histogram',
  'BarChart',
  'Show',
  'Graphics',
]);

/** All recognized Wolfram built-in heads (for bracket validation) */
const ALL_BUILTIN_HEADS = new Set<string>([
  ...Object.keys(MATH_FUNCTION_MAP),
  ...COMMAND_BUILTINS,
]);

/** Lowercase misspellings -> proper Wolfram capitalization */
const LOWERCASE_BUILTIN_SUGGESTIONS: Record<string, string> = {
  sin: 'Sin',
  cos: 'Cos',
  tan: 'Tan',
  cot: 'Cot',
  sec: 'Sec',
  csc: 'Csc',
  sinh: 'Sinh',
  cosh: 'Cosh',
  tanh: 'Tanh',
  arcsin: 'ArcSin',
  asin: 'ArcSin',
  arccos: 'ArcCos',
  acos: 'ArcCos',
  arctan: 'ArcTan',
  atan: 'ArcTan',
  exp: 'Exp',
  log: 'Log',
  ln: 'Log',
  sqrt: 'Sqrt',
  abs: 'Abs',
  floor: 'Floor',
  ceiling: 'Ceiling',
  ceil: 'Ceiling',
  round: 'Round',
  integrate: 'Integrate',
  nintegrate: 'NIntegrate',
  limit: 'Limit',
  series: 'Series',
  simplify: 'Simplify',
  fullsimplify: 'FullSimplify',
  expand: 'Expand',
  factor: 'Factor',
  collect: 'Collect',
  cancel: 'Cancel',
  together: 'Together',
  apart: 'Apart',
  reduce: 'Reduce',
  eliminate: 'Eliminate',
  solve: 'Solve',
  nsolve: 'NSolve',
  findroot: 'FindRoot',
  dsolve: 'DSolve',
  ndsolve: 'NDSolve',
  laplacetransform: 'LaplaceTransform',
  fouriertransform: 'FourierTransform',
  residue: 'Residue',
  table: 'Table',
  range: 'Range',
  array: 'Array',
  sum: 'Sum',
  nsum: 'NSum',
  product: 'Product',
  clear: 'Clear',
  clearall: 'ClearAll',
  det: 'Det',
  inverse: 'Inverse',
  transpose: 'Transpose',
  matrixform: 'MatrixForm',
  tableform: 'TableForm',
  eigenvalues: 'Eigenvalues',
  eigenvectors: 'Eigenvectors',
  linearsolve: 'LinearSolve',
  rowreduce: 'RowReduce',
  identitymatrix: 'IdentityMatrix',
  diagonalmatrix: 'DiagonalMatrix',
  dimensions: 'Dimensions',
  dot: 'Dot',
  cross: 'Cross',
  norm: 'Norm',
  normalize: 'Normalize',
  grad: 'Grad',
  div: 'Div',
  curl: 'Curl',
  laplacian: 'Laplacian',
  primeq: 'PrimeQ',
  prime: 'Prime',
  factorinteger: 'FactorInteger',
  gcd: 'GCD',
  lcm: 'LCM',
  mod: 'Mod',
  binomial: 'Binomial',
  fibonacci: 'Fibonacci',
  appendto: 'AppendTo',
  prependto: 'PrependTo',
  deleteduplicates: 'DeleteDuplicates',
  deletecases: 'DeleteCases',
  select: 'Select',
  length: 'Length',
  while: 'While',
  mean: 'Mean',
  median: 'Median',
  variance: 'Variance',
  standarddeviation: 'StandardDeviation',
  print: 'Print',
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

/** Wolfram constants -> Nerdamer constants */
const CONSTANT_TO_NERDAMER: Record<string, string> = {
  Pi: 'pi',
  E: 'e',
  I: 'i',
  Infinity: 'Infinity',
  Degree: '(pi/180)',
  GoldenRatio: '((1+sqrt(5))/2)',
  EulerGamma: 'wlcEulerGamma',
  Catalan: 'wlcCatalan',
};

/** Symbolic domain & boolean constants with dedicated LaTeX glyphs */
const DOMAIN_OR_BOOL_LATEX: Record<string, string> = {
  True: '\\text{True}',
  False: '\\text{False}',
  Reals: '\\mathbb{R}',
  Complexes: '\\mathbb{C}',
  Integers: '\\mathbb{Z}',
  Rationals: '\\mathbb{Q}',
  All: '\\text{All}',
  EmptySet: '\\emptyset',
  Bot: '\\bot',
};

/**
 * Protect lowercase user variables (`i`, `e`, `pi`) so Nerdamer does not
 * conflate user loop/algebra variables (like `Table[i^2, {i, 1, 5}]`) with
 * mathematical constants `I`, `E`, `Pi`.
 */
const PROTECTED_USER_VARS: Record<string, string> = {
  i: 'wlvI',
  e: 'wlvE',
  pi: 'wlvPi',
};

// ---------------------------------------------------------------------------
// Lexer / Tokenizer
// ---------------------------------------------------------------------------

type TokenType =
  | 'Number'
  | 'Ident'
  | 'Pattern'
  | 'Slot'
  | 'Percent'
  | 'LBracket'
  | 'RBracket'
  | 'LParen'
  | 'RParen'
  | 'LBrace'
  | 'RBrace'
  | 'LAssoc'
  | 'RAssoc'
  | 'LAngle'
  | 'RAngle'
  | 'NormBar'
  | 'Comma'
  | 'Semi'
  | 'Span'
  | 'SetDelayed'
  | 'Unset'
  | 'AddTo'
  | 'SubFrom'
  | 'TimesBy'
  | 'DivBy'
  | 'Inc'
  | 'Dec'
  | 'SameQ'
  | 'UnsameQ'
  | 'Equal'
  | 'NotEqual'
  | 'LessEqual'
  | 'GreaterEqual'
  | 'Less'
  | 'Greater'
  | 'And'
  | 'Or'
  | 'Xor'
  | 'Implies'
  | 'Equivalent'
  | 'Element'
  | 'NotElement'
  | 'Union'
  | 'Intersection'
  | 'Subset'
  | 'EmptySet'
  | 'Proportional'
  | 'TildeTilde'
  | 'Set'
  | 'ReplaceRepeated'
  | 'ReplaceAll'
  | 'RuleDelayed'
  | 'Rule'
  | 'PostfixApply'
  | 'Map'
  | 'MapApply'
  | 'Apply'
  | 'Compose'
  | 'RightCompose'
  | 'PrefixApply'
  | 'Ampersand'
  | 'Prime'
  | 'Dot'
  | 'Cross'
  | 'TransposeSym'
  | 'DaggerSym'
  | 'TensorProd'
  | 'CirclePlus'
  | 'PlusMinus'
  | 'MinusPlus'
  | 'SqrtSym'
  | 'DoubleBang'
  | 'Plus'
  | 'Minus'
  | 'Star'
  | 'Slash'
  | 'Caret'
  | 'Bang'
  | 'Condition'
  | 'Question'
  | 'String'
  | 'AltBar'
  | 'SymOp'
  | 'EOF';

interface Token {
  type: TokenType;
  value: string;
  pos: number;
  line?: number;
  col?: number;
}

export function tokenizeWolfram(rawInput: string): Token[] {
  const input = normalizeWolframUnicode(rawInput);
  const tokens: Token[] = [];
  let i = 0;
  const len = input.length;

  while (i < len) {
    const ch = input[i];

    // Whitespace
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    // Wolfram nested comments (* ... *)
    if (ch === '(' && input[i + 1] === '*') {
      const commentStart = i;
      let depth = 1;
      i += 2;
      while (i < len && depth > 0) {
        if (input[i] === '(' && input[i + 1] === '*') {
          depth++;
          i += 2;
        } else if (input[i] === '*' && input[i + 1] === ')') {
          depth--;
          i += 2;
        } else {
          i++;
        }
      }
      if (depth > 0) {
        const lc = offsetToLineCol(input, commentStart);
        throw new WolframError('Unterminated comment (* ... *)', {
          title: 'Unterminated Comment',
          line: lc.line,
          col: lc.col,
          length: 2,
        });
      }
      continue;
    }

    const start = i;

    // Double-quoted string literals "..."
    if (ch === '"') {
      i++;
      let strVal = '';
      let closed = false;
      while (i < len) {
        if (input[i] === '\\' && i + 1 < len) {
          const esc = input[i + 1];
          strVal += esc === 'n' ? '\n' : esc === 't' ? '\t' : esc;
          i += 2;
        } else if (input[i] === '"') {
          i++;
          closed = true;
          break;
        } else {
          strVal += input[i++];
        }
      }
      if (!closed) {
        const lc = offsetToLineCol(input, start);
        throw new WolframError('Unterminated string literal "..."', {
          title: 'Unterminated String',
          line: lc.line,
          col: lc.col,
          length: 1,
        });
      }
      tokens.push({ type: 'String', value: strVal, pos: start });
      continue;
    }

    // Numbers: 123, 3.14, .5, 1.2e-5 (do NOT eat capital E unless followed by [+-]\d)
    if (/[0-9]/.test(ch) || (ch === '.' && i + 1 < len && /[0-9]/.test(input[i + 1]))) {
      let num = '';
      let hasDot = false;
      while (i < len && (/[0-9]/.test(input[i]) || (!hasDot && input[i] === '.'))) {
        if (input[i] === '.') hasDot = true;
        num += input[i++];
      }
      if (i < len && (input[i] === 'e' || input[i] === 'E')) {
        const next1 = input[i + 1];
        const next2 = input[i + 2];
        const isLowerSci =
          input[i] === 'e' &&
          (/[0-9]/.test(next1 ?? '') ||
            ((next1 === '+' || next1 === '-') && /[0-9]/.test(next2 ?? '')));
        const isUpperSci =
          input[i] === 'E' &&
          (next1 === '+' || next1 === '-') &&
          /[0-9]/.test(next2 ?? '');
        if (isLowerSci || isUpperSci) {
          num += 'e';
          i++;
          if (input[i] === '+' || input[i] === '-') {
            num += input[i++];
          }
          while (i < len && /[0-9]/.test(input[i])) {
            num += input[i++];
          }
        }
      }
      tokens.push({ type: 'Number', value: num, pos: start });
      continue;
    }

    // Identifiers (ASCII or Greek/physics Unicode symbols) and underscore patterns (x_, x__, x___, x_.)
    if (/[A-Za-z$]/.test(ch) || isSymbolicUnicodeIdentChar(ch) || ch === '∇') {
      let ident = '';
      while (
        i < len &&
        (/[A-Za-z0-9$]/.test(input[i]) || isSymbolicUnicodeIdentChar(input[i]) || input[i] === '∇')
      ) {
        ident += input[i++];
      }
      if (i < len && input[i] === '_') {
        while (i < len && input[i] === '_') i++;
        if (i < len && input[i] === '.') i++;
        tokens.push({ type: 'Pattern', value: ident, pos: start });
      } else {
        tokens.push({ type: 'Ident', value: ident, pos: start });
      }
      continue;
    }

    // Standalone blank patterns: _, __, ___, _.
    if (ch === '_') {
      let blank = '';
      while (i < len && input[i] === '_') blank += input[i++];
      if (i < len && input[i] === '.') blank += input[i++];
      tokens.push({ type: 'Pattern', value: blank, pos: start });
      continue;
    }

    // Pure function slots: #, #1, #2, ##
    if (ch === '#') {
      if (input[i + 1] === '#') {
        tokens.push({ type: 'Slot', value: '##', pos: start });
        i += 2;
        continue;
      }
      let slot = '#';
      i++;
      while (i < len && /[0-9]/.test(input[i])) {
        slot += input[i++];
      }
      tokens.push({ type: 'Slot', value: slot, pos: start });
      continue;
    }

    // Percent output references: %, %%, %3
    if (ch === '%') {
      let val = '';
      if (input[i + 1] && /[0-9]/.test(input[i + 1])) {
        val += input[i++];
        while (i < len && /[0-9]/.test(input[i])) {
          val += input[i++];
        }
      } else {
        while (i < len && input[i] === '%') {
          val += input[i++];
        }
      }
      tokens.push({ type: 'Percent', value: val, pos: start });
      continue;
    }

    // Three-character operators (must precede 2-char and 1-char)
    const three = input.slice(i, i + 3);
    const threeMap: Record<string, TokenType> = {
      '//.': 'ReplaceRepeated',
      '@@@': 'MapApply',
      '===': 'SameQ',
      '=!=': 'UnsameQ',
    };
    if (threeMap[three]) {
      tokens.push({ type: threeMap[three], value: three, pos: start });
      i += 3;
      continue;
    }

    // Two-character operators
    const two = input.slice(i, i + 2);
    const twoMap: Record<string, TokenType> = {
      ':=': 'SetDelayed',
      '=.': 'Unset',
      '+=': 'AddTo',
      '-=': 'SubFrom',
      '*=': 'TimesBy',
      '/=': 'DivBy',
      '++': 'Inc',
      '--': 'Dec',
      '==': 'Equal',
      '!=': 'NotEqual',
      '<=': 'LessEqual',
      '>=': 'GreaterEqual',
      '&&': 'And',
      '||': 'Or',
      '->': 'Rule',
      ':>': 'RuleDelayed',
      '/.': 'ReplaceAll',
      '//': 'PostfixApply',
      '/@': 'Map',
      '@@': 'Apply',
      '@*': 'Compose',
      '/*': 'RightCompose',
      ';;': 'Span',
      '!!': 'DoubleBang',
      '<|': 'LAssoc',
      '|>': 'RAssoc',
      '/;': 'Condition',
    };
    if (twoMap[two]) {
      tokens.push({ type: twoMap[two], value: two, pos: start });
      i += 2;
      continue;
    }

    // Single-character operators and Unicode delimiters
    const singleMap: Record<string, TokenType> = {
      '[': 'LBracket',
      ']': 'RBracket',
      '(': 'LParen',
      ')': 'RParen',
      '{': 'LBrace',
      '}': 'RBrace',
      ',': 'Comma',
      ';': 'Semi',
      '=': 'Set',
      '+': 'Plus',
      '-': 'Minus',
      '*': 'Star',
      '/': 'Slash',
      '^': 'Caret',
      '!': 'Bang',
      '<': 'Less',
      '>': 'Greater',
      '@': 'PrefixApply',
      '&': 'Ampersand',
      "'": 'Prime',
      '.': 'Dot',
      '×': 'Cross',
      '‖': 'NormBar',
      'ᵀ': 'TransposeSym',
      '†': 'DaggerSym',
      '⊗': 'TensorProd',
      '⊕': 'CirclePlus',
      '±': 'PlusMinus',
      '∓': 'MinusPlus',
      '√': 'SqrtSym',
      '⊻': 'Xor',
      '⇒': 'Implies',
      '⇔': 'Equivalent',
      '⟨': 'LAngle',
      '⟩': 'RAngle',
      '∝': 'Proportional',
      '≈': 'TildeTilde',
      '∈': 'Element',
      '∉': 'NotElement',
      '∪': 'Union',
      '∩': 'Intersection',
      '⊂': 'Subset',
      '∅': 'EmptySet',
      '?': 'Question',
      '|': 'AltBar',
    };

    if (ch === '÷') {
      tokens.push({ type: 'Slash', value: '/', pos: start });
      i++;
      continue;
    }
    if (ch === '·') {
      tokens.push({ type: 'Star', value: '*', pos: start });
      i++;
      continue;
    }

    if (singleMap[ch]) {
      tokens.push({ type: singleMap[ch], value: ch, pos: start });
      i++;
      continue;
    }

    if (SYMBOLIC_INFIX_LATEX[ch]) {
      tokens.push({ type: 'SymOp', value: ch, pos: start });
      i++;
      continue;
    }

    const lc = offsetToLineCol(input, start);
    throw new WolframError(`Unexpected character '${ch}' at line ${lc.line}, col ${lc.col}.`, {
      title: 'Syntax Error: Unexpected character',
      line: lc.line,
      col: lc.col,
      length: 1,
    });
  }

  tokens.push({ type: 'EOF', value: '', pos: len });
  for (const tok of tokens) {
    const lc = offsetToLineCol(input, tok.pos);
    tok.line = lc.line;
    tok.col = lc.col;
  }
  return tokens;
}

// ---------------------------------------------------------------------------
// Recursive-Descent Parser
// ---------------------------------------------------------------------------

class WolframParser {
  private tokens: Token[];
  private pos = 0;
  private normDepth = 0;

  constructor(tokens: Token[]) {
    this.tokens = tokens;
  }

  private peek(offset = 0): Token {
    return this.tokens[Math.min(this.pos + offset, this.tokens.length - 1)];
  }

  private consume(): Token {
    return this.tokens[this.pos++];
  }

  private expect(type: TokenType, label: string): Token {
    const tok = this.peek();
    if (tok.type !== type) {
      throw new WolframError(
        `Syntax error: Expected ${label} near '${tok.value || 'end of input'}' (Line ${tok.line ?? 1}, Col ${tok.col ?? 1}).`,
        {
          title: 'Bracket Mismatch',
          line: tok.line ?? 1,
          col: tok.col ?? 1,
          length: Math.max(1, tok.value.length),
        }
      );
    }
    return this.consume();
  }

  parseProgram(): ParsedProgram {
    const statements: AstNode[] = [];
    let suppressed = false;

    while (this.peek().type !== 'EOF') {
      if (this.peek().type === 'Semi') {
        this.consume();
        suppressed = true;
        continue;
      }

      const stmt = this.parseExpression();
      statements.push(stmt);
      suppressed = false;

      if (this.peek().type === 'Semi') {
        this.consume();
        suppressed = true;
      } else if (this.peek().type !== 'EOF') {
        const unexpected = this.peek();
        throw new WolframError(
          `Syntax error: unexpected '${unexpected.value}' at Line ${unexpected.line ?? 1}, Col ${unexpected.col ?? 1}. Use ';' to separate statements.`,
          {
            title: 'Syntax Error: Unexpected token',
            line: unexpected.line ?? 1,
            col: unexpected.col ?? 1,
            length: Math.max(1, unexpected.value.length),
          }
        );
      }
    }

    return { statements, suppressed };
  }

  private parseExpression(): AstNode {
    return this.parsePostfixApply();
  }

  /** Parse one or more semicolon-separated expressions inside `[...]` or `(...)` as CompoundExpression. */
  private parseCompoundArg(): AstNode {
    const first = this.parseExpression();
    if (this.peek().type !== 'Semi') {
      return first;
    }
    const items: AstNode[] = [first];
    while (this.peek().type === 'Semi') {
      this.consume();
      const nextType = this.peek().type;
      if (
        nextType === 'Comma' ||
        nextType === 'RBracket' ||
        nextType === 'RParen' ||
        nextType === 'RBrace' ||
        nextType === 'EOF'
      ) {
        items.push({ type: 'Ident', name: 'Null' });
        break;
      }
      items.push(this.parseExpression());
    }
    return { type: 'Call', head: 'CompoundExpression', args: items };
  }

  // Lowest expression precedence: expr // fn // fn2
  private parsePostfixApply(): AstNode {
    let left = this.parseAssignment();
    while (this.peek().type === 'PostfixApply') {
      this.consume();
      const right = this.parseAssignment();
      left = { type: 'Binary', op: '//', left, right };
    }
    return left;
  }

  // Assignments: =, :=, +=, -=, *=, /=, =.
  private parseAssignment(): AstNode {
    const left = this.parseFunction();
    const tok = this.peek();
    if (tok.type === 'Unset') {
      this.consume();
      return { type: 'Postfix', op: '=.', arg: left };
    }
    if (
      tok.type === 'Set' ||
      tok.type === 'SetDelayed' ||
      tok.type === 'AddTo' ||
      tok.type === 'SubFrom' ||
      tok.type === 'TimesBy' ||
      tok.type === 'DivBy'
    ) {
      this.consume();
      const right = this.parseAssignment(); // right-associative
      return { type: 'Binary', op: tok.value as BinaryOp, left, right };
    }
    return left;
  }

  // Pure function body ending with `&` (e.g. `#^2 + 1 &`)
  private parseFunction(): AstNode {
    const expr = this.parseReplaceAll();
    if (this.peek().type === 'Ampersand') {
      this.consume();
      return { type: 'Function', body: expr };
    }
    return expr;
  }

  // ReplaceAll (/.), ReplaceRepeated (//.)
  private parseReplaceAll(): AstNode {
    let left = this.parseRule();
    while (
      this.peek().type === 'ReplaceAll' ||
      this.peek().type === 'ReplaceRepeated'
    ) {
      const op = this.consume().value as '/.' | '//.';
      const right = this.parseRule();
      left = { type: 'Binary', op, left, right };
    }
    return left;
  }

  // Rule (->) and RuleDelayed (:>)
  private parseRule(): AstNode {
    const left = this.parseLogicOr();
    if (this.peek().type === 'Rule' || this.peek().type === 'RuleDelayed') {
      const op = this.consume().value as '->' | ':>';
      const right = this.parseRule(); // right-associative
      return { type: 'Binary', op, left, right };
    }
    return left;
  }

  // Logical Or (||), Xor (⊻), Implies (⇒), Equivalent (⇔)
  private parseLogicOr(): AstNode {
    let left = this.parseLogicAnd();
    while (
      this.peek().type === 'Or' ||
      this.peek().type === 'Xor' ||
      this.peek().type === 'Implies' ||
      this.peek().type === 'Equivalent'
    ) {
      const op = this.consume().value as BinaryOp;
      const right = this.parseLogicAnd();
      left = { type: 'Binary', op, left, right };
    }
    return left;
  }

  // Logical And (&&)
  private parseLogicAnd(): AstNode {
    let left = this.parseLogicNot();
    while (this.peek().type === 'And') {
      this.consume();
      const right = this.parseLogicNot();
      left = { type: 'Binary', op: '&&', left, right };
    }
    return left;
  }

  // Logical Not (! / ¬)
  private parseLogicNot(): AstNode {
    if (this.peek().type === 'Bang') {
      this.consume();
      const arg = this.parseLogicNot();
      return { type: 'Unary', op: '!', arg };
    }
    return this.parseComparison();
  }

  // Comparisons & Relations: ==, !=, <, >, <=, >=, ===, =!=, ∈, ∉, ⊂, ∝, ≈
  private parseComparison(): AstNode {
    let left = this.parseSpan();
    const relTypes = new Set<TokenType>([
      'Equal',
      'NotEqual',
      'Less',
      'Greater',
      'LessEqual',
      'GreaterEqual',
      'SameQ',
      'UnsameQ',
      'Element',
      'NotElement',
      'Subset',
      'Proportional',
      'TildeTilde',
      'SymOp',
    ]);
    while (relTypes.has(this.peek().type)) {
      const op = this.consume().value as BinaryOp;
      const right = this.parseSpan();
      left = { type: 'Binary', op, left, right };
    }
    return left;
  }

  private isSpanTerminator(type: TokenType): boolean {
    return (
      type === 'RBracket' ||
      type === 'RParen' ||
      type === 'RBrace' ||
      type === 'Comma' ||
      type === 'Semi' ||
      type === 'EOF'
    );
  }

  // Span: a ;; b, a ;; b ;; c, ;; b, a ;;
  private parseSpan(): AstNode {
    if (this.peek().type === 'Span') {
      this.consume();
      let end: AstNode | null = null;
      let step: AstNode | null = null;
      if (this.peek().type === 'Span') {
        this.consume();
        step = this.parseSetOp();
      } else if (!this.isSpanTerminator(this.peek().type)) {
        end = this.parseSetOp();
        if (this.peek().type === 'Span') {
          this.consume();
          step = this.parseSetOp();
        }
      }
      return { type: 'Span', start: null, end, step };
    }

    const first = this.parseSetOp();
    if (this.peek().type === 'Span') {
      this.consume();
      let end: AstNode | null = null;
      let step: AstNode | null = null;
      if (this.peek().type === 'Span') {
        this.consume();
        step = this.parseSetOp();
      } else if (!this.isSpanTerminator(this.peek().type)) {
        end = this.parseSetOp();
        if (this.peek().type === 'Span') {
          this.consume();
          step = this.parseSetOp();
        }
      }
      return { type: 'Span', start: first, end, step };
    }
    return first;
  }

  // Set Union (∪) & Intersection (∩)
  private parseSetOp(): AstNode {
    let left = this.parseAddSub();
    while (this.peek().type === 'Union' || this.peek().type === 'Intersection') {
      const op = this.consume().value as '∪' | '∩';
      const right = this.parseAddSub();
      left = { type: 'Binary', op, left, right };
    }
    return left;
  }

  // Additive: +, -, ±, ∓, ⊕
  private parseAddSub(): AstNode {
    let left = this.parseMulDiv();
    while (
      this.peek().type === 'Plus' ||
      this.peek().type === 'Minus' ||
      this.peek().type === 'PlusMinus' ||
      this.peek().type === 'MinusPlus' ||
      this.peek().type === 'CirclePlus'
    ) {
      const op = this.consume().value as BinaryOp;
      const right = this.parseMulDiv();
      left = { type: 'Binary', op, left, right };
    }
    return left;
  }

  private canStartImplicitFactor(tok: Token): boolean {
    if (tok.type === 'NormBar') {
      return this.normDepth === 0;
    }
    return (
      tok.type === 'Number' ||
      tok.type === 'Ident' ||
      tok.type === 'Pattern' ||
      tok.type === 'Slot' ||
      tok.type === 'Percent' ||
      tok.type === 'LParen' ||
      tok.type === 'LBrace' ||
      tok.type === 'SqrtSym'
    );
  }

  // Multiplicative: *, /, implicit multiplication
  private parseMulDiv(): AstNode {
    let left = this.parseDotCross();
    while (true) {
      const tok = this.peek();
      if (tok.type === 'Star' || tok.type === 'Slash') {
        const op = this.consume().value as '*' | '/';
        const right = this.parseDotCross();
        left = { type: 'Binary', op, left, right };
      } else if (this.canStartImplicitFactor(tok)) {
        // Strict guard: catch `Sin(x)` instead of silently parsing `Sin * (x)`
        if (
          left.type === 'Ident' &&
          tok.type === 'LParen' &&
          ALL_BUILTIN_HEADS.has(left.name)
        ) {
          throw new WolframError(
            `Built-in function '${left.name}' requires square brackets: use '${left.name}[...]' instead of '${left.name}(...)'.`,
            {
              title: 'Syntax Error: Parentheses instead of square brackets',
              line: tok.line ?? 1,
              col: Math.max(1, (tok.col ?? 1) - left.name.length),
              length: left.name.length + 1,
            }
          );
        }
        // Also catch lowercase `sin(x)`
        if (
          left.type === 'Ident' &&
          tok.type === 'LParen' &&
          LOWERCASE_BUILTIN_SUGGESTIONS[left.name]
        ) {
          const proper = LOWERCASE_BUILTIN_SUGGESTIONS[left.name];
          throw new WolframError(
            `Built-in functions in Wolfram Language must be capitalized and use square brackets: use '${proper}[...]' instead of '${left.name}(...)'.`,
            {
              title: 'Syntax Error: Capitalization & brackets',
              line: tok.line ?? 1,
              col: Math.max(1, (tok.col ?? 1) - left.name.length),
              length: left.name.length + 1,
            }
          );
        }
        const right = this.parseDotCross();
        left = { type: 'Binary', op: '*', left, right };
      } else {
        break;
      }
    }
    return left;
  }

  // Vector/Tensor products: . (Dot), × (Cross), ⊗ (TensorProduct)
  private parseDotCross(): AstNode {
    let left = this.parseUnary();
    while (
      this.peek().type === 'Dot' ||
      this.peek().type === 'Cross' ||
      this.peek().type === 'TensorProd'
    ) {
      const op = this.consume().value as '.' | '×' | '⊗';
      const right = this.parseUnary();
      left = { type: 'Binary', op, left, right };
    }
    return left;
  }

  // Prefix unary: +, -, √, ++, --, ±, ∓
  private parseUnary(): AstNode {
    const tok = this.peek();
    if (
      tok.type === 'Plus' ||
      tok.type === 'Minus' ||
      tok.type === 'SqrtSym' ||
      tok.type === 'Inc' ||
      tok.type === 'Dec' ||
      tok.type === 'PlusMinus' ||
      tok.type === 'MinusPlus'
    ) {
      this.consume();
      const arg = this.parseUnary();
      return { type: 'Unary', op: tok.value as UnaryOp, arg };
    }
    return this.parsePower();
  }

  // Power: base ^ exp (right-associative)
  private parsePower(): AstNode {
    const base = this.parseMapApply();
    if (this.peek().type === 'Caret') {
      this.consume();
      const exp = this.parseUnary();
      return { type: 'Binary', op: '^', left: base, right: exp };
    }
    return base;
  }

  // PrefixApply (@), Map (/@), Apply (@@), MapApply (@@@) — right-associative
  private parseMapApply(): AstNode {
    const left = this.parseComposition();
    const tok = this.peek();
    if (
      tok.type === 'PrefixApply' ||
      tok.type === 'Map' ||
      tok.type === 'Apply' ||
      tok.type === 'MapApply'
    ) {
      this.consume();
      const right = this.parseUnary();
      return { type: 'Binary', op: tok.value as BinaryOp, left, right };
    }
    return left;
  }

  // Composition (@*) and RightComposition (/*)
  private parseComposition(): AstNode {
    let left = this.parsePostfix();
    while (
      this.peek().type === 'Compose' ||
      this.peek().type === 'RightCompose'
    ) {
      const op = this.consume().value as '@*' | '/*';
      const right = this.parsePostfix();
      left = { type: 'Binary', op, left, right };
    }
    return left;
  }

  // Postfix: Call `[...]`, Part `[[...]]`, Derivative `'`, `!`, `!!`, `++`, `--`, `ᵀ`, `†`, immediate `&`
  private parsePostfix(): AstNode {
    const startedWithParen = this.peek().type === 'LParen';
    let node = this.parsePrimary();

    while (true) {
      const tok = this.peek();

      // List indexing / slicing: expr[[i, j, ...]]
      if (tok.type === 'LBracket' && this.peek(1).type === 'LBracket') {
        this.consume();
        this.consume();
        const indices: AstNode[] = [];
        if (!(this.peek().type === 'RBracket' && this.peek(1).type === 'RBracket')) {
          indices.push(this.parseExpression());
          while (this.peek().type === 'Comma') {
            this.consume();
            indices.push(this.parseExpression());
          }
        }
        this.expect('RBracket', "']]'");
        this.expect('RBracket', "']]'");
        node = { type: 'Part', target: node, indices };
        continue;
      }

      // Function call / invocation: head[arg1, arg2, ...]
      if (tok.type === 'LBracket') {
        this.consume();
        const args: AstNode[] = [];
        if (this.peek().type !== 'RBracket') {
          args.push(this.parseCompoundArg());
          while (this.peek().type === 'Comma') {
            this.consume();
            args.push(this.parseCompoundArg());
          }
        }
        this.expect('RBracket', "']'");
        if (node.type === 'Ident') {
          node = { type: 'Call', head: node.name, args };
        } else {
          node = { type: 'Invoke', callee: node, args };
        }
        continue;
      }

      // Prime derivative: f', f'', Sin'
      if (tok.type === 'Prime') {
        let order = 0;
        while (this.peek().type === 'Prime') {
          this.consume();
          order++;
        }
        if (node.type === 'Derivative') {
          node = { type: 'Derivative', target: node.target, order: node.order + order };
        } else {
          node = { type: 'Derivative', target: node, order };
        }
        continue;
      }

      // Immediate pure function marker after parenthesized body: (#^2 + 1)&
      if (
        tok.type === 'Ampersand' &&
        node.type !== 'Function' &&
        (startedWithParen ||
          (node.type === 'Slot' &&
            (this.peek(1).type === 'LBracket' ||
              this.peek(1).type === 'Map' ||
              this.peek(1).type === 'Apply' ||
              this.peek(1).type === 'MapApply' ||
              this.peek(1).type === 'PrefixApply')))
      ) {
        this.consume();
        node = { type: 'Function', body: node };
        continue;
      }

      // Postfix unary operators: !, !!, ++, --, ᵀ, †
      if (
        tok.type === 'Bang' ||
        tok.type === 'DoubleBang' ||
        tok.type === 'Inc' ||
        tok.type === 'Dec' ||
        tok.type === 'TransposeSym' ||
        tok.type === 'DaggerSym'
      ) {
        this.consume();
        node = { type: 'Postfix', op: tok.value as PostfixOp, arg: node };
        continue;
      }

      break;
    }

    return node;
  }

  private parsePrimary(): AstNode {
    const tok = this.peek();

    if (tok.type === 'Number') {
      this.consume();
      return { type: 'Number', value: tok.value };
    }

    if (tok.type === 'String') {
      this.consume();
      return { type: 'String', value: tok.value };
    }

    if (tok.type === 'Ident') {
      this.consume();
      return { type: 'Ident', name: tok.value };
    }

    if (tok.type === 'EmptySet') {
      this.consume();
      return { type: 'Ident', name: 'EmptySet' };
    }

    if (tok.type === 'SymOp' && tok.value === '⊥') {
      this.consume();
      return { type: 'Ident', name: 'Bot' };
    }

    if (tok.type === 'Pattern') {
      this.consume();
      return { type: 'Pattern', name: tok.value };
    }

    if (tok.type === 'Slot') {
      this.consume();
      if (tok.value === '##') {
        return { type: 'Slot', index: 'all' };
      }
      const numStr = tok.value.slice(1);
      const index = numStr ? parseInt(numStr, 10) : 1;
      return { type: 'Slot', index };
    }

    if (tok.type === 'Percent') {
      this.consume();
      if (/^%\d+$/.test(tok.value)) {
        return {
          type: 'Percent',
          mode: 'absolute',
          index: parseInt(tok.value.slice(1), 10),
        };
      }
      return { type: 'Percent', mode: 'relative', depth: tok.value.length };
    }

    if (tok.type === 'LParen') {
      this.consume();
      const expr = this.parseCompoundArg();
      this.expect('RParen', "')'");
      return expr;
    }

    if (tok.type === 'LBrace') {
      this.consume();
      const elements: AstNode[] = [];
      if (this.peek().type !== 'RBrace') {
        elements.push(this.parseExpression());
        while (this.peek().type === 'Comma') {
          this.consume();
          elements.push(this.parseExpression());
        }
      }
      this.expect('RBrace', "'}'");
      return { type: 'List', elements };
    }

    // Norm delimiter: ‖expr‖
    if (tok.type === 'NormBar') {
      this.consume();
      this.normDepth++;
      try {
        const arg = this.parseExpression();
        this.expect('NormBar', "'‖'");
        return { type: 'Norm', arg };
      } finally {
        this.normDepth--;
      }
    }

    // Angle bracket: ⟨u, v⟩ or ⟨ψ⟩
    if (tok.type === 'LAngle') {
      this.consume();
      const elements: AstNode[] = [];
      if (this.peek().type !== 'RAngle') {
        elements.push(this.parseExpression());
        while (this.peek().type === 'Comma') {
          this.consume();
          elements.push(this.parseExpression());
        }
      }
      this.expect('RAngle', "'⟩'");
      return { type: 'AngleBracket', elements };
    }

    // Association: <| a -> 1, b -> 2 |>
    if (tok.type === 'LAssoc') {
      this.consume();
      const entries: Array<{ key: AstNode; value: AstNode }> = [];
      if (this.peek().type !== 'RAssoc') {
        const parseEntry = () => {
          const item = this.parseExpression();
          if (item.type === 'Binary' && (item.op === '->' || item.op === ':>')) {
            entries.push({ key: item.left, value: item.right });
          } else {
            throw new WolframError('Association <| ... |> entries must be rules (key -> value).');
          }
        };
        parseEntry();
        while (this.peek().type === 'Comma') {
          this.consume();
          parseEntry();
        }
      }
      this.expect('RAssoc', "'|>'");
      return { type: 'Association', entries };
    }

    throw new WolframError(
      `Syntax error: unexpected token '${tok.value || 'end of input'}' at Line ${tok.line ?? 1}, Col ${tok.col ?? 1}.`,
      {
        title: 'Syntax Error: Unexpected token',
        line: tok.line ?? 1,
        col: tok.col ?? 1,
        length: Math.max(1, tok.value.length),
      }
    );
  }
}

export function parseWolfram(source: string): ParsedProgram {
  const tokens = tokenizeWolfram(source);
  const parser = new WolframParser(tokens);
  return parser.parseProgram();
}

// ---------------------------------------------------------------------------
// AST Utilities: Substitution & Printing
// ---------------------------------------------------------------------------

export function substituteAst(
  node: AstNode,
  bindings: Map<string, AstNode>
): AstNode {
  switch (node.type) {
    case 'Ident': {
      const bound = bindings.get(node.name);
      return bound ? bound : node;
    }
    case 'Number':
    case 'String':
    case 'Pattern':
    case 'Slot':
    case 'Percent':
      return node;
    case 'List':
      return {
        type: 'List',
        elements: node.elements.map((el) => substituteAst(el, bindings)),
      };
    case 'Association':
      return {
        type: 'Association',
        entries: node.entries.map((e) => ({
          key: substituteAst(e.key, bindings),
          value: substituteAst(e.value, bindings),
        })),
      };
    case 'AngleBracket':
      return {
        type: 'AngleBracket',
        elements: node.elements.map((el) => substituteAst(el, bindings)),
      };
    case 'Norm':
      return { type: 'Norm', arg: substituteAst(node.arg, bindings) };
    case 'Span':
      return {
        type: 'Span',
        start: node.start ? substituteAst(node.start, bindings) : null,
        end: node.end ? substituteAst(node.end, bindings) : null,
        step: node.step ? substituteAst(node.step, bindings) : null,
      };
    case 'Part':
      return {
        type: 'Part',
        target: substituteAst(node.target, bindings),
        indices: node.indices.map((idx) => substituteAst(idx, bindings)),
      };
    case 'Derivative':
      return {
        type: 'Derivative',
        target: substituteAst(node.target, bindings),
        order: node.order,
      };
    case 'Function': {
      if (node.params) {
        const filtered = new Map(bindings);
        for (const p of node.params) filtered.delete(p);
        return {
          type: 'Function',
          params: node.params,
          body: substituteAst(node.body, filtered),
        };
      }
      return { type: 'Function', body: substituteAst(node.body, bindings) };
    }
    case 'Call':
      return {
        type: 'Call',
        head: node.head,
        args: node.args.map((arg) => substituteAst(arg, bindings)),
      };
    case 'Invoke':
      return {
        type: 'Invoke',
        callee: substituteAst(node.callee, bindings),
        args: node.args.map((arg) => substituteAst(arg, bindings)),
      };
    case 'Unary':
      return {
        type: 'Unary',
        op: node.op,
        arg: substituteAst(node.arg, bindings),
      };
    case 'Postfix':
      return {
        type: 'Postfix',
        op: node.op,
        arg: substituteAst(node.arg, bindings),
      };
    case 'Binary':
      return {
        type: 'Binary',
        op: node.op,
        left: substituteAst(node.left, bindings),
        right: substituteAst(node.right, bindings),
      };
  }
}

function substituteSlots(node: AstNode, slotArgs: AstNode[]): AstNode {
  switch (node.type) {
    case 'Slot': {
      if (node.index === 'all') {
        return { type: 'List', elements: slotArgs };
      }
      const target = slotArgs[node.index - 1];
      if (!target) {
        throw new WolframError(
          `Pure function slot #${node.index} requested, but only ${slotArgs.length} argument(s) provided.`
        );
      }
      return target;
    }
    case 'Number':
    case 'String':
    case 'Ident':
    case 'Pattern':
    case 'Percent':
      return node;
    case 'List':
      return { type: 'List', elements: node.elements.map((e) => substituteSlots(e, slotArgs)) };
    case 'Association':
      return {
        type: 'Association',
        entries: node.entries.map((e) => ({
          key: substituteSlots(e.key, slotArgs),
          value: substituteSlots(e.value, slotArgs),
        })),
      };
    case 'AngleBracket':
      return { type: 'AngleBracket', elements: node.elements.map((e) => substituteSlots(e, slotArgs)) };
    case 'Norm':
      return { type: 'Norm', arg: substituteSlots(node.arg, slotArgs) };
    case 'Span':
      return {
        type: 'Span',
        start: node.start ? substituteSlots(node.start, slotArgs) : null,
        end: node.end ? substituteSlots(node.end, slotArgs) : null,
        step: node.step ? substituteSlots(node.step, slotArgs) : null,
      };
    case 'Part':
      return {
        type: 'Part',
        target: substituteSlots(node.target, slotArgs),
        indices: node.indices.map((i) => substituteSlots(i, slotArgs)),
      };
    case 'Derivative':
      return { type: 'Derivative', target: substituteSlots(node.target, slotArgs), order: node.order };
    case 'Function':
      // Do not substitute into nested pure functions
      return node;
    case 'Call':
      return { type: 'Call', head: node.head, args: node.args.map((a) => substituteSlots(a, slotArgs)) };
    case 'Invoke':
      return {
        type: 'Invoke',
        callee: substituteSlots(node.callee, slotArgs),
        args: node.args.map((a) => substituteSlots(a, slotArgs)),
      };
    case 'Unary':
      return { type: 'Unary', op: node.op, arg: substituteSlots(node.arg, slotArgs) };
    case 'Postfix':
      return { type: 'Postfix', op: node.op, arg: substituteSlots(node.arg, slotArgs) };
    case 'Binary':
      return {
        type: 'Binary',
        op: node.op,
        left: substituteSlots(node.left, slotArgs),
        right: substituteSlots(node.right, slotArgs),
      };
  }
}

export function astToWolframString(node: AstNode): string {
  switch (node.type) {
    case 'Number':
      return node.value;
    case 'String':
      return JSON.stringify(node.value);
    case 'Ident':
      return node.name;
    case 'Pattern':
      return `${node.name}_`;
    case 'Slot':
      return node.index === 'all' ? '##' : node.index === 1 ? '#' : `#${node.index}`;
    case 'Percent':
      return node.mode === 'absolute'
        ? `%${node.index}`
        : '%'.repeat(node.depth);
    case 'List':
      return `{${node.elements.map(astToWolframString).join(', ')}}`;
    case 'Association':
      return `<|${node.entries.map((e) => `${astToWolframString(e.key)} -> ${astToWolframString(e.value)}`).join(', ')}|>`;
    case 'AngleBracket':
      return `⟨${node.elements.map(astToWolframString).join(', ')}⟩`;
    case 'Norm':
      return `Norm[${astToWolframString(node.arg)}]`;
    case 'Span': {
      const s = node.start ? astToWolframString(node.start) : '';
      const e = node.end ? astToWolframString(node.end) : '';
      const st = node.step ? ` ;; ${astToWolframString(node.step)}` : '';
      return `${s} ;; ${e}${st}`.trim();
    }
    case 'Part':
      return `${astToWolframString(node.target)}[[${node.indices.map(astToWolframString).join(', ')}]]`;
    case 'Derivative':
      return `${astToWolframString(node.target)}${"'".repeat(node.order)}`;
    case 'Function':
      return node.params
        ? `Function[{${node.params.join(', ')}}, ${astToWolframString(node.body)}]`
        : `(${astToWolframString(node.body)})&`;
    case 'Call':
      return `${node.head}[${node.args.map(astToWolframString).join(', ')}]`;
    case 'Invoke':
      return `${astToWolframString(node.callee)}[${node.args.map(astToWolframString).join(', ')}]`;
    case 'Unary':
      return `${node.op}${astToWolframString(node.arg)}`;
    case 'Postfix':
      return `${astToWolframString(node.arg)}${node.op}`;
    case 'Binary': {
      const l = astToWolframString(node.left);
      const r = astToWolframString(node.right);
      if (node.op === '^') return `${l}^${r}`;
      if (node.op === '*') return `${l} ${r}`;
      return `${l} ${node.op} ${r}`;
    }
  }
}

// ---------------------------------------------------------------------------
// Kernel Environment Interface (injected by WolframKernel)
// ---------------------------------------------------------------------------

export interface StoredFunction {
  params: string[];
  bodyAst: AstNode;
  bodyWolfram: string;
}

export interface EvalEnvironment {
  variables: Map<string, WolframValue>;
  functions: Map<string, StoredFunction>;
  getOutputByIndex: (index: number) => WolframValue | null;
  getRelativeOutput: (depth: number) => WolframValue | null;
  prints?: string[];
}

// ---------------------------------------------------------------------------
// Formatting Helpers (Nerdamer -> Wolfram & KaTeX LaTeX)
// ---------------------------------------------------------------------------

function restoreProtectedSymbolsInText(text: string): string {
  return decodeAliasesToWolfram(
    text
      .replace(/\bwlcEulerGamma\b/g, 'EulerGamma')
      .replace(/\bwlcCatalan\b/g, 'Catalan')
      .replace(/\bwlvPi\b/g, 'pi')
      .replace(/\bwlvE\b/g, 'e')
      .replace(/\bwlvI\b/g, 'i')
  );
}

function restoreProtectedSymbolsInLatex(tex: string): string {
  return decodeAliasesToLatex(
    tex
      .replace(/\\mathrm\{wlcEulerGamma\}|wlcEulerGamma/g, '\\gamma ')
      .replace(/\\mathrm\{wlcCatalan\}|wlcCatalan/g, 'G')
      .replace(/wlvPi/g, 'pi')
      .replace(/wlvE/g, 'e')
      .replace(/wlvI/g, 'i')
  );
}

function formatSymbolToLatex(sym: string): string {
  if (DOMAIN_OR_BOOL_LATEX[sym]) return DOMAIN_OR_BOOL_LATEX[sym];
  const encoded = encodeUnicodeIdentForNerdamer(sym);
  if (encoded !== sym) {
    return decodeAliasesToLatex(encoded).trim();
  }
  return sym.length > 1 ? `\\text{${sym}}` : sym;
}

/** Convert a Nerdamer text string into clean Wolfram-style text */
function nerdamerTextToWolfram(nerdText: string): string {
  let out = nerdText;
  // Convert built-in lowercase math functions back to Wolfram Capitalized[arg]
  const revFn: Record<string, string> = {
    asin: 'ArcSin',
    acos: 'ArcCos',
    atan: 'ArcTan',
    asinh: 'ArcSinh',
    acosh: 'ArcCosh',
    atanh: 'ArcTanh',
    sinh: 'Sinh',
    cosh: 'Cosh',
    tanh: 'Tanh',
    sin: 'Sin',
    cos: 'Cos',
    tan: 'Tan',
    cot: 'Cot',
    sec: 'Sec',
    csc: 'Csc',
    exp: 'Exp',
    log: 'Log',
    sqrt: 'Sqrt',
    abs: 'Abs',
  };
  // Convert constants before restoring protected lowercase variables
  out = out.replace(/\bpi\b/g, 'Pi');
  out = out.replace(/\be\b/g, 'E');
  out = out.replace(/\bi\b/g, 'I');
  for (const [nf, wf] of Object.entries(revFn)) {
    out = out.replace(new RegExp(`\\b${nf}\\(`, 'g'), `${wf}[`);
  }
  if (out.includes('[')) {
    out = balanceConvertedBrackets(out);
  }
  out = restoreProtectedSymbolsInText(out);
  return out;
}

function balanceConvertedBrackets(str: string): string {
  const stack: ('(' | '[')[] = [];
  let res = '';
  for (let i = 0; i < str.length; i++) {
    const c = str[i];
    if (c === '[') {
      stack.push('[');
      res += '[';
    } else if (c === '(') {
      stack.push('(');
      res += '(';
    } else if (c === ')') {
      const top = stack.pop();
      res += top === '[' ? ']' : ')';
    } else {
      res += c;
    }
  }
  return res;
}

/** Polish Nerdamer LaTeX output into crisp textbook / Mathematica LaTeX */
function polishLatex(rawTex: string): string {
  let tex = restoreProtectedSymbolsInLatex(rawTex.trim());

  // Replace \cdot between coefficient/symbol and variable/function/paren with thin space,
  // preserving \cdot only between two numbers (e.g. 2 \cdot 3)
  tex = tex.replace(/(\d|\}|\\pi|\\[a-zA-Z]+)\s*\\cdot\s*([a-zA-Z\\(])/g, '$1 $2');
  tex = tex.replace(/([a-zA-Z])\s*\\cdot\s*([a-zA-Z\\(])/g, '$1 $2');
  tex = tex.replace(/\)\s*\\cdot\s*\(/g, ')(');
  tex = tex.replace(/\)\s*\\cdot\s*([a-zA-Z\\])/g, ') $1');

  // Clean up \mathrm{Infinity} or Infinity
  tex = tex.replace(/\\mathrm\{Infinity\}|\bInfinity\b/g, '\\infty');
  // Clean up ugly 1 \cdot or -1 \cdot leftovers
  tex = tex.replace(/\\left\(\\frac\{1\}\{2\}\\right\)/g, '\\frac{1}{2}');

  return tex.trim();
}

/**
 * Re-order additive polynomial terms so higher powers come first (e.g. 3 x^2 - 3
 * instead of Nerdamer's default -3 + 3 x^2), when safe to do so.
 */
function canonicalSortNerdamerExpr(nerdStr: string): string {
  try {
    const parsed = nerdamer(nerdStr);
    const sorted = parsed.text({ sort: true });
    return sorted || nerdStr;
  } catch {
    return nerdStr;
  }
}

/** Convert a sorted Nerdamer text expression into crisp LaTeX, preserving term order */
function nerdamerToPrettyLatex(nerdStr: string): string {
  const sortedText = canonicalSortNerdamerExpr(nerdStr);

  const terms = splitTopLevelAdditiveTerms(sortedText);
  if (terms && terms.length > 1) {
    try {
      const renderedParts: string[] = [];
      for (let idx = 0; idx < terms.length; idx++) {
        const { sign, body } = terms[idx];
        const partTex = polishLatex(nerdamer.convertToTeX(body));
        if (idx === 0) {
          renderedParts.push(sign === '-' ? `-${partTex}` : partTex);
        } else {
          renderedParts.push(sign === '-' ? ` - ${partTex}` : ` + ${partTex}`);
        }
      }
      return renderedParts.join('');
    } catch {
      // Fallback to direct toTeX
    }
  }

  try {
    return polishLatex(nerdamer.convertToTeX(sortedText));
  } catch {
    return polishLatex(nerdStr);
  }
}

function splitTopLevelAdditiveTerms(
  expr: string
): Array<{ sign: '+' | '-'; body: string }> | null {
  const terms: Array<{ sign: '+' | '-'; body: string }> = [];
  let depth = 0;
  let current = '';
  let currentSign: '+' | '-' = '+';

  for (let i = 0; i < expr.length; i++) {
    const c = expr[i];
    if (c === '(' || c === '[' || c === '{') {
      depth++;
      current += c;
    } else if (c === ')' || c === ']' || c === '}') {
      depth--;
      current += c;
    } else if (depth === 0 && (c === '+' || c === '-')) {
      const prev = expr[i - 1];
      if (
        current.trim() === '' ||
        prev === '^' ||
        prev === '*' ||
        prev === '/' ||
        prev === 'e' ||
        prev === 'E'
      ) {
        if (current.trim() === '' && c === '-') {
          currentSign = currentSign === '+' ? '-' : '+';
        } else if (current.trim() === '' && c === '+') {
          // ignore leading +
        } else {
          current += c;
        }
      } else {
        terms.push({ sign: currentSign, body: current.trim() });
        current = '';
        currentSign = c;
      }
    } else {
      current += c;
    }
  }

  if (current.trim() !== '') {
    terms.push({ sign: currentSign, body: current.trim() });
  }

  return terms.length > 1 ? terms : null;
}

export function makeExprValue(nerdExpr: string): WolframValue {
  const sorted = canonicalSortNerdamerExpr(nerdExpr);
  const latex = nerdamerToPrettyLatex(sorted);
  const wolfram = nerdamerTextToWolfram(sorted);
  return {
    kind: 'expr',
    nerdamer: sorted,
    wolfram,
    latex,
  };
}

export function makeBoolValue(flag: boolean): WolframValue {
  return {
    kind: 'expr',
    wolfram: flag ? 'True' : 'False',
    latex: flag ? '\\text{True}' : '\\text{False}',
  };
}

export function makeStringValue(text: string): WolframValue {
  const escapedLatex = text
    .replace(/\\/g, '\\textbackslash{}')
    .replace(/([{}%$&_#])/g, '\\$1');
  return {
    kind: 'string',
    wolfram: JSON.stringify(text),
    latex: `\\text{"${escapedLatex}"}`,
  };
}

export function makeSymbolLiteralValue(name: string): WolframValue {
  return {
    kind: 'expr',
    wolfram: name,
    latex: formatSymbolToLatex(name),
  };
}

export function makeListValue(items: WolframValue[]): WolframValue {
  const wolfram = `{${items.map((it) => it.wolfram).join(', ')}}`;
  const latex = `\\left\\{${items.map((it) => it.latex).join(',\\; ')}\\right\\}`;
  return {
    kind: 'list',
    items,
    wolfram,
    latex,
  };
}

export function makeRuleValue(lhs: string, rhs: WolframValue): WolframValue {
  const lhsTex = formatSymbolToLatex(lhs);
  return {
    kind: 'rule',
    lhs,
    rhs,
    wolfram: `${lhs} -> ${rhs.wolfram}`,
    latex: `${lhsTex} \\to ${rhs.latex}`,
  };
}

export function makeEquationValue(lhs: WolframValue, rhs: WolframValue): WolframValue {
  return {
    kind: 'equation',
    lhsValue: lhs,
    rhs,
    wolfram: `${lhs.wolfram} == ${rhs.wolfram}`,
    latex: `${lhs.latex} = ${rhs.latex}`,
  };
}

// ---------------------------------------------------------------------------
// High-Precision Numerical Evaluation (N[expr] / N[expr, digits]) via mathjs
// ---------------------------------------------------------------------------

function nerdamerToMathJs(expr: string): string {
  return expr
    .replace(/\bwlcEulerGamma\b/g, '0.577215664901532860606512090082402431')
    .replace(/\bwlcCatalan\b/g, '0.915965594177219015054603514932384110')
    .replace(/\bInfinity\b/g, 'Infinity')
    .replace(/\bpi\b/g, 'pi')
    .replace(/\be\b/g, 'e')
    .replace(/\bi\b/g, 'i');
}

function formatSignificant(numStr: string, _digits: number): string {
  const trimmed = numStr.trim();
  if (trimmed === 'NaN' || trimmed === 'Infinity' || trimmed === '-Infinity') {
    return trimmed;
  }
  return trimmed.replace(/^"|"$/g, '');
}

function evaluateNumericScalar(nerdExpr: string, digits?: number): WolframValue {
  const sigDigits = digits !== undefined ? Math.max(1, Math.min(100, Math.round(digits))) : 6;
  const workingPrecision = Math.max(64, sigDigits + 20);

  try {
    const hasImaginary = /\bi\b/.test(nerdExpr);
    if (!hasImaginary) {
      const bigMath = create(all, {
        number: 'BigNumber',
        precision: workingPrecision,
      });
      const mathExpr = nerdamerToMathJs(nerdExpr);
      const evaluated = bigMath.evaluate(mathExpr);
      if (evaluated !== undefined && evaluated !== null) {
        const formatted = formatSignificant(
          bigMath.format(evaluated, { precision: sigDigits }),
          sigDigits
        );
        if (/^-?\d+(\.\d+)?(e[+-]?\d+)?$/i.test(formatted)) {
          const sciMatch = formatted.match(/^(-?\d+(?:\.\d+)?)e([+-]?\d+)$/i);
          const latex = sciMatch
            ? `${sciMatch[1]} \\times 10^{${parseInt(sciMatch[2], 10)}}`
            : formatted;
          return {
            kind: 'expr',
            nerdamer: formatted,
            wolfram: formatted,
            latex,
          };
        }
      }
    }
  } catch {
    // Fall through to nerdamer numeric evaluation
  }

  try {
    const prevPrecision = nerdamer.get('PRECISION');
    nerdamer.set('PRECISION', Math.max(20, sigDigits + 6));
    const prepared = nerdExpr
      .replace(/\bwlcEulerGamma\b/g, '0.5772156649015328606')
      .replace(/\bwlcCatalan\b/g, '0.91596559417721901505');
    const evaled = nerdamer(prepared).evaluate();
    const raw = evaled.text();
    if (typeof prevPrecision === 'number') {
      nerdamer.set('PRECISION', prevPrecision);
    }

    const rounded = roundNumericLiterals(raw, sigDigits);
    return makeExprValue(rounded);
  } catch {
    return makeExprValue(nerdExpr);
  }
}

function roundNumericLiterals(expr: string, sigDigits: number): string {
  return expr.replace(/\d+\.\d+(?:e[+-]?\d+)?/gi, (match) => {
    const n = Number(match);
    if (!Number.isFinite(n)) return match;
    if (Math.abs(n) < 1e-14) return '0';
    const s = n.toPrecision(Math.min(sigDigits, 15));
    if (s.includes('e') || s.includes('E')) return s;
    return s.includes('.') ? s.replace(/\.?0+$/, '') : s;
  });
}

function applyNumeric(val: WolframValue, digits?: number): WolframValue {
  if (val.kind === 'null') return val;
  if (val.kind === 'list' && val.items) {
    return makeListValue(val.items.map((item) => applyNumeric(item, digits)));
  }
  if (val.kind === 'rule' && val.lhs && val.rhs) {
    return makeRuleValue(val.lhs, applyNumeric(val.rhs, digits));
  }
  if (val.kind === 'equation' && val.lhsValue && val.rhs) {
    return makeEquationValue(
      applyNumeric(val.lhsValue, digits),
      applyNumeric(val.rhs, digits)
    );
  }
  return evaluateNumericScalar(val.nerdamer ?? val.wolfram, digits);
}

// ---------------------------------------------------------------------------
// Core Evaluator / Transpiler
// ---------------------------------------------------------------------------

function toNerdamerIdentifier(name: string): string {
  if (CONSTANT_TO_NERDAMER[name]) return CONSTANT_TO_NERDAMER[name];
  if (PROTECTED_USER_VARS[name]) return PROTECTED_USER_VARS[name];
  return encodeUnicodeIdentForNerdamer(name);
}

function ensureScalarNerdamer(val: WolframValue, context: string): string {
  if (val.kind !== 'expr' || !val.nerdamer) {
    throw new WolframError(
      `${context} expects a scalar mathematical expression, received '${val.wolfram}'.`
    );
  }
  return val.nerdamer;
}

const LINEAR_OP_HELPERS: LinearOpHelpers = {
  makeExprValue,
  makeListValue,
  ensureScalarNerdamer,
  createError: (msg: string) => new WolframError(msg),
};

function evaluateToNumber(node: AstNode, env: EvalEnvironment, label: string): number {
  const val = evalAst(node, env);
  const nerdStr = ensureScalarNerdamer(val, label);
  const numVal = evaluateNumericScalar(nerdStr, 15);
  const parsed = Number(numVal.nerdamer);
  if (!Number.isFinite(parsed)) {
    throw new WolframError(`${label} must evaluate to a finite real number (got '${val.wolfram}').`);
  }
  return parsed;
}

function tryEvalRealNumber(val: WolframValue): number | null {
  if (val.kind !== 'expr' || !val.nerdamer) return null;
  if (/\bi\b/.test(val.nerdamer)) return null;
  try {
    const numVal = evaluateNumericScalar(val.nerdamer, 15);
    const n = Number(numVal.nerdamer);
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

function tryEvalBoolean(val: WolframValue): boolean | null {
  if (val.kind === 'expr') {
    if (val.wolfram === 'True') return true;
    if (val.wolfram === 'False') return false;
  }
  if (val.kind === 'equation' && val.lhsValue && val.rhs) {
    const a = tryEvalRealNumber(val.lhsValue);
    const b = tryEvalRealNumber(val.rhs);
    if (a !== null && b !== null) return Math.abs(a - b) < 1e-12;
    if (val.lhsValue.wolfram === val.rhs.wolfram) return true;
  }
  return null;
}

function valueToAstNode(val: WolframValue): AstNode {
  try {
    const parsed = parseWolfram(val.wolfram);
    if (parsed.statements[0]) return parsed.statements[0];
  } catch {
    // Fallback
  }
  return { type: 'Ident', name: val.wolfram };
}

/** Collect substitution rules from RHS of /. (ReplaceAll) or //. (ReplaceRepeated) */
function extractRuleMap(rhs: WolframValue): Map<string, WolframValue> | null {
  if (rhs.kind === 'rule' && rhs.lhs && rhs.rhs) {
    return new Map([[rhs.lhs, rhs.rhs]]);
  }
  if (rhs.kind === 'list' && rhs.items) {
    if (rhs.items.every((it) => it.kind === 'rule' && it.lhs && it.rhs)) {
      const m = new Map<string, WolframValue>();
      for (const it of rhs.items) {
        m.set(it.lhs!, it.rhs!);
      }
      return m;
    }
  }
  return null;
}

function applyReplacementRules(
  target: WolframValue,
  rules: Map<string, WolframValue>
): WolframValue {
  if (target.kind === 'null') return target;
  if (target.kind === 'list' && target.items) {
    return makeListValue(target.items.map((it) => applyReplacementRules(it, rules)));
  }
  if (target.kind === 'rule' && target.lhs && target.rhs) {
    return makeRuleValue(target.lhs, applyReplacementRules(target.rhs, rules));
  }
  if (target.kind === 'equation' && target.lhsValue && target.rhs) {
    return makeEquationValue(
      applyReplacementRules(target.lhsValue, rules),
      applyReplacementRules(target.rhs, rules)
    );
  }

  let expr = target.nerdamer ?? target.wolfram;
  for (const [varName, replacement] of rules.entries()) {
    const nerdVar = toNerdamerIdentifier(varName);
    const nerdRepl = ensureScalarNerdamer(replacement, 'ReplaceAll (/.)');
    expr = nerdamer(expr).subst(nerdVar, nerdRepl).text();
  }
  try {
    const simplified = nerdamer(expr).simplify().text();
    return makeExprValue(simplified);
  } catch {
    return makeExprValue(expr);
  }
}

function isUnevaluatedIntegral(exprText: string): boolean {
  return /\bintegrate\s*\(/i.test(exprText) || /\bdefint\s*\(/i.test(exprText);
}

/** Invoke any callable AST (Ident, Pure Function, Derivative, Composition) on AST args */
function invokeCallable(
  callee: AstNode,
  args: AstNode[],
  env: EvalEnvironment
): WolframValue {
  if (callee.type === 'Ident') {
    return evalCall({ type: 'Call', head: callee.name, args }, env);
  }

  if (callee.type === 'Function') {
    const evalArgs = args.map((a) => evalAst(a, env));
    const argAsts = evalArgs.map(valueToAstNode);
    if (callee.params) {
      const bindings = new Map<string, AstNode>();
      callee.params.forEach((p, idx) => {
        if (argAsts[idx]) bindings.set(p, argAsts[idx]);
      });
      return evalAst(substituteAst(callee.body, bindings), env);
    }
    const substituted = substituteSlots(callee.body, argAsts);
    return evalAst(substituted, env);
  }

  if (callee.type === 'Binary' && callee.op === '@*') {
    // (f @* g)[x] = f[g[x]]
    const inner = invokeCallable(callee.right, args, env);
    return invokeCallable(callee.left, [valueToAstNode(inner)], env);
  }

  if (callee.type === 'Binary' && callee.op === '/*') {
    // (f /* g)[x] = g[f[x]]
    const inner = invokeCallable(callee.left, args, env);
    return invokeCallable(callee.right, [valueToAstNode(inner)], env);
  }

  if (callee.type === 'Derivative') {
    if (args.length !== 1) {
      throw new WolframError(
        `Derivative '${astToWolframString(callee)}' expects 1 argument (e.g. f'[x]).`
      );
    }
    const dummySym = 'wldummyvar';
    const dummyNode: AstNode = { type: 'Ident', name: dummySym };
    const cleanEnv = createUnboundEnv(env, [dummySym]);
    const exprAtDummy = invokeCallable(callee.target, [dummyNode], cleanEnv);
    const exprStr = ensureScalarNerdamer(exprAtDummy, 'Derivative');
    const diffed = nerdamer.diff(exprStr, dummySym, callee.order).text();

    const evalArg = evalAst(args[0], env);
    const argNerd = ensureScalarNerdamer(evalArg, 'Derivative argument');
    const substituted = nerdamer(diffed).subst(dummySym, argNerd).simplify().text();
    return makeExprValue(substituted);
  }

  // Handle Call to Function[...] returning a Function AST
  if (callee.type === 'Call' && callee.head === 'Function') {
    const fnNode = parseFunctionCallNode(callee.args);
    return invokeCallable(fnNode, args, env);
  }

  throw new WolframError(
    `Expression '${astToWolframString(callee)}' is not callable.`
  );
}

function parseFunctionCallNode(args: AstNode[]): Extract<AstNode, { type: 'Function' }> {
  if (args.length === 1) {
    return { type: 'Function', body: args[0] };
  }
  if (args.length === 2) {
    const pSpec = args[0];
    if (pSpec.type === 'Ident') {
      return { type: 'Function', params: [pSpec.name], body: args[1] };
    }
    if (pSpec.type === 'List' && pSpec.elements.every((e) => e.type === 'Ident')) {
      return {
        type: 'Function',
        params: pSpec.elements.map((e) => (e as Extract<AstNode, { type: 'Ident' }>).name),
        body: args[1],
      };
    }
  }
  throw new WolframError('Function expects Function[body] or Function[x, body] or Function[{x, y}, body].');
}

function evalPartAccess(
  target: WolframValue,
  indices: AstNode[],
  env: EvalEnvironment
): WolframValue {
  if (indices.length === 0) return target;
  if (target.kind !== 'list' || !target.items) {
    throw new WolframError(
      `Part indexing [[...]] expects a List, received '${target.wolfram}'.`
    );
  }

  const [headIdx, ...rest] = indices;
  const items = target.items;
  const n = items.length;

  const resolvePos = (raw: number): number => {
    const idx = raw < 0 ? n + raw : raw - 1;
    if (idx < 0 || idx >= n) {
      throw new WolframError(
        `Part index ${raw} is out of bounds for list of length ${n}.`
      );
    }
    return idx;
  };

  if (headIdx.type === 'Ident' && headIdx.name === 'All') {
    const mapped = items.map((item) =>
      rest.length > 0 ? evalPartAccess(item, rest, env) : item
    );
    return makeListValue(mapped);
  }

  if (headIdx.type === 'Span') {
    const step = headIdx.step
      ? Math.round(evaluateToNumber(headIdx.step, env, 'Span step'))
      : 1;
    if (step === 0) throw new WolframError('Span step cannot be 0.');

    const rawStart = headIdx.start
      ? Math.round(evaluateToNumber(headIdx.start, env, 'Span start'))
      : step > 0
        ? 1
        : n;
    const rawEnd = headIdx.end
      ? Math.round(evaluateToNumber(headIdx.end, env, 'Span end'))
      : step > 0
        ? n
        : 1;

    const startIdx = rawStart < 0 ? n + rawStart : rawStart - 1;
    const endIdx = rawEnd < 0 ? n + rawEnd : rawEnd - 1;

    const sliced: WolframValue[] = [];
    if (step > 0) {
      for (let k = Math.max(0, startIdx); k <= Math.min(n - 1, endIdx); k += step) {
        sliced.push(rest.length > 0 ? evalPartAccess(items[k], rest, env) : items[k]);
      }
    } else {
      for (let k = Math.min(n - 1, startIdx); k >= Math.max(0, endIdx); k += step) {
        sliced.push(rest.length > 0 ? evalPartAccess(items[k], rest, env) : items[k]);
      }
    }
    return makeListValue(sliced);
  }

  if (headIdx.type === 'List') {
    const picked = headIdx.elements.map((el) => {
      const pos = resolvePos(Math.round(evaluateToNumber(el, env, 'Part index')));
      return rest.length > 0 ? evalPartAccess(items[pos], rest, env) : items[pos];
    });
    return makeListValue(picked);
  }

  const pos = resolvePos(Math.round(evaluateToNumber(headIdx, env, 'Part index')));
  return rest.length > 0 ? evalPartAccess(items[pos], rest, env) : items[pos];
}

function mutateVariable(
  name: string,
  deltaExpr: string,
  op: '+' | '-' | '*' | '/',
  env: EvalEnvironment
): { prev: WolframValue; next: WolframValue } {
  const existing = env.variables.get(name);
  if (!existing) {
    throw new WolframError(`Variable '${name}' has no assigned value to modify.`);
  }
  const prevStr = ensureScalarNerdamer(existing, `Operator '${op}='`);
  const nextStr = nerdamer(`(${prevStr})${op}(${deltaExpr})`).simplify().text();
  const nextVal = makeExprValue(nextStr);
  env.variables.set(name, nextVal);
  return { prev: existing, next: nextVal };
}

/** Evaluate a single AST node into a WolframValue */
export function evalAst(node: AstNode, env: EvalEnvironment): WolframValue {
  switch (node.type) {
    case 'Number':
      return makeExprValue(node.value);

    case 'String':
      return makeStringValue(node.value);

    case 'Pattern':
      throw new WolframError(
        `Pattern '${node.name}_' can only be used on the left-hand side of ':=' function definitions (e.g. f[${node.name}_] := ...).`
      );

    case 'Slot':
      throw new WolframError(
        `Slot '${astToWolframString(node)}' can only be used inside a pure function ending with '&' (e.g. (#^2 + 1)&).`
      );

    case 'Span':
      throw new WolframError(
        `Span '${astToWolframString(node)}' can only be used inside list indexing [[...]].`
      );

    case 'Percent': {
      const ref =
        node.mode === 'absolute'
          ? env.getOutputByIndex(node.index)
          : env.getRelativeOutput(node.depth);
      if (!ref) {
        const label =
          node.mode === 'absolute' ? `%${node.index}` : '%'.repeat(node.depth);
        throw new WolframError(
          `No previous output available for '${label}'. Evaluate a cell first.`
        );
      }
      return ref;
    }

    case 'Ident': {
      if (CONSTANT_TO_NERDAMER[node.name]) {
        return makeExprValue(CONSTANT_TO_NERDAMER[node.name]);
      }
      if (DOMAIN_OR_BOOL_LATEX[node.name]) {
        return makeSymbolLiteralValue(node.name);
      }
      const storedVar = env.variables.get(node.name);
      if (storedVar) {
        return storedVar;
      }
      return makeExprValue(toNerdamerIdentifier(node.name));
    }

    case 'List': {
      const items = node.elements.map((el) => evalAst(el, env));
      return makeListValue(items);
    }

    case 'Association': {
      const ruleVals = node.entries.map((entry) => {
        const keyStr =
          entry.key.type === 'Ident'
            ? entry.key.name
            : evalAst(entry.key, env).wolfram;
        const val = evalAst(entry.value, env);
        return makeRuleValue(keyStr, val);
      });
      return {
        kind: 'list',
        items: ruleVals,
        wolfram: `<|${ruleVals.map((r) => r.wolfram).join(', ')}|>`,
        latex: `\\left\\langle\\left|${ruleVals.map((r) => r.latex).join(',\\; ')}\\right|\\right\\rangle`,
      };
    }

    case 'AngleBracket': {
      const evalEls = node.elements.map((el) => evalAst(el, env));
      // If 2 equal-length vectors ⟨u, v⟩, compute inner product u† . v
      if (
        evalEls.length === 2 &&
        evalEls[0].kind === 'list' &&
        evalEls[1].kind === 'list'
      ) {
        const conjU = evalTranspose(evalEls[0], true, LINEAR_OP_HELPERS);
        return evalDotProduct(conjU, evalEls[1], LINEAR_OP_HELPERS);
      }
      return {
        kind: 'expr',
        wolfram: `⟨${evalEls.map((e) => e.wolfram).join(', ')}⟩`,
        latex: `\\left\\langle ${evalEls.map((e) => e.latex).join(',\\; ')} \\right\\rangle`,
      };
    }

    case 'Norm': {
      const inner = evalAst(node.arg, env);
      return evalNorm(inner, LINEAR_OP_HELPERS);
    }

    case 'Part': {
      const target = evalAst(node.target, env);
      return evalPartAccess(target, node.indices, env);
    }

    case 'Derivative': {
      const label = astToWolframString(node);
      return {
        kind: 'expr',
        wolfram: label,
        latex: `${formatSymbolToLatex(astToWolframString(node.target))}${"'".repeat(node.order)}`,
      };
    }

    case 'Function': {
      const label = astToWolframString(node);
      return {
        kind: 'expr',
        wolfram: label,
        latex: `\\text{${label}}`,
      };
    }

    case 'Invoke':
      return invokeCallable(node.callee, node.args, env);

    case 'Unary': {
      if (node.op === '++' || node.op === '--') {
        if (node.arg.type !== 'Ident') {
          throw new WolframError(`Prefix '${node.op}' requires a variable name.`);
        }
        const { next } = mutateVariable(
          node.arg.name,
          '1',
          node.op === '++' ? '+' : '-',
          env
        );
        return next;
      }

      const inner = evalAst(node.arg, env);

      if (node.op === '+') return inner;

      if (node.op === '!') {
        const b = tryEvalBoolean(inner);
        if (b !== null) return makeBoolValue(!b);
        return {
          kind: 'expr',
          wolfram: `!${inner.wolfram}`,
          latex: `\\neg (${inner.latex})`,
        };
      }

      if (node.op === '√') {
        if (inner.kind === 'list' && inner.items) {
          return makeListValue(
            inner.items.map((it) =>
              makeExprValue(nerdamer(`sqrt(${ensureScalarNerdamer(it, '√')})`).text())
            )
          );
        }
        const s = ensureScalarNerdamer(inner, '√');
        return makeExprValue(nerdamer(`sqrt(${s})`).text());
      }

      if (node.op === '±' || node.op === '∓') {
        const s = ensureScalarNerdamer(inner, node.op);
        const pos = makeExprValue(s);
        const neg = makeExprValue(nerdamer(`-(${s})`).text());
        return node.op === '±' ? makeListValue([pos, neg]) : makeListValue([neg, pos]);
      }

      // Unary minus
      if (inner.kind === 'list' && inner.items) {
        return makeListValue(
          inner.items.map((it) => {
            const s = ensureScalarNerdamer(it, 'Unary minus');
            return makeExprValue(nerdamer(`-(${s})`).text());
          })
        );
      }
      const s = ensureScalarNerdamer(inner, 'Unary minus');
      return makeExprValue(nerdamer(`-(${s})`).text());
    }

    case 'Postfix': {
      if (node.op === '=.') {
        if (node.arg.type === 'Ident') {
          env.variables.delete(node.arg.name);
          env.functions.delete(node.arg.name);
          return { kind: 'null', wolfram: 'Null', latex: '' };
        }
        if (node.arg.type === 'Call') {
          env.functions.delete(node.arg.head);
          return { kind: 'null', wolfram: 'Null', latex: '' };
        }
        throw new WolframError("Unset (=.) requires a symbol or function name (e.g. a =.).");
      }

      if (node.op === '++' || node.op === '--') {
        if (node.arg.type !== 'Ident') {
          throw new WolframError(`Postfix '${node.op}' requires a variable name.`);
        }
        const { prev } = mutateVariable(
          node.arg.name,
          '1',
          node.op === '++' ? '+' : '-',
          env
        );
        return prev;
      }

      const inner = evalAst(node.arg, env);

      if (node.op === '!') {
        const s = ensureScalarNerdamer(inner, 'Factorial');
        return makeExprValue(nerdamer(`factorial(${s})`).text());
      }

      if (node.op === '!!') {
        return evalDoubleFactorial(inner, LINEAR_OP_HELPERS);
      }

      if (node.op === 'ᵀ') {
        return evalTranspose(inner, false, LINEAR_OP_HELPERS);
      }

      if (node.op === '†') {
        return evalTranspose(inner, true, LINEAR_OP_HELPERS);
      }

      throw new WolframError(`Unsupported postfix operator '${node.op}'.`);
    }

    case 'Binary':
      return evalBinary(node, env);

    case 'Call':
      return evalCall(node, env);
  }
}

function evalBinary(
  node: Extract<AstNode, { type: 'Binary' }>,
  env: EvalEnvironment
): WolframValue {
  // Set (=)
  if (node.op === '=') {
    if (node.left.type === 'Ident') {
      if (CONSTANT_TO_NERDAMER[node.left.name] || ALL_BUILTIN_HEADS.has(node.left.name)) {
        throw new WolframError(
          `Symbol '${node.left.name}' is a protected Wolfram built-in and cannot be assigned.`
        );
      }
      const val = evalAst(node.right, env);
      env.variables.set(node.left.name, val);
      return val;
    }
    if (node.left.type === 'Call') {
      const params = extractPatternParams(node.left.args, node.left.head);
      const tempEnv: EvalEnvironment = {
        ...env,
        variables: new Map(
          [...env.variables.entries()].filter(([k]) => !params.includes(k))
        ),
      };
      const val = evalAst(node.right, tempEnv);
      const bodyProgram = parseWolfram(val.wolfram);
      env.functions.set(node.left.head, {
        params,
        bodyAst: bodyProgram.statements[0] ?? node.right,
        bodyWolfram: val.wolfram,
      });
      return val;
    }
    throw new WolframError(
      `Invalid left-hand side for '=' assignment. Expected a variable name (e.g. a = 5).`
    );
  }

  // Compound assignments: +=, -=, *=, /=
  if (
    node.op === '+=' ||
    node.op === '-=' ||
    node.op === '*=' ||
    node.op === '/='
  ) {
    if (node.left.type !== 'Ident') {
      throw new WolframError(`Operator '${node.op}' requires a variable name on the left-hand side.`);
    }
    const rhsVal = evalAst(node.right, env);
    const rhsStr = ensureScalarNerdamer(rhsVal, `Operator '${node.op}'`);
    const arithOp = node.op[0] as '+' | '-' | '*' | '/';
    const { next } = mutateVariable(node.left.name, rhsStr, arithOp, env);
    return next;
  }

  // SetDelayed (:=)
  if (node.op === ':=') {
    if (node.left.type === 'Call') {
      if (ALL_BUILTIN_HEADS.has(node.left.head)) {
        throw new WolframError(
          `Symbol '${node.left.head}' is a protected Wolfram built-in and cannot be redefined.`
        );
      }
      const params = extractPatternParams(node.left.args, node.left.head);
      env.functions.set(node.left.head, {
        params,
        bodyAst: node.right,
        bodyWolfram: astToWolframString(node.right),
      });
      return { kind: 'null', wolfram: 'Null', latex: '' };
    }
    if (node.left.type === 'Ident') {
      const val = evalAst(node.right, env);
      env.variables.set(node.left.name, val);
      return { kind: 'null', wolfram: 'Null', latex: '' };
    }
    throw new WolframError(
      `Invalid left-hand side for ':='. Use pattern syntax such as f[x_] := x^2 + 3 x.`
    );
  }

  // Functional operators: @, //, /@, @@, @@@, @*, /*
  if (node.op === '@') {
    return invokeCallable(node.left, [node.right], env);
  }
  if (node.op === '//') {
    return invokeCallable(node.right, [node.left], env);
  }
  if (node.op === '/@') {
    const listVal = evalAst(node.right, env);
    if (listVal.kind !== 'list' || !listVal.items) {
      throw new WolframError('Map (/@) expects a List on the right-hand side.');
    }
    return makeListValue(
      listVal.items.map((item) => invokeCallable(node.left, [valueToAstNode(item)], env))
    );
  }
  if (node.op === '@@') {
    const listVal = evalAst(node.right, env);
    if (listVal.kind !== 'list' || !listVal.items) {
      throw new WolframError('Apply (@@) expects a List on the right-hand side.');
    }
    return invokeCallable(node.left, listVal.items.map(valueToAstNode), env);
  }
  if (node.op === '@@@') {
    const listVal = evalAst(node.right, env);
    if (listVal.kind !== 'list' || !listVal.items) {
      throw new WolframError('MapApply (@@@) expects a List of lists on the right-hand side.');
    }
    return makeListValue(
      listVal.items.map((sub) => {
        if (sub.kind !== 'list' || !sub.items) {
          return invokeCallable(node.left, [valueToAstNode(sub)], env);
        }
        return invokeCallable(node.left, sub.items.map(valueToAstNode), env);
      })
    );
  }
  if (node.op === '@*' || node.op === '/*') {
    const label = astToWolframString(node);
    return { kind: 'expr', wolfram: label, latex: `\\text{${label}}` };
  }

  // Rule (->) and RuleDelayed (:>)
  if (node.op === '->' || node.op === ':>') {
    const lhsName =
      node.left.type === 'Ident'
        ? node.left.name
        : astToWolframString(node.left);
    const rhsVal = evalAst(node.right, env);
    return makeRuleValue(lhsName, rhsVal);
  }

  // ReplaceAll (/.) and ReplaceRepeated (//.)
  if (node.op === '/.' || node.op === '//.') {
    const applyOnce = (targetVal: WolframValue, rhsVal: WolframValue): WolframValue => {
      const directMap = extractRuleMap(rhsVal);
      if (directMap) {
        return applyReplacementRules(targetVal, directMap);
      }
      if (rhsVal.kind === 'list' && rhsVal.items) {
        const results: WolframValue[] = [];
        for (const item of rhsVal.items) {
          const subMap = extractRuleMap(item);
          if (!subMap) {
            throw new WolframError(
              `Replace operator expects a Rule (x -> val) or a list of Rules on the right-hand side.`
            );
          }
          results.push(applyReplacementRules(targetVal, subMap));
        }
        return makeListValue(results);
      }
      throw new WolframError(
        `Replace operator expects a Rule (e.g. x -> 3) or a list of Rules on the right-hand side.`
      );
    };

    let current = evalAst(node.left, env);
    const rhsVal = evalAst(node.right, env);
    if (node.op === '/.') {
      return applyOnce(current, rhsVal);
    }
    for (let iter = 0; iter < 32; iter++) {
      const next = applyOnce(current, rhsVal);
      if (next.wolfram === current.wolfram) break;
      current = next;
    }
    return current;
  }

  // Equal (==) — kept as symbolic equation for Solve/algebra compatibility!
  if (node.op === '==') {
    const lhsVal = evalAst(node.left, env);
    const rhsVal = evalAst(node.right, env);
    return makeEquationValue(lhsVal, rhsVal);
  }

  // Exact structural equality: === and =!=
  if (node.op === '===' || node.op === '=!=') {
    const l = evalAst(node.left, env);
    const r = evalAst(node.right, env);
    const same = l.wolfram === r.wolfram;
    return makeBoolValue(node.op === '===' ? same : !same);
  }

  // Numeric/symbolic comparisons: !=, <, >, <=, >=
  if (
    node.op === '!=' ||
    node.op === '<' ||
    node.op === '>' ||
    node.op === '<=' ||
    node.op === '>='
  ) {
    const l = evalAst(node.left, env);
    const r = evalAst(node.right, env);
    const ln = tryEvalRealNumber(l);
    const rn = tryEvalRealNumber(r);
    if (ln !== null && rn !== null) {
      let res = false;
      if (node.op === '!=') res = Math.abs(ln - rn) > 1e-12;
      else if (node.op === '<') res = ln < rn;
      else if (node.op === '>') res = ln > rn;
      else if (node.op === '<=') res = ln <= rn;
      else if (node.op === '>=') res = ln >= rn;
      return makeBoolValue(res);
    }
    const opTexMap: Record<string, string> = {
      '!=': '\\neq',
      '<': '<',
      '>': '>',
      '<=': '\\le',
      '>=': '\\ge',
    };
    return {
      kind: 'expr',
      wolfram: `${l.wolfram} ${node.op} ${r.wolfram}`,
      latex: `${l.latex} ${opTexMap[node.op]} ${r.latex}`,
    };
  }

  // Boolean logic: &&, ||, ⊻, ⇒, ⇔
  if (
    node.op === '&&' ||
    node.op === '||' ||
    node.op === '⊻' ||
    node.op === '⇒' ||
    node.op === '⇔'
  ) {
    const l = evalAst(node.left, env);
    const r = evalAst(node.right, env);
    const lb = tryEvalBoolean(l);
    const rb = tryEvalBoolean(r);
    if (lb !== null && rb !== null) {
      if (node.op === '&&') return makeBoolValue(lb && rb);
      if (node.op === '||') return makeBoolValue(lb || rb);
      if (node.op === '⊻') return makeBoolValue(lb !== rb);
      if (node.op === '⇒') return makeBoolValue(!lb || rb);
      if (node.op === '⇔') return makeBoolValue(lb === rb);
    }
    const texOp: Record<string, string> = {
      '&&': '\\land',
      '||': '\\lor',
      '⊻': '\\veebar',
      '⇒': '\\Rightarrow',
      '⇔': '\\Leftrightarrow',
    };
    return {
      kind: 'expr',
      wolfram: `${l.wolfram} ${node.op} ${r.wolfram}`,
      latex: `${l.latex} ${texOp[node.op]} ${r.latex}`,
    };
  }

  // Set theory operators: ∪, ∩, ∈, ∉, ⊂
  if (node.op === '∪' || node.op === '∩') {
    const l = evalAst(node.left, env);
    const r = evalAst(node.right, env);
    return evalSetBinary(node.op === '∪' ? 'Union' : 'Intersection', [l, r]);
  }
  if (node.op === '∈' || node.op === '∉') {
    const l = evalAst(node.left, env);
    const r = evalAst(node.right, env);
    return evalElementRelation(l, r, node.op === '∉');
  }
  if (node.op === '⊂') {
    const l = evalAst(node.left, env);
    const r = evalAst(node.right, env);
    if (l.kind === 'list' && r.kind === 'list' && l.items && r.items) {
      const rSet = new Set(r.items.map((x) => x.wolfram));
      return makeBoolValue(l.items.every((x) => rSet.has(x.wolfram)));
    }
    return {
      kind: 'expr',
      wolfram: `${l.wolfram} ⊂ ${r.wolfram}`,
      latex: `${l.latex} \\subset ${r.latex}`,
    };
  }

  // Extended Set & Logic Unicode Operators (evaluate on lists/booleans, graceful KaTeX symbolic fallback otherwise)
  if (
    node.op === '⊆' ||
    node.op === '⊇' ||
    node.op === '⊃' ||
    node.op === '⊊' ||
    node.op === '⊋' ||
    node.op === '⊄' ||
    node.op === '∋' ||
    node.op === '∌' ||
    node.op === '∖' ||
    node.op === '⊼' ||
    node.op === '⊽'
  ) {
    const l = evalAst(node.left, env);
    const r = evalAst(node.right, env);
    if (node.op === '⊼' || node.op === '⊽') {
      const lb = tryEvalBoolean(l);
      const rb = tryEvalBoolean(r);
      if (lb !== null && rb !== null) {
        return makeBoolValue(node.op === '⊼' ? !(lb && rb) : !(lb || rb));
      }
    }
    if ((node.op === '∋' || node.op === '∌') && l.kind === 'list' && l.items) {
      return evalElementRelation(r, l, node.op === '∌');
    }
    if (l.kind === 'list' && r.kind === 'list' && l.items && r.items) {
      const lSet = new Set(l.items.map((x) => x.wolfram));
      const rSet = new Set(r.items.map((x) => x.wolfram));
      if (node.op === '⊆') return makeBoolValue(l.items.every((x) => rSet.has(x.wolfram)));
      if (node.op === '⊇') return makeBoolValue(r.items.every((x) => lSet.has(x.wolfram)));
      if (node.op === '⊄') return makeBoolValue(!l.items.every((x) => rSet.has(x.wolfram)));
      if (node.op === '⊊') {
        return makeBoolValue(l.items.every((x) => rSet.has(x.wolfram)) && lSet.size < rSet.size);
      }
      if (node.op === '⊃' || node.op === '⊋') {
        return makeBoolValue(r.items.every((x) => lSet.has(x.wolfram)) && rSet.size < lSet.size);
      }
      if (node.op === '∖') {
        return makeListValue(l.items.filter((x) => !rSet.has(x.wolfram)));
      }
    }
    return {
      kind: 'expr',
      wolfram: `${l.wolfram} ${node.op} ${r.wolfram}`,
      latex: `${l.latex} ${SYMBOLIC_INFIX_LATEX[node.op]} ${r.latex}`,
    };
  }

  // Symbolic relations & universal Unicode infix operators
  if (node.op === '∝' || node.op === '≈' || node.op === '⊕' || SYMBOLIC_INFIX_LATEX[node.op]) {
    const l = evalAst(node.left, env);
    const r = evalAst(node.right, env);
    const texOp =
      node.op === '∝'
        ? '\\propto'
        : node.op === '≈'
          ? '\\approx'
          : node.op === '⊕'
            ? '\\oplus'
            : SYMBOLIC_INFIX_LATEX[node.op];
    return {
      kind: 'expr',
      wolfram: `${l.wolfram} ${node.op} ${r.wolfram}`,
      latex: `${l.latex} ${texOp} ${r.latex}`,
    };
  }

  // PlusMinus (±) & MinusPlus (∓)
  if (node.op === '±' || node.op === '∓') {
    const l = evalAst(node.left, env);
    const r = evalAst(node.right, env);
    const ls = ensureScalarNerdamer(l, node.op);
    const rs = ensureScalarNerdamer(r, node.op);
    const plus = makeExprValue(nerdamer(`(${ls})+(${rs})`).simplify().text());
    const minus = makeExprValue(nerdamer(`(${ls})-(${rs})`).simplify().text());
    return node.op === '±' ? makeListValue([plus, minus]) : makeListValue([minus, plus]);
  }

  // Vector & matrix products: . (Dot), × (Cross), ⊗ (TensorProduct)
  if (node.op === '.') {
    return evalDotProduct(evalAst(node.left, env), evalAst(node.right, env), LINEAR_OP_HELPERS);
  }
  if (node.op === '×') {
    return evalCrossProduct(evalAst(node.left, env), evalAst(node.right, env), LINEAR_OP_HELPERS);
  }
  if (node.op === '⊗') {
    return evalTensorProduct(evalAst(node.left, env), evalAst(node.right, env), LINEAR_OP_HELPERS);
  }

  // Arithmetic (+, -, *, /, ^)
  const leftVal = evalAst(node.left, env);
  const rightVal = evalAst(node.right, env);

  if (leftVal.kind === 'list' || rightVal.kind === 'list') {
    return threadBinaryOverLists(node.op as '+' | '-' | '*' | '/' | '^', leftVal, rightVal);
  }

  const lStr = ensureScalarNerdamer(leftVal, `Operator '${node.op}'`);
  const rStr = ensureScalarNerdamer(rightVal, `Operator '${node.op}'`);

  if (node.op === '/') {
    const rSimplified = nerdamer(rStr).simplify().text();
    if (rSimplified === '0') {
      throw new WolframError('Division by zero (ComplexInfinity).', {
        title: 'Division by Zero',
      });
    }
  }

  const combined = nerdamer(`(${lStr})${node.op}(${rStr})`);
  return makeExprValue(combined.text());
}

function evalSetBinary(mode: 'Union' | 'Intersection', vals: WolframValue[]): WolframValue {
  if (vals.every((v) => v.kind === 'list' && v.items)) {
    if (mode === 'Union') {
      const seen = new Map<string, WolframValue>();
      for (const v of vals) {
        for (const item of v.items!) {
          if (!seen.has(item.wolfram)) seen.set(item.wolfram, item);
        }
      }
      return makeListValue(Array.from(seen.values()));
    }
    if (vals.length === 0) return makeListValue([]);
    const [first, ...others] = vals;
    const otherSets = others.map((v) => new Set(v.items!.map((i) => i.wolfram)));
    const seen = new Set<string>();
    const kept: WolframValue[] = [];
    for (const item of first.items!) {
      if (!seen.has(item.wolfram) && otherSets.every((s) => s.has(item.wolfram))) {
        seen.add(item.wolfram);
        kept.push(item);
      }
    }
    return makeListValue(kept);
  }
  const texOp = mode === 'Union' ? '\\cup' : '\\cap';
  return {
    kind: 'expr',
    wolfram: `${mode}[${vals.map((v) => v.wolfram).join(', ')}]`,
    latex: vals.map((v) => v.latex).join(` ${texOp} `),
  };
}

function evalElementRelation(el: WolframValue, domain: WolframValue, negated: boolean): WolframValue {
  if (domain.kind === 'list' && domain.items) {
    const inside = domain.items.some((it) => it.wolfram === el.wolfram);
    return makeBoolValue(negated ? !inside : inside);
  }
  const num = tryEvalRealNumber(el);
  if (num !== null) {
    if (domain.wolfram === 'Reals' || domain.wolfram === 'Complexes') {
      return makeBoolValue(!negated);
    }
    if (domain.wolfram === 'Integers') {
      const isInt = Math.abs(num - Math.round(num)) < 1e-12;
      return makeBoolValue(negated ? !isInt : isInt);
    }
  }
  if (domain.wolfram === 'Complexes' && el.kind === 'expr' && el.nerdamer && /\bi\b/.test(el.nerdamer)) {
    return makeBoolValue(!negated);
  }
  return {
    kind: 'expr',
    wolfram: `${el.wolfram} ${negated ? '∉' : '∈'} ${domain.wolfram}`,
    latex: `${el.latex} ${negated ? '\\notin' : '\\in'} ${domain.latex}`,
  };
}

function threadBinaryOverLists(
  op: '+' | '-' | '*' | '/' | '^',
  left: WolframValue,
  right: WolframValue
): WolframValue {
  if (left.kind === 'list' && right.kind === 'list' && left.items && right.items) {
    if (left.items.length !== right.items.length) {
      throw new WolframError(
        `Lists of unequal lengths (${left.items.length} and ${right.items.length}) cannot be combined with '${op}'.`
      );
    }
    return makeListValue(
      left.items.map((l, idx) => threadBinaryOverLists(op, l, right.items![idx]))
    );
  }
  if (left.kind === 'list' && left.items) {
    return makeListValue(
      left.items.map((l) => threadBinaryOverLists(op, l, right))
    );
  }
  if (right.kind === 'list' && right.items) {
    return makeListValue(
      right.items.map((r) => threadBinaryOverLists(op, left, r))
    );
  }
  const lStr = ensureScalarNerdamer(left, `Operator '${op}'`);
  const rStr = ensureScalarNerdamer(right, `Operator '${op}'`);
  return makeExprValue(nerdamer(`(${lStr})${op}(${rStr})`).text());
}

function extractPatternParams(args: AstNode[], fnName: string): string[] {
  if (args.length === 0) {
    throw new WolframError(`Function '${fnName}' requires at least one parameter pattern (e.g. ${fnName}[x_] := ...).`);
  }
  return args.map((arg) => {
    if (arg.type !== 'Pattern') {
      throw new WolframError(
        `Function definition '${fnName}[...]' requires underscore pattern arguments (e.g. ${fnName}[x_] := ...).`
      );
    }
    return arg.name;
  });
}

// ---------------------------------------------------------------------------
// Vector Calculus Commands: Grad, Div, Curl, Laplacian
// ---------------------------------------------------------------------------

function extractVarList(node: AstNode, cmd: string): string[] {
  if (node.type !== 'List' || node.elements.length === 0) {
    throw new WolframError(`${cmd} expects a list of variables such as {x, y, z}.`);
  }
  return node.elements.map((el) => {
    if (el.type !== 'Ident') {
      throw new WolframError(`${cmd} coordinate list must contain variable symbols.`);
    }
    return el.name;
  });
}

function evalGrad(args: AstNode[], env: EvalEnvironment): WolframValue {
  if (args.length !== 2) {
    throw new WolframError('Grad requires 2 arguments: Grad[f, {x, y, z}].');
  }
  const vars = extractVarList(args[1], 'Grad');
  const localEnv = createUnboundEnv(env, vars);
  const fStr = ensureScalarNerdamer(evalAst(args[0], localEnv), 'Grad');
  return makeListValue(
    vars.map((v) => makeExprValue(nerdamer.diff(fStr, toNerdamerIdentifier(v)).text()))
  );
}

function evalDiv(args: AstNode[], env: EvalEnvironment): WolframValue {
  if (args.length !== 2) {
    throw new WolframError('Div requires 2 arguments: Div[{fx, fy, fz}, {x, y, z}].');
  }
  const vars = extractVarList(args[1], 'Div');
  const localEnv = createUnboundEnv(env, vars);
  const field = evalAst(args[0], localEnv);
  if (field.kind !== 'list' || !field.items || field.items.length !== vars.length) {
    throw new WolframError(
      `Div expects a vector field of length ${vars.length} matching {${vars.join(', ')}}.`
    );
  }
  const terms = field.items.map((comp, idx) => {
    const s = ensureScalarNerdamer(comp, 'Div');
    return `(${nerdamer.diff(s, toNerdamerIdentifier(vars[idx])).text()})`;
  });
  return makeExprValue(nerdamer(terms.join('+')).simplify().text());
}

function evalCurl(args: AstNode[], env: EvalEnvironment): WolframValue {
  if (args.length !== 2) {
    throw new WolframError('Curl requires 2 arguments: Curl[{fx, fy, fz}, {x, y, z}].');
  }
  const vars = extractVarList(args[1], 'Curl');
  if (vars.length !== 3) {
    throw new WolframError('Curl expects 3 coordinate variables {x, y, z}.');
  }
  const localEnv = createUnboundEnv(env, vars);
  const field = evalAst(args[0], localEnv);
  if (field.kind !== 'list' || !field.items || field.items.length !== 3) {
    throw new WolframError('Curl expects a 3D vector field {fx, fy, fz}.');
  }
  const [fx, fy, fz] = field.items.map((c) => ensureScalarNerdamer(c, 'Curl'));
  const [vx, vy, vz] = vars.map(toNerdamerIdentifier);
  const c1 = nerdamer(`(${nerdamer.diff(fz, vy).text()})-(${nerdamer.diff(fy, vz).text()})`).simplify().text();
  const c2 = nerdamer(`(${nerdamer.diff(fx, vz).text()})-(${nerdamer.diff(fz, vx).text()})`).simplify().text();
  const c3 = nerdamer(`(${nerdamer.diff(fy, vx).text()})-(${nerdamer.diff(fx, vy).text()})`).simplify().text();
  return makeListValue([makeExprValue(c1), makeExprValue(c2), makeExprValue(c3)]);
}

function evalLaplacian(args: AstNode[], env: EvalEnvironment): WolframValue {
  if (args.length !== 2) {
    throw new WolframError('Laplacian requires 2 arguments: Laplacian[f, {x, y, z}].');
  }
  const vars = extractVarList(args[1], 'Laplacian');
  const localEnv = createUnboundEnv(env, vars);
  const fStr = ensureScalarNerdamer(evalAst(args[0], localEnv), 'Laplacian');
  const terms = vars.map((v) => `(${nerdamer.diff(fStr, toNerdamerIdentifier(v), 2).text()})`);
  return makeExprValue(nerdamer(terms.join('+')).simplify().text());
}

// ---------------------------------------------------------------------------
// Function Calls & Core Wolfram Commands
// ---------------------------------------------------------------------------

function evalCall(
  node: Extract<AstNode, { type: 'Call' }>,
  env: EvalEnvironment
): WolframValue {
  const { head, args } = node;

  // 1. Check user-defined functions or stored InterpolatingFunction variables first
  const storedVar = env.variables.get(head);
  if (storedVar?.kind === 'interpolating' && storedVar.interpolatingData && args.length === 1) {
    const xVal = tryEvalRealNumber(evalAst(args[0], env));
    if (xVal !== null) {
      const yVal = storedVar.interpolatingData.evaluateAt(xVal);
      if (yVal !== null) {
        return makeExprValue(String(Number(yVal.toPrecision(8))));
      }
    }
    return storedVar;
  }

  const userFn = env.functions.get(head);
  if (userFn) {
    if (args.length !== userFn.params.length) {
      throw new WolframError(
        `Function '${head}' expects ${userFn.params.length} argument(s), received ${args.length}.`
      );
    }
    const argValues = args.map((arg) => evalAst(arg, env));
    const bindings = new Map<string, AstNode>();
    userFn.params.forEach((param, idx) => {
      const parsedVal = parseWolfram(argValues[idx].wolfram);
      bindings.set(param, parsedVal.statements[0] ?? args[idx]);
    });
    const substitutedBody = substituteAst(userFn.bodyAst, bindings);
    return evalAst(substitutedBody, env);
  }

  // 2. Enforce strict Wolfram capitalization for built-in functions
  if (LOWERCASE_BUILTIN_SUGGESTIONS[head]) {
    const proper = LOWERCASE_BUILTIN_SUGGESTIONS[head];
    throw new WolframError(
      `Built-in functions must be capitalized in Wolfram Language: use '${proper}[...]' instead of '${head}[...]'.`
    );
  }
  if (head === 'd' && args.length >= 2) {
    throw new WolframError(
      `Built-in functions must be capitalized in Wolfram Language: use 'D[expr, x]' instead of 'd[...]'.`
    );
  }
  if (head === 'n' && (args.length === 1 || args.length === 2)) {
    throw new WolframError(
      `Built-in functions must be capitalized in Wolfram Language: use 'N[expr]' instead of 'n[...]'.`
    );
  }

  // 3. Built-in Math Functions
  if (MATH_FUNCTION_MAP[head]) {
    const nerdFn = MATH_FUNCTION_MAP[head];

    if (head === 'Log' && args.length === 2) {
      const baseStr = ensureScalarNerdamer(evalAst(args[0], env), 'Log');
      const valStr = ensureScalarNerdamer(evalAst(args[1], env), 'Log');
      const res = nerdamer(`log(${valStr})/log(${baseStr})`).simplify();
      return makeExprValue(res.text());
    }

    const evalArgs = args.map((a) => evalAst(a, env));

    if (evalArgs.length === 1 && evalArgs[0].kind === 'list' && evalArgs[0].items) {
      return makeListValue(
        evalArgs[0].items.map((item) => {
          const s = ensureScalarNerdamer(item, head);
          return makeExprValue(nerdamer(`${nerdFn}(${s})`).text());
        })
      );
    }

    const argStrs = evalArgs.map((a) => ensureScalarNerdamer(a, head));
    const res = nerdamer(`${nerdFn}(${argStrs.join(',')})`);
    return makeExprValue(res.text());
  }

  // 4. Core Symbolic, Functional, Linear Algebra & Visualization Commands
  switch (head) {
    case 'D':
      return evalDerivative(args, env);
    case 'Integrate':
    case 'ContourIntegrate':
      return evalIntegrate(args, env);
    case 'Limit':
      return evalLimit(args, env);
    case 'Series':
      return evalSeries(args, env);
    case 'Normal':
      return evalNormal(args, env);
    case 'Simplify':
      return evalSimplify(args, env, false);
    case 'FullSimplify':
      return evalSimplify(args, env, true);
    case 'Expand':
      return evalExpand(args, env);
    case 'Factor':
      return evalFactor(args, env);
    case 'Solve':
      return evalSolve(args, env, false);
    case 'NSolve':
      return evalSolve(args, env, true);
    case 'N':
      return evalN(args, env);
    case 'Table':
      return evalTable(args, env);
    case 'Sum':
      return evalSumOrProduct(args, env, 'sum');
    case 'Product':
      return evalSumOrProduct(args, env, 'product');
    case 'Apart':
      return evalApart(args, env);
    case 'Together':
      return evalSimplify(args, env, false);
    case 'TrigExpand':
      return evalExpand(args, env);
    case 'TrigReduce':
      return evalSimplify(args, env, true);
    case 'Clear':
      return evalClear(args, env);

    // Arithmetic & List heads (enable `Plus @@ {1, 2, 3}`, `Times @@ {2, 3, 4}`, etc.)
    case 'Plus': {
      if (args.length === 0) return makeExprValue('0');
      let acc = evalAst(args[0], env);
      for (let i = 1; i < args.length; i++) {
        const r = evalAst(args[i], env);
        acc =
          acc.kind === 'list' || r.kind === 'list'
            ? threadBinaryOverLists('+', acc, r)
            : makeExprValue(
                nerdamer(`(${ensureScalarNerdamer(acc, 'Plus')})+(${ensureScalarNerdamer(r, 'Plus')})`).text()
              );
      }
      return acc;
    }
    case 'Times': {
      if (args.length === 0) return makeExprValue('1');
      let acc = evalAst(args[0], env);
      for (let i = 1; i < args.length; i++) {
        const r = evalAst(args[i], env);
        acc =
          acc.kind === 'list' || r.kind === 'list'
            ? threadBinaryOverLists('*', acc, r)
            : makeExprValue(
                nerdamer(`(${ensureScalarNerdamer(acc, 'Times')})*(${ensureScalarNerdamer(r, 'Times')})`).text()
              );
      }
      return acc;
    }
    case 'Power': {
      if (args.length !== 2) throw new WolframError('Power expects 2 arguments: Power[a, b].');
      const l = evalAst(args[0], env);
      const r = evalAst(args[1], env);
      return makeExprValue(
        nerdamer(`(${ensureScalarNerdamer(l, 'Power')})^(${ensureScalarNerdamer(r, 'Power')})`).text()
      );
    }
    case 'List':
      return makeListValue(args.map((a) => evalAst(a, env)));
    case 'Length': {
      if (args.length !== 1) throw new WolframError('Length expects 1 argument.');
      const v = evalAst(args[0], env);
      return makeExprValue(String(v.kind === 'list' && v.items ? v.items.length : 0));
    }
    case 'First': {
      if (args.length !== 1) throw new WolframError('First expects 1 argument.');
      const v = evalAst(args[0], env);
      if (v.kind !== 'list' || !v.items || v.items.length === 0) {
        throw new WolframError('First expects a non-empty List.');
      }
      return v.items[0];
    }
    case 'Last': {
      if (args.length !== 1) throw new WolframError('Last expects 1 argument.');
      const v = evalAst(args[0], env);
      if (v.kind !== 'list' || !v.items || v.items.length === 0) {
        throw new WolframError('Last expects a non-empty List.');
      }
      return v.items[v.items.length - 1];
    }
    case 'Rest': {
      if (args.length !== 1) throw new WolframError('Rest expects 1 argument.');
      const v = evalAst(args[0], env);
      if (v.kind !== 'list' || !v.items) throw new WolframError('Rest expects a List.');
      return makeListValue(v.items.slice(1));
    }
    case 'Most': {
      if (args.length !== 1) throw new WolframError('Most expects 1 argument.');
      const v = evalAst(args[0], env);
      if (v.kind !== 'list' || !v.items) throw new WolframError('Most expects a List.');
      return makeListValue(v.items.slice(0, -1));
    }
    case 'Reverse': {
      if (args.length !== 1) throw new WolframError('Reverse expects 1 argument.');
      const v = evalAst(args[0], env);
      if (v.kind !== 'list' || !v.items) throw new WolframError('Reverse expects a List.');
      return makeListValue([...v.items].reverse());
    }
    case 'Sort': {
      if (args.length !== 1) throw new WolframError('Sort expects 1 argument.');
      const v = evalAst(args[0], env);
      if (v.kind !== 'list' || !v.items) throw new WolframError('Sort expects a List.');
      const copy = [...v.items].sort((a, b) => {
        const an = tryEvalRealNumber(a);
        const bn = tryEvalRealNumber(b);
        if (an !== null && bn !== null) return an - bn;
        return a.wolfram.localeCompare(b.wolfram);
      });
      return makeListValue(copy);
    }
    case 'Total': {
      if (args.length !== 1) throw new WolframError('Total expects 1 argument.');
      const v = evalAst(args[0], env);
      if (v.kind !== 'list' || !v.items) throw new WolframError('Total expects a List.');
      if (v.items.length === 0) return makeExprValue('0');
      return evalCall({ type: 'Call', head: 'Plus', args: v.items.map(valueToAstNode) }, env);
    }
    case 'Range': {
      if (args.length < 1 || args.length > 3) {
        throw new WolframError('Range expects 1 to 3 arguments: Range[n], Range[a, b], or Range[a, b, step].');
      }
      const min = args.length === 1 ? 1 : evaluateToNumber(args[0], env, 'Range min');
      const max = evaluateToNumber(args[args.length === 1 ? 0 : 1], env, 'Range max');
      const step = args.length === 3 ? evaluateToNumber(args[2], env, 'Range step') : 1;
      if (step === 0) throw new WolframError('Range step cannot be 0.');
      const out: WolframValue[] = [];
      for (let k = 0; k < 500; k++) {
        const cur = min + k * step;
        if (step > 0 && cur > max + 1e-9) break;
        if (step < 0 && cur < max - 1e-9) break;
        out.push(makeExprValue(String(Number(cur.toPrecision(12)))));
      }
      return makeListValue(out);
    }
    case 'Part': {
      if (args.length < 2) throw new WolframError('Part expects Part[list, index].');
      return evalPartAccess(evalAst(args[0], env), args.slice(1), env);
    }

    // Functional built-ins
    case 'Map': {
      if (args.length !== 2) throw new WolframError('Map expects 2 arguments: Map[f, list].');
      return evalBinary({ type: 'Binary', op: '/@', left: args[0], right: args[1] }, env);
    }
    case 'Apply': {
      if (args.length !== 2) throw new WolframError('Apply expects 2 arguments: Apply[f, list].');
      return evalBinary({ type: 'Binary', op: '@@', left: args[0], right: args[1] }, env);
    }
    case 'Function': {
      const fnNode = parseFunctionCallNode(args);
      return evalAst(fnNode, env);
    }

    // Linear Algebra & Vector Calculus
    case 'Dot': {
      if (args.length < 2) throw new WolframError('Dot expects at least 2 arguments.');
      let acc = evalAst(args[0], env);
      for (let i = 1; i < args.length; i++) {
        acc = evalDotProduct(acc, evalAst(args[i], env), LINEAR_OP_HELPERS);
      }
      return acc;
    }
    case 'Cross': {
      if (args.length !== 2) throw new WolframError('Cross expects 2 3D vectors: Cross[u, v].');
      return evalCrossProduct(evalAst(args[0], env), evalAst(args[1], env), LINEAR_OP_HELPERS);
    }
    case 'Norm': {
      if (args.length !== 1) throw new WolframError('Norm expects 1 argument: Norm[v].');
      return evalNorm(evalAst(args[0], env), LINEAR_OP_HELPERS);
    }
    case 'Transpose': {
      if (args.length !== 1) throw new WolframError('Transpose expects 1 argument: Transpose[M].');
      return evalTranspose(evalAst(args[0], env), false, LINEAR_OP_HELPERS);
    }
    case 'ConjugateTranspose': {
      if (args.length !== 1) {
        throw new WolframError('ConjugateTranspose expects 1 argument: ConjugateTranspose[M].');
      }
      return evalTranspose(evalAst(args[0], env), true, LINEAR_OP_HELPERS);
    }
    case 'Det': {
      if (args.length !== 1) throw new WolframError('Det expects 1 argument: Det[M].');
      return evalDet(evalAst(args[0], env), LINEAR_OP_HELPERS);
    }
    case 'Inverse': {
      if (args.length !== 1) throw new WolframError('Inverse expects 1 argument: Inverse[M].');
      return evalInverse(evalAst(args[0], env), LINEAR_OP_HELPERS);
    }
    case 'TensorProduct': {
      if (args.length !== 2) throw new WolframError('TensorProduct expects 2 arguments.');
      return evalTensorProduct(evalAst(args[0], env), evalAst(args[1], env), LINEAR_OP_HELPERS);
    }
    case 'Grad':
      return evalGrad(args, env);
    case 'Div':
      return evalDiv(args, env);
    case 'Curl':
      return evalCurl(args, env);
    case 'Laplacian':
      return evalLaplacian(args, env);

    // Logic & Sets
    case 'Not': {
      if (args.length !== 1) throw new WolframError('Not expects 1 argument.');
      return evalAst({ type: 'Unary', op: '!', arg: args[0] }, env);
    }
    case 'And': {
      if (args.length < 2) throw new WolframError('And expects at least 2 arguments.');
      const vals = args.map((a) => evalAst(a, env));
      const bools = vals.map(tryEvalBoolean);
      if (bools.every((b) => b !== null)) return makeBoolValue(bools.every(Boolean));
      return {
        kind: 'expr',
        wolfram: vals.map((v) => v.wolfram).join(' && '),
        latex: vals.map((v) => v.latex).join(' \\land '),
      };
    }
    case 'Or': {
      if (args.length < 2) throw new WolframError('Or expects at least 2 arguments.');
      const vals = args.map((a) => evalAst(a, env));
      const bools = vals.map(tryEvalBoolean);
      if (bools.every((b) => b !== null)) return makeBoolValue(bools.some(Boolean));
      return {
        kind: 'expr',
        wolfram: vals.map((v) => v.wolfram).join(' || '),
        latex: vals.map((v) => v.latex).join(' \\lor '),
      };
    }
    case 'Xor': {
      if (args.length < 2) throw new WolframError('Xor expects at least 2 arguments.');
      const vals = args.map((a) => evalAst(a, env));
      const bools = vals.map(tryEvalBoolean);
      if (bools.every((b) => b !== null)) {
        const count = bools.filter(Boolean).length;
        return makeBoolValue(count % 2 === 1);
      }
      return {
        kind: 'expr',
        wolfram: `Xor[${vals.map((v) => v.wolfram).join(', ')}]`,
        latex: vals.map((v) => v.latex).join(' \\veebar '),
      };
    }
    case 'Implies': {
      if (args.length !== 2) throw new WolframError('Implies expects 2 arguments.');
      return evalBinary({ type: 'Binary', op: '⇒', left: args[0], right: args[1] }, env);
    }
    case 'Equivalent': {
      if (args.length !== 2) throw new WolframError('Equivalent expects 2 arguments.');
      return evalBinary({ type: 'Binary', op: '⇔', left: args[0], right: args[1] }, env);
    }
    case 'ForAll':
    case 'Exists':
    case 'NotExists': {
      if (args.length < 1 || args.length > 2) {
        throw new WolframError(`${head} expects 1 or 2 arguments: ${head}[x, expr].`);
      }
      const sym =
        head === 'ForAll' ? '\\forall' : head === 'Exists' ? '\\exists' : '\\nexists';
      const boundNames: string[] = [];
      if (args[0].type === 'Ident') boundNames.push(args[0].name);
      else if (args[0].type === 'Binary' && args[0].left.type === 'Ident') {
        boundNames.push(args[0].left.name);
      }
      const qEnv = createUnboundEnv(env, boundNames);
      const vVal =
        args[0].type === 'Ident'
          ? { wolfram: args[0].name, latex: formatSymbolToLatex(args[0].name) }
          : evalAst(args[0], qEnv);
      if (args.length === 1) {
        return {
          kind: 'expr',
          wolfram: `${head}[${vVal.wolfram}]`,
          latex: `${sym} ${vVal.latex}`,
        };
      }
      const bodyVal = evalAst(args[1], qEnv);
      return {
        kind: 'expr',
        wolfram: `${head}[${vVal.wolfram}, ${bodyVal.wolfram}]`,
        latex: `${sym} ${vVal.latex},\\; ${bodyVal.latex}`,
      };
    }
    case 'Union':
      return evalSetBinary('Union', args.map((a) => evalAst(a, env)));
    case 'Intersection':
      return evalSetBinary('Intersection', args.map((a) => evalAst(a, env)));
    case 'Element': {
      if (args.length !== 2) throw new WolframError('Element expects 2 arguments: Element[x, domain].');
      return evalElementRelation(evalAst(args[0], env), evalAst(args[1], env), false);
    }
    case 'Subset': {
      if (args.length !== 2) throw new WolframError('Subset expects 2 arguments: Subset[A, B].');
      return evalBinary({ type: 'Binary', op: '⊂', left: args[0], right: args[1] }, env);
    }

    // Visualization & Interactive Modeling
    case 'Plot':
      return evalPlot(args, env);
    case 'ParametricPlot':
      return evalParametricPlot(args, env);
    case 'Plot3D':
      return evalSurfacePlot(args, env, 'plot3d');
    case 'ContourPlot':
      return evalSurfacePlot(args, env, 'contour');
    case 'Manipulate':
      return evalManipulate(args, env);
    default: {
      // Check comprehensive Wolfram Language command engine
      const extResult = evalExtendedCommand(head, args, env, ENGINE_BRIDGE);
      if (extResult !== null) {
        return extResult;
      }

      // Graceful Mathematica fallback: return any capitalized symbolic head cleanly unevaluated
      if (/^[A-Z]/.test(head)) {
        const evaluatedArgs = args.map((a) => evalAst(a, env));
        return makeUnevaluatedSymbolicCall(head, evaluatedArgs);
      }

      throw new WolframError(
        `Unknown function '${head}'. Define it with '${head}[x_] := ...' or capitalize built-in Wolfram functions.`,
        {
          title: 'Unknown Function',
          suggestion: `Define '${head}[x_] := ...' first, or capitalize built-in Wolfram functions.`,
        }
      );
    }
  }
}

const ENGINE_BRIDGE: WolframEngineBridge = {
  evalAst,
  invokeCallable,
  parseWolfram,
  substituteAst,
  astToWolframString,
  createUnboundEnv,
  makeExprValue,
  makeBoolValue,
  makeListValue,
  makeRuleValue,
  makeEquationValue,
  makeStringValue,
  makePlotValue,
  ensureScalarNerdamer,
  toNerdamerIdentifier,
  tryEvalRealNumber,
  tryEvalBoolean,
  evaluateToNumber,
  valueToAstNode,
  evalSolve,
  evalLimit,
  evalSimplify,
  parseRangeSpec,
  evalNorm: (val: WolframValue) => evalNorm(val, LINEAR_OP_HELPERS),
};

// --- D[expr, x], D[expr, {x, n}], D[expr, x, y] ---
function evalDerivative(args: AstNode[], env: EvalEnvironment): WolframValue {
  if (args.length < 2) {
    throw new WolframError('D requires at least 2 arguments: D[expr, x] or D[expr, {x, n}].');
  }
  const targetVal = evalAst(args[0], env);
  let current = ensureScalarNerdamer(targetVal, 'D');

  for (let i = 1; i < args.length; i++) {
    const spec = args[i];
    if (spec.type === 'Ident') {
      const v = toNerdamerIdentifier(spec.name);
      current = nerdamer.diff(current, v).text();
    } else if (spec.type === 'List' && spec.elements.length === 2) {
      const varNode = spec.elements[0];
      if (varNode.type !== 'Ident') {
        throw new WolframError('D[expr, {x, n}] expects a variable name as the first element of {x, n}.');
      }
      const v = toNerdamerIdentifier(varNode.name);
      const order = Math.round(evaluateToNumber(spec.elements[1], env, 'Derivative order'));
      if (order < 0) {
        throw new WolframError('Derivative order n in D[expr, {x, n}] must be a non-negative integer.');
      }
      if (order > 0) {
        current = nerdamer.diff(current, v, order).text();
      }
    } else {
      throw new WolframError('Invalid differentiation variable specification. Use D[expr, x] or D[expr, {x, n}].');
    }
  }

  return makeExprValue(current);
}

// --- Integrate[expr, x] and Integrate[expr, {x, a, b}] ---
function evalIntegrate(args: AstNode[], env: EvalEnvironment): WolframValue {
  if (args.length < 2) {
    throw new WolframError(
      'Integrate requires at least 2 arguments: Integrate[expr, x] or Integrate[expr, {x, a, b}].'
    );
  }

  let currentVal = evalAst(args[0], env);

  // Process integration variables (innermost-to-outermost or left-to-right for single/multi integrals)
  for (let i = args.length - 1; i >= 1; i--) {
    const spec = args[i];
    const integrand = ensureScalarNerdamer(currentVal, 'Integrate');

    if (spec.type === 'Ident') {
      const v = toNerdamerIdentifier(spec.name);
      const result = nerdamer.integrate(integrand, v);
      currentVal = makeExprValue(result.text());
    } else if (spec.type === 'List' && spec.elements.length === 3) {
      const varNode = spec.elements[0];
      if (varNode.type !== 'Ident') {
        throw new WolframError('Integrate[expr, {x, a, b}] expects a variable symbol as the first list element.');
      }
      const v = toNerdamerIdentifier(varNode.name);
      const lowerVal = evalAst(spec.elements[1], env);
      const upperVal = evalAst(spec.elements[2], env);
      const lowerStr = ensureScalarNerdamer(lowerVal, 'Lower bound');
      const upperStr = ensureScalarNerdamer(upperVal, 'Upper bound');

      currentVal = computeDefiniteIntegral(integrand, v, lowerStr, upperStr);
    } else {
      throw new WolframError(
        'Invalid integration specification. Use Integrate[expr, x] or Integrate[expr, {x, a, b}].'
      );
    }
  }

  return currentVal;
}

function computeDefiniteIntegral(
  integrand: string,
  v: string,
  lower: string,
  upper: string
): WolframValue {
  // Attempt exact symbolic integration via Fundamental Theorem of Calculus first
  try {
    const anti = nerdamer.integrate(integrand, v);
    const antiText = anti.text();
    if (!isUnevaluatedIntegral(antiText)) {
      const evalBound = (bound: string): string => {
        if (bound === 'Infinity' || bound === '-Infinity') {
          const lim = nerdamer.limit(antiText, v, bound).text();
          if (/\blimit\s*\(/i.test(lim)) {
            throw new Error('Symbolic limit at infinity unresolved');
          }
          return lim;
        }
        return anti.subst(v, bound).text();
      };

      const upperEval = evalBound(upper);
      const lowerEval = evalBound(lower);
      const diffExpr = nerdamer(`(${upperEval}) - (${lowerEval})`).simplify();
      const diffText = diffExpr.text();
      if (diffText && !/NaN|undefined/i.test(diffText)) {
        return makeExprValue(diffText);
      }
    }
  } catch {
    // Fall back to numerical definite integration
  }

  // Numerical fallback via nerdamer.defint
  try {
    const numResult = nerdamer.defint(integrand, v, lower, upper);
    const rounded = roundNumericLiterals(numResult.text(), 8);
    return makeExprValue(rounded);
  } catch (err) {
    throw new WolframError(
      `Could not evaluate definite integral: ${err instanceof Error ? err.message : String(err)}`
    );
  }
}

// --- Limit[expr, x -> val] ---
function evalLimit(args: AstNode[], env: EvalEnvironment): WolframValue {
  if (args.length < 2) {
    throw new WolframError('Limit requires 2 arguments: Limit[expr, x -> val].');
  }
  const ruleNode = args[1];
  if (ruleNode.type !== 'Binary' || ruleNode.op !== '->' || ruleNode.left.type !== 'Ident') {
    throw new WolframError('Second argument of Limit must be a Rule: Limit[expr, x -> val].');
  }

  const varName = ruleNode.left.name;
  // Keep limit variable unbound while evaluating expr
  const localEnv: EvalEnvironment = {
    ...env,
    variables: new Map([...env.variables.entries()].filter(([k]) => k !== varName)),
  };
  const exprStr = ensureScalarNerdamer(evalAst(args[0], localEnv), 'Limit');
  const targetStr = ensureScalarNerdamer(evalAst(ruleNode.right, env), 'Limit target');
  const nerdVar = toNerdamerIdentifier(varName);

  // Optional Direction -> -1 / "FromAbove" (right) or Direction -> 1 / "FromBelow" (left)
  let dir: 'both' | 'left' | 'right' = 'both';
  if (args.length >= 3 && args[2].type === 'Binary' && args[2].op === '->') {
    const dirNode = args[2].right;
    if (dirNode.type === 'String') {
      const s = dirNode.value.toLowerCase();
      if (s === 'fromabove' || s === 'right') dir = 'right';
      else if (s === 'frombelow' || s === 'left') dir = 'left';
    } else {
      const dVal = evaluateToNumber(dirNode, env, 'Direction');
      if (dVal < 0) dir = 'right';
      else if (dVal > 0) dir = 'left';
    }
  }

  const res = nerdamer.limit(exprStr, nerdVar, targetStr);
  const resText = res.text();

  // For one-sided limits (`Direction -> -1` from above or `Direction -> 1` from below),
  // nerdamer.limit ignores direction on poles like 1/x -> 0+; probe numerically to get exact signed Infinity or value.
  if (dir === 'right' || dir === 'left') {
    const targetNum = tryEvalRealNumber(evalAst(ruleNode.right, env));
    if (targetNum !== null) {
      const sign = dir === 'right' ? 1 : -1;
      try {
        const evalAt = (xVal: number): number => {
          const xStr = xVal.toFixed(10);
          const v = Number(nerdamer(exprStr).subst(nerdVar, xStr).evaluate().valueOf());
          return v;
        };
        const v1 = evalAt(targetNum + sign * 1e-4);
        const v2 = evalAt(targetNum + sign * 1e-7);
        if (Number.isFinite(v1) && Number.isFinite(v2)) {
          if (Math.abs(v2) >= 1e6 && Math.abs(v2) > Math.abs(v1) * 10) {
            return {
              kind: 'expr',
              nerdamer: v2 > 0 ? 'Infinity' : '-Infinity',
              wolfram: v2 > 0 ? 'Infinity' : '-Infinity',
              latex: v2 > 0 ? '\\infty' : '-\\infty',
            };
          }
          if (
            !resText ||
            /infinity|undefined|nan|limit\(/i.test(resText)
          ) {
            if (Math.abs(v2 - v1) < 1e-4) {
              const rounded = Math.abs(v2 - Math.round(v2)) < 1e-6 ? Math.round(v2) : Number(v2.toPrecision(8));
              return makeExprValue(String(rounded));
            }
          }
        }
      } catch {
        // Fall through to nerdamer symbolic limit
      }
    }
  }

  return makeExprValue(resText);
}

// --- Series[expr, {x, x0, n}] ---
function evalSeries(args: AstNode[], env: EvalEnvironment): WolframValue {
  if (args.length !== 2 || args[1].type !== 'List' || args[1].elements.length !== 3) {
    throw new WolframError('Series requires syntax: Series[expr, {x, x0, n}].');
  }
  const [varNode, centerNode, orderNode] = args[1].elements;
  if (varNode.type !== 'Ident') {
    throw new WolframError('Series[expr, {x, x0, n}] expects a variable symbol x.');
  }

  const varName = varNode.name;
  const localEnv: EvalEnvironment = {
    ...env,
    variables: new Map([...env.variables.entries()].filter(([k]) => k !== varName)),
  };
  const exprStr = ensureScalarNerdamer(evalAst(args[0], localEnv), 'Series');
  const centerVal = evalAst(centerNode, env);
  const centerStr = ensureScalarNerdamer(centerVal, 'Series center x0');
  const order = Math.round(evaluateToNumber(orderNode, env, 'Series order n'));
  if (order < 0 || order > 30) {
    throw new WolframError('Series order n must be an integer between 0 and 30.');
  }

  const nerdVar = toNerdamerIdentifier(varName);
  const poly = nerdamer.taylor(exprStr, nerdVar, centerStr, order);
  const polyText = poly.text();

  // Keep ascending order for Taylor series display + Wolfram O[x - x0]^(n+1)
  const polyTex = polishLatex(poly.toTeX());
  const nextOrder = order + 1;
  const varTex = formatSymbolToLatex(varName);
  const bigO =
    centerStr === '0'
      ? `O\\left(${varTex}^{${nextOrder}}\\right)`
      : `O\\left((${varTex} - ${centerVal.latex})^{${nextOrder}}\\right)`;

  return {
    kind: 'expr',
    nerdamer: polyText,
    wolfram: `${nerdamerTextToWolfram(polyText)} + O[${varName} - ${centerVal.wolfram}]^${nextOrder}`,
    latex: `${polyTex} + ${bigO}`,
  };
}

function evalNormal(args: AstNode[], env: EvalEnvironment): WolframValue {
  if (args.length !== 1) {
    throw new WolframError('Normal expects 1 argument: Normal[expr].');
  }
  const val = evalAst(args[0], env);
  if (val.kind === 'expr' && val.nerdamer) {
    return makeExprValue(val.nerdamer);
  }
  return val;
}

// --- Simplify[expr] & FullSimplify[expr] ---
function evalSimplify(
  args: AstNode[],
  env: EvalEnvironment,
  full: boolean
): WolframValue {
  if (args.length !== 1) {
    throw new WolframError(
      `${full ? 'FullSimplify' : 'Simplify'} expects 1 argument.`
    );
  }
  const val = evalAst(args[0], env);
  return mapScalarTransform(val, (expr) => {
    const candidates: string[] = [];
    const tryAdd = (fn: () => string) => {
      try {
        const res = fn();
        if (res && !/NaN|undefined/i.test(res)) candidates.push(res);
      } catch {
        // ignore failed strategy
      }
    };

    tryAdd(() => nerdamer.simplify(expr).text());

    if (full) {
      tryAdd(() => nerdamer.simplify(nerdamer.expand(expr).text()).text());
      tryAdd(() => nerdamer.factor(nerdamer.simplify(expr).text()).text());
      tryAdd(() => nerdamer.rectform(expr).simplify().text());
      tryAdd(() => nerdamer.simplify(nerdamer.factor(expr).text()).text());
    }

    if (candidates.length === 0) return expr;
    // Choose the most compact simplified representation
    candidates.sort((a, b) => a.length - b.length);
    return candidates[0];
  });
}

// --- Expand[expr] ---
function evalExpand(args: AstNode[], env: EvalEnvironment): WolframValue {
  if (args.length !== 1) {
    throw new WolframError('Expand expects 1 argument: Expand[expr].');
  }
  const val = evalAst(args[0], env);
  return mapScalarTransform(val, (expr) => nerdamer.expand(expr).text({ sort: true }));
}

// --- Factor[expr] ---
function evalFactor(args: AstNode[], env: EvalEnvironment): WolframValue {
  if (args.length !== 1) {
    throw new WolframError('Factor expects 1 argument: Factor[expr].');
  }
  const val = evalAst(args[0], env);
  return mapScalarTransform(val, (expr) => nerdamer.factor(expr).text());
}

// --- Apart[expr, x] ---
function evalApart(args: AstNode[], env: EvalEnvironment): WolframValue {
  if (args.length < 1 || args.length > 2) {
    throw new WolframError('Apart expects 1 or 2 arguments: Apart[expr] or Apart[expr, x].');
  }
  const val = evalAst(args[0], env);
  const expr = ensureScalarNerdamer(val, 'Apart');
  const v =
    args.length === 2 && args[1].type === 'Ident'
      ? toNerdamerIdentifier(args[1].name)
      : 'x';
  return makeExprValue(nerdamer.partfrac(expr, v).text());
}

function mapScalarTransform(
  val: WolframValue,
  fn: (nerdExpr: string) => string
): WolframValue {
  if (val.kind === 'null') return val;
  if (val.kind === 'list' && val.items) {
    return makeListValue(val.items.map((it) => mapScalarTransform(it, fn)));
  }
  if (val.kind === 'rule' && val.lhs && val.rhs) {
    return makeRuleValue(val.lhs, mapScalarTransform(val.rhs, fn));
  }
  if (val.kind === 'equation' && val.lhsValue && val.rhs) {
    return makeEquationValue(
      mapScalarTransform(val.lhsValue, fn),
      mapScalarTransform(val.rhs, fn)
    );
  }
  return makeExprValue(fn(val.nerdamer ?? val.wolfram));
}

// --- Solve[eq, x] & NSolve[eq, x] ---
function evalSolve(
  args: AstNode[],
  env: EvalEnvironment,
  numeric: boolean
): WolframValue {
  const cmdName = numeric ? 'NSolve' : 'Solve';
  if (args.length !== 2) {
    throw new WolframError(`${cmdName} requires 2 arguments: ${cmdName}[eq, x].`);
  }

  // System of equations: Solve[{eq1, eq2}, {x, y}]
  if (args[0].type === 'List' && args[1].type === 'List') {
    const vars = args[1].elements.map((el) => {
      if (el.type !== 'Ident') {
        throw new WolframError(`${cmdName} variable list must contain variable symbols.`);
      }
      return el.name;
    });
    const localEnv: EvalEnvironment = {
      ...env,
      variables: new Map([...env.variables.entries()].filter(([k]) => !vars.includes(k))),
    };
    const eqStrings = args[0].elements.map((eqNode) => {
      const eqVal = evalAst(eqNode, localEnv);
      return wolframEquationToNerdamerEq(eqVal, cmdName);
    });
    const nerdVars = vars.map(toNerdamerIdentifier);
    const sysRes = nerdamer.solveSystem(eqStrings, nerdVars);
    const entries = sysRes.elements ?? [];
    const ruleGroups: WolframValue[] = entries.map((dict: unknown) => {
      const rules: WolframValue[] = [];
      const d = dict as { get?: (k: string) => { text: () => string } | undefined };
      vars.forEach((v, idx) => {
        const sol = d.get?.(nerdVars[idx]);
        if (sol) {
          const val = numeric
            ? evaluateNumericScalar(sol.text(), 6)
            : makeExprValue(sol.text());
          rules.push(makeRuleValue(v, val));
        }
      });
      return makeListValue(rules);
    });
    return makeListValue(ruleGroups);
  }

  // Single equation: Solve[eq, x]
  if (args[1].type !== 'Ident') {
    throw new WolframError(
      `${cmdName} expects a variable symbol (e.g. x) as the second argument.`
    );
  }
  const varName = args[1].name;
  const nerdVar = toNerdamerIdentifier(varName);

  // Keep solve variable unbound during evaluation of eq
  const localEnv: EvalEnvironment = {
    ...env,
    variables: new Map([...env.variables.entries()].filter(([k]) => k !== varName)),
  };
  const eqVal = evalAst(args[0], localEnv);
  const nerdEq = wolframEquationToNerdamerEq(eqVal, cmdName);
  const residual = wolframEquationToResidual(eqVal, cmdName);

  let rawSolutions: string[] = [];

  if (numeric) {
    // Try numerical polynomial roots first for pure polynomials, else symbolic solve -> evaluate
    let usedRoots = false;
    try {
      const rootVec = nerdamer.roots(residual, nerdVar);
      if (rootVec.elements && rootVec.elements.length > 0) {
        rawSolutions = rootVec.elements.map((e) => e.text());
        usedRoots = true;
      }
    } catch {
      // Non-polynomial; fall back to solve()
    }
    if (!usedRoots) {
      const solSet = nerdamer.solve(nerdEq, nerdVar);
      rawSolutions = (solSet.elements ?? []).map((e) => e.text());
    }
  } else {
    const solSet = nerdamer.solve(nerdEq, nerdVar);
    rawSolutions = (solSet.elements ?? []).map((e) => e.text());
  }

  // Deduplicate & sort real numbers ascending for clean Mathematica-like presentation
  const unique = Array.from(new Set(rawSolutions));
  const formatted = unique.map((solText) => {
    const val = numeric
      ? evaluateNumericScalar(solText, 6)
      : makeExprValue(solText);
    return makeListValue([makeRuleValue(varName, val)]);
  });

  // Sort real numeric roots in ascending order when possible
  formatted.sort((a, b) => {
    const aNum = Number(a.items?.[0]?.rhs?.nerdamer);
    const bNum = Number(b.items?.[0]?.rhs?.nerdamer);
    if (Number.isFinite(aNum) && Number.isFinite(bNum)) return aNum - bNum;
    if (Number.isFinite(aNum)) return -1;
    if (Number.isFinite(bNum)) return 1;
    return 0;
  });

  return makeListValue(formatted);
}

function wolframEquationToNerdamerEq(val: WolframValue, cmd: string): string {
  if (val.kind === 'equation' && val.lhsValue && val.rhs) {
    const l = ensureScalarNerdamer(val.lhsValue, cmd);
    const r = ensureScalarNerdamer(val.rhs, cmd);
    return `${l}=${r}`;
  }
  const s = ensureScalarNerdamer(val, cmd);
  return `${s}=0`;
}

function wolframEquationToResidual(val: WolframValue, cmd: string): string {
  if (val.kind === 'equation' && val.lhsValue && val.rhs) {
    const l = ensureScalarNerdamer(val.lhsValue, cmd);
    const r = ensureScalarNerdamer(val.rhs, cmd);
    return `(${l})-(${r})`;
  }
  return ensureScalarNerdamer(val, cmd);
}

// --- N[expr] and N[expr, digits] ---
function evalN(args: AstNode[], env: EvalEnvironment): WolframValue {
  if (args.length < 1 || args.length > 2) {
    throw new WolframError('N expects 1 or 2 arguments: N[expr] or N[expr, digits].');
  }
  const val = evalAst(args[0], env);
  const digits =
    args.length === 2
      ? Math.round(evaluateToNumber(args[1], env, 'Precision digits'))
      : undefined;
  return applyNumeric(val, digits);
}

// --- Table[expr, {i, min, max}] and Table[expr, {i, min, max, step}] ---
function evalTable(args: AstNode[], env: EvalEnvironment): WolframValue {
  if (args.length < 2) {
    throw new WolframError(
      'Table requires an expression and iterator: Table[expr, {i, min, max}] or Table[expr, {i, min, max, step}].'
    );
  }

  const exprAst = args[0];
  const iterators = args.slice(1);

  const runIterator = (iterIdx: number, currentExpr: AstNode): WolframValue => {
    const spec = iterators[iterIdx];
    if (spec.type !== 'List' || spec.elements.length < 1 || spec.elements.length > 4) {
      throw new WolframError(
        'Table iterator must be {n}, {i, max}, {i, min, max}, or {i, min, max, step}.'
      );
    }

    let varName: string | null = null;
    let minVal = 1;
    let maxVal = 1;
    let stepVal = 1;

    if (spec.elements.length === 1) {
      maxVal = evaluateToNumber(spec.elements[0], env, 'Table count');
    } else if (spec.elements.length === 2) {
      if (spec.elements[0].type !== 'Ident') {
        throw new WolframError('Table iterator variable must be a symbol.');
      }
      varName = spec.elements[0].name;
      maxVal = evaluateToNumber(spec.elements[1], env, 'Table max');
    } else {
      if (spec.elements[0].type !== 'Ident') {
        throw new WolframError('Table iterator variable must be a symbol.');
      }
      varName = spec.elements[0].name;
      minVal = evaluateToNumber(spec.elements[1], env, 'Table min');
      maxVal = evaluateToNumber(spec.elements[2], env, 'Table max');
      if (spec.elements.length === 4) {
        stepVal = evaluateToNumber(spec.elements[3], env, 'Table step');
      }
    }

    if (stepVal === 0) {
      throw new WolframError('Table step size cannot be 0.');
    }

    const items: WolframValue[] = [];
    const MAX_ITEMS = 500;
    const eps = Math.abs(stepVal) * 1e-9;

    for (let k = 0; k < MAX_ITEMS; k++) {
      const currentNum = minVal + k * stepVal;
      if (stepVal > 0 && currentNum > maxVal + eps) break;
      if (stepVal < 0 && currentNum < maxVal - eps) break;

      // Clean floating-point representation (avoid 0.30000000000000004)
      const cleanNum = Number(currentNum.toPrecision(12));
      let nextExpr = currentExpr;
      if (varName) {
        const valAst: AstNode =
          cleanNum < 0
            ? { type: 'Unary', op: '-', arg: { type: 'Number', value: String(Math.abs(cleanNum)) } }
            : { type: 'Number', value: String(cleanNum) };
        nextExpr = substituteAst(currentExpr, new Map([[varName, valAst]]));
      }

      if (iterIdx + 1 < iterators.length) {
        items.push(runIterator(iterIdx + 1, nextExpr));
      } else {
        items.push(evalAst(nextExpr, env));
      }
    }

    return makeListValue(items);
  };

  return runIterator(0, exprAst);
}

// --- Sum[expr, {i, min, max}] / Product[expr, {i, min, max}] ---
function evalSumOrProduct(
  args: AstNode[],
  env: EvalEnvironment,
  mode: 'sum' | 'product'
): WolframValue {
  const name = mode === 'sum' ? 'Sum' : 'Product';
  if (args.length !== 2 || args[1].type !== 'List' || args[1].elements.length !== 3) {
    throw new WolframError(`${name} requires syntax: ${name}[expr, {i, min, max}].`);
  }
  const [varNode, minNode, maxNode] = args[1].elements;
  if (varNode.type !== 'Ident') {
    throw new WolframError(`${name} iterator variable must be a symbol.`);
  }
  const v = toNerdamerIdentifier(varNode.name);
  const localEnv: EvalEnvironment = {
    ...env,
    variables: new Map([...env.variables.entries()].filter(([k]) => k !== varNode.name)),
  };
  const body = ensureScalarNerdamer(evalAst(args[0], localEnv), name);
  const lo = ensureScalarNerdamer(evalAst(minNode, env), `${name} lower bound`);
  const hi = ensureScalarNerdamer(evalAst(maxNode, env), `${name} upper bound`);

  const res =
    mode === 'sum'
      ? nerdamer.sum(body, v, lo, hi)
      : nerdamer.product(body, v, lo, hi);
  return makeExprValue(res.text());
}

// --- Clear[sym1, sym2, ...] ---
function evalClear(args: AstNode[], env: EvalEnvironment): WolframValue {
  for (const arg of args) {
    if (arg.type !== 'Ident') {
      throw new WolframError('Clear expects symbol names (e.g. Clear[a, f]).');
    }
    env.variables.delete(arg.name);
    env.functions.delete(arg.name);
  }
  return { kind: 'null', wolfram: 'Null', latex: '' };
}

// ---------------------------------------------------------------------------
// Visualization Commands: Plot, ParametricPlot, Plot3D, ContourPlot, Manipulate
// ---------------------------------------------------------------------------

function makePlotValue(plotData: PlotPayload, wolframDesc: string): WolframValue {
  return {
    kind: 'plot',
    wolfram: wolframDesc,
    latex: `\\text{${wolframDesc}}`,
    plotData,
  };
}

function parseRangeSpec(
  node: AstNode,
  env: EvalEnvironment,
  cmdName: string
): { varName: string; min: number; max: number } {
  if (node.type !== 'List' || node.elements.length !== 3) {
    throw new WolframError(
      `${cmdName} expects a range specification {x, xmin, xmax}.`
    );
  }
  const [varNode, minNode, maxNode] = node.elements;
  if (varNode.type !== 'Ident') {
    throw new WolframError(
      `${cmdName} range variable must be a symbol (e.g. {x, -Pi, Pi}).`
    );
  }
  const min = evaluateToNumber(minNode, env, `${cmdName} lower bound`);
  const max = evaluateToNumber(maxNode, env, `${cmdName} upper bound`);
  if (max <= min) {
    throw new WolframError(
      `${cmdName} upper bound (${max}) must be greater than lower bound (${min}).`
    );
  }
  return { varName: varNode.name, min, max };
}

function createUnboundEnv(env: EvalEnvironment, unboundVars: string[]): EvalEnvironment {
  const vars = new Map(env.variables);
  for (const v of unboundVars) {
    vars.delete(v);
  }
  return { ...env, variables: vars };
}

// --- Plot[expr, {x, xmin, xmax}] & Plot[{expr1, expr2}, {x, xmin, xmax}] ---
function evalPlot(args: AstNode[], env: EvalEnvironment): WolframValue {
  if (args.length < 2) {
    throw new WolframError(
      'Plot requires an expression and range: Plot[expr, {x, xmin, xmax}].'
    );
  }

  const { varName, min, max } = parseRangeSpec(args[1], env, 'Plot');
  const localEnv = createUnboundEnv(env, [varName]);
  const evaluated = evalAst(args[0], localEnv);

  // Special support for plotting NDSolve InterpolatingFunction directly (e.g. Plot[y[x] /. sol, {x, 0, 10}])
  if (evaluated.kind === 'interpolating' && evaluated.interpolatingData) {
    const ip = evaluated.interpolatingData;
    const xs: number[] = [];
    const ys: (number | null)[] = [];
    const steps = 300;
    for (let i = 0; i <= steps; i++) {
      const xv = min + ((max - min) * i) / steps;
      xs.push(xv);
      ys.push(ip.evaluateAt(xv));
    }
    return makePlotValue(
      {
        kind: 'plot2d',
        curves: [{ label: astToWolframString(args[0]), x: xs, y: ys, mode: 'lines' }],
        xVar: varName,
        xRange: [min, max],
      },
      `Plot[${astToWolframString(args[0])}]`
    );
  }

  const curveSpecs: Array<{ label: string; nerdExpr: string }> = [];

  if (evaluated.kind === 'list' && evaluated.items) {
    if (evaluated.items.length === 0) {
      throw new WolframError('Plot list of functions cannot be empty.');
    }
    // Check if list contains InterpolatingFunction (e.g. from `y[x] /. sol` where sol is `{{y -> Interp}}`)
    const firstInterp = evaluated.items.find(
      (it) => it.kind === 'interpolating' && it.interpolatingData
    );
    if (firstInterp?.interpolatingData) {
      const ip = firstInterp.interpolatingData;
      const xs: number[] = [];
      const ys: (number | null)[] = [];
      const steps = 300;
      for (let i = 0; i <= steps; i++) {
        const xv = min + ((max - min) * i) / steps;
        xs.push(xv);
        ys.push(ip.evaluateAt(xv));
      }
      return makePlotValue(
        {
          kind: 'plot2d',
          curves: [{ label: astToWolframString(args[0]), x: xs, y: ys, mode: 'lines' }],
          xVar: varName,
          xRange: [min, max],
        },
        `Plot[${astToWolframString(args[0])}]`
      );
    }

    evaluated.items.forEach((item, idx) => {
      const nerdExpr = ensureScalarNerdamer(item, 'Plot');
      const label =
        args[0].type === 'List' && args[0].elements[idx]
          ? astToWolframString(args[0].elements[idx])
          : item.wolfram;
      curveSpecs.push({ label, nerdExpr });
    });
  } else {
    const nerdExpr = ensureScalarNerdamer(evaluated, 'Plot');
    const label = astToWolframString(args[0]);
    curveSpecs.push({ label, nerdExpr });
  }

  const plotData = samplePlot2D(curveSpecs, varName, min, max);
  return makePlotValue(plotData, `Plot[${astToWolframString(args[0])}]`);
}

// --- ParametricPlot[{xExpr, yExpr}, {t, tmin, tmax}] ---
function evalParametricPlot(args: AstNode[], env: EvalEnvironment): WolframValue {
  if (args.length < 2) {
    throw new WolframError(
      'ParametricPlot requires coordinate pair and range: ParametricPlot[{xExpr, yExpr}, {t, tmin, tmax}].'
    );
  }

  const { varName, min, max } = parseRangeSpec(args[1], env, 'ParametricPlot');
  const localEnv = createUnboundEnv(env, [varName]);
  const evaluated = evalAst(args[0], localEnv);

  if (evaluated.kind !== 'list' || !evaluated.items || evaluated.items.length === 0) {
    throw new WolframError(
      'ParametricPlot expects {xExpr, yExpr} as the first argument.'
    );
  }

  const specs: Array<{ label: string; xNerdExpr: string; yNerdExpr: string }> = [];

  // Multi-curve parametric plot: {{x1, y1}, {x2, y2}}
  if (evaluated.items[0].kind === 'list') {
    evaluated.items.forEach((pair, idx) => {
      if (pair.kind !== 'list' || !pair.items || pair.items.length !== 2) {
        throw new WolframError(
          'Each curve in ParametricPlot must be a pair {xExpr, yExpr}.'
        );
      }
      const xNerdExpr = ensureScalarNerdamer(pair.items[0], 'ParametricPlot');
      const yNerdExpr = ensureScalarNerdamer(pair.items[1], 'ParametricPlot');
      const label =
        args[0].type === 'List' && args[0].elements[idx]
          ? astToWolframString(args[0].elements[idx])
          : pair.wolfram;
      specs.push({ label, xNerdExpr, yNerdExpr });
    });
  } else {
    if (evaluated.items.length !== 2) {
      throw new WolframError(
        'ParametricPlot expects exactly 2 coordinate expressions: {xExpr, yExpr}.'
      );
    }
    const xNerdExpr = ensureScalarNerdamer(evaluated.items[0], 'ParametricPlot');
    const yNerdExpr = ensureScalarNerdamer(evaluated.items[1], 'ParametricPlot');
    specs.push({
      label: astToWolframString(args[0]),
      xNerdExpr,
      yNerdExpr,
    });
  }

  const plotData = sampleParametric2D(specs, varName, min, max);
  return makePlotValue(plotData, `ParametricPlot[${astToWolframString(args[0])}]`);
}

// --- Plot3D[expr, {x, xmin, xmax}, {y, ymin, ymax}] & ContourPlot[...] ---
function evalSurfacePlot(
  args: AstNode[],
  env: EvalEnvironment,
  kind: 'plot3d' | 'contour'
): WolframValue {
  const cmdName = kind === 'plot3d' ? 'Plot3D' : 'ContourPlot';
  if (args.length < 3) {
    throw new WolframError(
      `${cmdName} requires an expression and two ranges: ${cmdName}[expr, {x, xmin, xmax}, {y, ymin, ymax}].`
    );
  }

  const xSpec = parseRangeSpec(args[1], env, cmdName);
  const ySpec = parseRangeSpec(args[2], env, cmdName);

  const localEnv = createUnboundEnv(env, [xSpec.varName, ySpec.varName]);
  const evaluated = evalAst(args[0], localEnv);
  const nerdExpr = ensureScalarNerdamer(evaluated, cmdName);
  const label = astToWolframString(args[0]);

  const plotData = sampleSurfaceGrid(
    kind,
    label,
    nerdExpr,
    xSpec.varName,
    xSpec.min,
    xSpec.max,
    ySpec.varName,
    ySpec.min,
    ySpec.max
  );

  return makePlotValue(plotData, `${cmdName}[${label}]`);
}

// --- Manipulate[expr, {u, umin, umax}, {v, vmin, vmax, step}, ...] ---
function parseManipulateControl(
  node: AstNode,
  env: EvalEnvironment
): ManipulateControlSpec {
  if (node.type !== 'List' || node.elements.length < 3 || node.elements.length > 4) {
    throw new WolframError(
      'Manipulate controls must have the form {u, umin, umax}, {u, umin, umax, step}, or {{u, uinit}, umin, umax}.'
    );
  }

  const first = node.elements[0];
  let name: string;
  let explicitInit: number | null = null;

  if (first.type === 'Ident') {
    name = first.name;
  } else if (
    first.type === 'List' &&
    first.elements.length >= 2 &&
    first.elements[0].type === 'Ident'
  ) {
    name = first.elements[0].name;
    explicitInit = evaluateToNumber(first.elements[1], env, `Initial value for ${name}`);
  } else {
    throw new WolframError(
      'Manipulate control variable must be a symbol (e.g. {A, 1, 5}).'
    );
  }

  const min = evaluateToNumber(node.elements[1], env, `Minimum for ${name}`);
  const max = evaluateToNumber(node.elements[2], env, `Maximum for ${name}`);
  if (max <= min) {
    throw new WolframError(
      `Manipulate upper bound for '${name}' (${max}) must exceed lower bound (${min}).`
    );
  }

  let step: number;
  let isDiscrete = false;
  if (node.elements.length === 4) {
    step = evaluateToNumber(node.elements[3], env, `Step for ${name}`);
    if (step <= 0) {
      throw new WolframError(`Manipulate step for '${name}' must be positive.`);
    }
    isDiscrete = true;
  } else {
    const rawStep = (max - min) / 200;
    step = Number(rawStep.toPrecision(3));
  }

  const initial =
    explicitInit !== null
      ? Math.min(max, Math.max(min, explicitInit))
      : min;

  return { name, min, max, initial, step, isDiscrete };
}

function evalManipulate(args: AstNode[], env: EvalEnvironment): WolframValue {
  if (args.length < 2) {
    throw new WolframError(
      'Manipulate requires an expression and at least one control specification: Manipulate[expr, {u, min, max}].'
    );
  }

  const bodyAst = args[0];
  const bodyLabel = astToWolframString(bodyAst);
  const controls = args.slice(1).map((spec) => parseManipulateControl(spec, env));

  // Snapshot kernel definitions so the interactive widget remains self-contained
  const capturedVars = new Map(env.variables);
  const capturedFns = new Map(env.functions);

  const evaluateWithParams = (params: Record<string, number>): WolframValue => {
    const scopedVars = new Map(capturedVars);
    for (const ctrl of controls) {
      const val = params[ctrl.name] ?? ctrl.initial;
      const cleanVal = Number(val.toPrecision(10));
      scopedVars.set(ctrl.name, makeExprValue(String(cleanVal)));
    }
    const scopedEnv: EvalEnvironment = {
      variables: scopedVars,
      functions: capturedFns,
      getOutputByIndex: env.getOutputByIndex,
      getRelativeOutput: env.getRelativeOutput,
    };
    return evalAst(bodyAst, scopedEnv);
  };

  const initialParams: Record<string, number> = {};
  for (const ctrl of controls) {
    initialParams[ctrl.name] = ctrl.initial;
  }

  // Evaluate once eagerly to validate the body expression and provide initial frame
  const initialResult = evaluateWithParams(initialParams);

  return {
    kind: 'manipulate',
    wolfram: `Manipulate[${bodyLabel}]`,
    latex: `\\text{Manipulate}[${bodyLabel}]`,
    manipulateData: {
      bodyLabel,
      controls,
      initialResult,
      evaluateWithParams,
    },
  };
}

// ---------------------------------------------------------------------------
// Public Program Evaluator
// ---------------------------------------------------------------------------

function rethrowWithLineOffset(err: unknown, startLineOffset: number): never {
  if (err instanceof WolframError && startLineOffset > 0) {
    const adjustedLine = (err.meta.line ?? 1) + startLineOffset;
    const adjustedMsg = err.message.replace(
      /\b(Line|line)\s+(\d+)\b/g,
      (_m, word: string, num: string) =>
        `${word} ${Number(num) + startLineOffset}`
    );
    throw new WolframError(adjustedMsg, {
      ...err.meta,
      line: adjustedLine,
    });
  }
  throw err;
}

export function evaluateWolframProgram(
  source: string,
  env: EvalEnvironment
): { value: WolframValue | null; outputs: WolframValue[]; suppressed: boolean } {
  const trimmed = source.trim();
  if (!trimmed) {
    return { value: null, outputs: [], suppressed: true };
  }

  const chunks = splitTopLevelWolframChunks(source);
  if (chunks.length === 0) {
    return { value: null, outputs: [], suppressed: true };
  }

  let lastVal: WolframValue | null = null;
  let lastSuppressed = true;
  const visibleOutputs: WolframValue[] = [];

  for (const chunk of chunks) {
    let parsed: ParsedProgram;
    try {
      parsed = parseWolfram(chunk.source);
    } catch (err) {
      rethrowWithLineOffset(err, chunk.startLineOffset);
    }

    if (parsed.statements.length === 0) {
      continue;
    }

    let chunkVal: WolframValue | null = null;
    for (const stmt of parsed.statements) {
      try {
        chunkVal = evalAst(stmt, env);
      } catch (err) {
        rethrowWithLineOffset(err, chunk.startLineOffset);
      }
    }

    lastVal = chunkVal;
    lastSuppressed = parsed.suppressed;
    if (!parsed.suppressed && chunkVal && chunkVal.kind !== 'null') {
      visibleOutputs.push(chunkVal);
    }
  }

  if (visibleOutputs.length === 0) {
    return {
      value: lastVal && lastVal.kind !== 'null' ? lastVal : null,
      outputs: [],
      suppressed: true,
    };
  }

  return {
    value: lastSuppressed ? visibleOutputs[visibleOutputs.length - 1] : lastVal,
    outputs: visibleOutputs,
    suppressed: false,
  };
}
