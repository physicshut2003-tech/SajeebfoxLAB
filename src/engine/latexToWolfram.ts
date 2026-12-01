/**
 * Bidirectional converter between MathLive 2D visual LaTeX and authentic
 * Wolfram Language syntax for `wolframEngine.ts`.
 *
 * Uses balanced-group parsing rather than brittle regexes so nested fractions,
 * integrals, derivatives, roots, powers, trig powers, limits, sums, products,
 * and matrices translate cleanly and predictably.
 */

const GREEK_LATEX_TO_UNICODE: Record<string, string> = {
  alpha: 'α',
  beta: 'β',
  gamma: 'γ',
  delta: 'δ',
  epsilon: 'ε',
  varepsilon: 'ε',
  zeta: 'ζ',
  eta: 'η',
  theta: 'θ',
  vartheta: 'ϑ',
  iota: 'ι',
  kappa: 'κ',
  lambda: 'λ',
  mu: 'μ',
  nu: 'ν',
  xi: 'ξ',
  varpi: 'ϖ',
  rho: 'ρ',
  varrho: 'ϱ',
  sigma: 'σ',
  varsigma: 'ς',
  tau: 'τ',
  upsilon: 'υ',
  phi: 'φ',
  varphi: 'φ',
  chi: 'χ',
  psi: 'ψ',
  omega: 'ω',
  Gamma: 'Γ',
  Delta: 'Δ',
  Theta: 'Θ',
  Lambda: 'Λ',
  Xi: 'Ξ',
  Pi: 'Π',
  Sigma: 'Σ',
  Upsilon: 'Υ',
  Phi: 'Φ',
  Psi: 'Ψ',
  Omega: 'Ω',
  hbar: 'ℏ',
  nabla: '∇',
  AA: 'Å',
  ell: 'ℓ',
  aleph: 'ℵ',
  beth: 'ℶ',
  wp: '℘',
  Box: '□',
  top: '⊤',
  blacksquare: '∎',
  triangle: '△',
  angle: '∠',
  measuredangle: '∡',
};

const UNICODE_TO_LATEX_GREEK: Record<string, string> = {
  α: '\\alpha',
  β: '\\beta',
  γ: '\\gamma',
  δ: '\\delta',
  ϵ: '\\epsilon',
  ε: '\\varepsilon',
  ζ: '\\zeta',
  η: '\\eta',
  θ: '\\theta',
  ι: '\\iota',
  κ: '\\kappa',
  λ: '\\lambda',
  μ: '\\mu',
  ν: '\\nu',
  ξ: '\\xi',
  ρ: '\\rho',
  σ: '\\sigma',
  τ: '\\tau',
  υ: '\\upsilon',
  φ: '\\varphi',
  ϕ: '\\phi',
  χ: '\\chi',
  ψ: '\\psi',
  ω: '\\omega',
  Γ: '\\Gamma',
  Δ: '\\Delta',
  Θ: '\\Theta',
  Λ: '\\Lambda',
  Ξ: '\\Xi',
  Π: '\\Pi',
  Σ: '\\Sigma',
  Φ: '\\Phi',
  Ψ: '\\Psi',
  Ω: '\\Omega',
  'ℏ': '\\hbar',
  '∇': '\\nabla',
  'π': '\\pi',
  '∞': '\\infty',
  'ⅇ': 'e',
  'ⅈ': 'i',
};

const LATEX_FUNC_TO_WOLFRAM: Record<string, string> = {
  sin: 'Sin',
  cos: 'Cos',
  tan: 'Tan',
  cot: 'Cot',
  sec: 'Sec',
  csc: 'Csc',
  arcsin: 'ArcSin',
  arccos: 'ArcCos',
  arctan: 'ArcTan',
  arccot: 'ArcCot',
  arcsec: 'ArcSec',
  arccsc: 'ArcCsc',
  sinh: 'Sinh',
  cosh: 'Cosh',
  tanh: 'Tanh',
  coth: 'Coth',
  sech: 'Sech',
  csch: 'Csch',
  ln: 'Log',
  log: 'Log',
  exp: 'Exp',
  abs: 'Abs',
  det: 'Det',
  gcd: 'GCD',
  lcm: 'LCM',
  min: 'Min',
  max: 'Max',
  Re: 'Re',
  Im: 'Im',
  arg: 'Arg',
  floor: 'Floor',
  ceil: 'Ceiling',
};

const INVERSE_TRIG_MAP: Record<string, string> = {
  Sin: 'ArcSin',
  Cos: 'ArcCos',
  Tan: 'ArcTan',
  Cot: 'ArcCot',
  Sec: 'ArcSec',
  Csc: 'ArcCsc',
  Sinh: 'ArcSinh',
  Cosh: 'ArcCosh',
  Tanh: 'ArcTanh',
};

const LATEX_OP_MAP: Record<string, string> = {
  cdot: '*',
  times: '×',
  div: '/',
  pm: '±',
  mp: '∓',
  circ: '∘',
  ast: '∗',
  star: '⋆',
  bullet: '∙',
  dagger: '†',
  ddagger: '‡',
  wr: '≀',
  le: '<=',
  leq: '<=',
  ge: '>=',
  geq: '>=',
  ne: '!=',
  neq: '!=',
  to: '->',
  rightarrow: '->',
  leftarrow: '←',
  leftrightarrow: '↔',
  Rightarrow: '⇒',
  Leftarrow: '⇐',
  Leftrightarrow: '⇔',
  mapsto: '↦',
  hookrightarrow: '↪',
  hookleftarrow: '↩',
  twoheadrightarrow: '↠',
  uparrow: '↑',
  downarrow: '↓',
  updownarrow: '↕',
  Uparrow: '⇑',
  Downarrow: '⇓',
  Updownarrow: '⇕',
  nearrow: '↗',
  searrow: '↘',
  swarrow: '↙',
  nwarrow: '↖',
  rightleftharpoons: '⇌',
  Longrightarrow: '⟹',
  Longleftarrow: '⟸',
  Longleftrightarrow: '⟺',
  leadsto: '⇝',
  approx: '≈',
  cong: '≅',
  equiv: '≡',
  sim: '∼',
  simeq: '≃',
  asymp: '≍',
  ll: '≪',
  gg: '≫',
  prec: '≺',
  succ: '≻',
  preceq: '⪯',
  succeq: '⪰',
  triangleq: '≜',
  coloneqq: '≔',
  eqqcolon: '≕',
  perp: '⊥',
  bot: '⊥',
  parallel: '∥',
  nparallel: '∦',
  propto: '∝',
  land: '&&',
  wedge: '&&',
  lor: '||',
  vee: '||',
  lnot: '!',
  neg: '!',
  veebar: '⊻',
  barwedge: '⊼',
  vdash: '⊢',
  dashv: '⊣',
  models: '⊨',
  therefore: '∴',
  because: '∵',
  in: '∈',
  notin: '∉',
  ni: '∋',
  cup: '∪',
  cap: '∩',
  subset: '⊂',
  supset: '⊃',
  subseteq: '⊆',
  supseteq: '⊇',
  nsubset: '⊄',
  subsetneq: '⊊',
  supsetneq: '⊋',
  setminus: '∖',
  uplus: '⊎',
  sqcup: '⊔',
  sqcap: '⊓',
  emptyset: '∅',
  varnothing: '∅',
  otimes: '⊗',
  oplus: '⊕',
  odot: '⊙',
  ominus: '⊖',
  oslash: '⊘',
};

const LATEX_CONST_MAP: Record<string, string> = {
  pi: 'Pi',
  infty: 'Infinity',
  exponentialE: 'E',
  imaginaryI: 'I',
  degree: 'Degree',
  Reals: 'Reals',
  Complexes: 'Complexes',
  Integers: 'Integers',
  Rationals: 'Rationals',
};

const SPACE_COMMANDS = new Set([
  ',',
  ';',
  ':',
  '!',
  ' ',
  'quad',
  'qquad',
  'enspace',
  'thinspace',
  'medspace',
  'thickspace',
  'displaystyle',
  'textstyle',
  'scriptstyle',
  'scriptscriptstyle',
  'limits',
  'nolimits',
]);

const SIZING_COMMANDS = new Set([
  'left',
  'right',
  'mleft',
  'mright',
  'big',
  'Big',
  'bigg',
  'Bigg',
  'bigl',
  'bigr',
  'Bigl',
  'Bigr',
  'biggl',
  'biggr',
  'Biggl',
  'Biggr',
]);

interface ReadGroupResult {
  content: string;
  nextIndex: number;
}

function skipWs(src: string, idx: number): number {
  let i = idx;
  while (i < src.length && /\s/.test(src[i])) i++;
  return i;
}

function readControlSeq(src: string, idx: number): { name: string; nextIndex: number } {
  if (src[idx] !== '\\') return { name: '', nextIndex: idx };
  let i = idx + 1;
  if (i >= src.length) return { name: '', nextIndex: i };
  if (/[A-Za-z]/.test(src[i])) {
    while (i < src.length && /[A-Za-z]/.test(src[i])) i++;
    return { name: src.slice(idx + 1, i), nextIndex: i };
  }
  return { name: src[i], nextIndex: i + 1 };
}

function readBracedGroup(src: string, start: number): ReadGroupResult | null {
  const i0 = skipWs(src, start);
  if (src[i0] !== '{') return null;
  let depth = 0;
  for (let i = i0; i < src.length; i++) {
    if (src[i] === '\\') {
      i++;
      continue;
    }
    if (src[i] === '{') depth++;
    else if (src[i] === '}') {
      depth--;
      if (depth === 0) {
        return { content: src.slice(i0 + 1, i), nextIndex: i + 1 };
      }
    }
  }
  return { content: src.slice(i0 + 1), nextIndex: src.length };
}

function readBracketGroup(src: string, start: number): ReadGroupResult | null {
  const i0 = skipWs(src, start);
  if (src[i0] !== '[') return null;
  let depth = 0;
  for (let i = i0; i < src.length; i++) {
    if (src[i] === '\\') {
      i++;
      continue;
    }
    if (src[i] === '[') depth++;
    else if (src[i] === ']') {
      depth--;
      if (depth === 0) {
        return { content: src.slice(i0 + 1, i), nextIndex: i + 1 };
      }
    }
  }
  return { content: src.slice(i0 + 1), nextIndex: src.length };
}

/** Read either a `{...}` braced group or a single LaTeX token/char */
function readScriptArg(src: string, start: number): ReadGroupResult {
  const i0 = skipWs(src, start);
  if (i0 >= src.length) return { content: '', nextIndex: i0 };
  if (src[i0] === '{') {
    return readBracedGroup(src, i0) ?? { content: '', nextIndex: src.length };
  }
  if (src[i0] === '\\') {
    const cmd = readControlSeq(src, i0);
    return { content: src.slice(i0, cmd.nextIndex), nextIndex: cmd.nextIndex };
  }
  return { content: src[i0], nextIndex: i0 + 1 };
}

