/**
 * Pure VS Code-style Wolfram Language autocomplete engine.
 * Triggers when typing 2+ identifier characters outside comments/strings,
 * provides ranked Wolfram commands with concise usage hints, and computes
 * exact text & cursor edits (placing the cursor inside `[]` for functions).
 */

export interface AutocompleteItem {
  name: string;
  signature: string;
  category:
    | 'Calculus'
    | 'Algebra'
    | 'Plot'
    | 'Linear'
    | 'Math'
    | 'Lists'
    | 'Control'
    | 'Constant'
    | 'Symbol';
  kind: 'function' | 'constant' | 'symbol';
}

export interface AutocompleteContext {
  prefix: string;
  startOffset: number;
  endOffset: number;
  matches: AutocompleteItem[];
}

export interface AutocompleteEditResult {
  code: string;
  cursor: number;
}

export const WOLFRAM_AUTOCOMPLETE_ITEMS: readonly AutocompleteItem[] = [
  // Calculus & Analysis
  {
    name: 'Integrate',
    signature: 'Integrate[expr, {x, a, b}]',
    category: 'Calculus',
    kind: 'function',
  },
  {
    name: 'NIntegrate',
    signature: 'NIntegrate[expr, {x, a, b}]',
    category: 'Calculus',
    kind: 'function',
  },
  {
    name: 'DSolve',
    signature: 'DSolve[eqn, y[x], x]',
    category: 'Calculus',
    kind: 'function',
  },
  {
    name: 'NDSolve',
    signature: 'NDSolve[{eqn, y[0] == y0}, y, {x, a, b}]',
    category: 'Calculus',
    kind: 'function',
  },
  {
    name: 'Limit',
    signature: 'Limit[expr, x -> x0]',
    category: 'Calculus',
    kind: 'function',
  },
  {
    name: 'Series',
    signature: 'Series[expr, {x, x0, n}]',
    category: 'Calculus',
    kind: 'function',
  },
  {
    name: 'Normal',
    signature: 'Normal[seriesExpr]',
    category: 'Calculus',
    kind: 'function',
  },
  {
    name: 'Sum',
    signature: 'Sum[expr, {k, 1, n}]',
    category: 'Calculus',
    kind: 'function',
  },
  {
    name: 'NSum',
    signature: 'NSum[expr, {k, 1, Infinity}]',
    category: 'Calculus',
    kind: 'function',
  },
  {
    name: 'Product',
    signature: 'Product[expr, {k, 1, n}]',
    category: 'Calculus',
    kind: 'function',
  },
  {
    name: 'Residue',
    signature: 'Residue[expr, {z, z0}]',
    category: 'Calculus',
    kind: 'function',
  },
  {
    name: 'LaplaceTransform',
    signature: 'LaplaceTransform[expr, t, s]',
    category: 'Calculus',
    kind: 'function',
  },
  {
    name: 'InverseLaplaceTransform',
    signature: 'InverseLaplaceTransform[expr, s, t]',
    category: 'Calculus',
    kind: 'function',
  },
  {
    name: 'FourierTransform',
    signature: 'FourierTransform[expr, t, w]',
    category: 'Calculus',
    kind: 'function',
  },
  {
    name: 'Grad',
    signature: 'Grad[f, {x, y, z}]',
    category: 'Calculus',
    kind: 'function',
  },
  {
    name: 'Div',
    signature: 'Div[{fx, fy, fz}, {x, y, z}]',
    category: 'Calculus',
    kind: 'function',
  },
  {
    name: 'Curl',
    signature: 'Curl[{fx, fy, fz}, {x, y, z}]',
    category: 'Calculus',
    kind: 'function',
  },
  {
    name: 'Laplacian',
    signature: 'Laplacian[f, {x, y, z}]',
    category: 'Calculus',
    kind: 'function',
  },

  // Visualization & Interactive
  {
    name: 'Plot',
    signature: 'Plot[expr, {x, xmin, xmax}]',
    category: 'Plot',
    kind: 'function',
  },
  {
    name: 'Plot3D',
    signature: 'Plot3D[expr, {x, xmin, xmax}, {y, ymin, ymax}]',
    category: 'Plot',
    kind: 'function',
  },
  {
    name: 'ParametricPlot',
    signature: 'ParametricPlot[{fx, fy}, {t, tmin, tmax}]',
    category: 'Plot',
    kind: 'function',
  },
  {
    name: 'ContourPlot',
    signature: 'ContourPlot[expr, {x, xmin, xmax}, {y, ymin, ymax}]',
    category: 'Plot',
    kind: 'function',
  },
  {
    name: 'ListPlot',
    signature: 'ListPlot[list]',
    category: 'Plot',
    kind: 'function',
  },
  {
    name: 'ListLinePlot',
    signature: 'ListLinePlot[list]',
    category: 'Plot',
    kind: 'function',
  },
  {
    name: 'Histogram',
    signature: 'Histogram[data]',
    category: 'Plot',
    kind: 'function',
  },
  {
    name: 'Manipulate',
    signature: 'Manipulate[expr, {a, min, max}]',
    category: 'Plot',
    kind: 'function',
  },
  {
    name: 'Show',
    signature: 'Show[plot1, plot2]',
    category: 'Plot',
    kind: 'function',
  },

  // Algebra & Equations
  {
    name: 'Solve',
    signature: 'Solve[eqn == 0, x]',
    category: 'Algebra',
    kind: 'function',
  },
  {
    name: 'NSolve',
    signature: 'NSolve[eqn == 0, x]',
    category: 'Algebra',
    kind: 'function',
  },
  {
    name: 'FindRoot',
    signature: 'FindRoot[eqn == 0, {x, x0}]',
    category: 'Algebra',
    kind: 'function',
  },
  {
    name: 'Simplify',
    signature: 'Simplify[expr]',
    category: 'Algebra',
    kind: 'function',
  },
  {
    name: 'FullSimplify',
    signature: 'FullSimplify[expr]',
    category: 'Algebra',
    kind: 'function',
  },
  {
    name: 'Expand',
    signature: 'Expand[expr]',
    category: 'Algebra',
    kind: 'function',
  },
  {
    name: 'Factor',
    signature: 'Factor[poly]',
    category: 'Algebra',
    kind: 'function',
  },
  {
    name: 'Together',
    signature: 'Together[expr]',
    category: 'Algebra',
    kind: 'function',
  },
  {
    name: 'Apart',
    signature: 'Apart[expr]',
    category: 'Algebra',
    kind: 'function',
  },
  {
    name: 'Collect',
    signature: 'Collect[expr, x]',
    category: 'Algebra',
    kind: 'function',
  },
  {
    name: 'Cancel',
    signature: 'Cancel[expr]',
    category: 'Algebra',
    kind: 'function',
  },
  {
    name: 'Reduce',
    signature: 'Reduce[eqn, x]',
    category: 'Algebra',
    kind: 'function',
  },
  {
    name: 'Eliminate',
    signature: 'Eliminate[{eq1, eq2}, var]',
    category: 'Algebra',
    kind: 'function',
  },
  {
    name: 'PolynomialQuotient',
    signature: 'PolynomialQuotient[p, q, x]',
    category: 'Algebra',
    kind: 'function',
  },
  {
    name: 'PolynomialRemainder',
    signature: 'PolynomialRemainder[p, q, x]',
    category: 'Algebra',
    kind: 'function',
  },
  {
    name: 'Piecewise',
    signature: 'Piecewise[{{val1, cond1}, {val2, cond2}}]',
    category: 'Algebra',
    kind: 'function',
  },

  // Elementary Math
  {
    name: 'Sin',
    signature: 'Sin[x]',
    category: 'Math',
    kind: 'function',
  },
  {
    name: 'Cos',
    signature: 'Cos[x]',
    category: 'Math',
    kind: 'function',
  },
  {
    name: 'Tan',
    signature: 'Tan[x]',
    category: 'Math',
    kind: 'function',
  },
  {
    name: 'ArcSin',
    signature: 'ArcSin[x]',
    category: 'Math',
    kind: 'function',
  },
  {
    name: 'ArcCos',
    signature: 'ArcCos[x]',
    category: 'Math',
    kind: 'function',
  },
  {
    name: 'ArcTan',
    signature: 'ArcTan[x]',
    category: 'Math',
    kind: 'function',
  },
  {
    name: 'Sinh',
    signature: 'Sinh[x]',
    category: 'Math',
    kind: 'function',
  },
  {
    name: 'Cosh',
    signature: 'Cosh[x]',
    category: 'Math',
    kind: 'function',
  },
  {
    name: 'Tanh',
    signature: 'Tanh[x]',
    category: 'Math',
    kind: 'function',
  },
  {
    name: 'Exp',
    signature: 'Exp[x]',
    category: 'Math',
    kind: 'function',
  },
  {
    name: 'Log',
    signature: 'Log[x]',
    category: 'Math',
    kind: 'function',
  },
  {
    name: 'Sqrt',
    signature: 'Sqrt[x]',
    category: 'Math',
    kind: 'function',
  },
  {
    name: 'Abs',
    signature: 'Abs[x]',
    category: 'Math',
    kind: 'function',
  },
  {
    name: 'Binomial',
    signature: 'Binomial[n, k]',
    category: 'Math',
    kind: 'function',
  },
  {
    name: 'Factorial',
    signature: 'Factorial[n]',
    category: 'Math',
    kind: 'function',
  },
  {
    name: 'Fibonacci',
    signature: 'Fibonacci[n]',
    category: 'Math',
    kind: 'function',
  },
  {
    name: 'FactorInteger',
    signature: 'FactorInteger[n]',
    category: 'Math',
    kind: 'function',
  },
  {
    name: 'Prime',
    signature: 'Prime[n]',
    category: 'Math',
    kind: 'function',
  },
  {
    name: 'PrimeQ',
    signature: 'PrimeQ[n]',
    category: 'Math',
    kind: 'function',
  },

  // Linear Algebra & Matrices
  {
    name: 'MatrixForm',
    signature: 'MatrixForm[matrix]',
    category: 'Linear',
    kind: 'function',
  },
  {
    name: 'TableForm',
    signature: 'TableForm[list]',
    category: 'Linear',
    kind: 'function',
  },
  {
    name: 'Det',
    signature: 'Det[matrix]',
    category: 'Linear',
    kind: 'function',
  },
  {
    name: 'Inverse',
    signature: 'Inverse[matrix]',
    category: 'Linear',
    kind: 'function',
  },
  {
    name: 'Transpose',
    signature: 'Transpose[matrix]',
    category: 'Linear',
    kind: 'function',
  },
  {
    name: 'ConjugateTranspose',
    signature: 'ConjugateTranspose[matrix]',
    category: 'Linear',
    kind: 'function',
  },
  {
    name: 'Dot',
    signature: 'Dot[a, b]',
    category: 'Linear',
    kind: 'function',
  },
  {
    name: 'Cross',
    signature: 'Cross[u, v]',
    category: 'Linear',
    kind: 'function',
  },
  {
    name: 'Norm',
    signature: 'Norm[vec]',
    category: 'Linear',
    kind: 'function',
  },
  {
    name: 'Normalize',
    signature: 'Normalize[vec]',
    category: 'Linear',
    kind: 'function',
  },
  {
    name: 'Eigenvalues',
    signature: 'Eigenvalues[matrix]',
    category: 'Linear',
    kind: 'function',
  },
  {
    name: 'Eigenvectors',
    signature: 'Eigenvectors[matrix]',
    category: 'Linear',
    kind: 'function',
  },
  {
    name: 'LinearSolve',
    signature: 'LinearSolve[m, b]',
    category: 'Linear',
    kind: 'function',
  },
  {
    name: 'RowReduce',
    signature: 'RowReduce[matrix]',
    category: 'Linear',
    kind: 'function',
  },
  {
    name: 'IdentityMatrix',
    signature: 'IdentityMatrix[n]',
    category: 'Linear',
    kind: 'function',
  },
  {
    name: 'DiagonalMatrix',
    signature: 'DiagonalMatrix[list]',
    category: 'Linear',
    kind: 'function',
  },
  {
    name: 'Dimensions',
    signature: 'Dimensions[expr]',
    category: 'Linear',
    kind: 'function',
  },

  // Lists & Functional
  {
    name: 'Table',
    signature: 'Table[expr, {i, 1, n}]',
    category: 'Lists',
    kind: 'function',
  },
  {
    name: 'Range',
    signature: 'Range[imin, imax, di]',
    category: 'Lists',
    kind: 'function',
  },
  {
    name: 'Array',
    signature: 'Array[f, n]',
    category: 'Lists',
    kind: 'function',
  },
  {
    name: 'Map',
    signature: 'Map[f, list]',
    category: 'Lists',
    kind: 'function',
  },
  {
    name: 'Select',
    signature: 'Select[list, crit]',
    category: 'Lists',
    kind: 'function',
  },
  {
    name: 'Length',
    signature: 'Length[expr]',
    category: 'Lists',
    kind: 'function',
  },
  {
    name: 'Append',
    signature: 'Append[expr, elem]',
    category: 'Lists',
    kind: 'function',
  },
  {
    name: 'AppendTo',
    signature: 'AppendTo[s, elem]',
    category: 'Lists',
    kind: 'function',
  },
  {
    name: 'Prepend',
    signature: 'Prepend[expr, elem]',
    category: 'Lists',
    kind: 'function',
  },
  {
    name: 'PrependTo',
    signature: 'PrependTo[s, elem]',
    category: 'Lists',
    kind: 'function',
  },
  {
    name: 'Delete',
    signature: 'Delete[expr, n]',
    category: 'Lists',
    kind: 'function',
  },
  {
    name: 'DeleteCases',
    signature: 'DeleteCases[expr, pattern]',
    category: 'Lists',
    kind: 'function',
  },
  {
    name: 'DeleteDuplicates',
    signature: 'DeleteDuplicates[list]',
    category: 'Lists',
    kind: 'function',
  },
  {
    name: 'First',
    signature: 'First[expr]',
    category: 'Lists',
    kind: 'function',
  },
  {
    name: 'Last',
    signature: 'Last[expr]',
    category: 'Lists',
    kind: 'function',
  },
  {
    name: 'Rest',
    signature: 'Rest[expr]',
    category: 'Lists',
    kind: 'function',
  },
  {
    name: 'Sort',
    signature: 'Sort[list]',
    category: 'Lists',
    kind: 'function',
  },
  {
    name: 'Reverse',
    signature: 'Reverse[list]',
    category: 'Lists',
    kind: 'function',
  },
  {
    name: 'Union',
    signature: 'Union[list1, list2]',
    category: 'Lists',
    kind: 'function',
  },
  {
    name: 'Apply',
    signature: 'Apply[f, expr]',
    category: 'Lists',
    kind: 'function',
  },
  {
    name: 'Flatten',
    signature: 'Flatten[list]',
    category: 'Lists',
    kind: 'function',
  },
  {
    name: 'Total',
    signature: 'Total[list]',
    category: 'Lists',
    kind: 'function',
  },
  {
    name: 'Mean',
    signature: 'Mean[list]',
    category: 'Lists',
    kind: 'function',
  },
  {
    name: 'Median',
    signature: 'Median[list]',
    category: 'Lists',
    kind: 'function',
  },
  {
    name: 'StandardDeviation',
    signature: 'StandardDeviation[list]',
    category: 'Lists',
    kind: 'function',
  },
  {
    name: 'Accumulate',
    signature: 'Accumulate[list]',
    category: 'Lists',
    kind: 'function',
  },
  {
    name: 'NestList',
    signature: 'NestList[f, expr, n]',
    category: 'Lists',
    kind: 'function',
  },
  {
    name: 'FoldList',
    signature: 'FoldList[f, x, list]',
    category: 'Lists',
    kind: 'function',
  },

  // Control Flow & Programming
  {
    name: 'If',
    signature: 'If[condition, t, f]',
    category: 'Control',
    kind: 'function',
  },
  {
    name: 'Do',
    signature: 'Do[expr, {i, n}]',
    category: 'Control',
    kind: 'function',
  },
  {
    name: 'For',
    signature: 'For[start, test, incr, body]',
    category: 'Control',
    kind: 'function',
  },
  {
    name: 'Module',
    signature: 'Module[{x = x0}, expr]',
    category: 'Control',
    kind: 'function',
  },
  {
    name: 'With',
    signature: 'With[{x = val}, expr]',
    category: 'Control',
    kind: 'function',
  },
  {
    name: 'Print',
    signature: 'Print[expr]',
    category: 'Control',
    kind: 'function',
  },
  {
    name: 'Echo',
    signature: 'Echo[expr]',
    category: 'Control',
    kind: 'function',
  },
  {
    name: 'Timing',
    signature: 'Timing[expr]',
    category: 'Control',
    kind: 'function',
  },
  {
    name: 'Which',
    signature: 'Which[test1, val1, True, default]',
    category: 'Control',
    kind: 'function',
  },
  {
    name: 'Switch',
    signature: 'Switch[expr, form1, val1]',
    category: 'Control',
    kind: 'function',
  },
  {
    name: 'While',
    signature: 'While[test, body]',
    category: 'Control',
    kind: 'function',
  },
  {
    name: 'Clear',
    signature: 'Clear[sym]',
    category: 'Control',
    kind: 'function',
  },
  {
    name: 'ClearAll',
    signature: 'ClearAll[sym]',
    category: 'Control',
    kind: 'function',
  },

  // Constants
  {
    name: 'Pi',
    signature: 'Pi — 3.14159265…',
    category: 'Constant',
    kind: 'constant',
  },
  {
    name: 'Infinity',
    signature: 'Infinity — positive infinite quantity',
    category: 'Constant',
    kind: 'constant',
  },
  {
    name: 'Degree',
    signature: 'Degree — Pi / 180',
    category: 'Constant',
    kind: 'constant',
  },
  {
    name: 'True',
    signature: 'True — boolean true',
    category: 'Constant',
    kind: 'constant',
  },
  {
    name: 'False',
    signature: 'False — boolean false',
    category: 'Constant',
    kind: 'constant',
  },
];

