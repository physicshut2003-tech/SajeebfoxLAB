import nerdamer from 'nerdamer';
import { create, all } from 'mathjs';
import type {
  GraphicsPrimitive,
  InterpolatingFunctionPayload,
  Plot2DCurve,
  PlotPayload,
  WolframValue,
} from '../types/notebook';
import type { AstNode, EvalEnvironment } from './wolframTranspiler';
import { WolframError } from './errorDiagnostics';
import {
  buildGraphicsPayload,
  compileScalarSampler,
  samplePolar2D,
  sampleSurfaceGrid,
  sampleVectorField,
  toFiniteReal,
  toSamplerVarKey,
} from './plotSampler';

const math = create(all, {});

export interface WolframEngineBridge {
  evalAst: (node: AstNode, env: EvalEnvironment) => WolframValue;
  invokeCallable: (callee: AstNode, argNodes: AstNode[], env: EvalEnvironment) => WolframValue;
  parseWolfram: (source: string) => { statements: AstNode[]; suppressed: boolean };
  substituteAst: (node: AstNode, bindings: Map<string, AstNode>) => AstNode;
  astToWolframString: (node: AstNode) => string;
  createUnboundEnv: (env: EvalEnvironment, unboundVars: string[]) => EvalEnvironment;
  makeExprValue: (nerdExpr: string) => WolframValue;
  makeBoolValue: (flag: boolean) => WolframValue;
  makeListValue: (items: WolframValue[]) => WolframValue;
  makeRuleValue: (lhs: string, rhs: WolframValue) => WolframValue;
  makeEquationValue: (lhs: WolframValue, rhs: WolframValue) => WolframValue;
  makeStringValue: (text: string) => WolframValue;
  makePlotValue: (plotData: PlotPayload, wolframDesc: string) => WolframValue;
  ensureScalarNerdamer: (val: WolframValue, context: string) => string;
  toNerdamerIdentifier: (name: string) => string;
  tryEvalRealNumber: (val: WolframValue) => number | null;
  tryEvalBoolean: (val: WolframValue) => boolean | null;
  evaluateToNumber: (node: AstNode, env: EvalEnvironment, label: string) => number;
  valueToAstNode: (val: WolframValue) => AstNode;
  evalSolve: (args: AstNode[], env: EvalEnvironment, numeric: boolean) => WolframValue;
  evalLimit: (args: AstNode[], env: EvalEnvironment) => WolframValue;
  evalSimplify: (args: AstNode[], env: EvalEnvironment, full: boolean) => WolframValue;
  parseRangeSpec: (
    spec: AstNode,
    env: EvalEnvironment,
    commandName: string
  ) => { varName: string; min: number; max: number };
  evalNorm: (val: WolframValue) => WolframValue;
}

const MAX_LOOP_ITERATIONS = 20_000;

interface NerdamerSubbable {
  sub: (variable: string, replacement: string) => {
    simplify: () => { text: () => string };
    text: () => string;
  };
}

function nerdSub(expr: string, variable: string, replacement: string, simplify = false): string {
  const res = (nerdamer(expr) as unknown as NerdamerSubbable).sub(variable, replacement);
  return simplify ? res.simplify().text() : res.text();
}

function nerdSolveSingle(eq: string, variable: string): string[] {
  const raw = nerdamer.solve(eq, variable).text().trim();
  const inner =
    (raw.startsWith('{') && raw.endsWith('}')) || (raw.startsWith('[') && raw.endsWith(']'))
      ? raw.slice(1, -1).trim()
      : raw;
  if (!inner) return [];
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < inner.length; i++) {
    const c = inner[i];
    if (c === '(' || c === '[' || c === '{') depth++;
    else if (c === ')' || c === ']' || c === '}') depth--;
    else if (c === ',' && depth === 0) {
      parts.push(inner.slice(start, i).trim());
      start = i + 1;
    }
  }
  parts.push(inner.slice(start).trim());
  return parts.filter(Boolean);
}

function nerdSolveSystem(eqs: string[]): Array<[string, string]> {
  const res = (nerdamer.solveEquations as unknown as (e: string[]) => unknown)(eqs) as {
    elements?: Array<{ _entries?: Map<string, { text?: () => string }> }>;
  };
  if (Array.isArray(res)) {
    return (res as unknown[])
      .filter((p): p is [string, unknown] => Array.isArray(p) && p.length === 2)
      .map(([k, v]) => [String(k), String(v)]);
  }
  const firstDict = res?.elements?.[0];
  if (firstDict?._entries instanceof Map) {
    const pairs: Array<[string, string]> = [];
    for (const [k, v] of firstDict._entries.entries()) {
      pairs.push([String(k), typeof v?.text === 'function' ? v.text() : String(v)]);
    }
    return pairs;
  }
  return [];
}

function formatNumClean(n: number): string {
  if (!Number.isFinite(n)) {
    return n > 0 ? 'Infinity' : '-Infinity';
  }
  if (Math.abs(n) < 1e-13) return '0';
  if (Number.isInteger(n) && Math.abs(n) < 1e15) return String(n);
  return String(Number(n.toPrecision(8)));
}

function makeNumericValue(n: number, bridge: WolframEngineBridge): WolframValue {
  const s = formatNumClean(n);
  if (s === 'Infinity' || s === '-Infinity') {
    return {
      kind: 'expr',
      nerdamer: s,
      wolfram: s,
      latex: s === 'Infinity' ? '\\infty' : '-\\infty',
    };
  }
  return bridge.makeExprValue(s);
}

/** Extract a 2D numeric matrix from a WolframValue */
function extractNumericMatrix(
  val: WolframValue,
  bridge: WolframEngineBridge,
  cmd: string
): number[][] {
  if (val.kind !== 'list' || !val.items || val.items.length === 0) {
    throw new WolframError(`${cmd} expects a non-empty 2D matrix.`);
  }
  const rows: number[][] = [];
  let cols = -1;
  for (const rowVal of val.items) {
    if (rowVal.kind !== 'list' || !rowVal.items) {
      throw new WolframError(`${cmd} expects a 2D matrix (list of equal-length lists).`);
    }
    if (cols === -1) cols = rowVal.items.length;
    else if (rowVal.items.length !== cols) {
      throw new WolframError(`${cmd} requires all matrix rows to have equal length.`);
    }
    rows.push(
      rowVal.items.map((cell) => {
        const n = bridge.tryEvalRealNumber(cell);
        if (n === null) {
          throw new WolframError(`${cmd} requires numeric entries in this matrix.`);
        }
        return n;
      })
    );
  }
  return rows;
}

/** Extract a 2D symbolic matrix (list of lists of WolframValue) */
function extractSymbolicMatrix(
  val: WolframValue,
  cmd: string
): WolframValue[][] {
  if (val.kind !== 'list' || !val.items || val.items.length === 0) {
    throw new WolframError(`${cmd} expects a non-empty 2D matrix.`);
  }
  const rows: WolframValue[][] = [];
  let cols = -1;
  for (const r of val.items) {
    if (r.kind !== 'list' || !r.items) {
      throw new WolframError(`${cmd} expects a 2D matrix (list of lists).`);
    }
    if (cols === -1) cols = r.items.length;
    else if (r.items.length !== cols) {
      throw new WolframError(`${cmd} expects a rectangular matrix.`);
    }
    rows.push(r.items);
  }
  return rows;
}

function extractRealVector(
  val: WolframValue,
  bridge: WolframEngineBridge,
  cmd: string
): number[] {
  if (val.kind !== 'list' || !val.items) {
    throw new WolframError(`${cmd} expects a numeric list.`);
  }
  return val.items.map((item) => {
    const n = bridge.tryEvalRealNumber(item);
    if (n === null) {
      throw new WolframError(`${cmd} requires real numeric values.`);
    }
    return n;
  });
}

function complexToWolframValue(
  re: number,
  im: number,
  bridge: WolframEngineBridge
): WolframValue {
  const cleanRe = Math.abs(re) < 1e-11 ? 0 : Number(re.toPrecision(7));
  const cleanIm = Math.abs(im) < 1e-11 ? 0 : Number(im.toPrecision(7));
  if (cleanIm === 0) return makeNumericValue(cleanRe, bridge);
  if (cleanRe === 0) {
    return bridge.makeExprValue(
      cleanIm === 1 ? 'i' : cleanIm === -1 ? '-i' : `${cleanIm}*i`
    );
  }
  const sign = cleanIm > 0 ? '+' : '-';
  const absIm = Math.abs(cleanIm);
  const imPart = absIm === 1 ? 'i' : `${absIm}*i`;
  const imWolfram = absIm === 1 ? 'I' : `${absIm} I`;
  const imLatex = absIm === 1 ? 'i' : `${absIm}\\,i`;
  return {
    kind: 'expr',
    nerdamer: `${cleanRe}${sign}${imPart}`,
    wolfram: `${cleanRe} ${sign} ${imWolfram}`,
    latex: `${cleanRe} ${sign} ${imLatex}`,
  };
}

function evalComplexScalar(
  val: WolframValue,
  bridge: WolframEngineBridge,
  cmd: string
): { re: number; im: number } {
  const expr = bridge.ensureScalarNerdamer(val, cmd);
  try {
    const evaluated = math.evaluate(expr);
    if (typeof evaluated === 'number') {
      return { re: evaluated, im: 0 };
    }
    if (
      evaluated &&
      typeof evaluated === 'object' &&
      typeof (evaluated as { re?: number }).re === 'number' &&
      typeof (evaluated as { im?: number }).im === 'number'
    ) {
      return {
        re: (evaluated as { re: number }).re,
        im: (evaluated as { im: number }).im,
      };
    }
  } catch {
    // fallback below
  }
  throw new WolframError(`${cmd} could not evaluate '${val.wolfram}' numerically.`);
}

// ---------------------------------------------------------------------------
// Polynomial Long Division (exact rational coefficients over x)
// ---------------------------------------------------------------------------

function extractPolyCoeffs(
  exprStr: string,
  varKey: string
): number[] | null {
  try {
    const expanded = nerdamer(`expand(${exprStr})`).text();
    const fn = compileScalarSampler(expanded);
    // Determine degree by taking symbolic derivatives until 0 (up to deg 12)
    let cur = expanded;
    const derivs: number[] = [];
    for (let k = 0; k <= 12; k++) {
      const f = compileScalarSampler(cur);
      const val = toFiniteReal(f.evaluate({ [varKey]: 0 }));
      if (val === null) return null;
      derivs.push(val);
      const next = nerdamer.diff(cur, varKey).text();
      if (next === '0') break;
      cur = next;
    }
    // Check if polynomial actually matches reconstructed values at x=2.3
    let fact = 1;
    const coeffs = derivs.map((d, k) => {
      if (k > 1) fact *= k;
      return d / fact;
    });
    const testX = 2.3;
    const actual = toFiniteReal(fn.evaluate({ [varKey]: testX }));
    const recon = coeffs.reduce((s, c, k) => s + c * Math.pow(testX, k), 0);
    if (actual === null || Math.abs(actual - recon) > 1e-5) return null;
    while (coeffs.length > 1 && Math.abs(coeffs[coeffs.length - 1]) < 1e-12) {
      coeffs.pop();
    }
    return coeffs;
  } catch {
    return null;
  }
}

function polyCoeffsToNerdamer(coeffs: number[], varKey: string): string {
  const terms: string[] = [];
  for (let k = coeffs.length - 1; k >= 0; k--) {
    const c = Math.abs(coeffs[k]) < 1e-11 ? 0 : Number(coeffs[k].toPrecision(10));
    if (c === 0) continue;
    if (k === 0) terms.push(`(${c})`);
    else if (k === 1) terms.push(`(${c})*${varKey}`);
    else terms.push(`(${c})*${varKey}^${k}`);
  }
  if (terms.length === 0) return '0';
  return nerdamer(terms.join('+')).text();
}

function dividePolynomials(
  p: number[],
  q: number[]
): { quotient: number[]; remainder: number[] } {
  const rem = [...p];
  const degQ = q.length - 1;
  const leadQ = q[degQ];
  if (Math.abs(leadQ) < 1e-14) {
    throw new WolframError('Division by zero polynomial.');
  }
  if (rem.length - 1 < degQ) {
    return { quotient: [0], remainder: rem };
  }
  const quot = new Array<number>(rem.length - degQ).fill(0);
  for (let i = rem.length - 1; i >= degQ; i--) {
    const factor = rem[i] / leadQ;
    quot[i - degQ] = factor;
    for (let j = 0; j <= degQ; j++) {
      rem[i - degQ + j] -= factor * q[j];
    }
  }
  while (rem.length > 1 && Math.abs(rem[rem.length - 1]) < 1e-11) rem.pop();
  while (quot.length > 1 && Math.abs(quot[quot.length - 1]) < 1e-11) quot.pop();
  return { quotient: quot, remainder: rem };
}

// ---------------------------------------------------------------------------
// Adaptive Simpson Numerical Integration (NIntegrate)
// ---------------------------------------------------------------------------

function adaptiveSimpson(
  f: (x: number) => number,
  a: number,
  b: number,
  eps: number,
  maxDepth: number
): number {
  const simpson = (l: number, r: number, fl: number, fm: number, fr: number) =>
    ((r - l) / 6) * (fl + 4 * fm + fr);

  const recurse = (
    l: number,
    r: number,
    fl: number,
    fm: number,
    fr: number,
    whole: number,
    tol: number,
    depth: number
  ): number => {
    const m = (l + r) / 2;
    const lm = (l + m) / 2;
    const rm = (m + r) / 2;
    const flm = f(lm);
    const frm = f(rm);
    const left = simpson(l, m, fl, flm, fm);
    const right = simpson(m, r, fm, frm, fr);
    const delta = left + right - whole;
    if (depth <= 0 || Math.abs(delta) <= 15 * tol) {
      return left + right + delta / 15;
    }
    return (
      recurse(l, m, fl, flm, fm, left, tol / 2, depth - 1) +
      recurse(m, r, fm, frm, fr, right, tol / 2, depth - 1)
    );
  };

  // Avoid endpoint singularities by tiny inward nudge if NaN/Inf at boundary
  const safeEval = (x: number, dir: number): number => {
    const v = f(x);
    if (Number.isFinite(v)) return v;
    const nudged = f(x + dir * 1e-9);
    return Number.isFinite(nudged) ? nudged : 0;
  };

  const fa = safeEval(a, 1);
  const fb = safeEval(b, -1);
  const mid = (a + b) / 2;
  const fm = safeEval(mid, 0);
  const whole = simpson(a, b, fa, fm, fb);
  return recurse(a, b, fa, fm, fb, whole, eps, maxDepth);
}

// ---------------------------------------------------------------------------
// Symbolic & Numerical ODE Solvers (DSolve & NDSolve)
// ---------------------------------------------------------------------------

interface ParsedOdeEquation {
  fnName: string;
  varName: string;
  order: number;
  residualExpr: string; // expressed in y0, y1, y2 and varKey
}

function rewriteOdeAst(
  node: AstNode,
  fnName: string,
  varName: string,
  bridge: WolframEngineBridge
): { expr: string; maxOrder: number } {
  let maxOrder = 0;

  function walk(n: AstNode): string {
    switch (n.type) {
      case 'Number':
        return n.value;
      case 'Ident':
        if (n.name === 'Pi') return 'pi';
        if (n.name === 'E') return 'e';
        if (n.name === 'I') return 'i';
        return bridge.toNerdamerIdentifier(n.name);
      case 'Call':
        if (n.head === fnName && n.args.length === 1) {
          return 'wloY0';
        }
        return `${n.head.toLowerCase()}(${n.args.map(walk).join(',')})`;
      case 'Invoke':
        if (
          n.callee.type === 'Derivative' &&
          n.callee.target.type === 'Ident' &&
          n.callee.target.name === fnName &&
          n.args.length === 1
        ) {
          const ord = n.callee.order;
          if (ord > maxOrder) maxOrder = ord;
          return `wloY${ord}`;
        }
        throw new WolframError(`Unsupported callable '${bridge.astToWolframString(n)}' in ODE.`);
      case 'Unary':
        return `${n.op}(${walk(n.arg)})`;
      case 'Binary':
        if (n.op === '==') {
          return `(${walk(n.left)})-(${walk(n.right)})`;
        }
        return `(${walk(n.left)})${n.op}(${walk(n.right)})`;
      default:
        throw new WolframError(`Unsupported expression '${bridge.astToWolframString(n)}' in ODE.`);
    }
  }

  const expr = walk(node);
  return { expr, maxOrder };
}