/** Read balanced `(...)`, `\left(...\right)`, `[...]`, or `{...}` */
function readDelimited(
  src: string,
  start: number,
  openChar: string,
  closeChar: string
): ReadGroupResult | null {
  let i = skipWs(src, start);
  if (src.startsWith('\\left', i) || src.startsWith('\\mleft', i)) {
    const seq = readControlSeq(src, i);
    i = skipWs(src, seq.nextIndex);
  }
  if (openChar === '\\{' || openChar === '\\|') {
    if (!src.startsWith(openChar, i)) return null;
    i += openChar.length;
  } else {
    if (src[i] !== openChar) return null;
    i += 1;
  }

  const contentStart = i;
  let depth = 1;
  while (i < src.length) {
    if (src.startsWith('\\left', i) || src.startsWith('\\mleft', i)) {
      const seq = readControlSeq(src, i);
      const after = skipWs(src, seq.nextIndex);
      if (openChar.startsWith('\\') ? src.startsWith(openChar, after) : src[after] === openChar) {
        depth++;
        i = after + openChar.length;
        continue;
      }
      i = seq.nextIndex;
      continue;
    }
    if (src.startsWith('\\right', i) || src.startsWith('\\mright', i)) {
      const seq = readControlSeq(src, i);
      const after = skipWs(src, seq.nextIndex);
      if (closeChar.startsWith('\\') ? src.startsWith(closeChar, after) : src[after] === closeChar) {
        depth--;
        if (depth === 0) {
          return {
            content: src.slice(contentStart, i),
            nextIndex: after + closeChar.length,
          };
        }
        i = after + closeChar.length;
        continue;
      }
      i = seq.nextIndex;
      continue;
    }
    if (openChar.startsWith('\\')) {
      if (src.startsWith(openChar, i)) {
        depth++;
        i += openChar.length;
        continue;
      }
      if (src.startsWith(closeChar, i)) {
        depth--;
        if (depth === 0) {
          return { content: src.slice(contentStart, i), nextIndex: i + closeChar.length };
        }
        i += closeChar.length;
        continue;
      }
    } else {
      if (src[i] === '\\') {
        i += 2;
        continue;
      }
      if (src[i] === openChar && openChar !== closeChar) {
        depth++;
      } else if (src[i] === closeChar) {
        depth--;
        if (depth === 0) {
          return { content: src.slice(contentStart, i), nextIndex: i + 1 };
        }
      }
    }
    i++;
  }
  return { content: src.slice(contentStart), nextIndex: src.length };
}

/** Read optional `_{...}` and `^{...}` in either order */
function readSubSup(
  src: string,
  start: number
): { sub: string | null; sup: string | null; nextIndex: number } {
  let i = skipWs(src, start);
  let sub: string | null = null;
  let sup: string | null = null;

  for (let pass = 0; pass < 2; pass++) {
    i = skipWs(src, i);
    // Skip \limits / \nolimits if present
    if (src.startsWith('\\limits', i)) {
      i = skipWs(src, i + 7);
    } else if (src.startsWith('\\nolimits', i)) {
      i = skipWs(src, i + 9);
    }
    if (src[i] === '_' && sub === null) {
      const arg = readScriptArg(src, i + 1);
      sub = arg.content;
      i = arg.nextIndex;
    } else if (src[i] === '^' && sup === null) {
      const arg = readScriptArg(src, i + 1);
      sup = arg.content;
      i = arg.nextIndex;
    } else {
      break;
    }
  }
  return { sub, sup, nextIndex: i };
}

/** Split a string by a delimiter at top level (respecting {}, (), [], \begin..\end) */
function splitTopLevelLatex(src: string, delim: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let envDepth = 0;
  let start = 0;
  for (let i = 0; i < src.length; i++) {
    if (src.startsWith('\\begin{', i)) {
      envDepth++;
      i += 6;
      continue;
    }
    if (src.startsWith('\\end{', i)) {
      envDepth = Math.max(0, envDepth - 1);
      i += 4;
      continue;
    }
    if (depth === 0 && envDepth === 0 && src.startsWith(delim, i)) {
      parts.push(src.slice(start, i));
      i += delim.length - 1;
      start = i + 1;
      continue;
    }
    if (src[i] === '\\') {
      i++;
      continue;
    }
    if (src[i] === '{' || src[i] === '(' || src[i] === '[') depth++;
    else if (src[i] === '}' || src[i] === ')' || src[i] === ']') depth = Math.max(0, depth - 1);
  }
  parts.push(src.slice(start));
  return parts;
}

/**
 * Detect whether a MathLive LaTeX expression still contains any unfilled
 * `\placeholder{}` (or `\placeholder[id]{}`) input boxes.
 */
export function hasUnfilledPlaceholder(raw: string): boolean {
  if (!raw || !raw.includes('\\placeholder')) return false;
  let i = 0;
  while (i < raw.length) {
    const idx = raw.indexOf('\\placeholder', i);
    if (idx === -1) break;
    let j = idx + '\\placeholder'.length;
    if (raw[j] === '[') {
      const opt = readBracketGroup(raw, j);
      if (opt) j = opt.nextIndex;
    }
    const grp = readBracedGroup(raw, j);
    if (!grp) return true;
    if (stripPlaceholders(stripTexColor(grp.content)).trim() === '') {
      return true;
    }
    i = grp.nextIndex;
  }
  return false;
}

/** Remove MathLive placeholder wrappers cleanly while keeping any filled text */
function stripPlaceholders(raw: string): string {
  let out = '';
  let i = 0;
  while (i < raw.length) {
    if (raw.startsWith('\\placeholder', i)) {
      let j = i + '\\placeholder'.length;
      if (raw[j] === '[') {
        const opt = readBracketGroup(raw, j);
        if (opt) j = opt.nextIndex;
      }
      const grp = readBracedGroup(raw, j);
      if (grp) {
        out += stripPlaceholders(grp.content);
        i = grp.nextIndex;
        continue;
      }
      i = j;
      continue;
    }
    out += raw[i];
    i++;
  }
  return out;
}

/**
 * Strip any `\textcolor{color}{content}`, `\textcolor[model]{color}{content}`,
 * `\color{color}`, or `\mathcolor{color}{content}` formatting wrappers recursively
 * while preserving the inner math content so syntax coloring never breaks evaluation.
 */
export function stripTexColor(raw: string): string {
  if (!raw.includes('\\textcolor') && !raw.includes('\\mathcolor') && !raw.includes('\\color')) {
    return raw;
  }
  let out = '';
  let i = 0;
  while (i < raw.length) {
    if (raw[i] === '\\') {
      const seq = readControlSeq(raw, i);
      if (seq.name === 'textcolor' || seq.name === 'mathcolor') {
        let j = seq.nextIndex;
        if (raw[skipWs(raw, j)] === '[') {
          const opt = readBracketGroup(raw, j);
          if (opt) j = opt.nextIndex;
        }
        const colorGrp = readBracedGroup(raw, j);
        if (colorGrp) {
          const contentGrp = readBracedGroup(raw, colorGrp.nextIndex);
          if (contentGrp) {
            out += stripTexColor(contentGrp.content);
            i = contentGrp.nextIndex;
            continue;
          }
          i = colorGrp.nextIndex;
          continue;
        }
      } else if (seq.name === 'color') {
        let j = seq.nextIndex;
        if (raw[skipWs(raw, j)] === '[') {
          const opt = readBracketGroup(raw, j);
          if (opt) j = opt.nextIndex;
        }
        const colorGrp = readBracedGroup(raw, j);
        if (colorGrp) {
          i = colorGrp.nextIndex;
          continue;
        }
      }
      out += raw.slice(i, seq.nextIndex);
      i = seq.nextIndex;
      continue;
    }
    out += raw[i];
    i++;
  }
  return out;
}

/**
 * Inspect whether a `\frac{num}{den}` is a derivative operator like
 * `\frac{d}{dx}`, `\frac{d^2}{dx^2}`, `\frac{\partial}{\partial x}`,
 * `\frac{\partial^2 f}{\partial x \partial y}`, or `\frac{d(x^3)}{dx}`.
 */
function tryParseDerivativeFraction(
  numRaw: string,
  denRaw: string
): {
  varName: string;
  extraVars?: string[];
  order: string | null;
  inlineExpr: string | null;
} | null {
  const norm = (s: string) =>
    s
      .replace(/\\mathrm\{d\}/g, 'd')
      .replace(/\\operatorname\{d\}/g, 'd')
      .replace(/\\differentialD\b/g, 'd')
      .replace(/\\text\{d\}/g, 'd')
      .replace(/\\,/g, '')
      .replace(/\s+/g, ' ')
      .trim();

  const num = norm(numRaw);
  const den = norm(denRaw);

  const normalizeVar = (rawVar: string) =>
    rawVar.startsWith('\\')
      ? GREEK_LATEX_TO_UNICODE[rawVar.slice(1)] ?? rawVar.slice(1)
      : rawVar;

  // Mixed partial derivative: `\frac{\partial^2 f}{\partial x \partial y}` or `\frac{\partial^2}{\partial x \partial y}`
  const mixedDen = den.match(
    /^\\partial\s*([A-Za-z]|\\[A-Za-z]+)\s*\\partial\s*([A-Za-z]|\\[A-Za-z]+)$/
  );
  if (mixedDen) {
    const v1 = normalizeVar(mixedDen[1]);
    const v2 = normalizeVar(mixedDen[2]);
    const pureMixed = num.match(/^\\partial(?:\s*\^\s*(?:\{[^}]+\}|[0-9A-Za-z]))?$/);
    if (pureMixed) {
      return { varName: v1, extraVars: [v2], order: null, inlineExpr: null };
    }
    const inlineMixed = num.match(
      /^\\partial(?:\s*\^\s*(?:\{[^}]+\}|[0-9A-Za-z]))?\s*(.+)$/
    );
    if (inlineMixed) {
      return {
        varName: v1,
        extraVars: [v2],
        order: null,
        inlineExpr: inlineMixed[1].trim(),
      };
    }
  }

  // Match denominator: `d x`, `dx`, `\partial x`, `d x^{2}`, `\partial x^{2}`, `d\theta`
  const denMatch = den.match(
    /^(?:d|\\partial)\s*([A-Za-z]|\\[A-Za-z]+)(?:\s*\^\s*(?:\{([^}]+)\}|([0-9A-Za-z])))?$/
  );
  if (!denMatch) return null;

  const rawVar = denMatch[1];
  const denOrder = (denMatch[2] ?? denMatch[3] ?? '').trim() || null;

  // Match numerator: `d`, `\partial`, `d^{2}`, `\partial^{2}`, OR `d(expr)` / `\partial f`
  const pureNum = num.match(
    /^(?:d|\\partial)(?:\s*\^\s*(?:\{([^}]+)\}|([0-9A-Za-z])))?$/
  );
  const varName = normalizeVar(rawVar);

  if (pureNum) {
    const numOrder = (pureNum[1] ?? pureNum[2] ?? '').trim() || denOrder;
    return { varName, order: numOrder, inlineExpr: null };
  }

  // Inline numerator: e.g. `d(x^2)` or `\partial f`
  const inlineNum = num.match(
    /^(?:d|\\partial)(?:\s*\^\s*(?:\{([^}]+)\}|([0-9A-Za-z])))?\s+(.+)$/
  );
  if (inlineNum) {
    const numOrder = (inlineNum[1] ?? inlineNum[2] ?? '').trim() || denOrder;
    return { varName, order: numOrder, inlineExpr: inlineNum[3].trim() };
  }

  return null;
}

