import type {
  ChartExSpecDef,
  Diagnostic,
  HexColor,
  HierarchyNodeDef,
  ResolvedChartExSpec,
  ResolvedChartStyle,
  ResolvedHierarchyNode,
  ResolvedHierarchyRow,
  ResolvedLegendPosition,
  Theme,
} from "@faslide/core";
import { diagnostic, getColorRole, isHexColor, mixColors, normalizeHex } from "@faslide/core";

export interface ChartExResolveResult {
  chart: ResolvedChartExSpec | null;
  diagnostics: Diagnostic[];
}

interface ValidatedNode {
  id: string;
  name: string;
  value: number;
  explicitColor?: HexColor;
  children?: ValidatedNode[];
}

function error(code: string, message: string, details?: Record<string, unknown>): Diagnostic {
  return diagnostic("error", code, message, details ? { details } : {});
}

function darken(color: HexColor, level: number): HexColor {
  if (level <= 0) return color;
  return mixColors(color, "#000000", Math.min(0.55, level * 0.1));
}

/**
 * Resolve a native Microsoft ChartEx hierarchy chart (treemap / sunburst).
 * Nested input is validated, subtree sums are derived, and leaf rows are produced in a deterministic
 * shape consumed by the native ChartEx writer and any Scene backend.
 */