function evalDSolve(
  args: AstNode[],
  env: EvalEnvironment,
  bridge: WolframEngineBridge
): WolframValue {
  if (args.length !== 3) {
    throw new WolframError(
      'DSolve expects 3 arguments: DSolve[eqn, y[x], x] or DSolve[{eqn, ic...}, y[x], x].'
    );
  }

  let fnName = 'y';
  let varName = 'x';
  let returnFunctionForm = true;

  if (args[1].type === 'Call' && args[1].args.length === 1) {
    fnName = args[1].head;
    if (args[1].args[0].type === 'Ident') varName = args[1].args[0].name;
  } else if (args[1].type === 'Ident') {
    fnName = args[1].name;
    returnFunctionForm = false;
  } else {
    throw new WolframError('DSolve second argument must be y[x] or y.');
  }

  if (args[2].type === 'Ident') {
    varName = args[2].name;
  } else {
    throw new WolframError('DSolve third argument must be the independent variable (e.g. x).');
  }

  const varKey = bridge.toNerdamerIdentifier(varName);
  const rawEqList: AstNode[] =
    args[0].type === 'List' ? args[0].elements : [args[0]];

  // Separate ODE equation from initial/boundary conditions (like y[0] == 1 or y'[0] == 0)
  let odeNode: AstNode | null = null;
  const ics: Array<{ order: number; x0: string; y0: string }> = [];

  for (const item of rawEqList) {
    if (item.type !== 'Binary' || item.op !== '==') {
      throw new WolframError('DSolve equations must use == (e.g. y\'[x] == k y[x]).');
    }
    const lhs = item.left;
    const rhs = item.right;
    const isIcCall = (n: AstNode): { order: number; arg: AstNode } | null => {
      if (n.type === 'Call' && n.head === fnName && n.args.length === 1) {
        if (n.args[0].type !== 'Ident' || n.args[0].name !== varName) {
          return { order: 0, arg: n.args[0] };
        }
      }
      if (
        n.type === 'Invoke' &&
        n.callee.type === 'Derivative' &&
        n.callee.target.type === 'Ident' &&
        n.callee.target.name === fnName &&
        n.args.length === 1 &&
        (n.args[0].type !== 'Ident' || n.args[0].name !== varName)
      ) {
        return { order: n.callee.order, arg: n.args[0] };
      }
      return null;
    };

    const leftIc = isIcCall(lhs);
    if (leftIc) {
      const x0Val = bridge.ensureScalarNerdamer(bridge.evalAst(leftIc.arg, env), 'DSolve');
      const y0Val = bridge.ensureScalarNerdamer(bridge.evalAst(rhs, env), 'DSolve');
      ics.push({ order: leftIc.order, x0: x0Val, y0: y0Val });
    } else {
      odeNode = item;
    }
  }

  if (!odeNode) {
    throw new WolframError('DSolve requires a differential equation involving derivatives.');
  }

  const { expr: residual, maxOrder } = rewriteOdeAst(odeNode, fnName, varName, bridge);
  const parsed: ParsedOdeEquation = { fnName, varName, order: maxOrder, residualExpr: residual };
  let solNerd: string | null = null;

  if (parsed.order === 1) {
    // Check linearity in wloY1 and wloY0: A(x)*y' + B(x)*y + C(x) = 0
    const A = nerdamer.diff(residual, 'wloY1').simplify().text();
    const resNoY1 = nerdSub(residual, 'wloY1', '0', true);
    const B = nerdamer.diff(resNoY1, 'wloY0').simplify().text();
    const C = nerdSub(resNoY1, 'wloY0', '0', true);

    const checkLin = nerdamer(`(${residual}) - ((${A})*wloY1 + (${B})*wloY0 + (${C}))`)
      .expand()
      .text();
    if (checkLin === '0' && A !== '0') {
      // Standard form: y' + P(x) y = Q(x)
      const P = nerdamer(`(${B})/(${A})`).simplify().text();
      const Q = nerdamer(`-(${C})/(${A})`).simplify().text();
      if (P === '0') {
        // Direct integration: y' = Q(x)
        const intQ = nerdamer.integrate(Q, varKey).text();
        solNerd = `(${intQ}) + c1`;
      } else {
        // Integrating factor mu(x) = exp(int P dx)
        const intP = nerdamer.integrate(P, varKey).text();
        const mu = `e^(${intP})`;
        if (Q === '0') {
          solNerd = `c1 * e^(-(${intP}))`;
        } else {
          const rhsInt = nerdamer.integrate(`(${mu})*(${Q})`, varKey).text();
          solNerd = `((${rhsInt}) + c1) / (${mu})`;
        }
      }
      solNerd = nerdamer(solNerd).simplify().text();
    }
  } else if (parsed.order === 2) {
    // Linear 2nd-order constant-coefficient ODE: a y'' + b y' + c y = g(x)
    const a = nerdamer.diff(residual, 'wloY2').simplify().text();
    const r1 = nerdSub(residual, 'wloY2', '0', true);
    const b = nerdamer.diff(r1, 'wloY1').simplify().text();
    const r0 = nerdSub(r1, 'wloY1', '0', true);
    const c = nerdamer.diff(r0, 'wloY0').simplify().text();
    const g = nerdamer(`-(${nerdSub(r0, 'wloY0', '0', true)})`).simplify().text();

    const aNum = toFiniteReal(math.evaluate(a));
    const bNum = toFiniteReal(math.evaluate(b));
    const cNum = toFiniteReal(math.evaluate(c));

    if (aNum !== null && bNum !== null && cNum !== null && Math.abs(aNum) > 1e-12) {
      const disc = bNum * bNum - 4 * aNum * cNum;
      let yHom = '';
      if (Math.abs(disc) < 1e-11) {
        const r = -bNum / (2 * aNum);
        const rStr = formatNumClean(r);
        yHom = r === 0 ? `c1 + c2*${varKey}` : `(c1 + c2*${varKey})*e^((${rStr})*${varKey})`;
      } else if (disc > 0) {
        const sqrtD = Math.sqrt(disc);
        const r1Val = (-bNum + sqrtD) / (2 * aNum);
        const r2Val = (-bNum - sqrtD) / (2 * aNum);
        yHom = `c1*e^((${formatNumClean(r1Val)})*${varKey}) + c2*e^((${formatNumClean(r2Val)})*${varKey})`;
      } else {
        const alpha = -bNum / (2 * aNum);
        const beta = Math.sqrt(-disc) / (2 * aNum);
        const envFactor = Math.abs(alpha) < 1e-11 ? '' : `e^((${formatNumClean(alpha)})*${varKey})*`;
        const bStr = formatNumClean(beta);
        yHom = `${envFactor}(c1*cos((${bStr})*${varKey}) + c2*sin((${bStr})*${varKey}))`;
      }

      let yPart = '0';
      if (g !== '0') {
        const gNum = toFiniteReal(math.evaluate(g));
        if (gNum !== null && Math.abs(cNum) > 1e-12) {
          yPart = formatNumClean(gNum / cNum);
        }
      }
      solNerd = nerdamer(`(${yHom}) + (${yPart})`).simplify().text();
    }
  }

  if (!solNerd) {
    // Graceful symbolic unevaluated form if ODE class is beyond closed-form solver
    return makeUnevaluatedSymbolicCall('DSolve', args.map((a) => bridge.evalAst(a, env)));
  }

  let resolvedSol: string = solNerd;

  // Apply initial conditions if supplied!
  if (ics.length > 0) {
    if (parsed.order === 1 && ics.length >= 1) {
      const ic0 = ics[0];
      const eq = `${nerdSub(resolvedSol, varKey, ic0.x0)}=(${ic0.y0})`;
      const c1Sols = nerdSolveSingle(eq, 'c1');
      if (c1Sols.length > 0) {
        const c1Val = c1Sols[0];
        resolvedSol = nerdSub(resolvedSol, 'c1', `(${c1Val})`, true);
      }
    } else if (parsed.order === 2 && ics.length >= 2) {
      const icEqs: string[] = [];
      for (const ic of ics.slice(0, 2)) {
        const exprForOrder =
          ic.order === 0 ? resolvedSol : nerdamer.diff(resolvedSol, varKey, ic.order).text();
        icEqs.push(`${nerdSub(exprForOrder, varKey, ic.x0)}=(${ic.y0})`);
      }
      try {
        const solvedPairs = nerdSolveSystem(icEqs);
        if (solvedPairs.length > 0) {
          let subbed = resolvedSol;
          for (const [k, v] of solvedPairs) {
            subbed = nerdSub(subbed, k, `(${v})`);
          }
          resolvedSol = nerdamer(subbed).simplify().text();
        }
      } catch {
        // Keep c1, c2 if symbolic IC solve failed
      }
    }
  }

  const solVal = bridge.makeExprValue(resolvedSol);
  const formattedSol: WolframValue = {
    ...solVal,
    wolfram: solVal.wolfram.replace(/\bc1\b/g, 'C[1]').replace(/\bc2\b/g, 'C[2]'),
    latex: solVal.latex.replace(/\bc_?1\b/g, 'c_{1}').replace(/\bc_?2\b/g, 'c_{2}'),
  };

  const lhsStr = returnFunctionForm ? `${fnName}[${varName}]` : fnName;
  const rule = bridge.makeRuleValue(lhsStr, formattedSol);
  return bridge.makeListValue([bridge.makeListValue([rule])]);
}

function evalNDSolve(
  args: AstNode[],
  env: EvalEnvironment,
  bridge: WolframEngineBridge
): WolframValue {
  if (args.length !== 3) {
    throw new WolframError(
      'NDSolve expects 3 arguments: NDSolve[{eqn, y[x0] == y0}, y, {x, xmin, xmax}].'
    );
  }
  const fnName =
    args[1].type === 'Ident'
      ? args[1].name
      : args[1].type === 'Call'
        ? args[1].head
        : null;
  if (!fnName) {
    throw new WolframError('NDSolve second argument must be the dependent function symbol (e.g. y).');
  }
  const range = bridge.parseRangeSpec(args[2], env, 'NDSolve');
  const rawEqs = args[0].type === 'List' ? args[0].elements : [args[0]];

  let odeNode: AstNode | null = null;
  const ics: Array<{ order: number; x0: number; y0: number }> = [];

  for (const eq of rawEqs) {
    if (eq.type !== 'Binary' || eq.op !== '==') {
      throw new WolframError('NDSolve requires equations using ==.');
    }
    const lhs = eq.left;
    if (lhs.type === 'Call' && lhs.head === fnName && lhs.args.length === 1 &&
        (lhs.args[0].type !== 'Ident' || lhs.args[0].name !== range.varName)) {
      ics.push({
        order: 0,
        x0: bridge.evaluateToNumber(lhs.args[0], env, 'NDSolve IC x0'),
        y0: bridge.evaluateToNumber(eq.right, env, 'NDSolve IC y0'),
      });
    } else if (
      lhs.type === 'Invoke' &&
      lhs.callee.type === 'Derivative' &&
      lhs.callee.target.type === 'Ident' &&
      lhs.callee.target.name === fnName &&
      lhs.args.length === 1 &&
      (lhs.args[0].type !== 'Ident' || lhs.args[0].name !== range.varName)
    ) {
      ics.push({
        order: lhs.callee.order,
        x0: bridge.evaluateToNumber(lhs.args[0], env, 'NDSolve IC x0'),
        y0: bridge.evaluateToNumber(eq.right, env, 'NDSolve IC y\'0'),
      });
    } else {
      odeNode = eq;
    }
  }

  if (!odeNode) {
    throw new WolframError('NDSolve requires a differential equation.');
  }

  const { expr: residual, maxOrder } = rewriteOdeAst(odeNode, fnName, range.varName, bridge);
  const varKey = toSamplerVarKey(range.varName);

  // Solve residual = 0 for highest derivative (wloY1 or wloY2)
  const highVar = `wloY${maxOrder}`;
  const A = nerdamer.diff(residual, highVar).simplify().text();
  const rest = nerdSub(residual, highVar, '0', true);
  const rhsDerivExpr = nerdamer(`-(${rest})/(${A})`).simplify().text();
  const rhsFn = compileScalarSampler(rhsDerivExpr);

  const ic0 = ics.find((i) => i.order === 0);
  const ic1 = ics.find((i) => i.order === 1);
  if (!ic0) {
    throw new WolframError(`NDSolve requires an initial condition like ${fnName}[${range.min}] == 1.`);
  }

  // Integrate using RK4 from ic0.x0 outward to range.max and range.min
  const steps = 400;
  const x0 = ic0.x0;
  const integrateDir = (target: number): { xs: number[]; ys: number[] } => {
    const nSteps = Math.max(40, Math.round((Math.abs(target - x0) / Math.max(1e-9, Math.abs(range.max - range.min))) * steps));
    const h = (target - x0) / nSteps;
    const xs: number[] = [x0];
    const ys: number[] = [ic0.y0];
    let x = x0;
    let y = ic0.y0;
    let yp = ic1?.y0 ?? 0;

    const evalRhs = (xv: number, yv: number, ypv: number): number => {
      const v = toFiniteReal(rhsFn.evaluate({ [varKey]: xv, wloY0: yv, wloY1: ypv }));
      return v ?? 0;
    };

    for (let i = 0; i < nSteps; i++) {
      if (maxOrder === 1) {
        const k1 = evalRhs(x, y, 0);
        const k2 = evalRhs(x + h / 2, y + (h / 2) * k1, 0);
        const k3 = evalRhs(x + h / 2, y + (h / 2) * k2, 0);
        const k4 = evalRhs(x + h, y + h * k3, 0);
        y += (h / 6) * (k1 + 2 * k2 + 2 * k3 + k4);
      } else {
        const k1y = yp;
        const k1v = evalRhs(x, y, yp);
        const k2y = yp + (h / 2) * k1v;
        const k2v = evalRhs(x + h / 2, y + (h / 2) * k1y, yp + (h / 2) * k1v);
        const k3y = yp + (h / 2) * k2v;
        const k3v = evalRhs(x + h / 2, y + (h / 2) * k2y, yp + (h / 2) * k2v);
        const k4y = yp + h * k3v;
        const k4v = evalRhs(x + h, y + h * k3y, yp + h * k3v);
        y += (h / 6) * (k1y + 2 * k2y + 2 * k3y + k4y);
        yp += (h / 6) * (k1v + 2 * k2v + 2 * k3v + k4v);
      }
      x += h;
      xs.push(x);
      ys.push(y);
    }
    return { xs, ys };
  };

  let fullXs: number[] = [];
  let fullYs: number[] = [];
  if (x0 > range.min + 1e-12) {
    const left = integrateDir(range.min);
    fullXs = [...left.xs.reverse()];
    fullYs = [...left.ys.reverse()];
  }
  if (x0 < range.max - 1e-12) {
    const right = integrateDir(range.max);
    if (fullXs.length > 0) {
      fullXs.push(...right.xs.slice(1));
      fullYs.push(...right.ys.slice(1));
    } else {
      fullXs = right.xs;
      fullYs = right.ys;
    }
  }
  if (fullXs.length === 0) {
    fullXs = [x0];
    fullYs = [ic0.y0];
  }

  const evaluateAt = (xq: number): number | null => {
    if (xq < fullXs[0] - 1e-9 || xq > fullXs[fullXs.length - 1] + 1e-9) return null;
    // Binary search
    let lo = 0;
    let hi = fullXs.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (fullXs[mid] <= xq) lo = mid;
      else hi = mid;
    }
    const span = fullXs[hi] - fullXs[lo];
    if (Math.abs(span) < 1e-14) return fullYs[lo];
    const t = (xq - fullXs[lo]) / span;
    return fullYs[lo] + t * (fullYs[hi] - fullYs[lo]);
  };

  const interpPayload: InterpolatingFunctionPayload = {
    varName: range.varName,
    domain: [range.min, range.max],
    xs: fullXs,
    ys: fullYs,
    evaluateAt,
  };

  const domStr = `{{${formatNumClean(range.min)}, ${formatNumClean(range.max)}}}`;
  const interpVal: WolframValue = {
    kind: 'interpolating',
    wolfram: `InterpolatingFunction[${domStr}, <>]`,
    latex: `\\text{InterpolatingFunction}\\left[\\{\\{${formatNumClean(range.min)},\\,${formatNumClean(range.max)}\\}\\}\\right]`,
    interpolatingData: interpPayload,
  };

  const rule = bridge.makeRuleValue(fnName, interpVal);
  return bridge.makeListValue([bridge.makeListValue([rule])]);
}

