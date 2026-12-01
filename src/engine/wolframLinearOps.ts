import nerdamer from 'nerdamer';
import type { WolframValue } from '../types/notebook';

export interface LinearOpHelpers {
  makeExprValue: (nerdExpr: string) => WolframValue;
  makeListValue: (items: WolframValue[]) => WolframValue;
  ensureScalarNerdamer: (val: WolframValue, context: string) => string;
  createError: (msg: string) => Error;
}

function isMatrix(val: WolframValue): boolean {
  if (val.kind !== 'list' || !val.items || val.items.length === 0) return false;
  if (!val.items.every((row) => row.kind === 'list' && row.items)) return false;
  const cols = val.items[0].items!.length;
  return val.items.every((row) => row.items!.length === cols);
}

function isVector(val: WolframValue): boolean {
  if (val.kind !== 'list' || !val.items) return false;
  return val.items.every((el) => el.kind === 'expr');
}

function extractMatrixGrid(val: WolframValue, helpers: LinearOpHelpers, ctx: string): string[][] {
  if (!isMatrix(val)) {
    throw helpers.createError(`${ctx} expects a rectangular matrix {{...}, {...}}.`);
  }
  return val.items!.map((row) =>
    row.items!.map((cell) => helpers.ensureScalarNerdamer(cell, ctx))
  );
}

function simplifyNerd(expr: string): string {
  try {
    return nerdamer(expr).simplify().text();
  } catch {
    return nerdamer(expr).text();
  }
}

export function evalDoubleFactorial(
  val: WolframValue,
  helpers: LinearOpHelpers
): WolframValue {
  const s = helpers.ensureScalarNerdamer(val, 'DoubleFactorial (!!)');
  const num = Number(nerdamer(s).evaluate().text());
  if (!Number.isInteger(num) || num < -1) {
    throw helpers.createError(
      `DoubleFactorial (!!) expects a non-negative integer (got '${val.wolfram}').`
    );
  }
  if (num <= 1) return helpers.makeExprValue('1');
  if (num > 300) {
    throw helpers.createError(`DoubleFactorial (${num}!!) exceeds maximum supported integer 300.`);
  }
  let acc = 1n;
  for (let k = BigInt(num); k > 1n; k -= 2n) {
    acc *= k;
  }
  return helpers.makeExprValue(acc.toString());
}

export function evalDotProduct(
  left: WolframValue,
  right: WolframValue,
  helpers: LinearOpHelpers
): WolframValue {
  if (left.kind !== 'list' || right.kind !== 'list' || !left.items || !right.items) {
    throw helpers.createError('Dot (.) expects vectors or matrices.');
  }

  // Vector . Vector -> scalar
  if (isVector(left) && isVector(right)) {
    if (left.items.length !== right.items.length) {
      throw helpers.createError(
        `Dot (.) vector length mismatch: ${left.items.length} vs ${right.items.length}.`
      );
    }
    if (left.items.length === 0) return helpers.makeExprValue('0');
    const terms = left.items.map((lv, idx) => {
      const a = helpers.ensureScalarNerdamer(lv, 'Dot');
      const b = helpers.ensureScalarNerdamer(right.items![idx], 'Dot');
      return `((${a})*(${b}))`;
    });
    return helpers.makeExprValue(simplifyNerd(terms.join('+')));
  }

  // Matrix . Vector -> vector
  if (isMatrix(left) && isVector(right)) {
    const mat = extractMatrixGrid(left, helpers, 'Dot');
    const vec = right.items.map((v) => helpers.ensureScalarNerdamer(v, 'Dot'));
    if (mat[0].length !== vec.length) {
      throw helpers.createError(
        `Dot (.) dimension mismatch: matrix has ${mat[0].length} columns, vector has ${vec.length} entries.`
      );
    }
    const out = mat.map((row) => {
      const sumExpr = row.map((cell, k) => `((${cell})*(${vec[k]}))`).join('+');
      return helpers.makeExprValue(simplifyNerd(sumExpr || '0'));
    });
    return helpers.makeListValue(out);
  }

  // Vector . Matrix -> vector
  if (isVector(left) && isMatrix(right)) {
    const vec = left.items.map((v) => helpers.ensureScalarNerdamer(v, 'Dot'));
    const mat = extractMatrixGrid(right, helpers, 'Dot');
    if (vec.length !== mat.length) {
      throw helpers.createError(
        `Dot (.) dimension mismatch: vector has ${vec.length} entries, matrix has ${mat.length} rows.`
      );
    }
    const cols = mat[0].length;
    const out: WolframValue[] = [];
    for (let c = 0; c < cols; c++) {
      const sumExpr = vec.map((v, r) => `((${v})*(${mat[r][c]}))`).join('+');
      out.push(helpers.makeExprValue(simplifyNerd(sumExpr || '0')));
    }
    return helpers.makeListValue(out);
  }

  // Matrix . Matrix -> matrix
  if (isMatrix(left) && isMatrix(right)) {
    const a = extractMatrixGrid(left, helpers, 'Dot');
    const b = extractMatrixGrid(right, helpers, 'Dot');
    const rowsA = a.length;
    const colsA = a[0].length;
    const rowsB = b.length;
    const colsB = b[0].length;
    if (colsA !== rowsB) {
      throw helpers.createError(
        `Dot (.) matrix dimension mismatch: (${rowsA}×${colsA}) . (${rowsB}×${colsB}).`
      );
    }
    const resultRows: WolframValue[] = [];
    for (let r = 0; r < rowsA; r++) {
      const rowVals: WolframValue[] = [];
      for (let c = 0; c < colsB; c++) {
        const sumExpr = Array.from(
          { length: colsA },
          (_, k) => `((${a[r][k]})*(${b[k][c]}))`
        ).join('+');
        rowVals.push(helpers.makeExprValue(simplifyNerd(sumExpr || '0')));
      }
      resultRows.push(helpers.makeListValue(rowVals));
    }
    return helpers.makeListValue(resultRows);
  }

  throw helpers.createError('Dot (.) requires compatible vectors or rectangular matrices.');
}

