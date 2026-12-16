
import {
  defineTheme, chart, defineDeck, defineSlide, grid, image, metricCard, p, rect, roundRect, section, shape, text, textBody } from "@faslide/sdk";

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
const TOTAL = 5;

function folio(page: number, label = "TUNDRA · 2026 春夏品牌手册") {
  return [
    rect({ box: [76, 640, 1128, 1.5], fill: "border", opacity: 0.55, layer: "chrome", locked: true }),
    text(label, { box: [76, 654, 760, 26], role: "caption", layer: "chrome", locked: true }),
    text(`${String(page).padStart(2, "0")} / ${String(TOTAL).padStart(2, "0")}`, {
      box: [1044, 654, 160, 26],
      role: "caption",
      align: "end",
      layer: "chrome",
      locked: true,
    }),
  ];
}

function outlineCircle(id: string, box: [number, number, number, number], color = "primary", width = 2, opacity = 1) {
  return shape({
    id,
    box,
    geometry: { kind: "ellipse" },
    fill: null,
    stroke: { color, width },
    opacity,
  });
}

export default defineDeck(
  {
    title: "向野而生 · 苔原纪 2026 春夏品牌手册",
    author: "FaSlide",
    language: "zh-CN",
    theme,
  },
  [
    section("sec-opening", { title: "封面" }, [
      defineSlide(
        {
          id: "cover",
          name: "封面 · 向野而生",
          notes:
            "开场先讲一个判断：城市户外不是把装备卖给更多人，而是把野外的感受带回日常。\n苔原纪 SS26 的关键词是：轻、慢、可循环。",
        },
        [
          text("TUNDRA / 苔原纪", { box: [76, 74, 420, 26], role: "eyebrow" }),
          text("2026 SPRING / SUMMER", {
            box: [520, 74, 252, 26],
            role: "caption",
            align: "end",
          }),
          rect({ box: [76, 164, 86, 5], fill: "primary" }),
          text(["向野而生", "自在成林"], {
            id: "cover-title",
            box: [70, 190, 690, 204],
            role: "display",
          }),
          text("城市户外生活方式品牌手册", {
            id: "cover-lead",
            box: [76, 408, 610, 52],
            role: "lead",
          }),
          text(
            "苔原纪 2026 春夏系列，以轻量、耐穿与可循环为原点，提出一种更松弛的户外日常：不必远行，也能与自然保持联系。",
            { id: "cover-body", box: [76, 476, 606, 96], role: "body" },
          ),
          image("assets/abstract-orbit.png", {
            id: "cover-art",
            box: [812, 72, 396, 536],
            fit: "cover",
            alt: "苔原纪 SS26 主视觉：抽象户外地貌与暖色日轮",
          }),
          shape({
            id: "cover-stamp",
            box: [796, 538, 208, 86],
            geometry: { kind: "roundRect", radius: 16 },
            fill: "primary",
            text: textBody([p("EST. 2019"), p("FIELD NOTES  /  SS26")], {
              role: "tableHeader",
              align: "center",
              verticalAlign: "middle",
              inset: { top: 10, right: 14, bottom: 10, left: 14 },
            }),
          }),
          ...folio(1, "品牌策略与视觉提案 · 2026.03"),
        ],
      ),
    ]),

    section("sec-origin", { title: "品牌原点", background: "background" }, [
      defineSlide(
        {
          id: "origin",
          name: "章节页 · 品牌原点",
          notes: "用深色章节页切换节奏。这里不堆信息，只留下一句品牌信念。",
        },
        [
          outlineCircle("origin-orbit-a", [910, 136, 240, 240], "primary", 1.5, 0.85),
          outlineCircle("origin-orbit-b", [1002, 388, 192, 192], "border", 1.5, 0.9),
          shape({
            id: "origin-sun",
            box: [1088, 148, 46, 46],
            geometry: { kind: "ellipse" },
            fill: "primary",
          }),
          rect({ box: [88, 166, 72, 4], fill: "primary" }),
          text("CHAPTER 01 / 品牌原点", { box: [88, 118, 520, 26], role: "eyebrow" }),
          text(["不是逃离城市，", "而是把野外带回日常。"], {
            id: "origin-title",
            box: [84, 208, 1030, 190],
            role: "display",
          }),
          text(
            "苔原纪相信，真正的户外精神并不遥远。它存在于每一个愿意绕路、停留和观察的周末——在你走出地铁口，抬头看见风的那个瞬间。",
            { id: "origin-copy", box: [88, 438, 760, 132], role: "lead" },
          ),
          text("TUNDRA FIELD NOTES", {
            box: [958, 590, 246, 24],
            role: "caption",
            align: "end",
          }),
          ...folio(2),
        ],
      ),
    ]),

    section("sec-idea", { title: "品牌主张" }, [
      defineSlide(
        {
          id: "principle",
          name: "品牌主张",
          notes: "三条主张分别对应产品、社群与循环。每一张卡片本身都是一个原生 Shape，文字直接嵌在 Shape 的 txBody 里。",
        },
        [
          shape({
            id: "idea-sun",
            box: [1086, 52, 96, 96],
            geometry: { kind: "ellipse" },
            fill: "surface",
          }),
          text("BRAND IDEA / 品牌主张", { box: [76, 78, 500, 26], role: "eyebrow" }),
          text("让城市，成为新的旷野。", {
            id: "idea-title",
            box: [72, 124, 1000, 78],
            role: "h1",
          }),
          text(
            "从产品到社群，我们把「走向自然」拆成三个可以被真实感知的品牌动作。它们共同构成苔原纪的长期承诺，而不是一季的传播口号。",
            { id: "idea-lead", box: [76, 218, 860, 88], role: "lead" },
          ),
          shape({
            id: "principle-01",
            box: [76, 330, 354, 282],
            geometry: { kind: "roundRect", radius: 22 },
            fill: "surface",
            stroke: { color: "border", width: 1 },
            shadow: "soft",
            text: textBody(
              [
                p("01 / 轻量出发", { role: "eyebrow" }),
                p("把负担留在城市", { role: "h2", spaceBefore: 18 }),
                p("以轻量面料与模块化收纳，减少每一次出发的准备成本，让周末的临时起意不被装备拖累。", {
                  role: "small",
                  spaceBefore: 16,
                }),
              ],
              { inset: { top: 34, right: 30, bottom: 30, left: 30 } },
            ),
          }),
          shape({
            id: "principle-02",
            box: [466, 330, 354, 282],
            geometry: { kind: "roundRect", radius: 22 },
            fill: "background",
            text: textBody(
              [
                p("02 / 在地连接", { role: "eyebrow" }),
                p("把同路人聚在一起", { role: "h2", spaceBefore: 18 }),
                p("以城市为起点组织小型野外共同体，通过徒步、修护与分享，让品牌成为人与地方之间的连接器。", {
                  role: "small",
                  spaceBefore: 16,
                }),
              ],
              { inset: { top: 34, right: 30, bottom: 30, left: 30 } },
            ),
          }),
          shape({
            id: "principle-03",
            box: [856, 330, 354, 282],
            geometry: { kind: "roundRect", radius: 22 },
            fill: "surface",
            stroke: { color: "border", width: 1 },
            shadow: "soft",
            text: textBody(
              [
                p("03 / 循环耐穿", { role: "eyebrow" }),
                p("让每一件衣物走得更远", { role: "h2", spaceBefore: 18 }),
                p("从可修复结构到旧衣回收计划，把耐穿与循环写进产品生命周期，而不是停留在包装上的绿色声明。", {
                  role: "small",
                  spaceBefore: 16,
                }),
              ],
              { inset: { top: 34, right: 30, bottom: 30, left: 30 } },
            ),
          }),
          ...folio(3),
        ],
      ),
    ]),

    section("sec-traction", { title: "数字里的信任" }, [
      defineSlide(
        {
          id: "traction",
          name: "复购率与经营温度",
          notes: "指标卡片展示核心数据；下方是原生折线图，数据可在 PowerPoint 中直接编辑。重点讲：复购率从41%升至68%，增长来自社群与产品耐穿度。",
        },
        [
          text("TRACTION / 数字里的信任", { box: [76, 62, 560, 26], role: "eyebrow" }),
          text("慢下来，反而走得更远。", {
            id: "traction-title",
            box: [72, 102, 1100, 76],
            role: "h1",
          }),
          grid({ id: "traction-kpis", box: [76, 200, 1128, 158], columns: 3, columnGap: 24 }, [
            metricCard({ label: "年度会员复购率", value: "68%", detail: "较 2022 年提升 27 个百分点" }),
            metricCard({ label: "城市社群覆盖", value: "42 城", detail: "周末活动累计参与 3.7 万人次" }),
            metricCard({ label: "旧衣循环参与增长", value: "+126%", detail: "回收与修护服务使用率持续上升" }),
          ]),
          chart(
            {
              type: "line",
              title: "会员年度复购率（%）",
              categories: ["2022", "2023", "2024", "2025", "2026E"],
              series: [{ name: "复购率", values: [41, 48, 57, 63, 68], color: "primary" }],
              showLegend: false,
              showDataLabels: false,
              yAxis: { min: 30, max: 80, numberFormat: "number" },
            },
            { id: "traction-chart", box: [76, 390, 690, 230] },
          ),
          shape({
            id: "traction-insight",
            box: [808, 390, 396, 230],
            geometry: { kind: "roundRect", radius: 22 },
            fill: "background",
            text: textBody(
              [
                p("FIELD NOTE / 洞察", { role: "eyebrow" }),
                p("信任比流量更耐久", { role: "h2", spaceBefore: 14 }),
                p("复购率连续四年攀升。对苔原纪而言，社群参与度、耐穿体验与循环服务，共同构成了可被感知的品牌温度。", {
                  role: "small",
                  spaceBefore: 14,
                }),
              ],
              { inset: { top: 28, right: 28, bottom: 24, left: 28 } },
            ),
          }),
          ...folio(4),
        ],
      ),
    ]),

    section("sec-closing", { title: "结尾", background: "background" }, [
      defineSlide(
        {
          id: "closing",
          name: "尾声 · 下一站",
          notes: "收束到品牌邀请：下一站，去更远的地方。可以停在这里进入问答。",
        },
        [
          outlineCircle("closing-orbit-a", [908, 116, 300, 300], "primary", 1.5, 0.8),
          outlineCircle("closing-orbit-b", [1038, 404, 188, 188], "border", 1.5, 0.9),
          rect({ box: [88, 162, 72, 4], fill: "primary" }),
          text("TUNDRA SS26 / 下一站", { box: [88, 114, 500, 26], role: "eyebrow" }),
          text(["下一站，", "去更远的地方。"], {
            id: "closing-title",
            box: [84, 228, 980, 192],
            role: "display",
          }),
          text("让每一次出发，都成为回到自己的路。", {
            id: "closing-lead",
            box: [88, 462, 820, 56],
            role: "lead",
          }),
          text("TUNDRA · 苔原纪  /  hello@tundra-field.cn", {
            box: [88, 566, 700, 28],
            role: "caption",
          }),
          ...folio(5),
        ],
      ),
    ]),
  ],
);
