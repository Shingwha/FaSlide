import { chart, rect, text } from "@faslide/sdk";
import { formatNumber, innerPlanets, orbitalYears, outerPlanets } from "../lib/data";
import theme from "../theme";
import { dispatchSlide } from "../ui/frame";

export function orbitSlide() {
  return dispatchSlide({
    id: "orbital-periods",
    index: "04",
    label: "ORBITS / 公转周期",
    notes: "公转周期分为内侧与外侧行星两组，避免不同数量级挤在同一坐标轴。",
    children: [
      text({ id: "orbit-title", frame: [48, 84, 1000, 54], text: "一年，也有不同的长度", textStyle: theme.textStyles.title }),
      text({ id: "orbit-subtitle", frame: [48, 142, 1080, 28], text: "内侧用“地球日”，外侧用“地球年”，让两组数据各自说清。", textStyle: theme.textStyles.body }),
      chart({
        frame: [48, 198, 552, 356],
        type: "column",
        title: "内侧行星 / 地球日",
        categories: innerPlanets.map((planet) => planet.name),
        series: [{ name: "Orbital period (days)", values: innerPlanets.map((planet) => planet.orbitalDays) }],
        style: theme.chartStyles.news,
        showLegend: false,
        showDataLabels: true,
      }),
      chart({
        frame: [632, 198, 568, 356],
        type: "column",
        title: "外侧行星 / 地球年",
        categories: outerPlanets.map((planet) => planet.name),
        series: [{ name: "Orbital period (years)", values: outerPlanets.map((planet) => Number(orbitalYears(planet.orbitalDays).toFixed(2))) }],
        style: theme.chartStyles.news,
        showLegend: false,
        showDataLabels: true,
      }),
      rect({ id: "orbit-callout", frame: [48, 582, 1152, 62], style: { fill: theme.colors.soft, stroke: { color: theme.colors.ink, width: 1.5 } } }),
      text({ id: "orbit-callout-copy", frame: [72, 596, 1104, 34], text: `海王星的一年约 ${formatNumber(orbitalYears(59800), 1)} 个地球年；自 1846 年发现至今，它还没走完一圈。`, textStyle: { base: theme.textStyles.body, fontWeight: "bold" }, verticalAnchor: "middle" }),
    ],
  });
}
