import type {
  ChartNodeDef,
  GeometryDef,
  HexColor,
  Rect,
  ResolvedChartSpec,
  ResolvedPaint,
  SceneGroupNode,
  SceneShapeNode,
  TextAlign,
} from "@faslide/core";
import { contrastRatio, mixColors } from "@faslide/core";
import { layoutTextBody, type TextLayoutContext } from "../layout/text";

/**
 * 无原生 ChartML 的数据示意图（heatmap/treemap/sunburst/sankey）→ Scene 原生形状组。
 * 输出全部是 rect/path/text 形状，PPTX 侧按普通可编辑形状导出；不是原生数据图表。
 */

interface SchematicBase {
  id: string;
  frame: Rect;
  name?: string;
  tags?: string[];
  locked?: boolean;
  layer: "chrome" | "content";
  opacity: number;
}

interface LocalFrame {
  x: number;
  y: number;
  width: number;
  height: number;
}

type PathCommand = Extract<GeometryDef, { kind: "path" }>["commands"][number];

const EPS = 1e-9;

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function localFrame(x: number, y: number, width: number, height: number): LocalFrame {
  return { x, y, width: Math.max(1, width), height: Math.max(1, height) };
}

function solid(color: string, opacity?: number): ResolvedPaint {
  return { kind: "solid", color: color as HexColor, ...(opacity !== undefined ? { opacity } : {}) };
}

function shapeNode(
  id: string,
  frame: LocalFrame,
  options: {
    geometry?: GeometryDef;
    fill?: ResolvedPaint;
    stroke?: SceneShapeNode["stroke"];
    text?: SceneShapeNode["text"];
  } = {},
): SceneShapeNode {
  return {
    kind: "shape",
    id,
    layer: "content",
    opacity: 1,
    frame: { ...frame },
    geometry: options.geometry ?? { kind: "rect" },
    ...(options.fill ? { fill: options.fill } : {}),
    ...(options.stroke ? { stroke: options.stroke } : {}),
    ...(options.text ? { text: options.text } : {}),
  };
}

/** 按相对亮度选择白字或主题标签色，保证示意图标签可读。 */
function readableOn(background: string, fallback: string): HexColor {
  const white = contrastRatio("#FFFFFF", background);
  const dark = contrastRatio(fallback, background);
  return (white >= dark ? "#FFFFFF" : fallback) as HexColor;
}

class SchematicBuilder {
  readonly children: SceneShapeNode[] = [];
  readonly ctx: TextLayoutContext;
  readonly chart: ResolvedChartSpec;
  readonly frame: Rect;
  readonly W: number;
  readonly H: number;
  readonly idPrefix: string;
  private nextId = 0;

  constructor(chart: ResolvedChartSpec, frame: Rect, ctx: TextLayoutContext, idPrefix: string) {
    this.chart = chart;
    this.frame = frame;
    this.ctx = ctx;
    this.W = Math.max(1, frame.width);
    this.H = Math.max(1, frame.height);
    this.idPrefix = idPrefix;
  }

  id(prefix: string): string {
    return `${this.idPrefix}-${prefix}-${++this.nextId}`;
  }

  textBody(text: string, box: LocalFrame, size: number, color: string, align: TextAlign = "center"): SceneShapeNode["text"] {
    if (!text) return undefined;
    const role = "chart.schematic";
    const theme = {
      ...this.ctx.theme,
      type: {
        ...this.ctx.theme.type,
        [role]: {
          font: this.chart.style.fontStack,
          size,
          color: "ink.primary",
          lineHeight: 1.15,
        },
      },
    };
    const laid = layoutTextBody(
      {
        role,
        align,
        verticalAlign: "middle",
        inset: { top: 1, right: 2, bottom: 1, left: 2 },
        paragraphs: [{ runs: [{ text }], align }],
      },
      { ...box },
      { ...this.ctx, theme },
    );
    for (const paragraph of laid.body.paragraphs) {
      for (const line of paragraph.lines) {
        for (const span of line.spans) span.color = color as HexColor;
      }
    }
    return laid.body;
  }

