import type { ColorScheme, Theme } from "../types";

const fontFaces = {
  "serif.cn": {
    id: "serif.cn",
    family: "Source Han Serif CN",
    weight: 400,
    style: "normal" as const,
    format: "ttf" as const,
    source: "builtin:SourceHanSerifCN.ttf",
    embed: true,
  },
  "sans.cn": {
    id: "sans.cn",
    family: "LXGW Neo XiHei",
    weight: 400,
    style: "normal" as const,
    format: "ttf" as const,
    source: "builtin:LXGWXinXiHei.ttf",
    embed: true,
  },
  "bold.cn": {
    id: "bold.cn",
    family: "Alimama ShuHeiTi",
    weight: 700,
    style: "normal" as const,
    format: "ttf" as const,
    source: "builtin:AlimamaShuHeiTi-Bold.ttf",
    embed: true,
  },
};

const atelierPaper: ColorScheme = {
  surface: { canvas: "#F7F2E8", raised: "#FFFDF8", subtle: "#EFE6D6", inverse: "#172B2F" },
  ink: { primary: "#1B2726", secondary: "#455552", muted: "#5C6A65", inverse: "#FAF5EB" },
  accent: { base: "#AE4229", onBase: "#FFF9F0", soft: "#F4DDD2" },
  border: { subtle: "#DDD2BF", strong: "#B8A98F" },
  status: {
    positive: { fg: "#176149", bg: "#DCEFE3" },
    caution: { fg: "#6E4A00", bg: "#F6E9C9" },
    critical: { fg: "#97291F", bg: "#F8DBD5" },
    info: { fg: "#1D587A", bg: "#DDEBF3" },
  },
  data: {
    categorical: ["#2B6B78", "#B56A28", "#6A5B8E", "#6B8738", "#B2475A", "#3F718F"],
    sequential: ["#E2EDEA", "#B8D7D1", "#7BB5AE", "#388A83", "#145C61"],
    diverging: {
      negative: ["#F4D1C5", "#E49B83", "#C2634B", "#9B3F2D"],
      neutral: "#F1E8D8",
      positive: ["#B9DED1", "#79BBA6", "#3F957C", "#1A6C58"],
    },
  },
};

const atelierMidnight: ColorScheme = {
  surface: { canvas: "#132427", raised: "#1B3033", subtle: "#254043", inverse: "#F5EEE0" },
  ink: { primary: "#F7F0E2", secondary: "#D8D1C3", muted: "#AAB8B2", inverse: "#1B2726" },
  accent: { base: "#F08A66", onBase: "#1B1815", soft: "#3B2D28" },
  border: { subtle: "#2B4447", strong: "#4A6465" },
  status: {
    positive: { fg: "#92D8B7", bg: "#173C31" },
    caution: { fg: "#F1CE86", bg: "#493B1A" },
    critical: { fg: "#FFABA0", bg: "#4A2525" },
    info: { fg: "#9ECDEA", bg: "#1E3548" },
  },
  data: {
    categorical: ["#F08A66", "#70C1B3", "#F2C14E", "#8BB8E8", "#D291BC", "#A8C66C"],
    sequential: ["#1C3F43", "#2B6668", "#4F9B94", "#8DCEC0", "#D8F1E6"],
    diverging: {
      negative: ["#F6C4B3", "#EE8B6F", "#B84D3A", "#8D3328"],
      neutral: "#243B3E",
      positive: ["#B7E0D2", "#68B9A2", "#267A67", "#145347"],
    },
  },
};

