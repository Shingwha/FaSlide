import type { ColorScheme, Theme } from "../types";
import type { Diagnostic } from "../diagnostics";
import { diagnostic } from "../diagnostics";
import { isHexColor, normalizeHex } from "./color";
import { THEME_COLOR_TOKENS, isStrictHex6 } from "./tokens";

/**
 * Resolve a color reference in a theme: either a public palette token
 * (background/surface/text/muted/primary/onPrimary/accent/onAccent/border/positive/warning/danger/info)
 * or a direct hex color (#RRGGBB / #RRGGBBAA). Unknown names return undefined.
 */
export function getColorRole(theme: Theme, schemeName: string, role: string): string | undefined {
  if (typeof role !== "string") return undefined;
  if (isHexColor(role)) return normalizeHex(role);
  const scheme = theme.colors?.[schemeName];
  if (!scheme || !(THEME_COLOR_TOKENS as readonly string[]).includes(role)) return undefined;
  const value = scheme.tokens?.[role as (typeof THEME_COLOR_TOKENS)[number]];
  return typeof value === "string" && isHexColor(value) ? normalizeHex(value) : undefined;
}

/** Pure, deterministic structural validation. Returns [] for a complete theme. */
export function validateTheme(theme: Theme): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  if (!theme || typeof theme !== "object") {
    return [diagnostic("error", "THEME_INVALID", "Theme 必须是 defineTheme() 生成的对象")];
  }
  if (!theme.name) diagnostics.push(diagnostic("error", "THEME_INVALID", "Theme.name 不能为空"));
  const schemeNames = theme.colors && typeof theme.colors === "object" ? Object.keys(theme.colors) : [];
  if (!theme.colors || !theme.colors[theme.defaultScheme]) {
    diagnostics.push(diagnostic("error", "THEME_UNKNOWN_SCHEME", `默认配色方案不存在：${String(theme.defaultScheme)}`));
  }
  if (!schemeNames.length) diagnostics.push(diagnostic("error", "THEME_INVALID", "Theme 至少需要一套配色方案"));

  for (const schemeName of schemeNames) {
    const scheme = theme.colors[schemeName];
    if (!scheme || typeof scheme !== "object") {
      diagnostics.push(diagnostic("error", "THEME_INVALID", `主题 ${theme.name} / ${schemeName} 不是合法配色对象；请通过 defineTheme() 创建主题`));
      continue;
    }
    if (!scheme.tokens || typeof scheme.tokens !== "object") {
      diagnostics.push(
        diagnostic("error", "THEME_MISSING_ROLE", `主题 ${theme.name} / ${schemeName} 缺少 tokens；请通过 defineTheme({ colors }) 创建主题`, {
          details: { theme: theme.name, scheme: schemeName },
        }),
      );
    } else {
      for (const token of THEME_COLOR_TOKENS) {
        const value = (scheme.tokens as unknown as Record<string, unknown>)[token];
        if (value == null) {
          diagnostics.push(
            diagnostic("error", "THEME_MISSING_ROLE", `主题 ${theme.name} / ${schemeName} 缺少颜色 ${token}`, {
              details: { theme: theme.name, scheme: schemeName, role: token },
            }),
          );
        } else if (!isStrictHex6(value)) {
          diagnostics.push(
            diagnostic("error", "THEME_INVALID_COLOR", `主题 ${theme.name} / ${schemeName}: ${token} 不是合法 #RRGGBB 颜色 (${String(value)})`, {
              details: { theme: theme.name, scheme: schemeName, role: token, value },
            }),
          );
        }
      }
    }
    const data = scheme.data as ColorScheme["data"] | undefined;
    if (!Array.isArray(data?.categorical) || data.categorical.length < 1) {
      diagnostics.push(diagnostic("error", "THEME_MISSING_ROLE", `主题 ${theme.name} / ${schemeName} 的图表分类色至少需要 1 色`));
    } else if (data.categorical.some((value) => !isHexColor(value))) {
      diagnostics.push(diagnostic("error", "THEME_INVALID_COLOR", `主题 ${theme.name} / ${schemeName} 的图表分类色必须是合法 hex`));
    }
    if (!Array.isArray(data?.sequential) || data.sequential.length < 3) {
      diagnostics.push(diagnostic("error", "THEME_MISSING_ROLE", `主题 ${theme.name} / ${schemeName} 的顺序色阶至少需要 3 色`));
    } else if (data.sequential.some((value) => !isHexColor(value))) {
      diagnostics.push(diagnostic("error", "THEME_INVALID_COLOR", `主题 ${theme.name} / ${schemeName} 的顺序色阶必须是合法 hex`));
    }
  }

  for (const [faceId, face] of Object.entries(theme.fontFaces ?? {})) {
    if (face.format !== "ttf" && face.format !== "otf") {
      diagnostics.push(diagnostic("error", "THEME_UNKNOWN_FONT", `字体 ${faceId} 只支持静态 TTF/OTF，收到 ${String(face.format)}`));
    }
    if (face.id !== faceId) diagnostics.push(diagnostic("error", "THEME_UNKNOWN_FONT", `theme.fontFaces[${faceId}].id 必须等于键名`));
    if (!face.source || !face.family) diagnostics.push(diagnostic("error", "THEME_UNKNOWN_FONT", `字体 ${faceId} 缺 family/source`));
  }
  for (const [stackId, stack] of Object.entries(theme.fontStacks ?? {})) {
    if (!theme.fontFaces[stack.latin]) {
      diagnostics.push(diagnostic("error", "THEME_UNKNOWN_FONT", `fontStacks.${stackId}.latin 引用了不存在的字体 ${stack.latin}`));
    }
    if (stack.cjk && !theme.fontFaces[stack.cjk]) {
      diagnostics.push(diagnostic("error", "THEME_UNKNOWN_FONT", `fontStacks.${stackId}.cjk 引用了不存在的字体 ${stack.cjk}`));
    }
  }
  for (const [role, style] of Object.entries(theme.type ?? {})) {
    if (!theme.fontStacks?.[style.font]) {
      diagnostics.push(diagnostic("error", "THEME_UNKNOWN_FONT", `type.${role}.font 引用了不存在的字体栈 ${style.font}`));
    }
    if (!(style.size > 0) || !(style.lineHeight > 0)) {
      diagnostics.push(diagnostic("error", "THEME_INVALID", `type.${role} 的 size/lineHeight 必须为正数`));
    }
    for (const schemeName of schemeNames) {
      if (!getColorRole(theme, schemeName, style.color)) {
        diagnostics.push(diagnostic("error", "THEME_UNKNOWN_ROLE", `type.${role}.color 引用了不存在的颜色 ${style.color}`));
      }
    }
  }
  for (const role of ["body", "display", "h1", "h2", "h3", "caption", "eyebrow", "metric", "tableBody", "tableHeader"]) {
    if (!theme.type?.[role]) diagnostics.push(diagnostic("error", "THEME_UNKNOWN_TYPE", `Theme 缺少必需文字角色 type.${role}`));
  }
  for (const [mark, style] of Object.entries(theme.marks ?? {})) {
    if (style.font && !theme.fontStacks?.[style.font]) {
      diagnostics.push(diagnostic("error", "THEME_UNKNOWN_FONT", `mark.${mark}.font 引用了不存在的字体栈 ${style.font}`));
    }
    if (style.color) {
      for (const schemeName of schemeNames) {
        if (!getColorRole(theme, schemeName, style.color)) {
          diagnostics.push(diagnostic("error", "THEME_UNKNOWN_ROLE", `mark.${mark}.color 引用了不存在的颜色 ${style.color}`));
        }
      }
    }
  }
  for (const schemeName of schemeNames) {
    for (const [label, ref] of Object.entries({
      chartTitle: theme.data?.chart?.titleColor,
      chartLabel: theme.data?.chart?.labelColor,
      chartAxis: theme.data?.chart?.axisColor,
      chartGrid: theme.data?.chart?.gridColor,
      tableHeaderBg: theme.data?.table?.headerBackground,
      tableHeaderFg: theme.data?.table?.headerColor,
      tableCellBg: theme.data?.table?.cellBackground,
      tableStripeBg: theme.data?.table?.stripeBackground,
      tableBorder: theme.data?.table?.borderColor,
    })) {
      if (ref && !getColorRole(theme, schemeName, ref)) {
        diagnostics.push(diagnostic("error", "THEME_UNKNOWN_ROLE", `${label} 引用了不存在的颜色 ${String(ref)}`));
      }
    }
  }
  return diagnostics;
}
