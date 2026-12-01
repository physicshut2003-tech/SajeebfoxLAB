import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Pause, Play, RotateCcw } from 'lucide-react';
import type { ManipulatePayload, WolframValue } from '../types/notebook';
import { PlotRenderer } from './PlotRenderer';
import { MathOutput } from './MathOutput';

interface ManipulateWidgetProps {
  manipulateData: ManipulatePayload;
  executionNumber: number | null;
  theme?: 'light' | 'dark';
}

function formatParamValue(val: number, isDiscrete: boolean): string {
  if (isDiscrete && Number.isInteger(val)) return String(val);
  if (Math.abs(val) < 1e-10) return '0.00';
  if (Math.abs(val) >= 100) return val.toFixed(1);
  return val.toFixed(2);
}

export function ManipulateWidget({
  manipulateData,
  executionNumber,
  theme = 'light',
}: ManipulateWidgetProps) {
  const { controls, bodyLabel, evaluateWithParams } = manipulateData;

  const [params, setParams] = useState<Record<string, number>>(() => {
    const init: Record<string, number> = {};
    for (const c of controls) {
      init[c.name] = c.initial;
    }
    return init;
  });

  const [isPlaying, setIsPlaying] = useState(false);
  const [animatedParam, setAnimatedParam] = useState<string>(
    controls[0]?.name ?? ''
  );

  // Reset local parameter state whenever a cell is re-evaluated with a new Manipulate payload
  useEffect(() => {
    const init: Record<string, number> = {};
    for (const c of controls) {
      init[c.name] = c.initial;
    }
    setParams(init);
    setIsPlaying(false);
    setAnimatedParam(controls[0]?.name ?? '');
  }, [manipulateData, controls]);

  const directionRef = useRef<1 | -1>(1);
  const lastFrameRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isPlaying) {
      lastFrameRef.current = null;
      return;
    }

    const activeCtrl =
      controls.find((c) => c.name === animatedParam) ?? controls[0];
    if (!activeCtrl) return;

    const span = activeCtrl.max - activeCtrl.min;
    const speedPerMs = span / 4200;
    let rafId = 0;

    const tick = (now: number) => {
      if (lastFrameRef.current === null) {
        lastFrameRef.current = now;
      }
      const dt = Math.min(now - lastFrameRef.current, 64);
      if (dt >= 32) {
        lastFrameRef.current = now;
        setParams((prev) => {
          const curr = prev[activeCtrl.name] ?? activeCtrl.initial;
          let next = curr + directionRef.current * speedPerMs * dt;
          if (next >= activeCtrl.max) {
            next = activeCtrl.max;
            directionRef.current = -1;
          } else if (next <= activeCtrl.min) {
            next = activeCtrl.min;
            directionRef.current = 1;
          }
          if (activeCtrl.isDiscrete) {
            const steps = Math.round((next - activeCtrl.min) / activeCtrl.step);
            next = Math.min(
              activeCtrl.max,
              activeCtrl.min + steps * activeCtrl.step
            );
          }
          return { ...prev, [activeCtrl.name]: next };
        });
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPlaying, animatedParam, controls]);

  const { liveValue, evalError } = useMemo<{
    liveValue: WolframValue | null;
    evalError: string | null;
  }>(() => {
    try {
      return { liveValue: evaluateWithParams(params), evalError: null };
    } catch (err) {
      return {
        liveValue: null,
        evalError: err instanceof Error ? err.message : 'Evaluation failed.',
      };
    }
  }, [evaluateWithParams, params]);

  const handleSliderChange = (name: string, nextVal: number) => {
    setParams((prev) => ({ ...prev, [name]: nextVal }));
  };

  const handleReset = () => {
    setIsPlaying(false);
    directionRef.current = 1;
    const init: Record<string, number> = {};
    for (const c of controls) {
      init[c.name] = c.initial;
    }
    setParams(init);
  };

  return (
    <div
      data-testid="manipulate-widget"
      className="w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden"
    >
      {/* Clean Mathematica-style Control Panel above output */}
      <div className="bg-[var(--bg-subtle)] border-b border-[var(--border-hairline)] px-4 py-3 space-y-3">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsPlaying((prev) => !prev)}
              aria-label={isPlaying ? 'Pause animation' : 'Play animation'}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                isPlaying
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)] hover:opacity-90'
                  : 'bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)]'
              }`}
            >
              {isPlaying ? (
                <>
                  <Pause className="w-3 h-3 fill-current" aria-hidden="true" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                  <span>Play</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleReset}
              aria-label="Reset Manipulate parameters"
              title="Reset parameters to initial values"
              className="inline-flex items-center gap-1.5 px-2 py-1 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] rounded transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>Reset</span>
            </button>
          </div>

          <span className="wolfram-code font-mono text-[11px] text-[var(--text-muted)] truncate max-w-[360px]">
            {bodyLabel}
          </span>
        </div>

        {/* Parameter Range Sliders */}
        <div
          className={`grid gap-x-6 gap-y-2.5 ${
            controls.length > 1 ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'
          }`}
        >
          {controls.map((ctrl) => {
            const currentVal = params[ctrl.name] ?? ctrl.initial;
            const isTarget = animatedParam === ctrl.name;
            const sliderId = `manipulate-${executionNumber ?? 'x'}-${ctrl.name}`;

            return (
              <div
                key={ctrl.name}
                className="flex items-center gap-3 min-w-0"
              >
                {controls.length > 1 ? (
                  <button
                    type="button"
                    onClick={() => setAnimatedParam(ctrl.name)}
                    title={`Select ${ctrl.name} for Play animation`}
                    aria-label={`Animate parameter ${ctrl.name}`}
                    className={`w-9 text-left font-mono text-xs font-medium shrink-0 transition-colors cursor-pointer ${
                      isTarget
                        ? 'text-[var(--accent-active)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {ctrl.name}
                  </button>
                ) : (
                  <label
                    htmlFor={sliderId}
                    className="w-9 font-mono text-xs font-medium text-[var(--accent-active)] shrink-0"
                  >
                    {ctrl.name}
                  </label>
                )}

                <input
                  id={sliderId}
                  type="range"
                  min={ctrl.min}
                  max={ctrl.max}
                  step={ctrl.step}
                  value={currentVal}
                  aria-label={`Parameter ${ctrl.name}`}
                  onChange={(e) => {
                    setAnimatedParam(ctrl.name);
                    handleSliderChange(ctrl.name, Number(e.target.value));
                  }}
                  className="wolfram-slider flex-1 min-w-0 cursor-pointer"
                />

                <span
                  data-testid={`manipulate-readout-${ctrl.name}`}
                  className="w-14 text-right font-mono text-xs tabular-nums text-[var(--text-primary)] shrink-0"
                >
                  {formatParamValue(currentVal, ctrl.isDiscrete)}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Live Output Viewport */}
      {evalError ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 px-4 py-3 text-[var(--status-error)] text-xs font-mono"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{evalError}</span>
        </div>
      ) : liveValue?.kind === 'plot' && liveValue.plotData ? (
        <PlotRenderer plotData={liveValue.plotData} embedded theme={theme} />
      ) : liveValue ? (
        <div className="py-2">
          <MathOutput value={liveValue} executionNumber={executionNumber} />
        </div>
      ) : null}
    </div>
  );
}
