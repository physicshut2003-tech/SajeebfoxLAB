export interface Plot2DCurve {
  label: string;
  x: number[];
  y: (number | null)[];
  mode?: 'lines' | 'markers' | 'lines+markers';
}

export interface ParametricCurve {
  label: string;
  x: (number | null)[];
  y: (number | null)[];
}

export interface GraphicsPrimitive {
  kind: 'circle' | 'disk' | 'line' | 'point' | 'rectangle' | 'polygon';
  x?: number;
  y?: number;
  r?: number;
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
  points?: Array<[number, number]>;
  color?: string;
}

export type PlotPayload =
  | {
      kind: 'plot2d';
      curves: Plot2DCurve[];
      xVar: string;
      xRange?: [number, number];
      aspectEqual?: boolean;
    }
  | {
      kind: 'parametric2d';
      curves: ParametricCurve[];
      tVar: string;
      tRange: [number, number];
      polar?: boolean;
    }
  | {
      kind: 'plot3d';
      label: string;
      xVar: string;
      yVar: string;
      x: number[];
      y: number[];
      z: (number | null)[][];
    }
  | {
      kind: 'contour';
      label: string;
      xVar: string;
      yVar: string;
      x: number[];
      y: number[];
      z: (number | null)[][];
    }
  | {
      kind: 'density';
      label: string;
      xVar: string;
      yVar: string;
      x: number[];
      y: number[];
      z: (number | null)[][];
    }
  | {
      kind: 'vector';
      label: string;
      xVar: string;
      yVar: string;
      xRange: [number, number];
      yRange: [number, number];
      arrows: Array<{
        x0: number;
        y0: number;
        x1: number;
        y1: number;
        mag: number;
      }>;
    }
  | {
      kind: 'histogram';
      label: string;
      values: number[];
      bins?: number;
    }
  | {
      kind: 'barchart';
      label: string;
      labels: string[];
      values: number[];
    }
  | {
      kind: 'graphics';
      primitives: GraphicsPrimitive[];
    };

export interface ManipulateControlSpec {
  name: string;
  min: number;
  max: number;
  initial: number;
  step: number;
  isDiscrete: boolean;
}

export interface ManipulatePayload {
  bodyLabel: string;
  controls: ManipulateControlSpec[];
  initialResult: WolframValue;
  evaluateWithParams: (params: Record<string, number>) => WolframValue;
}

export interface InterpolatingFunctionPayload {
  varName: string;
  domain: [number, number];
  xs: number[];
  ys: number[];
  evaluateAt: (x: number) => number | null;
}

export interface WolframValue {
  kind:
    | 'null'
    | 'expr'
    | 'list'
    | 'rule'
    | 'equation'
    | 'plot'
    | 'manipulate'
    | 'string'
    | 'interpolating';
  /** Nerdamer-compatible expression string (for 'expr' values) */
  nerdamer?: string;
  /** Canonical Wolfram Language representation */
  wolfram: string;
  /** LaTeX representation for KaTeX rendering */
  latex: string;
  /** Nested items for 'list' values */
  items?: WolframValue[];
  /** Left-hand side for 'rule' or 'equation' */
  lhs?: string;
  /** Right-hand side for 'rule' or 'equation' */
  rhs?: WolframValue;
  /** Optional left-hand value for 'equation' */
  lhsValue?: WolframValue;
  /** Visualization payload for 'plot' values */
  plotData?: PlotPayload;
  /** Interactive widget payload for 'manipulate' values */
  manipulateData?: ManipulatePayload;
  /** Numerical ODE interpolating function payload */
  interpolatingData?: InterpolatingFunctionPayload;
  /** Optional subtle informational note (e.g. unevaluated symbolic form) */
  infoNote?: string;
  /** Printed side-effect lines from Print[...] / Echo[...] */
  printOutputs?: string[];
}

export interface CellErrorDiagnostic {
  title: string;
  message: string;
  line: number;
  col: number;
  length: number;
  lineText: string;
  suggestion: string;
  originalCode?: string;
  fixedCode?: string;
  fixLabel?: string;
  appliedFixes?: string[];
}

export type CellStyleName =
  | 'Title'
  | 'Subtitle'
  | 'Chapter'
  | 'Subchapter'
  | 'Section'
  | 'Subsection'
  | 'Subsubsection'
  | 'Text'
  | 'Code'
  | 'Input'
  | 'Output'
  | 'Item'
  | 'Subitem';

export type CellFrameStyle =
  | 'No Frame'
  | 'Thin Frame'
  | 'Medium Frame'
  | 'Dashed Frame'
  | 'Double Frame';

export type CellDingbat =
  | 'None'
  | '•'
  | '▪'
  | '▸'
  | '★'
  | '◆';

export interface CellFormatting {
  fontFamily?: string;
  fontSize?: number;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  textColor?: string;
  backgroundColor?: string;
  alignment?: 'left' | 'center' | 'right' | 'justify';
  frameStyle?: CellFrameStyle;
  frameColor?: string;
  dingbat?: CellDingbat;
}

export interface CellOutputEntry {
  executionNumber: number;
  value: WolframValue;
}

export interface CellEvaluationResult {
  executionNumber: number;
  suppressed: boolean;
  value: WolframValue | null;
  outputs?: CellOutputEntry[];
  error: string | null;
  diagnostic?: CellErrorDiagnostic | null;
  printOutputs?: string[];
  transpiledHint?: string;
}

export interface NotebookCell {
  id: string;
  cellType?: 'code' | 'text';
  styleName?: CellStyleName;
  inputMode?: 'math' | 'code';
  isFreeForm?: boolean;
  formatting?: CellFormatting;
  isCollapsed?: boolean;
  isInitialization?: boolean;
  imageUrl?: string;
  latex?: string;
  code: string;
  executionNumber: number | null;
  output: WolframValue | null;
  outputs?: CellOutputEntry[];
  printOutputs?: string[];
  suppressed: boolean;
  error: string | null;
  diagnostic?: CellErrorDiagnostic | null;
}

export interface SavedNotebookRecord {
  id: string;
  title: string;
  updatedAt: number;
  cellCount: number;
  json: string;
}

export type RightPanelMode =
  | 'none'
  | 'formatting'
  | 'structures'
  | 'operators'
  | 'characters'
  | 'documentation';

export interface KernelSymbolEntry {
  name: string;
  kind: 'variable' | 'function';
  signature: string;
  definition: string;
}

export interface KernelSnapshot {
  executionCount: number;
  symbols: KernelSymbolEntry[];
  lastOutputWolfram: string | null;
}
