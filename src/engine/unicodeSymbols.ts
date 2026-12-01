/**
 * Unicode symbol normalization and lossless ASCII aliasing for Greek letters
 * and physics symbols (`ℏ`, `Å`) so Nerdamer can differentiate, integrate,
 * simplify, and solve them symbolically while rendering crisp KaTeX glyphs.
 */

export interface SymbolicGlyphSpec {
  glyph: string;
  /** Pure alphabetic ASCII token safe inside Nerdamer (no underscores!) */
  alias: string;
  /** LaTeX command for KaTeX rendering */
  latex: string;
}

export const SYMBOLIC_GLYPHS: SymbolicGlyphSpec[] = [
  // Lowercase Greek + Variants (Note: π is normalized to Pi constant, not a free symbol)
  { glyph: 'α', alias: 'wlgAlpha', latex: '\\alpha' },
  { glyph: 'β', alias: 'wlgBeta', latex: '\\beta' },
  { glyph: 'γ', alias: 'wlgGamma', latex: '\\gamma' },
  { glyph: 'δ', alias: 'wlgDelta', latex: '\\delta' },
  { glyph: 'ϵ', alias: 'wlgEpsilon', latex: '\\epsilon' },
  { glyph: 'ε', alias: 'wlgVarEpsilon', latex: '\\varepsilon' },
  { glyph: 'ζ', alias: 'wlgZeta', latex: '\\zeta' },
  { glyph: 'η', alias: 'wlgEta', latex: '\\eta' },
  { glyph: 'θ', alias: 'wlgTheta', latex: '\\theta' },
  { glyph: 'ϑ', alias: 'wlgVarTheta', latex: '\\vartheta' },
  { glyph: 'ι', alias: 'wlgIota', latex: '\\iota' },
  { glyph: 'κ', alias: 'wlgKappa', latex: '\\kappa' },
  { glyph: 'λ', alias: 'wlgLambda', latex: '\\lambda' },
  { glyph: 'μ', alias: 'wlgMu', latex: '\\mu' },
  { glyph: 'ν', alias: 'wlgNu', latex: '\\nu' },
  { glyph: 'ξ', alias: 'wlgXi', latex: '\\xi' },
  { glyph: 'ο', alias: 'wlgOmicron', latex: 'o' },
  { glyph: 'ϖ', alias: 'wlgVarPi', latex: '\\varpi' },
  { glyph: 'ρ', alias: 'wlgRho', latex: '\\rho' },
  { glyph: 'ϱ', alias: 'wlgVarRho', latex: '\\varrho' },
  { glyph: 'σ', alias: 'wlgSigma', latex: '\\sigma' },
  { glyph: 'ς', alias: 'wlgVarSigma', latex: '\\varsigma' },
  { glyph: 'τ', alias: 'wlgTau', latex: '\\tau' },
  { glyph: 'υ', alias: 'wlgUpsilon', latex: '\\upsilon' },
  { glyph: 'ϕ', alias: 'wlgPhi', latex: '\\phi' },
  { glyph: 'φ', alias: 'wlgVarPhi', latex: '\\varphi' },
  { glyph: 'χ', alias: 'wlgChi', latex: '\\chi' },
  { glyph: 'ψ', alias: 'wlgPsi', latex: '\\psi' },
  { glyph: 'ω', alias: 'wlgOmega', latex: '\\omega' },

  // Uppercase Greek
  { glyph: 'Γ', alias: 'wlgCapGamma', latex: '\\Gamma' },
  { glyph: 'Δ', alias: 'wlgCapDelta', latex: '\\Delta' },
  { glyph: 'Θ', alias: 'wlgCapTheta', latex: '\\Theta' },
  { glyph: 'Λ', alias: 'wlgCapLambda', latex: '\\Lambda' },
  { glyph: 'Ξ', alias: 'wlgCapXi', latex: '\\Xi' },
  { glyph: 'Π', alias: 'wlgCapPi', latex: '\\Pi' },
  { glyph: 'Σ', alias: 'wlgCapSigma', latex: '\\Sigma' },
  { glyph: 'Υ', alias: 'wlgCapUpsilon', latex: '\\Upsilon' },
  { glyph: 'Φ', alias: 'wlgCapPhi', latex: '\\Phi' },
  { glyph: 'Ψ', alias: 'wlgCapPsi', latex: '\\Psi' },
  { glyph: 'Ω', alias: 'wlgCapOmega', latex: '\\Omega' },

  // Physics, Number Systems, Set & Proof Symbols
  { glyph: 'ℏ', alias: 'wlgHbar', latex: '\\hbar' },
  { glyph: 'Å', alias: 'wlgAngstrom', latex: '\\text{\\AA}' },
  { glyph: 'ℓ', alias: 'wlgEll', latex: '\\ell' },
  { glyph: 'ℵ', alias: 'wlgAleph', latex: '\\aleph' },
  { glyph: 'ℶ', alias: 'wlgBeth', latex: '\\beth' },
  { glyph: '℘', alias: 'wlgPowerSet', latex: '\\wp' },
  { glyph: 'ℒ', alias: 'wlgCalL', latex: '\\mathcal{L}' },
  { glyph: 'ℱ', alias: 'wlgCalF', latex: '\\mathcal{F}' },
  { glyph: 'ℋ', alias: 'wlgCalH', latex: '\\mathcal{H}' },
  { glyph: 'ℕ', alias: 'wlgNat', latex: '\\mathbb{N}' },
  { glyph: 'ℙ', alias: 'wlgPrimes', latex: '\\mathbb{P}' },
  { glyph: 'ℍ', alias: 'wlgQuaternions', latex: '\\mathbb{H}' },
  { glyph: '□', alias: 'wlgBoxOp', latex: '\\Box' },
  { glyph: '⊤', alias: 'wlgTop', latex: '\\top' },
  { glyph: '∎', alias: 'wlgQed', latex: '\\blacksquare' },
  { glyph: '△', alias: 'wlgTriangle', latex: '\\triangle' },
  { glyph: '∠', alias: 'wlgAngle', latex: '\\angle' },
  { glyph: '∡', alias: 'wlgMeasuredAngle', latex: '\\measuredangle' },
];

