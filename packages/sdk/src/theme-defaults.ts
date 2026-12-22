export const DEFAULT_COLORS = {
  background: "#ffffff",
  surface: "#ffffff",
  text: "#111827",
  muted: "#52606d",
  primary: "#2456d6",
  onPrimary: "#ffffff",
  accent: "#2456d6",
  onAccent: "#ffffff",
  border: "#d7dde8",
  positive: "#15803d",
  warning: "#b45309",
  danger: "#dc2626",
  info: "#2563eb",
} as const;

export const DEFAULT_FONTS = {
  heading: "MiSans",
  body: "MiSans",
  emphasis: "MiSans",
  mono: "MiSans",
} as const;

export const DEFAULT_SPACING = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
  huge: 64,
} as const;

export const DEFAULT_RADII = {
  none: 0,
  sm: 4,
  md: 12,
  lg: 20,
  xl: 28,
  pill: 9999,
} as const;

export const DEFAULT_STROKES = {
  hairline: 1,
  regular: 1.5,
  strong: 2,
} as const;

export const DEFAULT_SHADOWS = {
  soft: { color: "#000000", blur: 24, offsetX: 0, offsetY: 8, opacity: 0.08 },
  lifted: { color: "#000000", blur: 36, offsetX: 0, offsetY: 14, opacity: 0.12 },
} as const;

export const DEFAULT_TEXT_STYLES = {
  display: { fontFamily: "heading", fontSize: 72, color: "text", lineHeight: 1.12, letterSpacing: -1.0 },
  h1: { fontFamily: "heading", fontSize: 48, color: "text", lineHeight: 1.2, letterSpacing: -0.5 },
  h2: { fontFamily: "heading", fontSize: 34, color: "text", lineHeight: 1.28, letterSpacing: -0.2 },
  h3: { fontFamily: "heading", fontSize: 24, color: "text", lineHeight: 1.32 },
  eyebrow: { fontFamily: "emphasis", fontSize: 14, color: "accent", lineHeight: 1.35, letterSpacing: 2.0 },
  lead: { fontFamily: "body", fontSize: 26, color: "text", lineHeight: 1.55 },
  body: { fontFamily: "body", fontSize: 20, color: "text", lineHeight: 1.62 },
  small: { fontFamily: "body", fontSize: 16, color: "text", lineHeight: 1.5 },
  caption: { fontFamily: "body", fontSize: 13, color: "muted", lineHeight: 1.45 },
  metric: { fontFamily: "emphasis", fontSize: 50, color: "text", lineHeight: 1.05 },
  tableHeader: { fontFamily: "emphasis", fontSize: 15, color: "onPrimary", lineHeight: 1.35 },
  tableBody: { fontFamily: "body", fontSize: 15, color: "text", lineHeight: 1.4 },
} as const;

export const DEFAULT_SHAPE_STYLES = {
  card: {
    fill: "surface",
    stroke: { color: "border", width: 1 },
    boxShadow: "soft",
  },
  plain: {},
} as const;

export const DEFAULT_TABLE_STYLES = {
  default: {
    header: { fill: "primary", text: "tableHeader" },
    body: { fill: "surface", text: "tableBody", stripeFill: "background" },
    border: { color: "border", width: 1 },
    padding: { top: 10, right: 14, bottom: 10, left: 14 },
  },
} as const;

export const DEFAULT_CHART_STYLES = {
  default: {
    fontFamily: "body",
    title: { fontSize: 20, color: "text" },
    label: { fontSize: 13, color: "text" },
    axis: { fontSize: 12, color: "muted" },
    legend: { fontSize: 13, color: "text" },
    grid: { color: "border" },
  },
} as const;

export const DEFAULT_MODEL3D_STYLES = {
  plain: { color: "source", surface: "solid", edges: "none", lighting: "studio", shadow: "none", atmosphere: "none" },
  technical: {
    color: "theme", surface: "solid", edges: "feature", lighting: "studio", shadow: "soft", atmosphere: "none",
    advanced: { edges: { hiddenLines: true } },
  },
  clay: { color: "mono", surface: "clay", edges: "none", lighting: "studio", shadow: "soft", atmosphere: "none" },
  xray: {
    color: "mono", surface: "xray", edges: "all", lighting: "flat", shadow: "none", atmosphere: "mist",
    advanced: { material: { opacity: 0.22 }, edges: { color: "#0891B2", opacity: 0.3 } },
  },
  hero: {
    color: "theme", surface: "solid", edges: "feature", lighting: "dramatic", shadow: "ground", atmosphere: "mist",
    advanced: { edges: { silhouette: true } },
  },
} as const;

export const DEFAULT_THEME_PARTS = {
  colors: DEFAULT_COLORS,
  fonts: DEFAULT_FONTS,
  spacing: DEFAULT_SPACING,
  radii: DEFAULT_RADII,
  strokeWidths: DEFAULT_STROKES,
  shadows: DEFAULT_SHADOWS,
  textStyles: DEFAULT_TEXT_STYLES,
  shapeStyles: DEFAULT_SHAPE_STYLES,
  tableStyles: DEFAULT_TABLE_STYLES,
  chartStyles: DEFAULT_CHART_STYLES,
  modelStyles: DEFAULT_MODEL3D_STYLES,
} as const;
