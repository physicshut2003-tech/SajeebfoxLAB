import test from 'node:test';
import assert from 'node:assert/strict';
import katex from 'katex';
import {
  MATH_STRUCTURE_CATEGORIES,
  MATRIX_BRACKET_OPTIONS,
  buildMatrixLatex,
  filterMathStructureCategories,
  toKatexPreviewLatex,
} from './mathStructures';
import { latexToWolfram } from '../engine/latexToWolfram';

test('all 6 categories A-F exist with complete interactive boxed templates', () => {
  const codes = MATH_STRUCTURE_CATEGORIES.map((c) => c.code);
  assert.deepEqual(codes, ['A', 'B', 'C', 'D', 'E', 'F']);

  const totalItems = MATH_STRUCTURE_CATEGORIES.reduce(
    (sum, cat) => sum + cat.items.length,
    0
  );
  assert.ok(totalItems >= 75, `Expected at least 75 2D structures, got ${totalItems}`);

  for (const cat of MATH_STRUCTURE_CATEGORIES) {
    for (const item of cat.items) {
      assert.ok(
        item.latex.includes('\\placeholder{}'),
        `Template "${item.id}" must include at least one \\placeholder{} slot`
      );
    }
  }
});

test('every 2D structure preview renders cleanly with KaTeX (throwOnError: true)', () => {
  for (const cat of MATH_STRUCTURE_CATEGORIES) {
    for (const item of cat.items) {
      const preview = toKatexPreviewLatex(item.latex, item.previewLatex);
      assert.doesNotThrow(() => {
        const html = katex.renderToString(preview, {
          throwOnError: true,
          displayMode: false,
        });
        assert.ok(html.includes('katex'), `Expected KaTeX output for ${item.id}`);
      }, `KaTeX failed to render template "${item.id}": ${preview}`);
    }
  }
});

test('dynamic matrix builder generates exact NxM placeholder grids for 1x1..6x6 and all 5 brackets', () => {
  for (const bracket of MATRIX_BRACKET_OPTIONS) {
    for (let r = 1; r <= 6; r++) {
      for (let c = 1; c <= 6; c++) {
        const tex = buildMatrixLatex(r, c, bracket.id);
        assert.ok(tex.startsWith(`\\begin{${bracket.id}}`));
        assert.ok(tex.endsWith(`\\end{${bracket.id}}`));
        const placeholderCount = (tex.match(/\\placeholder\{\}/g) ?? []).length;
        assert.equal(
          placeholderCount,
          r * c,
          `Expected ${r * c} placeholders for ${r}x${c} ${bracket.id}`
        );
        const preview = toKatexPreviewLatex(tex);
        assert.doesNotThrow(() => {
          katex.renderToString(preview, { throwOnError: true, displayMode: false });
        });
      }
    }
  }
  // Clamping out-of-range inputs
  assert.equal(buildMatrixLatex(0, 99, 'bmatrix'), buildMatrixLatex(1, 6, 'bmatrix'));
});

test('live search filters templates across categories by name and keywords', () => {
  const queries = [
    { q: 'fraction', expectedId: 'std-fraction' },
    { q: 'definite integral', expectedId: 'definite-integral' },
    { q: 'power', expectedId: 'power-exponent' },
    { q: 'matrix', expectedId: 'matrix-2x2' },
    { q: 'limit', expectedId: 'limit-standard' },
    { q: 'partial', expectedId: 'first-partial-op' },
    { q: 'piecewise', expectedId: 'piecewise-2' },
    { q: 'bra', expectedId: 'quantum-bra' },
  ];

  for (const { q, expectedId } of queries) {
    const filtered = filterMathStructureCategories(MATH_STRUCTURE_CATEGORIES, q);
    const ids = filtered.flatMap((c) => c.items.map((i) => i.id));
    assert.ok(
      ids.includes(expectedId),
      `Search "${q}" should match "${expectedId}", got: ${ids.join(', ')}`
    );
  }

  // Searching "partial" must return ONLY the 4 partial-derivative templates (no limits or Newton dot items)
  const partialMatches = filterMathStructureCategories(
    MATH_STRUCTURE_CATEGORIES,
    'partial'
  ).flatMap((c) => c.items.map((i) => i.id));
  assert.deepEqual(partialMatches, [
    'first-partial-op',
    'first-partial-leibniz',
    'nth-partial-deriv',
    'mixed-partial-deriv',
  ]);
});

test('no category leaves an orphan 1-column gap before any wide (col-span-2) button', () => {
  for (const cat of MATH_STRUCTURE_CATEGORIES) {
    let colOffset = 0;
    for (const item of cat.items) {
      if (item.wide) {
        assert.equal(
          colOffset,
          0,
          `Category "${cat.id}" has an orphan half-row before wide item "${item.id}"`
        );
      } else {
        colOffset = (colOffset + 1) % 2;
      }
    }
  }
});

test('latexToWolfram converts newly added 2D structures accurately', () => {
  assert.equal(
    latexToWolfram('1 + \\cfrac{1}{2 + \\cfrac{1}{3}}'),
    '1 + ((1)/(2 + ((1)/(3))))'
  );
  assert.equal(latexToWolfram('\\dddot{x}'), 'D[x[t], {t, 3}]');
  assert.equal(
    latexToWolfram('\\oiint_{S} E \\cdot d\\vec{A}'),
    'SurfaceIntegral[E, S]'
  );
  assert.equal(latexToWolfram('\\overbrace{x + 1}^{n}'), 'x + 1');
  assert.equal(latexToWolfram('\\underbrace{a + b}_{k}'), 'a + b');
  assert.equal(latexToWolfram('\\tilde{y}'), 'y');
  assert.equal(
    latexToWolfram('\\bigcup_{i=1}^{n} A'),
    'BigUnion[A, {i, 1, n}]'
  );
  assert.equal(
    latexToWolfram('\\sum x^2'),
    'Sum[x^2]'
  );
});
