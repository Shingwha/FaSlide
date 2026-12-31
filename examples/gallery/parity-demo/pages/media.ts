import { Slide, text, rect, roundRect, picture, chart, paragraph } from "@faslide/sdk";
import theme, { palette } from "../theme";

export function mediaSlides(): Slide[] {
  const slide9 = Slide({
    id: "chartex-gradient-bg",
    background: {
      kind: "linearGradient",
      angle: 135,
      stops: [
        { position: 0, color: palette.soft },
        { position: 1, color: "#FFFFFF" },
      ],
    },
    children: [
      text({ id: "m1-title", frame: [60, 36, 1000, 64], text: "ChartEx · 背景渐变", style: theme.textStyles.title }),
      text({ id: "m1-sub", frame: [60, 104, 1160, 30], text: "页面背景 linearGradient 135°；treemap / sunburst 为原生 ChartEx（预览近似）", style: theme.textStyles.subtitle }),

      chart({
        id: "m1-treemap",
        frame: [60, 150, 420, 300],
        type: "treemap",
        name: "预算",
        title: "预算 Treemap",
        nodes: [{
          name: "总预算",
          children: [
            { name: "研发", value: 40 },
            { name: "市场", value: 25 },
            { name: "设计", value: 18 },
            { name: "运营", value: 9 },
          ],
        }],
        style: theme.chartStyles.demo,
        showLegend: true,
      }),
      chart({
        id: "m1-sunburst",
        frame: [500, 150, 380, 300],
        type: "sunburst",
        name: "组织",
        title: "组织 Sunburst",
        nodes: [{
          name: "公司",
          children: [
            { name: "技术", children: [{ name: "前端", value: 10 }, { name: "后端", value: 8 }] },
            { name: "设计", value: 6 },
          ],
        }],
        style: theme.chartStyles.demo,
        showLegend: true,
      }),
      roundRect({
        id: "m1-note",
        frame: [910, 160, 310, 270],
        style: { fill: "#FFFFFF", stroke: { color: palette.border, width: 1 }, borderRadius: 16 },
        textFrame: {
          text: [
            "本页背景为线性渐变（网页 CSS 采样 vs PPT p:bg）",
            "ChartEx 布局为 PowerPoint 私有算法，预览按近似登记，导出时会提示 PREVIEW_APPROXIMATION",
            "其余元素（圆角矩形文字、边框）应与 PPT 一致",
          ],
          style: { base: theme.textStyles.body18, fontSize: 16, lineHeight: 1.6 },
          padding: 18,
          verticalAnchor: "top",
        },
      }),
    ],
  });

  const slide10 = Slide({
    id: "pictures-background",
    background: { image: "assets/orbit.png", objectFit: "contain" },
    children: [
      roundRect({
        id: "m2-card",
        frame: [60, 70, 400, 540],
        style: { fill: { color: "#FFFFFF", opacity: 0.94 }, stroke: { color: palette.border, width: 1 }, borderRadius: 20 },
        textFrame: {
          text: [
            "背景图片 contain",
            "背景图片（960×720）以 contain 方式居中显示：网页与 PPT 共用 compiler 解析后的 frame/crop。",
            "右侧四张图片分别测试：cover 原图、圆角蒙版 + 边框 + 阴影、椭圆蒙版、heart 预设蒙版。",
            "图片蒙版与边框在 PPT 里是原生 prstGeom。",
          ],
          style: { base: theme.textStyles.body, fontSize: 17, lineHeight: 1.7 },
          padding: 22,
          verticalAnchor: "top",
        },
      }),

      text({ id: "m2-plain-l", frame: [520, 66, 300, 18], text: "picture cover（原图）", style: theme.textStyles.label }),
      picture({ id: "m2-plain", src: "assets/orbit.png", frame: [520, 92, 300, 220], objectFit: "cover", alt: "orbit" }),
      text({ id: "m2-round-l", frame: [860, 66, 300, 18], text: "clip roundRect + 边框 + 阴影", style: theme.textStyles.label }),
      picture({
        id: "m2-round",
        src: "assets/orbit.png",
        frame: [860, 92, 300, 220],
        objectFit: "cover",
        alt: "orbit round",
        style: {
          clip: { kind: "roundRect", radius: 28 },
          stroke: { color: palette.accent, width: 3 },
          boxShadow: { color: "#000000", blur: 18, offsetX: 6, offsetY: 6, opacity: 0.45 },
        },
      }),
      text({ id: "m2-ellipse-l", frame: [520, 336, 300, 18], text: "clip ellipse + 边框", style: theme.textStyles.label }),
      picture({
        id: "m2-ellipse",
        src: "assets/orbit.png",
        frame: [520, 362, 300, 240],
        objectFit: "cover",
        alt: "orbit ellipse",
        style: { clip: { kind: "ellipse" }, stroke: { color: palette.primary, width: 3 } },
      }),
      text({ id: "m2-heart-l", frame: [860, 336, 300, 18], text: "clip preset heart", style: theme.textStyles.label }),
      picture({
        id: "m2-heart",
        src: "assets/orbit.png",
        frame: [860, 362, 300, 240],
        objectFit: "cover",
        alt: "orbit heart",
        style: { clip: { kind: "preset", name: "heart" }, stroke: { color: palette.border, width: 2 } },
      }),
    ],
  });

  const slide11 = Slide({
    id: "background-opacity",
    background: { color: "#000000", opacity: 0.5 },
    children: [
      rect({ id: "m3-bg", frame: [340, 190, 600, 340], style: { fill: "#FFFFFF", stroke: { color: palette.border, width: 1 } } }),
      text({ id: "m3-title", frame: [380, 220, 520, 60], text: "背景纯色透明度 0.5", style: theme.textStyles.section }),
      text({
        id: "m3-body",
        frame: [380, 290, 520, 200],
        style: theme.textStyles.body,
        text: [
          paragraph({ parts: ["页面背景为黑色 50% 透明：网页与 PPT 都应显示为 50% 灰（约 #808080）。"] }),
          paragraph({ parts: ["此前 PPT 侧会把透明度平方成 25%（约 #BFBFBF），现已修复为单次应用。"] }),
        ],
      }),
    ],
  });

  return [slide9, slide10, slide11];
}
