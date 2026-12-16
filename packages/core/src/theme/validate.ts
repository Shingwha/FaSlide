import type { ColorScheme, Theme } from "../types";
import type { Diagnostic } from "../diagnostics";
import { diagnostic } from "../diagnostics";
import { contrastRatio, isHexColor, normalizeHex } from "./color";

export const REQUIRED_COLOR_ROLES = [
  "surface.canvas",
  "surface.raised",
  "surface.subtle",
  "surface.inverse",
  "ink.primary",
  "ink.secondary",
  "ink.muted",
  "ink.inverse",
  "accent.base",
  "accent.onBase",
  "accent.soft",
  "border.subtle",
  "border.strong",
  "status.positive.fg",
  "status.positive.bg",
  "status.caution.fg",
  "status.caution.bg",
  "status.critical.fg",
  "status.critical.bg",
  "status.info.fg",
  "status.info.bg",
] as const;

function flatten(value: unknown, prefix: string, out: Record<string, string>): void {
  if (typeof value === "string") {
    out[prefix] = value;
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => flatten(item, `${prefix}.${index}`, out));
    return;
  }
  if (value && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) {
      flatten(item, prefix ? `${prefix}.${key}` : key, out);
    }
  }
}

export function flattenColorScheme(scheme: ColorScheme): Record<string, string> {
  const out: Record<string, string> = {};
  flatten(scheme, "", out);
  return out;
}

const schemeCache = new WeakMap<ColorScheme, Record<string, string>>();

export function getColorRole(theme: Theme, schemeName: string, role: string): string | undefined {
  const scheme = theme.colors[schemeName];
  if (!scheme) return undefined;
  let flat = schemeCache.get(scheme);
  if (!flat) {
    flat = flattenColorScheme(scheme);
    schemeCache.set(scheme, flat);
  }
  const value = flat[role];
  return value != null && isHexColor(value) ? normalizeHex(value) : value;
}

function checkContrast(
  diagnostics: Diagnostic[],
  themeName: string,
  schemeName: string,
  fgRole: string,
  bgRole: string,
  min: number,
  flat: Record<string, string>,
): void {
  const fg = flat[fgRole];
  const bg = flat[bgRole];
  if (!fg || !bg || !isHexColor(fg) || !isHexColor(bg)) return;
  const ratio = contrastRatio(fg, bg);
  if (ratio + 1e-9 < min) {
    diagnostics.push(
      diagnostic(
        "error",
        "THEME_CONTRAST_LOW",
        `主题 ${themeName} / ${schemeName}: ${fgRole} 对 ${bgRole} 对比度 ${ratio.toFixed(2)} 低于要求 ${min}`,
        { details: { theme: themeName, scheme: schemeName, fgRole, bgRole, ratio, min } },
      ),
    );
  }
}