// ---------------------------------------------------------------------------
// Integral Transforms: LaplaceTransform, InverseLaplaceTransform, FourierTransform
// ---------------------------------------------------------------------------

function evalLaplaceTransform(
  args: AstNode[],
  env: EvalEnvironment,
  bridge: WolframEngineBridge
): WolframValue {
  if (args.length !== 3) {
    throw new WolframError('LaplaceTransform expects 3 arguments: LaplaceTransform[expr, t, s].');
  }
  const tName = args[1].type === 'Ident' ? args[1].name : 't';
  const sName = args[2].type === 'Ident' ? args[2].name : 's';
  const tKey = bridge.toNerdamerIdentifier(tName);
  const sKey = bridge.toNerdamerIdentifier(sName);
  const localEnv = bridge.createUnboundEnv(env, [tName, sName]);
  const expr = nerdamer(`expand(${bridge.ensureScalarNerdamer(bridge.evalAst(args[0], localEnv), 'LaplaceTransform')})`).text();

  const transformTerm = (term: string): string | null => {
    const clean = nerdamer(term).simplify().text();
    // Constant independent of t
    if (!new RegExp(`\\b${tKey}\\b`).test(clean)) {
      return `(${clean})/${sKey}`;
    }
    // t^n
    const powM = new RegExp(`^(?:([+-]?[\\d.]+(?:\\/[\\d.]+)?)\\*)?${tKey}(?:\\^(\\d+))?$`).exec(clean);
    if (powM) {
      const coeff = powM[1] ?? '1';
      const n = powM[2] ? Number(powM[2]) : 1;
      let fact = 1;
      for (let k = 2; k <= n; k++) fact *= k;
      return `(${coeff})*${fact}/(${sKey}^${n + 1})`;
    }
    // e^(a*t)
    const expM = new RegExp(`^(?:([+-]?[^*]+)\\*)?e\\^\\(?([^)]+)\\)?$`).exec(clean);
    if (expM && expM[2].includes(tKey)) {
      const coeff = expM[1] ?? '1';
      const a = nerdamer.diff(expM[2], tKey).simplify().text();
      if (!a.includes(tKey)) {
        return `(${coeff})/(${sKey}-(${a}))`;
      }
    }
    // sin(w*t) or cos(w*t)
    const trigM = /^(?:([+-]?[^*]+)\*)?(sin|cos)\(([^)]+)\)$/.exec(clean);
    if (trigM && trigM[3].includes(tKey)) {
      const coeff = trigM[1] ?? '1';
      const fn = trigM[2];
      const w = nerdamer.diff(trigM[3], tKey).simplify().text();
      if (!w.includes(tKey)) {
        return fn === 'sin'
          ? `(${coeff})*(${w})/((${sKey})^2+(${w})^2)`
          : `(${coeff})*(${sKey})/((${sKey})^2+(${w})^2)`;
      }
    }
    // e^(a*t)*sin(w*t) or e^(a*t)*cos(w*t)
    const dampedM = /^e\^\(([^)]+)\)\*(sin|cos)\(([^)]+)\)$/.exec(clean);
    if (dampedM) {
      const a = nerdamer.diff(dampedM[1], tKey).simplify().text();
      const w = nerdamer.diff(dampedM[3], tKey).simplify().text();
      if (!a.includes(tKey) && !w.includes(tKey)) {
        const shifted = `(${sKey}-(${a}))`;
        return dampedM[2] === 'sin'
          ? `(${w})/((${shifted})^2+(${w})^2)`
          : `(${shifted})/((${shifted})^2+(${w})^2)`;
      }
    }
    return null;
  };

  // Split additive terms at top level
  const terms = splitAdditive(expr);
  const transformed: string[] = [];
  for (const term of terms) {
    const res = transformTerm(term);
    if (!res) {
      return makeUnevaluatedSymbolicCall('LaplaceTransform', [
        bridge.evalAst(args[0], localEnv),
        bridge.evalAst(args[1], localEnv),
        bridge.evalAst(args[2], localEnv),
      ]);
    }
    transformed.push(res);
  }
  return bridge.makeExprValue(nerdamer(transformed.join('+')).simplify().text());
}

function evalInverseLaplaceTransform(
  args: AstNode[],
  env: EvalEnvironment,
  bridge: WolframEngineBridge
): WolframValue {
  if (args.length !== 3) {
    throw new WolframError(
      'InverseLaplaceTransform expects 3 arguments: InverseLaplaceTransform[expr, s, t].'
    );
  }
  const sName = args[1].type === 'Ident' ? args[1].name : 's';
  const tName = args[2].type === 'Ident' ? args[2].name : 't';
  const sKey = bridge.toNerdamerIdentifier(sName);
  const tKey = bridge.toNerdamerIdentifier(tName);
  const localEnv = bridge.createUnboundEnv(env, [sName, tName]);
  const expr = nerdamer(`partfrac(${bridge.ensureScalarNerdamer(bridge.evalAst(args[0], localEnv), 'InverseLaplaceTransform')}, ${sKey})`).text();

  const invertTerm = (term: string): string | null => {
    const rawClean = nerdamer(term).simplify().text();
    let clean = rawClean;
    const negExpParen = /^(?:([^*]+)\*)?\(([^)]+)\)\^\(?-1\)?$/.exec(rawClean);
    if (negExpParen) {
      clean = `${negExpParen[1] ?? '1'}/(${negExpParen[2]})`;
    } else {
      const negExpS = new RegExp(`^(?:([^*]+)\\*)?${sKey}\\^\\(?-(\\d+)\\)?$`).exec(rawClean);
      if (negExpS) {
        const expN = Number(negExpS[2]);
        clean =
          expN === 1 ? `${negExpS[1] ?? '1'}/${sKey}` : `${negExpS[1] ?? '1'}/${sKey}^${expN}`;
      }
    }
    // c / s -> c
    const invS = new RegExp(`^([^/]+)/${sKey}$`).exec(clean);
    if (invS && !invS[1].includes(sKey)) return invS[1];
    // c / s^n -> c * t^(n-1) / (n-1)!
    const invSPow = new RegExp(`^([^/]+)/${sKey}\\^(\\d+)$`).exec(clean);
    if (invSPow && !invSPow[1].includes(sKey)) {
      const n = Number(invSPow[2]);
      let fact = 1;
      for (let k = 2; k <= n - 1; k++) fact *= k;
      return `(${invSPow[1]})*${tKey}^${n - 1}/${fact}`;
    }
    // c / (s - a) or c / (s + a)
    const linDen = new RegExp(`^([^/]+)/\\(([^)]+)\\)$`).exec(clean);
    if (linDen && !linDen[1].includes(sKey)) {
      const den = linDen[2];
      const d1 = nerdamer.diff(den, sKey).simplify().text();
      if (d1 === '1') {
        const negA = nerdSub(den, sKey, '0', true);
        return `(${linDen[1]})*e^(-(${negA})*${tKey})`;
      }
      // c / (s^2 + w^2)
      const d2 = nerdamer.diff(d1, sKey).simplify().text();
      if (d2 === '2' && nerdSub(d1, sKey, '0') === '0') {
        const wSq = nerdSub(den, sKey, '0', true);
        const w = `sqrt(${wSq})`;
        return `((${linDen[1]})/(${w}))*sin((${w})*${tKey})`;
      }
    }
    // s / (s^2 + w^2)
    const cosForm = new RegExp(`^(?:([^/*]+)\\*)?${sKey}/\\(([^)]+)\\)$`).exec(clean);
    if (cosForm) {
      const coeff = cosForm[1] ?? '1';
      const den = cosForm[2];
      const d1 = nerdamer.diff(den, sKey).simplify().text();
      const d2 = nerdamer.diff(d1, sKey).simplify().text();
      if (d2 === '2' && nerdSub(d1, sKey, '0') === '0') {
        const wSq = nerdSub(den, sKey, '0', true);
        return `(${coeff})*cos(sqrt(${wSq})*${tKey})`;
      }
    }
    return null;
  };

  const terms = splitAdditive(expr);
  const inverted: string[] = [];
  for (const term of terms) {
    const res = invertTerm(term);
    if (!res) {
      return makeUnevaluatedSymbolicCall('InverseLaplaceTransform', [
        bridge.evalAst(args[0], localEnv),
        bridge.evalAst(args[1], localEnv),
        bridge.evalAst(args[2], localEnv),
      ]);
    }
    inverted.push(res);
  }
  return bridge.makeExprValue(nerdamer(inverted.join('+')).simplify().text());
}

function evalFourierTransform(
  args: AstNode[],
  env: EvalEnvironment,
  bridge: WolframEngineBridge
): WolframValue {
  if (args.length !== 3) {
    throw new WolframError('FourierTransform expects 3 arguments: FourierTransform[expr, t, w].');
  }
  const tName = args[1].type === 'Ident' ? args[1].name : 't';
  const wName = args[2].type === 'Ident' ? args[2].name : 'w';
  const tKey = bridge.toNerdamerIdentifier(tName);
  const wKey = bridge.toNerdamerIdentifier(wName);
  const localEnv = bridge.createUnboundEnv(env, [tName, wName]);
  const expr = nerdamer(
    bridge.ensureScalarNerdamer(bridge.evalAst(args[0], localEnv), 'FourierTransform')
  ).simplify().text();

  // Gaussian: e^(-a*t^2) -> e^(-w^2/(4*a))/sqrt(2*a) (Wolfram convention: 1/sqrt(2*pi) int f(t) e^(i*w*t) dt)
  const gaussM = new RegExp(`^e\\^\\(-?(?:([\\d.a-zA-Z]+)\\*)?${tKey}\\^2\\)$`).exec(expr);
  if (gaussM && expr.includes('-')) {
    const a = gaussM[1] ?? '1';
    return bridge.makeExprValue(
      nerdamer(`e^(-(${wKey})^2/(4*(${a})))/sqrt(2*(${a}))`).simplify().text()
    );
  }
  // Two-sided exponential: e^(-a*abs(t)) -> sqrt(2/pi) * a / (a^2 + w^2)
  const absExpM = new RegExp(`^e\\^\\(-(?:([\\d.a-zA-Z]+)\\*)?abs\\(${tKey}\\)\\)$`).exec(expr);
  if (absExpM) {
    const a = absExpM[1] ?? '1';
    return bridge.makeExprValue(
      nerdamer(`sqrt(2/pi)*(${a})/((${a})^2+(${wKey})^2)`).simplify().text()
    );
  }
  return makeUnevaluatedSymbolicCall('FourierTransform', [
    bridge.evalAst(args[0], localEnv),
    bridge.evalAst(args[1], localEnv),
    bridge.evalAst(args[2], localEnv),
  ]);
}

function splitAdditive(expr: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < expr.length; i++) {
    const c = expr[i];
    if (c === '(' || c === '[' || c === '{') depth++;
    else if (c === ')' || c === ']' || c === '}') depth--;
    else if (depth === 0 && (c === '+' || c === '-') && i > start) {
      const prev = expr[i - 1];
      if (prev !== '^' && prev !== '*' && prev !== '/' && prev !== 'e' && prev !== 'E') {
        parts.push(expr.slice(start, i));
        start = i;
      }
    }
  }
  parts.push(expr.slice(start));
  return parts.map((p) => p.trim()).filter(Boolean);
}

// ---------------------------------------------------------------------------
// Linear Algebra: RowReduce, LinearSolve, Eigenvalues, Eigenvectors, MatrixForm, TableForm
// ---------------------------------------------------------------------------

function computeRREF(input: number[][]): number[][] {
  const m = input.length;
  const n = input[0].length;
  const A = input.map((r) => [...r]);
  let lead = 0;
  for (let r = 0; r < m; r++) {
    if (lead >= n) break;
    let i = r;
    while (Math.abs(A[i][lead]) < 1e-12) {
      i++;
      if (i === m) {
        i = r;
        lead++;
        if (lead === n) return A;
      }
    }
    [A[i], A[r]] = [A[r], A[i]];
    const lv = A[r][lead];
    for (let j = 0; j < n; j++) A[r][j] /= lv;
    for (let k = 0; k < m; k++) {
      if (k !== r) {
        const factor = A[k][lead];
        for (let j = 0; j < n; j++) A[k][j] -= factor * A[r][j];
      }
    }
    lead++;
  }
  return A.map((row) => row.map((v) => (Math.abs(v) < 1e-11 ? 0 : v)));
}

function evalEigen(
  matrixVal: WolframValue,
  wantVectors: boolean,
  bridge: WolframEngineBridge
): WolframValue {
  const symRows = extractSymbolicMatrix(matrixVal, wantVectors ? 'Eigenvectors' : 'Eigenvalues');
  const n = symRows.length;
  if (symRows[0].length !== n) {
    throw new WolframError(`${wantVectors ? 'Eigenvectors' : 'Eigenvalues'} requires a square matrix.`);
  }

  // Exact 2x2 symbolic/numeric eigenvalues & eigenvectors
  if (n === 2) {
    const a = bridge.ensureScalarNerdamer(symRows[0][0], 'Eigen');
    const b = bridge.ensureScalarNerdamer(symRows[0][1], 'Eigen');
    const c = bridge.ensureScalarNerdamer(symRows[1][0], 'Eigen');
    const d = bridge.ensureScalarNerdamer(symRows[1][1], 'Eigen');
    const tr = nerdamer(`(${a})+(${d})`).simplify().text();
    const det = nerdamer(`(${a})*(${d})-(${b})*(${c})`).simplify().text();
    const disc = nerdamer(`(${tr})^2 - 4*(${det})`).simplify().text();
    const lam1 = nerdamer(`((${tr}) + sqrt(${disc}))/2`).simplify().text();
    const lam2 = nerdamer(`((${tr}) - sqrt(${disc}))/2`).simplify().text();
    if (!wantVectors) {
      return bridge.makeListValue([bridge.makeExprValue(lam1), bridge.makeExprValue(lam2)]);
    }
    const vecFor = (lam: string): WolframValue => {
      if (b !== '0') {
        return bridge.makeListValue([
          bridge.makeExprValue(nerdamer(`(${b})`).simplify().text()),
          bridge.makeExprValue(nerdamer(`(${lam})-(${a})`).simplify().text()),
        ]);
      }
      if (c !== '0') {
        return bridge.makeListValue([
          bridge.makeExprValue(nerdamer(`(${lam})-(${d})`).simplify().text()),
          bridge.makeExprValue(nerdamer(`(${c})`).simplify().text()),
        ]);
      }
      return lam === a
        ? bridge.makeListValue([bridge.makeExprValue('1'), bridge.makeExprValue('0')])
        : bridge.makeListValue([bridge.makeExprValue('0'), bridge.makeExprValue('1')]);
    };
    return bridge.makeListValue([vecFor(lam1), vecFor(lam2)]);
  }

  // General n x n numeric using mathjs eigs
  const numRows = extractNumericMatrix(matrixVal, bridge, wantVectors ? 'Eigenvectors' : 'Eigenvalues');
  const res = math.eigs(numRows) as {
    values: Array<number | { re: number; im: number }>;
    eigenvectors?: Array<{
      value: number | { re: number; im: number };
      vector: Array<number | { re: number; im: number }>;
    }>;
  };
  const valsArr = Array.isArray(res.values)
    ? res.values
    : (res.values as unknown as { toArray?: () => Array<number | { re: number; im: number }> })?.toArray?.() ?? [];

  if (!wantVectors) {
    return bridge.makeListValue(
      valsArr.map((v) =>
        typeof v === 'number'
          ? makeNumericValue(v, bridge)
          : complexToWolframValue(v.re, v.im, bridge)
      )
    );
  }

  const vecs = res.eigenvectors ?? [];
  return bridge.makeListValue(
    vecs.map((entry) => {
      const vecArr = Array.isArray(entry.vector)
        ? entry.vector
        : (entry.vector as unknown as { toArray?: () => Array<number | { re: number; im: number }> })?.toArray?.() ?? [];
      return bridge.makeListValue(
        vecArr.map((c) =>
          typeof c === 'number'
            ? makeNumericValue(c, bridge)
            : complexToWolframValue(c.re, c.im, bridge)
        )
      );
    })
  );
}