/**
 * Extract multiple differentials (e.g. `\, dx \, dy`, `\, dx \, dy \, dz`, `\, dV`, `\cdot d\vec{r}`)
 * for double, triple, and contour integrals.
 */
function extractMultipleDifferentials(
  src: string,
  start: number,
  expectedCount: number
): { integrandRaw: string; vars: string[]; nextIndex: number } {
  let depth = 0;
  let i = start;
  const foundVars: string[] = [];
  let firstDiffPos = -1;
  let lastDiffEnd = -1;

  while (i < src.length) {
    const ch = src[i];
    if (depth === 0) {
      if (ch === ';' || ch === ',' || ch === '=') break;
      const tail = src.slice(i);
      // Match `\, dx`, `\cdot d\vec{r}`, `\, dV`, `\differentialD x`
      const vecDiff = tail.match(
        /^\s*(?:\\[,;! ]\s*|\\cdot\s*)*(?:\\differentialD\b|\\mathrm\{d\}|\\text\{d\}|\bd)\s*\\vec\{([^}]+)\}/
      );
      if (vecDiff) {
        if (firstDiffPos === -1) firstDiffPos = i;
        foundVars.push(parseLatexSegment(vecDiff[1]) || 'r');
        i += vecDiff[0].length;
        lastDiffEnd = i;
        if (foundVars.length >= expectedCount) break;
        continue;
      }

      const diffMatch = tail.match(
        /^\s*(?:\\[,;! ]\s*|\\cdot\s*)*(?:\\differentialD\b|\\mathrm\{d\}|\\text\{d\}|\bd)\s*([A-Za-z]|\\[A-Za-z]+)/
      );
      if (diffMatch) {
        const candidateVar = diffMatch[1];
        const isGreekVar =
          candidateVar.startsWith('\\') &&
          Boolean(GREEK_LATEX_TO_UNICODE[candidateVar.slice(1)]);
        const isSingleLetterVar = /^[A-Za-z]$/.test(candidateVar);
        const afterPos = i + diffMatch[0].length;
        const nextCh = src[afterPos] ?? '';
        if ((isSingleLetterVar || isGreekVar) && !/[A-Za-z]/.test(nextCh)) {
          if (firstDiffPos === -1) firstDiffPos = i;
          foundVars.push(
            isGreekVar ? GREEK_LATEX_TO_UNICODE[candidateVar.slice(1)] : candidateVar
          );
          i = afterPos;
          lastDiffEnd = i;
          if (foundVars.length >= expectedCount) break;
          continue;
        }
      }
    }

    if (ch === '\\') {
      const seq = readControlSeq(src, i);
      if (seq.name === 'left' || seq.name === 'mleft') depth++;
      else if (seq.name === 'right' || seq.name === 'mright') depth = Math.max(0, depth - 1);
      i = seq.nextIndex;
      continue;
    }
    if (ch === '{' || ch === '(' || ch === '[') depth++;
    else if (ch === '}' || ch === ')' || ch === ']') {
      if (depth === 0) break;
      depth--;
    }
    i++;
  }

  return {
    integrandRaw: src.slice(start, firstDiffPos !== -1 ? firstDiffPos : i).trim(),
    vars: foundVars,
    nextIndex: lastDiffEnd !== -1 ? lastDiffEnd : i,
  };
}

/**
 * Find the differential `d x` / `\, dx` / `\differentialD x` at the top level of
 * an integrand body and split into `{ body, varName }`.
 */
function extractIntegralDifferential(
  src: string,
  start: number
): { integrandRaw: string; varName: string; nextIndex: number } {
  let depth = 0;
  let i = start;

  // Scan forward until top-level relation, semicolon, comma, or differential `d<var>`
  let lastDiffPos = -1;
  let lastDiffEnd = -1;
  let lastDiffVar = 'x';

  while (i < src.length) {
    const ch = src[i];

    if (depth === 0) {
      // Stop at top-level `=`, `;`, `,`, `+`? Wait: `+` can be inside integrand `\int (x + 1) dx`!
      // Only stop at `=`, `;`, `\le`, `\ge`, `\ne`, `\to`, `,`
      if (ch === ';' || ch === ',' || ch === '=') {
        break;
      }

      // Check for `\differentialD <var>` or `\mathrm{d}<var>` or `\, d<var>` or bare `d<var>`
      const tail = src.slice(i);
      const diffMatch = tail.match(
        /^(?:\\[,;! ]\s*)*(?:\\differentialD\b|\\mathrm\{d\}|\\text\{d\}|\bd)\s*([A-Za-z]|\\[A-Za-z]+)/
      );
      if (diffMatch) {
        const candidateVar = diffMatch[1];
        // Make sure `d` isn't followed by a LaTeX command like `\sin` or `\frac`
        const isGreekVar =
          candidateVar.startsWith('\\') &&
          Boolean(GREEK_LATEX_TO_UNICODE[candidateVar.slice(1)]);
        const isSingleLetterVar = /^[A-Za-z]$/.test(candidateVar);

        if (isSingleLetterVar || isGreekVar) {
          // Check next char after candidateVar isn't another letter (e.g. `det`, `div`)
          const afterPos = i + diffMatch[0].length;
          const nextCh = src[afterPos] ?? '';
          if (!/[A-Za-z]/.test(nextCh)) {
            lastDiffPos = i;
            lastDiffEnd = afterPos;
            lastDiffVar = isGreekVar
              ? GREEK_LATEX_TO_UNICODE[candidateVar.slice(1)]
              : candidateVar;
            // Immediately stop right after the differential so `\int x dx + 1` keeps `+ 1` outside!
            return {
              integrandRaw: src.slice(start, lastDiffPos).trim(),
              varName: lastDiffVar,
              nextIndex: lastDiffEnd,
            };
          }
        }
      }
    }

    if (ch === '\\') {
      const seq = readControlSeq(src, i);
      if (seq.name === 'left' || seq.name === 'mleft') depth++;
      else if (seq.name === 'right' || seq.name === 'mright') depth = Math.max(0, depth - 1);
      i = seq.nextIndex;
      continue;
    }
    if (ch === '{' || ch === '(' || ch === '[') depth++;
    else if (ch === '}' || ch === ')' || ch === ']') {
      if (depth === 0) break;
      depth--;
    }
    i++;
  }

  return {
    integrandRaw: src.slice(start, i).trim(),
    varName: lastDiffPos !== -1 ? lastDiffVar : 'x',
    nextIndex: lastDiffPos !== -1 ? lastDiffEnd : i,
  };
}

/**
 * Read the target operand for a prefix operator like `\frac{d}{dx}`, `\lim`, `\sum`, `\prod`.
 */
function readOperatorTarget(src: string, start: number): ReadGroupResult {
  let i = skipWs(src, start);
  if (i >= src.length) return { content: '', nextIndex: i };

  // If immediately followed by `\left(...\right)` or `(...)` or `[...]`, consume that group cleanly
  if (
    src[i] === '(' ||
    src.startsWith('\\left(', i) ||
    src.startsWith('\\mleft(', i)
  ) {
    const grp = readDelimited(src, i, '(', ')');
    if (grp) return grp;
  }
  if (
    src[i] === '[' ||
    src.startsWith('\\left[', i) ||
    src.startsWith('\\mleft[', i)
  ) {
    const grp = readDelimited(src, i, '[', ']');
    if (grp) return grp;
  }

  // Otherwise consume until top-level relation (`=`, `,`, `;`) or end
  let depth = 0;
  const bodyStart = i;
  while (i < src.length) {
    const ch = src[i];
    if (depth === 0 && (ch === '=' || ch === ',' || ch === ';')) break;
    if (ch === '\\') {
      const seq = readControlSeq(src, i);
      if (seq.name === 'left' || seq.name === 'mleft') depth++;
      else if (seq.name === 'right' || seq.name === 'mright') depth = Math.max(0, depth - 1);
      i = seq.nextIndex;
      continue;
    }
    if (ch === '{' || ch === '(' || ch === '[') depth++;
    else if (ch === '}' || ch === ')' || ch === ']') {
      if (depth === 0) break;
      depth--;
    }
    i++;
  }
  return { content: src.slice(bodyStart, i).trim(), nextIndex: i };
}

