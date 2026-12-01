import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveEscAlias,
  resolveActiveEscSequence,
  findEscAliasSuggestions,
  applyEditorMathShortcut,
  applyMatrixShortcut,
  ESC_MARKER,
} from './escAliases';
import { WolframKernel } from './kernel';
import { parseWolfram } from './wolframTranspiler';
import {
  parseNotebookJson,
  serializeNotebookToJson,
} from './notebookSerializer';

test('pre-loaded startup cell 1: SetDelayed + compound expression + derivative', () => {
  const kernel = new WolframKernel();
  const res = kernel.evaluateCell('f[x_] := x^3 - 3 x; D[f[x], x]');
  assert.equal(res.error, null);
  assert.equal(res.suppressed, false);
  assert.equal(res.executionNumber, 1);
  assert.ok(res.value);
  assert.equal(res.value.nerdamer, '3*x^2-3');
  assert.match(res.value.latex, /3\s*x\^\{2\}\s*-\s*3/);
});

test('pre-loaded startup cell 2: exact definite integral of Sin[x]^2 from 0 to Pi', () => {
  const kernel = new WolframKernel();
  const res = kernel.evaluateCell('Integrate[Sin[x]^2, {x, 0, Pi}]');
  assert.equal(res.error, null);
  assert.equal(res.suppressed, false);
  assert.ok(res.value);
  assert.match(res.value.latex, /\\frac\{\\pi\}\{2\}|\\frac\{1\}\{2\}\s*\\pi/);
});

test('implicit multiplication: 2 x, a Sin[w x], (x + 1)(x - 1)', () => {
  const kernel = new WolframKernel();
  const r1 = kernel.evaluateCell('Expand[(x + 1)(x - 1)]');
  assert.equal(r1.error, null);
  assert.equal(r1.value?.nerdamer, 'x^2-1');

  const r2 = kernel.evaluateCell('D[a Sin[w x], x]');
  assert.equal(r2.error, null);
  assert.ok(r2.value?.nerdamer?.includes('cos(w*x)'));
  assert.ok(r2.value?.nerdamer?.includes('a'));
  assert.ok(r2.value?.nerdamer?.includes('w'));

  const r3 = kernel.evaluateCell('2 x + 3 x');
  assert.equal(r3.error, null);
  assert.equal(r3.value?.nerdamer, '5*x');
});

test('strict capitalization and square brackets enforcement', () => {
  const kernel = new WolframKernel();

  const lowerFn = kernel.evaluateCell('sin[x]');
  assert.ok(lowerFn.error);
  assert.match(lowerFn.error, /Sin\[\.\.\.\]/);

  const parenFn = kernel.evaluateCell('Sin(x)');
  assert.ok(parenFn.error);
  assert.match(parenFn.error, /square brackets/i);

  const lowerCmd = kernel.evaluateCell('integrate[x^2, x]');
  assert.ok(lowerCmd.error);
  assert.match(lowerCmd.error, /Integrate\[\.\.\.\]/);
});

test('built-in math functions and constants: Pi, E, I, Infinity, Exp, Log, Sqrt, Abs, ArcTrig', () => {
  const kernel = new WolframKernel();

  const euler = kernel.evaluateCell('FullSimplify[E^(I Pi) + 1]');
  assert.equal(euler.error, null);
  assert.equal(euler.value?.nerdamer, '0');

  const trig = kernel.evaluateCell('Simplify[Sin[x]^2 + Cos[x]^2]');
  assert.equal(trig.error, null);
  assert.equal(trig.value?.nerdamer, '1');

  const absVal = kernel.evaluateCell('Abs[-7] + Sqrt[16]');
  assert.equal(absVal.error, null);
  assert.equal(absVal.value?.nerdamer, '11');

  const logDiff = kernel.evaluateCell('D[Log[x], x]');
  assert.equal(logDiff.error, null);
  assert.match(logDiff.value?.nerdamer ?? '', /x\^-1|1\/x/);

  const atanDiff = kernel.evaluateCell('D[ArcTan[x], x]');
  assert.equal(atanDiff.error, null);
  assert.ok(atanDiff.value?.nerdamer);

  const asinDiff = kernel.evaluateCell('D[ArcSin[x], x]');
  assert.equal(asinDiff.error, null);
  assert.ok(asinDiff.value?.nerdamer);

  const acosDiff = kernel.evaluateCell('D[ArcCos[x], x]');
  assert.equal(acosDiff.error, null);
  assert.ok(acosDiff.value?.nerdamer);

  const expDiff = kernel.evaluateCell('D[Exp[2 x], x]');
  assert.equal(expDiff.error, null);
  assert.ok(expDiff.value?.nerdamer?.includes('e^(2*x)'));
});

test('Set (=), SetDelayed (:=), semicolon suppression, and % reference', () => {
  const kernel = new WolframKernel();

  const s1 = kernel.evaluateCell('a = 5;');
  assert.equal(s1.error, null);
  assert.equal(s1.suppressed, true);
  assert.equal(s1.value, null);

  const s2 = kernel.evaluateCell('a^2 + 1');
  assert.equal(s2.error, null);
  assert.equal(s2.value?.nerdamer, '26');

  const s3 = kernel.evaluateCell('% + 4');
  assert.equal(s3.error, null);
  assert.equal(s3.value?.nerdamer, '30');

  const s4 = kernel.evaluateCell('g[x_] := x^2 + 3 x');
  assert.equal(s4.error, null);
  assert.equal(s4.suppressed, true);

  const s5 = kernel.evaluateCell('g[4]');
  assert.equal(s5.error, null);
  assert.equal(s5.value?.nerdamer, '28');

  // Restart kernel clears saved variables and functions
  kernel.reset();
  const s6 = kernel.evaluateCell('a');
  assert.equal(s6.error, null);
  assert.equal(s6.executionNumber, 1);
  assert.equal(s6.value?.nerdamer, 'a');
});

test('Rule (->) and ReplaceAll (/.)', () => {
  const kernel = new WolframKernel();
  const r1 = kernel.evaluateCell('x^2 + 2 x /. x -> 3');
  assert.equal(r1.error, null);
  assert.equal(r1.value?.nerdamer, '15');

  const r2 = kernel.evaluateCell('x + 2 y /. {x -> 4, y -> 5}');
  assert.equal(r2.error, null);
  assert.equal(r2.value?.nerdamer, '14');
});

