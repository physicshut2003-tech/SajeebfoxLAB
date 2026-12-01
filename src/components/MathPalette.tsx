import { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';

export interface PaletteSymbolItem {
  id: string;
  label: string;
  insert: string;
  /** LaTeX template with \placeholder{} boxes for MathLive 2D Math mode */
  latexInsert?: string;
  /** Cursor offset from start of `insert` in Code mode; defaults to `insert.length` */
  cursorOffset?: number;
  name: string;
  wolfram?: string;
  escAlias?: string;
  shortcut?: string;
  wide?: boolean;
}

export interface PaletteInsertPayload {
  insert: string;
  cursorOffset?: number;
  latexInsert?: string;
}

interface PaletteGroup {
  title: string;
  items: PaletteSymbolItem[];
}

interface PaletteTabSpec {
  id: string;
  shortLabel: string;
  fullTitle: string;
  groups: PaletteGroup[];
}

const PALETTE_TABS: PaletteTabSpec[] = [
  {
    id: 'algebra',
    shortLabel: 'Algebra',
    fullTitle: 'Algebra, Powers, Roots & Piecewise',
    groups: [
      {
        title: 'Fractions, Powers & Roots',
        items: [
          {
            id: 'frac-tpl',
            label: 'a/b',
            insert: '()/()',
            cursorOffset: 1,
            latexInsert: '\\frac{\\placeholder{}}{\\placeholder{}}',
            name: 'Fraction',
            wolfram: 'Divide',
            shortcut: '/ or Ctrl+/',
          },
          {
            id: 'pow-tpl',
            label: 'xⁿ',
            insert: '^()',
            cursorOffset: 2,
            latexInsert: '\\placeholder{}^{\\placeholder{}}',
            name: 'Power / Superscript',
            wolfram: 'Power',
            shortcut: '^ or Ctrl+6',
          },
          {
            id: 'sub-tpl',
            label: 'xₙ',
            insert: '_',
            latexInsert: '\\placeholder{}_{\\placeholder{}}',
            name: 'Subscript',
            shortcut: '_',
          },
          {
            id: 'subsup-tpl',
            label: 'xₙᵐ',
            insert: 'x_n^m',
            latexInsert: '\\placeholder{}_{\\placeholder{}}^{\\placeholder{}}',
            name: 'Subscript & Superscript',
          },
          {
            id: 'sqrt-tpl',
            label: '√□',
            insert: 'Sqrt[]',
            cursorOffset: 5,
            latexInsert: '\\sqrt{\\placeholder{}}',
            name: 'Square Root',
            wolfram: 'Sqrt[]',
            shortcut: '\\sqrt',
          },
          {
            id: 'nroot-tpl',
            label: 'ⁿ√□',
            insert: '()^(1/3)',
            cursorOffset: 1,
            latexInsert: '\\sqrt[\\placeholder{}]{\\placeholder{}}',
            name: 'Nth Root',
            wolfram: 'x^(1/n)',
          },
          {
            id: 'abs-tpl',
            label: '|x|',
            insert: 'Abs[]',
            cursorOffset: 4,
            latexInsert: '\\left|\\placeholder{}\\right|',
            name: 'Absolute Value',
            wolfram: 'Abs[]',
          },
          {
            id: 'floor-tpl',
            label: '⌊x⌋',
            insert: 'Floor[]',
            cursorOffset: 6,
            latexInsert: '\\lfloor\\placeholder{}\\rfloor',
            name: 'Floor',
            wolfram: 'Floor[]',
          },
          {
            id: 'ceil-tpl',
            label: '⌈x⌉',
            insert: 'Ceiling[]',
            cursorOffset: 8,
            latexInsert: '\\lceil\\placeholder{}\\rceil',
            name: 'Ceiling',
            wolfram: 'Ceiling[]',
          },
          {
            id: 'binom-tpl',
            label: '(n k)',
            insert: 'Binomial[, ]',
            cursorOffset: 9,
            latexInsert: '\\binom{\\placeholder{}}{\\placeholder{}}',
            name: 'Binomial / Combination',
            wolfram: 'Binomial[n, k]',
          },
          {
            id: 'piecewise-tpl',
            label: '{cases',
            insert: 'Piecewise[{{x^2, x > 0}}, 0]',
            cursorOffset: 12,
            latexInsert:
              '\\begin{cases} \\placeholder{} & \\text{if } \\placeholder{} \\\\ \\placeholder{} & \\text{otherwise} \\end{cases}',
            name: 'Piecewise Function',
            wolfram: 'Piecewise',
            wide: true,
          },
        ],
      },
      {
        title: 'Comparison, Rules & Assignment',
        items: [
          { id: 'eq', label: '==', insert: ' == ', latexInsert: '=', name: 'Equal', wolfram: 'Equal' },
          { id: 'neq', label: '≠', insert: ' ≠ ', latexInsert: '\\neq ', name: 'Not Equal', wolfram: 'Unequal', escAlias: '!=' },
          { id: 'le', label: '≤', insert: ' ≤ ', latexInsert: '\\le ', name: 'Less or Equal', wolfram: 'LessEqual', escAlias: '<=' },
          { id: 'ge', label: '≥', insert: ' ≥ ', latexInsert: '\\ge ', name: 'Greater or Equal', wolfram: 'GreaterEqual', escAlias: '>=' },
          { id: 'pm', label: '±', insert: ' ± ', latexInsert: '\\pm ', name: 'Plus-Minus', escAlias: '+-' },
          { id: 'setd', label: ':=', insert: ' := ', latexInsert: ':=', name: 'SetDelayed', wolfram: 'SetDelayed' },
          { id: 'rule', label: '→', insert: ' -> ', latexInsert: '\\to ', name: 'Rule', wolfram: 'Rule', escAlias: '->' },
          { id: 'rep', label: '/.', insert: ' /. ', latexInsert: '/.', name: 'ReplaceAll', wolfram: 'ReplaceAll' },
          { id: 'fact', label: '!', insert: '!', latexInsert: '!', name: 'Factorial', wolfram: 'Factorial' },
          { id: 'inf', label: '∞', insert: 'Infinity', latexInsert: '\\infty', name: 'Infinity', wolfram: 'Infinity', escAlias: 'inf' },
        ],
      },
    ],
  },
  {
    id: 'calculus',
    shortLabel: 'Calculus',
    fullTitle: 'Derivatives, Integrals, Limits & Sums',
    groups: [
      {
        title: 'Derivatives',
        items: [
          {
            id: 'ddx',
            label: 'd/dx',
            insert: 'D[, x]',
            cursorOffset: 2,
            latexInsert: '\\frac{d}{d\\placeholder{}}\\left(\\placeholder{}\\right)',
            name: 'Ordinary Derivative',
            wolfram: 'D[f, x]',
            wide: true,
          },
          {
            id: 'dn-dxn',
            label: 'dⁿ/dxⁿ',
            insert: 'D[, {x, 2}]',
            cursorOffset: 2,
            latexInsert:
              '\\frac{d^{\\placeholder{}}}{d\\placeholder{}^{\\placeholder{}}}\\left(\\placeholder{}\\right)',
            name: 'Higher-Order Derivative',
            wolfram: 'D[f, {x, n}]',
            wide: true,
          },
          {
            id: 'pdx',
            label: '∂/∂x',
            insert: 'D[, x]',
            cursorOffset: 2,
            latexInsert:
              '\\frac{\\partial}{\\partial \\placeholder{}}\\left(\\placeholder{}\\right)',
            name: 'Partial Derivative',
            wolfram: 'D[f, x]',
            escAlias: 'pd',
            wide: true,
          },
          {
            id: 'mixed-pd',
            label: '∂²/∂x∂y',
            insert: 'D[, x, y]',
            cursorOffset: 2,
            latexInsert:
              '\\frac{\\partial^2 \\placeholder{}}{\\partial \\placeholder{} \\partial \\placeholder{}}',
            name: 'Mixed Partial Derivative',
            wolfram: 'D[f, x, y]',
            wide: true,
          },
          {
            id: 'dot-t',
            label: 'ẋ',
            insert: 'D[x[t], t]',
            cursorOffset: 2,
            latexInsert: '\\dot{\\placeholder{}}',
            name: 'Newton 1st Time Derivative',
            wolfram: 'D[x[t], t]',
          },
          {
            id: 'ddot-t',
            label: 'ẍ',
            insert: 'D[x[t], {t, 2}]',
            cursorOffset: 2,
            latexInsert: '\\ddot{\\placeholder{}}',
            name: 'Newton 2nd Time Derivative',
            wolfram: 'D[x[t], {t, 2}]',
          },
        ],
      },
      {
        title: 'Integrals',
        items: [
          {
            id: 'int',
            label: '∫',
            insert: 'Integrate[, x]',
            cursorOffset: 10,
            latexInsert: '\\int \\placeholder{}\\,d\\placeholder{}',
            name: 'Indefinite Integral',
            wolfram: 'Integrate[f, x]',
            escAlias: 'int',
          },
          {
            id: 'dint',
            label: '∫ₐᵇ',
            insert: 'Integrate[, {x, 0, Pi}]',
            cursorOffset: 10,
            latexInsert:
              '\\int_{\\placeholder{}}^{\\placeholder{}} \\placeholder{}\\,d\\placeholder{}',
            name: 'Definite Integral',
            wolfram: 'Integrate[f, {x, a, b}]',
            escAlias: 'dintt',
            wide: true,
          },
          {
            id: 'iint',
            label: '∬',
            insert: 'Integrate[, x, y]',
            cursorOffset: 10,
            latexInsert:
              '\\iint_{\\placeholder{}} \\placeholder{}\\,d\\placeholder{}\\,d\\placeholder{}',
            name: 'Double Integral',
            wolfram: 'Integrate[f, x, y]',
          },
          {
            id: 'iiint',
            label: '∭',
            insert: 'Integrate[, x, y, z]',
            cursorOffset: 10,
            latexInsert: '\\iiint_{\\placeholder{}} \\placeholder{}\\,dV',
            name: 'Triple Integral',
            wolfram: 'Integrate[f, x, y, z]',
          },
          {
            id: 'oint',
            label: '∮',
            insert: 'ContourIntegral[, C]',
            cursorOffset: 16,
            latexInsert:
              '\\oint_{\\placeholder{}} \\placeholder{}\\cdot d\\vec{\\placeholder{}}',
            name: 'Contour / Closed-Loop Integral',
            wolfram: 'ContourIntegral',
          },
        ],
      },
      {
        title: 'Limits, Sums & Products',
        items: [
          {
            id: 'lim',
            label: 'lim',
            insert: 'Limit[, x -> 0]',
            cursorOffset: 6,
            latexInsert: '\\lim_{\\placeholder{} \\to \\placeholder{}} \\placeholder{}',
            name: 'Limit',
            wolfram: 'Limit[f, x -> a]',
            wide: true,
          },
          {
            id: 'sum',
            label: '∑',
            insert: 'Sum[, {n, 1, 10}]',
            cursorOffset: 4,
            latexInsert:
              '\\sum_{\\placeholder{}=\\placeholder{}}^{\\placeholder{}} \\placeholder{}',
            name: 'Summation',
            wolfram: 'Sum[f, {n, a, b}]',
            escAlias: 'sum',
          },
          {
            id: 'prod',
            label: '∏',
            insert: 'Product[, {k, 1, 5}]',
            cursorOffset: 8,
            latexInsert:
              '\\prod_{\\placeholder{}=\\placeholder{}}^{\\placeholder{}} \\placeholder{}',
            name: 'Product',
            wolfram: 'Product[f, {k, a, b}]',
            escAlias: 'prod',
          },
          {
            id: 'series',
            label: 'Series',
            insert: 'Series[, {x, 0, 5}]',
            cursorOffset: 7,
            latexInsert: '\\operatorname{Series}[\\placeholder{}, \\{x, 0, 5\\}]',
            name: 'Taylor Series',
            wolfram: 'Series',
          },
        ],
      },
    ],
  },
  {
    id: 'linear',
    shortLabel: 'Linear',
    fullTitle: 'Matrices, Vectors & Linear Algebra',
    groups: [
      {
        title: 'Matrices & Determinants',
        items: [
          {
            id: 'mat22',
            label: '2×2 ( )',
            insert: '{{a, b}, {c, d}}',
            cursorOffset: 2,
            latexInsert:
              '\\begin{pmatrix} \\placeholder{} & \\placeholder{} \\\\ \\placeholder{} & \\placeholder{} \\end{pmatrix}',
            name: '2×2 Parenthesis Matrix',
            wolfram: '{{a, b}, {c, d}}',
            wide: true,
          },
          {
            id: 'mat33',
            label: '3×3 ( )',
            insert: '{{1, 0, 0}, {0, 1, 0}, {0, 0, 1}}',
            cursorOffset: 2,
            latexInsert:
              '\\begin{pmatrix} \\placeholder{} & \\placeholder{} & \\placeholder{} \\\\ \\placeholder{} & \\placeholder{} & \\placeholder{} \\\\ \\placeholder{} & \\placeholder{} & \\placeholder{} \\end{pmatrix}',
            name: '3×3 Parenthesis Matrix',
            wolfram: '3×3 Matrix',
            wide: true,
          },
          {
            id: 'bmat22',
            label: '2×2 [ ]',
            insert: '{{a, b}, {c, d}}',
            cursorOffset: 2,
            latexInsert:
              '\\begin{bmatrix} \\placeholder{} & \\placeholder{} \\\\ \\placeholder{} & \\placeholder{} \\end{bmatrix}',
            name: 'Bracket Matrix',
            wolfram: '{{a, b}, {c, d}}',
            wide: true,
          },
          {
            id: 'det22',
            label: 'det | |',
            insert: 'Det[{{a, b}, {c, d}}]',
            cursorOffset: 6,
            latexInsert:
              '\\begin{vmatrix} \\placeholder{} & \\placeholder{} \\\\ \\placeholder{} & \\placeholder{} \\end{vmatrix}',
            name: '2×2 Determinant',
            wolfram: 'Det[M]',
            wide: true,
          },
        ],
      },
      {
        title: 'Vectors, Norms & Conjugates',
        items: [
          {
            id: 'vec-arrow',
            label: 'v⃗',
            insert: 'v',
            latexInsert: '\\vec{\\placeholder{}}',
            name: 'Vector Arrow',
            wolfram: 'Vector',
          },
          {
            id: 'unit-hat',
            label: 'û',
            insert: 'UnitVector[u]',
            cursorOffset: 11,
            latexInsert: '\\hat{\\placeholder{}}',
            name: 'Unit Vector Hat',
            wolfram: 'UnitVector',
          },
          {
            id: 'norm-tpl',
            label: '‖v‖',
            insert: 'Norm[]',
            cursorOffset: 5,
            latexInsert: '\\left\\|\\placeholder{}\\right\\|',
            name: 'Vector Norm',
            wolfram: 'Norm[]',
          },
          {
            id: 'conj-tpl',
            label: 'z̄',
            insert: 'Conjugate[]',
            cursorOffset: 10,
            latexInsert: '\\overline{\\placeholder{}}',
            name: 'Complex Conjugate',
            wolfram: 'Conjugate[]',
          },
          {
            id: 'cdot',
            label: '·',
            insert: ' . ',
            latexInsert: '\\cdot ',
            name: 'Dot Product',
            wolfram: 'Dot',
            escAlias: '.',
          },
          {
            id: 'cross',
            label: '×',
            insert: ' × ',
            latexInsert: '\\times ',
            name: 'Cross Product',
            wolfram: 'Cross',
            escAlias: 'cross',
          },
          {
            id: 'inv-fn',
            label: 'Inverse',
            insert: 'Inverse[]',
            cursorOffset: 8,
            latexInsert: '\\operatorname{Inverse}[\\placeholder{}]',
            name: 'Matrix Inverse',
            wolfram: 'Inverse[M]',
            wide: true,
          },
          {
            id: 'eig-fn',
            label: 'Eigenvals',
            insert: 'Eigenvalues[]',
            cursorOffset: 12,
            latexInsert: '\\operatorname{Eigenvalues}[\\placeholder{}]',
            name: 'Eigenvalues',
            wolfram: 'Eigenvalues[M]',
            wide: true,
          },
        ],
      },
    ],
  },
  {
    id: 'quantum',
    shortLabel: 'Physics',
    fullTitle: 'Quantum Bra-Ket, Vector Calculus & Sets',
    groups: [
      {
        title: 'Quantum Mechanics (Dirac)',
        items: [
          {
            id: 'bra-tpl',
            label: '⟨ψ|',
            insert: 'Bra[ψ]',
            cursorOffset: 4,
            latexInsert: '\\langle \\placeholder{} |',
            name: 'Bra Vector',
            wolfram: 'Bra[ψ]',
          },
          {
            id: 'ket-tpl',
            label: '|ψ⟩',
            insert: 'Ket[ψ]',
            cursorOffset: 4,
            latexInsert: '| \\placeholder{} \\rangle',
            name: 'Ket Vector',
            wolfram: 'Ket[ψ]',
          },
          {
            id: 'inner-tpl',
            label: '⟨ψ|φ⟩',
            insert: 'InnerProduct[ψ, φ]',
            cursorOffset: 13,
            latexInsert: '\\langle \\placeholder{} | \\placeholder{} \\rangle',
            name: 'Inner Product',
            wolfram: 'InnerProduct[ψ, φ]',
            wide: true,
          },
          {
            id: 'expect-tpl',
            label: '⟨ψ|H|φ⟩',
            insert: 'ExpectationValue[ψ, H, φ]',
            cursorOffset: 17,
            latexInsert:
              '\\langle \\placeholder{} | \\placeholder{} | \\placeholder{} \\rangle',
            name: 'Expectation Value',
            wolfram: 'ExpectationValue',
            wide: true,
          },
          {
            id: 'hbar',
            label: 'ℏ',
            insert: 'ℏ',
            latexInsert: '\\hbar',
            name: 'Reduced Planck Constant',
            escAlias: 'hb',
          },
        ],
      },
      {
        title: 'Vector Calculus',
        items: [
          {
            id: 'grad-tpl',
            label: '∇f',
            insert: 'Grad[, {x, y, z}]',
            cursorOffset: 5,
            latexInsert: '\\nabla \\placeholder{}',
            name: 'Gradient',
            wolfram: 'Grad[f, {x, y, z}]',
            escAlias: 'del',
          },
          {
            id: 'div-tpl',
            label: '∇·F',
            insert: 'Div[, {x, y, z}]',
            cursorOffset: 4,
            latexInsert: '\\nabla \\cdot \\placeholder{}',
            name: 'Divergence',
            wolfram: 'Div[F, {x, y, z}]',
          },
          {
            id: 'curl-tpl',
            label: '∇×F',
            insert: 'Curl[, {x, y, z}]',
            cursorOffset: 5,
            latexInsert: '\\nabla \\times \\placeholder{}',
            name: 'Curl',
            wolfram: 'Curl[F, {x, y, z}]',
          },
          {
            id: 'lap-tpl',
            label: '∇²f',
            insert: 'Laplacian[, {x, y, z}]',
            cursorOffset: 10,
            latexInsert: '\\nabla^2 \\placeholder{}',
            name: 'Laplacian',
            wolfram: 'Laplacian',
          },
          {
            id: 'tensor',
            label: '⊗',
            insert: ' ⊗ ',
            latexInsert: '\\otimes ',
            name: 'Tensor Product',
            wolfram: 'KroneckerProduct',
          },
        ],
      },
      {
        title: 'Set Builder & Logic',
        items: [
          {
            id: 'set-builder',
            label: '{x∈ℝ | …}',
            insert: 'SetBuilder[x ∈ Reals, x > 0]',
            cursorOffset: 11,
            latexInsert:
              '\\{\\, \\placeholder{} \\in \\mathbb{R} \\mid \\placeholder{} \\,\\}',
            name: 'Set Builder Notation',
            wolfram: 'SetBuilder',
            wide: true,
          },
          { id: 'elem', label: '∈', insert: ' ∈ ', latexInsert: '\\in ', name: 'Element', wolfram: 'Element', escAlias: 'el' },
          { id: 'reals', label: 'ℝ', insert: 'Reals', latexInsert: '\\mathbb{R}', name: 'Reals', wolfram: 'Reals' },
          { id: 'complexes', label: 'ℂ', insert: 'Complexes', latexInsert: '\\mathbb{C}', name: 'Complexes', wolfram: 'Complexes' },
          { id: 'union', label: '∪', insert: ' ∪ ', latexInsert: '\\cup ', name: 'Union', wolfram: 'Union', escAlias: 'un' },
          { id: 'inter', label: '∩', insert: ' ∩ ', latexInsert: '\\cap ', name: 'Intersection', wolfram: 'Intersection', escAlias: 'inter' },
          { id: 'forall', label: '∀', insert: '∀', latexInsert: '\\forall ', name: 'ForAll', escAlias: 'fa' },
          { id: 'exists', label: '∃', insert: '∃', latexInsert: '\\exists ', name: 'Exists', escAlias: 'ex' },
          { id: 'approx', label: '≈', insert: ' ≈ ', latexInsert: '\\approx ', name: 'Approximately Equal' },
        ],
      },
    ],
  },
  {
    id: 'greek',
    shortLabel: 'Greek',
    fullTitle: 'Greek Letters & Mathematical Constants',
    groups: [
      {
        title: 'Constants',
        items: [
          { id: 'pi-c', label: 'π', insert: 'Pi', latexInsert: '\\pi', name: 'Pi', wolfram: 'Pi', escAlias: 'p' },
          { id: 'e-c', label: 'e', insert: 'E', latexInsert: 'e', name: "Euler's Number", wolfram: 'E', escAlias: 'ee' },
          { id: 'i-c', label: 'i', insert: 'I', latexInsert: 'i', name: 'Imaginary Unit', wolfram: 'I', escAlias: 'ii' },
          { id: 'inf-c', label: '∞', insert: 'Infinity', latexInsert: '\\infty', name: 'Infinity', wolfram: 'Infinity', escAlias: 'inf' },
          { id: 'deg-c', label: '°', insert: ' Degree', latexInsert: '^{\\circ}', name: 'Degree', wolfram: 'Degree', escAlias: 'deg' },
        ],
      },
      {
        title: 'Lowercase Greek',
        items: [
          { id: 'alpha', label: 'α', insert: 'α', latexInsert: '\\alpha', name: 'Alpha', escAlias: 'a' },
          { id: 'beta', label: 'β', insert: 'β', latexInsert: '\\beta', name: 'Beta', escAlias: 'b' },
          { id: 'gamma', label: 'γ', insert: 'γ', latexInsert: '\\gamma', name: 'Gamma', escAlias: 'g' },
          { id: 'delta', label: 'δ', insert: 'δ', latexInsert: '\\delta', name: 'Delta', escAlias: 'd' },
          { id: 'eps', label: 'ϵ', insert: 'ϵ', latexInsert: '\\epsilon', name: 'Epsilon', escAlias: 'e' },
          { id: 'zeta', label: 'ζ', insert: 'ζ', latexInsert: '\\zeta', name: 'Zeta', escAlias: 'z' },
          { id: 'eta', label: 'η', insert: 'η', latexInsert: '\\eta', name: 'Eta', escAlias: 'h' },
          { id: 'theta', label: 'θ', insert: 'θ', latexInsert: '\\theta', name: 'Theta', escAlias: 'th' },
          { id: 'kappa', label: 'κ', insert: 'κ', latexInsert: '\\kappa', name: 'Kappa', escAlias: 'k' },
          { id: 'lambda', label: 'λ', insert: 'λ', latexInsert: '\\lambda', name: 'Lambda', escAlias: 'l' },
          { id: 'mu', label: 'μ', insert: 'μ', latexInsert: '\\mu', name: 'Mu', escAlias: 'm' },
          { id: 'nu', label: 'ν', insert: 'ν', latexInsert: '\\nu', name: 'Nu', escAlias: 'n' },
          { id: 'xi', label: 'ξ', insert: 'ξ', latexInsert: '\\xi', name: 'Xi', escAlias: 'x' },
          { id: 'rho', label: 'ρ', insert: 'ρ', latexInsert: '\\rho', name: 'Rho', escAlias: 'r' },
          { id: 'sigma', label: 'σ', insert: 'σ', latexInsert: '\\sigma', name: 'Sigma', escAlias: 's' },
          { id: 'tau', label: 'τ', insert: 'τ', latexInsert: '\\tau', name: 'Tau', escAlias: 't' },
          { id: 'phi', label: 'φ', insert: 'φ', latexInsert: '\\varphi', name: 'Phi', escAlias: 'ph' },
          { id: 'chi', label: 'χ', insert: 'χ', latexInsert: '\\chi', name: 'Chi', escAlias: 'ch' },
          { id: 'psi', label: 'ψ', insert: 'ψ', latexInsert: '\\psi', name: 'Psi', escAlias: 'ps' },
          { id: 'omega', label: 'ω', insert: 'ω', latexInsert: '\\omega', name: 'Omega', escAlias: 'w' },
        ],
      },
      {
        title: 'Uppercase Greek',
        items: [
          { id: 'Gamma', label: 'Γ', insert: 'Γ', latexInsert: '\\Gamma', name: 'Capital Gamma', escAlias: 'G' },
          { id: 'Delta', label: 'Δ', insert: 'Δ', latexInsert: '\\Delta', name: 'Capital Delta', escAlias: 'D' },
          { id: 'Theta', label: 'Θ', insert: 'Θ', latexInsert: '\\Theta', name: 'Capital Theta', escAlias: 'Th' },
          { id: 'Lambda', label: 'Λ', insert: 'Λ', latexInsert: '\\Lambda', name: 'Capital Lambda', escAlias: 'L' },
          { id: 'Sigma', label: 'Σ', insert: 'Σ', latexInsert: '\\Sigma', name: 'Capital Sigma', escAlias: 'S' },
          { id: 'Phi', label: 'Φ', insert: 'Φ', latexInsert: '\\Phi', name: 'Capital Phi', escAlias: 'Ph' },
          { id: 'Psi', label: 'Ψ', insert: 'Ψ', latexInsert: '\\Psi', name: 'Capital Psi', escAlias: 'Ps' },
          { id: 'Omega', label: 'Ω', insert: 'Ω', latexInsert: '\\Omega', name: 'Capital Omega', escAlias: 'W' },
        ],
      },
    ],
  },
];

interface MathPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onInsertSymbol: (payload: PaletteInsertPayload) => void;
  activeInputMode?: 'math' | 'code';
}

