export interface EscAliasEntry {
  alias: string;
  insert: string;
  /** Optional cursor offset from start of `insert` (defaults to end of `insert`) */
  cursorOffset?: number;
  name: string;
  category: string;
}

export const ESC_ALIAS_LIST: EscAliasEntry[] = [
  // Comparison & Rules
  { alias: '==', insert: '==', name: 'Equal', category: 'Comparison & Rules' },
  { alias: '!=', insert: '≠', name: 'NotEqual', category: 'Comparison & Rules' },
  { alias: '<=', insert: '≤', name: 'LessEqual', category: 'Comparison & Rules' },
  { alias: '>=', insert: '≥', name: 'GreaterEqual', category: 'Comparison & Rules' },
  { alias: '->', insert: '→', name: 'Rule', category: 'Comparison & Rules' },
  { alias: ':>', insert: ':→', name: 'RuleDelayed', category: 'Comparison & Rules' },

  // Calculus, Sums & Signs
  { alias: 'pd', insert: '∂', name: 'PartialD', category: 'Calculus & Sums' },
  { alias: 'int', insert: '∫', name: 'Integral', category: 'Calculus & Sums' },
  {
    alias: 'dintt',
    insert: 'Integrate[, {x, a, b}]',
    cursorOffset: 10,
    name: 'Definite Integral',
    category: 'Calculus & Sums',
  },
  { alias: 'dd', insert: 'ⅆ', name: 'DifferentialD', category: 'Calculus & Sums' },
  { alias: 'cint', insert: '∮', name: 'ContourIntegral', category: 'Calculus & Sums' },
  { alias: 'sum', insert: '∑', name: 'Sum', category: 'Calculus & Sums' },
  { alias: 'prod', insert: '∏', name: 'Product', category: 'Calculus & Sums' },
  { alias: '+-', insert: '±', name: 'PlusMinus', category: 'Calculus & Sums' },
  { alias: '-+', insert: '∓', name: 'MinusPlus', category: 'Calculus & Sums' },

  // Logic
  { alias: '&&', insert: '∧', name: 'And', category: 'Logic' },
  { alias: '||', insert: '∨', name: 'Or', category: 'Logic' },
  { alias: '!', insert: '¬', name: 'Not', category: 'Logic' },
  { alias: 'xor', insert: '⊻', name: 'Xor', category: 'Logic' },
  { alias: '=>', insert: '⇒', name: 'Implies', category: 'Logic' },
  { alias: '<=>', insert: '⇔', name: 'Equivalent', category: 'Logic' },
  { alias: 'fa', insert: '∀', name: 'ForAll', category: 'Logic' },
  { alias: 'ex', insert: '∃', name: 'Exists', category: 'Logic' },

  // Constants
  { alias: 'p', insert: 'π', name: 'Pi', category: 'Constants' },
  { alias: 'ee', insert: 'ⅇ', name: 'ExponentialE', category: 'Constants' },
  { alias: 'ii', insert: 'ⅈ', name: 'ImaginaryI', category: 'Constants' },
  { alias: 'inf', insert: '∞', name: 'Infinity', category: 'Constants' },
  { alias: 'deg', insert: '°', name: 'Degree', category: 'Constants' },

  // Lowercase Greek
  { alias: 'a', insert: 'α', name: 'Alpha', category: 'Lowercase Greek' },
  { alias: 'b', insert: 'β', name: 'Beta', category: 'Lowercase Greek' },
  { alias: 'g', insert: 'γ', name: 'Gamma', category: 'Lowercase Greek' },
  { alias: 'd', insert: 'δ', name: 'Delta', category: 'Lowercase Greek' },
  { alias: 'e', insert: 'ϵ', name: 'Epsilon', category: 'Lowercase Greek' },
  { alias: 'ce', insert: 'ε', name: 'CurlyEpsilon', category: 'Lowercase Greek' },
  { alias: 'z', insert: 'ζ', name: 'Zeta', category: 'Lowercase Greek' },
  { alias: 'h', insert: 'η', name: 'Eta', category: 'Lowercase Greek' },
  { alias: 'th', insert: 'θ', name: 'Theta', category: 'Lowercase Greek' },
  { alias: 'i', insert: 'ι', name: 'Iota', category: 'Lowercase Greek' },
  { alias: 'k', insert: 'κ', name: 'Kappa', category: 'Lowercase Greek' },
  { alias: 'l', insert: 'λ', name: 'Lambda', category: 'Lowercase Greek' },
  { alias: 'm', insert: 'μ', name: 'Mu', category: 'Lowercase Greek' },
  { alias: 'n', insert: 'ν', name: 'Nu', category: 'Lowercase Greek' },
  { alias: 'x', insert: 'ξ', name: 'Xi', category: 'Lowercase Greek' },
  { alias: 'o', insert: 'ο', name: 'Omicron', category: 'Lowercase Greek' },
  { alias: 'r', insert: 'ρ', name: 'Rho', category: 'Lowercase Greek' },
  { alias: 's', insert: 'σ', name: 'Sigma', category: 'Lowercase Greek' },
  { alias: 't', insert: 'τ', name: 'Tau', category: 'Lowercase Greek' },
  { alias: 'u', insert: 'υ', name: 'Upsilon', category: 'Lowercase Greek' },
  { alias: 'ph', insert: 'φ', name: 'Phi', category: 'Lowercase Greek' },
  { alias: 'f', insert: 'ϕ', name: 'CurlyPhi', category: 'Lowercase Greek' },
  { alias: 'c', insert: 'χ', name: 'Chi', category: 'Lowercase Greek' },
  { alias: 'ps', insert: 'ψ', name: 'Psi', category: 'Lowercase Greek' },
  { alias: 'w', insert: 'ω', name: 'Omega', category: 'Lowercase Greek' },

  // Uppercase Greek
  { alias: 'G', insert: 'Γ', name: 'CapitalGamma', category: 'Uppercase Greek' },
  { alias: 'D', insert: 'Δ', name: 'CapitalDelta', category: 'Uppercase Greek' },
  { alias: 'Th', insert: 'Θ', name: 'CapitalTheta', category: 'Uppercase Greek' },
  { alias: 'L', insert: 'Λ', name: 'CapitalLambda', category: 'Uppercase Greek' },
  { alias: 'X', insert: 'Ξ', name: 'CapitalXi', category: 'Uppercase Greek' },
  { alias: 'P', insert: 'Π', name: 'CapitalPi', category: 'Uppercase Greek' },
  { alias: 'S', insert: 'Σ', name: 'CapitalSigma', category: 'Uppercase Greek' },
  { alias: 'Ph', insert: 'Φ', name: 'CapitalPhi', category: 'Uppercase Greek' },
  { alias: 'Ps', insert: 'Ψ', name: 'CapitalPsi', category: 'Uppercase Greek' },
  { alias: 'W', insert: 'Ω', name: 'CapitalOmega', category: 'Uppercase Greek' },

  // Vector, Matrix & Physics
  { alias: 'cross', insert: '×', name: 'Cross', category: 'Vector & Physics' },
  { alias: 'tr', insert: 'ᵀ', name: 'Transpose', category: 'Vector & Physics' },
  { alias: 'ct', insert: '†', name: 'ConjugateTranspose', category: 'Vector & Physics' },
  { alias: 'dg', insert: '†', name: 'Dagger', category: 'Vector & Physics' },
  { alias: 't*', insert: '⊗', name: 'TensorProduct', category: 'Vector & Physics' },
  { alias: 'c+', insert: '⊕', name: 'CirclePlus', category: 'Vector & Physics' },
  { alias: 'l||', insert: '‖', name: 'LeftDoubleBracketingBar', category: 'Vector & Physics' },
  { alias: 'r||', insert: '‖', name: 'RightDoubleBracketingBar', category: 'Vector & Physics' },
  { alias: 'del', insert: '∇', name: 'Del', category: 'Vector & Physics' },
  { alias: 'hb', insert: 'ℏ', name: 'HBar', category: 'Vector & Physics' },
  { alias: '<', insert: '⟨', name: 'LeftAngleBracket', category: 'Vector & Physics' },
  { alias: '>', insert: '⟩', name: 'RightAngleBracket', category: 'Vector & Physics' },
  { alias: 'Ang', insert: 'Å', name: 'Angstrom', category: 'Vector & Physics' },
  { alias: 'prop', insert: '∝', name: 'Proportional', category: 'Vector & Physics' },
  { alias: '~~', insert: '≈', name: 'TildeTilde', category: 'Vector & Physics' },

  // Sets & Domains
  { alias: 'el', insert: '∈', name: 'Element', category: 'Sets & Domains' },
  { alias: '!el', insert: '∉', name: 'NotElement', category: 'Sets & Domains' },
  { alias: 'un', insert: '∪', name: 'Union', category: 'Sets & Domains' },
  { alias: 'inter', insert: '∩', name: 'Intersection', category: 'Sets & Domains' },
  { alias: 'sub', insert: '⊂', name: 'Subset', category: 'Sets & Domains' },
  { alias: 'empty', insert: '∅', name: 'EmptySet', category: 'Sets & Domains' },
  { alias: 'dsR', insert: 'ℝ', name: 'Reals', category: 'Sets & Domains' },
  { alias: 'dsC', insert: 'ℂ', name: 'Complexes', category: 'Sets & Domains' },
  { alias: 'dsZ', insert: 'ℤ', name: 'Integers', category: 'Sets & Domains' },
  { alias: 'dsQ', insert: 'ℚ', name: 'Rationals', category: 'Sets & Domains' },
];