test('higher-order D, indefinite Integrate, Limit, Series', () => {
  const kernel = new WolframKernel();

  const d2 = kernel.evaluateCell('D[x^4, {x, 2}]');
  assert.equal(d2.error, null);
  assert.equal(d2.value?.nerdamer, '12*x^2');

  const indef = kernel.evaluateCell('Integrate[3 x^2, x]');
  assert.equal(indef.error, null);
  assert.equal(indef.value?.nerdamer, 'x^3');

  const lim1 = kernel.evaluateCell('Limit[Sin[x]/x, x -> 0]');
  assert.equal(lim1.error, null);
  assert.equal(lim1.value?.nerdamer, '1');

  const limInf = kernel.evaluateCell('Limit[(2 x^2 + 1)/(x^2 + 3), x -> Infinity]');
  assert.equal(limInf.error, null);
  assert.equal(limInf.value?.nerdamer, '2');

  const ser = kernel.evaluateCell('Series[Exp[x], {x, 0, 3}]');
  assert.equal(ser.error, null);
  assert.ok(ser.value?.latex.includes('O\\left(x^{4}\\right)'));
  assert.ok(ser.value?.nerdamer?.includes('x^3'));
});

test('Factor, Expand, Solve, NSolve, N, and Table', () => {
  const kernel = new WolframKernel();

  const fac = kernel.evaluateCell('Factor[x^2 - 9]');
  assert.equal(fac.error, null);
  assert.ok(fac.value?.wolfram.includes('3'));

  const sol = kernel.evaluateCell('Solve[x^2 - 5 x + 6 == 0, x]');
  assert.equal(sol.error, null);
  assert.equal(sol.value?.wolfram, '{{x -> 2}, {x -> 3}}');

  const nsol = kernel.evaluateCell('NSolve[x^3 - 2 x - 5 == 0, x]');
  assert.equal(nsol.error, null);
  assert.ok(nsol.value?.wolfram.includes('2.09455'));

  const n1 = kernel.evaluateCell('N[Pi]');
  assert.equal(n1.error, null);
  assert.equal(n1.value?.wolfram, '3.14159');

  const n2 = kernel.evaluateCell('N[Pi, 15]');
  assert.equal(n2.error, null);
  assert.equal(n2.value?.wolfram, '3.14159265358979');

  // Table with loop variable 'i' (must not collide with imaginary I!)
  const t1 = kernel.evaluateCell('Table[i^2, {i, 1, 5}]');
  assert.equal(t1.error, null);
  assert.equal(t1.value?.wolfram, '{1, 4, 9, 16, 25}');

  const t2 = kernel.evaluateCell('Table[2 k, {k, 0, 6, 2}]');
  assert.equal(t2.error, null);
  assert.equal(t2.value?.wolfram, '{0, 4, 8, 12}');
});

test('parser handles comments and nested brackets cleanly', () => {
  const parsed = parseWolfram('(* comment *) D[Sin[2 x], x]');
  assert.equal(parsed.statements.length, 1);
  assert.equal(parsed.suppressed, false);
});

test('Plot single-curve and multi-curve sampling', () => {
  const kernel = new WolframKernel();

  const single = kernel.evaluateCell('Plot[Sin[x], {x, 0, Pi}]');
  assert.equal(single.error, null);
  assert.equal(single.value?.kind, 'plot');
  assert.equal(single.value?.plotData?.kind, 'plot2d');
  if (single.value?.plotData?.kind === 'plot2d') {
    assert.equal(single.value.plotData.curves.length, 1);
    assert.equal(single.value.plotData.curves[0].x.length, 400);
    // At x = Pi/2 (midpoint), Sin[x] should be ~1
    const midIdx = Math.floor(single.value.plotData.curves[0].y.length / 2);
    const midY = single.value.plotData.curves[0].y[midIdx];
    assert.ok(midY !== null && Math.abs(midY - 1) < 1e-3);
  }

  const multi = kernel.evaluateCell('Plot[{Sin[x], Cos[x]}, {x, -Pi, Pi}]');
  assert.equal(multi.error, null);
  assert.equal(multi.value?.plotData?.kind, 'plot2d');
  if (multi.value?.plotData?.kind === 'plot2d') {
    assert.equal(multi.value.plotData.curves.length, 2);
    assert.equal(multi.value.plotData.curves[0].label, 'Sin[x]');
    assert.equal(multi.value.plotData.curves[1].label, 'Cos[x]');
  }
});

test('ParametricPlot, Plot3D, and ContourPlot sampling', () => {
  const kernel = new WolframKernel();

  const param = kernel.evaluateCell('ParametricPlot[{Cos[t], Sin[t]}, {t, 0, 2 Pi}]');
  assert.equal(param.error, null);
  assert.equal(param.value?.plotData?.kind, 'parametric2d');
  if (param.value?.plotData?.kind === 'parametric2d') {
    assert.equal(param.value.plotData.curves.length, 1);
    const x0 = param.value.plotData.curves[0].x[0];
    const y0 = param.value.plotData.curves[0].y[0];
    assert.ok(x0 !== null && Math.abs(x0 - 1) < 1e-6);
    assert.ok(y0 !== null && Math.abs(y0) < 1e-6);
  }

  const p3d = kernel.evaluateCell('Plot3D[Sin[Sqrt[x^2 + y^2]], {x, -5, 5}, {y, -5, 5}]');
  assert.equal(p3d.error, null);
  assert.equal(p3d.value?.plotData?.kind, 'plot3d');
  if (p3d.value?.plotData?.kind === 'plot3d') {
    assert.equal(p3d.value.plotData.x.length, 48);
    assert.equal(p3d.value.plotData.y.length, 48);
    assert.equal(p3d.value.plotData.z.length, 48);
  }

  const contour = kernel.evaluateCell('ContourPlot[x^2 + y^2, {x, -2, 2}, {y, -2, 2}]');
  assert.equal(contour.error, null);
  assert.equal(contour.value?.plotData?.kind, 'contour');
  if (contour.value?.plotData?.kind === 'contour') {
    assert.equal(contour.value.plotData.z.length, 64);
    assert.equal(contour.value.plotData.z[0][0], 8);
  }
});

