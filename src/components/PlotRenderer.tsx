import { useMemo } from 'react';
import createPlotlyComponent from 'react-plotly.js/factory';
import Plotly from 'plotly.js-dist-min';
import type { Config, Data, Layout, Shape } from 'plotly.js';
import type { PlotPayload } from '../types/notebook';

// Bulletproof CJS/ESM interop for Vite dev & production builds
const resolveFactory =
  (
    createPlotlyComponent as unknown as {
      default?: typeof createPlotlyComponent;
    }
  ).default ?? createPlotlyComponent;

const resolvePlotly =
  (Plotly as unknown as { default?: typeof Plotly }).default ?? Plotly;

const PlotlyChart = resolveFactory(resolvePlotly);

const LIGHT_CURVE_PALETTE = [
  '#1d4ed8', // Academic royal blue
  '#b91c1c', // Crimson
  '#047857', // Deep emerald
  '#7c3aed', // Indigo-violet
  '#b45309', // Warm ochre
  '#0e7490', // Slate teal
];

const DARK_CURVE_PALETTE = [
  '#eab308', // Warm amber-yellow
  '#38bdf8', // Crisp cyan
  '#fb7185', // Coral rose
  '#34d399', // Emerald
  '#c084fc', // Lavender
  '#fb923c', // Amber orange
];

const SCIENTIFIC_COLORSCALE_DARK: Array<[number, string]> = [
  [0.0, '#132033'],
  [0.2, '#0369a1'],
  [0.45, '#0d9488'],
  [0.72, '#eab308'],
  [1.0, '#fef08a'],
];

const SCIENTIFIC_COLORSCALE_LIGHT: Array<[number, string]> = [
  [0.0, '#1e3a5f'],
  [0.25, '#0369a1'],
  [0.5, '#0d9488'],
  [0.78, '#d97706'],
  [1.0, '#f59e0b'],
];

interface PlotRendererProps {
  plotData: PlotPayload;
  embedded?: boolean;
  theme?: 'light' | 'dark';
}