/** Read the argument of a LaTeX function like `\sin(x)`, `\sin x`, `\sin 2x`, `\sin\theta` */
function readFunctionArg(src: string, start: number): ReadGroupResult {
  const i = skipWs(src, start);
  if (i >= src.length) return { content: '', nextIndex: i };

  if (
    src[i] === '(' ||
    src.startsWith('\\left(', i) ||
    src.startsWith('\\mleft(', i)
  ) {
    const grp = readDelimited(src, i, '(', ')');
    if (grp) return grp;
  }
  if (
    src[i] === '[' ||
    src.startsWith('\\left[', i) ||
    src.startsWith('\\mleft[', i)
  ) {
    const grp = readDelimited(src, i, '[', ']');
    if (grp) return grp;
  }
  if (src[i] === '{') {
    const grp = readBracedGroup(src, i);
    if (grp) return grp;
  }

  // Bare argument up to next binary op / separator (e.g. `\sin 2x`, `\cos \theta`, `\ln x^2`)
  let j = i;
  let depth = 0;
  while (j < src.length) {
    const ch = src[j];
    if (depth === 0) {
      if (
        ch === '+' ||
        ch === '-' ||
        ch === '=' ||
        ch === ',' ||
        ch === ';' ||
        ch === ')' ||
        ch === ']' ||
        ch === '}'
      ) {
        if (j > i) break;
      }
      // Stop before differential `\, dx` inside an integral
      if (src.slice(j).match(/^\\[,;! ]\s*(?:\\differentialD\b|\\mathrm\{d\}|d[A-Za-z\\])/)) {
        break;
      }
      if (ch === '\\') {
        const seq = readControlSeq(src, j);
        if (
          LATEX_OP_MAP[seq.name] ||
          seq.name === 'int' ||
          seq.name === 'sum' ||
          seq.name === 'prod' ||
          seq.name === 'lim' ||
          seq.name === 'right' ||
          seq.name === 'mright'
        ) {
          break;
        }
        if (seq.name === 'frac' || seq.name === 'sqrt') {
          j = seq.nextIndex;
          if (seq.name === 'sqrt' && src[skipWs(src, j)] === '[') {
            const opt = readBracketGroup(src, j);
            if (opt) j = opt.nextIndex;
          }
          const g1 = readBracedGroup(src, j) ?? readScriptArg(src, j);
          if (g1) j = g1.nextIndex;
          if (seq.name === 'frac') {
            const g2 = readBracedGroup(src, j) ?? readScriptArg(src, j);
            if (g2) j = g2.nextIndex;
          }
          continue;
        }
        if (LATEX_FUNC_TO_WOLFRAM[seq.name] && j > i) {
          break;
        }
        j = seq.nextIndex;
        continue;
      }
    }
    if (ch === '{' || ch === '(' || ch === '[') depth++;
    else if (ch === '}' || ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
    j++;
  }
  return { content: src.slice(i, j).trim(), nextIndex: j };
}

function isSimpleAtom(expr: string): boolean {
  return /^[A-Za-z0-9α-ωΑ-Ωℏ∇]+$/.test(expr.trim());
}

function wrapPowerBase(base: string): string {
  const b = base.trim();
  if (!b) return '';
  if (b.startsWith('(') && b.endsWith(')')) return b;
  if (/^[A-Za-z][A-Za-z0-9]*\[.*\]$/.test(b)) return b;
  return `(${b})`;
}

function wrapPowerExp(exp: string): string {
  const e = exp.trim();
  if (!e) return '';
  if (e.startsWith('(') && e.endsWith(')')) return e;
  return `(${e})`;
}

interface TokenChunk {
  text: string;
  kind: 'atom' | 'op';
}

function joinChunks(chunks: TokenChunk[]): string {
  let out = '';
  for (let i = 0; i < chunks.length; i++) {
    const cur = chunks[i];
    if (!cur.text) continue;
    if (i > 0) {
      const prev = chunks[i - 1];
      if (cur.kind === 'op') {
        if (cur.text === ',' || cur.text === ';' || cur.text === '!') {
          out += cur.text + (cur.text === '!' ? '' : ' ');
          continue;
        }
        if (cur.text === '^' || cur.text === '/') {
          out += cur.text;
          continue;
        }
        out += ` ${cur.text} `;
        continue;
      }
      if (prev.kind === 'atom') {
        out += ` ${cur.text}`;
        continue;
      }
    }
    out += cur.text;
  }
  return out.replace(/\s+/g, ' ').replace(/\(\s+/g, '(').replace(/\s+\)/g, ')').trim();
}

function parseLatexSegment(rawSrc: string): string {
  const src = stripPlaceholders(stripTexColor(rawSrc)).trim();
  if (!src) return '';

  const chunks: TokenChunk[] = [];
  let i = 0;

  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    // Power `^{...}` attached to the previous atom
    if (ch === '^') {
      const expRaw = readScriptArg(src, i + 1);
      i = expRaw.nextIndex;
      const expTrim = expRaw.content.trim();
      if (expTrim === '\\circ' || expTrim === '°') {
        chunks.push({ text: '*', kind: 'op' });
        chunks.push({ text: 'Degree', kind: 'atom' });
        continue;
      }
      const expW = parseLatexSegment(expTrim);
      if (chunks.length > 0 && chunks[chunks.length - 1].kind === 'atom') {
        const prev = chunks[chunks.length - 1];
        // Special-case Euler's number `e^{x}` -> `E^(x)`
        const base = prev.text === 'e' ? 'E' : prev.text;
        const formattedBase = isSimpleAtom(base) || /^[A-Z][A-Za-z]*\[.*\]$/.test(base)
          ? base
          : wrapPowerBase(base);
        const formattedExp = isSimpleAtom(expW) ? expW : wrapPowerExp(expW);
        prev.text = `${formattedBase}^${formattedExp}`;
      } else {
        chunks.push({ text: `^${wrapPowerExp(expW)}`, kind: 'atom' });
      }
      continue;
    }

    // Subscript `_{...}` attached to the previous atom (e.g. x_{1} -> x1)
    if (ch === '_') {
      const subRaw = readScriptArg(src, i + 1);
      i = subRaw.nextIndex;
      const subClean = parseLatexSegment(subRaw.content).replace(/[^A-Za-z0-9]/g, '');
      if (chunks.length > 0 && chunks[chunks.length - 1].kind === 'atom' && subClean) {
        chunks[chunks.length - 1].text += subClean;
      }
      continue;
    }

    // Delimited parentheses `(...)`
    if (ch === '(') {
      const grp = readDelimited(src, i, '(', ')');
      if (grp) {
        chunks.push({ text: `(${parseLatexSegment(grp.content)})`, kind: 'atom' });
        i = grp.nextIndex;
        continue;
      }
    }

    // Delimited square brackets `[...]` (Wolfram calls or grouping)
    if (ch === '[') {
      const grp = readDelimited(src, i, '[', ']');
      if (grp) {
        const inner = splitTopLevelLatex(grp.content, ',')
          .map((p) => parseLatexSegment(p))
          .join(', ');
        if (chunks.length > 0 && chunks[chunks.length - 1].kind === 'atom' && /^[A-Z][A-Za-z0-9]*$/.test(chunks[chunks.length - 1].text)) {
          chunks[chunks.length - 1].text += `[${inner}]`;
        } else {
          chunks.push({ text: `(${inner})`, kind: 'atom' });
        }
        i = grp.nextIndex;
        continue;
      }
    }

    // Permutations `{}_{n}P_{r}` & Combinations `{}_{n}C_{r}` OR bare grouping braces `{...}`
    if (ch === '{') {
      const grp = readBracedGroup(src, i);
      if (grp) {
        if (grp.content.trim() === '' && src[skipWs(src, grp.nextIndex)] === '_') {
          const nArg = readScriptArg(src, skipWs(src, grp.nextIndex) + 1);
          const afterN = skipWs(src, nArg.nextIndex);
          const letter = src[afterN];
          if ((letter === 'P' || letter === 'C') && src[skipWs(src, afterN + 1)] === '_') {
            const rArg = readScriptArg(src, skipWs(src, afterN + 1) + 1);
            const nW = parseLatexSegment(nArg.content);
            const rW = parseLatexSegment(rArg.content);
            chunks.push({
              text:
                letter === 'C'
                  ? `Binomial[${nW}, ${rW}]`
                  : `((${nW})!/(${nW} - ${rW})!)`,
              kind: 'atom',
            });
            i = rArg.nextIndex;
            continue;
          }
        }
        const inner = parseLatexSegment(grp.content);
        if (inner) chunks.push({ text: inner, kind: 'atom' });
        i = grp.nextIndex;
        continue;
      }
    }

    // Pipe: Dirac Ket `| \psi \rangle` OR Absolute value `|...|`
    if (ch === '|') {
      const ketMatch = src.slice(i + 1).match(/^([\s\S]*?)\\(?:right\s*)?rangle\b/);
      const nextPipeIdx = src.indexOf('|', i + 1);
      if (ketMatch && (nextPipeIdx === -1 || i + 1 + ketMatch.index! + ketMatch[1].length < nextPipeIdx)) {
        const innerKet = parseLatexSegment(ketMatch[1]);
        chunks.push({ text: `Ket[${innerKet}]`, kind: 'atom' });
        i = i + 1 + ketMatch[0].length;
        continue;
      }
      const grp = readDelimited(src, i, '|', '|');
      if (grp) {
        chunks.push({ text: `Abs[${parseLatexSegment(grp.content)}]`, kind: 'atom' });
        i = grp.nextIndex;
        continue;
      }
    }

    // Numbers
    if (/[0-9.]/.test(ch)) {
      let j = i;
      while (j < src.length && /[0-9.]/.test(src[j])) j++;
      chunks.push({ text: src.slice(i, j), kind: 'atom' });
      i = j;
      continue;
    }

    // ASCII letters
    if (/[A-Za-z]/.test(ch)) {
      // Check for capitalized Wolfram function call written directly like `Sin[x]` or `Plot[...]`
      let j = i;
      while (j < src.length && /[A-Za-z0-9]/.test(src[j])) j++;
      const word = src.slice(i, j);
      if (
        word === 'Pi' ||
        word === 'Infinity' ||
        word === 'Degree' ||
        word === 'GoldenRatio' ||
        word === 'EulerGamma' ||
        (word.length > 1 && /^[A-Z]/.test(word) && src[skipWs(src, j)] === '[')
      ) {
        chunks.push({ text: word, kind: 'atom' });
        i = j;
        continue;
      }
      // In LaTeX math mode, adjacent lowercase letters like `wx` mean `w x` (implicit multiplication!)
      // Check known multi-letter math words just in case (`sin`, `cos`, etc. without backslash)
      const lowerWord = word.toLowerCase();
      if (word.length >= 2 && LATEX_FUNC_TO_WOLFRAM[lowerWord]) {
        const wfName = LATEX_FUNC_TO_WOLFRAM[lowerWord];
        const arg = readFunctionArg(src, j);
        chunks.push({ text: `${wfName}[${parseLatexSegment(arg.content)}]`, kind: 'atom' });
        i = arg.nextIndex;
        continue;
      }
      // Single letter variable (preserving `x`, `y`, `A`, `w`, `e`, `i`)
      chunks.push({ text: ch, kind: 'atom' });
      i += 1;
      continue;
    }

    // Operators & punctuation
    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === ',' || ch === ';' || ch === '!') {
      chunks.push({ text: ch, kind: 'op' });
      i++;
      continue;
    }
    if (ch === '=' || ch === '<' || ch === '>') {
      const two = src.slice(i, i + 2);
      if (two === '==' || two === '<=' || two === '>=' || two === '!=' || two === ':=' || two === '->') {
        chunks.push({ text: two, kind: 'op' });
        i += 2;
      } else {
        chunks.push({ text: ch, kind: 'op' });
        i++;
      }
      continue;
    }
    if (ch === ':') {
      if (src.slice(i, i + 2) === ':=') {
        chunks.push({ text: ':=', kind: 'op' });
        i += 2;
      } else {
        chunks.push({ text: ':', kind: 'op' });
        i++;
      }
      continue;
    }
    if (ch === "'") {
      // Prime derivative notation `f'(x)`
      if (chunks.length > 0) {
        chunks[chunks.length - 1].text += "'";
      }
      i++;
      continue;
    }

    // LaTeX backslash commands
    if (ch === '\\') {
      const seq = readControlSeq(src, i);
      const cmd = seq.name;
      i = seq.nextIndex;

      if (!cmd || SPACE_COMMANDS.has(cmd)) {
        continue;
      }

      // Delimiter sizing prefixes `\left(`, `\left[`, `\left\{`, `\left|`, `\left\|`
      if (SIZING_COMMANDS.has(cmd)) {
        const nextPos = skipWs(src, i);
        if (cmd === 'left' || cmd === 'mleft') {
          if (src[nextPos] === '(') {
            const grp = readDelimited(src, i - cmd.length - 1, '(', ')');
            if (grp) {
              chunks.push({ text: `(${parseLatexSegment(grp.content)})`, kind: 'atom' });
              i = grp.nextIndex;
              continue;
            }
          }
          if (src[nextPos] === '[') {
            const grp = readDelimited(src, i - cmd.length - 1, '[', ']');
            if (grp) {
              chunks.push({ text: `(${parseLatexSegment(grp.content)})`, kind: 'atom' });
              i = grp.nextIndex;
              continue;
            }
          }
          if (src.startsWith('\\lfloor', nextPos)) {
            const endTag = src.indexOf('\\rfloor', nextPos + 7);
            if (endTag !== -1) {
              const rawInner = src.slice(nextPos + 7, endTag).replace(/\\(?:right|mright)\s*$/, '');
              chunks.push({ text: `Floor[${parseLatexSegment(rawInner)}]`, kind: 'atom' });
              i = endTag + 7;
              continue;
            }
          }
          if (src.startsWith('\\lceil', nextPos)) {
            const endTag = src.indexOf('\\rceil', nextPos + 6);
            if (endTag !== -1) {
              const rawInner = src.slice(nextPos + 6, endTag).replace(/\\(?:right|mright)\s*$/, '');
              chunks.push({ text: `Ceiling[${parseLatexSegment(rawInner)}]`, kind: 'atom' });
              i = endTag + 6;
              continue;
            }
          }
          if (src.startsWith('\\{', nextPos)) {
            const grp = readDelimited(src, i - cmd.length - 1, '\\{', '\\}');
            if (grp) {
              const midIdx = grp.content.search(/\\mid\b|\|/);
              if (midIdx !== -1) {
                const leftPart = grp.content.slice(0, midIdx);
                const rightPart = grp.content.slice(midIdx).replace(/^(?:\\mid\b|\|)/, '');
                chunks.push({
                  text: `SetBuilder[${parseLatexSegment(leftPart)}, ${parseLatexSegment(rightPart)}]`,
                  kind: 'atom',
                });
              } else {
                const items = splitTopLevelLatex(grp.content, ',')
                  .map((s) => parseLatexSegment(s))
                  .join(', ');
                chunks.push({ text: `{${items}}`, kind: 'atom' });
              }
              i = grp.nextIndex;
              continue;
            }
          }
          if (src.startsWith('\\|', nextPos)) {
            const grp = readDelimited(src, i - cmd.length - 1, '\\|', '\\|');
            if (grp) {
              chunks.push({ text: `Norm[${parseLatexSegment(grp.content)}]`, kind: 'atom' });
              i = grp.nextIndex;
              continue;
            }
          }
          if (src[nextPos] === '|') {
            const grp = readDelimited(src, i - cmd.length - 1, '|', '|');
            if (grp) {
              chunks.push({ text: `Abs[${parseLatexSegment(grp.content)}]`, kind: 'atom' });
              i = grp.nextIndex;
              continue;
            }
          }
          if (src[nextPos] === '.') {
            // Check for integration evaluation bar: `\left. expr \right|_{a}^{b}`
            const evalStart = nextPos + 1;
            let depthEval = 1;
            let scan = evalStart;
            let rightBarPos = -1;
            let rightBarEnd = -1;
            while (scan < src.length) {
              if (src.startsWith('\\left', scan) || src.startsWith('\\mleft', scan)) {
                const s2 = readControlSeq(src, scan);
                depthEval++;
                scan = s2.nextIndex;
                continue;
              }
              if (src.startsWith('\\right', scan) || src.startsWith('\\mright', scan)) {
                const s2 = readControlSeq(src, scan);
                const afterR = skipWs(src, s2.nextIndex);
                depthEval--;
                if (depthEval === 0 && src[afterR] === '|') {
                  rightBarPos = scan;
                  rightBarEnd = afterR + 1;
                  break;
                }
                scan = s2.nextIndex;
                continue;
              }
              scan++;
            }
            if (rightBarPos !== -1) {
              const barExpr = parseLatexSegment(src.slice(evalStart, rightBarPos));
              const barBounds = readSubSup(src, rightBarEnd);
              i = barBounds.nextIndex;
              if (barBounds.sub !== null && barBounds.sup !== null) {
                const loW = parseLatexSegment(barBounds.sub);
                const hiW = parseLatexSegment(barBounds.sup);
                chunks.push({
                  text: `EvaluateAt[${barExpr}, {${loW}, ${hiW}}]`,
                  kind: 'atom',
                });
              } else {
                chunks.push({ text: barExpr, kind: 'atom' });
              }
              continue;
            }
            i = nextPos + 1;
            continue;
          }
        }
        continue;
      }

      // Negated LaTeX relations `\not\equiv`, `\not\ni`, `\not\subset`, `\not=`
      if (cmd === 'not') {
        const afterNot = skipWs(src, i);
        if (src[afterNot] === '\\') {
          const nextSeq = readControlSeq(src, afterNot);
          const negMap: Record<string, string> = {
            equiv: '≢',
            ni: '∌',
            subset: '⊄',
            in: '∉',
            parallel: '∦',
          };
          if (negMap[nextSeq.name]) {
            chunks.push({ text: negMap[nextSeq.name], kind: 'op' });
            i = nextSeq.nextIndex;
            continue;
          }
        } else if (src[afterNot] === '=') {
          chunks.push({ text: '!=', kind: 'op' });
          i = afterNot + 1;
          continue;
        }
        continue;
      }

      // Quantifiers `\forall`, `\exists`, `\nexists`
      if (cmd === 'forall' || cmd === 'exists' || cmd === 'nexists') {
        const qHead =
          cmd === 'forall' ? 'ForAll' : cmd === 'exists' ? 'Exists' : 'NotExists';
        const restStart = skipWs(src, i);
        // Scan up to top-level ';' for quantifier statement
        let depthQ = 0;
        let commaIdx = -1;
        let endIdx = restStart;
        while (endIdx < src.length) {
          const c = src[endIdx];
          if (depthQ === 0) {
            if (c === ';') break;
            if (commaIdx === -1 && (c === ',' || c === ':')) {
              commaIdx = endIdx;
            }
          }
          if (c === '\\') {
            const s2 = readControlSeq(src, endIdx);
            if (s2.name === 'left' || s2.name === 'mleft') depthQ++;
            else if (s2.name === 'right' || s2.name === 'mright') depthQ = Math.max(0, depthQ - 1);
            endIdx = s2.nextIndex;
            continue;
          }
          if (c === '{' || c === '(' || c === '[') depthQ++;
          else if (c === '}' || c === ')' || c === ']') {
            if (depthQ === 0) break;
            depthQ--;
          }
          endIdx++;
        }
        if (commaIdx !== -1) {
          const varPart = parseLatexSegment(src.slice(restStart, commaIdx));
          const bodyPart = parseLatexSegment(src.slice(commaIdx + 1, endIdx));
          chunks.push({ text: `${qHead}[${varPart}, ${bodyPart}]`, kind: 'atom' });
          i = endIdx;
          continue;
        }
        // Fallback: single-token variable followed by predicate or standalone quantifier
        const varTok = readScriptArg(src, restStart);
        const varW = parseLatexSegment(varTok.content);
        const bodyW = parseLatexSegment(src.slice(varTok.nextIndex, endIdx));
        chunks.push({
          text: bodyW ? `${qHead}[${varW}, ${bodyW}]` : `${qHead}[${varW || 'x'}]`,
          kind: 'atom',
        });
        i = endIdx;
        continue;
      }

      // Floor `\lfloor x \rfloor` and Ceiling `\lceil x \rceil`
      if (cmd === 'lfloor') {
        const endIdx = src.indexOf('\\rfloor', i);
        if (endIdx !== -1) {
          chunks.push({ text: `Floor[${parseLatexSegment(src.slice(i, endIdx))}]`, kind: 'atom' });
          i = endIdx + 7;
          continue;
        }
      }
      if (cmd === 'lceil') {
        const endIdx = src.indexOf('\\rceil', i);
        if (endIdx !== -1) {
          chunks.push({ text: `Ceiling[${parseLatexSegment(src.slice(i, endIdx))}]`, kind: 'atom' });
          i = endIdx + 6;
          continue;
        }
      }

      // Dirac Bra / Inner Product / Expectation Value: `\langle ... | ... | ... \rangle`
      if (cmd === 'langle') {
        const rangleIdx = src.indexOf('\\rangle', i);
        const firstPipe = src.indexOf('|', i);
        if (rangleIdx !== -1) {
          const inside = src.slice(i, rangleIdx);
          const parts = inside.split('|').map((p) => parseLatexSegment(p));
          i = rangleIdx + 7;
          if (parts.length === 3) {
            chunks.push({
              text: `ExpectationValue[${parts[0]}, ${parts[1]}, ${parts[2]}]`,
              kind: 'atom',
            });
          } else if (parts.length === 2) {
            chunks.push({
              text: `InnerProduct[${parts[0]}, ${parts[1]}]`,
              kind: 'atom',
            });
          } else {
            chunks.push({ text: `AngleBracket[${parts[0]}]`, kind: 'atom' });
          }
          continue;
        }
        if (firstPipe !== -1) {
          const braInner = parseLatexSegment(src.slice(i, firstPipe));
          chunks.push({ text: `Bra[${braInner}]`, kind: 'atom' });
          i = firstPipe + 1;
          continue;
        }
      }

      // Escaped braces `\{ ... \}` -> Set Builder `\{ x \in R \mid cond \}` or Wolfram List `{...}`
      if (cmd === '{') {
        const grp = readDelimited(src, i - 2, '\\{', '\\}');
        if (grp) {
          const midIdx = grp.content.search(/\\mid\b|\|/);
          if (midIdx !== -1) {
            const leftPart = grp.content.slice(0, midIdx);
            const rightPart = grp.content.slice(midIdx).replace(/^(?:\\mid\b|\|)/, '');
            chunks.push({
              text: `SetBuilder[${parseLatexSegment(leftPart)}, ${parseLatexSegment(rightPart)}]`,
              kind: 'atom',
            });
          } else {
            const items = splitTopLevelLatex(grp.content, ',')
              .map((s) => parseLatexSegment(s))
              .join(', ');
            chunks.push({ text: `{${items}}`, kind: 'atom' });
          }
          i = grp.nextIndex;
          continue;
        }
      }

      // Escaped norm `\| ... \|`
      if (cmd === '|') {
        const grp = readDelimited(src, i - 2, '\\|', '\\|');
        if (grp) {
          chunks.push({ text: `Norm[${parseLatexSegment(grp.content)}]`, kind: 'atom' });
          i = grp.nextIndex;
          continue;
        }
      }

      // `\begin{pmatrix} ... \end{pmatrix}` matrices & `\begin{cases} ... \end{cases}` piecewise
      if (cmd === 'begin') {
        const envGrp = readBracedGroup(src, i);
        if (envGrp) {
          const envName = envGrp.content.trim();
          const endTag = `\\end{${envName}}`;
          const endIdx = src.indexOf(endTag, envGrp.nextIndex);
          const body =
            endIdx !== -1
              ? src.slice(envGrp.nextIndex, endIdx)
              : src.slice(envGrp.nextIndex);
          i = endIdx !== -1 ? endIdx + endTag.length : src.length;

          if (envName === 'cases') {
            const rows = splitTopLevelLatex(body, '\\\\')
              .map((r) => r.trim())
              .filter((r) => r.length > 0);
            const branches: string[] = [];
            let fallbackVal: string | null = null;
            for (const rowStr of rows) {
              const cols = splitTopLevelLatex(rowStr, '&');
              const exprW = parseLatexSegment(cols[0] ?? '');
              const condRaw = (cols[1] ?? '')
                .replace(/\\text\{\s*if\s*\}/gi, '')
                .replace(/\\text\{\s*for\s*\}/gi, '')
                .trim();
              if (/\\text\{\s*(?:otherwise|else)\s*\}|^(?:otherwise|else)$/i.test(condRaw)) {
                fallbackVal = exprW;
              } else {
                const condW = parseLatexSegment(condRaw) || 'True';
                branches.push(`{${exprW}, ${condW}}`);
              }
            }
            const pw = fallbackVal
              ? `Piecewise[{${branches.join(', ')}}, ${fallbackVal}]`
              : `Piecewise[{${branches.join(', ')}}]`;
            chunks.push({ text: pw, kind: 'atom' });
            continue;
          }

          const rows = splitTopLevelLatex(body, '\\\\')
            .map((r) => r.trim())
            .filter((r) => r.length > 0)
            .map((rowStr) => {
              const cols = splitTopLevelLatex(rowStr, '&').map((c) =>
                parseLatexSegment(c)
              );
              return `{${cols.join(', ')}}`;
            });
          const matText = `{${rows.join(', ')}}`;
          chunks.push({
            text: envName === 'vmatrix' || envName === 'Vmatrix' ? `Det[${matText}]` : matText,
            kind: 'atom',
          });
          continue;
        }
      }

      // `\binom{n}{k}` -> `Binomial[n, k]`
      if (cmd === 'binom' || cmd === 'dbinom' || cmd === 'tbinom') {
        const nGrp = readBracedGroup(src, i) ?? readScriptArg(src, i);
        if (nGrp && nGrp.nextIndex > i) {
          const kGrp =
            readBracedGroup(src, nGrp.nextIndex) ?? readScriptArg(src, nGrp.nextIndex);
          if (kGrp && kGrp.nextIndex > nGrp.nextIndex) {
            i = kGrp.nextIndex;
            chunks.push({
              text: `Binomial[${parseLatexSegment(nGrp.content)}, ${parseLatexSegment(kGrp.content)}]`,
              kind: 'atom',
            });
            continue;
          }
        }
      }

      // Newton time derivatives `\dot{x}` -> `D[x[t], t]`, `\ddot{x}` -> `D[x[t], {t, 2}]`, `\dddot{x}` -> `D[x[t], {t, 3}]`
      if (cmd === 'dot' || cmd === 'ddot' || cmd === 'dddot') {
        const arg = readBracedGroup(src, i) ?? readScriptArg(src, i);
        i = arg.nextIndex;
        const sym = parseLatexSegment(arg.content) || 'x';
        const fnExpr = /^[A-Za-zα-ωΑ-Ω]$/.test(sym) ? `${sym}[t]` : sym;
        const derivText =
          cmd === 'dot'
            ? `D[${fnExpr}, t]`
            : cmd === 'ddot'
              ? `D[${fnExpr}, {t, 2}]`
              : `D[${fnExpr}, {t, 3}]`;
        chunks.push({
          text: derivText,
          kind: 'atom',
        });
        continue;
      }

      // Vector / Accent decorations: `\vec{v}`, `\hat{u}`, `\overline{z}`, `\tilde{x}`, `\overbrace`, `\underbrace`
      if (cmd === 'vec' || cmd === 'overrightarrow' || cmd === 'tilde' || cmd === 'widetilde') {
        const arg = readBracedGroup(src, i) ?? readScriptArg(src, i);
        i = arg.nextIndex;
        chunks.push({ text: parseLatexSegment(arg.content), kind: 'atom' });
        continue;
      }
      if (cmd === 'overbrace' || cmd === 'underbrace') {
        const arg = readBracedGroup(src, i) ?? readScriptArg(src, i);
        i = arg.nextIndex;
        // Consume optional annotation script `^{...}` or `_{...}`
        const scripts = readSubSup(src, i);
        i = scripts.nextIndex;
        chunks.push({ text: parseLatexSegment(arg.content), kind: 'atom' });
        continue;
      }
      if (cmd === 'hat' || cmd === 'widehat') {
        const arg = readBracedGroup(src, i) ?? readScriptArg(src, i);
        i = arg.nextIndex;
        chunks.push({ text: `UnitVector[${parseLatexSegment(arg.content)}]`, kind: 'atom' });
        continue;
      }
      if (cmd === 'overline' || cmd === 'bar') {
        const arg = readBracedGroup(src, i) ?? readScriptArg(src, i);
        i = arg.nextIndex;
        chunks.push({ text: `Conjugate[${parseLatexSegment(arg.content)}]`, kind: 'atom' });
        continue;
      }

      // Vector calculus `\nabla`: `\nabla \cdot F`, `\nabla \times F`, `\nabla^2 f`, `\nabla f`
      if (cmd === 'nabla') {
        const afterWs = skipWs(src, i);
        if (src.startsWith('\\cdot', afterWs)) {
          const target = readOperatorTarget(src, afterWs + 5);
          i = target.nextIndex;
          chunks.push({ text: `Div[${parseLatexSegment(target.content)}, {x, y, z}]`, kind: 'atom' });
          continue;
        }
        if (src.startsWith('\\times', afterWs)) {
          const target = readOperatorTarget(src, afterWs + 6);
          i = target.nextIndex;
          chunks.push({ text: `Curl[${parseLatexSegment(target.content)}, {x, y, z}]`, kind: 'atom' });
          continue;
        }
        if (src[afterWs] === '^') {
          const expArg = readScriptArg(src, afterWs + 1);
          if (expArg.content.trim() === '2') {
            const target = readOperatorTarget(src, expArg.nextIndex);
            i = target.nextIndex;
            chunks.push({
              text: `Laplacian[${parseLatexSegment(target.content)}, {x, y, z}]`,
              kind: 'atom',
            });
            continue;
          }
        }
        const target = readOperatorTarget(src, afterWs);
        if (target.content.trim()) {
          i = target.nextIndex;
          chunks.push({ text: `Grad[${parseLatexSegment(target.content)}, {x, y, z}]`, kind: 'atom' });
          continue;
        }
        chunks.push({ text: '∇', kind: 'atom' });
        continue;
      }

      // `\frac{num}{den}`, `\cfrac{num}{den}`, or MathLive shorthand `\frac12` (including derivatives `\frac{d}{dx}`, `\frac{\partial}{\partial x}`, `\frac{\partial^2 f}{\partial x \partial y}`)
      if (cmd === 'frac' || cmd === 'dfrac' || cmd === 'tfrac' || cmd === 'cfrac') {
        const numGrp = readBracedGroup(src, i) ?? readScriptArg(src, i);
        if (numGrp && numGrp.nextIndex > i) {
          const denGrp =
            readBracedGroup(src, numGrp.nextIndex) ??
            readScriptArg(src, numGrp.nextIndex);
          if (denGrp && denGrp.nextIndex > numGrp.nextIndex) {
            i = denGrp.nextIndex;
            const deriv = tryParseDerivativeFraction(numGrp.content, denGrp.content);
            if (deriv) {
              let targetWolfram = '';
              if (deriv.inlineExpr) {
                targetWolfram = parseLatexSegment(deriv.inlineExpr);
              } else {
                const target = readOperatorTarget(src, i);
                i = target.nextIndex;
                targetWolfram = parseLatexSegment(target.content);
              }
              if (deriv.extraVars && deriv.extraVars.length > 0) {
                chunks.push({
                  text: `D[${targetWolfram}, ${deriv.varName}, ${deriv.extraVars.join(', ')}]`,
                  kind: 'atom',
                });
                continue;
              }
              const varSpec = deriv.order
                ? `{${deriv.varName}, ${parseLatexSegment(deriv.order)}}`
                : deriv.varName;
              chunks.push({
                text: `D[${targetWolfram}, ${varSpec}]`,
                kind: 'atom',
              });
              continue;
            }

            const numW = parseLatexSegment(numGrp.content);
            const denW = parseLatexSegment(denGrp.content);
            chunks.push({ text: `((${numW})/(${denW}))`, kind: 'atom' });
            continue;
          }
        }
      }

      // `\sqrt[n]{x}` or `\sqrt{x}`
      if (cmd === 'sqrt') {
        const opt = readBracketGroup(src, i);
        let nextPos = i;
        let rootN: string | null = null;
        if (opt) {
          rootN = parseLatexSegment(opt.content);
          nextPos = opt.nextIndex;
        }
        const rad = readBracedGroup(src, nextPos) ?? readScriptArg(src, nextPos);
        i = rad.nextIndex;
        const innerW = parseLatexSegment(rad.content);
        if (rootN) {
          chunks.push({ text: `(${innerW})^(1/(${rootN}))`, kind: 'atom' });
        } else {
          chunks.push({ text: `Sqrt[${innerW}]`, kind: 'atom' });
        }
        continue;
      }

      // Double & Triple Integrals `\iint` / `\iiint`
      if (cmd === 'iint' || cmd === 'iiint') {
        const count = cmd === 'iint' ? 2 : 3;
        const bounds = readSubSup(src, i);
        i = bounds.nextIndex;
        const multi = extractMultipleDifferentials(src, i, count);
        i = multi.nextIndex;
        const bodyW = parseLatexSegment(multi.integrandRaw);
        const vars =
          multi.vars.length === 1 && multi.vars[0] === 'V'
            ? ['x', 'y', 'z']
            : multi.vars.length > 0
              ? multi.vars
              : count === 2
                ? ['x', 'y']
                : ['x', 'y', 'z'];
        chunks.push({
          text: `Integrate[${bodyW}, ${vars.join(', ')}]`,
          kind: 'atom',
        });
        continue;
      }

      // Contour / Closed-loop & Closed-surface integrals `\oint` / `\oiint`
      if (cmd === 'oint' || cmd === 'oiint') {
        const bounds = readSubSup(src, i);
        i = bounds.nextIndex;
        const multi = extractMultipleDifferentials(src, i, 1);
        i = multi.nextIndex;
        const bodyW = parseLatexSegment(multi.integrandRaw);
        const domain =
          bounds.sub
            ? parseLatexSegment(bounds.sub)
            : multi.vars[0] ?? (cmd === 'oiint' ? 'S' : 'C');
        chunks.push({
          text: `${cmd === 'oiint' ? 'SurfaceIntegral' : 'ContourIntegral'}[${bodyW}, ${domain}]`,
          kind: 'atom',
        });
        continue;
      }

      // `\int` (definite, indefinite, and nested double/triple iterated integrals)
      if (cmd === 'int') {
        const boundsList: Array<{ sub: string | null; sup: string | null }> = [];
        const firstBounds = readSubSup(src, i);
        boundsList.push({ sub: firstBounds.sub, sup: firstBounds.sup });
        i = firstBounds.nextIndex;

        // Collect any immediately consecutive `\int` operators for iterated integrals
        while (i < src.length) {
          const peekPos = skipWs(src, i);
          if (src.startsWith('\\int', peekPos)) {
            const nextChar = src[peekPos + 4] ?? '';
            if (!/[A-Za-z]/.test(nextChar)) {
              const nextBounds = readSubSup(src, peekPos + 4);
              boundsList.push({ sub: nextBounds.sub, sup: nextBounds.sup });
              i = nextBounds.nextIndex;
              continue;
            }
          }
          break;
        }

        if (boundsList.length >= 2) {
          const multi = extractMultipleDifferentials(src, i, boundsList.length);
          i = multi.nextIndex;
          const bodyW = parseLatexSegment(multi.integrandRaw);
          const defaultVars = ['x', 'y', 'z', 'w'];
          const vars =
            multi.vars.length > 0
              ? multi.vars
              : defaultVars.slice(0, boundsList.length);
          // Fold inside-out: innermost integral pairs with first differential (`dx`),
          // outermost integral pairs with last differential (`dy` / `dz`).
          let acc = bodyW;
          for (let m = 0; m < boundsList.length; m++) {
            const v = vars[m] ?? defaultVars[m] ?? 'x';
            const b = boundsList[boundsList.length - 1 - m];
            if (b.sub !== null && b.sup !== null) {
              const loW = parseLatexSegment(b.sub);
              const hiW = parseLatexSegment(b.sup);
              acc = `Integrate[${acc}, {${v}, ${loW}, ${hiW}}]`;
            } else {
              acc = `Integrate[${acc}, ${v}]`;
            }
          }
          chunks.push({ text: acc, kind: 'atom' });
          continue;
        }

        const bounds = boundsList[0];
        const diff = extractIntegralDifferential(src, i);
        i = diff.nextIndex;
        const bodyW = parseLatexSegment(diff.integrandRaw);
        if (bounds.sub !== null && bounds.sup !== null) {
          const lowerW = parseLatexSegment(bounds.sub);
          const upperW = parseLatexSegment(bounds.sup);
          chunks.push({
            text: `Integrate[${bodyW}, {${diff.varName}, ${lowerW}, ${upperW}}]`,
            kind: 'atom',
          });
        } else {
          chunks.push({
            text: `Integrate[${bodyW}, ${diff.varName}]`,
            kind: 'atom',
          });
        }
        continue;
      }

      // `\lim_{x \to a} expr` (including one-sided limits `a^{+}` and `a^{-}`)
      if (cmd === 'lim') {
        const bounds = readSubSup(src, i);
        i = bounds.nextIndex;
        const target = readOperatorTarget(src, i);
        i = target.nextIndex;
        const exprW = parseLatexSegment(target.content);
        let subRaw = (bounds.sub ?? 'x -> 0').trim();
        let directionOpt = '';
        if (/\^\s*(?:\{\s*\+\s*\}|\+)\s*$/.test(subRaw)) {
          subRaw = subRaw.replace(/\^\s*(?:\{\s*\+\s*\}|\+)\s*$/, '').trim();
          directionOpt = ', Direction -> -1';
        } else if (/\^\s*(?:\{\s*-\s*\}|-)\s*$/.test(subRaw)) {
          subRaw = subRaw.replace(/\^\s*(?:\{\s*-\s*\}|-)\s*$/, '').trim();
          directionOpt = ', Direction -> 1';
        }
        const subW = parseLatexSegment(subRaw);
        chunks.push({
          text: `Limit[${exprW}, ${subW}${directionOpt}]`,
          kind: 'atom',
        });
        continue;
      }

      // `\sum_{n=a}^{b} expr`, `\prod_{k=a}^{b} expr`, and Big Set / Algebra operators
      if (
        cmd === 'sum' ||
        cmd === 'prod' ||
        cmd === 'bigcup' ||
        cmd === 'bigcap' ||
        cmd === 'bigoplus' ||
        cmd === 'coprod'
      ) {
        const wfCmdMap: Record<string, string> = {
          sum: 'Sum',
          prod: 'Product',
          bigcup: 'BigUnion',
          bigcap: 'BigIntersection',
          bigoplus: 'DirectSum',
          coprod: 'Coproduct',
        };
        const wfCmd = wfCmdMap[cmd];
        const bounds = readSubSup(src, i);
        i = bounds.nextIndex;
        const target = readOperatorTarget(src, i);
        i = target.nextIndex;
        const bodyW = parseLatexSegment(target.content);
        if (bounds.sub === null && bounds.sup === null) {
          chunks.push({
            text: `${wfCmd}[${bodyW}]`,
            kind: 'atom',
          });
          continue;
        }
        const subRaw = bounds.sub ?? 'n = 1';
        const eqIdx = subRaw.indexOf('=');
        const iterVar =
          eqIdx !== -1 ? parseLatexSegment(subRaw.slice(0, eqIdx)).trim() || 'n' : 'n';
        const lowerW =
          eqIdx !== -1 ? parseLatexSegment(subRaw.slice(eqIdx + 1)) : parseLatexSegment(subRaw);
        const upperW = parseLatexSegment(bounds.sup ?? 'Infinity');
        chunks.push({
          text: `${wfCmd}[${bodyW}, {${iterVar}, ${lowerW}, ${upperW}}]`,
          kind: 'atom',
        });
        continue;
      }

      // `\operatorname{...}`, `\mathrm{...}`, `\text{...}`, `\mathbf{...}`, `\mathbb{...}`, `\mathcal{...}`
      if (
        cmd === 'operatorname' ||
        cmd === 'mathrm' ||
        cmd === 'text' ||
        cmd === 'mathbf' ||
        cmd === 'mathit' ||
        cmd === 'mathbb' ||
        cmd === 'mathcal'
      ) {
        const grp = readBracedGroup(src, i);
        if (grp) {
          i = grp.nextIndex;
          const innerName = grp.content.trim();
          if (cmd === 'text' && innerName === '\\AA') {
            chunks.push({ text: 'Å', kind: 'atom' });
            continue;
          }
          if (cmd === 'mathcal') {
            const calMap: Record<string, string> = { L: 'ℒ', F: 'ℱ', H: 'ℋ' };
            chunks.push({ text: calMap[innerName] ?? innerName, kind: 'atom' });
            continue;
          }
          if (cmd === 'mathbb') {
            const bbMap: Record<string, string> = {
              R: 'Reals',
              C: 'Complexes',
              Z: 'Integers',
              Q: 'Rationals',
              N: 'ℕ',
              P: 'ℙ',
              H: 'ℍ',
            };
            if (bbMap[innerName]) {
              chunks.push({ text: bbMap[innerName], kind: 'atom' });
              continue;
            }
          }
          if (LATEX_FUNC_TO_WOLFRAM[innerName]) {
            const wfName = LATEX_FUNC_TO_WOLFRAM[innerName];
            const arg = readFunctionArg(src, i);
            i = arg.nextIndex;
            chunks.push({ text: `${wfName}[${parseLatexSegment(arg.content)}]`, kind: 'atom' });
            continue;
          }
          chunks.push({ text: innerName, kind: 'atom' });
          continue;
        }
      }

      // Built-in LaTeX functions: `\sin`, `\cos`, `\tan`, `\ln`, `\log`, `\exp`, etc.
      if (LATEX_FUNC_TO_WOLFRAM[cmd]) {
        const wfBase = LATEX_FUNC_TO_WOLFRAM[cmd];
        const scripts = readSubSup(src, i);
        i = scripts.nextIndex;
        const arg = readFunctionArg(src, i);
        i = arg.nextIndex;
        const argW = parseLatexSegment(arg.content);

        // Handle `\log_{b}(x)` -> `Log[b, x]`
        if (cmd === 'log' && scripts.sub !== null && scripts.sub.trim() !== '') {
          const baseW = parseLatexSegment(scripts.sub);
          const call = `Log[${baseW}, ${argW}]`;
          if (scripts.sup !== null && scripts.sup.trim() !== '') {
            const expW = parseLatexSegment(scripts.sup);
            chunks.push({
              text: `${call}^${isSimpleAtom(expW) ? expW : wrapPowerExp(expW)}`,
              kind: 'atom',
            });
          } else {
            chunks.push({ text: call, kind: 'atom' });
          }
          continue;
        }

        // Handle `\sin^{-1}(x)` -> `ArcSin[x]`
        if (scripts.sup !== null && scripts.sup.replace(/\s+/g, '') === '-1' && INVERSE_TRIG_MAP[wfBase]) {
          chunks.push({ text: `${INVERSE_TRIG_MAP[wfBase]}[${argW}]`, kind: 'atom' });
          continue;
        }

        const call = `${wfBase}[${argW}]`;
        if (scripts.sup !== null && scripts.sup.trim() !== '') {
          const expW = parseLatexSegment(scripts.sup);
          chunks.push({
            text: `${call}^${isSimpleAtom(expW) ? expW : wrapPowerExp(expW)}`,
            kind: 'atom',
          });
        } else {
          chunks.push({ text: call, kind: 'atom' });
        }
        continue;
      }

      // Constants
      if (LATEX_CONST_MAP[cmd]) {
        chunks.push({ text: LATEX_CONST_MAP[cmd], kind: 'atom' });
        continue;
      }

      // Greek & physics symbols
      if (GREEK_LATEX_TO_UNICODE[cmd]) {
        chunks.push({ text: GREEK_LATEX_TO_UNICODE[cmd], kind: 'atom' });
        continue;
      }

      // Operators
      if (LATEX_OP_MAP[cmd]) {
        chunks.push({ text: LATEX_OP_MAP[cmd], kind: 'op' });
        continue;
      }

      // Fallback: ignore unknown formatting commands or keep identifier text
      continue;
    }

    // Direct Unicode symbols (if typed or pasted directly)
    chunks.push({ text: ch, kind: 'atom' });
    i++;
  }

  return joinChunks(chunks);
}

