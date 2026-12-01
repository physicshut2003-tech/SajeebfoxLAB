/**
 * Complete Universal Operator & Symbol Encyclopedia for Sajeeb FOX LAB.
 * Covers all 8 mathematical, physical, Greek, and Wolfram Language operator
 * categories with full metadata: Symbol Name | LaTeX | Wolfram Name | Esc Alias.
 */

export interface OperatorSymbolItem {
  id: string;
  /** Visible glyph/label rendered on the palette button */
  glyph: string;
  /** Human-readable symbol name */
  name: string;
  /** LaTeX command or notation */
  latex: string;
  /** Canonical Wolfram Language name / FullForm */
  wolframName: string;
  /** Wolfram Esc ... Esc alias (when applicable) */
  escAlias?: string;
  /** String inserted into Code Mode (<textarea>) */
  insertCode: string;
  /** LaTeX inserted into 2D Math Mode (<math-field>) */
  insertLatex: string;
  /** Optional cursor offset inside insertCode for bracket pairs */
  cursorOffset?: number;
  /** Extra search terms */
  keywords?: string[];
  /** Use monospace styling on the button (for multi-char Wolfram operators) */
  isCodeOp?: boolean;
}

export interface OperatorSymbolSubgroup {
  title?: string;
  items: OperatorSymbolItem[];
}

export interface OperatorSymbolCategory {
  id: string;
  index: number;
  title: string;
  subtitle: string;
  subgroups: OperatorSymbolSubgroup[];
}

interface OpInput {
  glyph: string;
  name: string;
  latex: string;
  wolframName: string;
  escAlias?: string;
  insertCode?: string;
  insertLatex?: string;
  cursorOffset?: number;
  keywords?: string[];
  isCodeOp?: boolean;
}

function makeOp(catPrefix: string, idx: number, spec: OpInput): OperatorSymbolItem {
  const slug = spec.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return {
    id: `${catPrefix}-${idx}-${slug}`,
    glyph: spec.glyph,
    name: spec.name,
    latex: spec.latex,
    wolframName: spec.wolframName,
    escAlias: spec.escAlias,
    insertCode: spec.insertCode ?? spec.glyph,
    insertLatex: spec.insertLatex ?? spec.latex,
    cursorOffset: spec.cursorOffset,
    keywords: spec.keywords,
    isCodeOp: spec.isCodeOp,
  };
}