export const ESC_ALIAS_MAP: Record<string, EscAliasEntry> = Object.fromEntries(
  ESC_ALIAS_LIST.map((entry) => [entry.alias, entry])
);

/** Visual delimiter inserted temporarily in the editor when Esc alias mode starts */
export const ESC_MARKER = '⋮';

export function resolveEscAlias(alias: string): EscAliasEntry | null {
  return ESC_ALIAS_MAP[alias] ?? null;
}

export function findEscAliasSuggestions(
  prefix: string,
  limit = 6
): EscAliasEntry[] {
  if (!prefix) {
    return ESC_ALIAS_LIST.slice(0, limit);
  }
  const exact = ESC_ALIAS_LIST.filter((e) => e.alias === prefix);
  const starts = ESC_ALIAS_LIST.filter(
    (e) => e.alias !== prefix && e.alias.startsWith(prefix)
  );
  const ciStarts = ESC_ALIAS_LIST.filter(
    (e) =>
      e.alias !== prefix &&
      !e.alias.startsWith(prefix) &&
      e.alias.toLowerCase().startsWith(prefix.toLowerCase())
  );
  return [...exact, ...starts, ...ciStarts].slice(0, limit);
}

export interface TextEditResult {
  code: string;
  cursor: number;
  replaced: boolean;
}