/**
 * Convert a MathLive LaTeX string into authentic Wolfram Language syntax.
 */
export function latexToWolfram(latex: string): string {
  if (!latex || !latex.trim()) return '';
  if (latex.includes('\n')) {
    return latex
      .replace(/\r\n/g, '\n')
      .split('\n')
      .map((line) => (line.trim() ? parseLatexSegment(line) : ''))
      .join('\n');
  }
  return parseLatexSegment(latex);
}

/**
 * Determine whether a Wolfram Language cell is best displayed in 2D Math mode
 * by default (mathematical expressions/integrals/derivatives/matrices) versus
 * Code mode (multi-statement scripts, Plot/Plot3D/Manipulate/Solve scripts).
 */
export function isVisualMathFriendly(wolframCode: string): boolean {
  const trimmed = wolframCode.trim();
  if (!trimmed) return true;
  // Multi-line or compound scripts, plotting, Manipulate, ODEs, or SetDelayed work better in Code mode
  if (
    trimmed.includes('\n') ||
    trimmed.includes(';') ||
    trimmed.includes(':=') ||
    /^(?:Plot|Plot3D|ParametricPlot|ContourPlot|DensityPlot|VectorPlot|PolarPlot|ListPlot|ListLinePlot|Histogram|BarChart|Graphics|Manipulate|DSolve|NDSolve|Module|With|For|While|Do|Table|Solve|NSolve|Reduce|FindRoot)\s*\[/.test(
      trimmed
    )
  ) {
    return false;
  }
  return true;
}

/** Helper to split top-level comma arguments inside `Cmd[...]` */
function splitWolframArgs(inside: string): string[] {
  const args: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < inside.length; i++) {
    const c = inside[i];
    if (c === '[' || c === '(' || c === '{') depth++;
    else if (c === ']' || c === ')' || c === '}') depth = Math.max(0, depth - 1);
    else if (c === ',' && depth === 0) {
      args.push(inside.slice(start, i).trim());
      start = i + 1;
    }
  }
  args.push(inside.slice(start).trim());
  return args.filter((a) => a.length > 0);
}

