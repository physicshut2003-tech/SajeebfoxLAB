import test from 'node:test';
import assert from 'node:assert/strict';
import { hasUnfilledPlaceholder, latexToWolfram } from './latexToWolfram';
import { WolframKernel } from './kernel';

test('hasUnfilledPlaceholder detects empty boxes and allows filled boxes', () => {
  assert.equal(hasUnfilledPlaceholder('\\frac{\\placeholder{}}{2}'), true);
  assert.equal(hasUnfilledPlaceholder('\\int_{\\placeholder{}}^{1} x \\, dx'), true);
  assert.equal(hasUnfilledPlaceholder('\\placeholder[a]{} + 1'), true);
  assert.equal(hasUnfilledPlaceholder('\\frac{\\placeholder{x^2}}{\\placeholder{2}}'), false);
  assert.equal(hasUnfilledPlaceholder('\\int_{0}^{1} x^2 \\, dx'), false);
  assert.equal(hasUnfilledPlaceholder(''), false);
});

test('Double and triple iterated definite integrals translate cleanly and evaluate to exact values', () => {
  const doubleWf = latexToWolfram('\\int_{0}^{2}\\int_{0}^{1} x \\cdot y \\, dx \\, dy');
  assert.equal(doubleWf, 'Integrate[Integrate[x * y, {x, 0, 1}], {y, 0, 2}]');

  const kernel = new WolframKernel();
  const res2 = kernel.evaluateCell(doubleWf);
  assert.equal(res2.error, null);
  assert.equal(res2.value?.wolfram, '1');

  const tripleWf = latexToWolfram('\\int_{0}^{1}\\int_{0}^{2}\\int_{0}^{3} 1 \\, dx \\, dy \\, dz');
  assert.equal(tripleWf, 'Integrate[Integrate[Integrate[1, {x, 0, 3}], {y, 0, 2}], {z, 0, 1}]');
  const res3 = kernel.evaluateCell(tripleWf);
  assert.equal(res3.error, null);
  assert.equal(res3.value?.wolfram, '6');
});

test('Single definite & indefinite integrals, derivatives, and directional limits evaluate cleanly', () => {
  const kernel = new WolframKernel();

  // Indefinite integral
  const indefWf = latexToWolfram('\\int x^2 \\, dx');
  assert.equal(indefWf, 'Integrate[x^2, x]');
  const indefRes = kernel.evaluateCell(indefWf);
  assert.equal(indefRes.error, null);
  assert.ok(indefRes.value?.wolfram.includes('x^3'));

  // Definite integral
  const defWf = latexToWolfram('\\int_{0}^{\\pi} \\sin(x) \\, dx');
  assert.equal(defWf, 'Integrate[Sin[x], {x, 0, Pi}]');
  const defRes = kernel.evaluateCell(defWf);
  assert.equal(defRes.error, null);
  assert.equal(defRes.value?.wolfram, '2');

  // Derivatives: 1st, partial, nth, mixed partial
  assert.equal(latexToWolfram('\\frac{d}{dx}(x^3)'), 'D[x^3, x]');
  assert.equal(latexToWolfram('\\frac{\\partial}{\\partial x}(x^2 y)'), 'D[x^2 y, x]');
  assert.equal(latexToWolfram('\\frac{d^{2}}{dx^{2}}(x^4)'), 'D[x^4, {x, 2}]');
  assert.equal(latexToWolfram('\\frac{\\partial^2 (x^2 y^3)}{\\partial x \\partial y}'), 'D[(x^2 y^3), x, y]');

  const d2Res = kernel.evaluateCell(latexToWolfram('\\frac{d^{2}}{dx^{2}}(x^4)'));
  assert.equal(d2Res.error, null);
  assert.equal(d2Res.value?.wolfram, '12*x^2');

  // Standard and one-sided limits
  const limWf = latexToWolfram('\\lim_{x \\to 0} \\frac{\\sin(x)}{x}');
  assert.equal(limWf, 'Limit[((Sin[x])/(x)), x -> 0]');
  const limRes = kernel.evaluateCell(limWf);
  assert.equal(limRes.error, null);
  assert.equal(limRes.value?.wolfram, '1');

  const rightLimWf = latexToWolfram('\\lim_{x \\to 0^{+}} \\frac{1}{x}');
  assert.equal(rightLimWf, 'Limit[((1)/(x)), x -> 0, Direction -> -1]');
  const rightLimRes = kernel.evaluateCell(rightLimWf);
  assert.equal(rightLimRes.error, null);
  assert.equal(rightLimRes.value?.wolfram, 'Infinity');

  const leftLimWf = latexToWolfram('\\lim_{x \\to 0^{-}} \\frac{1}{x}');
  assert.equal(leftLimWf, 'Limit[((1)/(x)), x -> 0, Direction -> 1]');
  const leftLimRes = kernel.evaluateCell(leftLimWf);
  assert.equal(leftLimRes.error, null);
  assert.equal(leftLimRes.value?.wolfram, '-Infinity');
});

