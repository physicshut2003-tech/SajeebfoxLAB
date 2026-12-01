import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import type { KernelSnapshot } from '../types/notebook';

interface ReferenceDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  snapshot: KernelSnapshot;
  onInsertExample: (code: string) => void;
}

interface ExampleItem {
  category: string;
  label: string;
  code: string;
}

const WOLFRAM_EXAMPLES: ExampleItem[] = [
  {
    category: 'Visualization',
    label: 'Multi-curve 2D plot',
    code: 'Plot[{Sin[x], Cos[x]}, {x, -Pi, Pi}]',
  },
  {
    category: 'Visualization',
    label: 'Parametric Lissajous curve',
    code: 'ParametricPlot[{Cos[3 t], Sin[2 t]}, {t, 0, 2 Pi}]',
  },
  {
    category: 'Visualization',
    label: '3D surface plot',
    code: 'Plot3D[Sin[Sqrt[x^2 + y^2]], {x, -5, 5}, {y, -5, 5}]',
  },
  {
    category: 'Visualization',
    label: '2D contour heatmap',
    code: 'ContourPlot[Sin[x] Cos[y], {x, -Pi, Pi}, {y, -Pi, Pi}]',
  },
  {
    category: 'Interactive',
    label: 'Damped wave Manipulate',
    code: 'Manipulate[Plot[A Exp[-0.2 x] Sin[w x + phi], {x, 0, 15}], {A, 1, 5}, {w, 1, 6}, {phi, 0, 2 Pi}]',
  },
  {
    category: 'Calculus',
    label: 'Higher-order derivative',
    code: 'D[Sin[x^2], {x, 2}]',
  },
  {
    category: 'Calculus',
    label: 'Indefinite integral',
    code: 'Integrate[x Exp[x], x]',
  },
  {
    category: 'Calculus',
    label: 'Limit at 0',
    code: 'Limit[Sin[x]/x, x -> 0]',
  },
  {
    category: 'Calculus',
    label: 'Taylor series expansion',
    code: 'Series[Exp[x], {x, 0, 5}]',
  },
  {
    category: 'Algebra',
    label: 'Trigonometric simplification',
    code: 'Simplify[Sin[x]^2 + Cos[x]^2]',
  },
  {
    category: 'Algebra',
    label: 'Euler identity (FullSimplify)',
    code: 'FullSimplify[E^(I Pi) + 1]',
  },
  {
    category: 'Algebra',
    label: 'Expand & Factor',
    code: 'Expand[(x + 1)(x - 1)(x + 2)]',
  },
  {
    category: 'Algebra',
    label: 'Factor polynomial',
    code: 'Factor[x^3 - x]',
  },
  {
    category: 'Equations & Rules',
    label: 'Symbolic equation solver',
    code: 'Solve[x^2 - 5 x + 6 == 0, x]',
  },
  {
    category: 'Equations & Rules',
    label: 'Numerical root solver',
    code: 'NSolve[x^3 - 2 x - 5 == 0, x]',
  },
  {
    category: 'Equations & Rules',
    label: 'ReplaceAll substitution',
    code: 'x^2 + 2 x /. x -> 3',
  },
  {
    category: 'Numerics & Lists',
    label: 'High-precision numeric value',
    code: 'N[Pi, 20]',
  },
  {
    category: 'Numerics & Lists',
    label: 'Table with step',
    code: 'Table[i^2, {i, 1, 9, 2}]',
  },
];

export function ReferenceDrawer({
  isOpen,
  onClose,
  snapshot,
  onInsertExample,
}: ReferenceDrawerProps) {
  const [activeTab, setActiveTab] = useState<'syntax' | 'kernel'>('syntax');

  if (!isOpen) return null;

  return (
    <aside
      aria-label="Wolfram Reference and Kernel State"
      className="w-full lg:w-[340px] shrink-0 border-t lg:border-t-0 lg:border-l border-[var(--border-hairline)] bg-[var(--bg-surface)] flex flex-col"
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border-hairline)]">
        <div className="flex items-center gap-1 p-0.5 bg-[var(--bg-subtle)] rounded-md border border-[var(--border-hairline)]">
          <button
            type="button"
            onClick={() => setActiveTab('syntax')}
            className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'syntax'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            Syntax Examples
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('kernel')}
            className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'kernel'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            Kernel ({snapshot.symbols.length})
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close reference panel"
          className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] rounded transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {activeTab === 'syntax' ? (
          <>
            <div className="text-xs text-[var(--text-secondary)] leading-relaxed space-y-1.5">
              <p>
                Built-in functions require capital letters and square brackets (
                <code className="font-mono text-[var(--text-primary)]">Sin[x]</code>,{' '}
                <code className="font-mono text-[var(--text-primary)]">Exp[x]</code>).
              </p>
              <p>
                Constants:{' '}
                <code className="font-mono text-[var(--text-primary)]">
                  Pi, E, I, Infinity
                </code>
                . Use{' '}
                <code className="font-mono text-[var(--accent-active)]">%</code> for
                the previous output and{' '}
                <code className="font-mono text-[var(--text-primary)]">;</code> to
                suppress output.
              </p>
            </div>

            <div className="space-y-2">
              {WOLFRAM_EXAMPLES.map((item) => (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => onInsertExample(item.code)}
                  className="w-full text-left p-2.5 rounded-md bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] transition-colors cursor-pointer group"
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-[11px] text-[var(--text-muted)]">
                      {item.category} · {item.label}
                    </span>
                    <Plus
                      className="w-3.5 h-3.5 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] transition-colors shrink-0"
                      aria-hidden="true"
                    />
                  </div>
                  <code className="wolfram-code block font-mono text-xs text-[var(--text-primary)] truncate">
                    {item.code}
                  </code>
                </button>
              ))}
            </div>
          </>
        ) : (
          <div className="space-y-4">
            <div className="pb-3 border-b border-[var(--border-hairline)]">
              <div className="text-xs text-[var(--text-secondary)] mb-1">
                Previous Output (%)
              </div>
              {snapshot.lastOutputWolfram ? (
                <code className="wolfram-code block font-mono text-xs text-[var(--accent-active)] bg-[var(--bg-canvas)] px-2.5 py-2 rounded border border-[var(--border-hairline)] break-all">
                  {snapshot.lastOutputWolfram}
                </code>
              ) : (
                <p className="text-xs text-[var(--text-muted)]">
                  No output recorded yet.
                </p>
              )}
            </div>

            <div>
              <div className="text-xs text-[var(--text-secondary)] mb-2">
                Defined Variables &amp; Functions
              </div>
              {snapshot.symbols.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                  No user symbols defined in this kernel session. Assign with{' '}
                  <code className="wolfram-code font-mono text-[var(--text-primary)]">
                    a = 5
                  </code>{' '}
                  or{' '}
                  <code className="wolfram-code font-mono text-[var(--text-primary)]">
                    f[x_] := x^2 + 3 x
                  </code>
                  .
                </p>
              ) : (
                <div className="space-y-2">
                  {snapshot.symbols.map((sym) => (
                    <div
                      key={`${sym.kind}-${sym.name}`}
                      className="p-2.5 rounded-md bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                    >
                      <div className="text-[11px] text-[var(--text-muted)] mb-1">
                        {sym.kind === 'function' ? 'Function' : 'Variable'}
                      </div>
                      <code className="wolfram-code block font-mono text-xs text-[var(--text-primary)] break-all">
                        <span className="text-[var(--accent-active)]">
                          {sym.signature}
                        </span>{' '}
                        {sym.kind === 'function' ? ':=' : '='} {sym.definition}
                      </code>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
