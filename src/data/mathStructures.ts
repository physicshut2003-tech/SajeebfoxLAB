export type MatrixBracketType =
  | 'pmatrix'
  | 'bmatrix'
  | 'vmatrix'
  | 'Vmatrix'
  | 'Bmatrix';

export interface MatrixBracketOption {
  id: MatrixBracketType;
  label: string;
  description: string;
  wolframWrapper?: string;
}

export const MATRIX_BRACKET_OPTIONS: MatrixBracketOption[] = [
  { id: 'pmatrix', label: '( )', description: 'Parentheses matrix (pmatrix)' },
  { id: 'bmatrix', label: '[ ]', description: 'Square bracket matrix (bmatrix)' },
  {
    id: 'vmatrix',
    label: '| |',
    description: 'Determinant matrix (vmatrix)',
    wolframWrapper: 'Det',
  },
  { id: 'Vmatrix', label: '‖ ‖', description: 'Double-bar norm matrix (Vmatrix)' },
  { id: 'Bmatrix', label: '{ }', description: 'Curly brace matrix (Bmatrix)' },
];

export interface MathStructureItem {
  id: string;
  name: string;
  /** LaTeX template inserted into MathLive <math-field> using \placeholder{} slots */
  latex: string;
  /** Optional KaTeX-safe preview override when MathLive uses commands KaTeX lacks */
  previewLatex?: string;
  /** Equivalent Wolfram Language snippet when helpful */
  wolframHint?: string;
  /** Search keywords for instant filtering */
  keywords: string[];
  /** Span 2 columns in the 2-column button grid for wide templates */
  wide?: boolean;
}

export interface MathStructureCategory {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  hasMatrixBuilder?: boolean;
  items: MathStructureItem[];
}

/**
 * Generate an N×M matrix LaTeX template filled with navigable `\placeholder{}` slots.
 */
export function buildMatrixLatex(
  rows: number,
  cols: number,
  bracket: MatrixBracketType = 'pmatrix'
): string {
  const r = Math.max(1, Math.min(6, Math.round(rows)));
  const c = Math.max(1, Math.min(6, Math.round(cols)));
  const rowStrings: string[] = [];
  for (let i = 0; i < r; i++) {
    const cells = Array.from({ length: c }, () => '\\placeholder{}');
    rowStrings.push(cells.join(' & '));
  }
  return `\\begin{${bracket}} ${rowStrings.join(' \\\\ ')} \\end{${bracket}}`;
}

/**
 * Convert a MathLive template containing `\placeholder{}` into a KaTeX-renderable
 * preview string showing crisp empty input boxes (`□`).
 */
export function toKatexPreviewLatex(
  latex: string,
  previewOverride?: string
): string {
  const source = previewOverride ?? latex;
  return source
    .replace(/\\placeholder(?:\[[^\]]*\])?\{[^}]*\}/g, '{\\color{#64748b}\\square}')
    .replace(/\\oiint\b/g, '\\oint\\!\\!\\!\\oint');
}