function matchTopCall(src: string, name: string): string[] | null {
  const trimmed = src.trim();
  if (!trimmed.startsWith(`${name}[`) || !trimmed.endsWith(']')) return null;
  // Verify the opening `[` matches the final `]`
  let depth = 0;
  for (let i = name.length; i < trimmed.length; i++) {
    const c = trimmed[i];
    if (c === '[') depth++;
    else if (c === ']') {
      depth--;
      if (depth === 0 && i < trimmed.length - 1) return null;
    }
  }
  if (depth !== 0) return null;
  return splitWolframArgs(trimmed.slice(name.length + 1, -1));
}

function wolframExprToLatexInline(src: string): string {
  let s = src.trim();
  if (!s) return '';

  // Remove redundant single outer parens `((a)/(b))` -> `(a)/(b)`
  while (s.startsWith('(') && s.endsWith(')')) {
    let depth = 0;
    let wrapsAll = true;
    for (let i = 0; i < s.length; i++) {
      if (s[i] === '(') depth++;
      else if (s[i] === ')') {
        depth--;
        if (depth === 0 && i < s.length - 1) {
          wrapsAll = false;
          break;
        }
      }
    }
    if (wrapsAll) s = s.slice(1, -1).trim();
    else break;
  }

  // Matrix literal `{{a, b}, {c, d}}`
  if (s.startsWith('{{') && s.endsWith('}}')) {
    const inner = s.slice(1, -1).trim();
    const rowStrings = splitWolframArgs(inner);
    if (rowStrings.every((r) => r.startsWith('{') && r.endsWith('}'))) {
      const latexRows = rowStrings.map((r) =>
        splitWolframArgs(r.slice(1, -1))
          .map((cell) => wolframToLatex(cell))
          .join(' & ')
      );
      return `\\begin{pmatrix} ${latexRows.join(' \\\\ ')} \\end{pmatrix}`;
    }
  }

  // Top-level Integrate[...]
  const intArgs = matchTopCall(s, 'Integrate');
  if (intArgs && intArgs.length === 2) {
    const body = wolframToLatex(intArgs[0]);
    const spec = intArgs[1].trim();
    if (spec.startsWith('{') && spec.endsWith('}')) {
      const parts = splitWolframArgs(spec.slice(1, -1));
      if (parts.length === 3) {
        return `\\int_{${wolframToLatex(parts[1])}}^{${wolframToLatex(parts[2])}} ${body} \\, d${wolframToLatex(parts[0])}`;
      }
    }
    return `\\int ${body} \\, d${wolframToLatex(spec)}`;
  }

  // Top-level D[...]
  const dArgs = matchTopCall(s, 'D');
  if (dArgs && dArgs.length === 2) {
    const body = wolframToLatex(dArgs[0]);
    const spec = dArgs[1].trim();
    if (spec.startsWith('{') && spec.endsWith('}')) {
      const parts = splitWolframArgs(spec.slice(1, -1));
      if (parts.length === 2) {
        const v = wolframToLatex(parts[0]);
        const n = wolframToLatex(parts[1]);
        return `\\frac{d^{${n}}}{d${v}^{${n}}}\\left(${body}\\right)`;
      }
    }
    return `\\frac{d}{d${wolframToLatex(spec)}}\\left(${body}\\right)`;
  }

  // Top-level Limit[...]
  const limArgs = matchTopCall(s, 'Limit');
  if (limArgs && limArgs.length === 2) {
    const body = wolframToLatex(limArgs[0]);
    const rule = limArgs[1].replace(/->|→/g, ' \\to ');
    return `\\lim_{${wolframToLatex(rule)}} ${body}`;
  }

  // Top-level Sum[...] / Product[...]
  for (const [wfCmd, texCmd] of [
    ['Sum', '\\sum'],
    ['Product', '\\prod'],
  ] as const) {
    const spArgs = matchTopCall(s, wfCmd);
    if (spArgs && spArgs.length === 2) {
      const body = wolframToLatex(spArgs[0]);
      const spec = spArgs[1].trim();
      if (spec.startsWith('{') && spec.endsWith('}')) {
        const parts = splitWolframArgs(spec.slice(1, -1));
        if (parts.length === 3) {
          return `${texCmd}_{${wolframToLatex(parts[0])}=${wolframToLatex(parts[1])}}^{${wolframToLatex(parts[2])}} ${body}`;
        }
      }
    }
  }

  // Top-level Sqrt[...]
  const sqrtArgs = matchTopCall(s, 'Sqrt');
  if (sqrtArgs && sqrtArgs.length === 1) {
    return `\\sqrt{${wolframToLatex(sqrtArgs[0])}}`;
  }

  // Inline transformations for standard functions, fractions, powers, constants, Greek
  let out = s;

  // Replace `Sqrt[...]` recursively
  out = replaceCallInString(out, 'Sqrt', (args) => `\\sqrt{${wolframToLatex(args[0] ?? '')}}`);

  // Replace trig/log/exp powers like `Sin[x]^2` -> `\sin^{2}(x)`
  const wfFuncs: Array<[string, string]> = [
    ['ArcSin', '\\arcsin'],
    ['ArcCos', '\\arccos'],
    ['ArcTan', '\\arctan'],
    ['Sinh', '\\sinh'],
    ['Cosh', '\\cosh'],
    ['Tanh', '\\tanh'],
    ['Sin', '\\sin'],
    ['Cos', '\\cos'],
    ['Tan', '\\tan'],
    ['Log', '\\ln'],
    ['Exp', '\\exp'],
  ];

  for (const [wf, tex] of wfFuncs) {
    out = replaceCallWithOptionalPower(out, wf, (args, power) => {
      const inner = wolframToLatex(args.join(', '));
      return power
        ? `${tex}^{${wolframToLatex(power)}}\\left(${inner}\\right)`
        : `${tex}\\left(${inner}\\right)`;
    });
  }

  // Top-level single division `A / B` when there are no top-level `+` or `-`
  const topDivIdx = findTopLevelDivision(out);
  if (topDivIdx !== -1) {
    const left = out.slice(0, topDivIdx).trim();
    const right = out.slice(topDivIdx + 1).trim();
    if (left && right) {
      return `\\frac{${wolframExprToLatexInline(left)}}{${wolframExprToLatexInline(right)}}`;
    }
  }

  // Wrap bare exponents like `^2` or `^(x+1)` -> `^{2}` / `^{x+1}`
  out = out.replace(/\^\(([^()]+)\)/g, '^{$1}');
  out = out.replace(/\^([A-Za-z0-9]+)/g, '^{$1}');

  // Constants & operators
  out = out
    .replace(/\bInfinity\b/g, '\\infty')
    .replace(/\bPi\b/g, '\\pi')
    .replace(/\bDegree\b/g, '^{\\circ}')
    .replace(/<=/g, '\\le ')
    .replace(/>=/g, '\\ge ')
    .replace(/!=/g, '\\ne ')
    .replace(/->/g, '\\to ')
    .replace(/×/g, '\\times ')
    .replace(/\*/g, '\\cdot ');

  // Replace Unicode Greek/physics symbols with LaTeX commands
  for (const [glyph, tex] of Object.entries(UNICODE_TO_LATEX_GREEK)) {
    if (out.includes(glyph)) {
      out = out.split(glyph).join(`${tex} `);
    }
  }

  return out.replace(/\s+/g, ' ').trim();
}

