import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { WolframKernel } from './kernel';
import { findActiveFunctionCall } from './wolframHighlighter';
import { getAutocompleteContext } from './wolframAutocomplete';

const VIDEO_FIBONACCI_PROGRAM = `fibList = {};
n = 1;
While[Fibonacci[n] < 1500,
  AppendTo[fibList, Fibonacci[n]];
  n++
];
primeFibs = Select[DeleteDuplicates[fibList], PrimeQ]
Length[primeFibs]`;

describe('Wolfram Cloud reference video workflows', () => {
  it('evaluates the exact prime Fibonacci While program with two sequential Out[n]= results', () => {
    const kernel = new WolframKernel();
    const res = kernel.evaluateCell(VIDEO_FIBONACCI_PROGRAM);

    assert.equal(res.error, null);
    assert.equal(res.suppressed, false);
    assert.ok(res.outputs && res.outputs.length === 2, 'Expected 2 outputs');
    assert.equal(res.outputs![0].value.wolfram, '{2, 3, 5, 13, 89, 233}');
    assert.equal(res.outputs![1].value.wolfram, '6');
    assert.equal(
      res.outputs![1].executionNumber,
      res.outputs![0].executionNumber + 1
    );
  });

  it('gracefully yields {} and 0 when PrimeQ is mistyped as lowercase primeQ (like video 07:43)', () => {
    const kernel = new WolframKernel();
    const mistyped = VIDEO_FIBONACCI_PROGRAM.replace('PrimeQ', 'primeQ');
    const res = kernel.evaluateCell(mistyped);

    assert.equal(res.error, null);
    assert.ok(res.outputs && res.outputs.length === 2, 'Expected 2 outputs');
    assert.equal(res.outputs![0].value.wolfram, '{}');
    assert.equal(res.outputs![1].value.wolfram, '0');
  });

  it('locates innermost active function call and matching brackets for lime-green highlight', () => {
    const code = 'While[Fibonacci[n] < 1500, AppendTo[fibList, Fibonacci[n]]]';

    // Cursor inside `Fibonacci[n]`
    const fibPos = code.indexOf('Fibonacci[n]') + 10;
    const innerCall = findActiveFunctionCall(code, fibPos);
    assert.ok(innerCall);
    assert.equal(innerCall!.name, 'Fibonacci');
    assert.equal(code[innerCall!.openBracket!], '[');
    assert.equal(code[innerCall!.closeBracket!], ']');

    // Cursor on outer `While` condition after `Fibonacci[n]`
    const whileCondPos = code.indexOf('< 1500');
    const outerCall = findActiveFunctionCall(code, whileCondPos);
    assert.ok(outerCall);
    assert.equal(outerCall!.name, 'While');
    assert.equal(outerCall!.openBracket, 5);
    assert.equal(outerCall!.closeBracket, code.length - 1);
  });

  it('suggests local user variables (fibList, primeFibs) alongside built-ins in autocomplete', () => {
    const code = 'fibList = {};\nAppendTo[fibL';
    const ctx = getAutocompleteContext(code, code.length, 8, ['primeFibs']);
    assert.ok(ctx);
    assert.ok(
      ctx!.matches.some((m) => m.name === 'fibList' && m.kind === 'symbol'),
      'Expected fibList in autocomplete suggestions'
    );

    const code2 = 'DeleteDup';
    const ctx2 = getAutocompleteContext(code2, code2.length, 8, []);
    assert.ok(ctx2);
    assert.ok(
      ctx2!.matches.some((m) => m.name === 'DeleteDuplicates'),
      'Expected DeleteDuplicates in autocomplete suggestions'
    );
  });
});