export const MATH_STRUCTURE_CATEGORIES: MathStructureCategory[] = [
  {
    id: 'fractions-powers-roots',
    code: 'A',
    title: 'Fractions, Powers, Roots & Indices',
    subtitle: 'Fractions, exponents, subscripts, tensors, radicals & logs',
    items: [
      {
        id: 'std-fraction',
        name: 'Standard Fraction',
        latex: '\\frac{\\placeholder{}}{\\placeholder{}}',
        wolframHint: 'a / b',
        keywords: ['fraction', 'divide', 'ratio', 'numerator', 'denominator', 'quotient'],
      },
      {
        id: 'power-exponent',
        name: 'Power / Exponent',
        latex: '\\placeholder{}^{\\placeholder{}}',
        wolframHint: 'x^n',
        keywords: ['power', 'exponent', 'superscript', 'raise'],
      },
      {
        id: 'subscript',
        name: 'Subscript',
        latex: '\\placeholder{}_{\\placeholder{}}',
        wolframHint: 'Subscript[x, i]',
        keywords: ['subscript', 'index', 'lower'],
      },
      {
        id: 'sub-superscript',
        name: 'Subscript + Superscript',
        latex: '\\placeholder{}_{\\placeholder{}}^{\\placeholder{}}',
        wolframHint: 'Subsuperscript',
        keywords: ['subscript', 'superscript', 'power', 'index', 'both'],
      },
      {
        id: 'left-prescript',
        name: 'Left Prescript (Isotope / Tensor)',
        latex: '{}_{\\placeholder{}}^{\\placeholder{}}\\placeholder{}',
        wolframHint: 'Isotope / Prescript',
        keywords: ['prescript', 'isotope', 'nuclear', 'left', 'tensor', 'chemistry'],
      },
      {
        id: 'tensor-mixed-indices',
        name: 'Tensor Mixed Indices',
        latex: '\\placeholder{}^{\\placeholder{}}_{\\placeholder{}}{}^{\\placeholder{}}',
        wolframHint: 'Tensor',
        keywords: ['tensor', 'mixed', 'indices', 'covariant', 'contravariant', 'relativity'],
      },
      {
        id: 'square-root',
        name: 'Square Root',
        latex: '\\sqrt{\\placeholder{}}',
        wolframHint: 'Sqrt[x]',
        keywords: ['square root', 'sqrt', 'radical', 'root'],
      },
      {
        id: 'cube-root',
        name: 'Cube Root',
        latex: '\\sqrt[3]{\\placeholder{}}',
        wolframHint: 'CubeRoot[x]',
        keywords: ['cube root', 'cbrt', 'radical', 'root', '3'],
      },
      {
        id: 'nth-root',
        name: 'Nth Root',
        latex: '\\sqrt[\\placeholder{}]{\\placeholder{}}',
        wolframHint: 'Surd[x, n]',
        keywords: ['nth root', 'root', 'radical', 'surd'],
      },
      {
        id: 'exponential',
        name: 'Exponential (e^x)',
        latex: 'e^{\\placeholder{}}',
        wolframHint: 'Exp[x]',
        keywords: ['exponential', 'exp', 'euler', 'power'],
      },
      {
        id: 'log-base',
        name: 'Logarithm with Base',
        latex: '\\log_{\\placeholder{}}\\left(\\placeholder{}\\right)',
        wolframHint: 'Log[b, x]',
        keywords: ['log', 'logarithm', 'base'],
      },
      {
        id: 'natural-log',
        name: 'Natural Log (ln)',
        latex: '\\ln\\left(\\placeholder{}\\right)',
        wolframHint: 'Log[x]',
        keywords: ['ln', 'natural log', 'logarithm'],
      },
      {
        id: 'continued-fraction',
        name: 'Continued / Nested Fraction',
        latex:
          '\\placeholder{} + \\cfrac{\\placeholder{}}{\\placeholder{} + \\cfrac{\\placeholder{}}{\\placeholder{}}}',
        wolframHint: 'ContinuedFraction',
        keywords: ['continued', 'nested', 'fraction', 'cfrac'],
        wide: true,
      },
    ],
  },
  {
    id: 'integrals',
    code: 'B',
    title: 'Integrals',
    subtitle: 'Indefinite, definite, improper, multi-dimensional & contour',
    items: [
      {
        id: 'indefinite-integral',
        name: 'Indefinite Integral (No Limits)',
        latex: '\\int \\placeholder{} \\, d\\placeholder{}',
        wolframHint: 'Integrate[f, x]',
        keywords: ['integral', 'indefinite', 'antiderivative', 'calculus'],
      },
      {
        id: 'definite-integral',
        name: 'Definite Integral (With Limits)',
        latex: '\\int_{\\placeholder{}}^{\\placeholder{}} \\placeholder{} \\, d\\placeholder{}',
        wolframHint: 'Integrate[f, {x, a, b}]',
        keywords: ['definite integral', 'integral', 'limits', 'bounds', 'calculus'],
      },
      {
        id: 'improper-integral',
        name: 'Improper Integral (−∞ to ∞)',
        latex: '\\int_{-\\infty}^{\\infty} \\placeholder{} \\, d\\placeholder{}',
        wolframHint: 'Integrate[f, {x, -Infinity, Infinity}]',
        keywords: ['improper', 'integral', 'infinity', 'fourier', 'gaussian'],
      },
      {
        id: 'double-integral-nolim',
        name: 'Double Integral (No Limits)',
        latex: '\\iint \\placeholder{} \\, d\\placeholder{} \\, d\\placeholder{}',
        wolframHint: 'Integrate[f, x, y]',
        keywords: ['double integral', 'iint', 'area', '2d', 'multivariable'],
      },
      {
        id: 'double-integral-iterated',
        name: 'Double Integral (Iterated Limits)',
        latex:
          '\\int_{\\placeholder{}}^{\\placeholder{}} \\int_{\\placeholder{}}^{\\placeholder{}} \\placeholder{} \\, d\\placeholder{} \\, d\\placeholder{}',
        wolframHint: 'Integrate[f, {x, a, b}, {y, c, d}]',
        keywords: ['double integral', 'iterated', 'limits', 'bounds', '2d'],
        wide: true,
      },
      {
        id: 'double-integral-region',
        name: 'Double Integral (Region)',
        latex: '\\iint_{\\placeholder{}} \\placeholder{} \\, d\\placeholder{} \\, d\\placeholder{}',
        wolframHint: 'Integrate[f, {x, y} ∈ R]',
        keywords: ['double integral', 'region', 'iint', 'surface', 'area'],
      },
      {
        id: 'triple-integral-region',
        name: 'Triple Integral (Region dV)',
        latex: '\\iiint_{\\placeholder{}} \\placeholder{} \\, dV',
        wolframHint: 'Integrate[f, x, y, z]',
        keywords: ['triple integral', 'iiint', 'volume', 'dV', '3d'],
      },
      {
        id: 'triple-integral-iterated',
        name: 'Triple Integral (Iterated Limits)',
        latex:
          '\\int_{\\placeholder{}}^{\\placeholder{}} \\int_{\\placeholder{}}^{\\placeholder{}} \\int_{\\placeholder{}}^{\\placeholder{}} \\placeholder{} \\, d\\placeholder{} \\, d\\placeholder{} \\, d\\placeholder{}',
        wolframHint: 'Integrate[f, {x, a, b}, {y, c, d}, {z, e, g}]',
        keywords: ['triple integral', 'iterated', 'limits', 'volume', '3d'],
        wide: true,
      },
      {
        id: 'contour-integral-nolim',
        name: 'Contour Integral (No Limits)',
        latex: '\\oint \\placeholder{} \\, d\\placeholder{}',
        wolframHint: 'ContourIntegral[f, z]',
        keywords: ['contour', 'closed', 'loop', 'line integral', 'oint'],
      },
      {
        id: 'contour-integral-path',
        name: 'Contour Integral (With Path)',
        latex: '\\oint_{\\placeholder{}} \\placeholder{} \\cdot d\\vec{\\placeholder{}}',
        wolframHint: 'ContourIntegral[F, C]',
        keywords: ['contour', 'path', 'circulation', 'vector', 'line integral', 'oint'],
      },
      {
        id: 'closed-surface-integral',
        name: 'Closed Surface Integral',
        latex: '\\oiint_{\\placeholder{}} \\placeholder{} \\cdot d\\vec{\\placeholder{}}',
        previewLatex:
          '{\\scriptstyle\\oint\\!\\!\\oint}_{\\placeholder{}} \\placeholder{} \\cdot d\\vec{\\placeholder{}}',
        wolframHint: 'SurfaceIntegral[F, S]',
        keywords: ['surface integral', 'flux', 'gauss', 'oiint', 'closed'],
      },
      {
        id: 'integration-eval-bar',
        name: 'Integration Evaluation Bar',
        latex: '\\left. \\placeholder{} \\right|_{\\placeholder{}}^{\\placeholder{}}',
        wolframHint: 'Evaluate[f, a -> b]',
        keywords: ['evaluation bar', 'bounds', 'limits', 'bar', 'fundamental theorem'],
      },
    ],
  },
  {
    id: 'derivatives-limits',
    code: 'C',
    title: 'Derivatives & Limits',
    subtitle: 'Ordinary, partial, mixed, Newton dot, prime & directional limits',
    items: [
      {
        id: 'first-deriv-op',
        name: '1st Ordinary Derivative (Operator)',
        latex: '\\frac{d}{d\\placeholder{}}\\left(\\placeholder{}\\right)',
        wolframHint: 'D[f, x]',
        keywords: ['derivative', 'ordinary', 'differentiation', 'd/dx', 'first'],
      },
      {
        id: 'first-deriv-leibniz',
        name: '1st Ordinary Derivative (df/dx)',
        latex: '\\frac{d\\placeholder{}}{d\\placeholder{}}',
        wolframHint: 'D[f, x]',
        keywords: ['derivative', 'leibniz', 'df/dx', 'ordinary'],
      },
      {
        id: 'nth-deriv-op',
        name: 'Nth Ordinary Derivative',
        latex:
          '\\frac{d^{\\placeholder{}}}{d\\placeholder{}^{\\placeholder{}}}\\left(\\placeholder{}\\right)',
        wolframHint: 'D[f, {x, n}]',
        keywords: ['nth derivative', 'higher order', 'derivative', 'd^n/dx^n'],
      },
      {
        id: 'first-partial-op',
        name: '1st Partial Derivative (Operator)',
        latex: '\\frac{\\partial}{\\partial \\placeholder{}}\\left(\\placeholder{}\\right)',
        wolframHint: 'D[f, x]',
        keywords: ['partial', 'derivative', 'multivariable', 'del'],
      },
      {
        id: 'first-partial-leibniz',
        name: '1st Partial Derivative (∂f/∂x)',
        latex: '\\frac{\\partial \\placeholder{}}{\\partial \\placeholder{}}',
        wolframHint: 'D[f, x]',
        keywords: ['partial', 'derivative', 'leibniz', 'multivariable'],
      },
      {
        id: 'nth-partial-deriv',
        name: 'Nth Partial Derivative',
        latex:
          '\\frac{\\partial^{\\placeholder{}} \\placeholder{}}{\\partial \\placeholder{}^{\\placeholder{}}}',
        wolframHint: 'D[f, {x, n}]',
        keywords: ['nth partial', 'higher order', 'partial', 'derivative'],
      },
      {
        id: 'mixed-partial-deriv',
        name: 'Mixed Partial Derivative',
        latex:
          '\\frac{\\partial^2 \\placeholder{}}{\\partial \\placeholder{} \\partial \\placeholder{}}',
        wolframHint: 'D[f, x, y]',
        keywords: ['mixed partial', 'partial', 'second', 'cross derivative'],
      },
      {
        id: 'newton-dot',
        name: 'Newton 1st Time Derivative',
        latex: '\\dot{\\placeholder{}}',
        wolframHint: 'D[x[t], t]',
        keywords: ['dot', 'newton', 'time derivative', 'velocity', 'physics'],
      },
      {
        id: 'newton-ddot',
        name: 'Newton 2nd Time Derivative',
        latex: '\\ddot{\\placeholder{}}',
        wolframHint: 'D[x[t], {t, 2}]',
        keywords: ['ddot', 'double dot', 'newton', 'acceleration', 'physics'],
      },
      {
        id: 'newton-dddot',
        name: 'Newton 3rd Time Derivative',
        latex: '\\dddot{\\placeholder{}}',
        previewLatex: '\\overset{\\dots}{\\placeholder{}}',
        wolframHint: 'D[x[t], {t, 3}]',
        keywords: ['dddot', 'triple dot', 'newton', 'jerk', 'physics'],
      },
      {
        id: 'prime-first',
        name: 'First Prime Derivative',
        latex: "\\placeholder{}'(\\placeholder{})",
        wolframHint: "f'[x]",
        keywords: ['prime', 'lagrange', 'derivative', 'first'],
      },
      {
        id: 'prime-second',
        name: 'Second Prime Derivative',
        latex: "\\placeholder{}''(\\placeholder{})",
        wolframHint: "f''[x]",
        keywords: ['double prime', 'second', 'lagrange', 'derivative'],
      },
      {
        id: 'limit-standard',
        name: 'Standard Limit',
        latex: '\\lim_{\\placeholder{} \\to \\placeholder{}} \\placeholder{}',
        wolframHint: 'Limit[f, x -> a]',
        keywords: ['limit', 'lim', 'approach', 'calculus'],
      },
      {
        id: 'limit-right',
        name: 'Right-Hand Limit (+)',
        latex: '\\lim_{\\placeholder{} \\to \\placeholder{}^{+}} \\placeholder{}',
        wolframHint: 'Limit[f, x -> a, Direction -> "FromAbove"]',
        keywords: ['limit', 'right-hand', 'right', 'from above', 'one-sided'],
      },
      {
        id: 'limit-left',
        name: 'Left-Hand Limit (−)',
        latex: '\\lim_{\\placeholder{} \\to \\placeholder{}^{-}} \\placeholder{}',
        wolframHint: 'Limit[f, x -> a, Direction -> "FromBelow"]',
        keywords: ['limit', 'left-hand', 'left', 'from below', 'one-sided'],
      },
      {
        id: 'limit-infinity',
        name: 'Limit to Infinity',
        latex: '\\lim_{\\placeholder{} \\to \\infty} \\placeholder{}',
        wolframHint: 'Limit[f, x -> Infinity]',
        keywords: ['limit', 'infinity', 'asymptote', 'end behavior'],
      },
    ],
  },
  {
    id: 'big-operators',
    code: 'D',
    title: 'Big Operators (Sums, Products & Sets)',
    subtitle: 'Summations, infinite series, products, unions & direct sums',
    items: [
      {
        id: 'sum-nolim',
        name: 'Summation (No Limits)',
        latex: '\\sum \\placeholder{}',
        wolframHint: 'Sum[a]',
        keywords: ['sum', 'summation', 'sigma', 'total'],
      },
      {
        id: 'sum-limits',
        name: 'Summation (With Limits)',
        latex: '\\sum_{\\placeholder{}=\\placeholder{}}^{\\placeholder{}} \\placeholder{}',
        wolframHint: 'Sum[f, {n, a, b}]',
        keywords: ['sum', 'summation', 'sigma', 'limits', 'series'],
      },
      {
        id: 'infinite-series',
        name: 'Infinite Series (0 to ∞)',
        latex: '\\sum_{\\placeholder{}=0}^{\\infty} \\placeholder{}',
        wolframHint: 'Sum[f, {n, 0, Infinity}]',
        keywords: ['infinite', 'series', 'sum', 'sigma', 'taylor', 'power series'],
      },
      {
        id: 'prod-nolim',
        name: 'Product (No Limits)',
        latex: '\\prod \\placeholder{}',
        wolframHint: 'Product[a]',
        keywords: ['product', 'pi', 'multiply'],
      },
      {
        id: 'prod-limits',
        name: 'Product (With Limits)',
        latex: '\\prod_{\\placeholder{}=\\placeholder{}}^{\\placeholder{}} \\placeholder{}',
        wolframHint: 'Product[f, {k, a, b}]',
        keywords: ['product', 'pi', 'limits', 'indexed'],
      },
      {
        id: 'big-union',
        name: 'Big Union',
        latex: '\\bigcup_{\\placeholder{}=\\placeholder{}}^{\\placeholder{}} \\placeholder{}',
        wolframHint: 'Union[Table[...]]',
        keywords: ['big union', 'union', 'set', 'cup', 'indexed'],
      },
      {
        id: 'big-intersection',
        name: 'Big Intersection',
        latex: '\\bigcap_{\\placeholder{}=\\placeholder{}}^{\\placeholder{}} \\placeholder{}',
        wolframHint: 'Intersection[Table[...]]',
        keywords: ['big intersection', 'intersection', 'set', 'cap', 'indexed'],
      },
      {
        id: 'big-direct-sum',
        name: 'Direct Sum (Big)',
        latex: '\\bigoplus_{\\placeholder{}=\\placeholder{}}^{\\placeholder{}} \\placeholder{}',
        wolframHint: 'DirectSum',
        keywords: ['direct sum', 'oplus', 'algebra', 'vector space'],
      },
      {
        id: 'coproduct',
        name: 'Coproduct',
        latex: '\\coprod_{\\placeholder{}=\\placeholder{}}^{\\placeholder{}} \\placeholder{}',
        wolframHint: 'Coproduct',
        keywords: ['coproduct', 'category', 'disjoint union'],
      },
    ],
  },
  {
    id: 'matrices-piecewise',
    code: 'E',
    title: 'Matrices, Determinants & Piecewise',
    subtitle: 'Dynamic N×M builder, determinants, vectors, cases & combinatorics',
    hasMatrixBuilder: true,
    items: [
      {
        id: 'matrix-2x2',
        name: '2×2 Matrix',
        latex: buildMatrixLatex(2, 2, 'pmatrix'),
        wolframHint: '{{a, b}, {c, d}}',
        keywords: ['matrix', '2x2', 'pmatrix', 'linear algebra'],
      },
      {
        id: 'matrix-3x3',
        name: '3×3 Matrix',
        latex: buildMatrixLatex(3, 3, 'pmatrix'),
        wolframHint: '3×3 Matrix',
        keywords: ['matrix', '3x3', 'pmatrix', 'linear algebra'],
      },
      {
        id: 'det-2x2',
        name: '2×2 Determinant',
        latex: buildMatrixLatex(2, 2, 'vmatrix'),
        wolframHint: 'Det[{{a, b}, {c, d}}]',
        keywords: ['determinant', 'det', '2x2', 'vmatrix', 'matrix'],
      },
      {
        id: 'det-3x3',
        name: '3×3 Determinant',
        latex: buildMatrixLatex(3, 3, 'vmatrix'),
        wolframHint: 'Det[3×3]',
        keywords: ['determinant', 'det', '3x3', 'vmatrix', 'matrix'],
      },
      {
        id: 'col-vec-2x1',
        name: 'Column Vector (2×1)',
        latex: buildMatrixLatex(2, 1, 'pmatrix'),
        wolframHint: '{{x}, {y}}',
        keywords: ['column vector', 'vector', '2x1', 'matrix'],
      },
      {
        id: 'col-vec-3x1',
        name: 'Column Vector (3×1)',
        latex: buildMatrixLatex(3, 1, 'pmatrix'),
        wolframHint: '{{x}, {y}, {z}}',
        keywords: ['column vector', 'vector', '3x1', '3d', 'matrix'],
      },
      {
        id: 'row-vec-1x3',
        name: 'Row Vector (1×3)',
        latex: buildMatrixLatex(1, 3, 'pmatrix'),
        wolframHint: '{x, y, z}',
        keywords: ['row vector', 'vector', '1x3', 'matrix'],
        wide: true,
      },
      {
        id: 'piecewise-2',
        name: '2-Case Piecewise Function',
        latex:
          '\\begin{cases} \\placeholder{} & \\text{if } \\placeholder{} \\\\ \\placeholder{} & \\text{otherwise} \\end{cases}',
        wolframHint: 'Piecewise[{{f, cond}}, g]',
        keywords: ['piecewise', 'cases', 'conditional', 'branch', '2-case'],
        wide: true,
      },
      {
        id: 'piecewise-3',
        name: '3-Case Piecewise Function',
        latex:
          '\\begin{cases} \\placeholder{} & \\text{if } \\placeholder{} \\\\ \\placeholder{} & \\text{if } \\placeholder{} \\\\ \\placeholder{} & \\text{otherwise} \\end{cases}',
        wolframHint: 'Piecewise[{{f1, c1}, {f2, c2}}, f3]',
        keywords: ['piecewise', 'cases', 'conditional', 'branch', '3-case'],
        wide: true,
      },
      {
        id: 'binomial',
        name: 'Binomial / Combination',
        latex: '\\binom{\\placeholder{}}{\\placeholder{}}',
        wolframHint: 'Binomial[n, k]',
        keywords: ['binomial', 'choose', 'combination', 'ncr', 'combinatorics'],
      },
      {
        id: 'permutation-npr',
        name: 'Permutation (nPr)',
        latex: '{}_{\\placeholder{}}P_{\\placeholder{}}',
        wolframHint: 'Factorial[n]/Factorial[n - r]',
        keywords: ['permutation', 'npr', 'combinatorics', 'probability'],
      },
      {
        id: 'combination-ncr',
        name: 'Combination (nCr)',
        latex: '{}_{\\placeholder{}}C_{\\placeholder{}}',
        wolframHint: 'Binomial[n, r]',
        keywords: ['combination', 'ncr', 'choose', 'combinatorics', 'probability'],
      },
    ],
  },
  {
    id: 'brackets-accents-quantum',
    code: 'F',
    title: 'Brackets, Accents, Vectors & Quantum',
    subtitle: 'Delimiters, over/under accents, Dirac bra-ket, ∇ ops & sets',
    items: [
      {
        id: 'delim-parens',
        name: 'Parentheses ( )',
        latex: '\\left(\\placeholder{}\\right)',
        wolframHint: '(x)',
        keywords: ['parentheses', 'brackets', 'delimiters', 'group'],
      },
      {
        id: 'delim-square',
        name: 'Square Brackets [ ]',
        latex: '\\left[\\placeholder{}\\right]',
        wolframHint: '[x]',
        keywords: ['square brackets', 'brackets', 'delimiters'],
      },
      {
        id: 'delim-curly',
        name: 'Curly Braces { }',
        latex: '\\left\\{\\placeholder{}\\right\\}',
        wolframHint: '{x}',
        keywords: ['curly braces', 'braces', 'set', 'list', 'delimiters'],
      },
      {
        id: 'delim-abs',
        name: 'Absolute Value | |',
        latex: '\\left|\\placeholder{}\\right|',
        wolframHint: 'Abs[x]',
        keywords: ['absolute value', 'abs', 'modulus', 'bars'],
      },
      {
        id: 'delim-norm',
        name: 'Norm ‖ ‖',
        latex: '\\left\\|\\placeholder{}\\right\\|',
        wolframHint: 'Norm[v]',
        keywords: ['norm', 'magnitude', 'length', 'double bars', 'vector'],
      },
      {
        id: 'delim-floor',
        name: 'Floor ⌊ ⌋',
        latex: '\\lfloor\\placeholder{}\\rfloor',
        wolframHint: 'Floor[x]',
        keywords: ['floor', 'round down', 'integer part'],
      },
      {
        id: 'delim-ceil',
        name: 'Ceiling ⌈ ⌉',
        latex: '\\lceil\\placeholder{}\\rceil',
        wolframHint: 'Ceiling[x]',
        keywords: ['ceiling', 'ceil', 'round up'],
      },
      {
        id: 'accent-vec',
        name: 'Vector Arrow',
        latex: '\\vec{\\placeholder{}}',
        wolframHint: 'Vector',
        keywords: ['vector', 'arrow', 'accent', 'physics'],
      },
      {
        id: 'accent-hat',
        name: 'Unit Vector Hat',
        latex: '\\hat{\\placeholder{}}',
        wolframHint: 'UnitVector[u]',
        keywords: ['hat', 'unit vector', 'operator', 'accent'],
      },
      {
        id: 'accent-overline',
        name: 'Overline / Conjugate',
        latex: '\\overline{\\placeholder{}}',
        wolframHint: 'Conjugate[z]',
        keywords: ['overline', 'bar', 'conjugate', 'mean', 'accent'],
      },
      {
        id: 'accent-tilde',
        name: 'Tilde',
        latex: '\\tilde{\\placeholder{}}',
        wolframHint: 'Tilde',
        keywords: ['tilde', 'accent', 'approximation'],
      },
      {
        id: 'accent-overbrace',
        name: 'Overbrace',
        latex: '\\overbrace{\\placeholder{}}^{\\placeholder{}}',
        wolframHint: 'Overbrace',
        keywords: ['overbrace', 'brace', 'annotation', 'over'],
      },
      {
        id: 'accent-underbrace',
        name: 'Underbrace',
        latex: '\\underbrace{\\placeholder{}}_{\\placeholder{}}',
        wolframHint: 'Underbrace',
        keywords: ['underbrace', 'brace', 'annotation', 'under'],
      },
      {
        id: 'quantum-bra',
        name: 'Dirac Bra ⟨ψ|',
        latex: '\\langle \\placeholder{} |',
        wolframHint: 'Bra[ψ]',
        keywords: ['bra', 'quantum', 'dirac', 'physics', 'ket'],
      },
      {
        id: 'quantum-ket',
        name: 'Dirac Ket |ψ⟩',
        latex: '| \\placeholder{} \\rangle',
        wolframHint: 'Ket[ψ]',
        keywords: ['ket', 'quantum', 'dirac', 'physics', 'state'],
      },
      {
        id: 'quantum-inner',
        name: 'Inner Product ⟨ψ|φ⟩',
        latex: '\\langle \\placeholder{} | \\placeholder{} \\rangle',
        wolframHint: 'InnerProduct[ψ, φ]',
        keywords: ['inner product', 'braket', 'quantum', 'dirac', 'overlap'],
      },
      {
        id: 'quantum-outer',
        name: 'Outer Product |ψ⟩⟨φ|',
        latex: '| \\placeholder{} \\rangle \\langle \\placeholder{} |',
        wolframHint: 'OuterProduct[ψ, φ]',
        keywords: ['outer product', 'projector', 'ketbra', 'quantum', 'dirac'],
      },
      {
        id: 'quantum-expectation',
        name: 'Expectation Value ⟨ψ|A|φ⟩',
        latex: '\\langle \\placeholder{} | \\placeholder{} | \\placeholder{} \\rangle',
        wolframHint: 'ExpectationValue[ψ, H, φ]',
        keywords: ['expectation value', 'matrix element', 'sandwich', 'quantum', 'dirac'],
      },
      {
        id: 'quantum-commutator',
        name: 'Commutator [A, B]',
        latex: '[\\placeholder{}, \\placeholder{}]',
        wolframHint: 'Commutator[A, B]',
        keywords: ['commutator', 'quantum', 'lie bracket', 'physics'],
      },
      {
        id: 'quantum-anticommutator',
        name: 'Anticommutator {A, B}',
        latex: '\\{\\placeholder{}, \\placeholder{}\\}',
        wolframHint: 'Anticommutator[A, B]',
        keywords: ['anticommutator', 'quantum', 'fermion', 'physics'],
      },
      {
        id: 'vec-grad',
        name: 'Gradient (∇f)',
        latex: '\\nabla \\placeholder{}',
        wolframHint: 'Grad[f, {x, y, z}]',
        keywords: ['gradient', 'grad', 'nabla', 'del', 'vector calculus'],
      },
      {
        id: 'vec-div',
        name: 'Divergence (∇·F)',
        latex: '\\nabla \\cdot \\placeholder{}',
        wolframHint: 'Div[F, {x, y, z}]',
        keywords: ['divergence', 'div', 'nabla', 'vector calculus'],
      },
      {
        id: 'vec-curl',
        name: 'Curl (∇×F)',
        latex: '\\nabla \\times \\placeholder{}',
        wolframHint: 'Curl[F, {x, y, z}]',
        keywords: ['curl', 'nabla', 'cross', 'vector calculus'],
      },
      {
        id: 'vec-laplacian',
        name: 'Laplacian (∇²f)',
        latex: '\\nabla^2 \\placeholder{}',
        wolframHint: 'Laplacian[f, {x, y, z}]',
        keywords: ['laplacian', 'nabla', 'vector calculus', 'pde'],
      },
      {
        id: 'set-builder',
        name: 'Set Builder Notation',
        latex: '\\{\\, \\placeholder{} \\in \\placeholder{} \\mid \\placeholder{} \\,\\}',
        wolframHint: 'SetBuilder[x ∈ S, cond]',
        keywords: ['set builder', 'set', 'comprehension', 'such that', 'logic'],
        wide: true,
      },
    ],
  },
];

/**
 * Filter math structure categories by a search query matching name, keywords,
 * category title, or Wolfram hint.
 */
export function filterMathStructureCategories(
  categories: MathStructureCategory[],
  query: string
): MathStructureCategory[] {
  const q = query.trim().toLowerCase();
  if (!q) return categories;
  const tokens = q.split(/\s+/).filter(Boolean);

  return categories
    .map((cat) => {
      const catTitle = cat.title.toLowerCase();
      const matchedItems = cat.items.filter((item) => {
        const hay = [
          item.name,
          item.wolframHint ?? '',
          ...item.keywords,
          catTitle,
        ]
          .join(' ')
          .toLowerCase();
        return tokens.every((tok) => hay.includes(tok));
      });
      return {
        ...cat,
        items: matchedItems,
      };
    })
    .filter(
      (cat) =>
        cat.items.length > 0 ||
        (cat.hasMatrixBuilder &&
          tokens.every((tok) =>
            'matrix builder rows cols determinant bracket grid'.includes(tok)
          ))
    );
}