export const OPERATOR_SYMBOL_CATEGORIES: OperatorSymbolCategory[] = [
  // =========================================================================
  // 1. Arithmetic & Algebraic Operators
  // =========================================================================
  {
    id: 'arithmetic-algebraic',
    index: 1,
    title: 'Arithmetic & Algebraic Operators',
    subtitle: 'Basic arithmetic, powers, factorials, composition & adjoints',
    subgroups: [
      {
        items: [
          makeOp('arith', 1, { glyph: '+', name: 'Plus', latex: '+', wolframName: 'Plus', escAlias: '+', insertCode: ' + ', insertLatex: '+' }),
          makeOp('arith', 2, { glyph: '-', name: 'Minus', latex: '-', wolframName: 'Subtract', escAlias: '-', insertCode: ' - ', insertLatex: '-' }),
          makeOp('arith', 3, { glyph: '±', name: 'Plus-Minus', latex: '\\pm', wolframName: 'PlusMinus', escAlias: '+-', insertCode: ' ± ', insertLatex: '\\pm' }),
          makeOp('arith', 4, { glyph: '∓', name: 'Minus-Plus', latex: '\\mp', wolframName: 'MinusPlus', escAlias: '-+', insertCode: ' ∓ ', insertLatex: '\\mp' }),
          makeOp('arith', 5, { glyph: '×', name: 'Times / Cross', latex: '\\times', wolframName: 'Times / Cross', escAlias: '*', insertCode: ' × ', insertLatex: '\\times' }),
          makeOp('arith', 6, { glyph: '·', name: 'Center Dot', latex: '\\cdot', wolframName: 'CenterDot', escAlias: '.', insertCode: ' * ', insertLatex: '\\cdot' }),
          makeOp('arith', 7, { glyph: '÷', name: 'Divide', latex: '\\div', wolframName: 'Divide', escAlias: 'div', insertCode: ' / ', insertLatex: '\\div' }),
          makeOp('arith', 8, { glyph: '/', name: 'Slash Division', latex: '/', wolframName: 'Divide', escAlias: '/', insertCode: '/', insertLatex: '\\frac{\\placeholder{}}{\\placeholder{}}' }),
          makeOp('arith', 9, { glyph: '^', name: 'Power / Caret', latex: '^', wolframName: 'Power', escAlias: '^', insertCode: '^', insertLatex: '^{\\placeholder{}}' }),
          makeOp('arith', 10, { glyph: '!', name: 'Factorial', latex: '!', wolframName: 'Factorial', escAlias: '!', insertCode: '!', insertLatex: '!' }),
          makeOp('arith', 11, { glyph: '!!', name: 'Double Factorial', latex: '!!', wolframName: 'Factorial2', escAlias: '!!', insertCode: '!!', insertLatex: '!!' }),
          makeOp('arith', 12, { glyph: '∝', name: 'Proportional To', latex: '\\propto', wolframName: 'Proportional', escAlias: 'prop', insertCode: ' ∝ ', insertLatex: '\\propto' }),
          makeOp('arith', 13, { glyph: '∘', name: 'Function Composition', latex: '\\circ', wolframName: 'SmallCircle', escAlias: 'sc', insertCode: ' ∘ ', insertLatex: '\\circ' }),
          makeOp('arith', 14, { glyph: '∗', name: 'Asterisk / Convolution', latex: '\\ast', wolframName: 'Asterisk', escAlias: 'ast', insertCode: ' ∗ ', insertLatex: '\\ast', keywords: ['convolution'] }),
          makeOp('arith', 15, { glyph: '⋆', name: 'Star Operator', latex: '\\star', wolframName: 'Star', escAlias: 'star', insertCode: ' ⋆ ', insertLatex: '\\star' }),
          makeOp('arith', 16, { glyph: '∙', name: 'Bullet Operator', latex: '\\bullet', wolframName: 'Bullet', escAlias: 'bu', insertCode: ' ∙ ', insertLatex: '\\bullet' }),
          makeOp('arith', 17, { glyph: '†', name: 'Dagger / Hermitian Adjoint', latex: '\\dagger', wolframName: 'ConjugateTranspose', escAlias: 'dg', insertCode: '†', insertLatex: '^{\\dagger}', keywords: ['hermitian', 'adjoint'] }),
          makeOp('arith', 18, { glyph: '‡', name: 'Double Dagger', latex: '\\ddagger', wolframName: 'DoubleDagger', escAlias: 'ddg', insertCode: '‡', insertLatex: '\\ddagger' }),
          makeOp('arith', 19, { glyph: '≀', name: 'Wreath Product', latex: '\\wr', wolframName: 'WreathProduct', escAlias: 'wr', insertCode: ' ≀ ', insertLatex: '\\wr' }),
        ],
      },
    ],
  },

  // =========================================================================
  // 2. Relations, Equalities & Geometry
  // =========================================================================
  {
    id: 'relations-geometry',
    index: 2,
    title: 'Relations, Equalities & Geometry',
    subtitle: 'Comparisons, equivalence, precedence, definitions & geometric relations',
    subgroups: [
      {
        items: [
          makeOp('rel', 1, { glyph: '=', name: 'Equals', latex: '=', wolframName: 'Equal / Set', escAlias: '=', insertCode: ' == ', insertLatex: '=' }),
          makeOp('rel', 2, { glyph: '≠', name: 'Not Equal', latex: '\\neq', wolframName: 'Unequal', escAlias: '!=', insertCode: ' != ', insertLatex: '\\neq' }),
          makeOp('rel', 3, { glyph: '≈', name: 'Approximately Equal', latex: '\\approx', wolframName: 'TildeTilde', escAlias: '~~', insertCode: ' ≈ ', insertLatex: '\\approx' }),
          makeOp('rel', 4, { glyph: '≅', name: 'Congruent / Isomorphic', latex: '\\cong', wolframName: 'TildeFullEqual', escAlias: '~==', insertCode: ' ≅ ', insertLatex: '\\cong', keywords: ['isomorphic'] }),
          makeOp('rel', 5, { glyph: '≡', name: 'Identical / Congruent Mod', latex: '\\equiv', wolframName: 'Congruent', escAlias: '===', insertCode: ' ≡ ', insertLatex: '\\equiv' }),
          makeOp('rel', 6, { glyph: '≢', name: 'Not Congruent', latex: '\\not\\equiv', wolframName: 'NotCongruent', escAlias: '!===', insertCode: ' ≢ ', insertLatex: '\\not\\equiv' }),
          makeOp('rel', 7, { glyph: '∼', name: 'Similar / Distributed As', latex: '\\sim', wolframName: 'Tilde', escAlias: '~', insertCode: ' ∼ ', insertLatex: '\\sim' }),
          makeOp('rel', 8, { glyph: '≃', name: 'Asymptotically Equal', latex: '\\simeq', wolframName: 'TildeEqual', escAlias: '~=', insertCode: ' ≃ ', insertLatex: '\\simeq' }),
          makeOp('rel', 9, { glyph: '≍', name: 'Equivalent To (Asymp)', latex: '\\asymp', wolframName: 'CupCap', escAlias: 'asymp', insertCode: ' ≍ ', insertLatex: '\\asymp' }),
          makeOp('rel', 10, { glyph: '≪', name: 'Much Less Than', latex: '\\ll', wolframName: 'NestedLessLess', escAlias: '<<', insertCode: ' ≪ ', insertLatex: '\\ll' }),
          makeOp('rel', 11, { glyph: '≫', name: 'Much Greater Than', latex: '\\gg', wolframName: 'NestedGreaterGreater', escAlias: '>>', insertCode: ' ≫ ', insertLatex: '\\gg' }),
          makeOp('rel', 12, { glyph: '<', name: 'Less Than', latex: '<', wolframName: 'Less', escAlias: '<', insertCode: ' < ', insertLatex: '<' }),
          makeOp('rel', 13, { glyph: '>', name: 'Greater Than', latex: '>', wolframName: 'Greater', escAlias: '>', insertCode: ' > ', insertLatex: '>' }),
          makeOp('rel', 14, { glyph: '≤', name: 'Less Than or Equal', latex: '\\le', wolframName: 'LessEqual', escAlias: '<=', insertCode: ' <= ', insertLatex: '\\le' }),
          makeOp('rel', 15, { glyph: '≥', name: 'Greater Than or Equal', latex: '\\ge', wolframName: 'GreaterEqual', escAlias: '>=', insertCode: ' >= ', insertLatex: '\\ge' }),
          makeOp('rel', 16, { glyph: '≺', name: 'Precedes', latex: '\\prec', wolframName: 'Precedes', escAlias: 'prec', insertCode: ' ≺ ', insertLatex: '\\prec' }),
          makeOp('rel', 17, { glyph: '≻', name: 'Succeeds', latex: '\\succ', wolframName: 'Succeeds', escAlias: 'succ', insertCode: ' ≻ ', insertLatex: '\\succ' }),
          makeOp('rel', 18, { glyph: '⪯', name: 'Precedes or Equal', latex: '\\preceq', wolframName: 'PrecedesSlantEqual', escAlias: 'preceq', insertCode: ' ⪯ ', insertLatex: '\\preceq' }),
          makeOp('rel', 19, { glyph: '⪰', name: 'Succeeds or Equal', latex: '\\succeq', wolframName: 'SucceedsSlantEqual', escAlias: 'succeq', insertCode: ' ⪰ ', insertLatex: '\\succeq' }),
          makeOp('rel', 20, { glyph: '≜', name: 'Delta Equal (Defined As)', latex: '\\triangleq', wolframName: 'DeltaEqual', escAlias: 'deq', insertCode: ' ≜ ', insertLatex: '\\triangleq' }),
          makeOp('rel', 21, { glyph: '≔', name: 'Colon Equals (Defined As)', latex: '\\coloneqq', wolframName: 'ColonEqual', escAlias: ':=', insertCode: ' ≔ ', insertLatex: '\\coloneqq' }),
          makeOp('rel', 22, { glyph: '≕', name: 'Equals Colon', latex: '\\eqqcolon', wolframName: 'EqualColon', escAlias: '=:', insertCode: ' ≕ ', insertLatex: '\\eqqcolon' }),
          makeOp('rel', 23, { glyph: '⊥', name: 'Perpendicular / Orthogonal', latex: '\\perp', wolframName: 'Perpendicular', escAlias: 'perp', insertCode: ' ⊥ ', insertLatex: '\\perp', keywords: ['orthogonal'] }),
          makeOp('rel', 24, { glyph: '∥', name: 'Parallel To', latex: '\\parallel', wolframName: 'DoubleVerticalBar', escAlias: '||', insertCode: ' ∥ ', insertLatex: '\\parallel' }),
          makeOp('rel', 25, { glyph: '∦', name: 'Not Parallel To', latex: '\\nparallel', wolframName: 'NotDoubleVerticalBar', escAlias: '!||', insertCode: ' ∦ ', insertLatex: '\\nparallel' }),
          makeOp('rel', 26, { glyph: '∠', name: 'Angle', latex: '\\angle', wolframName: 'Angle', escAlias: 'ang', insertCode: '∠', insertLatex: '\\angle' }),
          makeOp('rel', 27, { glyph: '∡', name: 'Measured Angle', latex: '\\measuredangle', wolframName: 'MeasuredAngle', escAlias: 'mang', insertCode: '∡', insertLatex: '\\measuredangle' }),
          makeOp('rel', 28, { glyph: '△', name: 'Triangle', latex: '\\triangle', wolframName: 'Triangle', escAlias: 'tri', insertCode: '△', insertLatex: '\\triangle' }),
          makeOp('rel', 29, { glyph: '□', name: 'Square / Box', latex: '\\square', wolframName: 'Square', escAlias: 'sq', insertCode: '□', insertLatex: '\\square' }),
          makeOp('rel', 30, { glyph: '⊙', name: 'Circled Dot', latex: '\\odot', wolframName: 'CircleDot', escAlias: 'c.', insertCode: ' ⊙ ', insertLatex: '\\odot' }),
        ],
      },
    ],
  },

  // =========================================================================
  // 3. Arrows & Mappings (All Directions & Styles)
  // =========================================================================
  {
    id: 'arrows-mappings',
    index: 3,
    title: 'Arrows & Mappings',
    subtitle: 'Rule arrows, implications, maps, equilibrium & directional arrows',
    subgroups: [
      {
        items: [
          makeOp('arr', 1, { glyph: '→', name: 'Right Arrow / To / Rule', latex: '\\to', wolframName: 'Rule', escAlias: '->', insertCode: ' -> ', insertLatex: '\\to' }),
          makeOp('arr', 2, { glyph: '←', name: 'Left Arrow', latex: '\\leftarrow', wolframName: 'LeftArrow', escAlias: '<-', insertCode: ' ← ', insertLatex: '\\leftarrow' }),
          makeOp('arr', 3, { glyph: '↔', name: 'Left-Right Arrow', latex: '\\leftrightarrow', wolframName: 'LeftRightArrow', escAlias: '<->', insertCode: ' ↔ ', insertLatex: '\\leftrightarrow' }),
          makeOp('arr', 4, { glyph: '⇒', name: 'Implies / Double Right', latex: '\\Rightarrow', wolframName: 'Implies', escAlias: '=>', insertCode: ' ⇒ ', insertLatex: '\\Rightarrow' }),
          makeOp('arr', 5, { glyph: '⇐', name: 'Implied By / Double Left', latex: '\\Leftarrow', wolframName: 'DoubleLeftArrow', escAlias: '<=', insertCode: ' ⇐ ', insertLatex: '\\Leftarrow' }),
          makeOp('arr', 6, { glyph: '⇔', name: 'If and Only If (Equivalent)', latex: '\\Leftrightarrow', wolframName: 'Equivalent', escAlias: '<=>', insertCode: ' ⇔ ', insertLatex: '\\Leftrightarrow', keywords: ['iff'] }),
          makeOp('arr', 7, { glyph: '↦', name: 'Maps To', latex: '\\mapsto', wolframName: 'Function', escAlias: '|->', insertCode: ' ↦ ', insertLatex: '\\mapsto' }),
          makeOp('arr', 8, { glyph: '↪', name: 'Right Hook Arrow (Injection)', latex: '\\hookrightarrow', wolframName: 'RightHookArrow', escAlias: 'hookr', insertCode: ' ↪ ', insertLatex: '\\hookrightarrow', keywords: ['injection', 'embedding'] }),
          makeOp('arr', 9, { glyph: '↩', name: 'Left Hook Arrow', latex: '\\hookleftarrow', wolframName: 'LeftHookArrow', escAlias: 'hookl', insertCode: ' ↩ ', insertLatex: '\\hookleftarrow' }),
          makeOp('arr', 10, { glyph: '↠', name: 'Two-Headed Right Arrow (Surjection)', latex: '\\twoheadrightarrow', wolframName: 'TwoHeadRightArrow', escAlias: '->>', insertCode: ' ↠ ', insertLatex: '\\twoheadrightarrow', keywords: ['surjection'] }),
          makeOp('arr', 11, { glyph: '↑', name: 'Up Arrow', latex: '\\uparrow', wolframName: 'UpArrow', escAlias: 'ua', insertCode: ' ↑ ', insertLatex: '\\uparrow' }),
          makeOp('arr', 12, { glyph: '↓', name: 'Down Arrow', latex: '\\downarrow', wolframName: 'DownArrow', escAlias: 'da', insertCode: ' ↓ ', insertLatex: '\\downarrow' }),
          makeOp('arr', 13, { glyph: '↕', name: 'Up-Down Arrow', latex: '\\updownarrow', wolframName: 'UpDownArrow', escAlias: 'uda', insertCode: ' ↕ ', insertLatex: '\\updownarrow' }),
          makeOp('arr', 14, { glyph: '⇑', name: 'Double Up Arrow', latex: '\\Uparrow', wolframName: 'DoubleUpArrow', escAlias: 'Ua', insertCode: ' ⇑ ', insertLatex: '\\Uparrow' }),
          makeOp('arr', 15, { glyph: '⇓', name: 'Double Down Arrow', latex: '\\Downarrow', wolframName: 'DoubleDownArrow', escAlias: 'Da', insertCode: ' ⇓ ', insertLatex: '\\Downarrow' }),
          makeOp('arr', 16, { glyph: '⇕', name: 'Double Up-Down Arrow', latex: '\\Updownarrow', wolframName: 'DoubleUpDownArrow', escAlias: 'Uda', insertCode: ' ⇕ ', insertLatex: '\\Updownarrow' }),
          makeOp('arr', 17, { glyph: '↗', name: 'Northeast Arrow', latex: '\\nearrow', wolframName: 'UpperRightArrow', escAlias: 'nearr', insertCode: ' ↗ ', insertLatex: '\\nearrow' }),
          makeOp('arr', 18, { glyph: '↘', name: 'Southeast Arrow', latex: '\\searrow', wolframName: 'LowerRightArrow', escAlias: 'searr', insertCode: ' ↘ ', insertLatex: '\\searrow' }),
          makeOp('arr', 19, { glyph: '↙', name: 'Southwest Arrow', latex: '\\swarrow', wolframName: 'LowerLeftArrow', escAlias: 'swarr', insertCode: ' ↙ ', insertLatex: '\\swarrow' }),
          makeOp('arr', 20, { glyph: '↖', name: 'Northwest Arrow', latex: '\\nwarrow', wolframName: 'UpperLeftArrow', escAlias: 'nwarr', insertCode: ' ↖ ', insertLatex: '\\nwarrow' }),
          makeOp('arr', 21, { glyph: '⇌', name: 'Equilibrium Harpoons', latex: '\\rightleftharpoons', wolframName: 'Equilibrium', escAlias: 'eq', insertCode: ' ⇌ ', insertLatex: '\\rightleftharpoons', keywords: ['chemistry', 'reversible'] }),
          makeOp('arr', 22, { glyph: '⟹', name: 'Long Double Right Arrow', latex: '\\Longrightarrow', wolframName: 'DoubleLongRightArrow', escAlias: '==>', insertCode: ' ⟹ ', insertLatex: '\\Longrightarrow' }),
          makeOp('arr', 23, { glyph: '⟸', name: 'Long Double Left Arrow', latex: '\\Longleftarrow', wolframName: 'DoubleLongLeftArrow', escAlias: '<==', insertCode: ' ⟸ ', insertLatex: '\\Longleftarrow' }),
          makeOp('arr', 24, { glyph: '⟺', name: 'Long Double Left-Right Arrow', latex: '\\Longleftrightarrow', wolframName: 'DoubleLongLeftRightArrow', escAlias: '<==>', insertCode: ' ⟺ ', insertLatex: '\\Longleftrightarrow' }),
          makeOp('arr', 25, { glyph: '⇝', name: 'Right Squiggle Arrow (Leads To)', latex: '\\leadsto', wolframName: 'RightSquiggleArrow', escAlias: '~>', insertCode: ' ⇝ ', insertLatex: '\\leadsto' }),
        ],
      },
    ],
  },

  // =========================================================================
  // 4. Set Theory, Cardinality & Number Systems
  // =========================================================================
  {
    id: 'set-theory-numbers',
    index: 4,
    title: 'Set Theory, Cardinality & Number Systems',
    subtitle: 'Membership, subsets, set algebra, cardinals & blackboard number fields',
    subgroups: [
      {
        items: [
          makeOp('set', 1, { glyph: '∈', name: 'Element Of', latex: '\\in', wolframName: 'Element', escAlias: 'el', insertCode: ' ∈ ', insertLatex: '\\in' }),
          makeOp('set', 2, { glyph: '∉', name: 'Not Element Of', latex: '\\notin', wolframName: 'NotElement', escAlias: '!el', insertCode: ' ∉ ', insertLatex: '\\notin' }),
          makeOp('set', 3, { glyph: '∋', name: 'Contains As Member', latex: '\\ni', wolframName: 'ReverseElement', escAlias: 'mem', insertCode: ' ∋ ', insertLatex: '\\ni' }),
          makeOp('set', 4, { glyph: '∌', name: 'Does Not Contain Member', latex: '\\not\\ni', wolframName: 'NotReverseElement', escAlias: '!mem', insertCode: ' ∌ ', insertLatex: '\\not\\ni' }),
          makeOp('set', 5, { glyph: '⊂', name: 'Proper Subset', latex: '\\subset', wolframName: 'Subset', escAlias: 'sub', insertCode: ' ⊂ ', insertLatex: '\\subset' }),
          makeOp('set', 6, { glyph: '⊃', name: 'Proper Superset', latex: '\\supset', wolframName: 'Superset', escAlias: 'sup', insertCode: ' ⊃ ', insertLatex: '\\supset' }),
          makeOp('set', 7, { glyph: '⊆', name: 'Subset or Equal', latex: '\\subseteq', wolframName: 'SubsetEqual', escAlias: 'sub=', insertCode: ' ⊆ ', insertLatex: '\\subseteq' }),
          makeOp('set', 8, { glyph: '⊇', name: 'Superset or Equal', latex: '\\supseteq', wolframName: 'SupersetEqual', escAlias: 'sup=', insertCode: ' ⊇ ', insertLatex: '\\supseteq' }),
          makeOp('set', 9, { glyph: '⊄', name: 'Not a Subset', latex: '\\not\\subset', wolframName: 'NotSubset', escAlias: '!sub', insertCode: ' ⊄ ', insertLatex: '\\not\\subset' }),
          makeOp('set', 10, { glyph: '⊊', name: 'Strict Subset (Not Equal)', latex: '\\subsetneq', wolframName: 'SubsetNotEqual', escAlias: 'sub!=', insertCode: ' ⊊ ', insertLatex: '\\subsetneq' }),
          makeOp('set', 11, { glyph: '⊋', name: 'Strict Superset (Not Equal)', latex: '\\supsetneq', wolframName: 'SupersetNotEqual', escAlias: 'sup!=', insertCode: ' ⊋ ', insertLatex: '\\supsetneq' }),
          makeOp('set', 12, { glyph: '∪', name: 'Union', latex: '\\cup', wolframName: 'Union', escAlias: 'un', insertCode: ' ∪ ', insertLatex: '\\cup' }),
          makeOp('set', 13, { glyph: '∩', name: 'Intersection', latex: '\\cap', wolframName: 'Intersection', escAlias: 'inter', insertCode: ' ∩ ', insertLatex: '\\cap' }),
          makeOp('set', 14, { glyph: '∖', name: 'Set Minus / Complement', latex: '\\setminus', wolframName: 'Complement', escAlias: 'smin', insertCode: ' ∖ ', insertLatex: '\\setminus' }),
          makeOp('set', 15, { glyph: '⊎', name: 'Multiset Union', latex: '\\uplus', wolframName: 'UnionPlus', escAlias: 'u+', insertCode: ' ⊎ ', insertLatex: '\\uplus' }),
          makeOp('set', 16, { glyph: '⊔', name: 'Square Cup (Disjoint Union)', latex: '\\sqcup', wolframName: 'SquareUnion', escAlias: 'squn', insertCode: ' ⊔ ', insertLatex: '\\sqcup' }),
          makeOp('set', 17, { glyph: '⊓', name: 'Square Cap', latex: '\\sqcap', wolframName: 'SquareIntersection', escAlias: 'sqin', insertCode: ' ⊓ ', insertLatex: '\\sqcap' }),
          makeOp('set', 18, { glyph: '∅', name: 'Empty Set', latex: '\\emptyset', wolframName: 'EmptySet', escAlias: 'es', insertCode: '∅', insertLatex: '\\emptyset' }),
          makeOp('set', 19, { glyph: '℘', name: 'Power Set / Weierstrass P', latex: '\\wp', wolframName: 'WeierstrassP', escAlias: 'wp', insertCode: '℘', insertLatex: '\\wp', keywords: ['powerset'] }),
          makeOp('set', 20, { glyph: 'ℵ', name: 'Aleph Cardinal', latex: '\\aleph', wolframName: 'Aleph', escAlias: 'al', insertCode: 'ℵ', insertLatex: '\\aleph', keywords: ['cardinality', 'infinity'] }),
          makeOp('set', 21, { glyph: 'ℶ', name: 'Beth Cardinal', latex: '\\beth', wolframName: 'Beth', escAlias: 'be', insertCode: 'ℶ', insertLatex: '\\beth', keywords: ['cardinality'] }),
          makeOp('set', 22, { glyph: 'ℝ', name: 'Real Numbers', latex: '\\mathbb{R}', wolframName: 'Reals', escAlias: 'dsR', insertCode: 'Reals', insertLatex: '\\mathbb{R}' }),
          makeOp('set', 23, { glyph: 'ℂ', name: 'Complex Numbers', latex: '\\mathbb{C}', wolframName: 'Complexes', escAlias: 'dsC', insertCode: 'Complexes', insertLatex: '\\mathbb{C}' }),
          makeOp('set', 24, { glyph: 'ℤ', name: 'Integers', latex: '\\mathbb{Z}', wolframName: 'Integers', escAlias: 'dsZ', insertCode: 'Integers', insertLatex: '\\mathbb{Z}' }),
          makeOp('set', 25, { glyph: 'ℚ', name: 'Rational Numbers', latex: '\\mathbb{Q}', wolframName: 'Rationals', escAlias: 'dsQ', insertCode: 'Rationals', insertLatex: '\\mathbb{Q}' }),
          makeOp('set', 26, { glyph: 'ℕ', name: 'Natural Numbers', latex: '\\mathbb{N}', wolframName: 'NaturalNumbers', escAlias: 'dsN', insertCode: 'ℕ', insertLatex: '\\mathbb{N}' }),
          makeOp('set', 27, { glyph: 'ℙ', name: 'Primes / Probability', latex: '\\mathbb{P}', wolframName: 'Primes', escAlias: 'dsP', insertCode: 'ℙ', insertLatex: '\\mathbb{P}' }),
          makeOp('set', 28, { glyph: 'ℍ', name: 'Quaternions', latex: '\\mathbb{H}', wolframName: 'Quaternions', escAlias: 'dsH', insertCode: 'ℍ', insertLatex: '\\mathbb{H}' }),
        ],
      },
    ],
  },

  // =========================================================================
  // 5. Logic, Proof & Quantifiers
  // =========================================================================
  {
    id: 'logic-proof',
    index: 5,
    title: 'Logic, Proof & Quantifiers',
    subtitle: 'Boolean connectives, universal/existential quantifiers & turnstiles',
    subgroups: [
      {
        items: [
          makeOp('log', 1, { glyph: '∧', name: 'Logical And', latex: '\\land', wolframName: 'And', escAlias: '&&', insertCode: ' && ', insertLatex: '\\land' }),
          makeOp('log', 2, { glyph: '∨', name: 'Logical Or', latex: '\\lor', wolframName: 'Or', escAlias: '||', insertCode: ' || ', insertLatex: '\\lor' }),
          makeOp('log', 3, { glyph: '¬', name: 'Logical Not', latex: '\\neg', wolframName: 'Not', escAlias: '!', insertCode: '!', insertLatex: '\\neg' }),
          makeOp('log', 4, { glyph: '⊻', name: 'Exclusive Or (Xor)', latex: '\\veebar', wolframName: 'Xor', escAlias: 'xor', insertCode: ' ⊻ ', insertLatex: '\\veebar' }),
          makeOp('log', 5, { glyph: '⊼', name: 'Logical Nand', latex: '\\barwedge', wolframName: 'Nand', escAlias: 'nand', insertCode: ' ⊼ ', insertLatex: '\\barwedge' }),
          makeOp('log', 6, { glyph: '⊽', name: 'Logical Nor', latex: '\\veebar', wolframName: 'Nor', escAlias: 'nor', insertCode: ' ⊽ ', insertLatex: '⊽' }),
          makeOp('log', 7, { glyph: '∀', name: 'For All (Universal)', latex: '\\forall', wolframName: 'ForAll', escAlias: 'fa', insertCode: 'ForAll[x, ]', insertLatex: '\\forall ', cursorOffset: 10 }),
          makeOp('log', 8, { glyph: '∃', name: 'There Exists (Existential)', latex: '\\exists', wolframName: 'Exists', escAlias: 'ex', insertCode: 'Exists[x, ]', insertLatex: '\\exists ', cursorOffset: 10 }),
          makeOp('log', 9, { glyph: '∄', name: 'Does Not Exist', latex: '\\nexists', wolframName: 'NotExists', escAlias: '!ex', insertCode: 'NotExists[x, ]', insertLatex: '\\nexists ', cursorOffset: 13 }),
          makeOp('log', 10, { glyph: '⊢', name: 'Proves / Right Turnstile', latex: '\\vdash', wolframName: 'RightTee', escAlias: 'rt', insertCode: ' ⊢ ', insertLatex: '\\vdash' }),
          makeOp('log', 11, { glyph: '⊣', name: 'Left Turnstile', latex: '\\dashv', wolframName: 'LeftTee', escAlias: 'lt', insertCode: ' ⊣ ', insertLatex: '\\dashv' }),
          makeOp('log', 12, { glyph: '⊨', name: 'Models / Entails', latex: '\\models', wolframName: 'DoubleRightTee', escAlias: '|= ', insertCode: ' ⊨ ', insertLatex: '\\models' }),
          makeOp('log', 13, { glyph: '⊤', name: 'Tautology / Top', latex: '\\top', wolframName: 'DownTee', escAlias: 'top', insertCode: '⊤', insertLatex: '\\top' }),
          makeOp('log', 14, { glyph: '⊥', name: 'Contradiction / Bottom', latex: '\\bot', wolframName: 'UpTee', escAlias: 'bot', insertCode: '⊥', insertLatex: '\\bot' }),
          makeOp('log', 15, { glyph: '∴', name: 'Therefore', latex: '\\therefore', wolframName: 'Therefore', escAlias: 'tf', insertCode: ' ∴ ', insertLatex: '\\therefore' }),
          makeOp('log', 16, { glyph: '∵', name: 'Because', latex: '\\because', wolframName: 'Because', escAlias: 'bec', insertCode: ' ∵ ', insertLatex: '\\because' }),
          makeOp('log', 17, { glyph: '∎', name: 'Q.E.D. / Halmos Tombstone', latex: '\\blacksquare', wolframName: 'QED', escAlias: 'qed', insertCode: '∎', insertLatex: '\\blacksquare' }),
        ],
      },
    ],
  },

  // =========================================================================
  // 6. Calculus, Vector, Tensor & Physics Symbols
  // =========================================================================
  {
    id: 'calculus-vector-physics',
    index: 6,
    title: 'Calculus, Vector, Tensor & Physics',
    subtitle: 'Differentials, del, integrals, tensor products, constants & transforms',
    subgroups: [
      {
        items: [
          makeOp('phys', 1, { glyph: '∂', name: 'Partial Derivative', latex: '\\partial', wolframName: 'PartialD', escAlias: 'pd', insertCode: 'D[, x]', insertLatex: '\\partial', cursorOffset: 2 }),
          makeOp('phys', 2, { glyph: '∇', name: 'Nabla / Del', latex: '\\nabla', wolframName: 'Del', escAlias: 'del', insertCode: '∇', insertLatex: '\\nabla', keywords: ['gradient', 'divergence', 'curl'] }),
          makeOp('phys', 3, { glyph: '□', name: "d'Alembertian Operator", latex: '\\Box', wolframName: 'DAlembertian', escAlias: 'box', insertCode: '□', insertLatex: '\\Box', keywords: ['dalembertian', 'wave', 'relativity'] }),
          makeOp('phys', 4, { glyph: 'Δ', name: 'Laplacian / Delta Change', latex: '\\Delta', wolframName: 'CapitalDelta', escAlias: 'D', insertCode: 'Δ', insertLatex: '\\Delta' }),
          makeOp('phys', 5, { glyph: '∫', name: 'Integral', latex: '\\int', wolframName: 'Integrate', escAlias: 'int', insertCode: 'Integrate[, x]', insertLatex: '\\int ', cursorOffset: 10 }),
          makeOp('phys', 6, { glyph: '∬', name: 'Double Integral', latex: '\\iint', wolframName: 'DoubleIntegral', escAlias: 'iint', insertCode: 'Integrate[, x, y]', insertLatex: '\\iint ', cursorOffset: 10 }),
          makeOp('phys', 7, { glyph: '∭', name: 'Triple Integral', latex: '\\iiint', wolframName: 'TripleIntegral', escAlias: 'iiint', insertCode: 'Integrate[, x, y, z]', insertLatex: '\\iiint ', cursorOffset: 10 }),
          makeOp('phys', 8, { glyph: '∮', name: 'Contour Integral', latex: '\\oint', wolframName: 'ContourIntegral', escAlias: 'cint', insertCode: 'ContourIntegral[, C]', insertLatex: '\\oint ', cursorOffset: 16 }),
          makeOp('phys', 27, { glyph: '∯', name: 'Closed Surface Integral', latex: '\\oiint', wolframName: 'DoubleContourIntegral', escAlias: 'ccint', insertCode: 'SurfaceIntegral[, S]', insertLatex: '\\oiint ', cursorOffset: 16 }),
          makeOp('phys', 28, { glyph: '∑', name: 'Summation', latex: '\\sum', wolframName: 'Sum', escAlias: 'sum', insertCode: 'Sum[, {n, 1, Infinity}]', insertLatex: '\\sum ', cursorOffset: 4 }),
          makeOp('phys', 29, { glyph: '∏', name: 'Product', latex: '\\prod', wolframName: 'Product', escAlias: 'prod', insertCode: 'Product[, {k, 1, n}]', insertLatex: '\\prod ', cursorOffset: 8 }),
          makeOp('phys', 30, { glyph: '∐', name: 'Coproduct', latex: '\\coprod', wolframName: 'Coproduct', escAlias: 'coprod', insertCode: 'Coproduct[]', insertLatex: '\\coprod ', cursorOffset: 10 }),
          makeOp('phys', 31, { glyph: '√', name: 'Square Root', latex: '\\sqrt{}', wolframName: 'Sqrt', escAlias: 'sqrt', insertCode: 'Sqrt[]', insertLatex: '\\sqrt{\\placeholder{}}', cursorOffset: 5 }),
          makeOp('phys', 32, { glyph: '∛', name: 'Cube Root', latex: '\\sqrt[3]{}', wolframName: 'CubeRoot', escAlias: 'cbrt', insertCode: '()^(1/3)', insertLatex: '\\sqrt[3]{\\placeholder{}}', cursorOffset: 1 }),
          makeOp('phys', 33, { glyph: '∜', name: 'Fourth Root', latex: '\\sqrt[4]{}', wolframName: 'Surd[..., 4]', escAlias: '4rt', insertCode: '()^(1/4)', insertLatex: '\\sqrt[4]{\\placeholder{}}', cursorOffset: 1 }),
          makeOp('phys', 9, { glyph: 'ⅆ', name: 'Differential d', latex: '\\mathrm{d}', wolframName: 'DifferentialD', escAlias: 'dd', insertCode: 'd', insertLatex: '\\mathrm{d}' }),
          makeOp('phys', 10, { glyph: '⊗', name: 'Tensor Product', latex: '\\otimes', wolframName: 'TensorProduct', escAlias: 'c*', insertCode: ' ⊗ ', insertLatex: '\\otimes', keywords: ['kronecker'] }),
          makeOp('phys', 11, { glyph: '⊕', name: 'Direct Sum / Circle Plus', latex: '\\oplus', wolframName: 'CirclePlus', escAlias: 'c+', insertCode: ' ⊕ ', insertLatex: '\\oplus' }),
          makeOp('phys', 12, { glyph: '⊖', name: 'Circle Minus', latex: '\\ominus', wolframName: 'CircleMinus', escAlias: 'c-', insertCode: ' ⊖ ', insertLatex: '\\ominus' }),
          makeOp('phys', 13, { glyph: '⊘', name: 'Circle Slash', latex: '\\oslash', wolframName: 'CircleSlash', escAlias: 'c/', insertCode: ' ⊘ ', insertLatex: '\\oslash' }),
          makeOp('phys', 14, { glyph: '⊙', name: 'Hadamard / Circle Dot', latex: '\\odot', wolframName: 'CircleDot', escAlias: 'c.', insertCode: ' ⊙ ', insertLatex: '\\odot', keywords: ['hadamard'] }),
          makeOp('phys', 15, { glyph: 'ℏ', name: 'Reduced Planck Constant (h-bar)', latex: '\\hbar', wolframName: 'HBar', escAlias: 'hb', insertCode: 'ℏ', insertLatex: '\\hbar', keywords: ['quantum', 'planck'] }),
          makeOp('phys', 16, { glyph: 'Å', name: 'Angstrom', latex: '\\text{\\AA}', wolframName: 'Angstrom', escAlias: 'Ang', insertCode: 'Å', insertLatex: '\\text{\\AA}' }),
          makeOp('phys', 17, { glyph: '°', name: 'Degree', latex: '^\\circ', wolframName: 'Degree', escAlias: 'deg', insertCode: ' Degree', insertLatex: '^{\\circ}' }),
          makeOp('phys', 18, { glyph: '′', name: 'Prime (1st Derivative)', latex: "'", wolframName: 'Derivative[1]', escAlias: "'", insertCode: "'", insertLatex: "'" }),
          makeOp('phys', 19, { glyph: '″', name: 'Double Prime (2nd Derivative)', latex: "''", wolframName: 'Derivative[2]', escAlias: "''", insertCode: "''", insertLatex: "''" }),
          makeOp('phys', 20, { glyph: '∞', name: 'Infinity', latex: '\\infty', wolframName: 'Infinity', escAlias: 'inf', insertCode: 'Infinity', insertLatex: '\\infty' }),
          makeOp('phys', 21, { glyph: 'ℓ', name: 'Script Small L (Ell)', latex: '\\ell', wolframName: 'ScriptL', escAlias: 'scl', insertCode: 'ℓ', insertLatex: '\\ell' }),
          makeOp('phys', 22, { glyph: 'ℜ', name: 'Real Part', latex: '\\Re', wolframName: 'Re', escAlias: 're', insertCode: 'Re[]', insertLatex: '\\Re', cursorOffset: 3 }),
          makeOp('phys', 23, { glyph: 'ℑ', name: 'Imaginary Part', latex: '\\Im', wolframName: 'Im', escAlias: 'im', insertCode: 'Im[]', insertLatex: '\\Im', cursorOffset: 3 }),
          makeOp('phys', 24, { glyph: 'ℒ', name: 'Laplace Transform / Lagrangian', latex: '\\mathcal{L}', wolframName: 'LaplaceTransform', escAlias: 'scL', insertCode: 'ℒ', insertLatex: '\\mathcal{L}', keywords: ['laplace', 'lagrangian'] }),
          makeOp('phys', 25, { glyph: 'ℱ', name: 'Fourier Transform', latex: '\\mathcal{F}', wolframName: 'FourierTransform', escAlias: 'scF', insertCode: 'ℱ', insertLatex: '\\mathcal{F}', keywords: ['fourier'] }),
          makeOp('phys', 26, { glyph: 'ℋ', name: 'Hamiltonian Operator', latex: '\\mathcal{H}', wolframName: 'Hamiltonian', escAlias: 'scH', insertCode: 'ℋ', insertLatex: '\\mathcal{H}', keywords: ['hamiltonian', 'quantum'] }),
        ],
      },
    ],
  },

  // =========================================================================
  // 7. Complete Greek Alphabet (Standard + Variants)
  // =========================================================================
  {
    id: 'greek-alphabet',
    index: 7,
    title: 'Complete Greek Alphabet',
    subtitle: 'All 30 lowercase (with variants) and 11 standard uppercase Greek letters',
    subgroups: [
      {
        title: 'Lowercase (Standard + Variants)',
        items: [
          makeOp('grk', 1, { glyph: 'α', name: 'Alpha', latex: '\\alpha', wolframName: '\\[Alpha]', escAlias: 'a', insertCode: 'α', insertLatex: '\\alpha' }),
          makeOp('grk', 2, { glyph: 'β', name: 'Beta', latex: '\\beta', wolframName: '\\[Beta]', escAlias: 'b', insertCode: 'β', insertLatex: '\\beta' }),
          makeOp('grk', 3, { glyph: 'γ', name: 'Gamma', latex: '\\gamma', wolframName: '\\[Gamma]', escAlias: 'g', insertCode: 'γ', insertLatex: '\\gamma' }),
          makeOp('grk', 4, { glyph: 'δ', name: 'Delta', latex: '\\delta', wolframName: '\\[Delta]', escAlias: 'd', insertCode: 'δ', insertLatex: '\\delta' }),
          makeOp('grk', 5, { glyph: 'ε', name: 'Curly Epsilon (varepsilon)', latex: '\\varepsilon', wolframName: '\\[CurlyEpsilon]', escAlias: 'ce', insertCode: 'ε', insertLatex: '\\varepsilon' }),
          makeOp('grk', 6, { glyph: 'ϵ', name: 'Epsilon', latex: '\\epsilon', wolframName: '\\[Epsilon]', escAlias: 'e', insertCode: 'ϵ', insertLatex: '\\epsilon' }),
          makeOp('grk', 7, { glyph: 'ζ', name: 'Zeta', latex: '\\zeta', wolframName: '\\[Zeta]', escAlias: 'z', insertCode: 'ζ', insertLatex: '\\zeta' }),
          makeOp('grk', 8, { glyph: 'η', name: 'Eta', latex: '\\eta', wolframName: '\\[Eta]', escAlias: 'h', insertCode: 'η', insertLatex: '\\eta' }),
          makeOp('grk', 9, { glyph: 'θ', name: 'Theta', latex: '\\theta', wolframName: '\\[Theta]', escAlias: 'th', insertCode: 'θ', insertLatex: '\\theta' }),
          makeOp('grk', 10, { glyph: 'ϑ', name: 'Curly Theta (vartheta)', latex: '\\vartheta', wolframName: '\\[CurlyTheta]', escAlias: 'cth', insertCode: 'ϑ', insertLatex: '\\vartheta' }),
          makeOp('grk', 11, { glyph: 'ι', name: 'Iota', latex: '\\iota', wolframName: '\\[Iota]', escAlias: 'i', insertCode: 'ι', insertLatex: '\\iota' }),
          makeOp('grk', 12, { glyph: 'κ', name: 'Kappa', latex: '\\kappa', wolframName: '\\[Kappa]', escAlias: 'k', insertCode: 'κ', insertLatex: '\\kappa' }),
          makeOp('grk', 13, { glyph: 'λ', name: 'Lambda', latex: '\\lambda', wolframName: '\\[Lambda]', escAlias: 'l', insertCode: 'λ', insertLatex: '\\lambda' }),
          makeOp('grk', 14, { glyph: 'μ', name: 'Mu', latex: '\\mu', wolframName: '\\[Mu]', escAlias: 'm', insertCode: 'μ', insertLatex: '\\mu' }),
          makeOp('grk', 15, { glyph: 'ν', name: 'Nu', latex: '\\nu', wolframName: '\\[Nu]', escAlias: 'n', insertCode: 'ν', insertLatex: '\\nu' }),
          makeOp('grk', 16, { glyph: 'ξ', name: 'Xi', latex: '\\xi', wolframName: '\\[Xi]', escAlias: 'x', insertCode: 'ξ', insertLatex: '\\xi' }),
          makeOp('grk', 17, { glyph: 'ο', name: 'Omicron', latex: 'o', wolframName: '\\[Omicron]', escAlias: 'om', insertCode: 'ο', insertLatex: 'o' }),
          makeOp('grk', 18, { glyph: 'π', name: 'Pi', latex: '\\pi', wolframName: 'Pi', escAlias: 'p', insertCode: 'Pi', insertLatex: '\\pi' }),
          makeOp('grk', 19, { glyph: 'ϖ', name: 'Curly Pi (varpi)', latex: '\\varpi', wolframName: '\\[CurlyPi]', escAlias: 'cp', insertCode: 'ϖ', insertLatex: '\\varpi' }),
          makeOp('grk', 20, { glyph: 'ρ', name: 'Rho', latex: '\\rho', wolframName: '\\[Rho]', escAlias: 'r', insertCode: 'ρ', insertLatex: '\\rho' }),
          makeOp('grk', 21, { glyph: 'ϱ', name: 'Curly Rho (varrho)', latex: '\\varrho', wolframName: '\\[CurlyRho]', escAlias: 'cr', insertCode: 'ϱ', insertLatex: '\\varrho' }),
          makeOp('grk', 22, { glyph: 'σ', name: 'Sigma', latex: '\\sigma', wolframName: '\\[Sigma]', escAlias: 's', insertCode: 'σ', insertLatex: '\\sigma' }),
          makeOp('grk', 23, { glyph: 'ς', name: 'Final Sigma (varsigma)', latex: '\\varsigma', wolframName: '\\[FinalSigma]', escAlias: 'fs', insertCode: 'ς', insertLatex: '\\varsigma' }),
          makeOp('grk', 24, { glyph: 'τ', name: 'Tau', latex: '\\tau', wolframName: '\\[Tau]', escAlias: 't', insertCode: 'τ', insertLatex: '\\tau' }),
          makeOp('grk', 25, { glyph: 'υ', name: 'Upsilon', latex: '\\upsilon', wolframName: '\\[Upsilon]', escAlias: 'u', insertCode: 'υ', insertLatex: '\\upsilon' }),
          makeOp('grk', 26, { glyph: 'φ', name: 'Curly Phi (varphi)', latex: '\\varphi', wolframName: '\\[CurlyPhi]', escAlias: 'cph', insertCode: 'φ', insertLatex: '\\varphi' }),
          makeOp('grk', 27, { glyph: 'ϕ', name: 'Phi', latex: '\\phi', wolframName: '\\[Phi]', escAlias: 'ph', insertCode: 'ϕ', insertLatex: '\\phi' }),
          makeOp('grk', 28, { glyph: 'χ', name: 'Chi', latex: '\\chi', wolframName: '\\[Chi]', escAlias: 'ch', insertCode: 'χ', insertLatex: '\\chi' }),
          makeOp('grk', 29, { glyph: 'ψ', name: 'Psi', latex: '\\psi', wolframName: '\\[Psi]', escAlias: 'ps', insertCode: 'ψ', insertLatex: '\\psi' }),
          makeOp('grk', 30, { glyph: 'ω', name: 'Omega', latex: '\\omega', wolframName: '\\[Omega]', escAlias: 'w', insertCode: 'ω', insertLatex: '\\omega' }),
        ],
      },
      {
        title: 'Uppercase',
        items: [
          makeOp('grk', 31, { glyph: 'Γ', name: 'Capital Gamma', latex: '\\Gamma', wolframName: '\\[CapitalGamma]', escAlias: 'G', insertCode: 'Γ', insertLatex: '\\Gamma' }),
          makeOp('grk', 32, { glyph: 'Δ', name: 'Capital Delta', latex: '\\Delta', wolframName: '\\[CapitalDelta]', escAlias: 'D', insertCode: 'Δ', insertLatex: '\\Delta' }),
          makeOp('grk', 33, { glyph: 'Θ', name: 'Capital Theta', latex: '\\Theta', wolframName: '\\[CapitalTheta]', escAlias: 'Th', insertCode: 'Θ', insertLatex: '\\Theta' }),
          makeOp('grk', 34, { glyph: 'Λ', name: 'Capital Lambda', latex: '\\Lambda', wolframName: '\\[CapitalLambda]', escAlias: 'L', insertCode: 'Λ', insertLatex: '\\Lambda' }),
          makeOp('grk', 35, { glyph: 'Ξ', name: 'Capital Xi', latex: '\\Xi', wolframName: '\\[CapitalXi]', escAlias: 'X', insertCode: 'Ξ', insertLatex: '\\Xi' }),
          makeOp('grk', 36, { glyph: 'Π', name: 'Capital Pi', latex: '\\Pi', wolframName: '\\[CapitalPi]', escAlias: 'P', insertCode: 'Π', insertLatex: '\\Pi' }),
          makeOp('grk', 37, { glyph: 'Σ', name: 'Capital Sigma', latex: '\\Sigma', wolframName: '\\[CapitalSigma]', escAlias: 'S', insertCode: 'Σ', insertLatex: '\\Sigma' }),
          makeOp('grk', 38, { glyph: 'Υ', name: 'Capital Upsilon', latex: '\\Upsilon', wolframName: '\\[CapitalUpsilon]', escAlias: 'U', insertCode: 'Υ', insertLatex: '\\Upsilon' }),
          makeOp('grk', 39, { glyph: 'Φ', name: 'Capital Phi', latex: '\\Phi', wolframName: '\\[CapitalPhi]', escAlias: 'Ph', insertCode: 'Φ', insertLatex: '\\Phi' }),
          makeOp('grk', 40, { glyph: 'Ψ', name: 'Capital Psi', latex: '\\Psi', wolframName: '\\[CapitalPsi]', escAlias: 'Ps', insertCode: 'Ψ', insertLatex: '\\Psi' }),
          makeOp('grk', 41, { glyph: 'Ω', name: 'Capital Omega', latex: '\\Omega', wolframName: '\\[CapitalOmega]', escAlias: 'O', insertCode: 'Ω', insertLatex: '\\Omega' }),
        ],
      },
    ],
  },

  // =========================================================================
  // 8. Wolfram Language Programming & Functional Operators
  // =========================================================================
  {
    id: 'wolfram-programming',
    index: 8,
    title: 'Wolfram Programming & Functional',
    subtitle: 'Assignments, rules, functional shorthands, slots, patterns & associations',
    subgroups: [
      {
        items: [
          makeOp('wl', 1, { glyph: '=', name: 'Set (Immediate Assign)', latex: '=', wolframName: 'Set', insertCode: ' = ', insertLatex: '=', isCodeOp: true }),
          makeOp('wl', 2, { glyph: ':=', name: 'SetDelayed', latex: ':=', wolframName: 'SetDelayed', escAlias: ':=', insertCode: ' := ', insertLatex: ':=', isCodeOp: true }),
          makeOp('wl', 3, { glyph: '=.', name: 'Unset (Clear Value)', latex: '=.', wolframName: 'Unset', insertCode: ' =.', insertLatex: '=.', isCodeOp: true }),
          makeOp('wl', 4, { glyph: '->', name: 'Rule', latex: '\\to', wolframName: 'Rule', escAlias: '->', insertCode: ' -> ', insertLatex: '\\to ', isCodeOp: true }),
          makeOp('wl', 5, { glyph: ':>', name: 'RuleDelayed', latex: ':\\to', wolframName: 'RuleDelayed', escAlias: ':>', insertCode: ' :> ', insertLatex: ':\\to ', isCodeOp: true }),
          makeOp('wl', 6, { glyph: '/.', name: 'ReplaceAll', latex: '/.', wolframName: 'ReplaceAll', insertCode: ' /. ', insertLatex: '/.', isCodeOp: true }),
          makeOp('wl', 7, { glyph: '//.', name: 'ReplaceRepeated', latex: '//.', wolframName: 'ReplaceRepeated', insertCode: ' //. ', insertLatex: '//.', isCodeOp: true }),
          makeOp('wl', 8, { glyph: '==', name: 'Equal (Test)', latex: '==', wolframName: 'Equal', escAlias: '==', insertCode: ' == ', insertLatex: '=', isCodeOp: true }),
          makeOp('wl', 9, { glyph: '!=', name: 'Unequal (Test)', latex: '\\neq', wolframName: 'Unequal', escAlias: '!=', insertCode: ' != ', insertLatex: '\\neq ', isCodeOp: true }),
          makeOp('wl', 10, { glyph: '===', name: 'SameQ', latex: '===', wolframName: 'SameQ', insertCode: ' === ', insertLatex: '\\equiv ', isCodeOp: true }),
          makeOp('wl', 11, { glyph: '=!=', name: 'UnsameQ', latex: '=!=', wolframName: 'UnsameQ', insertCode: ' =!= ', insertLatex: '\\not\\equiv ', isCodeOp: true }),
          makeOp('wl', 12, { glyph: '&&', name: 'And (Short-Circuit)', latex: '\\land', wolframName: 'And', escAlias: '&&', insertCode: ' && ', insertLatex: '\\land ', isCodeOp: true }),
          makeOp('wl', 13, { glyph: '||', name: 'Or (Short-Circuit)', latex: '\\lor', wolframName: 'Or', escAlias: '||', insertCode: ' || ', insertLatex: '\\lor ', isCodeOp: true }),
          makeOp('wl', 14, { glyph: '!', name: 'Not / Factorial', latex: '\\neg', wolframName: 'Not', escAlias: '!', insertCode: '!', insertLatex: '!', isCodeOp: true }),
          makeOp('wl', 15, { glyph: '@', name: 'Prefix Application', latex: '@', wolframName: 'Prefix', insertCode: '@', insertLatex: '@', isCodeOp: true }),
          makeOp('wl', 16, { glyph: '//', name: 'Postfix Application', latex: '//', wolframName: 'Postfix', insertCode: ' // ', insertLatex: '//', isCodeOp: true }),
          makeOp('wl', 17, { glyph: '/@', name: 'Map', latex: '/@', wolframName: 'Map', insertCode: ' /@ ', insertLatex: '/@', isCodeOp: true }),
          makeOp('wl', 18, { glyph: '@@', name: 'Apply (Level 0)', latex: '@@', wolframName: 'Apply', insertCode: ' @@ ', insertLatex: '@@', isCodeOp: true }),
          makeOp('wl', 19, { glyph: '@@@', name: 'Apply at Level 1', latex: '@@@', wolframName: 'Apply[f, expr, {1}]', insertCode: ' @@@ ', insertLatex: '@@@', isCodeOp: true }),
          makeOp('wl', 20, { glyph: '#', name: 'Slot (Pure Function Arg)', latex: '\\#', wolframName: 'Slot[1]', insertCode: '#', insertLatex: '\\#', isCodeOp: true }),
          makeOp('wl', 21, { glyph: '##', name: 'SlotSequence', latex: '\\#\\#', wolframName: 'SlotSequence[1]', insertCode: '##', insertLatex: '\\#\\#', isCodeOp: true }),
          makeOp('wl', 22, { glyph: '&', name: 'Pure Function', latex: '\\&', wolframName: 'Function', insertCode: '&', insertLatex: '\\&', isCodeOp: true }),
          makeOp('wl', 23, { glyph: '@*', name: 'Composition', latex: '@*', wolframName: 'Composition', insertCode: ' @* ', insertLatex: '@*', isCodeOp: true }),
          makeOp('wl', 24, { glyph: '/*', name: 'RightComposition', latex: '/*', wolframName: 'RightComposition', insertCode: ' /* ', insertLatex: '/*', isCodeOp: true }),
          makeOp('wl', 25, { glyph: ';;', name: 'Span (Slice)', latex: ';;', wolframName: 'Span', insertCode: ';;', insertLatex: ';;', isCodeOp: true }),
          makeOp('wl', 26, { glyph: '[[ ]]', name: 'Part Indexing', latex: '[[\\placeholder{}]]', wolframName: 'Part', escAlias: '[[', insertCode: '[[]]', insertLatex: '[[\\placeholder{}]]', cursorOffset: 2, isCodeOp: true }),
          makeOp('wl', 27, { glyph: '_', name: 'Blank (Single Pattern)', latex: '\\_', wolframName: 'Blank', insertCode: '_', insertLatex: '\\_', isCodeOp: true }),
          makeOp('wl', 28, { glyph: '__', name: 'BlankSequence (1+)', latex: '\\_\\_', wolframName: 'BlankSequence', insertCode: '__', insertLatex: '\\_\\_', isCodeOp: true }),
          makeOp('wl', 29, { glyph: '___', name: 'BlankNullSequence (0+)', latex: '\\_\\_\\_', wolframName: 'BlankNullSequence', insertCode: '___', insertLatex: '\\_\\_\\_', isCodeOp: true }),
          makeOp('wl', 30, { glyph: '_.', name: 'Optional Default Pattern', latex: '\\_.', wolframName: 'Optional', insertCode: '_.', insertLatex: '\\_.', isCodeOp: true }),
          makeOp('wl', 31, { glyph: '/;', name: 'Condition (Pattern Guard)', latex: '/;', wolframName: 'Condition', insertCode: ' /; ', insertLatex: '/;', isCodeOp: true }),
          makeOp('wl', 32, { glyph: '?', name: 'PatternTest', latex: '?', wolframName: 'PatternTest', insertCode: '?', insertLatex: '?', isCodeOp: true }),
          makeOp('wl', 33, { glyph: '|', name: 'Alternatives', latex: '|', wolframName: 'Alternatives', insertCode: ' | ', insertLatex: '|', isCodeOp: true }),
          makeOp('wl', 34, { glyph: '<| |>', name: 'Association (Key-Value Map)', latex: '\\langle|\\placeholder{}|\\rangle', wolframName: 'Association', escAlias: '<|', insertCode: '<| |>', insertLatex: '\\langle|\\placeholder{}|\\rangle', cursorOffset: 3, isCodeOp: true }),
          makeOp('wl', 35, { glyph: '(* *)', name: 'Comment Block', latex: '(*\\; \\placeholder{} \\;*)', wolframName: 'Comment', insertCode: '(*  *)', insertLatex: '(* \\placeholder{} *)', cursorOffset: 3, isCodeOp: true }),
          makeOp('wl', 36, { glyph: '++', name: 'Increment', latex: '++', wolframName: 'Increment', insertCode: '++', insertLatex: '++', isCodeOp: true }),
          makeOp('wl', 37, { glyph: '--', name: 'Decrement', latex: '--', wolframName: 'Decrement', insertCode: '--', insertLatex: '--', isCodeOp: true }),
          makeOp('wl', 38, { glyph: '+=', name: 'AddTo', latex: '+=', wolframName: 'AddTo', insertCode: ' += ', insertLatex: '+=', isCodeOp: true }),
          makeOp('wl', 39, { glyph: '-=', name: 'SubtractFrom', latex: '-=', wolframName: 'SubtractFrom', insertCode: ' -= ', insertLatex: '-=', isCodeOp: true }),
          makeOp('wl', 40, { glyph: '*=', name: 'TimesBy', latex: '*=', wolframName: 'TimesBy', insertCode: ' *= ', insertLatex: '*=', isCodeOp: true }),
          makeOp('wl', 41, { glyph: '/=', name: 'DivideBy', latex: '/=', wolframName: 'DivideBy', insertCode: ' /= ', insertLatex: '/=', isCodeOp: true }),
          makeOp('wl', 42, { glyph: ';', name: 'CompoundExpression (Suppress)', latex: ';', wolframName: 'CompoundExpression', insertCode: ';', insertLatex: ';', isCodeOp: true }),
          makeOp('wl', 43, { glyph: '%', name: 'Out (Previous Result)', latex: '\\%', wolframName: 'Out', insertCode: '%', insertLatex: '\\%', isCodeOp: true }),
          makeOp('wl', 44, { glyph: '%%', name: 'Out[-2] (Second-to-Last Result)', latex: '\\%\\%', wolframName: 'Out[-2]', insertCode: '%%', insertLatex: '\\%\\%', isCodeOp: true }),
        ],
      },
    ],
  },
];

/**
 * Filter operator categories by search query across glyph, name, LaTeX,
 * Wolfram name, Esc alias, keywords, or category title.
 */
export function filterOperatorCategories(
  categories: OperatorSymbolCategory[],
  query: string
): OperatorSymbolCategory[] {
  const q = query.trim().toLowerCase();
  if (!q) return categories;
  const tokens = q.split(/\s+/).filter(Boolean);

  return categories
    .map((cat) => {
      const catTitle = cat.title.toLowerCase();
      const subgroups = cat.subgroups
        .map((sg) => ({
          ...sg,
          items: sg.items.filter((item) => {
            const hay = [
              item.glyph,
              item.name,
              item.latex,
              item.wolframName,
              item.escAlias ?? '',
              ...(item.keywords ?? []),
              catTitle,
            ]
              .join(' ')
              .toLowerCase();
            return tokens.every((tok) => hay.includes(tok));
          }),
        }))
        .filter((sg) => sg.items.length > 0);
      return { ...cat, subgroups };
    })
    .filter((cat) => cat.subgroups.length > 0);
}
