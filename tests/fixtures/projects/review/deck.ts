
import {
  defineTheme, cell, chart, defineDeck, defineSlide, ellipse, grid, metricCard, p, rect, roundRect, section, shape, table, text, textBody } from "@faslide/sdk";

const theme = defineTheme({
  name: "Cool test deck",
  colors: {
    background: "#F5F8FC",
    surface: "#FFFFFF",
    text: "#122239",
    muted: "#5B6C84",
    primary: "#145EC7",
    onPrimary: "#FFFFFF",
    border: "#D8E2EF",
    accent: "#0E8F87",
    onAccent: "#FFFFFF",
    positive: "#0C6547",
    warning: "#784E00",
    danger: "#A12832",
    info: "#15559F",
    chart: ["#1767D2", "#08A39B", "#E78326", "#7458C9", "#C74673", "#5B8F2D"],
  },
});
const TOTAL = 6;

function folio(page: number, label = "远川科技 · 2025 年度经营复盘") {
  return [
    rect({ box: [76, 644, 1128, 1.5], fill: "border", opacity: 0.7, layer: "chrome", locked: true }),
    text(label, { box: [76, 658, 760, 26], role: "caption", layer: "chrome", locked: true }),
    text(`${String(page).padStart(2, "0")} / ${String(TOTAL).padStart(2, "0")}`, {
      box: [1044, 658, 160, 26],
      role: "caption",
      align: "end",
      layer: "chrome",
      locked: true,
    }),
  ];
}

function ring(id: string, box: [number, number, number, number], color = "primary", width = 2, opacity = 1) {
  return shape({
    id,
    box,
    geometry: { kind: "ellipse" },
    fill: null,
    stroke: { color, width },
    opacity,
  });
}

function insightRow(id: string, y: number, index: string, heading: string, body: string) {
  return [
    text(index, { id: `${id}-index`, box: [72, y + 4, 58, 50], role: "metric", marks: ["accent"], opacity: 0.95 }),
    text(heading, { id: `${id}-heading`, box: [150, y, 470, 40], role: "h3" }),
    text(body, { id: `${id}-body`, box: [150, y + 40, 470, 58], role: "small" }),
  ];
}

