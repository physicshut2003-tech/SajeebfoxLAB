/**
 * Authentic Wolfram Language Documentation Center catalog
 * powering the right-side Documentation panel and inline `i` info triggers.
 */

export interface WolframDocExample {
  description: string;
  code: string;
  expectedOutput?: string;
}

export interface WolframDocEntry {
  name: string;
  category: string;
  usages: Array<{ syntax: string; description: string }>;
  details: string[];
  examples: WolframDocExample[];
  seeAlso: string[];
  relatedGuides: string[];
  introduced: string;
}

const DOC_ENTRIES: Record<string, WolframDocEntry> = {
  While: {
    name: 'While',
    category: 'Built-in Symbol',
    usages: [
      {
        syntax: 'While[test, body]',
        description:
          'evaluates test, then body, repetitively, until test first fails to give True.',
      },
      {
        syntax: 'While[test]',
        description: 'does the loop with a null body.',
      },
    ],
    details: [
      'While[test] does the loop with a null body.',
      'Test is evaluated before each iteration of body; if test yields False immediately, body is never evaluated.',
      'Unless an explicit Return is used, the value returned by While is Null.',
      'Compound expressions separated by semicolons (;) inside body execute sequentially.',
    ],
    examples: [
      {
        description: 'Print and increment n while the condition n < 4 is satisfied:',
        code: 'n = 1; While[n < 4, Print[n]; n++]',
        expectedOutput: '1, 2, 3',
      },
      {
        description: 'Collect prime Fibonacci numbers below 1500:',
        code: 'fibList = {};\nn = 1;\nWhile[Fibonacci[n] < 1500,\n  AppendTo[fibList, Fibonacci[n]];\n  n++\n];\nprimeFibs = Select[DeleteDuplicates[fibList], PrimeQ]\nLength[primeFibs]',
        expectedOutput: '{2, 3, 5, 13, 89, 233} and 6',
      },
    ],
    seeAlso: ['Do', 'For', 'Table', 'Select', 'Nest', 'NestList', 'AppendTo'],
    relatedGuides: ['Loops and Control Structures', 'Procedural Programming'],
    introduced: '1988 (1.0)',
  },
  Fibonacci: {
    name: 'Fibonacci',
    category: 'Built-in Symbol',
    usages: [
      {
        syntax: 'Fibonacci[n]',
        description: 'gives the Fibonacci number F_n.',
      },
    ],
    details: [
      'Fibonacci[0] is 0, Fibonacci[1] is 1, and Fibonacci[n] = Fibonacci[n - 1] + Fibonacci[n - 2].',
      'Works for any non-negative integer n and threads over lists.',
    ],
    examples: [
      {
        description: 'Generate the first 10 Fibonacci numbers:',
        code: 'Table[Fibonacci[n], {n, 1, 10}]',
        expectedOutput: '{1, 1, 2, 3, 5, 8, 13, 21, 34, 55}',
      },
    ],
    seeAlso: ['PrimeQ', 'Prime', 'Table', 'Binomial', 'Factorial'],
    relatedGuides: ['Integer Sequences', 'Number Theory'],
    introduced: '1988 (1.0)',
  },
  AppendTo: {
    name: 'AppendTo',
    category: 'Built-in Symbol',
    usages: [
      {
        syntax: 'AppendTo[s, elem]',
        description: 'appends elem to the value of s, and resets s to the result.',
      },
    ],
    details: [
      'AppendTo[s, elem] is equivalent to s = Append[s, elem].',
      'The first argument s must be a symbol whose current value is a List.',
      'Returns the new list after appending elem.',
    ],
    examples: [
      {
        description: 'Build a list incrementally with AppendTo:',
        code: 'vals = {1, 2};\nAppendTo[vals, 3];\nAppendTo[vals, 5]',
        expectedOutput: '{1, 2, 3, 5}',
      },
    ],
    seeAlso: ['Append', 'PrependTo', 'Join', 'DeleteDuplicates', 'While'],
    relatedGuides: ['List Manipulation', 'Procedural Programming'],
    introduced: '1988 (1.0)',
  },
  DeleteDuplicates: {
    name: 'DeleteDuplicates',
    category: 'Built-in Symbol',
    usages: [
      {
        syntax: 'DeleteDuplicates[list]',
        description: 'deletes all duplicates from list, preserving the order of first occurrences.',
      },
    ],
    details: [
      'Unlike Union, DeleteDuplicates does not sort the elements of list.',
      'Useful after collecting sequence terms such as Fibonacci numbers where 1 appears twice.',
    ],
    examples: [
      {
        description: 'Remove duplicate values while preserving original order:',
        code: 'DeleteDuplicates[{1, 1, 2, 3, 5, 3, 8}]',
        expectedOutput: '{1, 2, 3, 5, 8}',
      },
    ],
    seeAlso: ['Union', 'Select', 'DeleteCases', 'Delete', 'Complement'],
    relatedGuides: ['List Manipulation', 'Rearranging & Restructuring Lists'],
    introduced: '2008 (7.0)',
  },
  Select: {
    name: 'Select',
    category: 'Built-in Symbol',
    usages: [
      {
        syntax: 'Select[list, crit]',
        description:
          'picks out all elements e_i of list for which crit[e_i] is True.',
      },
    ],
    details: [
      'crit can be a built-in predicate such as PrimeQ, EvenQ, OddQ, or a pure function like # > 5 &.',
      'If crit[e_i] does not evaluate to True (for instance, an undefined symbol), the element is excluded.',
    ],
    examples: [
      {
        description: 'Select prime numbers from 1 to 30:',
        code: 'Select[Range[30], PrimeQ]',
        expectedOutput: '{2, 3, 5, 7, 11, 13, 17, 19, 23, 29}',
      },
    ],
    seeAlso: ['Cases', 'Count', 'PrimeQ', 'DeleteCases', 'DeleteDuplicates'],
    relatedGuides: ['List Manipulation', 'Functional Programming'],
    introduced: '1988 (1.0)',
  },
  PrimeQ: {
    name: 'PrimeQ',
    category: 'Built-in Symbol',
    usages: [
      {
        syntax: 'PrimeQ[expr]',
        description:
          'yields True if expr is a prime number, and yields False otherwise.',
      },
    ],
    details: [
      'PrimeQ[1] and PrimeQ[0] yield False.',
      'Built-in symbols in Wolfram Language always begin with a capital letter (PrimeQ, not primeQ).',
    ],
    examples: [
      {
        description: 'Test whether 233 is prime:',
        code: 'PrimeQ[233]',
        expectedOutput: 'True',
      },
    ],
    seeAlso: ['Prime', 'FactorInteger', 'Select', 'Fibonacci', 'GCD'],
    relatedGuides: ['Prime Numbers', 'Number Theory'],
    introduced: '1988 (1.0)',
  },
  Length: {
    name: 'Length',
    category: 'Built-in Symbol',
    usages: [
      {
        syntax: 'Length[expr]',
        description: 'gives the number of elements in expr.',
      },
    ],
    details: [
      'For a list {a, b, c}, Length returns 3.',
      'For an empty list {}, Length returns 0.',
    ],
    examples: [
      {
        description: 'Count the number of primes below 50:',
        code: 'Length[Select[Range[50], PrimeQ]]',
        expectedOutput: '15',
      },
    ],
    seeAlso: ['Dimensions', 'Count', 'Total', 'First', 'Last', 'Take'],
    relatedGuides: ['List Manipulation', 'Elements of Lists'],
    introduced: '1988 (1.0)',
  },
  Integrate: {
    name: 'Integrate',
    category: 'Built-in Symbol',
    usages: [
      {
        syntax: 'Integrate[f, x]',
        description: 'gives the indefinite integral ∫ f dx.',
      },
      {
        syntax: 'Integrate[f, {x, xmin, xmax}]',
        description: 'gives the definite integral from xmin to xmax.',
      },
    ],
    details: [
      'Supports symbolic antiderivatives and exact definite integrals over polynomial, trigonometric, and exponential functions.',
      'Use NIntegrate for fast numerical quadrature on arbitrary expressions.',
    ],
    examples: [
      {
        description: 'Exact definite integral of Sin[x]^2 from 0 to Pi:',
        code: 'Integrate[Sin[x]^2, {x, 0, Pi}]',
        expectedOutput: 'Pi / 2',
      },
    ],
    seeAlso: ['NIntegrate', 'D', 'Limit', 'Series', 'Sum', 'DSolve'],
    relatedGuides: ['Calculus', 'Symbolic Integration'],
    introduced: '1988 (1.0)',
  },
  Plot: {
    name: 'Plot',
    category: 'Built-in Symbol',
    usages: [
      {
        syntax: 'Plot[f, {x, xmin, xmax}]',
        description: 'generates a plot of f as a function of x from xmin to xmax.',
      },
      {
        syntax: 'Plot[{f1, f2, ...}, {x, xmin, xmax}]',
        description: 'plots several functions f_i together.',
      },
    ],
    details: [
      'Plots interactive zoomable curves with hover readouts.',
      'Combine with Manipulate to explore parameters dynamically with sliders.',
    ],
    examples: [
      {
        description: 'Plot Sin[x] and Cos[x] over one full period:',
        code: 'Plot[{Sin[x], Cos[x]}, {x, 0, 2 Pi}]',
      },
    ],
    seeAlso: ['Plot3D', 'ParametricPlot', 'ContourPlot', 'ListPlot', 'Manipulate'],
    relatedGuides: ['Function Visualization', 'Data Visualization'],
    introduced: '1988 (1.0)',
  },
  Plot3D: {
    name: 'Plot3D',
    category: 'Built-in Symbol',
    usages: [
      {
        syntax: 'Plot3D[f, {x, xmin, xmax}, {y, ymin, ymax}]',
        description: 'generates a three-dimensional surface plot of f as a function of x and y.',
      },
    ],
    details: [
      'Drag on the rendered surface to orbit in 3D and scroll to zoom.',
    ],
    examples: [
      {
        description: 'Render a radial wave surface:',
        code: 'Plot3D[Sin[Sqrt[x^2 + y^2]], {x, -5, 5}, {y, -5, 5}]',
      },
    ],
    seeAlso: ['Plot', 'ContourPlot', 'DensityPlot', 'Manipulate'],
    relatedGuides: ['Function Visualization', '3D Graphics'],
    introduced: '1988 (1.0)',
  },
  Manipulate: {
    name: 'Manipulate',
    category: 'Built-in Symbol',
    usages: [
      {
        syntax: 'Manipulate[expr, {u, umin, umax}]',
        description:
          'generates a version of expr with interactive controls allowing continuous manipulation of u.',
      },
    ],
    details: [
      'Supports multiple simultaneous slider controls and wraps both Plot and symbolic expressions.',
    ],
    examples: [
      {
        description: 'Interactive amplitude and frequency explorer:',
        code: 'Manipulate[Plot[A Sin[w x], {x, -2 Pi, 2 Pi}], {A, 1, 5}, {w, 1, 5}]',
      },
    ],
    seeAlso: ['Plot', 'Plot3D', 'Table', 'Solve'],
    relatedGuides: ['Interactive Manipulation', 'Dynamic Interactivity'],
    introduced: '2007 (6.0)',
  },
  Solve: {
    name: 'Solve',
    category: 'Built-in Symbol',
    usages: [
      {
        syntax: 'Solve[expr, vars]',
        description: 'attempts to solve the system expr of equations for the variables vars.',
      },
    ],
    details: [
      'Use double equals (==) for equations inside Solve, e.g. Solve[x^2 - 5 x + 6 == 0, x].',
      'Returns solutions as lists of replacement rules {{x -> r1}, {x -> r2}}.',
    ],
    examples: [
      {
        description: 'Solve a quadratic equation symbolically:',
        code: 'Solve[x^2 - 5 x + 6 == 0, x]',
        expectedOutput: '{{x -> 2}, {x -> 3}}',
      },
    ],
    seeAlso: ['NSolve', 'FindRoot', 'DSolve', 'Reduce', 'Factor', 'Simplify'],
    relatedGuides: ['Equation Solving', 'Algebra'],
    introduced: '1988 (1.0)',
  },
  D: {
    name: 'D',
    category: 'Built-in Symbol',
    usages: [
      {
        syntax: 'D[f, x]',
        description: 'gives the partial derivative ∂f/∂x.',
      },
      {
        syntax: 'D[f, {x, n}]',
        description: 'gives the multiple derivative ∂^n f / ∂x^n.',
      },
    ],
    details: [
      'Handles chain rule, product rule, quotient rule, and higher-order derivatives symbolically.',
    ],
    examples: [
      {
        description: 'Differentiate x^3 Sin[x] with respect to x:',
        code: 'D[x^3 Sin[x], x]',
      },
    ],
    seeAlso: ['Integrate', 'Limit', 'Series', 'Grad', 'DSolve'],
    relatedGuides: ['Calculus', 'Symbolic Differentiation'],
    introduced: '1988 (1.0)',
  },
  Table: {
    name: 'Table',
    category: 'Built-in Symbol',
    usages: [
      {
        syntax: 'Table[expr, {i, imax}]',
        description: 'generates a list of values of expr when i runs from 1 to imax.',
      },
      {
        syntax: 'Table[expr, {i, imin, imax, di}]',
        description: 'uses step size di.',
      },
    ],
    details: [
      'Supports nested iterators to construct 2D matrices.',
    ],
    examples: [
      {
        description: 'Create a list of squares from 1 to 8:',
        code: 'Table[k^2, {k, 1, 8}]',
        expectedOutput: '{1, 4, 9, 16, 25, 36, 49, 64}',
      },
    ],
    seeAlso: ['Range', 'Array', 'MatrixForm', 'Sum', 'Map'],
    relatedGuides: ['Constructing Lists', 'List Manipulation'],
    introduced: '1988 (1.0)',
  },
  MatrixForm: {
    name: 'MatrixForm',
    category: 'Built-in Symbol',
    usages: [
      {
        syntax: 'MatrixForm[list]',
        description: 'prints with the elements of list arranged in a regular array.',
      },
    ],
    details: [
      'Renders nested 2D lists as clean typeset matrices.',
    ],
    examples: [
      {
        description: 'Display a 3×3 identity matrix:',
        code: 'MatrixForm[IdentityMatrix[3]]',
      },
    ],
    seeAlso: ['Det', 'Inverse', 'Eigenvalues', 'Transpose', 'IdentityMatrix', 'Table'],
    relatedGuides: ['Matrices and Linear Algebra'],
    introduced: '1988 (1.0)',
  },
};