test('Manipulate parses controls and dynamically updates plot & symbolic outputs', () => {
  const kernel = new WolframKernel();

  const mPlot = kernel.evaluateCell(
    'Manipulate[Plot[A Exp[-0.2 x] Sin[w x + phi], {x, 0, 15}], {A, 1, 5}, {w, 1, 6}, {phi, 0, 2 Pi}]'
  );
  assert.equal(mPlot.error, null);
  assert.equal(mPlot.value?.kind, 'manipulate');
  const md = mPlot.value?.manipulateData;
  assert.ok(md);
  assert.equal(md.controls.length, 3);
  assert.equal(md.controls[0].name, 'A');
  assert.equal(md.controls[1].name, 'w');
  assert.equal(md.controls[2].name, 'phi');
  assert.ok(Math.abs(md.controls[2].max - 2 * Math.PI) < 1e-6);

  // Dynamically re-evaluate with A = 4, w = 2, phi = Pi/2 -> at x = 0, y = 4 * 1 * sin(Pi/2) = 4
  const updated = md.evaluateWithParams({ A: 4, w: 2, phi: Math.PI / 2 });
  assert.equal(updated.kind, 'plot');
  assert.equal(updated.plotData?.kind, 'plot2d');
  if (updated.plotData?.kind === 'plot2d') {
    const yAtZero = updated.plotData.curves[0].y[0];
    assert.ok(yAtZero !== null && Math.abs(yAtZero - 4) < 1e-4);
  }

  // Manipulate wrapping symbolic expression with discrete step
  const mExpr = kernel.evaluateCell('Manipulate[Expand[(x + a)^2], {a, 1, 5, 1}]');
  assert.equal(mExpr.error, null);
  assert.equal(mExpr.value?.kind, 'manipulate');
  const exprAt3 = mExpr.value?.manipulateData?.evaluateWithParams({ a: 3 });
  assert.equal(exprAt3?.nerdamer, 'x^2+6*x+9');

  // Strict capitalization check for plot / manipulate
  const lowerPlot = kernel.evaluateCell('plot[Sin[x], {x, 0, Pi}]');
  assert.ok(lowerPlot.error);
  assert.match(lowerPlot.error, /Plot\[\.\.\.\]/);
});

test('Esc alias engine covers full Mathematica alias table and live replacement', () => {
  assert.equal(resolveEscAlias('p')?.insert, 'π');
  assert.equal(resolveEscAlias('ee')?.insert, 'ⅇ');
  assert.equal(resolveEscAlias('ii')?.insert, 'ⅈ');
  assert.equal(resolveEscAlias('inf')?.insert, '∞');
  assert.equal(resolveEscAlias('deg')?.insert, '°');
  assert.equal(resolveEscAlias('!=')?.insert, '≠');
  assert.equal(resolveEscAlias('<=')?.insert, '≤');
  assert.equal(resolveEscAlias('>=')?.insert, '≥');
  assert.equal(resolveEscAlias('->')?.insert, '→');
  assert.equal(resolveEscAlias(':>')?.insert, ':→');
  assert.equal(resolveEscAlias('&&')?.insert, '∧');
  assert.equal(resolveEscAlias('||')?.insert, '∨');
  assert.equal(resolveEscAlias('!')?.insert, '¬');
  assert.equal(resolveEscAlias('a')?.insert, 'α');
  assert.equal(resolveEscAlias('th')?.insert, 'θ');
  assert.equal(resolveEscAlias('w')?.insert, 'ω');
  assert.equal(resolveEscAlias('Th')?.insert, 'Θ');
  assert.equal(resolveEscAlias('W')?.insert, 'Ω');
  assert.equal(resolveEscAlias('cross')?.insert, '×');
  assert.equal(resolveEscAlias('tr')?.insert, 'ᵀ');
  assert.equal(resolveEscAlias('ct')?.insert, '†');
  assert.equal(resolveEscAlias('dg')?.insert, '†');
  assert.equal(resolveEscAlias('hb')?.insert, 'ℏ');
  assert.equal(resolveEscAlias('el')?.insert, '∈');
  assert.equal(resolveEscAlias('dsR')?.insert, 'ℝ');
  assert.equal(resolveEscAlias('dsC')?.insert, 'ℂ');
  assert.equal(resolveEscAlias('dsZ')?.insert, 'ℤ');
  assert.equal(resolveEscAlias('dsQ')?.insert, 'ℚ');

  const suggestions = findEscAliasSuggestions('ds', 6);
  assert.ok(suggestions.some((s) => s.alias === 'dsR' && s.insert === 'ℝ'));

  const text = `Sin[${ESC_MARKER}p]`;
  const markerIdx = text.indexOf(ESC_MARKER);
  const resolved = resolveActiveEscSequence(text, markerIdx, text.length - 1);
  assert.equal(resolved.replaced, true);
  assert.equal(resolved.code, 'Sin[π]');
  assert.equal(resolved.cursor, 5);
});

test('2D math and matrix keyboard shortcuts transform text accurately', () => {
  const frac = applyEditorMathShortcut('x + 1', 0, 5, 'fraction');
  assert.equal(frac.code, '(x + 1)/()');

  const pow = applyEditorMathShortcut('x', 1, 1, 'power');
  assert.equal(pow.code, 'x^()');
  assert.equal(pow.cursor, 3);

  const sub = applyEditorMathShortcut('x', 1, 1, 'subscript');
  assert.equal(sub.code, 'x_');

  const sq = applyEditorMathShortcut('x^2 + 1', 0, 7, 'sqrt');
  assert.equal(sq.code, 'Sqrt[x^2 + 1]');

  // Add column inside a matrix literal {{1, 2}}
  const colRes = applyMatrixShortcut('{{1, 2}}', 6, 'column');
  assert.ok(colRes);
  assert.equal(colRes.code, '{{1, 2, }}');

  // Add row inside a matrix literal {{1, 2}}
  const rowRes = applyMatrixShortcut('{{1, 2}}', 6, 'row');
  assert.ok(rowRes);
  assert.equal(rowRes.code, '{{1, 2}, {, }}');

  // Outside a matrix returns null so Ctrl+Enter falls through to Evaluate
  assert.equal(applyMatrixShortcut('Sin[x]', 3, 'row'), null);
});

