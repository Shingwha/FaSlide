/**
 * 预览保真度注册表：网页预览（scene-web）与 PowerPoint 的已知差异登记处。
 * 新特性必须在此登记；近似项由 render/approximations 统一产出 PREVIEW_APPROXIMATION 诊断。
 */

export type PreviewFidelityLevel = "exact" | "approximate";

export interface FidelityFeature {
  id: string;
  level: PreviewFidelityLevel;
  /** Human-readable feature label used in diagnostics. */
  label: string;
  note?: string;
}

export const PREVIEW_FIDELITY = {
  pattern: {
    id: "paint.pattern",
    level: "approximate",
    label: "pattern fill",
    note: "8x8 tile approximation of OOXML preset patterns",
  },
  glow: {
    id: "effect.glow",
    level: "approximate",
    label: "glow",
    note: "SVG blur approximation of DrawingML glow",
  },
  chart: {
    id: "chart.classic",
    level: "approximate",
    label: "chart layout",
    note: "PowerPoint auto-scales axes and lays out the plot area, legend and labels; the preview approximates them",
  },
  chartex: {
    id: "chart.chartex",
    level: "approximate",
    label: "ChartEx layout",
    note: "treemap/sunburst layout is rendered natively by PowerPoint and approximated in the preview",
  },
  equation: {
    id: "equation.font",
    level: "approximate",
    label: "equation typography",
    note: "browser MathML vs PowerPoint OMML/Cambria Math",
  },
  radialFocus: {
    id: "gradient.radialFocus",
    level: "approximate",
    label: "off-center radial gradient",
    note: "PowerPoint projects the focus radially onto the circumscribed circle; SVG interpolates circle centres",
  },
} as const satisfies Record<string, FidelityFeature>;

export type PreviewFidelityKey = keyof typeof PREVIEW_FIDELITY;