export const POPULAR_DOC_SYMBOLS: string[] = [
  'While',
  'Fibonacci',
  'AppendTo',
  'DeleteDuplicates',
  'Select',
  'PrimeQ',
  'Length',
  'Integrate',
  'D',
  'Solve',
  'Plot',
  'Plot3D',
  'Manipulate',
  'Table',
  'MatrixForm',
];

export function getWolframDoc(symbolName: string): WolframDocEntry {
  const clean = symbolName.trim();
  if (DOC_ENTRIES[clean]) {
    return DOC_ENTRIES[clean];
  }
  const ciKey = Object.keys(DOC_ENTRIES).find(
    (k) => k.toLowerCase() === clean.toLowerCase()
  );
  if (ciKey) return DOC_ENTRIES[ciKey];

  return {
    name: clean || 'WolframLanguage',
    category: 'Built-in Symbol',
    usages: [
      {
        syntax: `${clean || 'f'}[args...]`,
        description: `evaluates the Wolfram Language built-in function ${clean || 'f'} on the given arguments.`,
      },
    ],
    details: [
      'Wolfram Language built-in functions start with a capital letter and use square brackets [...] for arguments.',
      'Press Shift + Enter to evaluate the active cell in the notebook.',
    ],
    examples: [
      {
        description: `Try evaluating ${clean || 'Sin'} in a notebook cell:`,
        code: clean ? `${clean}[x]` : 'Sin[Pi / 4]',
      },
    ],
    seeAlso: ['While', 'Integrate', 'Solve', 'Plot', 'Table', 'Select'],
    relatedGuides: ['Core Language & Structure', 'Mathematical Functions'],
    introduced: '1988 (1.0)',
  };
}

export function searchWolframDocs(query: string): string[] {
  const q = query.trim().toLowerCase();
  const keys = Object.keys(DOC_ENTRIES);
  if (!q) return POPULAR_DOC_SYMBOLS;
  return keys.filter(
    (k) =>
      k.toLowerCase().includes(q) ||
      DOC_ENTRIES[k].usages.some((u) => u.description.toLowerCase().includes(q))
  );
}
