import { compile, type EvalFunction } from 'mathjs';
import type {
  GraphicsPrimitive,
  ParametricCurve,
  Plot2DCurve,
  PlotPayload,
} from '../types/notebook';
import { encodeUnicodeIdentForNerdamer } from './unicodeSymbols';

/**
 * Translate a Nerdamer-formatted scalar expression into a fast MathJS
 * numerical expression string suitable for compiled grid sampling.
 */
export function nerdamerToFastMathExpr(nerdExpr: string): string {
  return nerdExpr
    .replace(/\bInfinity\b/g, 'Infinity')
    .replace(/\bwlvPi\b/g, 'wlvPi')
    .replace(/\bwlvE\b/g, 'wlvE')
    .replace(/\bwlvI\b/g, 'wlvI');
}

export function compileScalarSampler(nerdExpr: string): EvalFunction {
  const mathExpr = nerdamerToFastMathExpr(nerdExpr);
  return compile(mathExpr);
}

export function toFiniteReal(val: unknown): number | null {
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : null;
  }
  if (val && typeof val === 'object') {
    const obj = val as { re?: number; im?: number; valueOf?: () => unknown };
    if (typeof obj.re === 'number' && typeof obj.im === 'number') {
      if (Math.abs(obj.im) < 1e-10 && Number.isFinite(obj.re)) {
        return obj.re;
      }
      return null;
    }
    if (typeof obj.valueOf === 'function') {
      const prim = Number(obj.valueOf());
      return Number.isFinite(prim) ? prim : null;
    }
  }
  return null;
}

/** Map a user variable name to its Nerdamer/MathJS scope key (protecting i, e, pi and Unicode glyphs) */
export function toSamplerVarKey(varName: string): string {
  if (varName === 'i') return 'wlvI';
  if (varName === 'e') return 'wlvE';
  if (varName === 'pi') return 'wlvPi';
  return encodeUnicodeIdentForNerdamer(varName);
}

function linspace(min: number, max: number, count: number): number[] {
  if (count <= 1) return [min];
  const arr = new Array<number>(count);
  const step = (max - min) / (count - 1);
  for (let i = 0; i < count; i++) {
    arr[i] = i === count - 1 ? max : min + i * step;
  }
  return arr;
}

/**
 * Break extreme vertical asymptote jumps (e.g. Tan[x], 1/x) by inserting null
 * where consecutive finite values jump wildly in opposite directions.
 */
function sanitizeAsymptotes(values: (number | null)[]): (number | null)[] {
  const finite = values
    .filter((v): v is number => v !== null)
    .map((v) => Math.abs(v))
    .sort((a, b) => a - b);

  if (finite.length < 10) return values;

  const p95 = finite[Math.floor(finite.length * 0.95)] || 1;
  const clipLimit = Math.max(p95 * 12, 50);

  const out = [...values];
  for (let i = 0; i < out.length; i++) {
    const curr = out[i];
    if (curr !== null && Math.abs(curr) > clipLimit) {
      out[i] = null;
    }
  }

  for (let i = 1; i < out.length; i++) {
    const prev = out[i - 1];
    const curr = out[i];
    if (
      prev !== null &&
      curr !== null &&
      Math.sign(prev) !== Math.sign(curr) &&
      Math.abs(curr - prev) > Math.max(p95 * 6, 20)
    ) {
      out[i] = null;
    }
  }

  return out;
}

export function samplePlot2D(
  specs: Array<{ label: string; nerdExpr: string }>,
  xVar: string,
  xMin: number,
  xMax: number,
  samples = 400
): Extract<PlotPayload, { kind: 'plot2d' }> {
  const xs = linspace(xMin, xMax, samples);
  const varKey = toSamplerVarKey(xVar);

  const curves: Plot2DCurve[] = specs.map(({ label, nerdExpr }) => {
    const fn = compileScalarSampler(nerdExpr);
    const scope: Record<string, number> = { [varKey]: 0 };
    const rawY: (number | null)[] = new Array(xs.length);

    for (let i = 0; i < xs.length; i++) {
      scope[varKey] = xs[i];
      try {
        rawY[i] = toFiniteReal(fn.evaluate(scope));
      } catch {
        rawY[i] = null;
      }
    }

    return {
      label,
      x: xs,
      y: sanitizeAsymptotes(rawY),
      mode: 'lines',
    };
  });

  return {
    kind: 'plot2d',
    curves,
    xVar,
    xRange: [xMin, xMax],
  };
}

export function sampleParametric2D(
  specs: Array<{ label: string; xNerdExpr: string; yNerdExpr: string }>,
  tVar: string,
  tMin: number,
  tMax: number,
  samples = 500,
  polar = false
): Extract<PlotPayload, { kind: 'parametric2d' }> {
  const ts = linspace(tMin, tMax, samples);
  const varKey = toSamplerVarKey(tVar);

  const curves: ParametricCurve[] = specs.map(
    ({ label, xNerdExpr, yNerdExpr }) => {
      const fx = compileScalarSampler(xNerdExpr);
      const fy = compileScalarSampler(yNerdExpr);
      const scope: Record<string, number> = { [varKey]: 0 };
      const xs: (number | null)[] = new Array(ts.length);
      const ys: (number | null)[] = new Array(ts.length);

      for (let i = 0; i < ts.length; i++) {
        scope[varKey] = ts[i];
        try {
          const xv = toFiniteReal(fx.evaluate(scope));
          const yv = toFiniteReal(fy.evaluate(scope));
          if (xv !== null && yv !== null) {
            xs[i] = xv;
            ys[i] = yv;
          } else {
            xs[i] = null;
            ys[i] = null;
          }
        } catch {
          xs[i] = null;
          ys[i] = null;
        }
      }

      return { label, x: xs, y: ys };
    }
  );

  return {
    kind: 'parametric2d',
    curves,
    tVar,
    tRange: [tMin, tMax],
    polar,
  };
}

