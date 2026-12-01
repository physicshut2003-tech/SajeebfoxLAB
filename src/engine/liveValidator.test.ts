import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { validateWolframLive } from './liveValidator';
import { validateWolframSyntax } from './errorDiagnostics';
import { latexToWolfram, stripTexColor } from './latexToWolfram';

describe('Zero-False-Positive Wolfram Validator & LaTeX Color Stripping', () => {
  it('returns empty/valid for blank input or unfilled 2D placeholders', () => {
    assert.equal(validateWolframLive('').status, 'empty');
    assert.equal(validateWolframLive('   ').status, 'empty');
    assert.equal(
      validateWolframLive('((1)/())', {
        inputMode: 'math',
        rawLatex: '\\frac{1}{\\placeholder{}}',
      }).status,
      'empty'
    );
  });

  it('ALWAYS returns valid=true with zero warnings for all valid Wolfram patterns', () => {
    const validSnippets = [
      'Integrate[Sin[x]^2, {x, 0, Pi}]',
      'Plot3D[Sin[Sqrt[x^2 + y^2]], {x, -5, 5}, {y, -5, 5}]',
      'a = 5;\nf[x_] := 2 x + α;\nf[x] /. x -> 3',
      '(* Comment with unbalanced [ { ( and sin(x) and Solve[x = 1, x] *)\nsol = Solve[x^2 - 4 == 0, x]',
      'msg = "unbalanced [({ and sin(x)";\nPrint[msg]',
      'x\ny\nf[x]\na = 5\nsol',
      'θ = Pi / 4;\nλ = 2 π;\n2 x + 3 y',
      'Solve[x != 0 && x <= 5 && x >= 1, x]',
      'DSolve[y\'[x] == -2 y[x], y[x], x]',
      'Plot[Sin[x]]',
      '1 / 0',
      'x^2 +',
      'n(x + 1)',
    ];

    for (const src of validSnippets) {
      const diag = validateWolframSyntax(src);
      assert.equal(diag.valid, true, `Expected valid=true for: ${src}`);
      assert.equal(diag.message, null);
      const live = validateWolframLive(src);
      assert.equal(live.valid, true, `Expected live.valid=true for: ${src}`);
      assert.equal(live.status, 'valid');
    }
  });

  it('Rule 1: flags unbalanced brackets with exact line & col (ignoring strings & comments) and provides fix', () => {
    const unclosed = validateWolframSyntax('a = 1\nSin[x + 1');
    assert.equal(unclosed.valid, false);
    assert.equal(unclosed.kind, 'unbalanced-bracket');
    assert.equal(unclosed.line, 2);
    assert.equal(unclosed.col, 4);
    assert.equal(unclosed.fixedCode, 'a = 1\nSin[x + 1]');

    const mismatch = validateWolframSyntax('Sin[x)');
    assert.equal(mismatch.valid, false);
    assert.equal(mismatch.kind, 'unbalanced-bracket');
    assert.equal(mismatch.line, 1);
    assert.equal(mismatch.col, 6);
    assert.equal(mismatch.fixedCode, 'Sin[x]');

    const stray = validateWolframSyntax('x + 1]');
    assert.equal(stray.valid, false);
    assert.equal(stray.kind, 'unbalanced-bracket');
    assert.equal(stray.col, 6);
    assert.equal(stray.fixedCode, 'x + 1');
  });

  it('Rule 2: ONLY flags lowercase built-ins followed by ( or [ and NEVER user variables', () => {
    const r1 = validateWolframLive('sin(x)');
    assert.equal(r1.valid, false);
    assert.equal(r1.status, 'error');
    assert.equal(r1.fixedCode, 'Sin[x]');

    const r2 = validateWolframLive('plot[x^2, {x, -2, 2}]');
    assert.equal(r2.valid, false);
    assert.equal(r2.status, 'error');
    assert.equal(r2.fixedCode, 'Plot[x^2, {x, -2, 2}]');

    const r3 = validateWolframLive('integrate(x^2, x)');
    assert.equal(r3.valid, false);
    assert.equal(r3.fixedCode, 'Integrate[x^2, x]');

    const r4 = validateWolframLive('solve(x^2 == 4, x)');
    assert.equal(r4.valid, false);
    assert.equal(r4.fixedCode, 'Solve[x^2 == 4, x]');

    // User variables & user functions must NEVER trigger Rule 2
    assert.equal(validateWolframSyntax('f[x] + g(y) + sol + a').valid, true);
    assert.equal(validateWolframSyntax('sin = 2').valid, true);
  });

  it('Rule 3: flags single = inside Solve, NSolve, DSolve (ignoring ==, !=, <=, >=, :=) and suggests ==', () => {
    const s1 = validateWolframLive('Solve[x^2 = 9, x]');
    assert.equal(s1.valid, false);
    assert.equal(s1.status, 'error');
    assert.equal(s1.kind, 'single-equals-in-solver');
    assert.equal(s1.fixedCode, 'Solve[x^2 == 9, x]');

    const s2 = validateWolframSyntax('NSolve[x^3 - 2 = 0, x]');
    assert.equal(s2.valid, false);
    assert.equal(s2.fixedCode, 'NSolve[x^3 - 2 == 0, x]');

    const s3 = validateWolframSyntax('DSolve[y\'[x] = y[x], y[x], x]');
    assert.equal(s3.valid, false);
    assert.equal(s3.fixedCode, 'DSolve[y\'[x] == y[x], y[x], x]');

    // Valid comparison & assignment operators must NOT be flagged
    assert.equal(validateWolframSyntax('Solve[x^2 == 9, x]').valid, true);
    assert.equal(validateWolframSyntax('a = 5').valid, true);
  });

  it('strips \\textcolor{...}{...} and \\color{...} wrappers cleanly before converting LaTeX to Wolfram', () => {
    const colored =
      '\\int_{\\textcolor{#b5cea8}{0}}^{\\textcolor{#b5cea8}{\\pi}} \\textcolor{#4fc1ff}{\\sin}^{2}(\\textcolor{#e6edf3}{x}) \\, dx';
    assert.equal(
      stripTexColor(colored),
      '\\int_{0}^{\\pi} \\sin^{2}(x) \\, dx'
    );
    assert.equal(
      latexToWolfram(colored),
      'Integrate[Sin[x]^2, {x, 0, Pi}]'
    );

    const nestedColored =
      '\\textcolor{#4fc1ff}{\\frac{\\textcolor{#b5cea8}{1}}{\\textcolor{#e6edf3}{x} \\textcolor{#f97583}{+} \\textcolor{#b5cea8}{2}}}';
    assert.equal(latexToWolfram(nestedColored), '((1)/(x + 2))');
  });
});