test('Unicode normalization, math constants, logic, and comparison operators', () => {
  const kernel = new WolframKernel();

  const degSin = kernel.evaluateCell('Sin[90°]');
  assert.equal(degSin.error, null);
  assert.equal(degSin.value?.nerdamer, '1');

  const eulerUni = kernel.evaluateCell('ⅇ^(ⅈ π) + 1 // FullSimplify');
  assert.equal(eulerUni.error, null);
  assert.equal(eulerUni.value?.nerdamer, '0');

  const phiNum = kernel.evaluateCell('N[GoldenRatio]');
  assert.equal(phiNum.error, null);
  assert.ok(phiNum.value?.wolfram.startsWith('1.6180'));

  const egNum = kernel.evaluateCell('N[EulerGamma]');
  assert.equal(egNum.error, null);
  assert.ok(egNum.value?.wolfram.startsWith('0.5772'));

  const catNum = kernel.evaluateCell('N[Catalan]');
  assert.equal(catNum.error, null);
  assert.ok(catNum.value?.wolfram.startsWith('0.9159'));

  const cmpLogic = kernel.evaluateCell('2 ≠ 3 ∧ 4 ≤ 5');
  assert.equal(cmpLogic.error, null);
  assert.equal(cmpLogic.value?.wolfram, 'True');

  const notFalse = kernel.evaluateCell('¬False');
  assert.equal(notFalse.error, null);
  assert.equal(notFalse.value?.wolfram, 'True');
});

test('Greek letters and physics symbols work in symbolic calculus, Solve, and Plot', () => {
  const kernel = new WolframKernel();

  const intTheta = kernel.evaluateCell('Integrate[Sin[θ]^2, {θ, 0, π}]');
  assert.equal(intTheta.error, null);
  assert.match(intTheta.value?.latex ?? '', /\\frac\{\\pi\}\{2\}|\\frac\{1\}\{2\}\s*\\pi/);

  const quantumD = kernel.evaluateCell('D[ℏ ω^2 / 2, ω]');
  assert.equal(quantumD.error, null);
  assert.ok(quantumD.value?.latex.includes('\\hbar'), `Expected \\hbar in ${quantumD.value?.latex}`);
  assert.ok(quantumD.value?.latex.includes('\\omega'), `Expected \\omega in ${quantumD.value?.latex}`);

  const solveGreek = kernel.evaluateCell('Solve[α x + β == 0, x]');
  assert.equal(solveGreek.error, null);
  assert.ok(solveGreek.value?.latex.includes('\\alpha'));
  assert.ok(solveGreek.value?.latex.includes('\\beta'));

  const plotTheta = kernel.evaluateCell('Plot[Sin[θ], {θ, 0, π}]');
  assert.equal(plotTheta.error, null);
  assert.equal(plotTheta.value?.kind, 'plot');
  assert.equal(plotTheta.value?.plotData?.kind, 'plot2d');
});

test('Factorials, compound assignments, Unset, RuleDelayed, and ReplaceRepeated', () => {
  const kernel = new WolframKernel();

  assert.equal(kernel.evaluateCell('5!').value?.wolfram, '120');
  assert.equal(kernel.evaluateCell('5!!').value?.wolfram, '15');
  assert.equal(kernel.evaluateCell('6!!').value?.wolfram, '48');

  const mut = kernel.evaluateCell('a = 5; a += 3; a *= 2; a++');
  assert.equal(mut.error, null);
  assert.equal(mut.value?.wolfram, '16');
  assert.equal(kernel.evaluateCell('a').value?.wolfram, '17');

  const unset = kernel.evaluateCell('a =.; a');
  assert.equal(unset.error, null);
  assert.equal(unset.value?.wolfram, 'a');

  const delayed = kernel.evaluateCell('x /. x :> 4');
  assert.equal(delayed.error, null);
  assert.equal(delayed.value?.wolfram, '4');

  const rep = kernel.evaluateCell('x //. {x -> y, y -> 7}');
  assert.equal(rep.error, null);
  assert.equal(rep.value?.wolfram, '7');
});

test('List Part indexing ([[...]]) and Span slicing (;;)', () => {
  const kernel = new WolframKernel();

  assert.equal(kernel.evaluateCell('{10, 20, 30, 40}[[2]]').value?.wolfram, '20');
  assert.equal(kernel.evaluateCell('{10, 20, 30, 40}[[-1]]').value?.wolfram, '40');
  assert.equal(kernel.evaluateCell('{10, 20, 30, 40}[[2 ;; 4]]').value?.wolfram, '{20, 30, 40}');
  assert.equal(kernel.evaluateCell('{{1, 2}, {3, 4}}[[2, 1]]').value?.wolfram, '3');
});

test('Functional shorthands (@, //, /@, @@, @@@, @*, #, &) and derivative prime notation', () => {
  const kernel = new WolframKernel();

  assert.equal(kernel.evaluateCell('Sin @ π').value?.nerdamer, '0');
  assert.ok(kernel.evaluateCell('x^2 - 1 // Factor').value?.wolfram.includes('1'));
  assert.equal(kernel.evaluateCell('(#^2 + 1)& /@ {1, 2, 3}').value?.wolfram, '{2, 5, 10}');
  assert.equal(kernel.evaluateCell('Plus @@ {1, 2, 3, 4}').value?.wolfram, '10');
  assert.equal(kernel.evaluateCell('Plus @@@ {{1, 2}, {3, 4}}').value?.wolfram, '{3, 7}');

  const comp = kernel.evaluateCell('(Sin @* Cos)[0]');
  assert.equal(comp.error, null);
  assert.ok(comp.value?.wolfram.includes('Sin[1]'));

  const prime1 = kernel.evaluateCell("f[x_] := x^3 - 3 x; Expand[f'[x]]");
  assert.equal(prime1.error, null);
  assert.equal(prime1.value?.nerdamer, '3*x^2-3');

  const prime2 = kernel.evaluateCell("f''[2]");
  assert.equal(prime2.error, null);
  assert.equal(prime2.value?.wolfram, '12');
});