export function PlotRenderer({
  plotData,
  embedded = false,
  theme = 'light',
}: PlotRendererProps) {
  const isDark = theme === 'dark';

  const { traces, layout, height } = useMemo(() => {
    const palette = isDark ? DARK_CURVE_PALETTE : LIGHT_CURVE_PALETTE;
    const colorscale = isDark
      ? SCIENTIFIC_COLORSCALE_DARK
      : SCIENTIFIC_COLORSCALE_LIGHT;

    const bgColor = isDark ? '#171a20' : '#ffffff';
    const gridColor = isDark ? '#252a34' : '#e5e7eb';
    const zeroColor = isDark ? '#424a58' : '#a1a1aa';
    const lineColor = isDark ? '#323845' : '#d4d4cc';
    const tickColor = isDark ? '#9ca3af' : '#52525b';
    const titleColor = isDark ? '#e6e8ec' : '#18181b';
    const sceneBg = isDark ? '#14171d' : '#f8f8f6';
    const hoverBg = isDark ? '#1c2028' : '#ffffff';
    const hoverBorder = isDark ? '#363d4a' : '#d4d4cc';

    const baseFont = {
      family: 'JetBrains Mono, ui-monospace, monospace',
      size: 11,
      color: tickColor,
    };

    const axisBase = {
      gridcolor: gridColor,
      zerolinecolor: zeroColor,
      zerolinewidth: 1.2,
      linecolor: lineColor,
      tickcolor: lineColor,
      tickfont: { color: tickColor, size: 11 },
      title: { font: { color: titleColor, size: 12 } },
    };

    const hoverLabel = {
      bgcolor: hoverBg,
      bordercolor: hoverBorder,
      font: {
        family: 'JetBrains Mono, monospace',
        size: 11,
        color: titleColor,
      },
    };

    if (plotData.kind === 'plot2d') {
      const showLegend = plotData.curves.length > 1;
      const data: Data[] = plotData.curves.map((curve, idx) => {
        const color = palette[idx % palette.length];
        const mode = curve.mode ?? 'lines';
        return {
          type: 'scatter',
          mode,
          name: curve.label,
          x: curve.x,
          y: curve.y,
          connectgaps: false,
          line: { color, width: 2.2 },
          marker: { color, size: mode === 'markers' ? 7 : 5.5 },
          hovertemplate: `${plotData.xVar}: %{x:.4g}<br>y: %{y:.4g}<extra>${curve.label}</extra>`,
        };
      });

      const chartLayout: Partial<Layout> = {
        autosize: true,
        paper_bgcolor: bgColor,
        plot_bgcolor: bgColor,
        font: baseFont,
        margin: { l: 52, r: 24, t: showLegend ? 42 : 20, b: 44 },
        showlegend: showLegend,
        legend: {
          orientation: 'h',
          x: 0,
          xanchor: 'left',
          y: 1.04,
          yanchor: 'bottom',
          bgcolor: 'rgba(0, 0, 0, 0)',
          font: { color: titleColor, size: 11 },
        },
        xaxis: {
          ...axisBase,
          title: { text: plotData.xVar, font: { color: titleColor, size: 12 } },
          ...(plotData.xRange ? { range: plotData.xRange } : {}),
        },
        yaxis: {
          ...axisBase,
          automargin: true,
          ...(plotData.aspectEqual ? { scaleanchor: 'x', scaleratio: 1 } : {}),
        },
        hovermode: 'closest',
        hoverlabel: hoverLabel,
        uirevision: 'wolfram-plot2d',
      };

      return { traces: data, layout: chartLayout, height: 320 };
    }

    if (plotData.kind === 'parametric2d') {
      const showLegend = plotData.curves.length > 1;
      const data: Data[] = plotData.curves.map((curve, idx) => ({
        type: 'scatter',
        mode: 'lines',
        name: curve.label,
        x: curve.x,
        y: curve.y,
        connectgaps: false,
        line: {
          color: palette[idx % palette.length],
          width: 2.2,
        },
        hovertemplate: `x: %{x:.4g}<br>y: %{y:.4g}<extra>${curve.label}</extra>`,
      }));

      const chartLayout: Partial<Layout> = {
        autosize: true,
        paper_bgcolor: bgColor,
        plot_bgcolor: bgColor,
        font: baseFont,
        margin: { l: 52, r: 24, t: showLegend ? 42 : 20, b: 44 },
        showlegend: showLegend,
        legend: {
          orientation: 'h',
          x: 0,
          xanchor: 'left',
          y: 1.04,
          yanchor: 'bottom',
          bgcolor: 'rgba(0, 0, 0, 0)',
          font: { color: titleColor, size: 11 },
        },
        xaxis: {
          ...axisBase,
          title: { text: 'x', font: { color: titleColor, size: 12 } },
        },
        yaxis: {
          ...axisBase,
          title: { text: 'y', font: { color: titleColor, size: 12 } },
          scaleanchor: 'x',
          scaleratio: 1,
        },
        hovermode: 'closest',
        hoverlabel: hoverLabel,
        uirevision: 'wolfram-parametric',
      };

      return { traces: data, layout: chartLayout, height: 340 };
    }

    if (plotData.kind === 'plot3d') {
      const data: Data[] = [
        {
          type: 'surface',
          x: plotData.x,
          y: plotData.y,
          z: plotData.z,
          colorscale,
          showscale: true,
          colorbar: {
            thickness: 12,
            len: 0.72,
            outlinewidth: 0,
            tickfont: { color: tickColor, size: 10 },
          },
          contours: {
            z: {
              show: true,
              usecolormap: true,
              highlightcolor: isDark ? '#eab308' : '#1d4ed8',
              project: { z: false },
            },
          },
          hovertemplate: `${plotData.xVar}: %{x:.3g}<br>${plotData.yVar}: %{y:.3g}<br>z: %{z:.4g}<extra></extra>`,
        } as Data,
      ];

      const sceneAxis = {
        backgroundcolor: sceneBg,
        gridcolor: gridColor,
        zerolinecolor: zeroColor,
        showbackground: true,
        tickfont: { color: tickColor, size: 10 },
        title: { font: { color: titleColor, size: 11 } },
      };

      const chartLayout: Partial<Layout> = {
        autosize: true,
        paper_bgcolor: bgColor,
        font: baseFont,
        margin: { l: 8, r: 8, t: 16, b: 12 },
        scene: {
          xaxis: { ...sceneAxis, title: { text: plotData.xVar } },
          yaxis: { ...sceneAxis, title: { text: plotData.yVar } },
          zaxis: { ...sceneAxis, title: { text: 'z' } },
          camera: { eye: { x: 1.55, y: 1.55, z: 1.15 } },
          aspectmode: 'cube',
        },
        hoverlabel: hoverLabel,
        uirevision: 'wolfram-plot3d',
      };

      return { traces: data, layout: chartLayout, height: 420 };
    }

    if (plotData.kind === 'contour' || plotData.kind === 'density') {
      const isDensity = plotData.kind === 'density';
      const data: Data[] = [
        isDensity
          ? ({
              type: 'heatmap',
              x: plotData.x,
              y: plotData.y,
              z: plotData.z,
              colorscale,
              zsmooth: 'best',
              colorbar: {
                thickness: 12,
                outlinewidth: 0,
                tickfont: { color: tickColor, size: 10 },
              },
              hovertemplate: `${plotData.xVar}: %{x:.3g}<br>${plotData.yVar}: %{y:.3g}<br>f: %{z:.4g}<extra></extra>`,
            } as Data)
          : ({
              type: 'contour',
              x: plotData.x,
              y: plotData.y,
              z: plotData.z,
              colorscale,
              contours: { coloring: 'heatmap', showlines: true },
              line: {
                color: isDark
                  ? 'rgba(240, 246, 252, 0.24)'
                  : 'rgba(255, 255, 255, 0.45)',
                width: 0.9,
              },
              colorbar: {
                thickness: 12,
                outlinewidth: 0,
                tickfont: { color: tickColor, size: 10 },
              },
              hovertemplate: `${plotData.xVar}: %{x:.3g}<br>${plotData.yVar}: %{y:.3g}<br>f: %{z:.4g}<extra></extra>`,
            } as Data),
      ];

      const chartLayout: Partial<Layout> = {
        autosize: true,
        paper_bgcolor: bgColor,
        plot_bgcolor: bgColor,
        font: baseFont,
        margin: { l: 52, r: 24, t: 20, b: 44 },
        xaxis: {
          ...axisBase,
          title: { text: plotData.xVar, font: { color: titleColor, size: 12 } },
          range: [plotData.x[0], plotData.x[plotData.x.length - 1]],
          constrain: 'domain',
        },
        yaxis: {
          ...axisBase,
          title: { text: plotData.yVar, font: { color: titleColor, size: 12 } },
          range: [plotData.y[0], plotData.y[plotData.y.length - 1]],
          scaleanchor: 'x',
          scaleratio: 1,
          constrain: 'domain',
        },
        hoverlabel: hoverLabel,
        uirevision: `wolfram-${plotData.kind}`,
      };

      return { traces: data, layout: chartLayout, height: 360 };
    }

    if (plotData.kind === 'vector') {
      const segX: (number | null)[] = [];
      const segY: (number | null)[] = [];
      const tipX: number[] = [];
      const tipY: number[] = [];
      const tipMags: number[] = [];

      for (const a of plotData.arrows) {
        segX.push(a.x0, a.x1, null);
        segY.push(a.y0, a.y1, null);
        const dx = a.x1 - a.x0;
        const dy = a.y1 - a.y0;
        const len = Math.hypot(dx, dy);
        if (len > 1e-9) {
          const ux = dx / len;
          const uy = dy / len;
          const headLen = len * 0.3;
          const wx1 = a.x1 - headLen * (ux * 0.82 + uy * 0.55);
          const wy1 = a.y1 - headLen * (uy * 0.82 - ux * 0.55);
          const wx2 = a.x1 - headLen * (ux * 0.82 - uy * 0.55);
          const wy2 = a.y1 - headLen * (uy * 0.82 + ux * 0.55);
          segX.push(wx1, a.x1, wx2, null);
          segY.push(wy1, a.y1, wy2, null);
        }
        tipX.push((a.x0 + a.x1) / 2);
        tipY.push((a.y0 + a.y1) / 2);
        tipMags.push(a.mag);
      }

      const data: Data[] = [
        {
          type: 'scatter',
          mode: 'lines',
          x: segX,
          y: segY,
          line: { color: palette[0], width: 1.5 },
          hoverinfo: 'skip',
          showlegend: false,
        },
        {
          type: 'scatter',
          mode: 'markers',
          x: tipX,
          y: tipY,
          marker: {
            size: 5,
            color: tipMags,
            colorscale,
            opacity: 0.75,
          },
          hovertemplate: `${plotData.xVar}: %{x:.3g}<br>${plotData.yVar}: %{y:.3g}<br>|v|: %{marker.color:.3g}<extra></extra>`,
          showlegend: false,
        },
      ];

      const chartLayout: Partial<Layout> = {
        autosize: true,
        paper_bgcolor: bgColor,
        plot_bgcolor: bgColor,
        font: baseFont,
        margin: { l: 52, r: 24, t: 20, b: 44 },
        xaxis: {
          ...axisBase,
          title: { text: plotData.xVar, font: { color: titleColor, size: 12 } },
          range: plotData.xRange,
        },
        yaxis: {
          ...axisBase,
          title: { text: plotData.yVar, font: { color: titleColor, size: 12 } },
          range: plotData.yRange,
          scaleanchor: 'x',
          scaleratio: 1,
        },
        hovermode: 'closest',
        hoverlabel: hoverLabel,
        uirevision: 'wolfram-vector',
      };

      return { traces: data, layout: chartLayout, height: 360 };
    }

    if (plotData.kind === 'histogram') {
      const data: Data[] = [
        {
          type: 'histogram',
          x: plotData.values,
          ...(plotData.bins ? { nbinsx: plotData.bins } : {}),
          marker: {
            color: isDark
              ? 'rgba(234, 179, 8, 0.72)'
              : 'rgba(29, 78, 216, 0.72)',
            line: { color: palette[0], width: 1 },
          },
          hovertemplate: 'Range: %{x}<br>Count: %{y}<extra></extra>',
        },
      ];
      const chartLayout: Partial<Layout> = {
        autosize: true,
        paper_bgcolor: bgColor,
        plot_bgcolor: bgColor,
        font: baseFont,
        margin: { l: 52, r: 24, t: 20, b: 44 },
        xaxis: { ...axisBase, title: { text: 'Value' } },
        yaxis: { ...axisBase, title: { text: 'Count' } },
        bargap: 0.06,
        hoverlabel: hoverLabel,
      };
      return { traces: data, layout: chartLayout, height: 300 };
    }

    if (plotData.kind === 'barchart') {
      const data: Data[] = [
        {
          type: 'bar',
          x: plotData.labels,
          y: plotData.values,
          marker: {
            color: plotData.values.map((_, i) => palette[i % palette.length]),
            opacity: 0.88,
          },
          hovertemplate: '#%{x}: %{y:.4g}<extra></extra>',
        },
      ];
      const chartLayout: Partial<Layout> = {
        autosize: true,
        paper_bgcolor: bgColor,
        plot_bgcolor: bgColor,
        font: baseFont,
        margin: { l: 52, r: 24, t: 20, b: 44 },
        xaxis: { ...axisBase },
        yaxis: { ...axisBase },
        hoverlabel: hoverLabel,
      };
      return { traces: data, layout: chartLayout, height: 300 };
    }

    // Graphics primitives
    const traces: Data[] = [];
    const shapes: Partial<Shape>[] = [];
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    const expandBounds = (x: number, y: number) => {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    };

    for (const prim of plotData.primitives) {
      const color = prim.color ?? palette[0];
      if (prim.kind === 'circle' || prim.kind === 'disk') {
        const cx = prim.x ?? 0;
        const cy = prim.y ?? 0;
        const r = prim.r ?? 1;
        expandBounds(cx - r, cy - r);
        expandBounds(cx + r, cy + r);
        shapes.push({
          type: 'circle',
          x0: cx - r,
          y0: cy - r,
          x1: cx + r,
          y1: cy + r,
          line: { color, width: 2 },
          fillcolor: prim.kind === 'disk' ? `${color}44` : 'rgba(0,0,0,0)',
        });
      } else if (prim.kind === 'rectangle') {
        const x1 = prim.x1 ?? 0;
        const y1 = prim.y1 ?? 0;
        const x2 = prim.x2 ?? 1;
        const y2 = prim.y2 ?? 1;
        expandBounds(x1, y1);
        expandBounds(x2, y2);
        shapes.push({
          type: 'rect',
          x0: x1,
          y0: y1,
          x1: x2,
          y1: y2,
          line: { color, width: 2 },
          fillcolor: `${color}33`,
        });
      } else if (prim.points && prim.points.length > 0) {
        const pts =
          prim.kind === 'polygon' && prim.points.length > 2
            ? [...prim.points, prim.points[0]]
            : prim.points;
        pts.forEach(([px, py]) => expandBounds(px, py));
        traces.push({
          type: 'scatter',
          mode: prim.kind === 'point' ? 'markers' : 'lines',
          x: pts.map((p) => p[0]),
          y: pts.map((p) => p[1]),
          line: { color, width: 2.2 },
          marker: { color, size: 7 },
          fill: prim.kind === 'polygon' ? 'toself' : undefined,
          fillcolor: prim.kind === 'polygon' ? `${color}33` : undefined,
          showlegend: false,
        });
      }
    }

    if (!Number.isFinite(minX)) {
      minX = -1;
      maxX = 1;
      minY = -1;
      maxY = 1;
    }
    const padX = Math.max(0.25, (maxX - minX) * 0.14);
    const padY = Math.max(0.25, (maxY - minY) * 0.14);

    if (traces.length === 0) {
      traces.push({
        type: 'scatter',
        mode: 'markers',
        x: [(minX + maxX) / 2],
        y: [(minY + maxY) / 2],
        marker: { opacity: 0 },
        hoverinfo: 'skip',
        showlegend: false,
      });
    }

    const chartLayout: Partial<Layout> = {
      autosize: true,
      paper_bgcolor: bgColor,
      plot_bgcolor: bgColor,
      font: baseFont,
      margin: { l: 44, r: 24, t: 20, b: 40 },
      xaxis: { ...axisBase, range: [minX - padX, maxX + padX] },
      yaxis: {
        ...axisBase,
        range: [minY - padY, maxY + padY],
        scaleanchor: 'x',
        scaleratio: 1,
      },
      shapes,
      hoverlabel: hoverLabel,
    };

    return { traces, layout: chartLayout, height: 320 };
  }, [plotData, isDark]);

  const config: Partial<Config> = useMemo(
    () => ({
      responsive: true,
      displaylogo: false,
      displayModeBar: 'hover',
      scrollZoom: plotData.kind === 'plot3d',
      modeBarButtonsToRemove: ['lasso2d', 'select2d'],
    }),
    [plotData.kind]
  );

  return (
    <div
      data-testid="plotly-output"
      data-plot-kind={plotData.kind}
      className={
        embedded
          ? 'w-full bg-[var(--bg-surface)] px-2 py-2'
          : 'w-full rounded-md bg-[var(--bg-surface)] border border-[var(--border-hairline)] px-2 py-2 overflow-hidden'
      }
    >
      <PlotlyChart
        data={traces}
        layout={layout}
        config={config}
        useResizeHandler
        style={{ width: '100%', height: `${height}px` }}
      />
    </div>
  );
}
