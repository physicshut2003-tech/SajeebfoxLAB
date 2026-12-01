import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  isVisualMathFriendly,
  latexToWolfram,
  wolframToLatex,
} from './latexToWolfram';
import { WolframKernel } from './kernel';

describe('latexToWolfram converter', () => {
  it('converts fractions, nested fractions, roots, and powers', () => {
    assert.equal(latexToWolfram('\\frac{a}{b}'), '((a)/(b))');
    assert.equal(latexToWolfram('\\frac12+\\frac13'), '((1)/(2)) + ((1)/(3))');
    assert.equal(
      latexToWolfram('\\frac{1}{1 + \\frac{1}{2}}'),
      '((1)/(1 + ((1)/(2))))'
    );
    assert.equal(latexToWolfram('\\sqrt{x}'), 'Sqrt[x]');
    assert.equal(latexToWolfram('\\sqrt2'), 'Sqrt[2]');
    assert.equal(latexToWolfram('\\sqrt[3]{8}'), '(8)^(1/(3))');
    assert.equal(latexToWolfram('x^{2}'), 'x^2');
    assert.equal(latexToWolfram('(x+1)^{n+1}'), '(x + 1)^(n + 1)');
    assert.equal(latexToWolfram('e^{x}'), 'E^x');
  });

  it('converts trig, hyperbolic, log, and inverse trig functions', () => {
    assert.equal(latexToWolfram('\\sin(x)'), 'Sin[x]');
    assert.equal(latexToWolfram('\\sin^{2}\\left(x\\right)'), 'Sin[x]^2');
    assert.equal(latexToWolfram('\\cos(2\\pi x)'), 'Cos[2 Pi x]');
    assert.equal(latexToWolfram('\\sin^{-1}(x)'), 'ArcSin[x]');
    assert.equal(latexToWolfram('\\ln(x)'), 'Log[x]');
    assert.equal(latexToWolfram('\\exp(x)'), 'Exp[x]');
  });

  it('converts ordinary, partial, and higher-order derivatives', () => {
    assert.equal(
      latexToWolfram('\\frac{d}{dx}\\left(x^{3} + \\sin(x)\\right)'),
      'D[x^3 + Sin[x], x]'
    );
    assert.equal(
      latexToWolfram('\\frac{\\partial}{\\partial y}\\left(x y^{2}\\right)'),
      'D[x y^2, y]'
    );
    assert.equal(
      latexToWolfram('\\frac{d^{2}}{dx^{2}}\\left(x^{4}\\right)'),
      'D[x^4, {x, 2}]'
    );
  });

  it('converts indefinite and definite integrals with standard and MathLive differentials', () => {
    assert.equal(
      latexToWolfram('\\int x^{2} \\, dx'),
      'Integrate[x^2, x]'
    );
    assert.equal(
      latexToWolfram('\\int_{0}^{\\pi} \\sin^{2}\\left(x\\right) \\, dx'),
      'Integrate[Sin[x]^2, {x, 0, Pi}]'
    );
    assert.equal(
      latexToWolfram('\\int_{0}^{1} x^{3} \\differentialD x'),
      'Integrate[x^3, {x, 0, 1}]'
    );
  });

  it('converts limits, summations, and products', () => {
    assert.equal(
      latexToWolfram('\\lim_{x \\to 0} \\frac{\\sin(x)}{x}'),
      'Limit[((Sin[x])/(x)), x -> 0]'
    );
    assert.equal(
      latexToWolfram('\\sum_{n=1}^{5} n^{2}'),
      'Sum[n^2, {n, 1, 5}]'
    );
    assert.equal(
      latexToWolfram('\\prod_{k=1}^{4} k'),
      'Product[k, {k, 1, 4}]'
    );
  });

  it('converts 2x2 and 3x3 matrices to Wolfram nested lists', () => {
    assert.equal(
      latexToWolfram('\\begin{pmatrix} 1 & 2 \\\\ 3 & 4 \\end{pmatrix}'),
      '{{1, 2}, {3, 4}}'
    );
    assert.equal(
      latexToWolfram(
        '\\begin{bmatrix} 1 & 0 & 0 \\\\ 0 & 1 & 0 \\\\ 0 & 0 & 1 \\end{bmatrix}'
      ),
      '{{1, 0, 0}, {0, 1, 0}, {0, 0, 1}}'
    );
  });

  it('strips empty MathLive placeholders cleanly without crashing', () => {
    const out = latexToWolfram('\\frac{\\placeholder{}}{\\placeholder{}}');
    assert.equal(typeof out, 'string');
  });

  it('evaluates translated 2D equations end-to-end in WolframKernel', () => {
    const kernel = new WolframKernel();

    const intRes = kernel.evaluateCell(
      latexToWolfram('\\int_{0}^{\\pi} \\sin^{2}\\left(x\\right) \\, dx')
    );
    assert.equal(intRes.error, null);
    assert.equal(intRes.value?.kind, 'expr');
    assert.match(intRes.value?.wolfram ?? '', /Pi\/2|\(1\/2\)\*Pi|1\/2\*Pi/);

    const derivRes = kernel.evaluateCell(
      latexToWolfram('\\frac{d}{dx}\\left(x^{3}\\right)')
    );
    assert.equal(derivRes.error, null);
    assert.match(derivRes.value?.wolfram ?? '', /3\*?x\^2|3 x\^2/);

    const fracRes = kernel.evaluateCell(
      latexToWolfram('\\frac{1}{2} + \\frac{1}{3}')
    );
    assert.equal(fracRes.error, null);
    assert.equal(fracRes.value?.wolfram, '5/6');

    const rootRes = kernel.evaluateCell(latexToWolfram('\\sqrt[3]{27}'));
    assert.equal(rootRes.error, null);
    assert.equal(rootRes.value?.wolfram, '3');

    const sumRes = kernel.evaluateCell(
      latexToWolfram('\\sum_{n=1}^{5} n^{2}')
    );
    assert.equal(sumRes.error, null);
    assert.equal(sumRes.value?.wolfram, '55');

    const limRes = kernel.evaluateCell(
      latexToWolfram('\\lim_{x \\to 0} \\frac{\\sin(x)}{x}')
    );
    assert.equal(limRes.error, null);
    assert.equal(limRes.value?.wolfram, '1');

    const matRes = kernel.evaluateCell(
      `Det[${latexToWolfram('\\begin{pmatrix} 1 & 2 \\\\ 3 & 4 \\end{pmatrix}')}]`
    );
    assert.equal(matRes.error, null);
    assert.equal(matRes.value?.wolfram, '-2');
  });

  it('round-trips Wolfram commands via wolframToLatex and classifies visual-friendly cells', () => {
    const intLatex = wolframToLatex('Integrate[Sin[x]^2, {x, 0, Pi}]');
    assert.ok(intLatex.includes('\\int_{0}^{\\pi}'));
    assert.equal(
      latexToWolfram(intLatex),
      'Integrate[Sin[x]^2, {x, 0, Pi}]'
    );

    const dLatex = wolframToLatex('D[x^3, x]');
    assert.ok(dLatex.includes('\\frac{d}{dx}'));
    assert.equal(latexToWolfram(dLatex), 'D[x^3, x]');

    assert.equal(isVisualMathFriendly('Integrate[Sin[x]^2, {x, 0, Pi}]'), true);
    assert.equal(
      isVisualMathFriendly('Plot3D[Sin[Sqrt[x^2 + y^2]], {x, -5, 5}, {y, -5, 5}]'),
      false
    );
    assert.equal(
      isVisualMathFriendly(
        'Manipulate[Plot[A Sin[w x], {x, -2 Pi, 2 Pi}], {A, 1, 5}]'
      ),
      false
    );
  });

  it('converts complete 2D algebra, calculus, vector, quantum, and set-builder structures', () => {
    assert.equal(latexToWolfram('\\binom{5}{2}'), 'Binomial[5, 2]');
    assert.equal(latexToWolfram('\\lfloor 3.7 \\rfloor'), 'Floor[3.7]');
    assert.equal(latexToWolfram('\\lceil 3.2 \\rceil'), 'Ceiling[3.2]');
    assert.equal(latexToWolfram('\\left| -5 \\right|'), 'Abs[-5]');
    assert.equal(
      latexToWolfram(
        '\\begin{cases} x^{2} & \\text{if } x > 0 \\\\ 0 & \\text{otherwise} \\end{cases}'
      ),
      'Piecewise[{{x^2, x > 0}}, 0]'
    );
    assert.equal(
      latexToWolfram('\\frac{\\partial^2 f}{\\partial x \\partial y}'),
      'D[f, x, y]'
    );
    assert.equal(latexToWolfram('\\dot{x}'), 'D[x[t], t]');
    assert.equal(latexToWolfram('\\ddot{x}'), 'D[x[t], {t, 2}]');
    assert.equal(
      latexToWolfram('\\iint_{R} x y \\, dx \\, dy'),
      'Integrate[x y, x, y]'
    );
    assert.equal(
      latexToWolfram('\\iiint_{V} x \\, dV'),
      'Integrate[x, x, y, z]'
    );
    assert.equal(
      latexToWolfram('\\oint_{C} F \\cdot d\\vec{r}'),
      'ContourIntegral[F, C]'
    );
    assert.equal(
      latexToWolfram('\\begin{vmatrix} 1 & 2 \\\\ 3 & 4 \\end{vmatrix}'),
      'Det[{{1, 2}, {3, 4}}]'
    );
    assert.equal(latexToWolfram('\\vec{v}'), 'v');
    assert.equal(latexToWolfram('\\hat{u}'), 'UnitVector[u]');
    assert.equal(latexToWolfram('\\overline{z}'), 'Conjugate[z]');
    assert.equal(latexToWolfram('\\left\\| v \\right\\|'), 'Norm[v]');
    assert.equal(latexToWolfram('\\langle \\psi |'), 'Bra[ψ]');
    assert.equal(latexToWolfram('| \\psi \\rangle'), 'Ket[ψ]');
    assert.equal(
      latexToWolfram('\\langle \\psi | \\phi \\rangle'),
      'InnerProduct[ψ, φ]'
    );
    assert.equal(
      latexToWolfram('\\langle \\psi | H | \\phi \\rangle'),
      'ExpectationValue[ψ, H, φ]'
    );
    assert.equal(latexToWolfram('\\nabla f'), 'Grad[f, {x, y, z}]');
    assert.equal(latexToWolfram('\\nabla \\cdot F'), 'Div[F, {x, y, z}]');
    assert.equal(latexToWolfram('\\nabla \\times F'), 'Curl[F, {x, y, z}]');
    assert.equal(latexToWolfram('\\nabla^2 f'), 'Laplacian[f, {x, y, z}]');
    assert.equal(
      latexToWolfram('\\{\\, x \\in \\mathbb{R} \\mid x > 0 \\,\\}'),
      'SetBuilder[x ∈ Reals, x > 0]'
    );

    // Evaluate concrete algebraic/calculus structures through WolframKernel without crashing
    const kernel = new WolframKernel();
    assert.equal(kernel.evaluateCell(latexToWolfram('\\binom{5}{2}')).value?.wolfram, '10');
    assert.equal(kernel.evaluateCell(latexToWolfram('\\lfloor 3.7 \\rfloor')).value?.wolfram, '3');
    assert.equal(kernel.evaluateCell(latexToWolfram('\\lceil 3.2 \\rceil')).value?.wolfram, '4');
    assert.equal(
      kernel.evaluateCell(
        latexToWolfram('\\begin{vmatrix} 1 & 2 \\\\ 3 & 4 \\end{vmatrix}')
      ).value?.wolfram,
      '-2'
    );
    assert.equal(
      kernel.evaluateCell(latexToWolfram('\\langle \\psi | H | \\phi \\rangle')).error,
      null
    );
  });
});