/**
 * Resolve an active `⋮alias` sequence ending at `cursorPos` when the user
 * presses the closing `Esc`.
 */
export function resolveActiveEscSequence(
  code: string,
  markerIndex: number,
  cursorPos: number
): TextEditResult {
  if (
    markerIndex < 0 ||
    markerIndex >= code.length ||
    code[markerIndex] !== ESC_MARKER ||
    cursorPos <= markerIndex
  ) {
    return { code, cursor: cursorPos, replaced: false };
  }

  const alias = code.slice(markerIndex + 1, cursorPos);
  const entry = resolveEscAlias(alias);

  if (!entry) {
    // Strip the marker if alias was empty or unrecognized
    const cleaned = code.slice(0, markerIndex) + alias + code.slice(cursorPos);
    return {
      code: cleaned,
      cursor: markerIndex + alias.length,
      replaced: false,
    };
  }

  const nextCode =
    code.slice(0, markerIndex) + entry.insert + code.slice(cursorPos);
  const nextCursor =
    markerIndex + (entry.cursorOffset ?? entry.insert.length);
  return { code: nextCode, cursor: nextCursor, replaced: true };
}

/**
 * Inspect whether `cursorPos` lies inside a Wolfram matrix literal `{{...}}`
 * and apply `Ctrl + ,` (add column) or `Ctrl + Enter` (add row).
 */
