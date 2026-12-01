import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAutoCloseBracketEdit,
  computeEnterEdit,
  computePairedBackspaceEdit,
  computeTabEdit,
  getCursorLineNumber,
  joinMathLines,
  splitMathLines,
  splitTopLevelWolframChunks,
} from './multilineHelpers';
import { WolframKernel } from './kernel';
import { latexToWolfram, wolframToLatex } from './latexToWolfram';
import { validateWolframLive } from './liveValidator';

describe('Multiline Wolfram Editing & Evaluation', () => {
  it('splits sequential newline-separated statements with exact line offsets', () => {
    const code = [
      'a = 2;',
      'f[x_] := a Sin[x]',
      'Plot[f[x], {x, -Pi, Pi}]',
    ].join('\n');

    const chunks = splitTopLevelWolframChunks(code);
    assert.equal(chunks.length, 3);
    assert.deepEqual(chunks[0], { source: 'a = 2;', startLineOffset: 0 });
    assert.deepEqual(chunks[1], { source: 'f[x_] := a Sin[x]', startLineOffset: 1 });
    assert.deepEqual(chunks[2], {
      source: 'Plot[f[x], {x, -Pi, Pi}]',
      startLineOffset: 2,
    });
  });

  it('keeps multi-line bracketed expressions and continuation operators grouped together', () => {
    const code = [
      'f[x_] :=',
      '  2 Sin[x] +',
      '  Cos[x]',
      'Plot[',
      '  f[x],',
      '  {x, -Pi, Pi}',
      ']',
    ].join('\n');

    const chunks = splitTopLevelWolframChunks(code);
    assert.equal(chunks.length, 2);
    assert.equal(chunks[0].startLineOffset, 0);
    assert.ok(chunks[0].source.includes('2 Sin[x] +'));
    assert.equal(chunks[1].startLineOffset, 3);
    assert.ok(chunks[1].source.startsWith('Plot['));
  });

  it('evaluates multiline variable, SetDelayed function, and Plot sequentially in one cell', () => {
    const kernel = new WolframKernel();
    const res = kernel.evaluateCell(
      ['a = 2;', 'f[x_] := a Sin[x]', 'Plot[f[x], {x, -Pi, Pi}]'].join('\n')
    );

    assert.equal(res.error, null);
    assert.equal(res.suppressed, false);
    assert.equal(res.value?.kind, 'plot');
    assert.equal(res.value?.plotData?.kind, 'plot2d');

    // Verify definitions persisted in kernel session for subsequent cells
    const followUp = kernel.evaluateCell('f[Pi/2]');
    assert.equal(followUp.error, null);
    assert.equal(followUp.value?.wolfram, '2');
  });

  it('evaluates multiline symbolic arithmetic without requiring semicolons', () => {
    const kernel = new WolframKernel();
    const res = kernel.evaluateCell(['x = 3', 'y = 4', 'Sqrt[x^2 + y^2]'].join('\n'));
    assert.equal(res.error, null);
    assert.equal(res.value?.wolfram, '5');
  });

  it('reports accurate line numbers for syntax errors on later lines of a multiline cell', () => {
    const kernel = new WolframKernel();
    const res = kernel.evaluateCell(['a = 2', 'b = 3', 'Sin[a + b'].join('\n'));
    assert.ok(res.error);
    assert.equal(res.diagnostic?.line, 3);
  });

  it('smart-indents on Enter after [, {, (, and := and preserves existing indentation', () => {
    // After open bracket `[`
    const r1 = computeEnterEdit('Plot[', 5, 5);
    assert.equal(r1.code, 'Plot[\n  ');
    assert.equal(r1.cursor, 8);

    // After SetDelayed `:=`
    const r2 = computeEnterEdit('f[x_] :=', 8, 8);
    assert.equal(r2.code, 'f[x_] :=\n  ');
    assert.equal(r2.cursor, 11);

    // Preserves 2-space indent on regular line
    const r3 = computeEnterEdit('  a = 2;', 8, 8);
    assert.equal(r3.code, '  a = 2;\n  ');
    assert.equal(r3.cursor, 11);

    // Expands cleanly between matching brackets `Plot[|]`
    const r4 = computeEnterEdit('Plot[]', 5, 5);
    assert.equal(r4.code, 'Plot[\n  \n]');
    assert.equal(r4.cursor, 8);
  });

  it('inserts 2 spaces on Tab and unindents on Shift+Tab', () => {
    const t1 = computeTabEdit('Sin[x]', 0, 0, false);
    assert.equal(t1.code, '  Sin[x]');
    assert.equal(t1.cursor, 2);

    const t2 = computeTabEdit('  Sin[x]', 5, 5, true);
    assert.equal(t2.code, 'Sin[x]');
    assert.equal(t2.cursor, 3);
  });

  it('auto-closes [], {}, (), skips duplicate closers, handles paired Backspace, and tracks active line', () => {
    // Auto-close `[`
    const a1 = computeAutoCloseBracketEdit('Sin', 3, 3, '[');
    assert.deepEqual(a1, { code: 'Sin[]', cursor: 4 });

    // Auto-close `{` wrapping selection
    const a2 = computeAutoCloseBracketEdit('x, 0, Pi', 0, 8, '{');
    assert.deepEqual(a2, { code: '{x, 0, Pi}', cursor: 9 });

    // Auto-close `(`
    const a3 = computeAutoCloseBracketEdit('2 ', 2, 2, '(');
    assert.deepEqual(a3, { code: '2 ()', cursor: 3 });

    // Skip over matching closer `]`
    const a4 = computeAutoCloseBracketEdit('Sin[x]', 5, 5, ']');
    assert.deepEqual(a4, { code: 'Sin[x]', cursor: 6 });

    // Paired Backspace inside empty `[]`
    const b1 = computePairedBackspaceEdit('Sin[]', 4, 4);
    assert.deepEqual(b1, { code: 'Sin', cursor: 3 });

    // Active line number tracking
    const multi = 'a = 2;\nf[x_] := a Sin[x]\nPlot[f[x], {x, 0, Pi}]';
    assert.equal(getCursorLineNumber(multi, 0), 1);
    assert.equal(getCursorLineNumber(multi, 7), 2);
    assert.equal(getCursorLineNumber(multi, multi.length), 3);
  });

  it('converts multiline 2D Math LaTeX <-> Wolfram line-by-line and validates cleanly', () => {
    const latex = joinMathLines(['a = 2', '\\frac{a^{2} + 1}{5}']);
    assert.deepEqual(splitMathLines(latex), ['a = 2', '\\frac{a^{2} + 1}{5}']);

    const wolfram = latexToWolfram(latex);
    assert.equal(wolfram.split('\n').length, 2);
    assert.equal(wolfram.split('\n')[0].trim(), 'a = 2');

    const kernel = new WolframKernel();
    const res = kernel.evaluateCell(wolfram);
    assert.equal(res.error, null);
    assert.equal(res.value?.wolfram, '1');

    const backToLatex = wolframToLatex('a = 2\nSin[x]^2');
    assert.equal(backToLatex.split('\n').length, 2);
    assert.equal(backToLatex.split('\n')[0], 'a = 2');

    const validation = validateWolframLive(
      ['a = 2;', 'f[x_] := a Sin[x]', 'Plot[f[x], {x, -Pi, Pi}]'].join('\n'),
      { inputMode: 'code' }
    );
    assert.equal(validation.status, 'valid');
  });
});
