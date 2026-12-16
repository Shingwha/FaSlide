
import {
  defineTheme, defineDeck, defineSlide, metricCard, p, pt, rect, roundRect, section, shape, slide, stack, strong, table, cell, image, gradient, background, p as para, text, textBody } from "@faslide/sdk";
import { grid } from "@faslide/sdk";

const theme = defineTheme({
  name: "Warm test deck",
  colors: {
    background: "#F7F2E8",
    surface: "#FFFDF8",
    text: "#1B2726",
    muted: "#5C6A65",
    primary: "#AE4229",
    onPrimary: "#FFF9F0",
    border: "#DDD2BF",
    positive: "#176149",
    warning: "#6E4A00",
    danger: "#97291F",
    info: "#1D587A",
    chart: ["#2B6B78", "#B56A28", "#6A5B8E", "#6B8738", "#B2475A", "#3F718F"],
  },
});

export default defineDeck(
  {
    title: "FaSlide 冒烟演示",
    author: "FaSlide",
    language: "zh-CN",
    theme,
  },
  [
    section(
      "opening",
      { title: "开场", background: "text" },
      [
        defineSlide(
          {
            id: "cover",
            notes: "这是第一页的演讲者备注。\n支持多段备注文字。",
          },
          [
            roundRect({
              id: "cover-card",
              box: [72, 96, 690, 486],
              radius: 28,
              fill: "surface",
              stroke: { color: "border", width: 1 },
              shadow: "lifted",
              text: textBody(
                [
                  p("FASLIDE · PHASE 1"),
                  p("用代码写演示", { role: "display", spaceBefore: 16 }),
                  p("原生可编辑的 PPTX，从一份确定的 Scene 开始。", { role: "lead", spaceBefore: 14 }),
                ],
                {
                  role: "eyebrow",
                  inset: { top: 54, right: 56, bottom: 48, left: 56 },
                  verticalAlign: "bottom",
                },
              ),
            }),
            shape({
              id: "cover-badge",
              box: [834, 150, 330, 142],
              geometry: { kind: "roundRect", radius: 26 },
              fill: "surface",
              stroke: { color: "primary", width: 1.5 },
              text: textBody([p("70+ 元素", { role: "metric" }), p("纯原生对象", { role: "small" })], {
                role: "small",
                align: "center",
                verticalAlign: "middle",
                inset: 22,
              }),
            }),
            text("2026 · 第一阶段静态内核", {
              id: "cover-foot",
              box: [834, 330, 330, 52],
              role: "small",
              opacity: 0.85,
            }),
            rect({ box: [72, 638, 1136, 2], fill: "border", opacity: 0.35, layer: "chrome", locked: true }),
            text("FaSlide · 内核验证样例", { box: [72, 652, 600, 28], role: "caption", layer: "chrome" }),
            text("01 / 02", { box: [1088, 652, 120, 28], role: "caption", align: "end", layer: "chrome" }),
          ],
        ),
      ],
    ),
    section("body", { title: "正文" }, [
      slide({ id: "metrics", notes: "指标页备注。" }, [
        text("把复杂数据变成清晰叙事", {
          id: "metrics-title",
          box: [72, 64, 1136, 72],
          role: "h1",
        }),
        text("同一个主题系统，同时驱动原生形状内文字、指标卡与图表配色。", {
          id: "metrics-lead",
          box: [72, 144, 1000, 46],
          role: "lead",
        }),
        grid({ id: "kpi-grid", box: [72, 228, 1136, 186], columns: 3, columnGap: 24 }, [
          metricCard({ label: "收入达成", value: "96.8%", detail: "距目标差 3.2pct，缺口集中在华东" }),
          metricCard({ label: "营收增速", value: "+14.2%", detail: "连续三年保持 10% 以上" }),
          metricCard({ label: "经营现金流", value: "+3,200万", detail: "三年来首次转正" }),
        ]),
        stack({ id: "closing-stack", box: [72, 462, 1136, 150], gap: 14 }, [
          text("Shape 自带可编辑文字", { role: "h2" }),
          text(p("这张页面的标题、正文、卡片文字与页脚，全部由 ", strong("FaSlide"), " 原生对象构成。"), {
            role: "body",
          }),
        ]),
        rect({ box: [72, 646, 1136, 2], fill: "border", opacity: 0.35, layer: "chrome", locked: true }),
        text("FaSlide · 内核验证样例", { box: [72, 660, 600, 28], role: "caption", layer: "chrome" }),
        text("02 / 02", { box: [1088, 660, 120, 28], role: "caption", align: "end", layer: "chrome" }),
      ]),
    ]),
    section("data", { title: "数据" }, [
      slide({ id: "table", background: "background" }, [
        text("原生表格：营收与质量指标同步改善", {
          id: "table-title",
          box: [72, 64, 1136, 72],
          role: "h1",
        }),
        table(
          [260, 250, 250, 250],
          [
            [cell("指标"), cell("2024"), cell("2025"), cell("同比变化")],
            [cell("营业收入（亿元）"), cell("4.22"), cell("4.82"), cell("+14.2%")],
            [cell("净利润（亿元）"), cell("0.44"), cell("0.61"), cell("+38.6%")],
            [cell("毛利率"), cell("55.7%"), cell("57.3%"), cell("+1.6pct")],
            [cell("付费客户数（家）"), cell("412"), cell("486"), cell("+18.0%")],
          ],
          { id: "financial-table", box: [72, 178, 1010, 300], headerRows: 1 },
        ),
        shape({
          id: "table-note",
          box: [72, 510, 1010, 74],
          geometry: { kind: "roundRect", radius: 16 },
          fill: "background",
          text: textBody("表格为原生 a:tbl，可继续在 PowerPoint 中编辑与增删行列。", {
            role: "small",
            inset: { top: 16, right: 20, bottom: 16, left: 20 },
            verticalAlign: "middle",
          }),
        }),
        rect({ box: [72, 646, 1136, 2], fill: "border", opacity: 0.35, layer: "chrome", locked: true }),
        text("FaSlide · 内核验证样例", { box: [72, 660, 600, 28], role: "caption", layer: "chrome" }),
        text("03 / 03", { box: [1088, 660, 120, 28], role: "caption", align: "end", layer: "chrome" }),
      ]),
    ]),
    section("visuals", { title: "图像与渐变" }, [
      slide(
        {
          id: "visual",
          background: background({
            layers: [
              gradient(135, [
                { position: 0, color: "background" },
                { position: 1, color: "background" },
              ]),
            ],
          }),
        },
        [
          text("把编辑感带进每一页", { id: "visual-title", box: [72, 72, 560, 76], role: "h1" }),
          text(
            [para("渐变背景、矢量形状与原生图片各自承担不同职责；", { role: "lead" }), para("图片只用于它真正需要表达的内容。", { role: "lead" })],
            { id: "visual-copy", box: [72, 170, 520, 150], role: "lead" },
          ),
          shape({
            id: "visual-rule",
            box: [72, 350, 92, 4],
            geometry: { kind: "rect" },
            fill: "primary",
          }),
          image("assets/abstract-orbit.png", {
            id: "visual-art",
            box: [660, 96, 548, 468],
            fit: "cover",
            alt: "本地生成的抽象编辑插画",
          }),
          text("本地资源 · 原生图片对象 · cover 裁切", {
            id: "visual-caption",
            box: [660, 580, 548, 32],
            role: "caption",
          }),
          rect({ box: [72, 646, 1136, 2], fill: "border", opacity: 0.35, layer: "chrome", locked: true }),
          text("FaSlide · 内核验证样例", { box: [72, 660, 600, 28], role: "caption", layer: "chrome" }),
          text("04 / 04", { box: [1088, 660, 120, 28], role: "caption", align: "end", layer: "chrome" }),
        ],
      ),
    ]),
  ],
);
