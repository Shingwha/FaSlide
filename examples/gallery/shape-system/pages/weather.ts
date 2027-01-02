import { path, text, type AuthorChild } from "@faslide/sdk";
import { box, dot } from "../lib/draw";
import { renderIcon, type IconName } from "../lib/icons";
import theme from "../theme";
import { shotSlide } from "../ui/frame";

export function weatherSlide() {
  const hourly: readonly { time: string; icon: IconName; temp: string; accent: "amber" | "blue" }[] = [
    { time: "NOW", icon: "sun", temp: "24°", accent: "amber" },
    { time: "14:00", icon: "sun", temp: "25°", accent: "amber" },
    { time: "15:00", icon: "cloud", temp: "24°", accent: "blue" },
    { time: "16:00", icon: "cloud", temp: "23°", accent: "blue" },
    { time: "17:00", icon: "sun", temp: "22°", accent: "amber" },
  ];
  const daily: readonly { day: string; icon: IconName; high: string; start: number; width: number; accent: "blue" | "amber" | "mint" | "coral" }[] = [
    { day: "Mon", icon: "sun", high: "26°", start: 34, width: 72, accent: "blue" },
    { day: "Tue", icon: "cloud", high: "24°", start: 24, width: 62, accent: "amber" },
    { day: "Wed", icon: "cloud", high: "21°", start: 14, width: 52, accent: "mint" },
    { day: "Thu", icon: "sun", high: "23°", start: 20, width: 58, accent: "coral" },
  ];

  const nodes: AuthorChild[] = [
    box("weather-panel", 64, 218, 952, 764, {
      fill: {
        kind: "linearGradient",
        angle: 90,
        stops: [
          { position: 0, color: "#E3EDFF" },
          { position: 1, color: "#F5F9FF" },
        ],
      },
      radius: 44,
    }),

    // phone
    box("phone-shadow", 170, 250, 372, 724, { fill: "#D8E4F5", radius: 56 }),
    box("phone-body", 160, 242, 372, 724, { fill: theme.colors.surface!, stroke: "#D2DEEE", width: 2.5, radius: 56 }),
    box("phone-screen", 172, 254, 348, 700, { fill: "#F2F7FF", radius: 44 }),
    // status bar
    text({ id: "weather-time", frame: [194, 268, 70, 20], text: "9:41", textStyle: { fontFamily: theme.fonts.display, fontSize: 14, lineHeight: 1.2, color: theme.colors.ink! } }),
    ...[[430, 278, 4, 8], [437, 274, 4, 12], [444, 270, 4, 16], [451, 266, 4, 20]].map(([x, y, w, h], index) => box(`weather-signal-${index}`, x!, y!, w!, h!, { fill: theme.colors.ink!, radius: 2 })),
    box("weather-battery", 480, 270, 26, 14, { stroke: theme.colors.ink!, width: 2, radius: 4 }),
    box("weather-battery-fill", 483, 273, 16, 8, { fill: theme.colors.ink!, radius: 2 }),

    // hero card
    box("weather-hero", 184, 296, 324, 272, {
      fill: {
        kind: "linearGradient",
        angle: 115,
        stops: [
          { position: 0, color: "#2F6BFF" },
          { position: 1, color: "#6FA8FF" },
        ],
      },
      radius: 34,
    }),
    text({ id: "weather-city", frame: [206, 316, 180, 30], text: "Lisbon", textStyle: { fontFamily: theme.fonts.body, fontSize: 22, lineHeight: 1.3, color: "#FFFFFF", fontWeight: "bold" } }),
    text({ id: "weather-date", frame: [206, 348, 200, 18], text: "Monday, 24 March", textStyle: { fontFamily: theme.fonts.body, fontSize: 12, lineHeight: 1.4, color: "#DCE8FF" } }),
    ...renderIcon("cloud", { id: "weather-hero-icon", x: 398, y: 340, size: 96, line: "#FFFFFF", fill: "#F7FAFF", accent: "#FFD166", accent2: "#FFB020" }),
    text({ id: "weather-temp", frame: [200, 388, 240, 104], text: "24°", textStyle: { fontFamily: theme.fonts.display, fontSize: 92, lineHeight: 1.0, color: "#FFFFFF" } }),
    text({ id: "weather-condition", frame: [208, 488, 160, 24], text: "Sunny", textStyle: { fontFamily: theme.fonts.body, fontSize: 18, lineHeight: 1.3, color: "#FFFFFF", fontWeight: "bold" } }),
    text({ id: "weather-highlow", frame: [208, 516, 160, 20], text: "H 27°   L 18°", textStyle: { fontFamily: theme.fonts.display, fontSize: 13, lineHeight: 1.3, color: "#DCE8FF", letterSpacing: 1 } }),
    box("weather-feels", 382, 500, 112, 28, { fill: { color: "#FFFFFF", opacity: 0.22 }, radius: 14 }),
    text({ id: "weather-feels-text", frame: [382, 507, 112, 18], text: "Feels like 25°", textStyle: { fontFamily: theme.fonts.body, fontSize: 11, lineHeight: 1.2, color: "#FFFFFF" }, textAlign: "center" }),

    // hourly card
    box("weather-hourly", 184, 584, 324, 108, { fill: theme.colors.surface!, stroke: theme.colors.line!, width: 1.5, radius: 28 }),
    ...hourly.flatMap((entry, index) => {
      const x = 194 + index * 61;
      return [
        text({ id: `weather-hour-time-${index}`, frame: [x, 598, 60, 16], text: entry.time, textStyle: { base: theme.textStyles.label, fontSize: 9, letterSpacing: 1 }, textAlign: "center" }),
        ...renderIcon(entry.icon, {
          id: `weather-hour-icon-${index}`,
          x: x + 15,
          y: 618,
          size: 30,
          line: theme.colors.ink!,
          fill: theme.colors.surface!,
          accent: entry.accent === "amber" ? theme.colors.amber! : theme.colors.blue!,
          accent2: entry.accent === "amber" ? theme.colors.coral! : theme.colors.amber!,
        }),
        text({ id: `weather-hour-temp-${index}`, frame: [x, 654, 60, 22], text: entry.temp, textStyle: { fontFamily: theme.fonts.display, fontSize: 14, lineHeight: 1.3, color: theme.colors.ink! }, textAlign: "center" }),
      ];
    }),

    // 7-day card
    box("weather-daily", 184, 706, 324, 190, { fill: theme.colors.surface!, stroke: theme.colors.line!, width: 1.5, radius: 28 }),
    text({ id: "weather-daily-label", frame: [204, 720, 200, 16], text: "7-DAY FORECAST", textStyle: { base: theme.textStyles.label, fontSize: 9, letterSpacing: 1.4 } }),
    ...daily.flatMap((entry, index) => {
      const y = 744 + index * 34;
      return [
        text({ id: `weather-day-${index}`, frame: [204, y + 4, 44, 20], text: entry.day, textStyle: { fontFamily: theme.fonts.body, fontSize: 13, lineHeight: 1.3, color: theme.colors.ink!, fontWeight: "bold" } }),
        ...renderIcon(entry.icon, {
          id: `weather-day-icon-${index}`,
          x: 252,
          y: y,
          size: 24,
          line: theme.colors.ink!,
          fill: theme.colors.surface!,
          accent: entry.icon === "sun" ? theme.colors.amber! : theme.colors.blue!,
          accent2: entry.icon === "sun" ? theme.colors.coral! : theme.colors.amber!,
        }),
        box(`weather-range-track-${index}`, 288, y + 8, 126, 8, { fill: "#EDF1F7", radius: 4 }),
        box(`weather-range-fill-${index}`, 288 + entry.start, y + 8, entry.width, 8, { fill: theme.colors[entry.accent]!, radius: 4 }),
        text({ id: `weather-high-${index}`, frame: [424, y + 2, 36, 20], text: entry.high, textStyle: { fontFamily: theme.fonts.display, fontSize: 12, lineHeight: 1.3, color: theme.colors.ink! }, textAlign: "right" }),
      ];
    }),

    // tab bar
    box("weather-tab-active", 194, 902, 64, 38, { fill: theme.colors.blue!, radius: 19 }),
    ...renderIcon("home", { id: "weather-tab-home", x: 214, y: 909, size: 24, line: "#FFFFFF", fill: theme.colors.blue!, accent: "#FFFFFF", accent2: "#FFFFFF" }),
    ...renderIcon("search", { id: "weather-tab-search", x: 294, y: 909, size: 24, line: theme.colors.muted!, fill: "#F2F7FF", accent: theme.colors.muted!, accent2: theme.colors.muted! }),
    ...renderIcon("calendar", { id: "weather-tab-cal", x: 374, y: 909, size: 24, line: theme.colors.muted!, fill: "#F2F7FF", accent: theme.colors.muted!, accent2: theme.colors.muted! }),
    ...renderIcon("user", { id: "weather-tab-user", x: 454, y: 909, size: 24, line: theme.colors.muted!, fill: "#F2F7FF", accent: theme.colors.muted!, accent2: theme.colors.muted! }),

    // right detail cards
    box("weather-uv", 632, 296, 320, 150, { fill: theme.colors.surface!, stroke: theme.colors.line!, width: 1.5, radius: 28 }),
    text({ id: "weather-uv-label", frame: [656, 316, 200, 18], text: "UV INDEX", textStyle: theme.textStyles.label }),
    text({ id: "weather-uv-value", frame: [656, 340, 120, 54], text: "6", textStyle: { base: theme.textStyles.metric, fontSize: 48 } }),
    text({ id: "weather-uv-sub", frame: [656, 396, 180, 22], text: "Moderate · wear SPF", textStyle: { base: theme.textStyles.small, fontSize: 13 } }),
    ...renderIcon("sun", { id: "weather-uv-icon", x: 902, y: 310, size: 32, line: theme.colors.ink!, fill: theme.colors.surface!, accent: theme.colors.amber!, accent2: theme.colors.coral! }),
    ...[0, 1, 2, 3, 4].map((index) => box(`weather-uv-seg-${index}`, 800 + index * 27, 352, 20, 10, { fill: index < 3 ? theme.colors.amber! : theme.colors.line!, radius: 5 })),
    text({ id: "weather-uv-scale", frame: [800, 368, 130, 16], text: "0 — 11", textStyle: { base: theme.textStyles.label, fontSize: 9, letterSpacing: 1.2 } }),

    box("weather-wind", 632, 466, 320, 150, { fill: theme.colors.surface!, stroke: theme.colors.line!, width: 1.5, radius: 28 }),
    text({ id: "weather-wind-label", frame: [656, 486, 200, 18], text: "WIND", textStyle: theme.textStyles.label }),
    text({ id: "weather-wind-value", frame: [656, 510, 220, 48], text: "12 km/h", textStyle: { base: theme.textStyles.metric, fontSize: 40 } }),
    text({ id: "weather-wind-sub", frame: [656, 566, 200, 22], text: "NW · gentle breeze", textStyle: { base: theme.textStyles.small, fontSize: 13 } }),
    ...[[880, 512, 40], [864, 532, 62], [892, 552, 32]].map(([x, y, length], index) => path({
      id: `weather-wind-line-${index}`,
      frame: [x!, y! - 12, length! + 12, 24],
      viewBox: { width: length! + 12, height: 24 },
      commands: [
        { type: "M", x: 0, y: 12 },
        { type: "L", x: length!, y: 12 },
        { type: "C", c1x: length! + 12, c1y: 12, c2x: length! + 12, c2y: 0, x: length! + 2, y: 0 },
      ],
      style: { fill: "none", stroke: { color: theme.colors.blue!, width: 4, linecap: "round" } },
    })),

    box("weather-sunrise", 632, 636, 320, 150, { fill: theme.colors.surface!, stroke: theme.colors.line!, width: 1.5, radius: 28 }),
    text({ id: "weather-sunrise-label", frame: [656, 656, 200, 18], text: "SUNRISE", textStyle: theme.textStyles.label }),
    text({ id: "weather-sunrise-value", frame: [656, 680, 200, 48], text: "06:42", textStyle: { base: theme.textStyles.metric, fontSize: 40 } }),
    text({ id: "weather-sunrise-sub", frame: [656, 736, 200, 22], text: "Sunset 19:18", textStyle: { base: theme.textStyles.small, fontSize: 13 } }),
    dot("weather-sunrise-sun", 894, 710, 20, 20, theme.colors.amber!),
    ...[[894, 674, 894, 682], [894, 738, 894, 746], [858, 710, 866, 710], [922, 710, 930, 710]].map(([x1, y1, x2, y2], index) => path({
      id: `weather-sunrise-ray-${index}`,
      frame: [Math.min(x1!, x2!) - 2, Math.min(y1!, y2!) - 2, Math.abs(x2! - x1!) + 4, Math.abs(y2! - y1!) + 4],
      viewBox: { width: Math.abs(x2! - x1!) + 4, height: Math.abs(y2! - y1!) + 4 },
      commands: [{ type: "M", x: 2, y: 2 }, { type: "L", x: Math.abs(x2! - x1!) + 2, y: Math.abs(y2! - y1!) + 2 }],
      style: { fill: "none", stroke: { color: theme.colors.amber!, width: 3, linecap: "round" } },
    })),
    box("weather-sunrise-horizon", 856, 736, 78, 4, { fill: theme.colors.ink!, radius: 2 }),

    box("weather-toast", 632, 812, 320, 56, { fill: theme.colors.surface!, stroke: theme.colors.line!, width: 1.5, radius: 28 }),
    dot("weather-toast-icon-bg", 664, 840, 16, 16, theme.colors.blueSoft!),
    ...renderIcon("cloud", { id: "weather-toast-icon", x: 652, y: 828, size: 24, line: theme.colors.blue!, fill: theme.colors.blueSoft!, accent: theme.colors.amber!, accent2: theme.colors.amber! }),
    text({ id: "weather-toast-text", frame: [692, 830, 240, 22], text: "Next rain in 2h 15m", textStyle: { fontFamily: theme.fonts.body, fontSize: 14, lineHeight: 1.4, color: theme.colors.ink!, fontWeight: "bold" } }),

    text({ id: "weather-caption", frame: [632, 946, 260, 18], text: "WEATHER APP / 80+ NATIVE SHAPES", textStyle: { base: theme.textStyles.label, fontSize: 11, letterSpacing: 1.4 } }),
    text({ id: "weather-caption-right", frame: [852, 946, 128, 18], text: "APP UI 01", textStyle: { base: theme.textStyles.label, fontSize: 11, letterSpacing: 1.4 }, textAlign: "right" }),
  ];

  return shotSlide({
    id: "weather",
    index: "07",
    kicker: "06 / APP UI",
    title: "A forecast from pills",
    subtitle: "手机天气界面：卡片、图标、渐变与数据条都是形状。",
    notes: [
      "Weather app mockup: phone frame, gradient hero card, hourly strip, 7-day forecast bars, tab bar and three floating detail cards.",
      "All icons are the same native icon set used on the icon grid page.",
    ].join("\n"),
    children: nodes,
  });
}