  label(
    prefix: string,
    text: string,
    box: LocalFrame,
    size: number,
    color: string,
    align: TextAlign = "center",
  ): void {
    const body = this.textBody(text, box, size, color, align);
    if (!body) return;
    this.children.push(shapeNode(this.id(prefix), box, { text: body }));
  }

  rect(
    prefix: string,
    box: LocalFrame,
    fill: ResolvedPaint | undefined,
    options: { geometry?: GeometryDef; text?: SceneShapeNode["text"] } = {},
  ): void {
    this.children.push(shapeNode(this.id(prefix), box, { fill, ...options }));
  }

  path(prefix: string, commands: PathCommand[], fill: ResolvedPaint | undefined): void {
    const geometry: GeometryDef = { kind: "path", viewBox: { width: this.W, height: this.H }, commands };
    this.children.push(shapeNode(this.id(prefix), { x: 0, y: 0, width: this.W, height: this.H }, { geometry, fill }));
  }

  title(): number {
    const title = this.chart.title;
    if (!title) return 0;
    const height = this.chart.style.titleSize * 1.55;
    this.label("title", title, localFrame(8, 2, this.W - 16, height), this.chart.style.titleSize, this.chart.style.titleColor);
    return height + 4;
  }
}

function sequentialColor(palette: readonly string[], t: number): HexColor {
  if (palette.length === 0) return "#888888";
  if (palette.length === 1) return palette[0] as HexColor;
  const clamped = clamp01(t) * (palette.length - 1);
  const index = Math.min(palette.length - 2, Math.floor(clamped));
  return mixColors(palette[index]!, palette[index + 1]!, clamped - index);
}

function categoricalColor(palette: readonly string[], index: number): HexColor {
  if (palette.length === 0) return "#2B6B78";
  return palette[index % palette.length] as HexColor;
}

/* --------------------------------- heatmap -------------------------------- */

function buildHeatmap(builder: SchematicBuilder): void {
  const chart = builder.chart;
  const palette = chart.schematicPalette?.sequential ?? [];
  const titleHeight = builder.title();
  const labels = Math.max(...chart.series.map((series) => series.values.length), 1);
  const rowCount = chart.series.length;
  const left = Math.min(150, Math.max(64, Math.max(...chart.series.map((series) => series.name.length), 4) * chart.style.axisSize * 0.55 + 20));
  const bottom = chart.style.axisSize + 20;
  const top = titleHeight + 8;
  const plot = localFrame(8 + left, top, builder.W - left - 20, builder.H - top - bottom);
  const cellW = plot.width / Math.max(1, labels);
  const cellH = plot.height / Math.max(1, rowCount);
  const values = chart.series.flatMap((series) => series.values).filter(Number.isFinite);
  const min = values.length ? Math.min(...values) : 0;
  const max = values.length ? Math.max(...values) : 1;
  const span = max - min || 1;
  chart.series.forEach((series, row) => {
    builder.label(
      "row",
      series.name,
      localFrame(4, plot.y + row * cellH, left - 10, cellH),
      chart.style.axisSize,
      chart.style.labelColor,
      "end",
    );
    series.values.forEach((value, column) => {
      const t = (value - min) / span;
      const fill = sequentialColor(palette, t);
      const box = localFrame(plot.x + column * cellW, plot.y + row * cellH, cellW, cellH);
      builder.rect("cell", box, solid(fill));
      if (value >= 0 && (cellW >= 34 || cellH >= 24)) {
        builder.label("value", String(Number(value.toFixed(2))), localFrame(box.x + 1, box.y + 1, box.width - 2, box.height - 2), Math.min(chart.style.labelSize, Math.max(8, Math.min(cellW * 0.28, cellH * 0.35))), readableOn(fill, chart.style.labelColor));
      }
    });
  });
  chart.categories.forEach((category, column) => {
    builder.label(
      "col",
      category,
      localFrame(plot.x + column * cellW, plot.y + plot.height + 2, cellW, bottom - 4),
      chart.style.axisSize,
      chart.style.labelColor,
    );
  });
}

/* --------------------------------- treemap -------------------------------- */