export function evalCrossProduct(
  left: WolframValue,
  right: WolframValue,
  helpers: LinearOpHelpers
): WolframValue {
  if (!isVector(left) || !isVector(right) || left.items!.length !== 3 || right.items!.length !== 3) {
    throw helpers.createError('Cross (×) requires two 3-dimensional vectors {a1, a2, a3} and {b1, b2, b3}.');
  }
  const [a1, a2, a3] = left.items!.map((v) => helpers.ensureScalarNerdamer(v, 'Cross'));
  const [b1, b2, b3] = right.items!.map((v) => helpers.ensureScalarNerdamer(v, 'Cross'));

  const c1 = simplifyNerd(`(${a2})*(${b3}) - (${a3})*(${b2})`);
  const c2 = simplifyNerd(`(${a3})*(${b1}) - (${a1})*(${b3})`);
  const c3 = simplifyNerd(`(${a1})*(${b2}) - (${a2})*(${b1})`);

  return helpers.makeListValue([
    helpers.makeExprValue(c1),
    helpers.makeExprValue(c2),
    helpers.makeExprValue(c3),
  ]);
}

export function evalNorm(
  val: WolframValue,
  helpers: LinearOpHelpers
): WolframValue {
  if (val.kind === 'expr') {
    const s = helpers.ensureScalarNerdamer(val, 'Norm');
    return helpers.makeExprValue(simplifyNerd(`abs(${s})`));
  }
  if (val.kind === 'list' && val.items) {
    if (isVector(val)) {
      if (val.items.length === 0) return helpers.makeExprValue('0');
      const terms = val.items.map((el) => {
        const s = helpers.ensureScalarNerdamer(el, 'Norm');
        // Handle complex entries with conjugate(s)*s or real s^2 cleanly
        if (/\bi\b/.test(s)) {
          return `(realpart(${s})^2 + imagpart(${s})^2)`;
        }
        return `(${s})^2`;
      });
      const sumSq = simplifyNerd(terms.join('+'));
      return helpers.makeExprValue(simplifyNerd(`sqrt(${sumSq})`));
    }
    // Frobenius norm for matrices
    if (isMatrix(val)) {
      const mat = extractMatrixGrid(val, helpers, 'Norm');
      const terms: string[] = [];
      for (const row of mat) {
        for (const s of row) {
          terms.push(/\bi\b/.test(s) ? `(realpart(${s})^2 + imagpart(${s})^2)` : `(${s})^2`);
        }
      }
      const sumSq = simplifyNerd(terms.join('+') || '0');
      return helpers.makeExprValue(simplifyNerd(`sqrt(${sumSq})`));
    }
  }
  throw helpers.createError('Norm expects a scalar, vector, or matrix.');
}

