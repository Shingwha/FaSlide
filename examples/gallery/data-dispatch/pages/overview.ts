import { ellipse, rect, roundRect, text } from "@faslide/sdk";
import { libraryIcon } from "@faslide/sdk/icons";
import { planets } from "../lib/data";
import theme from "../theme";
import { dispatchSlide } from "../ui/frame";

const METRICS = [
  { label: "PLANETS", value: "8", note: "本次统计排除月球与冥王星", color: theme.colors.blue },
  { label: "SHORTEST DAY", value: "9.9 h", note: "木星自转一周只需 9.9 小时", color: theme.colors.red },
  { label: "HOTTEST MEAN", value: "464°C", note: "金星平均温度高于水星", color: theme.colors.red },
  { label: "LONGEST YEAR", value: "59,800 d", note: "海王星公转一周约 164 地球年", color: theme.colors.green },
];

export function overviewSlide() {
  return dispatchSlide({
    id: "overview",
    index: "02",
    label: "THE BRIEF / 八颗行星，八种时间",
    notes: "概览：八颗行星、最短一天、最高平均温度、最长一年。",
    children: [
      text({ id: "overview-title", frame: [48, 84, 1000, 54], text: "八颗行星，八种时间", textStyle: theme.textStyles.title }),
      text({ id: "overview-subtitle", frame: [48, 142, 1080, 28], text: "同一张事实表里，藏着完全不同的时钟、轨道与气候。", textStyle: theme.textStyles.body }),
      ...METRICS.flatMap((metric, index) => [
        rect({ id: `overview-card-shadow-${index}`, frame: [56 + index * 288, 202, 264, 208], style: { fill: theme.colors.ink, stroke: "none" } }),
        roundRect({
          id: `overview-card-${index}`,
          frame: [48 + index * 288, 194, 264, 208],
          style: { fill: theme.colors.surface, stroke: { color: theme.colors.ink, width: 1.5 }, borderRadius: 0 },
          animation: { effect: "fade", duration: 260, delay: index * 90 },
        }),
        text({ id: `overview-card-label-${index}`, frame: [66 + index * 288, 212, 228, 22], text: metric.label, textStyle: theme.textStyles.label }),
        text({ id: `overview-card-value-${index}`, frame: [66 + index * 288, 252, 228, 66], text: metric.value, textStyle: { base: theme.textStyles.metric, color: metric.color, fontSize: metric.value.length > 6 ? 38 : 48 } }),
        text({ id: `overview-card-note-${index}`, frame: [66 + index * 288, 336, 228, 48], text: metric.note, textStyle: theme.textStyles.small }),
      ]),
      rect({ id: "overview-guide", frame: [48, 446, 1152, 176], style: { fill: theme.colors.ink, stroke: { color: theme.colors.ink, width: 1.5 } } }),
      libraryIcon({ icon: "clock", frame: [76, 474, 48, 48], style: { stroke: { color: theme.colors.yellow, width: 1.6 } } }),
      text({ id: "overview-guide-title-1", frame: [140, 470, 280, 28], text: "CLOCKS / 时钟", textStyle: { base: theme.textStyles.body, color: theme.colors.surface, fontWeight: "bold" } }),
      text({ id: "overview-guide-copy-1", frame: [140, 506, 280, 84], text: "自转周期决定一天有多长，公转周期决定一年有多长。", textStyle: { base: theme.textStyles.small, color: theme.colors.surface } }),
      libraryIcon({ icon: "globe", frame: [468, 474, 48, 48], style: { stroke: { color: theme.colors.yellow, width: 1.6 } } }),
      text({ id: "overview-guide-title-2", frame: [532, 470, 280, 28], text: "ORBITS / 轨道", textStyle: { base: theme.textStyles.body, color: theme.colors.surface, fontWeight: "bold" } }),
      text({ id: "overview-guide-copy-2", frame: [532, 506, 280, 84], text: "距离太阳越远，公转周期通常越长，但温度还受大气影响。", textStyle: { base: theme.textStyles.small, color: theme.colors.surface } }),
      libraryIcon({ icon: "thermometer", frame: [860, 474, 48, 48], style: { stroke: { color: theme.colors.yellow, width: 1.6 } } }),
      text({ id: "overview-guide-title-3", frame: [924, 470, 240, 28], text: "CLIMATE / 气候", textStyle: { base: theme.textStyles.body, color: theme.colors.surface, fontWeight: "bold" } }),
      text({ id: "overview-guide-copy-3", frame: [924, 506, 240, 84], text: "平均温度不是最高温，也不是地球表面的直接体感。", textStyle: { base: theme.textStyles.small, color: theme.colors.surface } }),
      ...planets.map((planet, index) => ellipse({ id: `overview-dot-${planet.id}`, frame: [80 + index * 142, 640, 10, 10], style: { fill: planet.color, stroke: "none" } })),
    ],
  });
}