interface SliceItem {
  index: number;
  value: number;
  frame: LocalFrame;
}

function sliceAndDice(items: Array<{ index: number; value: number }>, box: LocalFrame, horizontal: boolean): SliceItem[] {
  if (items.length === 0) return [];
  if (items.length === 1) return [{ ...items[0]!, frame: box }];
  const total = items.reduce((sum, item) => sum + Math.max(0, item.value), 0) || items.length;
  const firstFraction = Math.max(0.02, Math.max(0, items[0]!.value) / total);
  if (horizontal) {
    const firstWidth = box.width * firstFraction;
    const left = sliceAndDice([items[0]!], { ...box, width: Math.max(1, firstWidth) }, !horizontal);
    const right = sliceAndDice(items.slice(1), { ...box, x: box.x + firstWidth, width: Math.max(1, box.width - firstWidth) }, !horizontal);
    return [...left, ...right];
  }
  const firstHeight = box.height * firstFraction;
  const top = sliceAndDice([items[0]!], { ...box, height: Math.max(1, firstHeight) }, !horizontal);
  const bottom = sliceAndDice(items.slice(1), { ...box, y: box.y + firstHeight, height: Math.max(1, box.height - firstHeight) }, !horizontal);
  return [...top, ...bottom];
}

function buildTreemap(builder: SchematicBuilder): void {
  const chart = builder.chart;
  const series = chart.series[0];
  if (!series) return;
  const palette = chart.schematicPalette?.categorical ?? [];
  const titleHeight = builder.title();
  const box = localFrame(10, titleHeight + 8, builder.W - 20, builder.H - titleHeight - 18);
  const items = chart.categories.map((label, index) => ({ index, label, value: Math.max(0, series.values[index] ?? 0) }));
  const total = items.reduce((sum, item) => sum + item.value, 0);
  const normalized = total > 0 ? items : items.map((item) => ({ ...item, value: 1 }));
  const slices = sliceAndDice(normalized.map((item) => ({ index: item.index, value: item.value })), box, box.width >= box.height);
  for (const slice of slices) {
    const item = items[slice.index]!;
    const fill = categoricalColor(palette, item.index);
    const frame = localFrame(slice.frame.x + 1, slice.frame.y + 1, slice.frame.width - 2, slice.frame.height - 2);
    builder.rect("tile", frame, solid(fill));
    if (frame.width >= 42 && frame.height >= 24) {
      const size = Math.min(chart.style.labelSize, Math.max(9, Math.min(frame.width / 7, frame.height / 2.8)));
      const color = readableOn(fill, chart.style.labelColor);
      builder.label("tile-label", item.label, localFrame(frame.x + 2, frame.y + 2, frame.width - 4, frame.height * 0.58), size, color);
      if (frame.height >= 40) {
        builder.label("tile-value", String(Number(item.value.toFixed(2))), localFrame(frame.x + 2, frame.y + frame.height * 0.52, frame.width - 4, frame.height * 0.42), size * 0.9, color);
      }
    }
  }
}

/* --------------------------------- sunburst ------------------------------- */

function arcCommands(cx: number, cy: number, radius: number, start: number, end: number, move: boolean): PathCommand[] {
  const commands: PathCommand[] = [];
  const sweep = end - start;
  if (Math.abs(sweep) < EPS) return commands;
  const segments = Math.max(1, Math.ceil(Math.abs(sweep) / (Math.PI / 2)));
  const step = sweep / segments;
  const x0 = cx + radius * Math.cos(start);
  const y0 = cy + radius * Math.sin(start);
  commands.push(move ? { type: "M", x: x0, y: y0 } : { type: "L", x: x0, y: y0 });
  for (let index = 0; index < segments; index++) {
    const a0 = start + step * index;
    const a1 = a0 + step;
    const k = (4 / 3) * Math.tan((a1 - a0) / 4);
    const p0x = cx + radius * Math.cos(a0);
    const p0y = cy + radius * Math.sin(a0);
    const p1x = cx + radius * Math.cos(a1);
    const p1y = cy + radius * Math.sin(a1);
    const c1x = p0x - k * radius * Math.sin(a0);
    const c1y = p0y + k * radius * Math.cos(a0);
    const c2x = p1x + k * radius * Math.sin(a1);
    const c2y = p1y - k * radius * Math.cos(a1);
    commands.push({ type: "C", c1x, c1y, c2x, c2y, x: p1x, y: p1y });
  }
  return commands;
}