function conjugateScalar(expr: string): string {
  // Fast exact substitution i -> -i when expr is standard algebraic/complex
  try {
    if (!/\bi\b/.test(expr)) return expr;
    const c = nerdamer(`conjugate(${expr})`).text();
    if (!/conjugate\(/i.test(c)) return simplifyNerd(c);
  } catch {
    // fall through
  }
  try {
    return simplifyNerd(nerdamer(expr).subst('i', '(-i)').text());
  } catch {
    return expr;
  }
}

export function evalTranspose(
  val: WolframValue,
  conjugate: boolean,
  helpers: LinearOpHelpers
): WolframValue {
  const ctx = conjugate ? 'ConjugateTranspose (†)' : 'Transpose (ᵀ)';
  if (isVector(val)) {
    // For a 1D vector, Transpose returns itself; ConjugateTranspose conjugates elements
    if (!conjugate) return val;
    return helpers.makeListValue(
      val.items!.map((el) =>
        helpers.makeExprValue(conjugateScalar(helpers.ensureScalarNerdamer(el, ctx)))
      )
    );
  }
  const mat = extractMatrixGrid(val, helpers, ctx);
  const rows = mat.length;
  const cols = mat[0].length;
  const transposed: WolframValue[] = [];
  for (let c = 0; c < cols; c++) {
    const newRow: WolframValue[] = [];
    for (let r = 0; r < rows; r++) {
      const cell = conjugate ? conjugateScalar(mat[r][c]) : mat[r][c];
      newRow.push(helpers.makeExprValue(cell));
    }
    transposed.push(helpers.makeListValue(newRow));
  }
  return helpers.makeListValue(transposed);
}

function detGrid(m: string[][]): string {
  const n = m.length;
  if (n === 1) return simplifyNerd(m[0][0]);
  if (n === 2) {
    return simplifyNerd(`(${m[0][0]})*(${m[1][1]}) - (${m[0][1]})*(${m[1][0]})`);
  }
  const terms: string[] = [];
  for (let c = 0; c < n; c++) {
    const entry = m[0][c];
    if (entry === '0') continue;
    const minor: string[][] = [];
    for (let r = 1; r < n; r++) {
      minor.push(m[r].filter((_, colIdx) => colIdx !== c));
    }
    const subDet = detGrid(minor);
    const sign = c % 2 === 0 ? '+' : '-';
    terms.push(`${sign}((${entry})*(${subDet}))`);
  }
  return simplifyNerd(terms.join('') || '0');
}

export function evalDet(
  val: WolframValue,
  helpers: LinearOpHelpers
): WolframValue {
  const mat = extractMatrixGrid(val, helpers, 'Det');
  if (mat.length !== mat[0].length) {
    throw helpers.createError(
      `Det expects a square matrix (got ${mat.length}×${mat[0].length}).`
    );
  }
  if (mat.length > 6) {
    throw helpers.createError('Symbolic Det supports matrices up to 6×6.');
  }
  return helpers.makeExprValue(detGrid(mat));
}

export function evalInverse(
  val: WolframValue,
  helpers: LinearOpHelpers
): WolframValue {
  const mat = extractMatrixGrid(val, helpers, 'Inverse');
  const n = mat.length;
  if (n !== mat[0].length) {
    throw helpers.createError(
      `Inverse expects a square matrix (got ${n}×${mat[0].length}).`
    );
  }
  if (n > 5) {
    throw helpers.createError('Symbolic Inverse supports matrices up to 5×5.');
  }
  const det = detGrid(mat);
  if (det === '0') {
    throw helpers.createError('Matrix is singular (determinant is 0) and cannot be inverted.');
  }
  if (n === 1) {
    return helpers.makeListValue([
      helpers.makeListValue([helpers.makeExprValue(simplifyNerd(`1/(${mat[0][0]})`))]),
    ]);
  }
  const resultRows: WolframValue[] = [];
  for (let r = 0; r < n; r++) {
    const rowVals: WolframValue[] = [];
    for (let c = 0; c < n; c++) {
      // Adjugate entry (r, c) = (-1)^(c+r) * det(minor deleting row c, col r)
      const minor: string[][] = [];
      for (let mr = 0; mr < n; mr++) {
        if (mr === c) continue;
        minor.push(mat[mr].filter((_, mc) => mc !== r));
      }
      const cofSign = (r + c) % 2 === 0 ? '' : '-';
      const entry = simplifyNerd(`(${cofSign}(${detGrid(minor)}))/(${det})`);
      rowVals.push(helpers.makeExprValue(entry));
    }
    resultRows.push(helpers.makeListValue(rowVals));
  }
  return helpers.makeListValue(resultRows);
}

export function evalTensorProduct(
  left: WolframValue,
  right: WolframValue,
  helpers: LinearOpHelpers
): WolframValue {
  if (left.kind === 'list' && left.items) {
    return helpers.makeListValue(
      left.items.map((el) => evalTensorProduct(el, right, helpers))
    );
  }
  if (right.kind === 'list' && right.items) {
    return helpers.makeListValue(
      right.items.map((el) => evalTensorProduct(left, el, helpers))
    );
  }
  const a = helpers.ensureScalarNerdamer(left, 'TensorProduct (⊗)');
  const b = helpers.ensureScalarNerdamer(right, 'TensorProduct (⊗)');
  return helpers.makeExprValue(simplifyNerd(`(${a})*(${b})`));
}