const signalDaylight: ColorScheme = {
  surface: { canvas: "#F5F8FC", raised: "#FFFFFF", subtle: "#EAF0F8", inverse: "#10253E" },
  ink: { primary: "#122239", secondary: "#42546E", muted: "#5B6C84", inverse: "#F6FAFF" },
  accent: { base: "#145EC7", onBase: "#FFFFFF", soft: "#E2EEFD" },
  border: { subtle: "#D8E2EF", strong: "#AFC0D6" },
  status: {
    positive: { fg: "#0C6547", bg: "#DDF3E8" },
    caution: { fg: "#784E00", bg: "#FFF0C7" },
    critical: { fg: "#A12832", bg: "#FBE2E5" },
    info: { fg: "#15559F", bg: "#E2EEFD" },
  },
  data: {
    categorical: ["#1767D2", "#08A39B", "#E78326", "#7458C9", "#C74673", "#5B8F2D"],
    sequential: ["#E8F1FD", "#BED6FA", "#7FAEF0", "#3D82DE", "#124D9E"],
    diverging: {
      negative: ["#FBE0E5", "#F3A8B4", "#DD6174", "#B8344B"],
      neutral: "#EEF2F7",
      positive: ["#CBEFE8", "#7DD3C3", "#2FA79B", "#087B76"],
    },
  },
};

const signalNavy: ColorScheme = {
  surface: { canvas: "#0E1D31", raised: "#152A45", subtle: "#1E3857", inverse: "#F5F8FC" },
  ink: { primary: "#F3F8FF", secondary: "#CBD8EA", muted: "#9FB2CC", inverse: "#122239" },
  accent: { base: "#67A7FF", onBase: "#06162B", soft: "#1C3554" },
  border: { subtle: "#29425F", strong: "#476482" },
  status: {
    positive: { fg: "#8DE0BE", bg: "#123E32" },
    caution: { fg: "#F4D37F", bg: "#463815" },
    critical: { fg: "#FFAAB0", bg: "#4B1F2A" },
    info: { fg: "#9CCBFF", bg: "#163B63" },
  },
  data: {
    categorical: ["#67A7FF", "#4CD6C4", "#FFB65C", "#A99BFF", "#FF82A8", "#9BD35D"],
    sequential: ["#142942", "#1E4471", "#2F6AB3", "#66A0EB", "#B9D8FF"],
    diverging: {
      negative: ["#FFD1D8", "#FF9CA9", "#DF6177", "#AE3D56"],
      neutral: "#1E3857",
      positive: ["#B9F2E8", "#66D4C4", "#27A39E", "#0C797B"],
    },
  },
};

export const atelierTheme: Theme = {
  name: "Atelier",
  colors: { paper: atelierPaper, midnight: atelierMidnight },
  defaultScheme: "paper",
  fontFaces,
  fontStacks: {
    serif: { latin: "serif.cn", cjk: "serif.cn" },
    sans: { latin: "sans.cn", cjk: "sans.cn" },
    strong: { latin: "bold.cn", cjk: "bold.cn" },
  },
  type: {
    display: { font: "serif", size: 72, color: "ink.primary", lineHeight: 1.12, tracking: -1.0 },
    h1: { font: "serif", size: 48, color: "ink.primary", lineHeight: 1.2, tracking: -0.5 },
    h2: { font: "serif", size: 34, color: "ink.primary", lineHeight: 1.28, tracking: -0.2 },
    h3: { font: "strong", size: 24, color: "ink.primary", lineHeight: 1.32 },
    eyebrow: { font: "strong", size: 14, color: "accent.base", lineHeight: 1.35, tracking: 2.2 },
    lead: { font: "sans", size: 26, color: "ink.secondary", lineHeight: 1.55 },
    body: { font: "sans", size: 20, color: "ink.secondary", lineHeight: 1.62 },
    small: { font: "sans", size: 16, color: "ink.secondary", lineHeight: 1.5 },
    caption: { font: "sans", size: 13, color: "ink.muted", lineHeight: 1.45 },
    metric: { font: "strong", size: 50, color: "ink.primary", lineHeight: 1.05 },
    tableHeader: { font: "strong", size: 15, color: "ink.inverse", lineHeight: 1.35 },
    tableBody: { font: "sans", size: 15, color: "ink.primary", lineHeight: 1.4 },
  },
  marks: {
    strong: { font: "strong", color: "ink.primary" },
    em: { italic: true },
    accent: { color: "accent.base" },
    muted: { color: "ink.muted" },
    code: { font: "strong", color: "ink.primary" },
    underline: { underline: true },
  },
  space: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48, huge: 64 },
  radius: { none: 0, sm: 4, md: 12, lg: 20, xl: 28, pill: 9999 },
  stroke: { hairline: 1, regular: 1.5, strong: 2 },
  shadows: {
    soft: { color: "ink.primary", blur: 24, offsetX: 0, offsetY: 8, opacity: 0.08 },
    lifted: { color: "ink.primary", blur: 36, offsetX: 0, offsetY: 14, opacity: 0.12 },
  },
  data: {
    chart: {
      fontStack: "sans",
      titleSize: 20,
      labelSize: 13,
      axisSize: 12,
      legendSize: 13,
      titleColor: "ink.primary",
      labelColor: "ink.secondary",
      axisColor: "ink.muted",
      gridColor: "border.subtle",
    },
    table: {
      headerBackground: "ink.primary",
      headerColor: "ink.inverse",
      cellBackground: "surface.raised",
      stripeBackground: "surface.subtle",
      borderColor: "border.subtle",
      borderWidth: 1,
      paddingX: 14,
      paddingY: 10,
      bodyRole: "tableBody",
      headerRole: "tableHeader",
    },
  },
};