test('Sums, products, nth roots, log base b, binomials, permutations, matrices, Piecewise, and EvaluateAt evaluate', () => {
  const kernel = new WolframKernel();

  const sumRes = kernel.evaluateCell(latexToWolfram('\\sum_{n=1}^{5} n^2'));
  assert.equal(sumRes.error, null);
  assert.equal(sumRes.value?.wolfram, '55');

  const prodRes = kernel.evaluateCell(latexToWolfram('\\prod_{k=1}^{4} k'));
  assert.equal(prodRes.error, null);
  assert.equal(prodRes.value?.wolfram, '24');

  const rootRes = kernel.evaluateCell(latexToWolfram('\\sqrt[3]{27}'));
  assert.equal(rootRes.error, null);
  assert.equal(rootRes.value?.wolfram, '3');

  const logRes = kernel.evaluateCell(latexToWolfram('\\log_{2}(8)'));
  assert.equal(logRes.error, null);
  assert.equal(logRes.value?.wolfram, '3');

  const binomRes = kernel.evaluateCell(latexToWolfram('\\binom{6}{2}'));
  assert.equal(binomRes.error, null);
  assert.equal(binomRes.value?.wolfram, '15');

  const permRes = kernel.evaluateCell(latexToWolfram('{}_{5}P_{2}'));
  assert.equal(permRes.error, null);
  assert.equal(permRes.value?.wolfram, '20');

  const combRes = kernel.evaluateCell(latexToWolfram('{}_{5}C_{2}'));
  assert.equal(combRes.error, null);
  assert.equal(combRes.value?.wolfram, '10');

  const detRes = kernel.evaluateCell(latexToWolfram('\\begin{vmatrix} 3 & 2 \\\\ 1 & 4 \\end{vmatrix}'));
  assert.equal(detRes.error, null);
  assert.equal(detRes.value?.wolfram, '10');

  const evalBarWf = latexToWolfram('\\left. x^2 \\right|_{1}^{4}');
  assert.equal(evalBarWf, 'EvaluateAt[x^2, {1, 4}]');
  const evalBarRes = kernel.evaluateCell(evalBarWf);
  assert.equal(evalBarRes.error, null);
  assert.equal(evalBarRes.value?.wolfram, '15');

  const pwWf = latexToWolfram('\\begin{cases} x^2 & \\text{if } x \\ge 0 \\\\ -x & \\text{otherwise} \\end{cases}');
  assert.equal(pwWf, 'Piecewise[{{x^2, x >= 0}}, -x]');
  const pwRes = kernel.evaluateCell(pwWf);
  assert.equal(pwRes.error, null);
  assert.ok(pwRes.value?.latex.includes('\\begin{cases}'));
});

test('Graceful KaTeX symbolic fallback for quantum mechanics, contour integrals, quantifiers, and Step 2 Unicode operators', () => {
  const kernel = new WolframKernel();

  const symbolicLatexCases = [
    { tex: '\\oint_{C} F \\cdot d\\vec{r}', expectLatex: '\\oint' },
    { tex: '\\langle \\psi |', expectLatex: '\\langle' },
    { tex: '| \\psi \\rangle', expectLatex: '\\rangle' },
    { tex: '\\langle \\psi | H | \\phi \\rangle', expectLatex: '\\mid' },
    { tex: '\\forall x, x^2 \\ge 0', expectLatex: '\\forall' },
    { tex: '\\exists x, x > 0', expectLatex: '\\exists' },
    { tex: '\\nexists x, x < 0', expectLatex: '\\nexists' },
    { tex: '\\{ x \\in \\mathbb{R} \\mid x > 0 \\}', expectLatex: '\\middle|' },
    { tex: 'A \\subseteq B', expectLatex: '\\subseteq' },
    { tex: 'x \\mapsto x^2', expectLatex: '\\mapsto' },
    { tex: 'u \\perp v', expectLatex: '\\perp' },
    { tex: 'P \\vdash Q', expectLatex: '\\vdash' },
    { tex: 'f \\circ g', expectLatex: '\\circ' },
    { tex: 'A \\rightleftharpoons B', expectLatex: '\\rightleftharpoons' },
    { tex: 'a \\cong b', expectLatex: '\\cong' },
    { tex: 'a \\not\\equiv b', expectLatex: '\\not\\equiv' },
  ];

  for (const tc of symbolicLatexCases) {
    const wf = latexToWolfram(tc.tex);
    const res = kernel.evaluateCell(wf);
    assert.equal(res.error, null, `Unexpected error for ${tc.tex} (Wolfram: ${wf}): ${res.error}`);
    assert.ok(
      res.value?.latex.includes(tc.expectLatex),
      `Expected KaTeX '${tc.expectLatex}' for ${tc.tex}, got '${res.value?.latex}'`
    );
  }

  // Real computation on concrete lists/numbers with Step 2 Unicode operators
  assert.equal(kernel.evaluateCell('{1, 2} ⊆ {1, 2, 3}').value?.wolfram, 'True');
  assert.equal(kernel.evaluateCell('{1, 2, 3} ∖ {2}').value?.wolfram, '{1, 3}');
  assert.equal(kernel.evaluateCell('12 ÷ 3').value?.wolfram, '4');
  assert.equal(kernel.evaluateCell('6 · 7').value?.wolfram, '42');
  assert.equal(kernel.evaluateCell('True ⊼ True').value?.wolfram, 'False');
});