function annularSector(cx: number, cy: number, inner: number, outer: number, start: number, end: number): PathCommand[] {
  const commands = arcCommands(cx, cy, outer, start, end, true);
  commands.push({ type: "L", x: cx + inner * Math.cos(end), y: cy + inner * Math.sin(end) });
  commands.push(...arcCommands(cx, cy, inner, end, start, false).slice(1));
  commands.push({ type: "Z" });
  return commands;
}

function buildSunburst(builder: SchematicBuilder): void {
  const chart = builder.chart;
  const palette = chart.schematicPalette?.categorical ?? [];
  const titleHeight = builder.title();
  const cx = builder.W / 2;
  const cy = titleHeight + (builder.H - titleHeight) / 2;
  const radius = Math.max(18, Math.min(builder.W, builder.H - titleHeight) / 2 - 12);
  const parentTotal = chart.series.reduce(
    (sum, series) => sum + series.values.reduce((inner, value) => inner + Math.max(0, value), 0),
    0,
  );
  if (!(parentTotal > 0)) return;
  let angle = -Math.PI / 2;
  chart.series.forEach((series, parentIndex) => {
    const parentValue = series.values.reduce((sum, value) => sum + Math.max(0, value), 0);
    const parentSweep = (parentValue / parentTotal) * Math.PI * 2;
    if (parentSweep <= EPS) return;
    const parentStart = angle;
    const parentEnd = angle + parentSweep;
    const parentColor = categoricalColor(palette, parentIndex * 2);
    const parentFill = solid(parentColor);
    builder.path("parent", annularSector(cx, cy, radius * 0.38, radius * 0.66, parentStart + 0.004, parentEnd - 0.004), parentFill);
    if (parentSweep > 0.3) {
      const mid = (parentStart + parentEnd) / 2;
      const lx = cx + radius * 0.52 * Math.cos(mid);
      const ly = cy + radius * 0.52 * Math.sin(mid);
      const box = localFrame(lx - radius * 0.14, ly - 10, radius * 0.28, 20);
      builder.label("parent-label", series.name, box, Math.min(chart.style.labelSize, 12), readableOn(parentColor, chart.style.labelColor));
    }
    let childAngle = parentStart;
    chart.categories.forEach((category, childIndex) => {
      const value = Math.max(0, series.values[childIndex] ?? 0);
      const sweep = parentValue > 0 ? (value / parentValue) * parentSweep : 0;
      if (sweep <= EPS) {
        childAngle += sweep;
        return;
      }
      const childColor = categoricalColor(palette, childIndex);
      const childStart = childAngle;
      const childEnd = childStart + sweep;
      builder.path("child", annularSector(cx, cy, radius * 0.68, radius * 0.94, childStart + 0.003, childEnd - 0.003), solid(childColor));
      if (sweep > 0.28) {
        const mid = (childStart + childEnd) / 2;
        const lx = cx + radius * 0.81 * Math.cos(mid);
        const ly = cy + radius * 0.81 * Math.sin(mid);
        builder.label(
          "child-label",
          category,
          localFrame(lx - 26, ly - 9, 52, 18),
          Math.min(chart.style.labelSize, 11),
          readableOn(childColor, chart.style.labelColor),
        );
      }
      childAngle = childEnd;
    });
    angle = parentEnd;
  });
  builder.label("center", chart.series.map((series) => series.name).join(" · "), localFrame(cx - radius * 0.3, cy - 10, radius * 0.6, 20), Math.min(chart.style.labelSize, 11), chart.style.labelColor);
}

/* ---------------------------------- sankey -------------------------------- */

interface SankeyLayoutNode {
  name: string;
  level: number;
  total: number;
  x: number;
  y: number;
  width: number;
  height: number;
  index: number;
}