export const signalTheme: Theme = {
  name: "Signal",
  colors: { daylight: signalDaylight, navy: signalNavy },
  defaultScheme: "daylight",
  fontFaces,
  fontStacks: {
    sans: { latin: "sans.cn", cjk: "sans.cn" },
    display: { latin: "bold.cn", cjk: "bold.cn" },
    serif: { latin: "serif.cn", cjk: "serif.cn" },
  },
  type: {
    display: { font: "display", size: 68, color: "ink.primary", lineHeight: 1.14, tracking: -0.6 },
    h1: { font: "display", size: 46, color: "ink.primary", lineHeight: 1.22 },
    h2: { font: "display", size: 32, color: "ink.primary", lineHeight: 1.3 },
    h3: { font: "display", size: 23, color: "ink.primary", lineHeight: 1.34 },
    eyebrow: { font: "display", size: 14, color: "accent.base", lineHeight: 1.35, tracking: 2.0 },
    lead: { font: "sans", size: 25, color: "ink.secondary", lineHeight: 1.55 },
    body: { font: "sans", size: 19, color: "ink.secondary", lineHeight: 1.62 },
    small: { font: "sans", size: 15, color: "ink.secondary", lineHeight: 1.5 },
    caption: { font: "sans", size: 12, color: "ink.muted", lineHeight: 1.45 },
    metric: { font: "display", size: 52, color: "ink.primary", lineHeight: 1.03 },
    tableHeader: { font: "display", size: 14, color: "ink.inverse", lineHeight: 1.35 },
    tableBody: { font: "sans", size: 15, color: "ink.primary", lineHeight: 1.4 },
  },
  marks: {
    strong: { font: "display", color: "ink.primary" },
    em: { italic: true },
    accent: { color: "accent.base" },
    muted: { color: "ink.muted" },
    code: { font: "display", color: "ink.primary" },
    underline: { underline: true },
  },
  space: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48, huge: 64 },
  radius: { none: 0, sm: 4, md: 10, lg: 18, xl: 26, pill: 9999 },
  stroke: { hairline: 1, regular: 1.5, strong: 2 },
  shadows: {
    soft: { color: "ink.primary", blur: 24, offsetX: 0, offsetY: 8, opacity: 0.08 },
    lifted: { color: "ink.primary", blur: 36, offsetX: 0, offsetY: 14, opacity: 0.12 },
  },
  data: {
    chart: {
      fontStack: "sans",
      titleSize: 20,
      labelSize: 13,
      axisSize: 12,
      legendSize: 13,
      titleColor: "ink.primary",
      labelColor: "ink.secondary",
      axisColor: "ink.muted",
      gridColor: "border.subtle",
    },
    table: {
      headerBackground: "accent.base",
      headerColor: "accent.onBase",
      cellBackground: "surface.raised",
      stripeBackground: "surface.subtle",
      borderColor: "border.subtle",
      borderWidth: 1,
      paddingX: 14,
      paddingY: 10,
      bodyRole: "tableBody",
      headerRole: "tableHeader",
    },
  },
};

export const BUILTIN_THEMES = { atelier: atelierTheme, signal: signalTheme } as const;