test('Vector/Matrix ops, Vector Calculus, and Set/Domain operations', () => {
  const kernel = new WolframKernel();

  assert.equal(kernel.evaluateCell('{1, 2, 3} . {4, 5, 6}').value?.wolfram, '32');
  assert.equal(kernel.evaluateCell('{1, 0, 0} × {0, 1, 0}').value?.wolfram, '{0, 0, 1}');
  assert.equal(kernel.evaluateCell('‖{3, 4}‖').value?.wolfram, '5');
  assert.equal(kernel.evaluateCell('{{1, 2}, {3, 4}}ᵀ').value?.wolfram, '{{1, 3}, {2, 4}}');

  const ct = kernel.evaluateCell('{{1 + I, 2}, {3, 4 - I}}†');
  assert.equal(ct.error, null);
  assert.ok(ct.value?.wolfram.includes('1') && ct.value?.wolfram.includes('3'));

  assert.equal(kernel.evaluateCell('Det[{{1, 2}, {3, 4}}]').value?.wolfram, '-2');

  const grad = kernel.evaluateCell('Grad[x^2 + y^2, {x, y}]');
  assert.equal(grad.error, null);
  assert.equal(grad.value?.items?.[0]?.nerdamer, '2*x');
  assert.equal(grad.value?.items?.[1]?.nerdamer, '2*y');

  const div = kernel.evaluateCell('Div[{x^2, y^3, z}, {x, y, z}]');
  assert.equal(div.error, null);
  assert.ok(div.value?.nerdamer?.includes('2*x') && div.value?.nerdamer?.includes('3*y^2'));

  const curl = kernel.evaluateCell('Curl[{-y, x, 0}, {x, y, z}]');
  assert.equal(curl.error, null);
  assert.equal(curl.value?.wolfram, '{0, 0, 2}');

  const lap = kernel.evaluateCell('Expand[Laplacian[x^2 + y^3, {x, y}]]');
  assert.equal(lap.error, null);
  assert.ok(lap.value?.nerdamer?.includes('6*y') && lap.value?.nerdamer?.includes('2'));

  assert.equal(kernel.evaluateCell('{1, 2} ∪ {2, 3}').value?.wolfram, '{1, 2, 3}');
  assert.equal(kernel.evaluateCell('{1, 2, 3} ∩ {2, 3, 4}').value?.wolfram, '{2, 3}');
  assert.equal(kernel.evaluateCell('3 ∈ ℤ').value?.wolfram, 'True');
  assert.equal(kernel.evaluateCell('3.5 ∈ ℤ').value?.wolfram, 'False');
  assert.equal(kernel.evaluateCell('3.5 ∈ ℝ').value?.wolfram, 'True');
});

test('Extended Algebra & Equations: FindRoot, Collect, Cancel, PolynomialQuotient/Remainder, Reduce, Eliminate', () => {
  const kernel = new WolframKernel();

  const root = kernel.evaluateCell('FindRoot[Cos[x] == x, {x, 0.7}]');
  assert.equal(root.error, null);
  assert.ok(root.value?.wolfram.includes('0.739085'), `Got ${root.value?.wolfram}`);

  const col = kernel.evaluateCell('Collect[(x + a)(x + b), x]');
  assert.equal(col.error, null);
  assert.ok(col.value?.nerdamer?.includes('x^2'));

  const can = kernel.evaluateCell('Cancel[(x^2 - 1)/(x - 1)]');
  assert.equal(can.error, null);
  assert.equal(can.value?.nerdamer, 'x+1');

  const pq = kernel.evaluateCell('PolynomialQuotient[x^3 - 1, x - 1, x]');
  assert.equal(pq.error, null);
  assert.ok(pq.value?.nerdamer?.includes('x^2') && pq.value?.nerdamer?.includes('x'));

  const pr = kernel.evaluateCell('PolynomialRemainder[x^3 + 2, x - 1, x]');
  assert.equal(pr.error, null);
  assert.equal(pr.value?.wolfram, '3');

  const redIneq = kernel.evaluateCell('Reduce[2 x - 6 > 0, x]');
  assert.equal(redIneq.error, null);
  assert.equal(redIneq.value?.wolfram, 'x > 3');

  const redEq = kernel.evaluateCell('Reduce[x^2 - 4 == 0, x]');
  assert.equal(redEq.error, null);
  assert.ok(redEq.value?.wolfram.includes('x == -2') && redEq.value?.wolfram.includes('x == 2'));

  const elim = kernel.evaluateCell('Eliminate[{x + y == 5, x - y == 1}, y]');
  assert.equal(elim.error, null);
  assert.ok(elim.value?.wolfram.includes('x'));
});

test('Extended Calculus & Analysis: NIntegrate, NSum, DSolve, NDSolve, Residue, Laplace/Fourier Transforms', () => {
  const kernel = new WolframKernel();

  const nint = kernel.evaluateCell('NIntegrate[Exp[-x^2], {x, 0, 1}]');
  assert.equal(nint.error, null);
  const nintNum = Number(nint.value?.wolfram);
  assert.ok(Math.abs(nintNum - 0.74682413) < 1e-4, `Got ${nintNum}`);

  const nsum = kernel.evaluateCell('NSum[1/2^n, {n, 1, Infinity}]');
  assert.equal(nsum.error, null);
  assert.ok(Math.abs(Number(nsum.value?.wolfram) - 1) < 1e-6);

  const ode1 = kernel.evaluateCell("DSolve[{y'[x] == 2 y[x], y[0] == 3}, y[x], x]");
  assert.equal(ode1.error, null);
  assert.ok(ode1.value?.wolfram.includes('3') && ode1.value?.wolfram.includes('E'));

  const ode2 = kernel.evaluateCell("DSolve[y''[x] + y[x] == 0, y[x], x]");
  assert.equal(ode2.error, null);
  assert.ok(ode2.value?.wolfram.includes('Cos') && ode2.value?.wolfram.includes('Sin'));

  const nd = kernel.evaluateCell("sol = NDSolve[{y'[t] == -y[t], y[0] == 1}, y, {t, 0, 2}]");
  assert.equal(nd.error, null);
  assert.ok(nd.value?.wolfram.includes('InterpolatingFunction'));

  const res = kernel.evaluateCell('Residue[1/(z - 2), {z, 2}]');
  assert.equal(res.error, null);
  assert.equal(res.value?.wolfram, '1');

  const lap = kernel.evaluateCell('LaplaceTransform[Sin[3 t], t, s]');
  assert.equal(lap.error, null);
  assert.ok(lap.value?.nerdamer?.includes('s^2+9') && lap.value?.nerdamer?.includes('3'));

  const ilap = kernel.evaluateCell('InverseLaplaceTransform[1/(s - 2), s, t]');
  assert.equal(ilap.error, null);
  assert.ok(ilap.value?.nerdamer?.includes('e^(2*t)'));

  const ft = kernel.evaluateCell('FourierTransform[Exp[-t^2], t, w]');
  assert.equal(ft.error, null);
  assert.ok(ft.value?.nerdamer?.includes('w^2'));
});