export function samplePolar2D(
  specs: Array<{ label: string; rNerdExpr: string }>,
  tVar: string,
  tMin: number,
  tMax: number,
  samples = 500
): Extract<PlotPayload, { kind: 'parametric2d' }> {
  const varKey = toSamplerVarKey(tVar);
  const paramSpecs = specs.map(({ label, rNerdExpr }) => ({
    label,
    xNerdExpr: `(${rNerdExpr})*cos(${varKey})`,
    yNerdExpr: `(${rNerdExpr})*sin(${varKey})`,
  }));
  return sampleParametric2D(paramSpecs, tVar, tMin, tMax, samples, true);
}

export function sampleSurfaceGrid(
  kind: 'plot3d' | 'contour' | 'density',
  label: string,
  nerdExpr: string,
  xVar: string,
  xMin: number,
  xMax: number,
  yVar: string,
  yMin: number,
  yMax: number,
  resolution?: number
): Extract<PlotPayload, { kind: 'plot3d' | 'contour' | 'density' }> {
  const gridN = resolution ?? (kind === 'plot3d' ? 48 : 64);
  const xs = linspace(xMin, xMax, gridN);
  const ys = linspace(yMin, yMax, gridN);
  const xKey = toSamplerVarKey(xVar);
  const yKey = toSamplerVarKey(yVar);

  const fn = compileScalarSampler(nerdExpr);
  const scope: Record<string, number> = { [xKey]: 0, [yKey]: 0 };

  // Plotly surface, contour & heatmap expect z[rowIdx][colIdx] where rowIdx -> y, colIdx -> x
  const z: (number | null)[][] = new Array(ys.length);
  for (let row = 0; row < ys.length; row++) {
    scope[yKey] = ys[row];
    const zRow: (number | null)[] = new Array(xs.length);
    for (let col = 0; col < xs.length; col++) {
      scope[xKey] = xs[col];
      try {
        zRow[col] = toFiniteReal(fn.evaluate(scope));
      } catch {
        zRow[col] = null;
      }
    }
    z[row] = zRow;
  }

  return {
    kind,
    label,
    xVar,
    yVar,
    x: xs,
    y: ys,
    z,
  };
}

export function sampleVectorField(
  label: string,
  vxNerdExpr: string,
  vyNerdExpr: string,
  xVar: string,
  xMin: number,
  xMax: number,
  yVar: string,
  yMin: number,
  yMax: number,
  gridN = 15
): Extract<PlotPayload, { kind: 'vector' }> {
  const xs = linspace(xMin, xMax, gridN);
  const ys = linspace(yMin, yMax, gridN);
  const xKey = toSamplerVarKey(xVar);
  const yKey = toSamplerVarKey(yVar);

  const fvx = compileScalarSampler(vxNerdExpr);
  const fvy = compileScalarSampler(vyNerdExpr);
  const scope: Record<string, number> = { [xKey]: 0, [yKey]: 0 };

  const dxStep = (xMax - xMin) / Math.max(1, gridN - 1);
  const dyStep = (yMax - yMin) / Math.max(1, gridN - 1);
  const maxArrowLen = Math.min(dxStep, dyStep) * 0.72;

  const raw: Array<{ x0: number; y0: number; vx: number; vy: number; mag: number }> = [];
  let maxMag = 0;

  for (const y0 of ys) {
    scope[yKey] = y0;
    for (const x0 of xs) {
      scope[xKey] = x0;
      try {
        const vx = toFiniteReal(fvx.evaluate(scope));
        const vy = toFiniteReal(fvy.evaluate(scope));
        if (vx !== null && vy !== null) {
          const mag = Math.hypot(vx, vy);
          if (mag > 1e-12) {
            raw.push({ x0, y0, vx, vy, mag });
            if (mag > maxMag) maxMag = mag;
          }
        }
      } catch {
        // skip singular point
      }
    }
  }

  const arrows = raw.map(({ x0, y0, vx, vy, mag }) => {
    const scale = maxMag > 0 ? (0.35 + 0.65 * (mag / maxMag)) * maxArrowLen / mag : 0;
    const dx = vx * scale;
    const dy = vy * scale;
    return {
      x0: x0 - dx * 0.35,
      y0: y0 - dy * 0.35,
      x1: x0 + dx * 0.65,
      y1: y0 + dy * 0.65,
      mag,
    };
  });

  return {
    kind: 'vector',
    label,
    xVar,
    yVar,
    xRange: [xMin, xMax],
    yRange: [yMin, yMax],
    arrows,
  };
}

export function buildGraphicsPayload(
  primitives: GraphicsPrimitive[]
): Extract<PlotPayload, { kind: 'graphics' }> {
  return {
    kind: 'graphics',
    primitives,
  };
}