// ---------------------------------------------------------------------------
// Number Theory Helpers
// ---------------------------------------------------------------------------

function isPrimeInt(n: number): boolean {
  if (!Number.isInteger(n) || n < 2) return false;
  if (n === 2 || n === 3) return true;
  if (n % 2 === 0 || n % 3 === 0) return false;
  for (let i = 5; i * i <= n; i += 6) {
    if (n % i === 0 || n % (i + 2) === 0) return false;
  }
  return true;
}

function nthPrime(k: number): number {
  if (!Number.isInteger(k) || k < 1 || k > 50_000) {
    throw new WolframError('Prime[k] expects a positive integer k (up to 50000).');
  }
  let count = 0;
  let candidate = 1;
  while (count < k) {
    candidate++;
    if (isPrimeInt(candidate)) count++;
  }
  return candidate;
}

function factorInteger(n: number): Array<[number, number]> {
  if (!Number.isInteger(n) || n === 0) {
    throw new WolframError('FactorInteger expects a non-zero integer.');
  }
  const factors: Array<[number, number]> = [];
  let rem = n;
  if (rem < 0) {
    factors.push([-1, 1]);
    rem = -rem;
  }
  if (rem === 1) {
    return factors.length > 0 ? factors : [[1, 1]];
  }
  let d = 2;
  while (d * d <= rem) {
    if (rem % d === 0) {
      let exp = 0;
      while (rem % d === 0) {
        rem /= d;
        exp++;
      }
      factors.push([d, exp]);
    }
    d = d === 2 ? 3 : d + 2;
  }
  if (rem > 1) factors.push([rem, 1]);
  return factors;
}

function gcdPair(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x;
}

function fibonacciInt(n: number): string {
  if (!Number.isInteger(n) || Math.abs(n) > 1000) {
    throw new WolframError('Fibonacci expects an integer n with |n| <= 1000.');
  }
  const neg = n < 0;
  const k = Math.abs(n);
  let a = 0n;
  let b = 1n;
  for (let i = 0; i < k; i++) {
    const next = a + b;
    a = b;
    b = next;
  }
  if (neg && k % 2 === 0) a = -a;
  return a.toString();
}

function binomialInt(n: number, k: number): number {
  if (!Number.isInteger(n) || !Number.isInteger(k)) {
    return Number(math.gamma(n + 1) / (math.gamma(k + 1) * math.gamma(n - k + 1)));
  }
  if (k < 0 || k > n) return 0;
  const m = Math.min(k, n - k);
  let res = 1;
  for (let i = 1; i <= m; i++) {
    res = (res * (n - m + i)) / i;
  }
  return Math.round(res);
}

// ---------------------------------------------------------------------------
// Graceful Unevaluated Symbolic Fallback
// ---------------------------------------------------------------------------

export function makeUnevaluatedSymbolicCall(
  head: string,
  evalArgs: WolframValue[],
  note?: string
): WolframValue {
  const wolfram = `${head}[${evalArgs.map((a) => a.wolfram).join(', ')}]`;
  let latex = `\\operatorname{${head}}\\left(${evalArgs.map((a) => a.latex).join(',\\, ')}\\right)`;

  if (head === 'Bra' && evalArgs.length >= 1) {
    latex = `\\left\\langle ${evalArgs[0].latex} \\right|`;
  } else if (head === 'Ket' && evalArgs.length >= 1) {
    latex = `\\left| ${evalArgs[0].latex} \\right\\rangle`;
  } else if (head === 'InnerProduct' && evalArgs.length >= 2) {
    latex = `\\left\\langle ${evalArgs[0].latex} \\mid ${evalArgs[1].latex} \\right\\rangle`;
  } else if (head === 'OuterProduct' && evalArgs.length >= 2) {
    latex = `\\left| ${evalArgs[0].latex} \\right\\rangle\\!\\left\\langle ${evalArgs[1].latex} \\right|`;
  } else if (head === 'ExpectationValue' && evalArgs.length >= 3) {
    latex = `\\left\\langle ${evalArgs[0].latex} \\mid ${evalArgs[1].latex} \\mid ${evalArgs[2].latex} \\right\\rangle`;
  } else if (head === 'Commutator' && evalArgs.length >= 2) {
    latex = `\\left[ ${evalArgs[0].latex},\\, ${evalArgs[1].latex} \\right]`;
  } else if (head === 'Anticommutator' && evalArgs.length >= 2) {
    latex = `\\left\\{ ${evalArgs[0].latex},\\, ${evalArgs[1].latex} \\right\\}`;
  } else if (head === 'ContourIntegral' && evalArgs.length >= 1) {
    latex =
      evalArgs.length >= 2
        ? `\\oint_{${evalArgs[1].latex}} ${evalArgs[0].latex}`
        : `\\oint ${evalArgs[0].latex}`;
  } else if (head === 'SurfaceIntegral' && evalArgs.length >= 1) {
    latex =
      evalArgs.length >= 2
        ? `\\oint\\!\\!\\!\\oint_{${evalArgs[1].latex}} ${evalArgs[0].latex}`
        : `\\oint\\!\\!\\!\\oint ${evalArgs[0].latex}`;
  } else if (head === 'SetBuilder' && evalArgs.length >= 2) {
    latex = `\\left\\{\\, ${evalArgs[0].latex} \\;\\middle|\\; ${evalArgs[1].latex} \\,\\right\\}`;
  } else if (head === 'UnitVector' && evalArgs.length >= 1) {
    latex = `\\hat{${evalArgs[0].latex}}`;
  } else if (head === 'AngleBracket' && evalArgs.length >= 1) {
    latex = `\\left\\langle ${evalArgs.map((a) => a.latex).join(',\\, ')} \\right\\rangle`;
  } else if (
    (head === 'BigUnion' ||
      head === 'BigIntersection' ||
      head === 'DirectSum' ||
      head === 'Coproduct') &&
    evalArgs.length >= 1
  ) {
    const opCmd =
      head === 'BigUnion'
        ? '\\bigcup'
        : head === 'BigIntersection'
          ? '\\bigcap'
          : head === 'DirectSum'
            ? '\\bigoplus'
            : '\\coprod';
    const spec = evalArgs[1];
    if (spec && spec.kind === 'list' && spec.items && spec.items.length === 3) {
      latex = `${opCmd}_{${spec.items[0].latex}=${spec.items[1].latex}}^{${spec.items[2].latex}} ${evalArgs[0].latex}`;
    } else {
      latex = `${opCmd} ${evalArgs[0].latex}`;
    }
  }

  return {
    kind: 'expr',
    wolfram,
    latex,
    infoNote:
      note ??
      `Returned in symbolic unevaluated form — ${head} is preserved symbolically.`,
  };
}

// ---------------------------------------------------------------------------
// Main Extended Command Dispatcher
// ---------------------------------------------------------------------------