/** Pure, deterministic theme validation. Returns [] for a complete accessible theme. */
export function validateTheme(theme: Theme): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  if (!theme.name) {
    diagnostics.push(diagnostic("error", "THEME_INVALID", "Theme.name 不能为空"));
  }
  if (!theme.colors[theme.defaultScheme]) {
    diagnostics.push(diagnostic("error", "THEME_UNKNOWN_SCHEME", `默认配色方案不存在：${theme.defaultScheme}`));
  }
  const schemeNames = Object.keys(theme.colors);
  if (!schemeNames.length) {
    diagnostics.push(diagnostic("error", "THEME_INVALID", "Theme 至少需要一套配色方案"));
  }

  for (const schemeName of schemeNames) {
    const flat = flattenColorScheme(theme.colors[schemeName]!);
    for (const role of REQUIRED_COLOR_ROLES) {
      const value = flat[role];
      if (value == null) {
        diagnostics.push(
          diagnostic("error", "THEME_MISSING_ROLE", `主题 ${theme.name} / ${schemeName} 缺少颜色角色 ${role}`, {
            details: { theme: theme.name, scheme: schemeName, role },
          }),
        );
      } else if (!isHexColor(value)) {
        diagnostics.push(
          diagnostic("error", "THEME_INVALID_COLOR", `主题 ${theme.name} / ${schemeName}: ${role} 不是合法 sRGB hex (${value})`, {
            details: { theme: theme.name, scheme: schemeName, role, value },
          }),
        );
      }
    }
    if (!Array.isArray(theme.colors[schemeName]!.data?.categorical) || theme.colors[schemeName]!.data.categorical.length < 6) {
      diagnostics.push(diagnostic("error", "THEME_MISSING_ROLE", `主题 ${theme.name} / ${schemeName} 的 data.categorical 至少需要 6 色`));
    }
    if (!Array.isArray(theme.colors[schemeName]!.data?.sequential) || theme.colors[schemeName]!.data.sequential.length < 3) {
      diagnostics.push(diagnostic("error", "THEME_MISSING_ROLE", `主题 ${theme.name} / ${schemeName} 的 data.sequential 至少需要 3 色`));
    }

    for (const [role, value] of Object.entries(flat)) {
      if ((role.startsWith("data.") || role.startsWith("border.")) && !isHexColor(value)) {
        diagnostics.push(
          diagnostic("error", "THEME_INVALID_COLOR", `主题 ${theme.name} / ${schemeName}: ${role} 不是合法 sRGB hex (${value})`),
        );
      }
    }
    for (const surface of ["surface.canvas", "surface.raised", "surface.subtle"]) {
      for (const ink of ["ink.primary", "ink.secondary", "ink.muted"]) {
        checkContrast(diagnostics, theme.name, schemeName, ink, surface, ink === "ink.muted" ? 4.5 : 4.5, flat);
      }
    }
    checkContrast(diagnostics, theme.name, schemeName, "ink.inverse", "surface.inverse", 4.5, flat);
    checkContrast(diagnostics, theme.name, schemeName, "ink.primary", "accent.soft", 4.5, flat);
    checkContrast(diagnostics, theme.name, schemeName, "accent.onBase", "accent.base", 4.5, flat);
    checkContrast(diagnostics, theme.name, schemeName, "accent.base", "surface.canvas", 4.5, flat);
    checkContrast(diagnostics, theme.name, schemeName, "accent.base", "surface.raised", 4.5, flat);
    for (const status of ["positive", "caution", "critical", "info"]) {
      checkContrast(diagnostics, theme.name, schemeName, `status.${status}.fg`, `status.${status}.bg`, 4.5, flat);
    }

  }

  for (const [faceId, face] of Object.entries(theme.fontFaces)) {
    if (face.format !== "ttf" && face.format !== "otf") {
      diagnostics.push(diagnostic("error", "THEME_UNKNOWN_FONT", `字体 ${faceId} 只支持静态 TTF/OTF，收到 ${String(face.format)}`));
    }
    if (face.id !== faceId) {
      diagnostics.push(diagnostic("error", "THEME_UNKNOWN_FONT", `theme.fontFaces[${faceId}].id 必须等于键名`));
    }
    if (!face.source || !face.family) {
      diagnostics.push(diagnostic("error", "THEME_UNKNOWN_FONT", `字体 ${faceId} 缺 family/source`));
    }
  }
  for (const [stackId, stack] of Object.entries(theme.fontStacks)) {
    if (!theme.fontFaces[stack.latin]) {
      diagnostics.push(diagnostic("error", "THEME_UNKNOWN_FONT", `fontStacks.${stackId}.latin 引用了不存在的字体 ${stack.latin}`));
    }
    if (stack.cjk && !theme.fontFaces[stack.cjk]) {
      diagnostics.push(diagnostic("error", "THEME_UNKNOWN_FONT", `fontStacks.${stackId}.cjk 引用了不存在的字体 ${stack.cjk}`));
    }
  }
  for (const [role, style] of Object.entries(theme.type)) {
    if (!theme.fontStacks[style.font]) {
      diagnostics.push(diagnostic("error", "THEME_UNKNOWN_FONT", `type.${role}.font 引用了不存在的字体栈 ${style.font}`));
    }
    if (!(style.size > 0) || !(style.lineHeight > 0)) {
      diagnostics.push(diagnostic("error", "THEME_INVALID", `type.${role} 的 size/lineHeight 必须为正数`));
    }
    for (const schemeName of schemeNames) {
      if (!getColorRole(theme, schemeName, style.color)) {
        diagnostics.push(diagnostic("error", "THEME_UNKNOWN_ROLE", `type.${role}.color 引用了不存在的角色 ${style.color}`));
      }
    }
  }
  for (const role of ["body", "display", "h1", "h2", "h3", "caption", "eyebrow", "metric", "tableBody", "tableHeader"]) {
    if (!theme.type[role]) diagnostics.push(diagnostic("error", "THEME_UNKNOWN_TYPE", `Theme 缺少必需文字角色 type.${role}`));
  }
  for (const [mark, style] of Object.entries(theme.marks)) {
    if (style.font && !theme.fontStacks[style.font]) {
      diagnostics.push(diagnostic("error", "THEME_UNKNOWN_FONT", `mark.${mark}.font 引用了不存在的字体栈 ${style.font}`));
    }
    if (style.color) {
      for (const schemeName of schemeNames) {
        if (!getColorRole(theme, schemeName, style.color)) {
          diagnostics.push(diagnostic("error", "THEME_UNKNOWN_ROLE", `mark.${mark}.color 引用了不存在的角色 ${style.color}`));
        }
      }
    }
  }
  for (const schemeName of schemeNames) {
    const flat = flattenColorScheme(theme.colors[schemeName]!);
    for (const [label, role] of Object.entries({
      chartTitle: theme.data.chart.titleColor,
      chartLabel: theme.data.chart.labelColor,
      chartAxis: theme.data.chart.axisColor,
      chartGrid: theme.data.chart.gridColor,
      tableHeaderBg: theme.data.table.headerBackground,
      tableHeaderFg: theme.data.table.headerColor,
      tableCellBg: theme.data.table.cellBackground,
      tableBorder: theme.data.table.borderColor,
    })) {
      if (!flat[role]) diagnostics.push(diagnostic("error", "THEME_UNKNOWN_ROLE", `${label} 引用了不存在的角色 ${role}`));
    }
  }
  return diagnostics;
}