function sankeyLevels(nodes: string[], flows: ResolvedChartSpec["flows"]): Map<string, number> {
  const level = new Map<string, number>(nodes.map((name) => [name, 0]));
  const outgoing = new Map<string, string[]>();
  const indegree = new Map<string, number>(nodes.map((name) => [name, 0]));
  for (const flow of flows ?? []) {
    if (!level.has(flow.from) || !level.has(flow.to) || flow.from === flow.to) continue;
    outgoing.set(flow.from, [...(outgoing.get(flow.from) ?? []), flow.to]);
    indegree.set(flow.to, (indegree.get(flow.to) ?? 0) + 1);
  }
  const queue = nodes.filter((name) => (indegree.get(name) ?? 0) === 0);
  const visited = new Set<string>();
  while (queue.length > 0) {
    const name = queue.shift()!;
    visited.add(name);
    for (const next of outgoing.get(name) ?? []) {
      level.set(next, Math.max(level.get(next) ?? 0, (level.get(name) ?? 0) + 1));
      const remaining = (indegree.get(next) ?? 1) - 1;
      indegree.set(next, remaining);
      if (remaining === 0) queue.push(next);
    }
  }
  for (const flow of flows ?? []) {
    if (!visited.has(flow.from) || !visited.has(flow.to) || flow.from === flow.to) continue;
    level.set(flow.to, Math.max(level.get(flow.to) ?? 0, (level.get(flow.from) ?? 0) + 1));
  }
  return level;
}

function buildSankey(builder: SchematicBuilder): void {
  const chart = builder.chart;
  const palette = chart.schematicPalette?.categorical ?? [];
  const titleHeight = builder.title();
  const names = chart.categories;
  const flows = (chart.flows ?? []).filter((flow) => names.includes(flow.from) && names.includes(flow.to) && flow.value > 0);
  if (flows.length === 0) return;
  const level = sankeyLevels(names, flows);
  const maxLevel = Math.max(...names.map((name) => level.get(name) ?? 0), 1);
  const nodeWidth = 16;
  const box = localFrame(12, titleHeight + 8, builder.W - 24, builder.H - titleHeight - 20);
  const incoming = new Map<string, number>();
  const outgoing = new Map<string, number>();
  for (const flow of flows) {
    outgoing.set(flow.from, (outgoing.get(flow.from) ?? 0) + flow.value);
    incoming.set(flow.to, (incoming.get(flow.to) ?? 0) + flow.value);
  }
  const nodes: SankeyLayoutNode[] = names.map((name, index) => ({
    name,
    level: level.get(name) ?? 0,
    total: Math.max(incoming.get(name) ?? 0, outgoing.get(name) ?? 0, 1),
    x: 0,
    y: 0,
    width: nodeWidth,
    height: 1,
    index,
  }));
  const groupByLevel = new Map<number, SankeyLayoutNode[]>();
  for (const node of nodes) groupByLevel.set(node.level, [...(groupByLevel.get(node.level) ?? []), node]);
  const groups = [...groupByLevel.entries()].sort((a, b) => a[0] - b[0]).map(([, group]) => group);
  const maxNodesInColumn = Math.max(1, ...groups.map((group) => group.length));
  const maxColumnTotal = Math.max(1, ...groups.map((group) => group.reduce((sum, node) => sum + node.total, 0)));
  const gap = Math.max(4, Math.min(18, box.height * 0.03));
  const scale = Math.max(0.0001, (box.height - gap * (maxNodesInColumn - 1)) / maxColumnTotal);
  const columnGap = box.width / Math.max(1, maxLevel + 1);
  let nodeY = new Map<string, number>();
  for (const [column, group] of groups.entries()) {
    const total = group.reduce((sum, node) => sum + node.total, 0);
    const totalHeight = total * scale + gap * Math.max(0, group.length - 1);
    let y = box.y + Math.max(0, (box.height - totalHeight) / 2);
    for (const node of group) {
      node.x = box.x + column * columnGap + nodeWidth / 2;
      node.height = Math.max(3, node.total * scale);
      node.y = y;
      nodeY.set(node.name, y);
      y += node.height + gap;
    }
  }
  const incomingOffset = new Map<string, number>();
  const outgoingOffset = new Map<string, number>();
  const nodeByName = new Map(nodes.map((node) => [node.name, node]));
  for (const flow of flows) {
    const from = nodeByName.get(flow.from);
    const to = nodeByName.get(flow.to);
    if (!from || !to) continue;
    const fromY = from.y + (outgoingOffset.get(from.name) ?? 0);
    const toY = to.y + (incomingOffset.get(to.name) ?? 0);
    const fromScale = from.height / Math.max(1, outgoing.get(from.name) ?? 1);
    const toScale = to.height / Math.max(1, incoming.get(to.name) ?? 1);
    const h1 = Math.max(1, flow.value * fromScale);
    const h2 = Math.max(1, flow.value * toScale);
    outgoingOffset.set(from.name, (outgoingOffset.get(from.name) ?? 0) + h1);
    incomingOffset.set(to.name, (incomingOffset.get(to.name) ?? 0) + h2);
    const x1 = from.x + nodeWidth / 2;
    const x2 = to.x - nodeWidth / 2;
    const dx = Math.max(16, Math.abs(x2 - x1) * 0.45);
    const commands: PathCommand[] = [
      { type: "M", x: x1, y: fromY },
      { type: "C", c1x: x1 + dx, c1y: fromY, c2x: x2 - dx, c2y: toY, x: x2, y: toY },
      { type: "L", x: x2, y: toY + h2 },
      { type: "C", c1x: x2 - dx, c1y: toY + h2, c2x: x1 + dx, c2y: fromY + h1, x: x1, y: fromY + h1 },
      { type: "Z" },
    ];
    builder.path("flow", commands, solid(flow.color, 0.42));
  }
  for (const node of nodes) {
    const color = categoricalColor(palette, node.index);
    builder.rect("node", localFrame(node.x - nodeWidth / 2, node.y, nodeWidth, node.height), solid(color));
    const last = node.level === maxLevel;
    const labelWidth = Math.max(54, Math.min(150, columnGap * 0.8));
    const labelX = last ? node.x - nodeWidth / 2 - labelWidth - 4 : node.x + nodeWidth / 2 + 4;
    builder.label(
      "node-label",
      node.name,
      localFrame(labelX, node.y + node.height / 2 - 10, labelWidth, 20),
      chart.style.axisSize,
      chart.style.labelColor,
      last ? "end" : "start",
    );
  }
}