/**
 * Determine whether `offset` lies inside a Wolfram comment `(* ... *)` or string `"..."`.
 */
function isInsideCommentOrString(code: string, offset: number): boolean {
  let inString = false;
  let commentDepth = 0;
  for (let i = 0; i < offset; i++) {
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
    } else if (ch === '(' && next === '*') {
      commentDepth = 1;
      i++;
    }
  }
  return inString || commentDepth > 0;
}

/** Extract assigned user symbol names from code (e.g. `fibList = {}`, `primeFibs = ...`). */
export function extractLocalAssignedSymbols(code: string): string[] {
  const found = new Set<string>();
  const rx = /\b([a-z][A-Za-z0-9]{1,})\s*(?:\[[^\]]*\])?\s*(?::?=)(?!=)/g;
  let m: RegExpExecArray | null;
  while ((m = rx.exec(code)) !== null) {
    found.add(m[1]);
  }
  return Array.from(found);
}

/**
 * Compute active autocomplete matches at `cursor` when the user has typed
 * 2+ letters of a Wolfram command or user-defined symbol (outside comments and strings).
 */
export function getAutocompleteContext(
  code: string,
  cursor: number,
  maxResults = 8,
  userSymbols: string[] = []
): AutocompleteContext | null {
  if (cursor < 2 || cursor > code.length) return null;

  // Do not pop up if cursor is in the middle of a longer identifier
  const charAfter = code[cursor] ?? '';
  if (/[A-Za-z0-9]/.test(charAfter)) return null;

  if (isInsideCommentOrString(code, cursor)) return null;

  // Walk backward across ASCII letters/digits to find the current identifier token
  let start = cursor;
  while (start > 0 && /[A-Za-z0-9]/.test(code[start - 1])) {
    start--;
  }
  const prefix = code.slice(start, cursor);
  if (prefix.length < 2 || !/^[A-Za-z][A-Za-z0-9]*$/.test(prefix)) {
    return null;
  }

  const lowerPrefix = prefix.toLowerCase();
  const exactPrefixMatches: AutocompleteItem[] = [];
  const caseInsensitivePrefixMatches: AutocompleteItem[] = [];

  // 1. Include user-defined notebook/local symbols (like `fibList`, `primeFibs`)
  const seenNames = new Set<string>();
  const combinedUserSymbols = new Set([
    ...extractLocalAssignedSymbols(code),
    ...userSymbols,
  ]);
  for (const sym of combinedUserSymbols) {
    if (sym === prefix || seenNames.has(sym)) continue;
    if (sym.startsWith(prefix)) {
      seenNames.add(sym);
      exactPrefixMatches.push({
        name: sym,
        signature: 'Local symbol',
        category: 'Symbol',
        kind: 'symbol',
      });
    } else if (sym.toLowerCase().startsWith(lowerPrefix)) {
      seenNames.add(sym);
      caseInsensitivePrefixMatches.push({
        name: sym,
        signature: 'Local symbol',
        category: 'Symbol',
        kind: 'symbol',
      });
    }
  }

  // 2. Built-in Wolfram commands & constants
  for (const item of WOLFRAM_AUTOCOMPLETE_ITEMS) {
    if (seenNames.has(item.name)) continue;
    // Hide exact match if it's already completely typed AND immediately followed by `[`
    if (item.name === prefix && charAfter === '[') continue;
    if (item.name.startsWith(prefix)) {
      seenNames.add(item.name);
      exactPrefixMatches.push(item);
    } else if (item.name.toLowerCase().startsWith(lowerPrefix)) {
      seenNames.add(item.name);
      caseInsensitivePrefixMatches.push(item);
    }
  }

  const matches = [...exactPrefixMatches, ...caseInsensitivePrefixMatches].slice(
    0,
    maxResults
  );

  if (
    matches.length === 0 ||
    (matches.length === 1 &&
      (matches[0].kind === 'constant' || matches[0].kind === 'symbol') &&
      matches[0].name === prefix)
  ) {
    return null;
  }

  return {
    prefix,
    startOffset: start,
    endOffset: cursor,
    matches,
  };
}

/**
 * Apply the selected autocomplete item, inserting `Command[]` with the cursor
 * placed cleanly inside `[]` for functions (without duplicating an existing `[`).
 */
export function applyAutocompleteSelection(
  code: string,
  startOffset: number,
  endOffset: number,
  item: AutocompleteItem
): AutocompleteEditResult {
  const before = code.slice(0, startOffset);
  const after = code.slice(endOffset);

  if (item.kind === 'constant' || item.kind === 'symbol') {
    const nextCode = before + item.name + after;
    return {
      code: nextCode,
      cursor: startOffset + item.name.length,
    };
  }

  if (after.startsWith('[')) {
    const nextCode = before + item.name + after;
    return {
      code: nextCode,
      cursor: startOffset + item.name.length + 1,
    };
  }

  const inserted = `${item.name}[]`;
  const nextCode = before + inserted + after;
  return {
    code: nextCode,
    cursor: startOffset + item.name.length + 1,
  };
}