export function applyMatrixShortcut(
  code: string,
  cursorPos: number,
  mode: 'column' | 'row'
): TextEditResult | null {
  // Find enclosing row `{ ... }` and outer matrix `{ { ... } }`
  let depth = 0;
  let innerRowStart = -1;
  let outerMatrixStart = -1;

  for (let i = cursorPos - 1; i >= 0; i--) {
    const ch = code[i];
    if (ch === '}') {
      depth++;
    } else if (ch === '{') {
      if (depth === 0) {
        if (innerRowStart === -1) {
          innerRowStart = i;
        } else {
          outerMatrixStart = i;
          break;
        }
      } else {
        depth--;
      }
    }
  }

  if (innerRowStart === -1 || outerMatrixStart === -1) {
    return null;
  }

  // Find matching closing '}' for innerRowStart
  let rowDepth = 0;
  let innerRowEnd = -1;
  for (let i = innerRowStart; i < code.length; i++) {
    if (code[i] === '{') rowDepth++;
    else if (code[i] === '}') {
      rowDepth--;
      if (rowDepth === 0) {
        innerRowEnd = i;
        break;
      }
    }
  }

  if (innerRowEnd === -1) {
    return null;
  }

  if (mode === 'column') {
    const insertion = ', ';
    const nextCode =
      code.slice(0, cursorPos) + insertion + code.slice(cursorPos);
    return {
      code: nextCode,
      cursor: cursorPos + insertion.length,
      replaced: true,
    };
  }

  // mode === 'row': count columns in current row and insert matching `{, ...}`
  const rowContent = code.slice(innerRowStart + 1, innerRowEnd);
  let colCount = 1;
  let nested = 0;
  for (let i = 0; i < rowContent.length; i++) {
    const c = rowContent[i];
    if (c === '{' || c === '[' || c === '(') nested++;
    else if (c === '}' || c === ']' || c === ')') nested--;
    else if (c === ',' && nested === 0) colCount++;
  }

  const emptyCols = Array.from({ length: colCount }, () => '').join(', ');
  const rowInsert = `, {${emptyCols}}`;
  const insertAt = innerRowEnd + 1;
  const nextCode = code.slice(0, insertAt) + rowInsert + code.slice(insertAt);
  // Place cursor right inside the first slot of the new row
  return {
    code: nextCode,
    cursor: insertAt + 3,
    replaced: true,
  };
}

/**
 * Apply 2D math keyboard shortcuts (`Ctrl + /`, `Ctrl + 6`, `Ctrl + -`, `Ctrl + 2`).
 */
export function applyEditorMathShortcut(
  code: string,
  selStart: number,
  selEnd: number,
  shortcut: 'fraction' | 'power' | 'subscript' | 'sqrt'
): TextEditResult {
  const selected = code.slice(selStart, selEnd);
  let insert: string;
  let cursorOffset: number;

  switch (shortcut) {
    case 'fraction':
      if (selected) {
        insert = `(${selected})/()`;
        cursorOffset = selected.length + 4;
      } else {
        insert = '()/()';
        cursorOffset = 1;
      }
      break;
    case 'power':
      if (selected) {
        insert = `(${selected})^()`;
        cursorOffset = selected.length + 4;
      } else {
        insert = '^()';
        cursorOffset = 2;
      }
      break;
    case 'subscript':
      insert = '_';
      cursorOffset = 1;
      break;
    case 'sqrt':
      if (selected) {
        insert = `Sqrt[${selected}]`;
        cursorOffset = insert.length;
      } else {
        insert = 'Sqrt[]';
        cursorOffset = 5;
      }
      break;
  }

  const nextCode = code.slice(0, selStart) + insert + code.slice(selEnd);
  return {
    code: nextCode,
    cursor: selStart + cursorOffset,
    replaced: true,
  };
}
