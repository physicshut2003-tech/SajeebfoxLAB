import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { createPortal } from 'react-dom';

interface RgbaColor {
  r: number;
  g: number;
  b: number;
  a: number;
}

interface HsvaColor {
  h: number; // 0..360
  s: number; // 0..1
  v: number; // 0..1
  a: number; // 0..1
}

const QUICK_SWATCHES = [
  '#000000',
  '#333333',
  '#666666',
  '#999999',
  '#cccccc',
  '#ffffff',
  '#dd1100',
  '#e67e22',
  '#f1c40f',
  '#27ae60',
  '#16a085',
  '#1d5fa7',
  '#2980b9',
  '#8e44ad',
  '#fff8db',
  '#eef6ff',
];

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function parseColorToRgba(input?: string): RgbaColor {
  if (!input || input === 'transparent') {
    return { r: 29, g: 95, b: 167, a: 1 };
  }
  const s = input.trim();
  const hexMatch = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(s);
  if (hexMatch) {
    const raw = hexMatch[1];
    if (raw.length === 3) {
      return {
        r: parseInt(raw[0] + raw[0], 16),
        g: parseInt(raw[1] + raw[1], 16),
        b: parseInt(raw[2] + raw[2], 16),
        a: 1,
      };
    }
    if (raw.length === 6) {
      return {
        r: parseInt(raw.slice(0, 2), 16),
        g: parseInt(raw.slice(2, 4), 16),
        b: parseInt(raw.slice(4, 6), 16),
        a: 1,
      };
    }
    return {
      r: parseInt(raw.slice(0, 2), 16),
      g: parseInt(raw.slice(2, 4), 16),
      b: parseInt(raw.slice(4, 6), 16),
      a: parseInt(raw.slice(6, 8), 16) / 255,
    };
  }
  const rgbaMatch =
    /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)$/i.exec(s);
  if (rgbaMatch) {
    return {
      r: clamp(Number(rgbaMatch[1]), 0, 255),
      g: clamp(Number(rgbaMatch[2]), 0, 255),
      b: clamp(Number(rgbaMatch[3]), 0, 255),
      a: rgbaMatch[4] !== undefined ? clamp(Number(rgbaMatch[4]), 0, 1) : 1,
    };
  }
  return { r: 29, g: 95, b: 167, a: 1 };
}

function rgbaToHsva({ r, g, b, a }: RgbaColor): HsvaColor {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;

  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : d / max;
  const v = max;
  return { h, s, v, a };
}

function hsvaToRgba({ h, s, v, a }: HsvaColor): RgbaColor {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let rn = 0;
  let gn = 0;
  let bn = 0;
  if (h < 60) [rn, gn, bn] = [c, x, 0];
  else if (h < 120) [rn, gn, bn] = [x, c, 0];
  else if (h < 180) [rn, gn, bn] = [0, c, x];
  else if (h < 240) [rn, gn, bn] = [0, x, c];
  else if (h < 300) [rn, gn, bn] = [x, 0, c];
  else [rn, gn, bn] = [c, 0, x];

  return {
    r: Math.round((rn + m) * 255),
    g: Math.round((gn + m) * 255),
    b: Math.round((bn + m) * 255),
    a,
  };
}