function findTopLevelDivision(expr: string): number {
  let depth = 0;
  let divIdx = -1;
  for (let i = 0; i < expr.length; i++) {
    const c = expr[i];
    if (c === '(' || c === '[' || c === '{') depth++;
    else if (c === ')' || c === ']' || c === '}') depth = Math.max(0, depth - 1);
    else if (depth === 0) {
      if ((c === '+' || c === '-') && i > 0) return -1;
      if (c === '/' && expr[i + 1] !== '.' && expr[i + 1] !== '/' && expr[i + 1] !== '@') {
        if (divIdx !== -1) return -1;
        divIdx = i;
      }
    }
  }
  return divIdx;
}

function replaceCallInString(
  src: string,
  name: string,
  replacer: (args: string[]) => string
): string {
  const re = new RegExp(`\\b${name}\\[`, 'g');
  let result = '';
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src)) !== null) {
    const openIdx = m.index + name.length;
    let depth = 0;
    let closeIdx = -1;
    for (let i = openIdx; i < src.length; i++) {
      if (src[i] === '[') depth++;
      else if (src[i] === ']') {
        depth--;
        if (depth === 0) {
          closeIdx = i;
          break;
        }
      }
    }
    if (closeIdx === -1) break;
    result += src.slice(last, m.index);
    const args = splitWolframArgs(src.slice(openIdx + 1, closeIdx));
    result += replacer(args);
    last = closeIdx + 1;
    re.lastIndex = last;
  }
  result += src.slice(last);
  return result;
}

