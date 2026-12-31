import { Slide, text, rect, roundRect, ellipse, presetShape, paragraph, span } from "@faslide/sdk";
import theme, { palette } from "../theme";

export function textSlides(): Slide[] {
  const slide1 = Slide({
    id: "text-anchors",
    background: palette.background,
    children: [
      text({ id: "t1-title", frame: [60, 36, 1000, 64], text: "文本垂直模型", style: theme.textStyles.title }),
      text({ id: "t1-sub", frame: [60, 104, 1160, 30], text: "顶部 / 居中 / 底部锚点 · 行高量化 · PowerPoint 基线（render 与 PPT 导出应一致）", style: theme.textStyles.subtitle }),

      // 顶部 / 居中 / 底部锚点：同尺寸卡片，顶部红色参考线标出框顶
      ...(["top", "middle", "bottom"] as const).flatMap((anchor, i) => {
        const x = 60 + i * 400;
        return [
          text({ id: `t1-${anchor}-label`, frame: [x, 146, 360, 20], text: `verticalAnchor: ${anchor}`, style: theme.textStyles.label }),
          rect({ id: `t1-${anchor}-bg`, frame: [x, 170, 360, 128], style: { fill: "#FFFFFF", stroke: { color: palette.border, width: 1 } } }),
          rect({ id: `t1-${anchor}-guide`, frame: [x, 170, 360, 1], style: { fill: palette.accent } }),
          text({ id: `t1-${anchor}`, frame: [x, 170, 360, 128], text: "对齐测试 Top Ag 123", style: theme.textStyles.body, padding: 0, verticalAnchor: anchor }),
        ];
      }),

      // 行高：同一字号，不同 lineHeight
      ...([1.0, 1.25, 1.5, 2.0] as const).flatMap((lineHeight, i) => {
        const x = 60 + i * 290;
        return [
          text({ id: `t1-lh-${i}-label`, frame: [x, 318, 270, 20], text: `lineHeight: ${lineHeight}`, style: theme.textStyles.label }),
          rect({ id: `t1-lh-${i}-bg`, frame: [x, 342, 270, 110], style: { fill: "#FFFFFF", stroke: { color: palette.border, width: 1 } } }),
          text({ id: `t1-lh-${i}`, frame: [x, 342, 270, 110], text: "行高 Hxg 123", style: { base: theme.textStyles.body, fontSize: 22, lineHeight }, padding: 0 }),
        ];
      }),

      // 字重 / 斜体 / 装饰 / 字距
      rect({ id: "t1-style-bg", frame: [60, 472, 1160, 60], style: { fill: "#FFFFFF", stroke: { color: palette.border, width: 1 } } }),
      text({
        id: "t1-style",
        frame: [76, 472, 1128, 60],
        style: theme.textStyles.body18,
        verticalAnchor: "middle",
        text: [paragraph({
          parts: [
            span("粗体 Bold", { fontWeight: "bold" }),
            "  ·  ",
            span("斜体 Italic", { fontStyle: "italic" }),
            "  ·  ",
            span("下划线", { textDecoration: "underline" }),
            "  ·  ",
            span("删除线", { textDecoration: "line-through" }),
            "  ·  ",
            span("字距 Tracking", { letterSpacing: 2 }),
            "  ·  ",
            span("彩色", { color: palette.primary }),
          ],
        })],
      }),

      // 多字体基线
      rect({ id: "t1-fonts-bg", frame: [60, 548, 1160, 120], style: { fill: "#FFFFFF", stroke: { color: palette.border, width: 1 } } }),
      text({ id: "t1-font-latin", frame: [80, 562, 520, 36], text: "Quattrocento Sans 12345", style: theme.textStyles.latin, padding: 0 }),
      text({ id: "t1-font-wenkai", frame: [620, 562, 560, 36], text: "霞鹜文楷 WenKai 测试", style: theme.textStyles.wenkai, padding: 0 }),
      text({ id: "t1-font-heading", frame: [80, 608, 520, 48], text: "思源宋体 标题 Heading", style: theme.textStyles.section, padding: 0 }),
      text({ id: "t1-font-display", frame: [620, 608, 560, 48], text: "Smiley Sans 展示", style: { base: theme.textStyles.display, fontSize: 36 }, padding: 0 }),
    ],
  });

  const slide2 = Slide({
    id: "text-paragraphs",
    background: palette.background,
    children: [
      text({ id: "t2-title", frame: [60, 36, 1000, 64], text: "段落间距 · 混排字号 · 溢出", style: theme.textStyles.title }),
      text({ id: "t2-sub", frame: [60, 104, 1160, 30], text: "首段 spaceBefore / 末段 spaceAfter 被 PowerPoint 忽略；段距按整磅量化；溢出时锚点不夹紧", style: theme.textStyles.subtitle }),

      // 两段间距（top 与 middle 对照）
      text({ id: "t2-a-label", frame: [60, 146, 360, 20], text: "top · 首段 sb32 / sa14 · 二段 sb10 / sa6 · 末段 sa40", style: theme.textStyles.caption }),
      rect({ id: "t2-a-bg", frame: [60, 170, 360, 220], style: { fill: "#FFFFFF", stroke: { color: palette.border, width: 1 } } }),
      text({
        id: "t2-a",
        frame: [60, 170, 360, 220],
        style: theme.textStyles.body18,
        padding: 14,
        verticalAnchor: "top",
        text: [
          paragraph({ parts: ["第一段（spaceBefore 32 应被忽略）"], spaceBefore: 32, spaceAfter: 14 }),
          paragraph({ parts: ["第二段（spaceBefore 10）"], spaceBefore: 10, spaceAfter: 6 }),
          paragraph({ parts: ["第三段（spaceAfter 40 应被忽略）"], spaceAfter: 40 }),
        ],
      }),

      text({ id: "t2-b-label", frame: [440, 146, 360, 20], text: "middle · 同样的段落间距", style: theme.textStyles.caption }),
      rect({ id: "t2-b-bg", frame: [440, 170, 360, 220], style: { fill: "#FFFFFF", stroke: { color: palette.border, width: 1 } } }),
      text({
        id: "t2-b",
        frame: [440, 170, 360, 220],
        style: theme.textStyles.body18,
        padding: 14,
        verticalAnchor: "middle",
        text: [
          paragraph({ parts: ["第一段（spaceBefore 32 应被忽略）"], spaceBefore: 32, spaceAfter: 14 }),
          paragraph({ parts: ["第二段（spaceBefore 10）"], spaceBefore: 10, spaceAfter: 6 }),
          paragraph({ parts: ["第三段（spaceAfter 40 应被忽略）"], spaceAfter: 40 }),
        ],
      }),

      text({ id: "t2-c-label", frame: [820, 146, 400, 20], text: "middle · 内容溢出（不夹紧，构建会提示 LAYOUT_OVERFLOW）", style: theme.textStyles.caption }),
      rect({ id: "t2-c-bg", frame: [820, 170, 400, 220], style: { fill: "#FFFFFF", stroke: { color: palette.border, width: 1 } } }),
      text({
        id: "t2-c",
        frame: [820, 170, 400, 220],
        style: { base: theme.textStyles.body, fontSize: 28, lineHeight: 1.5 },
        padding: 0,
        verticalAnchor: "middle",
        text: ["溢出 1", "溢出 2", "溢出 3", "溢出 4", "溢出 5", "溢出 6"],
      }),

      // 混排字号共享基线
      text({ id: "t2-mix-label", frame: [60, 410, 500, 20], text: "同一行混排字号：48px + 16px 共享基线", style: theme.textStyles.label }),
      rect({ id: "t2-mix-bg", frame: [60, 434, 1160, 110], style: { fill: "#FFFFFF", stroke: { color: palette.border, width: 1 } } }),
      text({
        id: "t2-mix",
        frame: [60, 434, 1160, 110],
        style: theme.textStyles.body,
        padding: 12,
        text: [paragraph({ parts: [span("大 48 ", { fontSize: 48 }), span("小 16 ", { fontSize: 16 }), "混排文字共享同一基线 Baseline"] })],
      }),

      // 空段落 + 极端行高
      text({ id: "t2-empty-label", frame: [60, 560, 560, 20], text: "空段落（endParaRPr 字号）", style: theme.textStyles.label }),
      rect({ id: "t2-empty-bg", frame: [60, 584, 560, 104], style: { fill: "#FFFFFF", stroke: { color: palette.border, width: 1 } } }),
      text({
        id: "t2-empty",
        frame: [60, 584, 560, 104],
        style: theme.textStyles.body18,
        padding: 12,
        text: ["第一段", "", "空段落之后"],
      }),
      text({ id: "t2-lh-label", frame: [660, 560, 560, 20], text: "小字号大行高 lh3.0 / 大字号小行高 lh0.75", style: theme.textStyles.label }),
      rect({ id: "t2-lh-bg", frame: [660, 584, 560, 104], style: { fill: "#FFFFFF", stroke: { color: palette.border, width: 1 } } }),
      text({
        id: "t2-lh",
        frame: [660, 584, 560, 104],
        style: theme.textStyles.body,
        padding: 10,
        verticalAnchor: "middle",
        text: [
          paragraph({ parts: ["小字号大行高 lh 3.0 Hxg"], style: { fontSize: 16, lineHeight: 3.0 } }),
          paragraph({ parts: ["大字号小行高 lh 0.75 Hxg"], style: { fontSize: 40, lineHeight: 0.75 } }),
        ],
      }),
    ],
  });

  const slide3 = Slide({
    id: "lists-shapes",
    background: palette.background,
    children: [
      text({ id: "t3-title", frame: [60, 36, 1000, 64], text: "列表与形状内文字", style: theme.textStyles.title }),
      text({ id: "t3-sub", frame: [60, 104, 1160, 30], text: "列表符号 / 编号 / 悬挂缩进；rect / roundRect / ellipse / 预设形状的原生 textRect", style: theme.textStyles.subtitle }),

      rect({ id: "t3-list-bg", frame: [60, 150, 520, 500], style: { fill: "#FFFFFF", stroke: { color: palette.border, width: 1 } } }),
      text({
        id: "t3-list",
        frame: [60, 150, 520, 500],
        style: theme.textStyles.body18,
        padding: 20,
        text: [
          paragraph({ parts: ["项目符号一"], list: { type: "bullet" } }),
          paragraph({ parts: ["项目符号二"], list: { type: "bullet" } }),
          paragraph({ parts: ["第二层项目符号"], list: { type: "bullet", level: 1 } }),
          paragraph({ parts: ["第三层项目符号"], list: { type: "bullet", level: 2 } }),
          paragraph({ parts: ["编号一"], list: { type: "number" } }),
          paragraph({ parts: ["编号二"], list: { type: "number" } }),
          paragraph({ parts: ["重新从 3 开始"], list: { type: "number", start: 3 } }),
          paragraph({ parts: ["继续到 4"], list: { type: "number" } }),
          paragraph({ parts: ["一个会换行的长项目，用来检查续行是否与首行文字对齐并保持悬挂缩进"], list: { type: "bullet" } }),
          paragraph({ parts: ["普通段落"] }),
          paragraph({ parts: ["新的编号一"], list: { type: "number" } }),
        ],
      }),

      // 形状内文字（textRect）
      ...[
        { id: "rect", x: 620, y: 150, w: 180, h: 120 },
        { id: "roundRect", x: 820, y: 150, w: 180, h: 120 },
        { id: "ellipse", x: 1020, y: 150, w: 180, h: 120 },
      ].flatMap((s) => {
        const common = { frame: [s.x, s.y, s.w, s.h] as [number, number, number, number], style: { fill: "#FFFFFF" as const, stroke: { color: palette.border, width: 1 } }, textFrame: { text: s.id, style: theme.textStyles.body18!, padding: 0, textAlign: "center" as const, verticalAnchor: "middle" as const } };
        const node = s.id === "rect" ? rect({ id: `t3-${s.id}`, ...common })
          : s.id === "roundRect" ? roundRect({ id: `t3-${s.id}`, ...common, style: { ...common.style, borderRadius: 28 } })
          : ellipse({ id: `t3-${s.id}`, ...common });
        return [node];
      }),
      presetShape({ id: "t3-hexagon", name: "hexagon", frame: [620, 300, 180, 120], style: { fill: "#FFFFFF", stroke: { color: palette.border, width: 1 } }, textFrame: { text: "hexagon", style: theme.textStyles.body18, padding: 0, textAlign: "center", verticalAnchor: "middle" } }),
      presetShape({ id: "t3-triangle", name: "triangle", frame: [820, 300, 180, 140], style: { fill: "#FFFFFF", stroke: { color: palette.border, width: 1 } }, textFrame: { text: "triangle", style: { base: theme.textStyles.body18, fontSize: 16 }, padding: 0, textAlign: "center", verticalAnchor: "middle" } }),
      presetShape({ id: "t3-star", name: "star5", frame: [1020, 300, 180, 140], style: { fill: "#FFFFFF", stroke: { color: palette.border, width: 1 } }, textFrame: { text: "star5", style: { base: theme.textStyles.body18, fontSize: 15 }, padding: 0, textAlign: "center", verticalAnchor: "middle" } }),
      presetShape({ id: "t3-chevron", name: "chevron", frame: [620, 470, 200, 120], style: { fill: "#FFFFFF", stroke: { color: palette.border, width: 1 } }, textFrame: { text: "chevron", style: theme.textStyles.body18, padding: 0, textAlign: "center", verticalAnchor: "middle" } }),
      roundRect({ id: "t3-padded", frame: [840, 470, 160, 120], style: { fill: "#FFFFFF", stroke: { color: palette.border, width: 1 }, borderRadius: 18 }, textFrame: { text: "顶部 + padding 10", style: { base: theme.textStyles.body18, fontSize: 15 }, padding: 10, verticalAnchor: "top" } }),
      presetShape({ id: "t3-gradient-shape", name: "round2SameRect", frame: [1020, 470, 180, 120], style: { fill: { kind: "linearGradient", angle: 45, stops: [{ position: 0, color: palette.red }, { position: 1, color: palette.blue }] } }, textFrame: { text: "渐变形状", style: { base: theme.textStyles.body18, color: "#FFFFFF", fontWeight: "bold" }, padding: 0, textAlign: "center", verticalAnchor: "middle" } }),
    ],
  });

  return [slide1, slide2, slide3];
}
