import test from 'node:test';
import assert from 'node:assert/strict';
import {
  OPERATOR_SYMBOL_CATEGORIES,
  filterOperatorCategories,
} from './operatorsCatalog';

test('OPERATOR_SYMBOL_CATEGORIES contains all 8 required Step 2 categories with unique ids', () => {
  assert.equal(OPERATOR_SYMBOL_CATEGORIES.length, 8);

  const ids = new Set<string>();
  const itemIds = new Set<string>();
  let total = 0;

  for (const cat of OPERATOR_SYMBOL_CATEGORIES) {
    assert.ok(cat.id.length > 0);
    assert.ok(cat.title.length > 0);
    assert.ok(!ids.has(cat.id), `Duplicate category id: ${cat.id}`);
    ids.add(cat.id);

    for (const sg of cat.subgroups) {
      for (const item of sg.items) {
        total++;
        assert.ok(!itemIds.has(item.id), `Duplicate operator id: ${item.id}`);
        itemIds.add(item.id);
        assert.ok(item.glyph.length > 0, `Empty glyph on ${item.id}`);
        assert.ok(item.name.length > 0, `Empty name on ${item.id}`);
        assert.ok(item.latex.length > 0, `Empty latex on ${item.id}`);
        assert.ok(item.wolframName.length > 0, `Empty wolframName on ${item.id}`);
        assert.ok(item.insertCode.length > 0, `Empty insertCode on ${item.id}`);
        assert.ok(item.insertLatex.length > 0, `Empty insertLatex on ${item.id}`);
      }
    }
  }

  assert.ok(total >= 220, `Expected at least 220 symbols/operators, got ${total}`);
});

test('Every requested operator and symbol across all 8 categories is present', () => {
  const allGlyphs = new Set(
    OPERATOR_SYMBOL_CATEGORIES.flatMap((c) =>
      c.subgroups.flatMap((sg) => sg.items.map((i) => i.glyph))
    )
  );

  const requiredGlyphs = [
    // 1. Arithmetic & Algebraic
    '+', '-', '±', '∓', '×', '·', '÷', '/', '^', '!', '!!', '∝', '∘', '∗', '⋆', '∙', '†', '‡', '≀',
    // 2. Relations & Geometry
    '=', '≠', '≈', '≅', '≡', '≢', '∼', '≃', '≍', '≪', '≫', '<', '>', '≤', '≥',
    '≺', '≻', '⪯', '⪰', '≜', '≔', '≕', '⊥', '∥', '∦', '∠', '∡', '△', '□', '⊙',
    // 3. Arrows & Mappings
    '→', '←', '↔', '⇒', '⇐', '⇔', '↦', '↪', '↩', '↠', '↑', '↓', '↕', '⇑', '⇓', '⇕',
    '↗', '↘', '↙', '↖', '⇌', '⟹', '⟸', '⟺', '⇝',
    // 4. Set Theory & Number Systems
    '∈', '∉', '∋', '∌', '⊂', '⊃', '⊆', '⊇', '⊄', '⊊', '⊋', '∪', '∩', '∖', '⊎',
    '⊔', '⊓', '∅', '℘', 'ℵ', 'ℶ', 'ℕ', 'ℤ', 'ℚ', 'ℝ', 'ℂ', 'ℙ', 'ℍ',
    // 5. Logic & Quantifiers
    '∀', '∃', '∄', '¬', '∧', '∨', '⊻', '⊼', '⊽', '⊢', '⊣', '⊨', '⊤', '⊥', '∴', '∵', '∎',
    // 6. Calculus, Vector, Tensor & Physics
    '∂', '∇', '∫', '∬', '∭', '∮', '∯', '∑', '∏', '∐', '∞', '√', '∛', '∜',
    '⊕', '⊖', '⊗', '⊘', 'ℏ', 'ℓ', 'ℒ', 'ℱ', 'ℋ', '°', '′', 'Å',
    // 7. Greek Alphabet + Variants
    'α', 'β', 'γ', 'δ', 'ε', 'ϵ', 'ζ', 'η', 'θ', 'ϑ', 'ι', 'κ', 'λ', 'μ', 'ν',
    'ξ', 'ο', 'π', 'ϖ', 'ρ', 'ϱ', 'σ', 'ς', 'τ', 'υ', 'φ', 'ϕ', 'χ', 'ψ', 'ω',
    'Γ', 'Δ', 'Θ', 'Λ', 'Ξ', 'Π', 'Σ', 'Υ', 'Φ', 'Ψ', 'Ω',
    // 8. Wolfram Language Programming & Functional Operators
    '=', ':=', '=.', '==', '!=', '===', '=!=', '->', ':>', '/.', '//.', '&', '#', '##',
    '/@', '@@', '@@@', '//', '@', '@*', '/*', ';', ';;', '[[ ]]', '<| |>', '_', '__', '___',
    '/;', '?', '|', '+=', '-=', '*=', '/=', '++', '--', '%', '%%', '(* *)', '&&', '||', '!',
  ];

  for (const g of requiredGlyphs) {
    assert.ok(allGlyphs.has(g), `Missing required symbol/operator glyph: ${g}`);
  }
});

test('filterOperatorCategories searches by name, LaTeX, Wolfram name, Esc alias, and glyph', () => {
  const flatten = (cats: typeof OPERATOR_SYMBOL_CATEGORIES) =>
    cats.flatMap((c) => c.subgroups.flatMap((sg) => sg.items));

  const nablaMatches = flatten(filterOperatorCategories(OPERATOR_SYMBOL_CATEGORIES, 'nabla'));
  assert.ok(nablaMatches.some((i) => i.glyph === '∇'));

  const subsetMatches = flatten(filterOperatorCategories(OPERATOR_SYMBOL_CATEGORIES, 'subseteq'));
  assert.ok(subsetMatches.some((i) => i.glyph === '⊆'));

  const escMatches = flatten(filterOperatorCategories(OPERATOR_SYMBOL_CATEGORIES, 'hb'));
  assert.ok(escMatches.some((i) => i.glyph === 'ℏ'));

  const wfMatches = flatten(filterOperatorCategories(OPERATOR_SYMBOL_CATEGORIES, 'ReplaceRepeated'));
  assert.ok(wfMatches.some((i) => i.glyph === '//.'));

  const emptyQuery = filterOperatorCategories(OPERATOR_SYMBOL_CATEGORIES, '   ');
  assert.equal(emptyQuery.length, OPERATOR_SYMBOL_CATEGORIES.length);
});