export default defineDeck(
  {
    title: "远川科技 · 2025 年度经营复盘",
    author: "FaSlide",
    language: "zh-CN",
    theme,
  },
  [
    section("sec-cover", { title: "封面" }, [
      defineSlide(
        {
          id: "cover",
          name: "封面 · 年度经营复盘",
          notes:
            "这是面向董事会与经营管理层的年度复盘。主线只有一条：增长仍在继续，但更重要的是增长质量的改善。\n汇报顺序：全年结论 → 季度趋势 → 收入结构 → 区域风险与 2026 行动。",
        },
        [
          ellipse({ id: "cover-orb-a", box: [884, 116, 284, 284], fill: "surface" }),
          ring("cover-ring-a", [930, 162, 192, 192], "primary", 2, 0.75),
          ellipse({ id: "cover-orb-b", box: [1116, 264, 64, 64], fill: "primary" }),
          rect({ box: [76, 166, 84, 5], fill: "primary" }),
          text("YUANCHUAN TECH / 2025 YEAR IN REVIEW", { box: [76, 118, 680, 26], role: "eyebrow" }),
          text(["把增长质量，", "放在规模之前。"], {
            id: "cover-title",
            box: [72, 206, 1020, 188],
            role: "display",
          }),
          text("2025 年度经营复盘 · 董事会简报", {
            id: "cover-lead",
            box: [76, 432, 760, 52],
            role: "lead",
          }),
          text("收入 4.82 亿元，同比增长 14.2%；经营现金流三年来首次转正。", {
            id: "cover-body",
            box: [76, 494, 720, 62],
            role: "body",
          }),
          rect({ box: [76, 594, 252, 2], fill: "primary" }),
          text("汇报人：CEO 办公室  /  2026 年 1 月", {
            box: [76, 610, 680, 28],
            role: "caption",
          }),
          ...folio(1),
        ],
      ),
    ]),

    section("sec-kpi", { title: "全年概览" }, [
      defineSlide(
        {
          id: "kpis",
          name: "全年关键读数",
          notes: "四个读数分别对应规模、利润、效率与客户。重点强调：收入略低于年初目标 3.2 个百分点，但利润与现金流质量显著改善。",
        },
        [
          text("2025 / 全年关键读数", { box: [76, 64, 520, 26], role: "eyebrow" }),
          text("收入 4.82 亿，经营现金流首次转正。", {
            id: "kpi-title",
            box: [72, 102, 1128, 68],
            role: "h1",
          }),
          text("规模增长保持韧性，盈利结构与现金流质量同步修复；风险与机会都集中在华东区域与订阅业务。", {
            id: "kpi-lead",
            box: [76, 174, 1090, 42],
            role: "small",
          }),
          grid({ id: "kpi-grid", box: [76, 234, 1128, 166], columns: 4, columnGap: 20 }, [
            metricCard({ label: "营业收入", value: "4.82亿", detail: "同比 +14.2%" }),
            metricCard({ label: "净利润", value: "0.61亿", detail: "同比 +38.6%" }),
            metricCard({ label: "毛利率", value: "57.3%", detail: "同比 +1.6pct" }),
            metricCard({ label: "付费客户数", value: "486家", detail: "同比 +18.0%" }),
          ]),
          shape({
            id: "kpi-takeaway",
            box: [76, 432, 1128, 160],
            geometry: { kind: "roundRect", radius: 20 },
            fill: "background",
            text: textBody(
              [
                p("MANAGEMENT TAKEAWAY / 经营判断", { role: "eyebrow" }),
                p("三条主线：收入稳、结构优、现金流修复", { role: "h2", spaceBefore: 10 }),
                p("2026 年不追求以折扣换规模，而是以续约率、订阅占比与回款效率作为核心经营抓手。", {
                  role: "small",
                  spaceBefore: 8,
                }),
              ],
              { inset: { top: 24, right: 30, bottom: 22, left: 28 } },
            ),
          }),
          ...folio(2),
        ],
      ),
    ]),

    section("sec-growth", { title: "增长质量" }, [
      defineSlide(
        {
          id: "growth",
          name: "季度趋势 · 收入与经营利润",
          notes:
            "这张原生簇状柱形图展示两个系列：营业收入和经营利润。四个季度收入和经营利润均逐季提升，Q4 是全年高点。\n图表是可改数据的原生 ChartML，内嵌工作簿会随文件保存。",
        },
        [
          text("GROWTH QUALITY / 季度节奏", { box: [76, 62, 540, 26], role: "eyebrow" }),
          text("增长不是线性的，但趋势足够清晰。", {
            id: "growth-title",
            box: [72, 100, 1128, 68],
            role: "h1",
          }),
          text("季度收入逐季爬坡，经营利润率由 17.6% 提升至 26.8%。", {
            id: "growth-lead",
            box: [76, 172, 1090, 42],
            role: "small",
          }),
          chart(
            {
              type: "column",
              title: "季度收入与经营利润（亿元）",
              categories: ["Q1", "Q2", "Q3", "Q4"],
              series: [
                { name: "营业收入", values: [1.02, 1.18, 1.24, 1.38] },
                { name: "经营利润", values: [0.18, 0.27, 0.31, 0.37] },
              ],
              showLegend: true,
              legendPosition: "bottom",
              showDataLabels: true,
              yAxis: { min: 0, max: 1.6, numberFormat: "number" },
            },
            { id: "growth-chart", box: [76, 224, 718, 384] },
          ),
          shape({
            id: "growth-insight",
            box: [828, 224, 376, 384],
            geometry: { kind: "roundRect", radius: 22 },
            fill: "surface",
            text: textBody(
              [
                p("QUARTERLY NOTE / 季度观察", { role: "eyebrow" }),
                p("Q4 是全年高点", { role: "h2", spaceBefore: 16 }),
                p("Q4 收入环比增长 11.3%，经营利润环比增长 19.4%。订阅收入占比提升，是利润弹性释放的主要来源。", {
                  role: "small",
                  spaceBefore: 16,
                }),
                p("+19.4%", { role: "metric", spaceBefore: 28 }),
                p("Q4 经营利润环比增速", { role: "caption", spaceBefore: 4 }),
              ],
              { inset: { top: 32, right: 30, bottom: 26, left: 30 } },
            ),
          }),
          ...folio(3),
        ],
      ),
    ]),

    section("sec-structure", { title: "收入结构" }, [
      defineSlide(
        {
          id: "structure",
          name: "业务结构与收入构成",
          notes: "左边是原生表格，右边是原生饼图。核心信息：SaaS 订阅贡献 58% 收入和更高毛利，项目交付仍占 27%，需要持续向订阅迁移。",
        },
        [
          text("MIX & MARGIN / 收入结构", { box: [76, 62, 540, 26], role: "eyebrow" }),
          text("订阅占比升至 58%，结构持续向高毛利迁移。", {
            id: "structure-title",
            box: [72, 100, 1128, 68],
            role: "h1",
          }),
          text("业务组合的变化，比单季度的收入波动更值得关注。", {
            id: "structure-lead",
            box: [76, 172, 1090, 42],
            role: "small",
          }),
          table(
            [172, 138, 138],
            [
              [cell("业务"), cell("收入占比"), cell("毛利率")],
              [cell("SaaS 订阅"), cell("58%"), cell("72.4%")],
              [cell("项目交付"), cell("27%"), cell("34.1%")],
              [cell("专业服务"), cell("15%"), cell("48.6%")],
              [cell("合计 / 加权"), cell("100%"), cell("57.3%")],
            ],
            { id: "mix-table", box: [76, 252, 448, 280], headerRows: 1 },
          ),
          shape({
            id: "mix-note",
            box: [76, 554, 448, 60],
            geometry: { kind: "roundRect", radius: 14 },
            fill: "background",
            text: textBody("订阅收入每提升 1 个百分点，约带动整体毛利率提升 0.38 个百分点。", {
              role: "caption",
              inset: { top: 10, right: 18, bottom: 10, left: 18 },
              verticalAlign: "middle",
            }),
          }),
          chart(
            {
              type: "pie",
              title: "2025 年收入构成",
              categories: ["SaaS 订阅", "项目交付", "专业服务"],
              series: [{ name: "收入占比（%）", values: [58, 27, 15] }],
              showLegend: true,
              legendPosition: "bottom",
              showDataLabels: true,
            },
            { id: "mix-pie", box: [566, 226, 638, 384] },
          ),
          ...folio(4),
        ],
      ),
    ]),

    section("sec-action", { title: "区域与行动" }, [
      defineSlide(
        {
          id: "action",
          name: "区域续约与 2026 行动",
          notes: "条形图展示区域续约率，华东 78% 明显低于 85% 警戒线。右侧是 2026 三条行动：华东专项经营、SaaS 占比提升、回款周期管理。",
        },
        [
          text("RENEWAL & ACTION / 区域经营", { box: [76, 62, 560, 26], role: "eyebrow" }),
          text("存量经营，决定下一年的利润弹性。", {
            id: "action-title",
            box: [72, 100, 1128, 68],
            role: "h1",
          }),
          text("华东续约率低于 85% 警戒线 7 个百分点，是 2026 年最明确、也最可改善的经营机会。", {
            id: "action-lead",
            box: [76, 172, 1090, 42],
            role: "small",
          }),
          chart(
            {
              type: "bar",
              title: "区域续约率对比（%）",
              categories: ["其他", "华北", "华南", "华东"],
              series: [{ name: "续约率", values: [88, 91, 86, 78], color: "primary" }],
              showLegend: false,
              showDataLabels: true,
              yAxis: { min: 60, max: 100, numberFormat: "integer" },
            },
            { id: "renewal-bar", box: [76, 228, 650, 372] },
          ),
          shape({
            id: "action-panel",
            box: [768, 228, 436, 372],
            geometry: { kind: "roundRect", radius: 22 },
            fill: "surface",
            text: textBody(
              [
                p("2026 ACTION / 三条增长杠杆", { role: "eyebrow" }),
                p("01  华东专项经营", { role: "h3", spaceBefore: 22 }),
                p("建立客户成功小组，对高风险续约客户一客一策。", { role: "small", spaceBefore: 2 }),
                p("02  提升订阅占比", { role: "h3", spaceBefore: 14 }),
                p("把交付能力产品化，推动项目客户向 SaaS 迁移。", { role: "small", spaceBefore: 2 }),
                p("03  强化回款管理", { role: "h3", spaceBefore: 14 }),
                p("把经营活动现金流作为季度经营的第一约束。", { role: "small", spaceBefore: 2 }),
              ],
              { inset: { top: 30, right: 30, bottom: 24, left: 30 } },
            ),
          }),
          ...folio(5),
        ],
      ),
    ]),

    section("sec-closing", { title: "结束页", background: "background" }, [
      defineSlide(
        {
          id: "closing",
          name: "结语 · 把确定性做成增长",
          notes: "收束：2026 年的增长来自更高的客户留存、更优的收入结构和更强的现金流纪律。",
        },
        [
          ring("closing-ring-a", [906, 116, 280, 280], "primary", 2, 0.85),
          ring("closing-ring-b", [1026, 386, 188, 188], "border", 2, 0.9),
          ellipse({ id: "closing-dot", box: [1092, 146, 46, 46], fill: "primary" }),
          rect({ box: [88, 164, 72, 4], fill: "primary" }),
          text("THANK YOU / 讨论与问答", { box: [88, 114, 520, 26], role: "eyebrow" }),
          text(["把确定性，", "做成增长。"], {
            id: "closing-title",
            box: [84, 222, 980, 190],
            role: "display",
          }),
          text("以客户留存为起点，以现金流为纪律，2026 年继续把增长质量放在规模之前。", {
            id: "closing-lead",
            box: [88, 454, 760, 96],
            role: "lead",
          }),
          text("远川科技 · 2025 年度经营复盘", { box: [88, 582, 620, 28], role: "caption" }),
          ...folio(6),
        ],
      ),
    ]),
  ],
);
