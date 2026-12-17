import type { ResolvedChartExSpec, ResolvedHierarchyNode } from "@faslide/core";
import { SVG_NS, setAttrs, rgbaCss } from "./paint";

type Attrs = Record<string, string | number | null | undefined>;
function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Attrs = {}, text?: string): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG_NS, tag) as SVGElementTagNameMap[K];
  setAttrs(el, attrs);
  if (text !== undefined) el.textContent = text;
  return el;
}

function polar(cx: number, cy: number, r: number, angle: number): [number, number] {
  return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];
}

function ringSector(cx: number, cy: number, inner: number, outer: number, start: number, end: number): string {
  const sweep = end - start;
  if (sweep >= Math.PI * 2 - 1e-6) {
    const mid = start + Math.PI;
    return [
      `M ${cx + outer * Math.cos(start)} ${cy + outer * Math.sin(start)}`,
      `A ${outer} ${outer} 0 1 1 ${cx + outer * Math.cos(mid)} ${cy + outer * Math.sin(mid)}`,
      `A ${outer} ${outer} 0 1 1 ${cx + outer * Math.cos(start)} ${cy + outer * Math.sin(start)}`,
      `M ${cx + inner * Math.cos(start)} ${cy + inner * Math.sin(start)}`,
      `A ${inner} ${inner} 0 1 0 ${cx + inner * Math.cos(mid)} ${cy + inner * Math.sin(mid)}`,
      `A ${inner} ${inner} 0 1 0 ${cx + inner * Math.cos(start)} ${cy + inner * Math.sin(start)} Z`,
    ].join(" ");
  }
  const large = sweep > Math.PI ? 1 : 0;
  const [ox1, oy1] = polar(cx, cy, outer, start);
  const [ox2, oy2] = polar(cx, cy, outer, end);
  const [ix2, iy2] = polar(cx, cy, inner, end);
  const [ix1, iy1] = polar(cx, cy, inner, start);
  return `M ${ox1} ${oy1} A ${outer} ${outer} 0 ${large} 1 ${ox2} ${oy2} L ${ix2} ${iy2} A ${inner} ${inner} 0 ${large} 0 ${ix1} ${iy1} Z`;
}

function textColor(background: string): string {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(background);
  if (!m) return "#17272b";
  const [r, g, b] = [parseInt(m[1]!, 16), parseInt(m[2]!, 16), parseInt(m[3]!, 16)].map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const lum = 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  return lum < 0.38 ? "#ffffff" : "#111827";
}

/** Read-only SVG approximation of native ChartEx treemap/sunburst (PowerPoint owns final layout). */
export function renderChartExSvg(chart: ResolvedChartExSpec, width: number, height: number): SVGSVGElement {
  const root = svg("svg", {
    xmlns: SVG_NS, width, height, viewBox: `0 0 ${width} ${height}`, class: "sf-chart-svg",
    role: "img", "aria-label": `${chart.type}: ${chart.title ?? chart.name}`,
  });
  const style = chart.style;
  let top = 10;
  if (chart.title) {
    root.appendChild(svg("text", { x: width / 2, y: top + style.titleSize, "text-anchor": "middle", "font-family": style.fontFamily, "font-size": style.titleSize, "font-weight": 600, fill: style.titleColor }, chart.title));
    top += style.titleSize * 1.55 + 4;
  }
  const bottomLegend = chart.showLegend && chart.legendPosition === "bottom" ? style.legendSize + 16 : 0;
  const plot = { x: 12, y: top + 4, width: Math.max(10, width - 24), height: Math.max(10, height - top - 14 - bottomLegend) };

  if (chart.type === "treemap") {
    const total = chart.rows.reduce((sum, row) => sum + row.value, 0) || 1;
    let x = plot.x;
    chart.rows.forEach((row) => {
      const w = Math.max(1, (row.value / total) * plot.width);
      const node = svg("g");
      node.appendChild(svg("rect", { x, y: plot.y, width: w, height: plot.height, fill: rgbaCss(row.color), stroke: "#ffffff", "stroke-width": 1.5 }));
      if (chart.showDataLabels && w > 26) {
        const label = chart.labelContent === "value" ? String(row.value) : row.path[row.path.length - 1] ?? "";
        node.appendChild(svg("text", {
          x: x + w / 2, y: plot.y + plot.height / 2, "text-anchor": "middle", "dominant-baseline": "middle",
          "font-family": style.fontFamily, "font-size": Math.min(style.labelSize, Math.max(8, Math.min(w * 0.22, plot.height * 0.3))),
          fill: textColor(row.color),
        }, label));
      }
      root.appendChild(node);
      x += w;
    });
  } else {
    const cx = plot.x + plot.width / 2;
    const cy = plot.y + plot.height / 2;
    const radius = Math.max(12, Math.min(plot.width, plot.height) / 2 - 4);
    const inner = radius * 0.22;
    const ring = (radius - inner) / Math.max(1, chart.depth);
    const total = chart.roots.reduce((sum, r) => sum + r.value, 0) || 1;
    const draw = (node: ResolvedHierarchyNode, start: number, end: number): void => {
      const r0 = inner + node.level * ring + 1;
      const r1 = inner + (node.level + 1) * ring - 1;
      root.appendChild(svg("path", { d: ringSector(cx, cy, r0, Math.max(r0 + 0.5, r1), start, end), fill: rgbaCss(node.color), stroke: "#ffffff", "stroke-width": 1 }));
      if (chart.showDataLabels && end - start > 0.32) {
        const mid = (start + end) / 2;
        const rMid = (r0 + r1) / 2;
        const label = chart.labelContent === "value" ? String(node.value) : node.name;
        root.appendChild(svg("text", {
          x: cx + rMid * Math.cos(mid), y: cy + rMid * Math.sin(mid), "text-anchor": "middle", "dominant-baseline": "middle",
          "font-family": style.fontFamily, "font-size": Math.min(style.labelSize, Math.max(8, ring * 0.42)), fill: textColor(node.color),
        }, label));
      }
      if (node.children?.length && node.level + 1 < chart.depth) {
        const childTotal = node.children.reduce((sum, c) => sum + c.value, 0) || 1;
        let angle = start;
        for (const child of node.children) {
          const span = ((end - start) * child.value) / childTotal;
          draw(child, angle, angle + span);
          angle += span;
        }
      }
    };
    let angle = -Math.PI / 2;
    for (const r of chart.roots) {
      const span = (r.value / total) * Math.PI * 2;
      draw(r, angle, angle + span);
      angle += span;
    }
    root.appendChild(svg("circle", { cx, cy, r: inner - 1, fill: "none" }));
  }

  if (chart.showLegend) {
    const names = chart.roots.map((r) => r.name);
    const y = chart.legendPosition === "top" ? top + 2 : height - 10;
    const startX = Math.max(12, (width - names.length * 90) / 2);
    names.forEach((name, index) => {
      const x = startX + index * 90;
      root.appendChild(svg("rect", { x, y: y - style.legendSize, width: 9, height: 9, rx: 2, fill: rgbaCss(chart.roots[index]!.color) }));
      root.appendChild(svg("text", { x: x + 13, y, "font-family": style.fontFamily, "font-size": style.legendSize, fill: style.labelColor }, name));
    });
  }
  return root;
}
