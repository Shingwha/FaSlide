import { chart, rect, text } from "@faslide/sdk";
import { formatNumber, planets } from "../lib/data";
import theme from "../theme";
import { dispatchSlide } from "../ui/frame";

export function scaleSlide() {
  return dispatchSlide({
    id: "size-and-moons",
    index: "06",
    label: "SCALE / 块头与家族",
    notes: "直径与卫星数量分开呈现，避免不同单位混在一张图里。",
    children: [
      text({ id: "scale-title", frame: [48, 84, 1000, 54], text: "块头与家族，不是一回事", textStyle: theme.textStyles.title }),
      text({ id: "scale-subtitle", frame: [48, 142, 1080, 28], text: "木星最大，土星拥有的已确认卫星数量最多。", textStyle: theme.textStyles.body }),
      chart({
        frame: [48, 198, 552, 356],
        type: "bar",
        title: "平均直径 / km",
        categories: planets.map((planet) => planet.name),
        series: [{ name: "Diameter (km)", values: planets.map((planet) => planet.diameterKm) }],
        style: theme.chartStyles.news,
        showLegend: false,
        showDataLabels: true,
      }),
      chart({
        frame: [632, 198, 568, 356],
        type: "column",
        title: "已确认卫星数量 / 颗",
        categories: planets.map((planet) => planet.name),
        series: [{ name: "Moons", values: planets.map((planet) => planet.moons) }],
        style: theme.chartStyles.news,
        showLegend: false,
        showDataLabels: true,
      }),
      rect({ id: "scale-callout", frame: [48, 582, 1152, 62], style: { fill: theme.colors.ink, stroke: { color: theme.colors.ink, width: 1.5 } } }),
      text({ id: "scale-callout-copy", frame: [72, 596, 1104, 34], text: `木星直径约为地球的 ${formatNumber(142984 / 12756, 1)} 倍；土星记录为 274 颗卫星。`, textStyle: { base: theme.textStyles.body, color: theme.colors.surface, fontWeight: "bold" }, verticalAnchor: "middle" }),
    ],
  });
}