export function resolveChartExSpec(spec: ChartExSpecDef, theme: Theme, schemeName: string): ChartExResolveResult {
  const diagnostics: Diagnostic[] = [];
  const fail = (item: Diagnostic): ChartExResolveResult => ({ chart: null, diagnostics: [...diagnostics, item] });
  if (!theme || !theme.colors || !Object.prototype.hasOwnProperty.call(theme.colors, schemeName)) {
    return fail(error("THEME_UNKNOWN_SCHEME", `Color scheme does not exist: ${String(schemeName)}.`));
  }
  const scheme = theme.colors[schemeName]!;
  if (!spec || (spec.type !== "treemap" && spec.type !== "sunburst")) {
    return fail(error("CHART_UNSUPPORTED_TYPE", `Unsupported ChartEx chart type: ${String((spec as any)?.type)}.`));
  }
  const type = spec.type;
  const invalid = (message: string, details?: Record<string, unknown>) => diagnostics.push(error("CHART_INVALID_DATA", message, details));
  if (spec.title !== undefined && typeof spec.title !== "string") invalid("title must be a string.", { field: "title" });
  if (spec.name !== undefined && (typeof spec.name !== "string" || spec.name.trim().length === 0)) invalid("name must be a non-empty string.", { field: "name" });
  if (spec.showLegend !== undefined && typeof spec.showLegend !== "boolean") invalid("showLegend must be a boolean.", { field: "showLegend" });
  if (spec.showDataLabels !== undefined && typeof spec.showDataLabels !== "boolean") invalid("showDataLabels must be a boolean.", { field: "showDataLabels" });
  if (spec.legendPosition !== undefined && !["top", "bottom", "right"].includes(spec.legendPosition)) invalid("legendPosition supports only top, bottom, or right.", { field: "legendPosition" });
  if (spec.labelContent !== undefined && spec.labelContent !== "category" && spec.labelContent !== "value") invalid("labelContent supports only category or value.", { field: "labelContent" });
  let levels: number | undefined;
  if (spec.levels !== undefined) {
    if (typeof spec.levels !== "number" || !Number.isInteger(spec.levels) || spec.levels < 1) invalid("levels must be a positive integer.", { field: "levels" });
    else levels = spec.levels;
  }

  const categoricalRaw: unknown = (scheme as { data?: { categorical?: unknown } }).data?.categorical;
  const categorical: HexColor[] = Array.isArray(categoricalRaw)
    ? categoricalRaw.filter((value): value is string => typeof value === "string" && isHexColor(value)).map((value) => normalizeHex(value))
    : [];
  if (categorical.length === 0) diagnostics.push(error("THEME_UNKNOWN_ROLE", `Color scheme ${schemeName} is missing categorical chart colors.`));

  const ids = new Set<string>();
  const resolveNodeColor = (raw: unknown, where: string): HexColor | undefined => {
    if (raw === undefined || raw === null) return undefined;
    if (typeof raw !== "string") {
      diagnostics.push(error("THEME_INVALID_COLOR", `${where} must be a #RRGGBB color or a color handle.`));
      return undefined;
    }
    const value = getColorRole(theme, schemeName, raw);
    if (!value || !isHexColor(value)) {
      diagnostics.push(error("THEME_UNKNOWN_ROLE", `${where} references an unknown color: ${raw}.`));
      return undefined;
    }
    return normalizeHex(value);
  };

  const walk = (raw: unknown, where: string): ValidatedNode | undefined => {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      invalid(`${where} must be a node object.`, { field: "nodes" });
      return undefined;
    }
    const input = raw as Partial<HierarchyNodeDef>;
    let valid = true;
    if (typeof input.id !== "string" || input.id.trim().length === 0) {
      invalid(`${where}.id must be a non-empty string.`, { field: "nodes" });
      valid = false;
    } else if (ids.has(input.id)) {
      invalid(`Duplicate hierarchy node id: ${input.id}.`, { field: "nodes", id: input.id });
      valid = false;
    } else {
      ids.add(input.id);
    }
    if (typeof input.name !== "string" || input.name.trim().length === 0) {
      invalid(`${where}.name must be a non-empty string.`, { field: "nodes" });
      valid = false;
    }
    const explicitColor = resolveNodeColor(input.color, `${where}.color`);
    const childrenRaw = input.children;
    const hasChildren = Array.isArray(childrenRaw) && childrenRaw.length > 0;
    if (childrenRaw !== undefined && !Array.isArray(childrenRaw)) {
      invalid(`${where}.children must be an array.`, { field: "nodes" });
      valid = false;
    } else if (Array.isArray(childrenRaw) && childrenRaw.length === 0) {
      invalid(`${where}.children cannot be empty; provide value for a leaf node.`, { field: "nodes" });
      valid = false;
    }
    if (hasChildren) {
      if (input.value !== undefined) {
        invalid(`${where} is a non-leaf node and cannot also specify value; its value is summed from children.`, { field: "nodes" });
        valid = false;
      }
      const children: ValidatedNode[] = [];
      for (let index = 0; index < childrenRaw!.length; index++) {
        const child = walk(childrenRaw![index], `${where}.children[${index}]`);
        if (child) children.push(child);
      }
      if (!valid || children.length !== childrenRaw!.length) return undefined;
      const value = children.reduce((sum, child) => sum + child.value, 0);
      return { id: input.id!, name: (input.name as string).trim(), value, explicitColor, children };
    }
    if (typeof input.value !== "number" || !Number.isFinite(input.value) || input.value < 0) {
      invalid(`${where}.value must be a non-negative finite number.`, { field: "nodes", id: input.id ?? null });
      valid = false;
    }
    if (!valid) return undefined;
    return { id: input.id!, name: (input.name as string).trim(), value: input.value!, explicitColor };
  };

  const rawNodes: unknown = (spec as { nodes?: unknown }).nodes;
  const rootsValid: ValidatedNode[] = [];
  if (!Array.isArray(rawNodes) || rawNodes.length === 0) {
    invalid("treemap and sunburst require a non-empty nodes array.", { field: "nodes" });
  } else {
    for (let index = 0; index < rawNodes.length; index++) {
      const node = walk(rawNodes[index], `nodes[${index}]`);
      if (node) rootsValid.push(node);
    }
  }
  if (rootsValid.length > 0 && !rootsValid.some((root) => root.value > 0)) {
    invalid(`${type} requires at least one positive leaf value.`, { field: "nodes" });
  }

  /* ------------------------------- style ------------------------------- */
  const chartTheme = theme.data.chart;
  let styleFailed = false;
  const colors: Partial<Record<"titleColor" | "labelColor" | "axisColor" | "legendColor" | "gridColor", HexColor>> = {};
  for (const [key, role] of Object.entries({
    titleColor: chartTheme.titleColor,
    labelColor: chartTheme.labelColor,
    axisColor: chartTheme.axisColor,
    legendColor: chartTheme.legendColor,
    gridColor: chartTheme.gridColor,
  }) as Array<[keyof typeof colors, string]>) {
    const value = getColorRole(theme, schemeName, role);
    if (!value || !isHexColor(value)) {
      diagnostics.push(error("THEME_UNKNOWN_ROLE", `Theme ${theme.name}: data.chart.${key} references unknown color role ${String(role)}.`));
      styleFailed = true;
    } else colors[key] = normalizeHex(value);
  }
  const stack = theme.fontStacks?.[chartTheme.fontStack];
  const preferredFace = stack?.latin !== undefined ? theme.fontFaces?.[stack.latin] : undefined;
  let fontFamily = preferredFace?.family;
  if (!fontFamily) {
    const fallback = Object.values(theme.fontFaces ?? {}).find((face) => face && typeof face.family === "string" && face.family.length > 0);
    fontFamily = fallback?.family;
    diagnostics.push(
      error(
        "THEME_UNKNOWN_FONT",
        fontFamily
          ? `Theme ${theme.name}: chart font stack ${String(chartTheme.fontStack)} did not resolve to a registered font face; using fallback font ${fontFamily}.`
          : `Theme ${theme.name}: no registered font face is available for chart text.`,
        { fontStack: chartTheme.fontStack },
      ),
    );
  }
  if (diagnostics.length > 0 || styleFailed || !fontFamily) return { chart: null, diagnostics };
  const registeredFamily = (stackId: string | undefined): string | undefined => {
    if (!stackId) return undefined;
    const candidate = theme.fontStacks?.[stackId];
    const candidateFace = candidate?.latin !== undefined ? theme.fontFaces?.[candidate.latin] : undefined;
    return typeof candidateFace?.family === "string" && candidateFace.family.length > 0 ? candidateFace.family : undefined;
  };
  const roleFamily = {
    title: registeredFamily(chartTheme.titleFontStack) ?? fontFamily,
    label: registeredFamily(chartTheme.labelFontStack) ?? fontFamily,
    axis: registeredFamily(chartTheme.axisFontStack) ?? fontFamily,
    legend: registeredFamily(chartTheme.legendFontStack) ?? fontFamily,
  };
  const roleDecoration = chartTheme.roleDecorations;
  const roleStyle = (role: keyof typeof roleFamily, size: number, color: string) => ({
    fontFamily: roleFamily[role],
    size,
    color,
    italic: roleDecoration?.[role]?.italic ?? false,
    underline: roleDecoration?.[role]?.underline ?? false,
    strike: roleDecoration?.[role]?.strike ?? false,
    fontWeight: roleDecoration?.[role]?.fontWeight ?? 400,
    tracking: roleDecoration?.[role]?.tracking ?? 0,
  });
  const style: ResolvedChartStyle = {
    fontStack: chartTheme.fontStack,
    fontFamily,
    titleFontFamily: roleFamily.title,
    labelFontFamily: roleFamily.label,
    axisFontFamily: roleFamily.axis,
    legendFontFamily: roleFamily.legend,
    titleSize: chartTheme.titleSize,
    labelSize: chartTheme.labelSize,
    axisSize: chartTheme.axisSize,
    legendSize: chartTheme.legendSize,
    titleColor: colors.titleColor!,
    labelColor: colors.labelColor!,
    axisColor: colors.axisColor!,
    legendColor: colors.legendColor!,
    gridColor: colors.gridColor!,
    roles: {
      title: roleStyle("title", chartTheme.titleSize, colors.titleColor!),
      label: roleStyle("label", chartTheme.labelSize, colors.labelColor!),
      axis: roleStyle("axis", chartTheme.axisSize, colors.axisColor!),
      legend: roleStyle("legend", chartTheme.legendSize, colors.legendColor!),
    },
  };

  /* ------------------------- truncate + resolve tree ------------------------ */
  const rawDepth = (node: ValidatedNode): number => 1 + Math.max(0, ...(node.children ?? []).map(rawDepth));
  const maxDepth = Math.max(...rootsValid.map(rawDepth));
  const displayDepth = levels !== undefined ? Math.min(levels, maxDepth) : maxDepth;
  let preorder = 0;
  const leafRows: ResolvedHierarchyRow[] = [];
  const build = (node: ValidatedNode, level: number, rootIndex: number, siblingIndex: number, parentColor: HexColor | undefined, ancestorPath: string[]): ResolvedHierarchyNode => {
    const path = [...ancestorPath, node.name];
    // Color the first level below a root (or leaf roots) from the categorical palette so a typical
    // single-root hierarchy is still multicolored; deeper descendants inherit and darken that branch.
    const branchIndex = level <= 1 ? rootIndex + siblingIndex : rootIndex;
    const inheritedBase = level <= 1 ? categorical[branchIndex % categorical.length]! : (parentColor ?? categorical[branchIndex % categorical.length]!);
    const baseColor = node.explicitColor ?? inheritedBase;
    const color = node.explicitColor ?? (level <= 1 ? baseColor : darken(baseColor, level - 1));
    const index = preorder++;
    const displayedChildren = node.children !== undefined && level + 1 < displayDepth;
    if (displayedChildren && node.children && node.children.length > 0) {
      const children = node.children.map((child, childIndex) => build(child, level + 1, rootIndex, childIndex, baseColor, path));
      return { id: node.id, name: node.name, level, value: node.value, leaf: false, color, children };
    }
    const value = node.value;
    leafRows.push({ path: [], value, color, index });
    pendingPaths.push({ path, leafRow: leafRows[leafRows.length - 1]! });
    return { id: node.id, name: node.name, level, value, leaf: true, color };
  };
  const pendingPaths: Array<{ path: string[]; leafRow: ResolvedHierarchyRow }> = [];
  const roots = rootsValid.map((root, index) => build(root, 0, index, index, undefined, []));
  const depth = displayDepth;
  for (const { path, leafRow } of pendingPaths) {
    const rev = [...path].reverse();
    while (rev.length < depth) rev.push(rev[rev.length - 1]!);
    leafRow.path = rev.reverse();
  }
  const resolved: ResolvedChartExSpec = {
    type,
    name: typeof spec.name === "string" && spec.name.trim().length > 0 ? spec.name.trim() : (type === "treemap" ? "Area" : "Hierarchy"),
    roots,
    rows: leafRows,
    depth,
    ...(spec.title !== undefined ? { title: spec.title } : {}),
    showLegend: spec.showLegend ?? false,
    legendPosition: (spec.legendPosition ?? "bottom") as ResolvedLegendPosition,
    showDataLabels: spec.showDataLabels ?? true,
    labelContent: spec.labelContent ?? "category",
    style,
  };
  return { chart: resolved, diagnostics };
}
