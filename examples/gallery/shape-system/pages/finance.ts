import { path, text, type AuthorChild } from "@faslide/sdk";
import { donutSegment } from "../lib/charts";
import { box, dot } from "../lib/draw";
import { renderIcon } from "../lib/icons";
import theme from "../theme";
import { shotSlide } from "../ui/frame";

export function financeSlide() {
  const bars: readonly { day: string; height: number; active?: boolean; value?: string }[] = [
    { day: "Mon", height: 62 },
    { day: "Tue", height: 92 },
    { day: "Wed", height: 48 },
    { day: "Thu", height: 118, active: true, value: "$118" },
    { day: "Fri", height: 78 },
    { day: "Sat", height: 104 },
    { day: "Sun", height: 66 },
  ];
  const donut = [
    { label: "Design", pct: "42%", value: 42, color: theme.colors.blue! },
    { label: "Travel", pct: "26%", value: 26, color: theme.colors.coral! },
    { label: "Food", pct: "18%", value: 18, color: theme.colors.amber! },
    { label: "Other", pct: "14%", value: 14, color: theme.colors.mint! },
  ];
  let angle = -90;
  const segments = donut.map((entry, index) => {
    const sweep = (entry.value / 100) * 360;
    const node = donutSegment(`finance-donut-${index}`, 700, 692, 78, 54, angle + 2, angle + sweep - 2, entry.color);
    angle += sweep;
    return node;
  });

  const transactions: readonly { name: string; sub: string; amount: string; icon: "compass" | "coffee" | "wallet"; tone: "blue" | "coral" | "mint" }[] = [
    { name: "Figma", sub: "Design tools", amount: "-$24.00", icon: "compass", tone: "blue" },
    { name: "Coffee Lab", sub: "Food & drink", amount: "-$8.50", icon: "coffee", tone: "coral" },
    { name: "Salary", sub: "Income", amount: "+$3,200.00", icon: "wallet", tone: "mint" },
  ];

  const nodes: AuthorChild[] = [
    box("finance-panel", 64, 218, 952, 764, { fill: "#EDF2F8", radius: 44 }),
    box("finance-window", 92, 244, 896, 716, { fill: theme.colors.surface!, stroke: theme.colors.line!, width: 1.5, radius: 28 }),
    // sidebar
    box("finance-sidebar", 92, 244, 96, 716, { fill: theme.colors.ink!, radius: 28 }),
    box("finance-sidebar-fill", 150, 244, 38, 716, { fill: theme.colors.ink! }),
    dot("finance-logo-a", 132, 280, 6, 6, theme.colors.blue!),
    dot("finance-logo-b", 148, 280, 6, 6, theme.colors.coral!),
    dot("finance-logo-c", 132, 296, 6, 6, theme.colors.amber!),
    dot("finance-logo-d", 148, 296, 6, 6, theme.colors.mint!),
    box("finance-nav-active", 106, 340, 68, 44, { fill: theme.colors.blue!, radius: 14 }),
    ...renderIcon("home", { id: "finance-nav-home", x: 128, y: 350, size: 24, line: "#FFFFFF", fill: theme.colors.blue!, accent: "#FFFFFF", accent2: "#FFFFFF" }),
    ...renderIcon("chart", { id: "finance-nav-chart", x: 128, y: 412, size: 24, line: theme.colors.lightMuted!, fill: theme.colors.ink!, accent: theme.colors.lightMuted!, accent2: theme.colors.lightMuted! }),
    ...renderIcon("wallet", { id: "finance-nav-wallet", x: 128, y: 472, size: 24, line: theme.colors.lightMuted!, fill: theme.colors.ink!, accent: theme.colors.lightMuted!, accent2: theme.colors.lightMuted! }),
    ...renderIcon("sliders", { id: "finance-nav-sliders", x: 128, y: 532, size: 24, line: theme.colors.lightMuted!, fill: theme.colors.ink!, accent: theme.colors.lightMuted!, accent2: theme.colors.lightMuted! }),
    ...renderIcon("user", { id: "finance-nav-user", x: 128, y: 888, size: 24, line: theme.colors.lightMuted!, fill: theme.colors.ink!, accent: theme.colors.lightMuted!, accent2: theme.colors.lightMuted! }),

    // header
    text({ id: "finance-heading", frame: [212, 266, 260, 38], text: "Overview", textStyle: { fontFamily: theme.fonts.display, fontSize: 26, lineHeight: 1.2, color: theme.colors.ink! } }),
    text({ id: "finance-date", frame: [212, 306, 260, 18], text: "Monday, 24 March", textStyle: theme.textStyles.tiny }),
    box("finance-search", 688, 270, 164, 34, { fill: theme.colors.tint!, radius: 17 }),
    ...renderIcon("search", { id: "finance-search-icon", x: 702, y: 279, size: 16, line: theme.colors.muted!, fill: theme.colors.tint!, accent: theme.colors.muted!, accent2: theme.colors.muted! }),
    text({ id: "finance-search-text", frame: [724, 278, 120, 18], text: "Search", textStyle: { base: theme.textStyles.tiny } }),
    ...renderIcon("bell", { id: "finance-bell", x: 868, y: 273, size: 26, line: theme.colors.ink!, fill: theme.colors.surface!, accent: theme.colors.coral!, accent2: theme.colors.coral! }),
    dot("finance-avatar", 942, 287, 18, 18, theme.colors.lilac!),
    text({ id: "finance-avatar-text", frame: [924, 277, 36, 20], text: "A", textStyle: { fontFamily: theme.fonts.display, fontSize: 15, lineHeight: 1.3, color: "#FFFFFF" }, textAlign: "center" }),

    // balance card
    box("finance-balance", 212, 330, 380, 180, { fill: theme.colors.ink!, radius: 28 }),
    text({ id: "finance-balance-label", frame: [236, 350, 200, 16], text: "TOTAL BALANCE", textStyle: { base: theme.textStyles.label, fontSize: 10, color: theme.colors.lightMuted!, letterSpacing: 1.4 } }),
    text({ id: "finance-balance-value", frame: [234, 370, 340, 52], text: "$12,480.50", textStyle: { fontFamily: theme.fonts.display, fontSize: 42, lineHeight: 1.1, color: "#FFFFFF" } }),
    box("finance-delta", 236, 440, 72, 26, { fill: theme.colors.mint!, radius: 13 }),
    text({ id: "finance-delta-text", frame: [236, 446, 72, 18], text: "+8.2%", textStyle: { fontFamily: theme.fonts.display, fontSize: 12, lineHeight: 1.2, color: theme.colors.ink! }, textAlign: "center" }),
    text({ id: "finance-delta-sub", frame: [320, 444, 120, 18], text: "vs last month", textStyle: { fontFamily: theme.fonts.body, fontSize: 12, lineHeight: 1.3, color: theme.colors.lightMuted! } }),
    ...renderIcon("card", { id: "finance-card-icon", x: 520, y: 350, size: 40, line: "#FFFFFF", fill: theme.colors.darkSurface!, accent: theme.colors.mint!, accent2: theme.colors.mint! }),
    path({
      id: "finance-spark",
      frame: [466, 396, 112, 76],
      viewBox: { width: 112, height: 76 },
      commands: [
        { type: "M", x: 6, y: 62 },
        { type: "L", x: 26, y: 46 },
        { type: "L", x: 46, y: 54 },
        { type: "L", x: 66, y: 28 },
        { type: "L", x: 86, y: 38 },
        { type: "L", x: 106, y: 10 },
      ],
      style: { fill: "none", stroke: { color: theme.colors.mint!, width: 3.5, linecap: "round", linejoin: "round" } },
    }),
    dot("finance-spark-dot", 572, 406, 5, 5, theme.colors.mint!, { stroke: theme.colors.ink!, width: 2 }),

    // stat cards
    box("finance-income", 608, 330, 180, 180, { fill: "#F7FAFD", stroke: theme.colors.line!, width: 1.5, radius: 28 }),
    box("finance-income-chip", 628, 350, 40, 40, { fill: theme.colors.blueSoft!, radius: 13 }),
    ...renderIcon("arrowUp", { id: "finance-income-icon", x: 636, y: 358, size: 24, line: theme.colors.blue!, fill: theme.colors.blueSoft!, accent: theme.colors.blue!, accent2: theme.colors.blue! }),
    text({ id: "finance-income-label", frame: [628, 404, 140, 16], text: "INCOME", textStyle: { base: theme.textStyles.label, fontSize: 9, letterSpacing: 1.4 } }),
    text({ id: "finance-income-value", frame: [628, 424, 150, 34], text: "$8,240", textStyle: { fontFamily: theme.fonts.display, fontSize: 26, lineHeight: 1.2, color: theme.colors.ink! } }),
    text({ id: "finance-income-sub", frame: [628, 464, 140, 18], text: "+12.4% this month", textStyle: { fontFamily: theme.fonts.body, fontSize: 11, lineHeight: 1.3, color: theme.colors.mint! } }),

    box("finance-spend", 800, 330, 180, 180, { fill: "#F7FAFD", stroke: theme.colors.line!, width: 1.5, radius: 28 }),
    box("finance-spend-chip", 820, 350, 40, 40, { fill: theme.colors.coralSoft!, radius: 13 }),
    ...renderIcon("arrowDown", { id: "finance-spend-icon", x: 828, y: 358, size: 24, line: theme.colors.coral!, fill: theme.colors.coralSoft!, accent: theme.colors.coral!, accent2: theme.colors.coral! }),
    text({ id: "finance-spend-label", frame: [820, 404, 140, 16], text: "SPENDING", textStyle: { base: theme.textStyles.label, fontSize: 9, letterSpacing: 1.4 } }),
    text({ id: "finance-spend-value", frame: [820, 424, 150, 34], text: "$3,120", textStyle: { fontFamily: theme.fonts.display, fontSize: 26, lineHeight: 1.2, color: theme.colors.ink! } }),
    text({ id: "finance-spend-sub", frame: [820, 464, 140, 18], text: "On track", textStyle: { fontFamily: theme.fonts.body, fontSize: 11, lineHeight: 1.3, color: theme.colors.muted! } }),

    // spending chart
    box("finance-chart-card", 212, 530, 380, 260, { fill: "#F7FAFD", stroke: theme.colors.line!, width: 1.5, radius: 28 }),
    text({ id: "finance-chart-title", frame: [236, 548, 200, 24], text: "Spending", textStyle: { fontFamily: theme.fonts.body, fontSize: 16, lineHeight: 1.4, color: theme.colors.ink!, fontWeight: "bold" } }),
    text({ id: "finance-chart-sub", frame: [236, 572, 200, 18], text: "Last 7 days", textStyle: theme.textStyles.tiny }),
    box("finance-chart-pill", 500, 550, 68, 26, { fill: theme.colors.surface!, stroke: theme.colors.line!, width: 1.5, radius: 13 }),
    text({ id: "finance-chart-pill-text", frame: [500, 556, 68, 16], text: "Weekly", textStyle: { base: theme.textStyles.tiny, fontSize: 11 }, textAlign: "center" }),
    ...bars.flatMap((entry, index) => {
      const x = 258 + index * 44;
      return [
        box(`finance-bar-${index}`, x, 756 - entry.height, 24, entry.height, { fill: entry.active ? theme.colors.blue! : "#DCE6F5", radius: 8 }),
        text({ id: `finance-bar-label-${index}`, frame: [x - 8, 764, 40, 16], text: entry.day, textStyle: { base: theme.textStyles.tiny, fontSize: 10 }, textAlign: "center" }),
        ...(entry.value ? [text({ id: `finance-bar-value-${index}`, frame: [x - 14, 756 - entry.height - 22, 52, 18], text: entry.value, textStyle: { fontFamily: theme.fonts.display, fontSize: 12, lineHeight: 1.2, color: theme.colors.ink! }, textAlign: "center" })] : []),
      ];
    }),

    // categories donut
    box("finance-cat-card", 608, 530, 372, 260, { fill: "#F7FAFD", stroke: theme.colors.line!, width: 1.5, radius: 28 }),
    text({ id: "finance-cat-title", frame: [632, 548, 200, 24], text: "Categories", textStyle: { fontFamily: theme.fonts.body, fontSize: 16, lineHeight: 1.4, color: theme.colors.ink!, fontWeight: "bold" } }),
    text({ id: "finance-cat-sub", frame: [632, 572, 200, 18], text: "This week", textStyle: theme.textStyles.tiny }),
    ...segments,
    text({ id: "finance-cat-center", frame: [660, 676, 80, 32], text: "42%", textStyle: { fontFamily: theme.fonts.display, fontSize: 24, lineHeight: 1.2, color: theme.colors.ink! }, textAlign: "center" }),
    text({ id: "finance-cat-center-sub", frame: [660, 708, 80, 16], text: "Design", textStyle: { base: theme.textStyles.tiny, fontSize: 11 }, textAlign: "center" }),
    ...donut.flatMap((entry, index) => {
      const y = 626 + index * 36;
      return [
        dot(`finance-legend-dot-${index}`, 812, y + 10, 5, 5, entry.color),
        text({ id: `finance-legend-label-${index}`, frame: [826, y, 90, 20], text: entry.label, textStyle: { fontFamily: theme.fonts.body, fontSize: 13, lineHeight: 1.4, color: theme.colors.ink! } }),
        text({ id: `finance-legend-pct-${index}`, frame: [916, y, 42, 20], text: entry.pct, textStyle: { fontFamily: theme.fonts.display, fontSize: 13, lineHeight: 1.3, color: theme.colors.ink! }, textAlign: "right" }),
      ];
    }),

    // transactions
    box("finance-recent", 212, 810, 768, 126, { fill: "#F7FAFD", stroke: theme.colors.line!, width: 1.5, radius: 24 }),
    text({ id: "finance-recent-label", frame: [236, 824, 300, 16], text: "RECENT TRANSACTIONS", textStyle: { base: theme.textStyles.label, fontSize: 9, letterSpacing: 1.4 } }),
    ...transactions.flatMap((entry, index) => {
      const x = 236 + index * 248;
      return [
        box(`finance-tx-chip-${index}`, x, 852, 40, 40, { fill: theme.colors[`${entry.tone}Soft` as "blueSoft" | "coralSoft" | "mintSoft"]!, radius: 13 }),
        ...renderIcon(entry.icon, {
          id: `finance-tx-icon-${index}`,
          x: x + 8,
          y: 860,
          size: 24,
          line: theme.colors.ink!,
          fill: theme.colors[`${entry.tone}Soft` as "blueSoft" | "coralSoft" | "mintSoft"]!,
          accent: theme.colors[entry.tone]!,
          accent2: theme.colors[entry.tone]!,
        }),
        text({ id: `finance-tx-name-${index}`, frame: [x + 52, 846, 130, 22], text: entry.name, textStyle: { fontFamily: theme.fonts.body, fontSize: 14, lineHeight: 1.4, color: theme.colors.ink!, fontWeight: "bold" } }),
        text({ id: `finance-tx-sub-${index}`, frame: [x + 52, 870, 130, 16], text: entry.sub, textStyle: { base: theme.textStyles.tiny, fontSize: 11 } }),
        text({ id: `finance-tx-amount-${index}`, frame: [x + 136, 858, 84, 20], text: entry.amount, textStyle: { fontFamily: theme.fonts.display, fontSize: 13, lineHeight: 1.3, color: entry.amount.startsWith("+") ? theme.colors.mint! : theme.colors.ink! }, textAlign: "right" }),
      ];
    }),

  ];

  return shotSlide({
    id: "finance",
    index: "08",
    kicker: "07 / DASHBOARD",
    title: "Numbers, neatly stacked",
    subtitle: "一个桌面端数据面板：卡片、图表、列表与图标。",
    notes: [
      "Finance dashboard mockup: sidebar, balance card with sparkline, stat cards, weekly bar chart, a donut chart built from arc paths, and recent transactions.",
      "The donut segments are native Bézier arc paths; no charts or images are embedded.",
    ].join("\n"),
    children: nodes,
  });
}
