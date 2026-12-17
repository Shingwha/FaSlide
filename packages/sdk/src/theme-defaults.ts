/**
 * Internal bridges shared by SDK construction and compiler materialization.
 * Nothing in this module is part of the authoring surface or re-exported from the SDK root.
 */

export const THEME_DEFINITION = Symbol.for("@faslide.theme.definition");
export const REF_BRAND = Symbol.for("@faslide.ref.brand");
export const COLOR_REF_HEX = Symbol.for("@faslide.colorRef.hex");
export const COLOR_REF_PALETTE = Symbol.for("@faslide.colorRef.palette");
/** Non-enumerable brand on SDK-built nodes, cells, inline parts, decks, sections, slides and themes. */
export const AUTHOR_BRAND = Symbol.for("@faslide.author.brand");
export const THEME_BRAND = Symbol.for("@faslide.theme.brand");
/** Non-enumerable arrow metadata carried only by the result of line(). */
export const LINE_ARROWS = Symbol.for("@faslide.line.arrows");
/** Non-enumerable marker on libraryIcon() results so the compiler can enforce icon-only stroke rules. */
export const ICON_MARK = Symbol.for("@faslide.icon.mark");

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
  display: { font: "heading", size: 72, color: "text", lineHeight: 1.12, tracking: -1.0 },
  h1: { font: "heading", size: 48, color: "text", lineHeight: 1.2, tracking: -0.5 },
  h2: { font: "heading", size: 34, color: "text", lineHeight: 1.28, tracking: -0.2 },
  h3: { font: "heading", size: 24, color: "text", lineHeight: 1.32 },
  eyebrow: { font: "emphasis", size: 14, color: "accent", lineHeight: 1.35, tracking: 2.0 },
  lead: { font: "body", size: 26, color: "text", lineHeight: 1.55 },
  body: { font: "body", size: 20, color: "text", lineHeight: 1.62 },
  small: { font: "body", size: 16, color: "text", lineHeight: 1.5 },
  caption: { font: "body", size: 13, color: "muted", lineHeight: 1.45 },
  metric: { font: "emphasis", size: 50, color: "text", lineHeight: 1.05 },
  tableHeader: { font: "emphasis", size: 15, color: "onPrimary", lineHeight: 1.35 },
  tableBody: { font: "body", size: 15, color: "text", lineHeight: 1.4 },
} as const;

export const DEFAULT_SURFACE_STYLES = {
  card: {
    fill: "surface",
    stroke: { color: "border", width: 1 },
    shadow: "soft",
  },
  plain: {},
} as const;

export const DEFAULT_TABLE_STYLES = {
  default: {
    header: { fill: "primary", text: "tableHeader" },
    body: { fill: "surface", text: "tableBody", stripeFill: "background" },
    border: { color: "border", width: 1 },
    cellPadding: { horizontal: 14, vertical: 10 },
  },
} as const;

export const DEFAULT_CHART_STYLES = {
  default: {
    font: "body",
    titleSize: 20,
    labelSize: 13,
    axisSize: 12,
    legendSize: 13,
    titleColor: "text",
    labelColor: "text",
    axisColor: "muted",
    gridColor: "border",
    legendColor: "text",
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
  surfaceStyles: DEFAULT_SURFACE_STYLES,
  tableStyles: DEFAULT_TABLE_STYLES,
  chartStyles: DEFAULT_CHART_STYLES,
} as const;
