import { Slide, text, roundRect, path, line, connector } from "@faslide/sdk";
import theme, { palette } from "../theme";

const polyline = [
  { type: "M" as const, x: 20, y: 120 },
  { type: "L" as const, x: 90, y: 20 },
  { type: "L" as const, x: 160, y: 120 },
];
const trianglePath = [
  { type: "M" as const, x: 0, y: 0 },
  { type: "L" as const, x: 100, y: 0 },
  { type: "L" as const, x: 50, y: 100 },
  { type: "Z" as const },
];

export function shapeSlides(): Slide[] {
  return [Slide({
    id: "strokes-paths",
    background: palette.background,
    children: [
      text({ id: "s1-title", frame: [60, 36, 1000, 64], text: "描边 · 路径 · 箭头 · 连接线", style: theme.textStyles.title }),
      text({ id: "s1-sub", frame: [60, 104, 1160, 30], text: "linecap / linejoin / 预设与自定义虚线 / 箭头 / viewBox 缩放路径 / 绑定连接线", style: theme.textStyles.subtitle }),

      // 线帽
      text({ id: "s1-cap1-l", frame: [80, 144, 400, 18], text: "linecap: round · width 12", style: theme.textStyles.label }),
      line({ id: "s1-cap-round", from: [80, 178], to: [600, 178], style: { stroke: { color: palette.text, width: 12, linecap: "round" } } }),
      text({ id: "s1-cap2-l", frame: [80, 204, 400, 18], text: "linecap: square · width 12", style: theme.textStyles.label }),
      line({ id: "s1-cap-square", from: [80, 238], to: [600, 238], style: { stroke: { color: palette.text, width: 12, linecap: "square" } } }),
      text({ id: "s1-cap3-l", frame: [80, 264, 400, 18], text: "linecap: butt · width 12", style: theme.textStyles.label }),
      line({ id: "s1-cap-butt", from: [80, 298], to: [600, 298], style: { stroke: { color: palette.text, width: 12, linecap: "butt" } } }),

      // 虚线
      text({ id: "s1-dash1-l", frame: [80, 324, 400, 18], text: "dasharray: lgDash · width 4", style: theme.textStyles.label }),
      line({ id: "s1-dash-lg", from: [80, 356], to: [600, 356], style: { stroke: { color: palette.text, width: 4, dasharray: "lgDash" } } }),
      text({ id: "s1-dash2-l", frame: [80, 382, 400, 18], text: "dasharray: 16 8 · width 4", style: theme.textStyles.label }),
      line({ id: "s1-dash-16-8", from: [80, 414], to: [600, 414], style: { stroke: { color: palette.text, width: 4, dasharray: "16 8" } } }),
      text({ id: "s1-dash3-l", frame: [80, 440, 400, 18], text: "dasharray: 4 6 · width 4", style: theme.textStyles.label }),
      line({ id: "s1-dash-4-6", from: [80, 472], to: [600, 472], style: { stroke: { color: palette.text, width: 4, dasharray: "4 6" } } }),
      text({ id: "s1-dash4-l", frame: [80, 498, 400, 18], text: "dasharray: sysDot · width 4", style: theme.textStyles.label }),
      line({ id: "s1-dash-sysdot", from: [80, 530], to: [600, 530], style: { stroke: { color: palette.text, width: 4, dasharray: "sysDot" } } }),

      // 箭头
      text({ id: "s1-arrow-l", frame: [80, 556, 560, 18], text: "endArrow: triangle / diamond / stealth / oval", style: theme.textStyles.label }),
      line({ id: "s1-arrow-triangle", from: [80, 592], to: [300, 592], endArrow: "triangle", style: { stroke: { color: palette.text, width: 4 } } }),
      line({ id: "s1-arrow-diamond", from: [330, 592], to: [550, 592], endArrow: "diamond", style: { stroke: { color: palette.text, width: 6 } } }),
      line({ id: "s1-arrow-stealth", from: [80, 640], to: [300, 640], endArrow: "stealth", style: { stroke: { color: palette.text, width: 4 } } }),
      line({ id: "s1-arrow-oval", from: [330, 640], to: [550, 640], endArrow: "oval", style: { stroke: { color: palette.text, width: 4 } } }),

      // 拐角连接
      text({ id: "s1-join-l", frame: [660, 144, 540, 18], text: "linejoin: miter / round / bevel · width 12", style: theme.textStyles.label }),
      path({ id: "s1-join-miter", frame: [660, 176, 170, 140], viewBox: { width: 180, height: 140 }, commands: polyline, style: { fill: "none", stroke: { color: palette.text, width: 12, linejoin: "miter", linecap: "butt" } } }),
      path({ id: "s1-join-round", frame: [850, 176, 170, 140], viewBox: { width: 180, height: 140 }, commands: polyline, style: { fill: "none", stroke: { color: palette.text, width: 12, linejoin: "round", linecap: "round" } } }),
      path({ id: "s1-join-bevel", frame: [1040, 176, 170, 140], viewBox: { width: 180, height: 140 }, commands: polyline, style: { fill: "none", stroke: { color: palette.text, width: 12, linejoin: "bevel", linecap: "round" } } }),

      // 路径缩放：viewBox 100 → frame 120 / 180，描边应保持 4px
      text({ id: "s1-scale-l", frame: [660, 336, 540, 18], text: "viewBox 100×100 → 120 / 180（描边恒为 4px）", style: theme.textStyles.label }),
      path({ id: "s1-scale-small", frame: [680, 370, 120, 120], viewBox: { width: 100, height: 100 }, commands: trianglePath, style: { fill: "#FFFFFF", stroke: { color: palette.text, width: 4 } } }),
      path({ id: "s1-scale-large", frame: [840, 370, 180, 180], viewBox: { width: 100, height: 100 }, commands: trianglePath, style: { fill: "#FFFFFF", stroke: { color: palette.text, width: 4 } } }),
      path({ id: "s1-scale-nonuniform", frame: [1060, 390, 240, 120], viewBox: { width: 100, height: 100 }, commands: trianglePath, style: { fill: "#FFFFFF", stroke: { color: palette.text, width: 4 } } }),

      // 绑定连接线
      roundRect({ id: "s1-box-a", frame: [660, 600, 150, 80], style: { fill: "#FFFFFF", stroke: { color: palette.border, width: 1 }, borderRadius: 12 }, textFrame: { text: "A", style: theme.textStyles.body18, padding: 0, textAlign: "center", verticalAnchor: "middle" } }),
      roundRect({ id: "s1-box-b", frame: [900, 600, 150, 80], style: { fill: "#FFFFFF", stroke: { color: palette.border, width: 1 }, borderRadius: 12 }, textFrame: { text: "B", style: theme.textStyles.body18, padding: 0, textAlign: "center", verticalAnchor: "middle" } }),
      roundRect({ id: "s1-box-c", frame: [1110, 600, 120, 80], style: { fill: "#FFFFFF", stroke: { color: palette.border, width: 1 }, borderRadius: 12 }, textFrame: { text: "C", style: theme.textStyles.body18, padding: 0, textAlign: "center", verticalAnchor: "middle" } }),
      connector({ id: "s1-conn-elbow", from: { node: "s1-box-a", side: "right" }, to: { node: "s1-box-b", side: "left" }, routing: "elbow", endArrow: "triangle", style: { stroke: { color: palette.primary, width: 3 } } }),
      connector({ id: "s1-conn-curved", from: { node: "s1-box-b", side: "right" }, to: { node: "s1-box-c", side: "left" }, routing: "curved", endArrow: "stealth", style: { stroke: { color: palette.accent, width: 3 } } }),
    ],
  })];
}