function formatTooltip(item: PaletteSymbolItem): string {
  const parts: string[] = [item.name];
  if (item.wolfram) parts.push(item.wolfram);
  if (item.escAlias) parts.push(`Esc ${item.escAlias} Esc`);
  else if (item.shortcut) parts.push(item.shortcut);
  return parts.join(' — ');
}

export function MathPalette({
  isOpen,
  onClose,
  onInsertSymbol,
  activeInputMode = 'math',
}: MathPaletteProps) {
  const [activeTabId, setActiveTabId] = useState<string>('algebra');
  const [query, setQuery] = useState('');
  const [hoveredItem, setHoveredItem] = useState<PaletteSymbolItem | null>(null);

  const activeTab =
    PALETTE_TABS.find((t) => t.id === activeTabId) ?? PALETTE_TABS[0];

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return null;
    const results: Array<{ item: PaletteSymbolItem; tab: string }> = [];
    for (const tab of PALETTE_TABS) {
      for (const group of tab.groups) {
        for (const item of group.items) {
          const hay = [
            item.name,
            item.label,
            item.wolfram ?? '',
            item.escAlias ?? '',
            item.shortcut ?? '',
            item.insert,
            group.title,
          ]
            .join(' ')
            .toLowerCase();
          if (hay.includes(q)) {
            results.push({ item, tab: tab.shortLabel });
          }
        }
      }
    }
    return results;
  }, [query]);

  if (!isOpen) return null;

  const emitInsert = (item: PaletteSymbolItem) => {
    onInsertSymbol({
      insert: item.insert,
      cursorOffset: item.cursorOffset,
      latexInsert: item.latexInsert,
    });
  };

  return (
    <aside
      aria-label="Math Structures Palette"
      data-testid="math-palette"
      className="w-full lg:w-[320px] shrink-0 border-t lg:border-t-0 lg:border-l border-[var(--border-hairline)] bg-[var(--bg-surface)] flex flex-col lg:sticky lg:top-14 lg:h-[calc(100vh-3.5rem)]"
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs">
          <h2 className="font-semibold text-[var(--text-primary)]">
            Math Palette
          </h2>
          <span className="text-[var(--text-muted)]" aria-hidden="true">
            ·
          </span>
          <span className="font-mono text-[11px] text-[var(--text-secondary)]">
            {activeInputMode === 'math' ? '2D Math' : 'Code'}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Math Palette"
          className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] rounded transition-colors cursor-pointer"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Search bar */}
      <div className="px-3.5 py-2.5 border-b border-[var(--border-hairline)]">
        <div className="relative">
          <Search
            className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter structures, symbols…"
            aria-label="Search symbols by name, command, or Esc alias"
            data-testid="palette-search"
            className="w-full pl-8 pr-7 py-1.5 text-xs bg-[var(--bg-subtle)] border border-[var(--border-hairline)] focus:border-[var(--border-strong)] rounded text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none transition-colors"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear palette search"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* Category Tabs */}
      {!filteredItems && (
        <div
          role="tablist"
          aria-label="Symbol categories"
          className="grid grid-cols-5 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]"
        >
          {PALETTE_TABS.map((tab) => {
            const active = tab.id === activeTab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTabId(tab.id)}
                className={`py-2 px-1 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap border-b-2 ${
                  active
                    ? 'border-[var(--text-primary)] text-[var(--text-primary)] bg-[var(--bg-surface)]'
                    : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {tab.shortLabel}
              </button>
            );
          })}
        </div>
      )}

      {/* Symbol Grid Area */}
      <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-4">
        {filteredItems ? (
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                {filteredItems.length}{' '}
                {filteredItems.length === 1 ? 'match' : 'matches'}
              </span>
            </div>
            {filteredItems.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] py-4 text-center">
                No matching structures or symbols.
              </p>
            ) : (
              <div className="grid grid-cols-4 gap-1.5">
                {filteredItems.map(({ item }) => (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`palette-btn-${item.id}`}
                    title={formatTooltip(item)}
                    aria-label={formatTooltip(item)}
                    onMouseDown={(e) => e.preventDefault()}
                    onMouseEnter={() => setHoveredItem(item)}
                    onMouseLeave={() => setHoveredItem(null)}
                    onClick={() => emitInsert(item)}
                    className={`wolfram-code h-8 px-1.5 flex items-center justify-center rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] hover:border-[var(--border-strong)] text-[var(--text-primary)] font-mono text-[12px] transition-colors cursor-pointer truncate ${
                      item.wide ? 'col-span-2 text-[11px]' : ''
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <>
            <p className="text-xs text-[var(--text-secondary)]">
              {activeTab.fullTitle}
            </p>
            {activeTab.groups.map((group) => (
              <section key={group.title} className="space-y-1.5">
                <h3 className="text-[11px] font-medium text-[var(--text-muted)]">
                  {group.title}
                </h3>
                <div className="grid grid-cols-4 gap-1.5">
                  {group.items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      data-testid={`palette-btn-${item.id}`}
                      title={formatTooltip(item)}
                      aria-label={formatTooltip(item)}
                      onMouseDown={(e) => e.preventDefault()}
                      onMouseEnter={() => setHoveredItem(item)}
                      onMouseLeave={() => setHoveredItem(null)}
                      onClick={() => emitInsert(item)}
                      className={`wolfram-code h-8 px-1.5 flex items-center justify-center rounded border border-[var(--border-hairline)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] hover:border-[var(--border-strong)] text-[var(--text-primary)] font-mono text-[12px] transition-colors cursor-pointer truncate ${
                        item.wide ? 'col-span-2 text-[11px]' : ''
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </section>
            ))}
          </>
        )}
      </div>

      {/* Footer Tooltip Readout */}
      <div className="px-4 py-2.5 border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[11px]">
        {hoveredItem ? (
          <div className="flex items-center justify-between gap-2 min-w-0">
            <span className="text-[var(--text-primary)] font-medium truncate">
              {hoveredItem.name}
            </span>
            <span className="wolfram-code font-mono text-[var(--text-secondary)] shrink-0">
              {hoveredItem.escAlias
                ? `Esc ${hoveredItem.escAlias} Esc`
                : hoveredItem.shortcut ?? hoveredItem.wolfram ?? ''}
            </span>
          </div>
        ) : (
          <div className="text-[var(--text-muted)]">
            Click any structure to insert at cursor · Tab jumps boxes
          </div>
        )}
      </div>
    </aside>
  );
}