test('Extended Linear Algebra: MatrixForm, TableForm, Tr, Normalize, Eigenvalues, Eigenvectors, LinearSolve, RowReduce, IdentityMatrix, DiagonalMatrix, Dimensions', () => {
  const kernel = new WolframKernel();

  const mf = kernel.evaluateCell('MatrixForm[{{1, 2}, {3, 4}}]');
  assert.equal(mf.error, null);
  assert.ok(mf.value?.latex.includes('\\begin{pmatrix}'));

  const tf = kernel.evaluateCell('TableForm[{{1, 2}, {3, 4}}]');
  assert.equal(tf.error, null);
  assert.ok(tf.value?.latex.includes('\\begin{array}'));

  assert.equal(kernel.evaluateCell('Tr[{{1, 2}, {3, 4}}]').value?.wolfram, '5');
  assert.equal(kernel.evaluateCell('Normalize[{3, 4}]').value?.wolfram, '{3/5, 4/5}');

  const eig = kernel.evaluateCell('Eigenvalues[{{2, 0}, {0, 5}}]');
  assert.equal(eig.error, null);
  assert.ok(eig.value?.wolfram.includes('2') && eig.value?.wolfram.includes('5'));

  const eigv = kernel.evaluateCell('Eigenvectors[{{2, 0}, {0, 5}}]');
  assert.equal(eigv.error, null);
  assert.equal(eigv.value?.items?.length, 2);

  assert.equal(kernel.evaluateCell('LinearSolve[{{2, 1}, {1, 3}}, {5, 10}]').value?.wolfram, '{1, 3}');
  assert.equal(kernel.evaluateCell('RowReduce[{{1, 2, 3}, {2, 4, 6}}]').value?.wolfram, '{{1, 2, 3}, {0, 0, 0}}');
  assert.equal(kernel.evaluateCell('IdentityMatrix[2]').value?.wolfram, '{{1, 0}, {0, 1}}');
  assert.equal(kernel.evaluateCell('DiagonalMatrix[{2, 3}]').value?.wolfram, '{{2, 0}, {0, 3}}');
  assert.equal(kernel.evaluateCell('Dimensions[{{1, 2, 3}, {4, 5, 6}}]').value?.wolfram, '{2, 3}');
});

test('Extended Lists & Functional: Array, Take, Drop, Append, Prepend, Join, Flatten, Complement, Select, Cases, Count, Accumulate, Nest, NestList, Fold, FoldList', () => {
  const kernel = new WolframKernel();

  assert.equal(kernel.evaluateCell('Array[#^2 &, 4]').value?.wolfram, '{1, 4, 9, 16}');
  assert.equal(kernel.evaluateCell('Take[{10, 20, 30, 40}, 2]').value?.wolfram, '{10, 20}');
  assert.equal(kernel.evaluateCell('Drop[{10, 20, 30, 40}, 2]').value?.wolfram, '{30, 40}');
  assert.equal(kernel.evaluateCell('Append[{1, 2}, 3]').value?.wolfram, '{1, 2, 3}');
  assert.equal(kernel.evaluateCell('Prepend[{2, 3}, 1]').value?.wolfram, '{1, 2, 3}');
  assert.equal(kernel.evaluateCell('Join[{1, 2}, {3, 4}]').value?.wolfram, '{1, 2, 3, 4}');
  assert.equal(kernel.evaluateCell('Flatten[{{1, {2}}, 3}]').value?.wolfram, '{1, 2, 3}');
  assert.equal(kernel.evaluateCell('Complement[{1, 2, 3, 4}, {2, 4}]').value?.wolfram, '{1, 3}');
  assert.equal(kernel.evaluateCell('Select[{1, 2, 3, 4, 5}, # > 3 &]').value?.wolfram, '{4, 5}');
  assert.equal(kernel.evaluateCell('Cases[{2, 3, 4, 5, 6}, PrimeQ]').value?.wolfram, '{2, 3, 5}');
  assert.equal(kernel.evaluateCell('Count[{1, 2, 2, 3, 2}, 2]').value?.wolfram, '3');
  assert.equal(kernel.evaluateCell('Accumulate[{1, 2, 3, 4}]').value?.wolfram, '{1, 3, 6, 10}');
  assert.equal(kernel.evaluateCell('Nest[2 # &, 1, 5]').value?.wolfram, '32');
  assert.equal(kernel.evaluateCell('NestList[# + 1 &, 0, 3]').value?.wolfram, '{0, 1, 2, 3}');
  assert.equal(kernel.evaluateCell('Fold[Plus, 0, {1, 2, 3, 4}]').value?.wolfram, '10');
  assert.equal(kernel.evaluateCell('FoldList[Plus, 0, {1, 2, 3}]').value?.wolfram, '{0, 1, 3, 6}');
});