export function evalExtendedCommand(
  head: string,
  args: AstNode[],
  env: EvalEnvironment,
  bridge: WolframEngineBridge
): WolframValue | null {
  switch (head) {
    // =========================================================================
    // 1. ALGEBRA & EQUATIONS
    // =========================================================================
    case 'FindRoot': {
      if (args.length !== 2) {
        throw new WolframError('FindRoot expects 2 arguments: FindRoot[eq, {x, x0}].');
      }
      if (args[1].type !== 'List' || args[1].elements.length < 2 || args[1].elements[0].type !== 'Ident') {
        throw new WolframError('FindRoot second argument must be {x, x0} or {x, x0, xmin, xmax}.');
      }
      const varName = args[1].elements[0].name;
      const x0 = bridge.evaluateToNumber(args[1].elements[1], env, 'FindRoot initial guess');
      const localEnv = bridge.createUnboundEnv(env, [varName]);
      const target = bridge.evalAst(args[0], localEnv);
      const residualNerd =
        target.kind === 'equation' && target.lhsValue && target.rhs
          ? `(${bridge.ensureScalarNerdamer(target.lhsValue, 'FindRoot')})-(${bridge.ensureScalarNerdamer(target.rhs, 'FindRoot')})`
          : bridge.ensureScalarNerdamer(target, 'FindRoot');
      const varKey = toSamplerVarKey(varName);
      const f = compileScalarSampler(residualNerd);
      let df: ReturnType<typeof compileScalarSampler> | null = null;
      try {
        df = compileScalarSampler(nerdamer.diff(residualNerd, varKey).text());
      } catch {
        df = null;
      }

      let x = x0;
      for (let iter = 0; iter < 120; iter++) {
        const fx = toFiniteReal(f.evaluate({ [varKey]: x }));
        if (fx === null) break;
        if (Math.abs(fx) < 1e-12) break;
        let slope: number | null = df ? toFiniteReal(df.evaluate({ [varKey]: x })) : null;
        if (slope === null || Math.abs(slope) < 1e-13) {
          const h = Math.max(1e-6, Math.abs(x) * 1e-6);
          const fPlus = toFiniteReal(f.evaluate({ [varKey]: x + h }));
          const fMinus = toFiniteReal(f.evaluate({ [varKey]: x - h }));
          if (fPlus !== null && fMinus !== null) slope = (fPlus - fMinus) / (2 * h);
        }
        if (slope === null || Math.abs(slope) < 1e-14) break;
        const step = fx / slope;
        x -= step;
        if (Math.abs(step) < 1e-12) break;
      }
      return bridge.makeListValue([bridge.makeRuleValue(varName, makeNumericValue(x, bridge))]);
    }

    case 'Collect': {
      if (args.length !== 2) {
        throw new WolframError('Collect expects 2 arguments: Collect[expr, x].');
      }
      const exprVal = bridge.evalAst(args[0], env);
      const varName = args[1].type === 'Ident' ? args[1].name : bridge.astToWolframString(args[1]);
      const varKey = bridge.toNerdamerIdentifier(varName);
      const expanded = nerdamer(`expand(${bridge.ensureScalarNerdamer(exprVal, 'Collect')})`).text();
      const terms = splitAdditive(expanded);
      const buckets = new Map<number, string[]>();
      const other: string[] = [];

      for (const term of terms) {
        const powRegex = new RegExp(`${varKey}\\^(\\d+)`);
        const mPow = powRegex.exec(term);
        if (mPow) {
          const p = Number(mPow[1]);
          const coeff = nerdamer(`(${term})/(${varKey}^${p})`).simplify().text();
          if (!coeff.includes(varKey)) {
            buckets.set(p, [...(buckets.get(p) ?? []), coeff]);
            continue;
          }
        } else if (new RegExp(`\\b${varKey}\\b`).test(term)) {
          const coeff = nerdamer(`(${term})/${varKey}`).simplify().text();
          if (!coeff.includes(varKey)) {
            buckets.set(1, [...(buckets.get(1) ?? []), coeff]);
            continue;
          }
        } else {
          buckets.set(0, [...(buckets.get(0) ?? []), term]);
          continue;
        }
        other.push(term);
      }

      const powers = Array.from(buckets.keys()).sort((a, b) => b - a);
      const outParts: string[] = [];
      for (const p of powers) {
        const coeffSum = nerdamer(buckets.get(p)!.join('+')).simplify().text();
        if (coeffSum === '0') continue;
        if (p === 0) outParts.push(coeffSum);
        else if (p === 1) outParts.push(`(${coeffSum})*${varKey}`);
        else outParts.push(`(${coeffSum})*${varKey}^${p}`);
      }
      outParts.push(...other);
      const joined = outParts.length > 0 ? outParts.join(' + ') : '0';
      return bridge.makeExprValue(joined);
    }

    case 'Cancel': {
      if (args.length !== 1) throw new WolframError('Cancel expects 1 argument: Cancel[expr].');
      const v = bridge.evalAst(args[0], env);
      const s = bridge.ensureScalarNerdamer(v, 'Cancel');
      const simplified = nerdamer(s).simplify().text();
      return bridge.makeExprValue(simplified);
    }

    case 'PolynomialQuotient':
    case 'PolynomialRemainder': {
      if (args.length !== 3) {
        throw new WolframError(`${head} expects 3 arguments: ${head}[p, q, x].`);
      }
      const xName = args[2].type === 'Ident' ? args[2].name : 'x';
      const xKey = bridge.toNerdamerIdentifier(xName);
      const localEnv = bridge.createUnboundEnv(env, [xName]);
      const pStr = bridge.ensureScalarNerdamer(bridge.evalAst(args[0], localEnv), head);
      const qStr = bridge.ensureScalarNerdamer(bridge.evalAst(args[1], localEnv), head);
      const pCoeffs = extractPolyCoeffs(pStr, xKey);
      const qCoeffs = extractPolyCoeffs(qStr, xKey);
      if (!pCoeffs || !qCoeffs) {
        throw new WolframError(`${head} expects univariate polynomials in ${xName}.`);
      }
      const { quotient, remainder } = dividePolynomials(pCoeffs, qCoeffs);
      const target = head === 'PolynomialQuotient' ? quotient : remainder;
      return bridge.makeExprValue(polyCoeffsToNerdamer(target, xKey));
    }

    case 'Reduce': {
      if (args.length < 1 || args.length > 2) {
        throw new WolframError('Reduce expects Reduce[expr, x].');
      }
      const xNode = args[1] ?? { type: 'Ident', name: 'x' };
      const xName = xNode.type === 'Ident' ? xNode.name : 'x';
      const first = args[0];
      // Linear inequality ax + b > 0 etc.
      if (
        first.type === 'Binary' &&
        (first.op === '<' || first.op === '>' || first.op === '<=' || first.op === '>=')
      ) {
        const localEnv = bridge.createUnboundEnv(env, [xName]);
        const lhsStr = bridge.ensureScalarNerdamer(bridge.evalAst(first.left, localEnv), 'Reduce');
        const rhsStr = bridge.ensureScalarNerdamer(bridge.evalAst(first.right, localEnv), 'Reduce');
        const diff = nerdamer(`(${lhsStr})-(${rhsStr})`).simplify().text();
        const xKey = bridge.toNerdamerIdentifier(xName);
        const slope = nerdamer.diff(diff, xKey).simplify().text();
        const slopeNum = toFiniteReal(math.evaluate(slope));
        if (slopeNum !== null && Math.abs(slopeNum) > 1e-12) {
          const intercept = nerdSub(diff, xKey, '0', true);
          const bound = nerdamer(`-(${intercept})/(${slope})`).simplify().text();
          const flipMap: Record<string, string> = { '<': '>', '>': '<', '<=': '>=', '>=': '<=' };
          const op = slopeNum < 0 ? flipMap[first.op] : first.op;
          const bVal = bridge.makeExprValue(bound);
          const texOp = op === '<=' ? '\\le' : op === '>=' ? '\\ge' : op;
          return {
            kind: 'expr',
            wolfram: `${xName} ${op} ${bVal.wolfram}`,
            latex: `${xName} ${texOp} ${bVal.latex}`,
          };
        }
      }
      // Equation(s) via Solve -> disjunction x == r1 || x == r2
      const solved = bridge.evalSolve([first, xNode], env, false);
      if (solved.kind === 'list' && solved.items && solved.items.length > 0) {
        const eqs = solved.items
          .map((sol) => (sol.kind === 'list' && sol.items?.[0]?.kind === 'rule' ? sol.items[0] : null))
          .filter((r): r is WolframValue => r !== null && r.rhs !== undefined);
        if (eqs.length > 0) {
          return {
            kind: 'expr',
            wolfram: eqs.map((r) => `${r.lhs} == ${r.rhs!.wolfram}`).join(' || '),
            latex: eqs.map((r) => `${r.lhs} = ${r.rhs!.latex}`).join(' \\lor '),
          };
        }
      }
      return solved;
    }

    case 'Eliminate': {
      if (args.length !== 2) {
        throw new WolframError('Eliminate expects 2 arguments: Eliminate[{eq1, eq2}, var].');
      }
      const eqNodes = args[0].type === 'List' ? args[0].elements : [args[0]];
      const elimVars =
        args[1].type === 'List'
          ? args[1].elements.map((e) => (e.type === 'Ident' ? e.name : bridge.astToWolframString(e)))
          : [args[1].type === 'Ident' ? args[1].name : bridge.astToWolframString(args[1])];

      let currentEqs = eqNodes.map((n) => bridge.evalAst(n, env));
      for (const vName of elimVars) {
        if (currentEqs.length < 2) break;
        const vKey = bridge.toNerdamerIdentifier(vName);
        const pivotIdx = currentEqs.findIndex((e) => e.wolfram.includes(vName));
        if (pivotIdx === -1) continue;
        const pivot = currentEqs[pivotIdx];
        const residual =
          pivot.kind === 'equation' && pivot.lhsValue && pivot.rhs
            ? `(${bridge.ensureScalarNerdamer(pivot.lhsValue, 'Eliminate')})=(${bridge.ensureScalarNerdamer(pivot.rhs, 'Eliminate')})`
            : bridge.ensureScalarNerdamer(pivot, 'Eliminate');
        const sols = nerdSolveSingle(residual, vKey);
        if (sols.length === 0) continue;
        const replacement = sols[0];
        const nextEqs: WolframValue[] = [];
        for (let i = 0; i < currentEqs.length; i++) {
          if (i === pivotIdx) continue;
          const eq = currentEqs[i];
          if (eq.kind === 'equation' && eq.lhsValue && eq.rhs) {
            const nl = nerdSub(
              bridge.ensureScalarNerdamer(eq.lhsValue, 'Eliminate'),
              vKey,
              `(${replacement})`,
              true
            );
            const nr = nerdSub(
              bridge.ensureScalarNerdamer(eq.rhs, 'Eliminate'),
              vKey,
              `(${replacement})`,
              true
            );
            nextEqs.push(bridge.makeEquationValue(bridge.makeExprValue(nl), bridge.makeExprValue(nr)));
          }
        }
        currentEqs = nextEqs;
      }
      return currentEqs.length === 1 ? currentEqs[0] : bridge.makeListValue(currentEqs);
    }

    // =========================================================================
    // 2. CALCULUS & ANALYSIS
    // =========================================================================
    case 'NIntegrate': {
      if (args.length !== 2) {
        throw new WolframError('NIntegrate expects 2 arguments: NIntegrate[expr, {x, a, b}].');
      }
      const range = bridge.parseRangeSpec(args[1], env, 'NIntegrate');
      const localEnv = bridge.createUnboundEnv(env, [range.varName]);
      const nerdExpr = bridge.ensureScalarNerdamer(bridge.evalAst(args[0], localEnv), 'NIntegrate');
      const varKey = toSamplerVarKey(range.varName);
      const compiled = compileScalarSampler(nerdExpr);
      const f = (x: number): number => toFiniteReal(compiled.evaluate({ [varKey]: x })) ?? NaN;
      const value = adaptiveSimpson(f, range.min, range.max, 1e-8, 14);
      return makeNumericValue(value, bridge);
    }

    case 'NSum': {
      if (args.length !== 2 || args[1].type !== 'List' || args[1].elements.length < 3) {
        throw new WolframError('NSum expects NSum[expr, {n, min, max}].');
      }
      const iter = args[1].elements;
      if (iter[0].type !== 'Ident') {
        throw new WolframError('NSum iterator variable must be a symbol.');
      }
      const varName = iter[0].name;
      const minVal = Math.round(bridge.evaluateToNumber(iter[1], env, 'NSum lower bound'));
      const maxRaw = bridge.evalAst(iter[2], env);
      const isInf =
        (iter[2].type === 'Ident' && iter[2].name === 'Infinity') ||
        maxRaw.wolfram === 'Infinity' ||
        maxRaw.wolfram === 'Inf' ||
        maxRaw.nerdamer === 'Infinity' ||
        maxRaw.nerdamer === 'Inf';
      const maxVal = isInf ? minVal + 2000 : Math.round(bridge.evaluateToNumber(iter[2], env, 'NSum upper bound'));
      const localEnv = bridge.createUnboundEnv(env, [varName]);
      const nerdExpr = bridge.ensureScalarNerdamer(bridge.evalAst(args[0], localEnv), 'NSum');
      const varKey = toSamplerVarKey(varName);
      const compiled = compileScalarSampler(nerdExpr);

      let sum = 0;
      for (let k = minVal; k <= maxVal; k++) {
        const term = toFiniteReal(compiled.evaluate({ [varKey]: k }));
        if (term === null) continue;
        sum += term;
        if (isInf && k > minVal + 20 && Math.abs(term) < 1e-13) break;
      }
      return makeNumericValue(sum, bridge);
    }

    case 'DSolve':
      return evalDSolve(args, env, bridge);

    case 'NDSolve':
      return evalNDSolve(args, env, bridge);

    case 'Residue': {
      if (args.length !== 2 || args[1].type !== 'List' || args[1].elements.length !== 2) {
        throw new WolframError('Residue expects 2 arguments: Residue[expr, {z, z0}].');
      }
      const zNode = args[1].elements[0];
      const z0Node = args[1].elements[1];
      if (zNode.type !== 'Ident') throw new WolframError('Residue variable must be a symbol.');
      // Try simple pole limit: Limit[(z - z0) * f(z), z -> z0]
      const multiplied: AstNode = {
        type: 'Binary',
        op: '*',
        left: { type: 'Binary', op: '-', left: zNode, right: z0Node },
        right: args[0],
      };
      const limRule: AstNode = {
        type: 'Binary',
        op: '->',
        left: zNode,
        right: z0Node,
      };
      try {
        const limVal = bridge.evalLimit([multiplied, limRule], env);
        if (limVal.wolfram !== 'Infinity' && limVal.wolfram !== '-Infinity') {
          return limVal;
        }
      } catch {
        // Try order-2 pole: Limit[D[(z - z0)^2 * f(z), z], z -> z0]
      }
      // Numerical Cauchy integral around tiny circle r = 1e-3 for higher-order poles
      const z0 = bridge.evaluateToNumber(z0Node, env, 'Residue point z0');
      const zName = zNode.name;
      const localEnv = bridge.createUnboundEnv(env, [zName]);
      const exprStr = bridge.ensureScalarNerdamer(bridge.evalAst(args[0], localEnv), 'Residue');
      const compiled = compileScalarSampler(exprStr);
      const zKey = toSamplerVarKey(zName);
      const N = 128;
      const r = 1e-3;
      let sumRe = 0;
      let sumIm = 0;
      for (let k = 0; k < N; k++) {
        const theta = (2 * Math.PI * k) / N;
        const zVal = math.complex(z0 + r * Math.cos(theta), r * Math.sin(theta));
        const dz = math.complex(-r * Math.sin(theta), r * Math.cos(theta));
        const fz = compiled.evaluate({ [zKey]: zVal });
        const prod = math.multiply(fz, dz) as { re?: number; im?: number };
        sumRe += prod.re ?? Number(prod);
        sumIm += prod.im ?? 0;
      }
      // (1 / (2 pi i)) * (2 pi / N) * sum = (-i / N) * sum = (sumIm/N) - i*(sumRe/N)
      return complexToWolframValue(sumIm / N, -sumRe / N, bridge);
    }

    case 'LaplaceTransform':
      return evalLaplaceTransform(args, env, bridge);

    case 'InverseLaplaceTransform':
      return evalInverseLaplaceTransform(args, env, bridge);

    case 'FourierTransform':
      return evalFourierTransform(args, env, bridge);

    // =========================================================================
    // 3. LINEAR ALGEBRA & MATRICES
    // =========================================================================
    case 'MatrixForm':
    case 'TableForm': {
      if (args.length !== 1) throw new WolframError(`${head} expects 1 argument.`);
      const val = bridge.evalAst(args[0], env);
      if (val.kind !== 'list' || !val.items) return val;
      const is2D = val.items.every((item) => item.kind === 'list' && item.items);
      if (is2D) {
        const rowLatex = val.items
          .map((row) => row.items!.map((c) => c.latex).join(' & '))
          .join(' \\\\ ');
        const colSpec = 'c'.repeat(val.items[0]?.items?.length ?? 1);
        const latex =
          head === 'MatrixForm'
            ? `\\begin{pmatrix}${rowLatex}\\end{pmatrix}`
            : `\\begin{array}{${colSpec}}${rowLatex}\\end{array}`;
        return { ...val, latex };
      }
      const colLatex = val.items.map((c) => c.latex).join(' \\\\ ');
      const latex =
        head === 'MatrixForm'
          ? `\\begin{pmatrix}${colLatex}\\end{pmatrix}`
          : `\\begin{array}{l}${colLatex}\\end{array}`;
      return { ...val, latex };
    }

    case 'Tr': {
      if (args.length !== 1) throw new WolframError('Tr expects 1 matrix argument: Tr[M].');
      const rows = extractSymbolicMatrix(bridge.evalAst(args[0], env), 'Tr');
      const dim = Math.min(rows.length, rows[0].length);
      const diag = Array.from({ length: dim }, (_, i) => `(${bridge.ensureScalarNerdamer(rows[i][i], 'Tr')})`);
      return bridge.makeExprValue(nerdamer(diag.join('+')).simplify().text());
    }

    case 'Normalize': {
      if (args.length !== 1) throw new WolframError('Normalize expects 1 vector argument.');
      const v = bridge.evalAst(args[0], env);
      if (v.kind !== 'list' || !v.items || v.items.length === 0) {
        throw new WolframError('Normalize expects a non-empty vector.');
      }
      const normVal = bridge.evalNorm(v);
      const normStr = bridge.ensureScalarNerdamer(normVal, 'Normalize');
      return bridge.makeListValue(
        v.items.map((item) =>
          bridge.makeExprValue(
            nerdamer(`(${bridge.ensureScalarNerdamer(item, 'Normalize')})/(${normStr})`).simplify().text()
          )
        )
      );
    }

    case 'Eigenvalues': {
      if (args.length !== 1) throw new WolframError('Eigenvalues expects 1 square matrix.');
      return evalEigen(bridge.evalAst(args[0], env), false, bridge);
    }

    case 'Eigenvectors': {
      if (args.length !== 1) throw new WolframError('Eigenvectors expects 1 square matrix.');
      return evalEigen(bridge.evalAst(args[0], env), true, bridge);
    }

    case 'LinearSolve': {
      if (args.length !== 2) throw new WolframError('LinearSolve expects 2 arguments: LinearSolve[A, b].');
      const A = extractNumericMatrix(bridge.evalAst(args[0], env), bridge, 'LinearSolve');
      const b = extractRealVector(bridge.evalAst(args[1], env), bridge, 'LinearSolve');
      const sol = math.lusolve(A, b) as number[][];
      const flat = (Array.isArray(sol) ? sol : (sol as unknown as { toArray: () => number[][] }).toArray()).map(
        (r) => (Array.isArray(r) ? r[0] : r)
      );
      return bridge.makeListValue(flat.map((n) => makeNumericValue(n, bridge)));
    }

    case 'RowReduce': {
      if (args.length !== 1) throw new WolframError('RowReduce expects 1 matrix argument.');
      const A = extractNumericMatrix(bridge.evalAst(args[0], env), bridge, 'RowReduce');
      const rref = computeRREF(A);
      return bridge.makeListValue(
        rref.map((row) => bridge.makeListValue(row.map((n) => makeNumericValue(n, bridge))))
      );
    }

    case 'IdentityMatrix': {
      if (args.length !== 1) throw new WolframError('IdentityMatrix expects 1 positive integer.');
      const n = Math.round(bridge.evaluateToNumber(args[0], env, 'IdentityMatrix size'));
      if (n < 1 || n > 25) throw new WolframError('IdentityMatrix size must be between 1 and 25.');
      const rows = Array.from({ length: n }, (_, i) =>
        bridge.makeListValue(
          Array.from({ length: n }, (_, j) => bridge.makeExprValue(i === j ? '1' : '0'))
        )
      );
      return bridge.makeListValue(rows);
    }

    case 'DiagonalMatrix': {
      if (args.length !== 1) throw new WolframError('DiagonalMatrix expects 1 list argument.');
      const v = bridge.evalAst(args[0], env);
      if (v.kind !== 'list' || !v.items) throw new WolframError('DiagonalMatrix expects a List.');
      const n = v.items.length;
      const rows = Array.from({ length: n }, (_, i) =>
        bridge.makeListValue(
          Array.from({ length: n }, (_, j) => (i === j ? v.items![i] : bridge.makeExprValue('0')))
        )
      );
      return bridge.makeListValue(rows);
    }

    case 'Dimensions': {
      if (args.length !== 1) throw new WolframError('Dimensions expects 1 argument.');
      const v = bridge.evalAst(args[0], env);
      const dims: number[] = [];
      let cur: WolframValue = v;
      while (cur.kind === 'list' && cur.items) {
        dims.push(cur.items.length);
        if (cur.items.length === 0) break;
        const firstSub = cur.items[0];
        if (firstSub.kind !== 'list' || !firstSub.items) break;
        const expectedLen = firstSub.items.length;
        if (!cur.items.every((el) => el.kind === 'list' && el.items?.length === expectedLen)) {
          break;
        }
        cur = firstSub;
      }
      return bridge.makeListValue(dims.map((d) => bridge.makeExprValue(String(d))));
    }

    // =========================================================================
    // 4. LISTS & FUNCTIONAL PROGRAMMING
    // =========================================================================
    case 'Array': {
      if (args.length < 2 || args.length > 3) {
        throw new WolframError('Array expects Array[f, n] or Array[f, {m, n}].');
      }
      const fnNode = args[0];
      const dimVal = bridge.evalAst(args[1], env);
      const origin = args.length === 3 ? Math.round(bridge.evaluateToNumber(args[2], env, 'Array origin')) : 1;
      if (dimVal.kind === 'list' && dimVal.items) {
        const dims = dimVal.items.map((d) => {
          const n = bridge.tryEvalRealNumber(d);
          if (n === null || n < 0) throw new WolframError('Array dimensions must be non-negative integers.');
          return Math.round(n);
        });
        const buildRec = (level: number, indices: number[]): WolframValue => {
          if (level === dims.length) {
            return bridge.invokeCallable(
              fnNode,
              indices.map((idx) => ({ type: 'Number', value: String(idx) })),
              env
            );
          }
          const items: WolframValue[] = [];
          for (let i = 0; i < dims[level]; i++) {
            items.push(buildRec(level + 1, [...indices, origin + i]));
          }
          return bridge.makeListValue(items);
        };
        return buildRec(0, []);
      }
      const n = Math.round(bridge.evaluateToNumber(args[1], env, 'Array length'));
      const out: WolframValue[] = [];
      for (let i = 0; i < n; i++) {
        out.push(bridge.invokeCallable(fnNode, [{ type: 'Number', value: String(origin + i) }], env));
      }
      return bridge.makeListValue(out);
    }

    case 'Take':
    case 'Drop': {
      if (args.length !== 2) throw new WolframError(`${head} expects 2 arguments: ${head}[list, n].`);
      const list = bridge.evalAst(args[0], env);
      if (list.kind !== 'list' || !list.items) throw new WolframError(`${head} expects a List.`);
      const spec = bridge.evalAst(args[1], env);
      const items = list.items;
      if (spec.kind === 'list' && spec.items && spec.items.length >= 2) {
        const s = Math.round(bridge.tryEvalRealNumber(spec.items[0]) ?? 1);
        const e = Math.round(bridge.tryEvalRealNumber(spec.items[1]) ?? items.length);
        const startIdx = s < 0 ? items.length + s : s - 1;
        const endIdx = e < 0 ? items.length + e : e - 1;
        if (head === 'Take') return bridge.makeListValue(items.slice(startIdx, endIdx + 1));
        return bridge.makeListValue(items.filter((_, idx) => idx < startIdx || idx > endIdx));
      }
      const n = Math.round(bridge.tryEvalRealNumber(spec) ?? 0);
      if (head === 'Take') {
        return bridge.makeListValue(n >= 0 ? items.slice(0, n) : items.slice(items.length + n));
      }
      return bridge.makeListValue(n >= 0 ? items.slice(n) : items.slice(0, Math.max(0, items.length + n)));
    }

    case 'Append': {
      if (args.length !== 2) throw new WolframError('Append expects 2 arguments: Append[list, elem].');
      const list = bridge.evalAst(args[0], env);
      if (list.kind !== 'list' || !list.items) throw new WolframError('Append expects a List.');
      return bridge.makeListValue([...list.items, bridge.evalAst(args[1], env)]);
    }

    case 'AppendTo': {
      if (args.length !== 2 || args[0].type !== 'Ident') {
        throw new WolframError('AppendTo expects AppendTo[symbol, elem].');
      }
      const symName = args[0].name;
      const current = env.variables.get(symName);
      if (!current || current.kind !== 'list' || !current.items) {
        throw new WolframError(`AppendTo: ${symName} is not a List.`);
      }
      const nextList = bridge.makeListValue([...current.items, bridge.evalAst(args[1], env)]);
      env.variables.set(symName, nextList);
      return nextList;
    }

    case 'Prepend': {
      if (args.length !== 2) throw new WolframError('Prepend expects 2 arguments: Prepend[list, elem].');
      const list = bridge.evalAst(args[0], env);
      if (list.kind !== 'list' || !list.items) throw new WolframError('Prepend expects a List.');
      return bridge.makeListValue([bridge.evalAst(args[1], env), ...list.items]);
    }

    case 'PrependTo': {
      if (args.length !== 2 || args[0].type !== 'Ident') {
        throw new WolframError('PrependTo expects PrependTo[symbol, elem].');
      }
      const symName = args[0].name;
      const current = env.variables.get(symName);
      if (!current || current.kind !== 'list' || !current.items) {
        throw new WolframError(`PrependTo: ${symName} is not a List.`);
      }
      const nextList = bridge.makeListValue([bridge.evalAst(args[1], env), ...current.items]);
      env.variables.set(symName, nextList);
      return nextList;
    }

    case 'DeleteDuplicates': {
      if (args.length < 1 || args.length > 2) {
        throw new WolframError('DeleteDuplicates expects DeleteDuplicates[list].');
      }
      const list = bridge.evalAst(args[0], env);
      if (list.kind !== 'list' || !list.items) throw new WolframError('DeleteDuplicates expects a List.');
      const seen = new Set<string>();
      const out: WolframValue[] = [];
      for (const el of list.items) {
        if (!seen.has(el.wolfram)) {
          seen.add(el.wolfram);
          out.push(el);
        }
      }
      return bridge.makeListValue(out);
    }

    case 'Delete': {
      if (args.length !== 2) throw new WolframError('Delete expects Delete[list, pos].');
      const list = bridge.evalAst(args[0], env);
      if (list.kind !== 'list' || !list.items) throw new WolframError('Delete expects a List.');
      const posVal = Math.round(bridge.evaluateToNumber(args[1], env, 'Delete position'));
      const idx = posVal > 0 ? posVal - 1 : list.items.length + posVal;
      return bridge.makeListValue(list.items.filter((_, i) => i !== idx));
    }

    case 'DeleteCases': {
      if (args.length !== 2) throw new WolframError('DeleteCases expects DeleteCases[list, pattern].');
      const list = bridge.evalAst(args[0], env);
      if (list.kind !== 'list' || !list.items) throw new WolframError('DeleteCases expects a List.');
      const pat = bridge.evalAst(args[1], env);
      return bridge.makeListValue(list.items.filter((el) => el.wolfram !== pat.wolfram));
    }

    case 'First': {
      if (args.length !== 1) throw new WolframError('First expects 1 List argument.');
      const list = bridge.evalAst(args[0], env);
      if (list.kind !== 'list' || !list.items || list.items.length === 0) {
        throw new WolframError('First expects a non-empty List.');
      }
      return list.items[0];
    }

    case 'Last': {
      if (args.length !== 1) throw new WolframError('Last expects 1 List argument.');
      const list = bridge.evalAst(args[0], env);
      if (list.kind !== 'list' || !list.items || list.items.length === 0) {
        throw new WolframError('Last expects a non-empty List.');
      }
      return list.items[list.items.length - 1];
    }

    case 'Rest': {
      if (args.length !== 1) throw new WolframError('Rest expects 1 List argument.');
      const list = bridge.evalAst(args[0], env);
      if (list.kind !== 'list' || !list.items) throw new WolframError('Rest expects a List.');
      return bridge.makeListValue(list.items.slice(1));
    }

    case 'Most': {
      if (args.length !== 1) throw new WolframError('Most expects 1 List argument.');
      const list = bridge.evalAst(args[0], env);
      if (list.kind !== 'list' || !list.items) throw new WolframError('Most expects a List.');
      return bridge.makeListValue(list.items.slice(0, -1));
    }

    case 'Reverse': {
      if (args.length !== 1) throw new WolframError('Reverse expects 1 List argument.');
      const list = bridge.evalAst(args[0], env);
      if (list.kind !== 'list' || !list.items) throw new WolframError('Reverse expects a List.');
      return bridge.makeListValue([...list.items].reverse());
    }

    case 'Sort': {
      if (args.length !== 1) throw new WolframError('Sort expects 1 List argument.');
      const list = bridge.evalAst(args[0], env);
      if (list.kind !== 'list' || !list.items) throw new WolframError('Sort expects a List.');
      const sorted = [...list.items].sort((a, b) => {
        const na = bridge.tryEvalRealNumber(a);
        const nb = bridge.tryEvalRealNumber(b);
        if (na !== null && nb !== null) return na - nb;
        return a.wolfram.localeCompare(b.wolfram);
      });
      return bridge.makeListValue(sorted);
    }

    case 'Union': {
      const seen = new Set<string>();
      const out: WolframValue[] = [];
      for (const a of args) {
        const v = bridge.evalAst(a, env);
        if (v.kind !== 'list' || !v.items) throw new WolframError('Union expects List arguments.');
        for (const el of v.items) {
          if (!seen.has(el.wolfram)) {
            seen.add(el.wolfram);
            out.push(el);
          }
        }
      }
      out.sort((a, b) => {
        const na = bridge.tryEvalRealNumber(a);
        const nb = bridge.tryEvalRealNumber(b);
        if (na !== null && nb !== null) return na - nb;
        return a.wolfram.localeCompare(b.wolfram);
      });
      return bridge.makeListValue(out);
    }

    case 'Intersection': {
      if (args.length < 1) throw new WolframError('Intersection expects List arguments.');
      const first = bridge.evalAst(args[0], env);
      if (first.kind !== 'list' || !first.items) throw new WolframError('Intersection expects Lists.');
      const otherSets = args.slice(1).map((a) => {
        const v = bridge.evalAst(a, env);
        if (v.kind !== 'list' || !v.items) throw new WolframError('Intersection expects Lists.');
        return new Set(v.items.map((el) => el.wolfram));
      });
      const seen = new Set<string>();
      const out: WolframValue[] = [];
      for (const el of first.items) {
        if (!seen.has(el.wolfram) && otherSets.every((s) => s.has(el.wolfram))) {
          seen.add(el.wolfram);
          out.push(el);
        }
      }
      return bridge.makeListValue(out);
    }

    case 'Apply': {
      if (args.length !== 2) throw new WolframError('Apply expects Apply[f, list].');
      const list = bridge.evalAst(args[1], env);
      if (list.kind !== 'list' || !list.items) throw new WolframError('Apply expects a List as second argument.');
      return bridge.invokeCallable(
        args[0],
        list.items.map((el) => bridge.valueToAstNode(el)),
        env
      );
    }

    case 'Join': {
      const merged: WolframValue[] = [];
      for (const a of args) {
        const v = bridge.evalAst(a, env);
        if (v.kind !== 'list' || !v.items) throw new WolframError('Join expects List arguments.');
        merged.push(...v.items);
      }
      return bridge.makeListValue(merged);
    }

    case 'Flatten': {
      if (args.length < 1 || args.length > 2) {
        throw new WolframError('Flatten expects Flatten[list] or Flatten[list, n].');
      }
      const list = bridge.evalAst(args[0], env);
      const maxDepth =
        args.length === 2 ? Math.round(bridge.evaluateToNumber(args[1], env, 'Flatten depth')) : Infinity;
      const walk = (v: WolframValue, depth: number): WolframValue[] => {
        if (v.kind !== 'list' || !v.items || depth < 0) return [v];
        const acc: WolframValue[] = [];
        for (const el of v.items) {
          if (el.kind === 'list' && el.items && depth > 0) {
            acc.push(...walk(el, depth - 1));
          } else {
            acc.push(el);
          }
        }
        return acc;
      };
      if (list.kind !== 'list' || !list.items) return list;
      return bridge.makeListValue(walk(list, maxDepth));
    }

    case 'Complement': {
      if (args.length < 2) throw new WolframError('Complement expects at least 2 lists.');
      const first = bridge.evalAst(args[0], env);
      if (first.kind !== 'list' || !first.items) throw new WolframError('Complement expects Lists.');
      const exclude = new Set<string>();
      for (let i = 1; i < args.length; i++) {
        const other = bridge.evalAst(args[i], env);
        if (other.kind !== 'list' || !other.items) throw new WolframError('Complement expects Lists.');
        for (const el of other.items) exclude.add(el.wolfram);
      }
      const seen = new Set<string>();
      const out: WolframValue[] = [];
      for (const el of first.items) {
        if (!exclude.has(el.wolfram) && !seen.has(el.wolfram)) {
          seen.add(el.wolfram);
          out.push(el);
        }
      }
      return bridge.makeListValue(out);
    }

    case 'Select': {
      if (args.length !== 2) throw new WolframError('Select expects 2 arguments: Select[list, crit].');
      const list = bridge.evalAst(args[0], env);
      if (list.kind !== 'list' || !list.items) throw new WolframError('Select expects a List.');
      const out = list.items.filter((item) => {
        try {
          const res = bridge.invokeCallable(args[1], [bridge.valueToAstNode(item)], env);
          return bridge.tryEvalBoolean(res) === true;
        } catch {
          // Undefined predicates like lowercase `primeQ` symbolically remain unevaluated -> not True
          return false;
        }
      });
      return bridge.makeListValue(out);
    }

    case 'Cases':
    case 'Count': {
      if (args.length !== 2) throw new WolframError(`${head} expects 2 arguments: ${head}[list, pattern].`);
      const list = bridge.evalAst(args[0], env);
      if (list.kind !== 'list' || !list.items) throw new WolframError(`${head} expects a List.`);
      const patNode = args[1];
      const matches = list.items.filter((item) => {
        // PatternTest `x_?PrimeQ` or `_?(# > 0 &)` or exact value match or callable predicate
        if (patNode.type === 'Ident' && (patNode.name === 'PrimeQ' || patNode.name === 'EvenQ' || patNode.name === 'OddQ')) {
          return bridge.tryEvalBoolean(bridge.invokeCallable(patNode, [bridge.valueToAstNode(item)], env)) === true;
        }
        if (patNode.type === 'Function') {
          return bridge.tryEvalBoolean(bridge.invokeCallable(patNode, [bridge.valueToAstNode(item)], env)) === true;
        }
        const target = bridge.evalAst(patNode, env);
        return item.wolfram === target.wolfram;
      });
      return head === 'Cases'
        ? bridge.makeListValue(matches)
        : bridge.makeExprValue(String(matches.length));
    }

    case 'Accumulate': {
      if (args.length !== 1) throw new WolframError('Accumulate expects 1 list argument.');
      const list = bridge.evalAst(args[0], env);
      if (list.kind !== 'list' || !list.items) throw new WolframError('Accumulate expects a List.');
      const out: WolframValue[] = [];
      let running = '0';
      for (const item of list.items) {
        running = nerdamer(`(${running})+(${bridge.ensureScalarNerdamer(item, 'Accumulate')})`).text();
        out.push(bridge.makeExprValue(running));
      }
      return bridge.makeListValue(out);
    }

    case 'Nest':
    case 'NestList': {
      if (args.length !== 3) throw new WolframError(`${head} expects 3 arguments: ${head}[f, expr, n].`);
      const n = Math.round(bridge.evaluateToNumber(args[2], env, `${head} count`));
      if (n < 0 || n > 1000) throw new WolframError(`${head} count must be between 0 and 1000.`);
      let cur = bridge.evalAst(args[1], env);
      const history: WolframValue[] = [cur];
      for (let i = 0; i < n; i++) {
        cur = bridge.invokeCallable(args[0], [bridge.valueToAstNode(cur)], env);
        if (head === 'NestList') history.push(cur);
      }
      return head === 'Nest' ? cur : bridge.makeListValue(history);
    }

    case 'Fold':
    case 'FoldList': {
      if (args.length < 2 || args.length > 3) {
        throw new WolframError(`${head} expects ${head}[f, x, list] or ${head}[f, list].`);
      }
      const fnNode = args[0];
      let acc: WolframValue;
      let restItems: WolframValue[];
      if (args.length === 3) {
        acc = bridge.evalAst(args[1], env);
        const listVal = bridge.evalAst(args[2], env);
        if (listVal.kind !== 'list' || !listVal.items) throw new WolframError(`${head} expects a List.`);
        restItems = listVal.items;
      } else {
        const listVal = bridge.evalAst(args[1], env);
        if (listVal.kind !== 'list' || !listVal.items || listVal.items.length === 0) {
          throw new WolframError(`${head} expects a non-empty List.`);
        }
        acc = listVal.items[0];
        restItems = listVal.items.slice(1);
      }
      const history: WolframValue[] = [acc];
      for (const el of restItems) {
        acc = bridge.invokeCallable(
          fnNode,
          [bridge.valueToAstNode(acc), bridge.valueToAstNode(el)],
          env
        );
        if (head === 'FoldList') history.push(acc);
      }
      return head === 'Fold' ? acc : bridge.makeListValue(history);
    }

    // =========================================================================
    // 5. CONTROL FLOW & PROGRAMMING
    // =========================================================================
    case 'If': {
      if (args.length < 2 || args.length > 4) {
        throw new WolframError('If expects If[cond, t, f].');
      }
      const cond = bridge.tryEvalBoolean(bridge.evalAst(args[0], env));
      if (cond === true) return bridge.evalAst(args[1], env);
      if (cond === false) {
        return args[2]
          ? bridge.evalAst(args[2], env)
          : { kind: 'null', wolfram: 'Null', latex: '' };
      }
      return args[3]
        ? bridge.evalAst(args[3], env)
        : makeUnevaluatedSymbolicCall('If', args.map((a) => bridge.evalAst(a, env)));
    }

    case 'Which': {
      if (args.length < 2 || args.length % 2 !== 0) {
        throw new WolframError('Which expects pairs of condition, value: Which[c1, v1, c2, v2, ...].');
      }
      for (let i = 0; i < args.length; i += 2) {
        const cond = bridge.tryEvalBoolean(bridge.evalAst(args[i], env));
        if (cond === true) return bridge.evalAst(args[i + 1], env);
      }
      return { kind: 'null', wolfram: 'Null', latex: '' };
    }

    case 'Switch': {
      if (args.length < 3 || (args.length - 1) % 2 !== 0) {
        throw new WolframError('Switch expects Switch[expr, form1, val1, ...].');
      }
      const target = bridge.evalAst(args[0], env);
      for (let i = 1; i < args.length; i += 2) {
        const form = args[i];
        if (form.type === 'Pattern' && form.name === '') {
          return bridge.evalAst(args[i + 1], env);
        }
        const formVal = bridge.evalAst(form, env);
        if (formVal.wolfram === target.wolfram) {
          return bridge.evalAst(args[i + 1], env);
        }
      }
      return { kind: 'null', wolfram: 'Null', latex: '' };
    }

    case 'Do': {
      if (args.length !== 2) throw new WolframError('Do expects Do[expr, {i, min, max}] or Do[expr, {n}].');
      const spec = args[1];
      if (spec.type !== 'List' || spec.elements.length < 1) {
        throw new WolframError('Do iterator must be {n}, {i, max}, {i, min, max}, or {i, min, max, step}.');
      }
      const els = spec.elements;
      if (els.length === 1) {
        const n = Math.round(bridge.evaluateToNumber(els[0], env, 'Do count'));
        for (let k = 0; k < Math.min(n, MAX_LOOP_ITERATIONS); k++) {
          bridge.evalAst(args[0], env);
        }
        return { kind: 'null', wolfram: 'Null', latex: '' };
      }
      if (els[0].type !== 'Ident') throw new WolframError('Do iterator variable must be a symbol.');
      const varName = els[0].name;
      const min = els.length === 2 ? 1 : bridge.evaluateToNumber(els[1], env, 'Do min');
      const max = bridge.evaluateToNumber(els[els.length === 2 ? 1 : 2], env, 'Do max');
      const step = els.length === 4 ? bridge.evaluateToNumber(els[3], env, 'Do step') : 1;
      const prev = env.variables.get(varName);
      try {
        for (let k = 0; k < MAX_LOOP_ITERATIONS; k++) {
          const cur = min + k * step;
          if (step > 0 && cur > max + 1e-9) break;
          if (step < 0 && cur < max - 1e-9) break;
          env.variables.set(varName, makeNumericValue(cur, bridge));
          bridge.evalAst(args[0], env);
        }
      } finally {
        if (prev !== undefined) env.variables.set(varName, prev);
        else env.variables.delete(varName);
      }
      return { kind: 'null', wolfram: 'Null', latex: '' };
    }

    case 'For': {
      if (args.length < 3 || args.length > 4) {
        throw new WolframError('For expects For[start, test, incr, body].');
      }
      bridge.evalAst(args[0], env);
      let iters = 0;
      while (bridge.tryEvalBoolean(bridge.evalAst(args[1], env)) === true) {
        if (++iters > MAX_LOOP_ITERATIONS) {
          throw new WolframError(`For loop exceeded maximum ${MAX_LOOP_ITERATIONS} iterations.`);
        }
        if (args[3]) bridge.evalAst(args[3], env);
        bridge.evalAst(args[2], env);
      }
      return { kind: 'null', wolfram: 'Null', latex: '' };
    }

    case 'CompoundExpression': {
      let lastVal: WolframValue = { kind: 'null', wolfram: 'Null', latex: '' };
      for (const stmt of args) {
        if (stmt.type === 'Ident' && stmt.name === 'Null') {
          lastVal = { kind: 'null', wolfram: 'Null', latex: '' };
        } else {
          lastVal = bridge.evalAst(stmt, env);
        }
      }
      return lastVal;
    }

    case 'While': {
      if (args.length < 1 || args.length > 2) {
        throw new WolframError('While expects While[test, body].');
      }
      let iters = 0;
      while (bridge.tryEvalBoolean(bridge.evalAst(args[0], env)) === true) {
        if (++iters > MAX_LOOP_ITERATIONS) {
          throw new WolframError(`While loop exceeded maximum ${MAX_LOOP_ITERATIONS} iterations.`);
        }
        if (args[1]) bridge.evalAst(args[1], env);
      }
      return { kind: 'null', wolfram: 'Null', latex: '' };
    }

    case 'Module':
    case 'Block':
    case 'With': {
      if (args.length !== 2 || args[0].type !== 'List') {
        throw new WolframError(`${head} expects ${head}[{vars}, body].`);
      }
      const saved = new Map<string, WolframValue | undefined>();
      const boundNames: string[] = [];
      try {
        for (const decl of args[0].elements) {
          if (decl.type === 'Ident') {
            saved.set(decl.name, env.variables.get(decl.name));
            env.variables.delete(decl.name);
            boundNames.push(decl.name);
          } else if (decl.type === 'Binary' && decl.op === '=' && decl.left.type === 'Ident') {
            const name = decl.left.name;
            saved.set(name, env.variables.get(name));
            const val = bridge.evalAst(decl.right, env);
            env.variables.set(name, val);
            boundNames.push(name);
          } else {
            throw new WolframError(`Invalid variable specification in ${head}.`);
          }
        }
        return bridge.evalAst(args[1], env);
      } finally {
        for (const name of boundNames) {
          const prev = saved.get(name);
          if (prev !== undefined) env.variables.set(name, prev);
          else env.variables.delete(name);
        }
      }
    }

    case 'Print': {
      const rendered = args
        .map((a) => {
          const v = bridge.evalAst(a, env);
          return v.kind === 'string' ? v.wolfram.slice(1, -1) : v.wolfram;
        })
        .join('');
      env.prints?.push(rendered);
      return { kind: 'null', wolfram: 'Null', latex: '' };
    }

    case 'Echo': {
      if (args.length < 1 || args.length > 2) throw new WolframError('Echo expects Echo[expr] or Echo[expr, label].');
      const val = bridge.evalAst(args[0], env);
      const label =
        args.length === 2
          ? (() => {
              const lv = bridge.evalAst(args[1], env);
              return (lv.kind === 'string' ? lv.wolfram.slice(1, -1) : lv.wolfram) + ' ';
            })()
          : '>> ';
      env.prints?.push(`${label}${val.wolfram}`);
      return val;
    }

    case 'Timing': {
      if (args.length !== 1) throw new WolframError('Timing expects 1 argument: Timing[expr].');
      const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const res = bridge.evalAst(args[0], env);
      const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const secs = Number(((t1 - t0) / 1000).toFixed(6));
      return bridge.makeListValue([bridge.makeExprValue(String(secs)), res]);
    }

    case 'ClearAll': {
      for (const arg of args) {
        if (arg.type === 'Ident') {
          env.variables.delete(arg.name);
          env.functions.delete(arg.name);
        } else if (arg.type === 'String' && arg.value.includes('*')) {
          env.variables.clear();
          env.functions.clear();
        }
      }
      return { kind: 'null', wolfram: 'Null', latex: '' };
    }

    // =========================================================================
    // 6. NUMBER THEORY & STATISTICS
    // =========================================================================
    case 'PrimeQ': {
      if (args.length !== 1) throw new WolframError('PrimeQ expects 1 integer argument.');
      const n = bridge.evaluateToNumber(args[0], env, 'PrimeQ');
      return bridge.makeBoolValue(isPrimeInt(n));
    }

    case 'EvenQ': {
      if (args.length !== 1) throw new WolframError('EvenQ expects 1 integer argument.');
      const n = bridge.evaluateToNumber(args[0], env, 'EvenQ');
      return bridge.makeBoolValue(Number.isInteger(n) && n % 2 === 0);
    }

    case 'OddQ': {
      if (args.length !== 1) throw new WolframError('OddQ expects 1 integer argument.');
      const n = bridge.evaluateToNumber(args[0], env, 'OddQ');
      return bridge.makeBoolValue(Number.isInteger(n) && Math.abs(n % 2) === 1);
    }

    case 'Prime': {
      if (args.length !== 1) throw new WolframError('Prime expects 1 positive integer argument.');
      const k = bridge.evaluateToNumber(args[0], env, 'Prime');
      return bridge.makeExprValue(String(nthPrime(k)));
    }

    case 'FactorInteger': {
      if (args.length !== 1) throw new WolframError('FactorInteger expects 1 integer argument.');
      const n = bridge.evaluateToNumber(args[0], env, 'FactorInteger');
      const facs = factorInteger(n);
      return bridge.makeListValue(
        facs.map(([p, e]) =>
          bridge.makeListValue([bridge.makeExprValue(String(p)), bridge.makeExprValue(String(e))])
        )
      );
    }

    case 'GCD': {
      if (args.length < 1) throw new WolframError('GCD expects at least 1 integer argument.');
      let acc = Math.abs(Math.round(bridge.evaluateToNumber(args[0], env, 'GCD')));
      for (let i = 1; i < args.length; i++) {
        acc = gcdPair(acc, bridge.evaluateToNumber(args[i], env, 'GCD'));
      }
      return bridge.makeExprValue(String(acc));
    }

    case 'LCM': {
      if (args.length < 1) throw new WolframError('LCM expects at least 1 integer argument.');
      let acc = Math.abs(Math.round(bridge.evaluateToNumber(args[0], env, 'LCM')));
      for (let i = 1; i < args.length; i++) {
        const b = Math.abs(Math.round(bridge.evaluateToNumber(args[i], env, 'LCM')));
        const g = gcdPair(acc, b);
        acc = g === 0 ? 0 : (acc / g) * b;
      }
      return bridge.makeExprValue(String(acc));
    }

    case 'Mod': {
      if (args.length !== 2) throw new WolframError('Mod expects 2 arguments: Mod[m, n].');
      const m = bridge.evaluateToNumber(args[0], env, 'Mod dividend');
      const n = bridge.evaluateToNumber(args[1], env, 'Mod divisor');
      if (n === 0) throw new WolframError('Division by zero in Mod.');
      const r = ((m % n) + n) % n;
      return makeNumericValue(r, bridge);
    }

    case 'Quotient': {
      if (args.length !== 2) throw new WolframError('Quotient expects 2 arguments: Quotient[m, n].');
      const m = bridge.evaluateToNumber(args[0], env, 'Quotient dividend');
      const n = bridge.evaluateToNumber(args[1], env, 'Quotient divisor');
      if (n === 0) throw new WolframError('Division by zero in Quotient.');
      return bridge.makeExprValue(String(Math.floor(m / n)));
    }

    case 'Binomial': {
      if (args.length !== 2) throw new WolframError('Binomial expects 2 arguments: Binomial[n, k].');
      const n = bridge.evaluateToNumber(args[0], env, 'Binomial n');
      const k = bridge.evaluateToNumber(args[1], env, 'Binomial k');
      return makeNumericValue(binomialInt(n, k), bridge);
    }

    case 'Factorial': {
      if (args.length !== 1) throw new WolframError('Factorial expects 1 argument.');
      return bridge.evalAst({ type: 'Postfix', op: '!', arg: args[0] }, env);
    }

    case 'Factorial2': {
      if (args.length !== 1) throw new WolframError('Factorial2 expects 1 argument.');
      return bridge.evalAst({ type: 'Postfix', op: '!!', arg: args[0] }, env);
    }

    case 'Fibonacci': {
      if (args.length !== 1) throw new WolframError('Fibonacci expects 1 integer argument.');
      const n = bridge.evaluateToNumber(args[0], env, 'Fibonacci');
      return bridge.makeExprValue(fibonacciInt(n));
    }

    case 'Mean': {
      if (args.length !== 1) throw new WolframError('Mean expects 1 list argument.');
      const list = bridge.evalAst(args[0], env);
      if (list.kind !== 'list' || !list.items || list.items.length === 0) {
        throw new WolframError('Mean expects a non-empty List.');
      }
      const sumExpr = list.items.map((x) => `(${bridge.ensureScalarNerdamer(x, 'Mean')})`).join('+');
      return bridge.makeExprValue(nerdamer(`(${sumExpr})/${list.items.length}`).simplify().text());
    }

    case 'Median': {
      if (args.length !== 1) throw new WolframError('Median expects 1 list argument.');
      const nums = extractRealVector(bridge.evalAst(args[0], env), bridge, 'Median').sort((a, b) => a - b);
      if (nums.length === 0) throw new WolframError('Median expects a non-empty List.');
      const mid = Math.floor(nums.length / 2);
      const med = nums.length % 2 === 1 ? nums[mid] : (nums[mid - 1] + nums[mid]) / 2;
      return makeNumericValue(med, bridge);
    }

    case 'Variance':
    case 'StandardDeviation': {
      if (args.length !== 1) throw new WolframError(`${head} expects 1 list argument.`);
      const nums = extractRealVector(bridge.evalAst(args[0], env), bridge, head);
      if (nums.length < 2) throw new WolframError(`${head} requires at least 2 numeric values.`);
      const mean = nums.reduce((a, b) => a + b, 0) / nums.length;
      const sampleVar = nums.reduce((s, x) => s + (x - mean) ** 2, 0) / (nums.length - 1);
      return makeNumericValue(head === 'Variance' ? sampleVar : Math.sqrt(sampleVar), bridge);
    }

    case 'RandomReal': {
      let min = 0;
      let max = 1;
      let count: number | null = null;
      if (args.length >= 1) {
        const a0 = bridge.evalAst(args[0], env);
        if (a0.kind === 'list' && a0.items && a0.items.length === 2) {
          min = bridge.tryEvalRealNumber(a0.items[0]) ?? 0;
          max = bridge.tryEvalRealNumber(a0.items[1]) ?? 1;
        } else {
          const upper = bridge.tryEvalRealNumber(a0);
          if (upper !== null) max = upper;
        }
      }
      if (args.length === 2) {
        count = Math.max(0, Math.min(2000, Math.round(bridge.evaluateToNumber(args[1], env, 'RandomReal count'))));
      }
      const next = () => makeNumericValue(min + Math.random() * (max - min), bridge);
      return count === null ? next() : bridge.makeListValue(Array.from({ length: count }, next));
    }

    case 'RandomInteger': {
      let min = 0;
      let max = 1;
      let count: number | null = null;
      if (args.length >= 1) {
        const a0 = bridge.evalAst(args[0], env);
        if (a0.kind === 'list' && a0.items && a0.items.length === 2) {
          min = Math.round(bridge.tryEvalRealNumber(a0.items[0]) ?? 0);
          max = Math.round(bridge.tryEvalRealNumber(a0.items[1]) ?? 1);
        } else {
          const upper = bridge.tryEvalRealNumber(a0);
          if (upper !== null) max = Math.round(upper);
        }
      }
      if (args.length === 2) {
        count = Math.max(0, Math.min(2000, Math.round(bridge.evaluateToNumber(args[1], env, 'RandomInteger count'))));
      }
      const next = () => bridge.makeExprValue(String(Math.floor(Math.random() * (max - min + 1)) + min));
      return count === null ? next() : bridge.makeListValue(Array.from({ length: count }, next));
    }

    case 'Round':
    case 'Floor':
    case 'Ceiling': {
      if (args.length !== 1) throw new WolframError(`${head} expects 1 argument.`);
      const val = bridge.evalAst(args[0], env);
      const applyOp = (n: number) =>
        head === 'Round' ? Math.round(n) : head === 'Floor' ? Math.floor(n) : Math.ceil(n);
      if (val.kind === 'list' && val.items) {
        return bridge.makeListValue(
          val.items.map((item) => {
            const n = bridge.tryEvalRealNumber(item);
            if (n === null) throw new WolframError(`${head} expects real numbers.`);
            return bridge.makeExprValue(String(applyOp(n)));
          })
        );
      }
      const n = bridge.tryEvalRealNumber(val);
      if (n === null) throw new WolframError(`${head} expects a real number.`);
      return bridge.makeExprValue(String(applyOp(n)));
    }

    case 'Re':
    case 'Im':
    case 'Arg':
    case 'Conjugate': {
      if (args.length !== 1) throw new WolframError(`${head} expects 1 argument.`);
      const c = evalComplexScalar(bridge.evalAst(args[0], env), bridge, head);
      if (head === 'Re') return makeNumericValue(c.re, bridge);
      if (head === 'Im') return makeNumericValue(c.im, bridge);
      if (head === 'Arg') return makeNumericValue(Math.atan2(c.im, c.re), bridge);
      return complexToWolframValue(c.re, -c.im, bridge);
    }

    // =========================================================================
    // 7. VISUALIZATION
    // =========================================================================
    case 'ListPlot':
    case 'ListLinePlot': {
      if (args.length < 1) throw new WolframError(`${head} expects a data list.`);
      const dataVal = bridge.evalAst(args[0], env);
      if (dataVal.kind !== 'list' || !dataVal.items) {
        throw new WolframError(`${head} expects a List of values or {x, y} points.`);
      }
      const mode: 'markers' | 'lines+markers' = head === 'ListPlot' ? 'markers' : 'lines+markers';
      const curves: Plot2DCurve[] = [];

      const parseSeries = (items: WolframValue[], label: string): Plot2DCurve => {
        const isPairs = items.length > 0 && items.every((el) => el.kind === 'list' && el.items?.length === 2);
        if (isPairs) {
          const x: number[] = [];
          const y: (number | null)[] = [];
          for (const pair of items) {
            const xv = bridge.tryEvalRealNumber(pair.items![0]);
            const yv = bridge.tryEvalRealNumber(pair.items![1]);
            if (xv !== null) {
              x.push(xv);
              y.push(yv);
            }
          }
          return { label, x, y, mode };
        }
        const x = items.map((_, i) => i + 1);
        const y = items.map((el) => bridge.tryEvalRealNumber(el));
        return { label, x, y, mode };
      };

      const isMultiSeries =
        dataVal.items.length > 0 &&
        dataVal.items.every((el) => el.kind === 'list' && el.items) &&
        !(
          dataVal.items.every((el) => el.items?.length === 2) &&
          dataVal.items.every(
            (el) =>
              el.items![0].kind !== 'list' && el.items![1].kind !== 'list'
          )
        );

      if (isMultiSeries) {
        dataVal.items.forEach((series, idx) => {
          curves.push(parseSeries(series.items!, `Series ${idx + 1}`));
        });
      } else {
        curves.push(parseSeries(dataVal.items, 'Data'));
      }

      return bridge.makePlotValue(
        { kind: 'plot2d', curves, xVar: 'x' },
        `${head}[...]`
      );
    }

    case 'PolarPlot': {
      if (args.length !== 2) {
        throw new WolframError('PolarPlot expects 2 arguments: PolarPlot[r, {t, tmin, tmax}].');
      }
      const range = bridge.parseRangeSpec(args[1], env, 'PolarPlot');
      const localEnv = bridge.createUnboundEnv(env, [range.varName]);
      const exprNodes = args[0].type === 'List' ? args[0].elements : [args[0]];
      const specs = exprNodes.map((n) => ({
        label: bridge.astToWolframString(n),
        rNerdExpr: bridge.ensureScalarNerdamer(bridge.evalAst(n, localEnv), 'PolarPlot'),
      }));
      const payload = samplePolar2D(specs, range.varName, range.min, range.max);
      return bridge.makePlotValue(payload, `PolarPlot[${bridge.astToWolframString(args[0])}]`);
    }

    case 'DensityPlot': {
      if (args.length !== 3) {
        throw new WolframError('DensityPlot expects 3 arguments: DensityPlot[f, {x, xmin, xmax}, {y, ymin, ymax}].');
      }
      const xRange = bridge.parseRangeSpec(args[1], env, 'DensityPlot');
      const yRange = bridge.parseRangeSpec(args[2], env, 'DensityPlot');
      const localEnv = bridge.createUnboundEnv(env, [xRange.varName, yRange.varName]);
      const exprStr = bridge.ensureScalarNerdamer(bridge.evalAst(args[0], localEnv), 'DensityPlot');
      const payload = sampleSurfaceGrid(
        'density',
        bridge.astToWolframString(args[0]),
        exprStr,
        xRange.varName,
        xRange.min,
        xRange.max,
        yRange.varName,
        yRange.min,
        yRange.max
      );
      return bridge.makePlotValue(payload, `DensityPlot[${bridge.astToWolframString(args[0])}]`);
    }

    case 'VectorPlot': {
      if (args.length !== 3) {
        throw new WolframError('VectorPlot expects 3 arguments: VectorPlot[{vx, vy}, {x, xmin, xmax}, {y, ymin, ymax}].');
      }
      if (args[0].type !== 'List' || args[0].elements.length !== 2) {
        throw new WolframError('VectorPlot first argument must be a 2D vector field {vx, vy}.');
      }
      const xRange = bridge.parseRangeSpec(args[1], env, 'VectorPlot');
      const yRange = bridge.parseRangeSpec(args[2], env, 'VectorPlot');
      const localEnv = bridge.createUnboundEnv(env, [xRange.varName, yRange.varName]);
      const vxStr = bridge.ensureScalarNerdamer(bridge.evalAst(args[0].elements[0], localEnv), 'VectorPlot');
      const vyStr = bridge.ensureScalarNerdamer(bridge.evalAst(args[0].elements[1], localEnv), 'VectorPlot');
      const payload = sampleVectorField(
        bridge.astToWolframString(args[0]),
        vxStr,
        vyStr,
        xRange.varName,
        xRange.min,
        xRange.max,
        yRange.varName,
        yRange.min,
        yRange.max
      );
      return bridge.makePlotValue(payload, `VectorPlot[${bridge.astToWolframString(args[0])}]`);
    }

    case 'Histogram': {
      if (args.length < 1 || args.length > 2) {
        throw new WolframError('Histogram expects Histogram[data] or Histogram[data, bins].');
      }
      const values = extractRealVector(bridge.evalAst(args[0], env), bridge, 'Histogram');
      const bins =
        args.length === 2
          ? Math.max(2, Math.round(bridge.evaluateToNumber(args[1], env, 'Histogram bins')))
          : undefined;
      return bridge.makePlotValue(
        { kind: 'histogram', label: 'Histogram', values, bins },
        'Histogram[...]'
      );
    }

    case 'BarChart': {
      if (args.length < 1) throw new WolframError('BarChart expects a numeric data list.');
      const values = extractRealVector(bridge.evalAst(args[0], env), bridge, 'BarChart');
      const labels = values.map((_, i) => String(i + 1));
      return bridge.makePlotValue(
        { kind: 'barchart', label: 'BarChart', labels, values },
        'BarChart[...]'
      );
    }

    case 'Show': {
      if (args.length < 1) throw new WolframError('Show expects one or more Plot objects.');
      const plots: PlotPayload[] = [];
      const collectPlots = (v: WolframValue) => {
        if (v.kind === 'plot' && v.plotData) plots.push(v.plotData);
        else if (v.kind === 'list' && v.items) v.items.forEach(collectPlots);
      };
      for (const a of args) collectPlots(bridge.evalAst(a, env));
      if (plots.length === 0) throw new WolframError('Show requires at least one graphics or plot argument.');
      if (plots.length === 1) return bridge.makePlotValue(plots[0], 'Show[...]');

      // Merge 2D plots & parametric plots into one combined 2D overlay
      const combinedCurves: Plot2DCurve[] = [];
      let xVar = 'x';
      for (const p of plots) {
        if (p.kind === 'plot2d') {
          xVar = p.xVar;
          combinedCurves.push(...p.curves);
        } else if (p.kind === 'parametric2d') {
          for (const c of p.curves) {
            const xs: number[] = [];
            const ys: (number | null)[] = [];
            for (let i = 0; i < c.x.length; i++) {
              if (c.x[i] !== null) {
                xs.push(c.x[i]!);
                ys.push(c.y[i]);
              }
            }
            combinedCurves.push({ label: c.label, x: xs, y: ys, mode: 'lines' });
          }
        }
      }
      if (combinedCurves.length > 0) {
        return bridge.makePlotValue({ kind: 'plot2d', curves: combinedCurves, xVar }, 'Show[...]');
      }
      return bridge.makePlotValue(plots[0], 'Show[...]');
    }

    case 'Graphics': {
      if (args.length < 1) throw new WolframError('Graphics expects geometric primitives.');
      const primitives: GraphicsPrimitive[] = [];
      let currentColor = '#facc15';
      const COLOR_MAP: Record<string, string> = {
        Red: '#f87171',
        Blue: '#38bdf8',
        Green: '#34d399',
        Yellow: '#facc15',
        Orange: '#fb923c',
        Purple: '#c084fc',
        White: '#f0f6fc',
        Cyan: '#22d3ee',
      };

      const parsePrim = (node: AstNode): void => {
        if (node.type === 'List') {
          node.elements.forEach(parsePrim);
          return;
        }
        if (node.type === 'Ident' && COLOR_MAP[node.name]) {
          currentColor = COLOR_MAP[node.name];
          return;
        }
        if (node.type !== 'Call') return;
        const h = node.head;
        if (h === 'Circle' || h === 'Disk') {
          let x = 0;
          let y = 0;
          let r = 1;
          if (node.args[0]) {
            const pt = extractRealVector(bridge.evalAst(node.args[0], env), bridge, h);
            x = pt[0] ?? 0;
            y = pt[1] ?? 0;
          }
          if (node.args[1]) {
            r = bridge.evaluateToNumber(node.args[1], env, `${h} radius`);
          }
          primitives.push({ kind: h === 'Circle' ? 'circle' : 'disk', x, y, r, color: currentColor });
        } else if (h === 'Line' || h === 'Polygon' || h === 'Point') {
          if (!node.args[0]) return;
          const v = bridge.evalAst(node.args[0], env);
          if (v.kind === 'list' && v.items) {
            const isSinglePt = v.items.length === 2 && v.items[0].kind !== 'list';
            const pts: Array<[number, number]> = isSinglePt
              ? [[bridge.tryEvalRealNumber(v.items[0]) ?? 0, bridge.tryEvalRealNumber(v.items[1]) ?? 0]]
              : v.items
                  .filter((p) => p.kind === 'list' && p.items && p.items.length >= 2)
                  .map((p) => [
                    bridge.tryEvalRealNumber(p.items![0]) ?? 0,
                    bridge.tryEvalRealNumber(p.items![1]) ?? 0,
                  ]);
            primitives.push({
              kind: h === 'Line' ? 'line' : h === 'Polygon' ? 'polygon' : 'point',
              points: pts,
              color: currentColor,
            });
          }
        } else if (h === 'Rectangle') {
          const p1 = node.args[0]
            ? extractRealVector(bridge.evalAst(node.args[0], env), bridge, 'Rectangle')
            : [0, 0];
          const p2 = node.args[1]
            ? extractRealVector(bridge.evalAst(node.args[1], env), bridge, 'Rectangle')
            : [p1[0] + 1, p1[1] + 1];
          primitives.push({
            kind: 'rectangle',
            x1: p1[0],
            y1: p1[1],
            x2: p2[0],
            y2: p2[1],
            color: currentColor,
          });
        }
      };

      parsePrim(args[0]);
      return bridge.makePlotValue(buildGraphicsPayload(primitives), 'Graphics[...]');
    }

    case 'Piecewise': {
      if (args.length < 1 || args[0].type !== 'List') {
        throw new WolframError('Piecewise expects syntax: Piecewise[{{val1, cond1}, {val2, cond2}}, default].');
      }
      const rows: Array<{ val: WolframValue; cond: WolframValue }> = [];
      let allDecidedFalse = true;
      for (const branchNode of args[0].elements) {
        if (branchNode.type !== 'List' || branchNode.elements.length < 2) continue;
        const condVal = bridge.evalAst(branchNode.elements[1], env);
        const condBool = bridge.tryEvalBoolean(condVal);
        if (condBool === true) {
          return bridge.evalAst(branchNode.elements[0], env);
        }
        if (condBool !== false) {
          allDecidedFalse = false;
        }
        const val = bridge.evalAst(branchNode.elements[0], env);
        rows.push({ val, cond: condVal });
      }
      const defaultVal = args[1] ? bridge.evalAst(args[1], env) : null;
      if (allDecidedFalse && rows.length > 0) {
        return defaultVal ?? bridge.makeExprValue('0');
      }
      const caseLines = rows.map(
        (r) => `${r.val.latex} & \\text{if } ${r.cond.latex}`
      );
      if (defaultVal) {
        caseLines.push(`${defaultVal.latex} & \\text{otherwise}`);
      }
      const wfBranches = rows
        .map((r) => `{${r.val.wolfram}, ${r.cond.wolfram}}`)
        .join(', ');
      return {
        kind: 'expr',
        wolfram: defaultVal
          ? `Piecewise[{${wfBranches}}, ${defaultVal.wolfram}]`
          : `Piecewise[{${wfBranches}}]`,
        latex: `\\begin{cases} ${caseLines.join(' \\\\ ')} \\end{cases}`,
      };
    }

    case 'EvaluateAt': {
      if (args.length < 2 || args[1].type !== 'List' || args[1].elements.length < 2) {
        throw new WolframError('EvaluateAt expects syntax: EvaluateAt[expr, {a, b}].');
      }
      const loVal = bridge.evalAst(args[1].elements[0], env);
      const hiVal = bridge.evalAst(args[1].elements[1], env);
      const exprVal = bridge.evalAst(args[0], env);

      // Collect free variable identifiers in args[0]
      const CONST_SET = new Set(['Pi', 'E', 'I', 'Infinity', 'Degree', 'GoldenRatio', 'EulerGamma', 'Catalan', 'True', 'False']);
      const freeVars = new Set<string>();
      const walkIdents = (n: AstNode): void => {
        if (n.type === 'Ident') {
          if (!CONST_SET.has(n.name) && !env.variables.has(n.name)) freeVars.add(n.name);
        } else if (n.type === 'Unary' || n.type === 'Postfix' || n.type === 'Norm') {
          walkIdents(n.arg);
        } else if (n.type === 'Binary') {
          walkIdents(n.left);
          walkIdents(n.right);
        } else if (n.type === 'Call') {
          n.args.forEach(walkIdents);
        } else if (n.type === 'List') {
          n.elements.forEach(walkIdents);
        }
      };
      walkIdents(args[0]);

      if (freeVars.size === 1) {
        const [varName] = Array.from(freeVars);
        try {
          const exprNerd = bridge.ensureScalarNerdamer(exprVal, 'EvaluateAt');
          const loNerd = bridge.ensureScalarNerdamer(loVal, 'EvaluateAt lower bound');
          const hiNerd = bridge.ensureScalarNerdamer(hiVal, 'EvaluateAt upper bound');
          const vKey = bridge.toNerdamerIdentifier(varName);
          const hiSub = nerdamer(exprNerd).subst(vKey, hiNerd).text();
          const loSub = nerdamer(exprNerd).subst(vKey, loNerd).text();
          const diff = nerdamer(`(${hiSub}) - (${loSub})`).simplify().text();
          return bridge.makeExprValue(diff);
        } catch {
          // Fall back to clean symbolic evaluation bar rendering
        }
      }
      return {
        kind: 'expr',
        wolfram: `EvaluateAt[${exprVal.wolfram}, {${loVal.wolfram}, ${hiVal.wolfram}}]`,
        latex: `\\left. ${exprVal.latex} \\right|_{${loVal.latex}}^{${hiVal.latex}}`,
      };
    }

    default:
      return null;
  }
}
