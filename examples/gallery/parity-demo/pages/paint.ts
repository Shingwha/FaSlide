import { Slide, text, rect, roundRect, ellipse, presetShape, group } from "@faslide/sdk";
import theme, { palette } from "../theme";

const redBlue = [
  { position: 0, color: palette.red },
  { position: 1, color: palette.blue },
] as const;
const yellowBlack = [
  { position: 0, color: palette.yellow },
  { position: 1, color: "#111111" },
] as const;

export function paintSlides(): Slide[] {
  const slide5 = Slide({
    id: "gradients-presets",
    background: palette.background,
    children: [
      text({ id: "p1-title", frame: [60, 36, 1000, 64], text: "渐变 · 预设明暗 · 阴影", style: theme.textStyles.title }),
      text({ id: "p1-sub", frame: [60, 104, 1160, 30], text: "DrawingML 渐变角度与 linear-RGB 采样；预设形状 lumMod 明暗；阴影模糊", style: theme.textStyles.subtitle }),

      // 线性渐变 4 个角度
      ...[0, 45, 90, 135].flatMap((angle, i) => {
        const x = 60 + i * 300;
        return [
          text({ id: `p1-lin-${i}-l`, frame: [x, 146, 280, 18], text: `linearGradient ${angle}°`, style: theme.textStyles.label }),
          rect({ id: `p1-lin-${i}`, frame: [x, 170, 280, 84], style: { fill: { kind: "linearGradient", angle, stops: redBlue } } }),
        ];
      }),
      // 宽扁盒子 45°（宽高比拉伸测试）+ 椭圆渐变
      text({ id: "p1-wide-l", frame: [60, 264, 500, 18], text: "500×80 · 45°（宽高比）", style: theme.textStyles.label }),
      rect({ id: "p1-wide", frame: [60, 288, 500, 80], style: { fill: { kind: "linearGradient", angle: 45, stops: redBlue } } }),
      text({ id: "p1-ellipse-l", frame: [600, 264, 300, 18], text: "ellipse · 45°", style: theme.textStyles.label }),
      ellipse({ id: "p1-ellipse", frame: [600, 288, 200, 100], style: { fill: { kind: "linearGradient", angle: 45, stops: redBlue } } }),
      text({ id: "p1-cube-grad-l", frame: [850, 264, 320, 18], text: "cube · 135° 渐变", style: theme.textStyles.label }),
      presetShape({ id: "p1-cube-grad", name: "cube", frame: [850, 288, 150, 100], style: { fill: { kind: "linearGradient", angle: 135, stops: redBlue } } }),

      // 径向渐变
      text({ id: "p1-rad1-l", frame: [60, 392, 280, 18], text: "radialGradient 默认中心", style: theme.textStyles.label }),
      rect({ id: "p1-rad1", frame: [60, 416, 280, 140], style: { fill: { kind: "radialGradient", stops: yellowBlack } } }),
      text({ id: "p1-rad2-l", frame: [370, 392, 280, 18], text: "radialGradient focus(0.2, 0.3)（近似）", style: theme.textStyles.label }),
      rect({ id: "p1-rad2", frame: [370, 416, 280, 140], style: { fill: { kind: "radialGradient", focus: { x: 0.2, y: 0.3 }, stops: yellowBlack } } }),

      // 预设明暗
      text({ id: "p1-preset-l", frame: [690, 392, 530, 18], text: "预设形状 shade（lighten/darken lumMod）", style: theme.textStyles.label }),
      presetShape({ id: "p1-cube", name: "cube", frame: [690, 416, 130, 100], style: { fill: palette.red } }),
      presetShape({ id: "p1-can", name: "can", frame: [840, 416, 110, 110], style: { fill: palette.red } }),
      presetShape({ id: "p1-bevel", name: "bevel", frame: [970, 416, 130, 100], style: { fill: palette.red } }),
      presetShape({ id: "p1-folded", name: "foldedCorner", frame: [1120, 416, 100, 100], style: { fill: palette.red } }),

      // 阴影 / 发光 / 图案
      text({ id: "p1-shadow1-l", frame: [60, 580, 300, 18], text: "shadow blur 24 · offset 8,8 · 0.6", style: theme.textStyles.label }),
      rect({ id: "p1-shadow1", frame: [60, 604, 220, 76], style: { fill: palette.blue, boxShadow: { color: "#000000", blur: 24, offsetX: 8, offsetY: 8, opacity: 0.6 } } }),
      text({ id: "p1-shadow2-l", frame: [310, 580, 260, 18], text: "shadow blur 4 · offset 2,2 · 0.8", style: theme.textStyles.label }),
      rect({ id: "p1-shadow2", frame: [310, 604, 200, 76], style: { fill: palette.blue, boxShadow: { color: "#000000", blur: 4, offsetX: 2, offsetY: 2, opacity: 0.8 } } }),
      text({ id: "p1-shadow3-l", frame: [540, 580, 260, 18], text: "cube + shadow", style: theme.textStyles.label }),
      presetShape({ id: "p1-shadow3", name: "cube", frame: [540, 596, 140, 90], style: { fill: palette.red, boxShadow: { color: "#000000", blur: 20, offsetX: 6, offsetY: 6, opacity: 0.5 } } }),
      text({ id: "p1-glow-l", frame: [720, 580, 240, 18], text: "glow radius 18（近似）", style: theme.textStyles.label }),
      rect({ id: "p1-glow", frame: [720, 604, 160, 76], style: { fill: palette.text, glow: { color: palette.yellow, radius: 18, opacity: 0.9 } } }),
      text({ id: "p1-pattern-l", frame: [920, 580, 280, 18], text: "pattern pct20（近似）", style: theme.textStyles.label }),
      rect({ id: "p1-pattern", frame: [920, 604, 160, 76], style: { fill: { kind: "pattern", pattern: "pct20", foreground: palette.blue, background: "#FFFFFF" } } }),
    ],
  });

  const slide6 = Slide({
    id: "opacity-groups",
    background: palette.background,
    children: [
      text({ id: "p2-title", frame: [60, 36, 1000, 64], text: "透明度与组合", style: theme.textStyles.title }),
      text({ id: "p2-sub", frame: [60, 104, 1160, 30], text: "节点透明度按 paint 应用；组透明度下放到子节点（与 PowerPoint 的逐子元素淡出一致）", style: theme.textStyles.subtitle }),

      text({ id: "p2-shape-l", frame: [60, 146, 340, 18], text: "shape opacity 0.5（含文字）", style: theme.textStyles.label }),
      rect({ id: "p2-shape-opacity", frame: [60, 170, 240, 150], style: { fill: palette.primary }, opacity: 0.5, textFrame: { text: "形状 50%", style: { base: theme.textStyles.body, color: "#FFFFFF", fontWeight: "bold" }, padding: 0, textAlign: "center", verticalAnchor: "middle" } }),
      text({ id: "p2-stroke-l", frame: [340, 146, 240, 18], text: "shape opacity 0.6 + 粗描边", style: theme.textStyles.label }),
      rect({ id: "p2-stroke-opacity", frame: [340, 170, 240, 150], opacity: 0.6, style: { fill: palette.accent, stroke: { color: palette.primary, width: 10 } } }),

      text({ id: "p2-group-l", frame: [640, 146, 340, 18], text: "group opacity 0.5（重叠处只混合一次）", style: theme.textStyles.label }),
      rect({ id: "p2-group-bg", frame: [640, 170, 320, 220], style: { fill: "#FFFFFF", stroke: { color: palette.border, width: 1 } } }),
      group({
        id: "p2-group",
        frame: [670, 190, 260, 180],
        opacity: 0.5,
        children: [
          rect({ id: "p2-group-a", frame: [0, 0, 150, 140], style: { fill: palette.red } }),
          rect({ id: "p2-group-b", frame: [80, 50, 150, 130], style: { fill: palette.blue } }),
        ],
      }),

      text({ id: "p2-nested-l", frame: [1000, 146, 220, 18], text: "嵌套组 0.8 × 0.5", style: theme.textStyles.label }),
      rect({ id: "p2-nested-bg", frame: [1000, 170, 220, 220], style: { fill: "#FFFFFF", stroke: { color: palette.border, width: 1 } } }),
      group({
        id: "p2-outer",
        frame: [1020, 190, 180, 180],
        opacity: 0.8,
        children: [
          rect({ id: "p2-outer-rect", frame: [0, 0, 180, 90], style: { fill: palette.green } }),
          group({
            id: "p2-inner",
            frame: [30, 70, 120, 90],
            opacity: 0.5,
            children: [rect({ id: "p2-inner-rect", frame: [0, 0, 120, 90], style: { fill: palette.yellow } })],
          }),
        ],
      }),

      // 形状 opacity 下放到 fill/stroke/text 的对照
      text({ id: "p2-mix-l", frame: [60, 360, 560, 18], text: "fill 0.5 + 文字 1.0（fill 自带 opacity）", style: theme.textStyles.label }),
      rect({ id: "p2-fill-opacity", frame: [60, 384, 260, 130], style: { fill: { color: palette.primary, opacity: 0.5 }, stroke: { color: palette.border, width: 1 } }, textFrame: { text: "填充半透明", style: theme.textStyles.body, padding: 0, textAlign: "center", verticalAnchor: "middle" } }),
      roundRect({ id: "p2-stroke-dash", frame: [360, 384, 260, 130], style: { fill: "#FFFFFF", stroke: { color: palette.accent, width: 4, dasharray: "10 6", linecap: "round", linejoin: "round" }, borderRadius: 20 }, textFrame: { text: "圆角 + 圆头虚线", style: theme.textStyles.body, padding: 0, textAlign: "center", verticalAnchor: "middle" } }),
    ],
  });

  return [slide5, slide6];
}