/* ---------------------------------- entry --------------------------------- */

export function buildSchematicChart(chart: ResolvedChartSpec, base: SchematicBase, ctx: TextLayoutContext): SceneGroupNode {
  const builder = new SchematicBuilder(chart, base.frame, ctx, base.id);
  if (chart.type === "heatmap") buildHeatmap(builder);
  else if (chart.type === "treemap") buildTreemap(builder);
  else if (chart.type === "sunburst") buildSunburst(builder);
  else if (chart.type === "sankey") buildSankey(builder);
  return {
    kind: "group",
    id: base.id,
    ...(base.name ? { name: base.name } : {}),
    ...(base.tags ? { tags: [...base.tags] } : {}),
    ...(base.locked !== undefined ? { locked: base.locked } : {}),
    layer: base.layer,
    opacity: base.opacity,
    frame: { ...base.frame },
    tags: [...(base.tags ?? []), "chart:schematic", `chart:${chart.type}`],
    children: builder.children,
  };
}

/** compiler 内部调用：把图表节点元信息转换成示意图组基础字段。 */
export function schematicBaseFromNode(node: ChartNodeDef & { frame: Rect }, chart: ResolvedChartSpec): SchematicBase {
  return {
    id: node.id ?? "chart",
    frame: { ...node.frame },
    ...(node.name ? { name: node.name } : {}),
    ...(node.tags ? { tags: [...node.tags] } : {}),
    ...(node.locked !== undefined ? { locked: node.locked } : {}),
    layer: node.layer ?? "content",
    opacity: node.opacity ?? 1,
  };
}