test('Control Flow & Programming: If, Which, Switch, Do, For, While, Module, With, Print, Echo, Timing, ClearAll', () => {
  const kernel = new WolframKernel();

  assert.equal(kernel.evaluateCell('If[3 > 2, 100, 200]').value?.wolfram, '100');
  assert.equal(kernel.evaluateCell('Which[1 > 2, 10, 2 == 2, 20, True, 30]').value?.wolfram, '20');
  assert.equal(kernel.evaluateCell('Switch[2, 1, 10, 2, 20, _, 99]').value?.wolfram, '20');

  const loopRes = kernel.evaluateCell('s = 0; Do[s += i, {i, 1, 5}]; s');
  assert.equal(loopRes.error, null);
  assert.equal(loopRes.value?.wolfram, '15');

  const whileRes = kernel.evaluateCell('k = 1; While[k < 10, k *= 2]; k');
  assert.equal(whileRes.error, null);
  assert.equal(whileRes.value?.wolfram, '16');

  const modRes = kernel.evaluateCell('x = 99; {Module[{x = 5}, x^2], x}');
  assert.equal(modRes.error, null);
  assert.equal(modRes.value?.wolfram, '{25, 99}');

  const withRes = kernel.evaluateCell('With[{a = 3, b = 4}, Sqrt[a^2 + b^2]]');
  assert.equal(withRes.error, null);
  assert.equal(withRes.value?.wolfram, '5');

  const prRes = kernel.evaluateCell('Print["Hello Wolfram"]; Echo[42, "Answer:"]');
  assert.equal(prRes.error, null);
  assert.equal(prRes.value?.wolfram, '42');
  assert.equal(prRes.printOutputs?.length, 2);
  assert.equal(prRes.printOutputs?.[0], 'Hello Wolfram');

  const tim = kernel.evaluateCell('Timing[5!]');
  assert.equal(tim.error, null);
  assert.equal(tim.value?.items?.[1]?.wolfram, '120');

  kernel.evaluateCell('ClearAll[x, s, k]');
  assert.equal(kernel.evaluateCell('x').value?.wolfram, 'x');
});

test('Number Theory & Statistics + Extended Visualization + Graceful Symbolic Fallback', () => {
  const kernel = new WolframKernel();

  assert.equal(kernel.evaluateCell('PrimeQ[97]').value?.wolfram, 'True');
  assert.equal(kernel.evaluateCell('PrimeQ[91]').value?.wolfram, 'False');
  assert.equal(kernel.evaluateCell('Prime[10]').value?.wolfram, '29');
  assert.equal(kernel.evaluateCell('FactorInteger[360]').value?.wolfram, '{{2, 3}, {3, 2}, {5, 1}}');
  assert.equal(kernel.evaluateCell('GCD[48, 18]').value?.wolfram, '6');
  assert.equal(kernel.evaluateCell('LCM[12, 18]').value?.wolfram, '36');
  assert.equal(kernel.evaluateCell('Mod[17, 5]').value?.wolfram, '2');
  assert.equal(kernel.evaluateCell('Quotient[17, 5]').value?.wolfram, '3');
  assert.equal(kernel.evaluateCell('Binomial[10, 3]').value?.wolfram, '120');
  assert.equal(kernel.evaluateCell('Fibonacci[10]').value?.wolfram, '55');
  assert.equal(kernel.evaluateCell('Mean[{2, 4, 6, 8}]').value?.wolfram, '5');
  assert.equal(kernel.evaluateCell('Median[{10, 2, 8, 4}]').value?.wolfram, '6');
  assert.equal(kernel.evaluateCell('Variance[{2, 4, 6}]').value?.wolfram, '4');
  assert.equal(kernel.evaluateCell('StandardDeviation[{2, 4, 6}]').value?.wolfram, '2');
  assert.equal(kernel.evaluateCell('Floor[3.7] + Ceiling[3.2] + Round[2.6]').value?.wolfram, '10');
  assert.equal(kernel.evaluateCell('Re[3 + 4 I]').value?.wolfram, '3');
  assert.equal(kernel.evaluateCell('Im[3 + 4 I]').value?.wolfram, '4');
  assert.equal(kernel.evaluateCell('Conjugate[3 + 4 I]').value?.wolfram, '3-4*I');

  // Visualizations
  assert.equal(kernel.evaluateCell('ListPlot[{1, 4, 9, 16}]').value?.plotData?.kind, 'plot2d');
  assert.equal(kernel.evaluateCell('ListLinePlot[{{0, 1}, {1, 3}, {2, 2}}]').value?.plotData?.kind, 'plot2d');
  assert.equal(kernel.evaluateCell('PolarPlot[1 + Cos[t], {t, 0, 2 Pi}]').value?.plotData?.kind, 'parametric2d');
  assert.equal(kernel.evaluateCell('DensityPlot[Sin[x] Cos[y], {x, -2, 2}, {y, -2, 2}]').value?.plotData?.kind, 'density');
  assert.equal(kernel.evaluateCell('VectorPlot[{-y, x}, {x, -2, 2}, {y, -2, 2}]').value?.plotData?.kind, 'vector');
  assert.equal(kernel.evaluateCell('Histogram[{1, 2, 2, 3, 3, 3, 4}]').value?.plotData?.kind, 'histogram');
  assert.equal(kernel.evaluateCell('BarChart[{3, 7, 5, 9}]').value?.plotData?.kind, 'barchart');
  assert.equal(kernel.evaluateCell('Graphics[{Circle[{0, 0}, 1], Red, Disk[{1, 0}, 0.5]}]').value?.plotData?.kind, 'graphics');
  assert.equal(kernel.evaluateCell('Show[Plot[Sin[x], {x, 0, Pi}], Plot[Cos[x], {x, 0, Pi}]]').value?.plotData?.kind, 'plot2d');

  // Graceful fallback for unimplemented capitalized Wolfram built-ins (never crashes!)
  const bessel = kernel.evaluateCell('BesselJ[0, x]');
  assert.equal(bessel.error, null);
  assert.equal(bessel.value?.wolfram, 'BesselJ[0, x]');
  assert.ok(bessel.value?.infoNote);
});

test('Smart Error Diagnostics produce exact Line/Col and 1-click Apply Fix patches', () => {
  const kernel = new WolframKernel();

  const err1 = kernel.evaluateCell('a = 2;\nsin(a)');
  assert.ok(err1.error);
  assert.ok(err1.diagnostic);
  assert.equal(err1.diagnostic.line, 2);
  assert.equal(err1.diagnostic.col, 1);
  assert.equal(err1.diagnostic.fixedCode, 'a = 2;\nSin[a]');
  // Re-evaluating the fixed code succeeds cleanly!
  const fixed1 = kernel.evaluateCell(err1.diagnostic.fixedCode!);
  assert.equal(fixed1.error, null);

  const err2 = kernel.evaluateCell('Sin[x');
  assert.ok(err2.diagnostic);
  assert.equal(err2.diagnostic.title, 'Bracket Mismatch');
  assert.equal(err2.diagnostic.fixedCode, 'Sin[x]');

  const err3 = kernel.evaluateCell('1 / 0');
  assert.ok(err3.diagnostic);
  assert.equal(err3.diagnostic.title, 'Division by Zero');
});