function replaceCallWithOptionalPower(
  src: string,
  name: string,
  replacer: (args: string[], power: string | null) => string
): string {
  const re = new RegExp(`\\b${name}\\[`, 'g');
  let result = '';
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src)) !== null) {
    const openIdx = m.index + name.length;
    let depth = 0;
    let closeIdx = -1;
    for (let i = openIdx; i < src.length; i++) {
      if (src[i] === '[') depth++;
      else if (src[i] === ']') {
        depth--;
        if (depth === 0) {
          closeIdx = i;
          break;
        }
      }
    }
    if (closeIdx === -1) break;
    result += src.slice(last, m.index);
    const args = splitWolframArgs(src.slice(openIdx + 1, closeIdx));
    let endPos = closeIdx + 1;
    let power: string | null = null;
    if (src[endPos] === '^') {
      const afterCaret = endPos + 1;
      if (src[afterCaret] === '(') {
        let pd = 0;
        for (let k = afterCaret; k < src.length; k++) {
          if (src[k] === '(') pd++;
          else if (src[k] === ')') {
            pd--;
            if (pd === 0) {
              power = src.slice(afterCaret + 1, k);
              endPos = k + 1;
              break;
            }
          }
        }
      } else {
        const numMatch = src.slice(afterCaret).match(/^[A-Za-z0-9]+/);
        if (numMatch) {
          power = numMatch[0];
          endPos = afterCaret + numMatch[0].length;
        }
      }
    }
    result += replacer(args, power);
    last = endPos;
    re.lastIndex = last;
  }
  result += src.slice(last);
  return result;
}

/**
 * Convert Wolfram Language text into clean MathLive-editable 2D LaTeX when
 * switching a cell from Code mode into 2D Math mode.
 */
export function wolframToLatex(wolfram: string): string {
  if (!wolfram || !wolfram.trim()) return '';
  if (wolfram.includes('\n')) {
    return wolfram
      .replace(/\r\n/g, '\n')
      .split('\n')
      .map((line) => (line.trim() ? wolframExprToLatexInline(line) : ''))
      .join('\n');
  }
  return wolframExprToLatexInline(wolfram);
}
