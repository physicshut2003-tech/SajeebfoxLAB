import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  escapeHtml,
  highlightWolframHtml,
  tokenizeWolfram,
} from './wolframHighlighter';
import {
  applyAutocompleteSelection,
  getAutocompleteContext,
} from './wolframAutocomplete';

describe('VS Code Wolfram Syntax Highlighter', () => {
  it('tokenizes comments, strings, built-in functions, constants, numbers, operators, brackets, and variables in a single pass', () => {
    const src =
      '(* nested (* note *) *)\nf[x_] := Plot[Sin[x] + 2 Pi, {x, 0, "hi \\"there\\""}]';
    const tokens = tokenizeWolfram(src);

    // Lossless round-trip: concatenating all token values reproduces exact source
    assert.equal(
      tokens.map((t) => t.value).join(''),
      src
    );

    assert.deepEqual(tokens[0], {
      type: 'comment',
      value: '(* nested (* note *) *)',
    });

    const fnNames = tokens
      .filter((t) => t.type === 'function')
      .map((t) => t.value);
    assert.deepEqual(fnNames, ['Plot', 'Sin']);

    const constants = tokens
      .filter((t) => t.type === 'constant')
      .map((t) => t.value);
    assert.deepEqual(constants, ['2', 'Pi', '0']);

    const strings = tokens
      .filter((t) => t.type === 'string')
      .map((t) => t.value);
    assert.deepEqual(strings, ['"hi \\"there\\""']);

    const ops = tokens
      .filter((t) => t.type === 'operator')
      .map((t) => t.value);
    assert.ok(ops.includes(':='));
    assert.ok(ops.includes('+'));
  });

  it('assigns 3-level bracket pair colorization across nested [], {}, ()', () => {
    const src = 'Manipulate[Plot[{Sin[x]}, (a + b)], {x, 0, Pi}]';
    const brackets = tokenizeWolfram(src)
      .filter((t) => t.type.startsWith('bracket-'))
      .map((t) => `${t.value}:${t.type}`);

    assert.deepEqual(brackets, [
      '[:bracket-0',
      '[:bracket-1',
      '{:bracket-2',
      '[:bracket-0',
      ']:bracket-0',
      '}:bracket-2',
      '(:bracket-2',
      '):bracket-2',
      ']:bracket-1',
      '{:bracket-1',
      '}:bracket-1',
      ']:bracket-0',
    ]);
  });

  it('escapes &, <, > safely in HTML output without corrupting generated span tags and pads trailing newline', () => {
    const src = 'a < b && c > d\n';
    assert.equal(escapeHtml('a < b & c > d'), 'a &lt; b &amp; c &gt; d');

    const html = highlightWolframHtml(src);
    assert.ok(html.includes('&lt;'));
    assert.ok(html.includes('&gt;'));
    assert.ok(html.includes('&amp;&amp;'));
    // Must not double-escape generated span tags
    assert.ok(html.includes('<span class="syn-operator">&lt;</span>'));
    assert.ok(html.endsWith('\n '));
  });
});

describe('VS Code Wolfram Autocomplete Engine', () => {
  it('triggers on 2+ letters and matches Wolfram commands with usage hints', () => {
    const ctxIn = getAutocompleteContext('In', 2);
    assert.ok(ctxIn);
    assert.equal(ctxIn.matches[0].name, 'Integrate');
    assert.ok(ctxIn.matches.some((m) => m.name === 'Inverse'));

    const ctxPl = getAutocompleteContext('Pl', 2);
    assert.ok(ctxPl);
    assert.equal(ctxPl.matches[0].name, 'Plot');
    assert.ok(ctxPl.matches.some((m) => m.name === 'Plot3D'));

    const ctxDs = getAutocompleteContext('DS', 2);
    assert.ok(ctxDs);
    assert.equal(ctxDs.matches[0].name, 'DSolve');

    // Case-insensitive matching works too (e.g. "ma" -> Manipulate first)
    const ctxMa = getAutocompleteContext('ma', 2);
    assert.ok(ctxMa);
    assert.equal(ctxMa.matches[0].name, 'Manipulate');

    // Single character does NOT trigger
    assert.equal(getAutocompleteContext('I', 1), null);
  });

  it('does not trigger inside comments or strings', () => {
    assert.equal(getAutocompleteContext('(* Plot', 7), null);
    assert.equal(getAutocompleteContext('"Integrate', 10), null);
  });

  it('inserts command with cursor inside [] and avoids duplicating existing [', () => {
    const integrateItem = getAutocompleteContext('In', 2)!.matches.find(
      (m) => m.name === 'Integrate'
    )!;

    const inserted = applyAutocompleteSelection('a + In', 4, 6, integrateItem);
    assert.equal(inserted.code, 'a + Integrate[]');
    assert.equal(inserted.cursor, 'a + Integrate['.length);

    // If `[` already exists right after the prefix, do not double it
    const existingBracket = applyAutocompleteSelection(
      'In[x, x]',
      0,
      2,
      integrateItem
    );
    assert.equal(existingBracket.code, 'Integrate[x, x]');
    assert.equal(existingBracket.cursor, 'Integrate['.length);
  });
});