export const GLYPH_TO_ALIAS = new Map<string, string>(
  SYMBOLIC_GLYPHS.map((g) => [g.glyph, g.alias])
);

export const ALIAS_TO_GLYPH = new Map<string, string>(
  SYMBOLIC_GLYPHS.map((g) => [g.alias, g.glyph])
);

export const ALIAS_TO_LATEX = new Map<string, string>(
  SYMBOLIC_GLYPHS.map((g) => [g.alias, g.latex])
);

const GLYPH_CHAR_SET = new Set<string>(SYMBOLIC_GLYPHS.map((g) => g.glyph));

export function isSymbolicUnicodeIdentChar(ch: string): boolean {
  return GLYPH_CHAR_SET.has(ch);
}

/**
 * Encode any Unicode Greek / physics glyphs inside an identifier name into
 * Nerdamer-safe ASCII aliases (e.g. `ω0` -> `wlgOmega0`, `ℏ` -> `wlgHbar`).
 */
export function encodeUnicodeIdentForNerdamer(name: string): string {
  let out = '';
  for (const ch of name) {
    out += GLYPH_TO_ALIAS.get(ch) ?? ch;
  }
  return out;
}

// Sort aliases longest-first so e.g. `wlgVarEpsilon` matches before `wlgEpsilon`
const SORTED_GLYPHS = [...SYMBOLIC_GLYPHS].sort(
  (a, b) => b.alias.length - a.alias.length
);

export function decodeAliasesToWolfram(text: string): string {
  let out = text;
  for (const { alias, glyph } of SORTED_GLYPHS) {
    if (out.includes(alias)) {
      out = out.replace(new RegExp(alias, 'g'), glyph);
    }
  }
  return out;
}

export function decodeAliasesToLatex(tex: string): string {
  let out = tex;
  for (const { alias, latex } of SORTED_GLYPHS) {
    if (out.includes(alias)) {
      // Handle Nerdamer wrapping multi-char identifiers in \mathrm{...} or bare
      out = out.replace(
        new RegExp(`\\\\mathrm\\{${alias}\\}|${alias}`, 'g'),
        `${latex} `
      );
    }
  }
  return out;
}

/**
 * Normalize Unicode Wolfram Language symbols and operators into canonical
 * Wolfram ASCII syntax before lexing (preserving comments `(* ... *)` and
 * keeping Greek/physics identifiers plus `×`, `‖`, `ᵀ`, `†`, `±`, `∓` intact
 * for dedicated parser rules).
 */
export function normalizeWolframUnicode(source: string): string {
  let out = '';
  let i = 0;
  let commentDepth = 0;

  while (i < source.length) {
    const ch = source[i];
    const next = source[i + 1];

    // Preserve comments verbatim
    if (ch === '(' && next === '*') {
      commentDepth++;
      out += '(*';
      i += 2;
      continue;
    }
    if (commentDepth > 0 && ch === '*' && next === ')') {
      commentDepth--;
      out += '*)';
      i += 2;
      continue;
    }
    if (commentDepth > 0) {
      out += ch;
      i++;
      continue;
    }

    // Two-character Unicode rule :→
    if (ch === ':' && next === '→') {
      out += ':>';
      i += 2;
      continue;
    }

    switch (ch) {
      case 'π':
        out += ' Pi ';
        break;
      case 'ⅇ':
        out += ' E ';
        break;
      case 'ⅈ':
        out += ' I ';
        break;
      case '∞':
        out += ' Infinity ';
        break;
      case '°':
        out += ' * Pi / 180 ';
        break;
      case '→':
        out += ' -> ';
        break;
      case '≠':
        out += ' != ';
        break;
      case '≤':
        out += ' <= ';
        break;
      case '≥':
        out += ' >= ';
        break;
      case '∧':
        out += ' && ';
        break;
      case '∨':
        out += ' || ';
        break;
      case '¬':
        out += ' ! ';
        break;
      case 'ℝ':
        out += ' Reals ';
        break;
      case 'ℂ':
        out += ' Complexes ';
        break;
      case 'ℤ':
        out += ' Integers ';
        break;
      case 'ℚ':
        out += ' Rationals ';
        break;
      case '√':
        // Allow `√x` or `√(x+1)` or `√[x]`? Let's keep `√` as a unary prefix token in lexer!
        out += '√';
        break;
      default:
        out += ch;
    }
    i++;
  }

  return out;
}