function rgbaToHex({ r, g, b }: RgbaColor): string {
  const toHex = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function formatCssColor(rgba: RgbaColor): string {
  if (rgba.a >= 0.995) {
    return rgbaToHex(rgba);
  }
  return `rgba(${rgba.r}, ${rgba.g}, ${rgba.b}, ${Number(rgba.a.toFixed(2))})`;
}

interface HsvColorPickerProps {
  value?: string;
  label: string;
  testId?: string;
  onChange: (nextColor: string | undefined) => void;
}

export function HsvColorPicker({
  value,
  label,
  testId,
  onChange,
}: HsvColorPickerProps) {
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const svBoxRef = useRef<HTMLDivElement | null>(null);
  const hueBarRef = useRef<HTMLDivElement | null>(null);
  const alphaBarRef = useRef<HTMLDivElement | null>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number }>({
    top: 120,
    left: 120,
  });
  const [hsva, setHsva] = useState<HsvaColor>(() =>
    rgbaToHsva(parseColorToRgba(value))
  );
  const [hexDraft, setHexDraft] = useState(() =>
    rgbaToHex(parseColorToRgba(value))
  );

  // Sync internal HSVA when value prop changes externally while closed
  useEffect(() => {
    if (!isOpen) {
      const parsed = parseColorToRgba(value);
      setHsva(rgbaToHsva(parsed));
      setHexDraft(rgbaToHex(parsed));
    }
  }, [value, isOpen]);

  const emitHsva = useCallback(
    (next: HsvaColor) => {
      setHsva(next);
      const rgba = hsvaToRgba(next);
      setHexDraft(rgbaToHex(rgba));
      onChange(formatCssColor(rgba));
    },
    [onChange]
  );

  const updatePopoverPosition = useCallback(() => {
    const btn = triggerRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const popWidth = 244;
    const popHeight = 320;
    const left = clamp(rect.left - popWidth - 10, 12, window.innerWidth - popWidth - 12);
    const top = clamp(rect.top - 24, 52, window.innerHeight - popHeight - 12);
    setCoords({ top, left });
  }, []);

  const toggleOpen = () => {
    if (!isOpen) {
      const parsed = parseColorToRgba(value);
      setHsva(rgbaToHsva(parsed));
      setHexDraft(rgbaToHex(parsed));
      updatePopoverPosition();
    }
    setIsOpen((prev) => !prev);
  };

  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        popoverRef.current?.contains(target) ||
        triggerRef.current?.contains(target)
      ) {
        return;
      }
      setIsOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen]);

  const updateSvFromClient = useCallback(
    (clientX: number, clientY: number) => {
      const el = svBoxRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const s = clamp((clientX - rect.left) / rect.width, 0, 1);
      const v = clamp(1 - (clientY - rect.top) / rect.height, 0, 1);
      emitHsva({ ...hsva, s, v });
    },
    [hsva, emitHsva]
  );

  const updateHueFromClient = useCallback(
    (clientX: number) => {
      const el = hueBarRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const h = clamp(((clientX - rect.left) / rect.width) * 360, 0, 360);
      emitHsva({ ...hsva, h });
    },
    [hsva, emitHsva]
  );

  const updateAlphaFromClient = useCallback(
    (clientX: number) => {
      const el = alphaBarRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const a = clamp((clientX - rect.left) / rect.width, 0, 1);
      emitHsva({ ...hsva, a });
    },
    [hsva, emitHsva]
  );

  const startDrag = (
    e: ReactPointerEvent<HTMLDivElement>,
    handler: (x: number, y: number) => void
  ) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    handler(e.clientX, e.clientY);
  };

  const rgba = hsvaToRgba(hsva);
  const pureHueHex = rgbaToHex(hsvaToRgba({ h: hsva.h, s: 1, v: 1, a: 1 }));

  return (
    <div className="inline-flex items-center">
      <button
        ref={triggerRef}
        type="button"
        onClick={toggleOpen}
        data-testid={testId}
        aria-label={label}
        aria-expanded={isOpen}
        title={label}
        className="w-7 h-6 rounded border border-[var(--border-strong)] p-0.5 bg-[var(--bg-surface)] hover:border-[var(--accent-active)] transition-colors cursor-pointer flex items-center justify-center"
      >
        <span
          className="block w-full h-full rounded-[2px] border border-black/10"
          style={
            value
              ? { backgroundColor: value }
              : {
                  backgroundImage:
                    'linear-gradient(45deg, #ccc 25%, transparent 25%), linear-gradient(-45deg, #ccc 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #ccc 75%), linear-gradient(-45deg, transparent 75%, #ccc 75%)',
                  backgroundSize: '6px 6px',
                  backgroundPosition: '0 0, 0 3px, 3px -3px, -3px 0px',
                }
          }
        />
      </button>

      {isOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            data-testid={testId ? `${testId}-popover` : 'hsv-color-popover'}
            style={{
              position: 'fixed',
              top: `${coords.top}px`,
              left: `${coords.left}px`,
              zIndex: 80,
            }}
            className="w-[258px] rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-xl p-2.5 space-y-2.5 text-xs text-[var(--text-primary)] select-none"
          >
            {/* 2D Saturation / Value Square */}
            <div
              ref={svBoxRef}
              onPointerDown={(e) => startDrag(e, updateSvFromClient)}
              onPointerMove={(e) => {
                if (e.buttons === 1) updateSvFromClient(e.clientX, e.clientY);
              }}
              style={{ backgroundColor: pureHueHex }}
              className="relative w-full h-[132px] rounded cursor-crosshair overflow-hidden border border-black/15"
            >
              <div
                className="absolute inset-0"
                style={{
                  background:
                    'linear-gradient(to right, #ffffff 0%, rgba(255,255,255,0) 100%)',
                }}
              />
              <div
                className="absolute inset-0"
                style={{
                  background:
                    'linear-gradient(to bottom, rgba(0,0,0,0) 0%, #000000 100%)',
                }}
              />
              <span
                style={{
                  left: `${hsva.s * 100}%`,
                  top: `${(1 - hsva.v) * 100}%`,
                }}
                className="pointer-events-none absolute w-3.5 h-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.65)]"
              />
            </div>

            {/* Hue Rainbow Bar */}
            <div
              ref={hueBarRef}
              onPointerDown={(e) =>
                startDrag(e, (x) => updateHueFromClient(x))
              }
              onPointerMove={(e) => {
                if (e.buttons === 1) updateHueFromClient(e.clientX);
              }}
              style={{
                background:
                  'linear-gradient(to right, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)',
              }}
              className="relative h-3 rounded-full cursor-pointer border border-black/15"
            >
              <span
                style={{ left: `${(hsva.h / 360) * 100}%` }}
                className="pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-white border border-black/40 shadow"
              />
            </div>

            {/* Alpha Transparency Bar */}
            <div
              ref={alphaBarRef}
              onPointerDown={(e) =>
                startDrag(e, (x) => updateAlphaFromClient(x))
              }
              onPointerMove={(e) => {
                if (e.buttons === 1) updateAlphaFromClient(e.clientX);
              }}
              style={{
                backgroundImage:
                  'linear-gradient(45deg, #ccc 25%, transparent 25%), linear-gradient(-45deg, #ccc 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #ccc 75%), linear-gradient(-45deg, transparent 75%, #ccc 75%)',
                backgroundSize: '8px 8px',
                backgroundPosition: '0 0, 0 4px, 4px -4px, -4px 0px',
              }}
              className="relative h-3 rounded-full cursor-pointer border border-black/15 overflow-hidden"
            >
              <div
                className="absolute inset-0"
                style={{
                  background: `linear-gradient(to right, rgba(${rgba.r},${rgba.g},${rgba.b},0) 0%, rgba(${rgba.r},${rgba.g},${rgba.b},1) 100%)`,
                }}
              />
              <span
                style={{ left: `${hsva.a * 100}%` }}
                className="pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-white border border-black/40 shadow"
              />
            </div>

            {/* Hex + R / G / B numeric inputs */}
            <div className="grid grid-cols-5 gap-1.5 pt-0.5">
              <label className="col-span-2 flex flex-col gap-0.5">
                <input
                  type="text"
                  value={hexDraft}
                  onChange={(e) => {
                    const nextHex = e.target.value;
                    setHexDraft(nextHex);
                    if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(nextHex.trim())) {
                      const parsed = parseColorToRgba(nextHex.trim());
                      const nextHsva = rgbaToHsva({ ...parsed, a: hsva.a });
                      setHsva(nextHsva);
                      onChange(formatCssColor({ ...parsed, a: hsva.a }));
                    }
                  }}
                  aria-label="Hex color"
                  className="w-full px-1.5 py-0.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] font-mono text-[11px] text-center focus:outline-none focus:border-[var(--accent-active)]"
                />
                <span className="text-[9px] text-center text-[var(--text-muted)]">
                  Hex
                </span>
              </label>

              {(['r', 'g', 'b'] as const).map((chan) => (
                <label key={chan} className="flex flex-col gap-0.5">
                  <input
                    type="number"
                    min={0}
                    max={255}
                    value={rgba[chan]}
                    onChange={(e) => {
                      const num = clamp(Number(e.target.value) || 0, 0, 255);
                      const nextRgba = { ...rgba, [chan]: num };
                      emitHsva(rgbaToHsva(nextRgba));
                    }}
                    aria-label={chan.toUpperCase()}
                    className="w-full px-0.5 py-0.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] font-mono text-[11px] text-center focus:outline-none focus:border-[var(--accent-active)] [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                  <span className="text-[9px] text-center uppercase text-[var(--text-muted)]">
                    {chan}
                  </span>
                </label>
              ))}
            </div>

            {/* Quick Swatches Grid */}
            <div className="grid grid-cols-8 gap-1 pt-1 border-t border-[var(--border-hairline)]">
              {QUICK_SWATCHES.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => {
                    const parsed = parseColorToRgba(swatch);
                    setHsva(rgbaToHsva(parsed));
                    setHexDraft(swatch);
                    onChange(swatch);
                  }}
                  title={swatch}
                  aria-label={`Select color ${swatch}`}
                  style={{ backgroundColor: swatch }}
                  className="w-5 h-5 rounded-[3px] border border-black/15 hover:scale-110 transition-transform cursor-pointer"
                />
              ))}
            </div>

            <div className="flex items-center justify-between pt-1 border-t border-[var(--border-hairline)]">
              <button
                type="button"
                onClick={() => {
                  onChange(undefined);
                  setIsOpen(false);
                }}
                className="text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline cursor-pointer"
              >
                Reset default
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="px-2 py-0.5 rounded bg-[var(--bg-subtle)] border border-[var(--border-strong)] text-[11px] hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