test('Multi-Rule Smart Auto-Fixer repairs combined mistakes in a single click', () => {
  const kernel = new WolframKernel();

  // 1. Lowercase + parens + unclosed bracket + flat range -> Plot[Sin[x], {x, 0, 2 Pi}]
  const r1 = kernel.evaluateCell('plot(sin(x), x, 0, 2 Pi');
  assert.ok(r1.error);
  assert.equal(r1.diagnostic?.fixedCode, 'Plot[Sin[x], {x, 0, 2 Pi}]');
  assert.ok((r1.diagnostic?.appliedFixes?.length ?? 0) >= 3);
  const eval1 = kernel.evaluateCell(r1.diagnostic!.fixedCode!);
  assert.equal(eval1.error, null);
  assert.equal(eval1.value?.plotData?.kind, 'plot2d');

  // 2. Lowercase + parens + single '=' inside Solve -> Solve[x^2 - 4 == 0, x]
  const r2 = kernel.evaluateCell('solve(x^2 - 4 = 0, x)');
  assert.ok(r2.error);
  assert.equal(r2.diagnostic?.fixedCode, 'Solve[x^2 - 4 == 0, x]');
  const eval2 = kernel.evaluateCell(r2.diagnostic!.fixedCode!);
  assert.equal(eval2.error, null);
  assert.ok(eval2.value?.wolfram.includes('-2') && eval2.value?.wolfram.includes('2'));

  // 3. Lowercase + parens + single '=' + unclosed bracket inside DSolve
  const r3 = kernel.evaluateCell("dsolve({y'[x] = 2 y[x], y[0] = 3}, y[x], x");
  assert.ok(r3.error);
  assert.equal(r3.diagnostic?.fixedCode, "DSolve[{y'[x] == 2 y[x], y[0] == 3}, y[x], x]");
  const eval3 = kernel.evaluateCell(r3.diagnostic!.fixedCode!);
  assert.equal(eval3.error, null);
  assert.ok(eval3.value?.wolfram.includes('3') && eval3.value?.wolfram.includes('E'));

  // 4. Flat integral range: integrate(x^2, x, 0, 3) -> Integrate[x^2, {x, 0, 3}]
  const r4 = kernel.evaluateCell('integrate(x^2, x, 0, 3)');
  assert.ok(r4.error);
  assert.equal(r4.diagnostic?.fixedCode, 'Integrate[x^2, {x, 0, 3}]');
  const eval4 = kernel.evaluateCell(r4.diagnostic!.fixedCode!);
  assert.equal(eval4.error, null);
  assert.equal(eval4.value?.wolfram, '9');

  // 5. Mismatched bracket: Sin[x) -> Sin[x]
  const r5 = kernel.evaluateCell('Sin[Pi/2)');
  assert.ok(r5.error);
  assert.equal(r5.diagnostic?.fixedCode, 'Sin[Pi/2]');
  const eval5 = kernel.evaluateCell(r5.diagnostic!.fixedCode!);
  assert.equal(eval5.error, null);
  assert.equal(eval5.value?.wolfram, '1');
});

test('Exact 3 pre-loaded startup cells evaluate cleanly with zero errors', () => {
  const kernel = new WolframKernel();

  const c1 = kernel.evaluateCell('Integrate[Sin[x]^2, {x, 0, Pi}]');
  assert.equal(c1.error, null);
  assert.ok(c1.value?.wolfram.includes('Pi'));

  const c2 = kernel.evaluateCell(
    'Plot3D[Sin[Sqrt[x^2 + y^2]], {x, -5, 5}, {y, -5, 5}]'
  );
  assert.equal(c2.error, null);
  assert.equal(c2.value?.kind, 'plot');
  assert.equal(c2.value?.plotData?.kind, 'plot3d');

  const c3 = kernel.evaluateCell(
    'Manipulate[Plot[A Sin[w x], {x, -2 Pi, 2 Pi}], {A, 1, 5}, {w, 1, 5}]'
  );
  assert.equal(c3.error, null);
  assert.equal(c3.value?.kind, 'manipulate');
  assert.equal(c3.value?.manipulateData?.controls.length, 2);
  const live = c3.value!.manipulateData!.evaluateWithParams({ A: 3, w: 2 });
  assert.equal(live.kind, 'plot');
  assert.equal(live.plotData?.kind, 'plot2d');
});

test('All requested Esc aliases resolve accurately including ph -> φ', () => {
  const expected: Array<[string, string]> = [
    ['p', 'π'],
    ['inf', '∞'],
    ['->', '→'],
    ['!=', '≠'],
    ['<=', '≤'],
    ['>=', '≥'],
    ['a', 'α'],
    ['b', 'β'],
    ['th', 'θ'],
    ['w', 'ω'],
    ['ph', 'φ'],
    ['del', '∇'],
    ['hb', 'ℏ'],
  ];
  for (const [alias, symbol] of expected) {
    assert.equal(resolveEscAlias(alias)?.insert, symbol, `Esc ${alias} Esc`);
  }
});

test('Notebook JSON Save/Load serializer round-trips cleanly and rejects invalid JSON safely', () => {
  const raw = serializeNotebookToJson(
    [
      { cellType: 'text', code: 'Harmonic oscillator notes' },
      { cellType: 'code', code: 'Integrate[Sin[x]^2, {x, 0, Pi}]' },
    ],
    'Practice.nb'
  );
  const loaded = parseNotebookJson(raw);
  assert.equal(loaded.ok, true);
  if (loaded.ok) {
    assert.equal(loaded.title, 'Practice.nb');
    assert.equal(loaded.cells.length, 2);
    assert.equal(loaded.cells[0].cellType, 'text');
    assert.equal(loaded.cells[1].code, 'Integrate[Sin[x]^2, {x, 0, Pi}]');
  }

  const bad1 = parseNotebookJson('{not valid json');
  assert.equal(bad1.ok, false);
  const bad2 = parseNotebookJson('{"cells": []}');
  assert.equal(bad2.ok, false);
  const bad3 = parseNotebookJson('');
  assert.equal(bad3.ok, false);
});




