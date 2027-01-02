import { chart, rect, roundRect, text } from "@faslide/sdk";
import { planets } from "../lib/data";
import theme from "../theme";
import { dispatchSlide } from "../ui/frame";

export function temperatureSlide() {
  return dispatchSlide({
    id: "temperature-distance",
    index: "05",
    label: "CLIMATE / 温度与距离",
    notes: "气泡图：横轴为日心距离，纵轴为平均温度，气泡面积代表行星直径。",
    children: [
      text({ id: "temperature-title", frame: [48, 84, 1000, 54], text: "更远，不一定更冷", textStyle: theme.textStyles.title }),
      text({ id: "temperature-subtitle", frame: [48, 142, 1080, 28], text: "金星比水星离太阳更远，平均温度却高出近 300°C。", textStyle: theme.textStyles.body }),
      chart({
        frame: [48, 194, 840, 430],
        type: "bubble",
        title: "平均温度 vs 日心距离（气泡大小 = 直径）",
        series: planets.map((planet) => ({
          name: planet.name,
          xValues: [planet.distanceMillionKm],
          values: [planet.meanTempC],
          sizeValues: [planet.diameterKm],
          color: planet.color,
        })),
        style: theme.chartStyles.news,
        showLegend: true,
        legendPosition: "bottom",
        showDataLabels: false,
        yAxis: { title: "平均温度 / °C", min: -250, max: 500 },
      }),
      rect({ id: "temperature-side-panel", frame: [920, 194, 280, 430], style: { fill: theme.colors.red, stroke: { color: theme.colors.ink, width: 1.5 } } }),
      text({ id: "temperature-side-label", frame: [944, 218, 232, 22], text: "THE OUTLIER", textStyle: { base: theme.textStyles.label, color: theme.colors.white } }),
      text({ id: "temperature-venus", frame: [944, 258, 232, 64], text: "464°C", textStyle: { base: theme.textStyles.metric, color: theme.colors.white, fontSize: 50 } }),
      text({ id: "temperature-venus-copy", frame: [944, 330, 232, 52], text: "金星平均温度", textStyle: { base: theme.textStyles.body, color: theme.colors.white, fontWeight: "bold" } }),
      text({ id: "temperature-mercury", frame: [944, 404, 232, 54], text: "167°C", textStyle: { base: theme.textStyles.metric, color: theme.colors.yellow, fontSize: 42 } }),
      text({ id: "temperature-mercury-copy", frame: [944, 466, 232, 52], text: "水星平均温度", textStyle: { base: theme.textStyles.body, color: theme.colors.white } }),
      roundRect({
        id: "temperature-takeaway",
        frame: [944, 548, 232, 50],
        style: { fill: theme.colors.surface, stroke: { color: theme.colors.ink, width: 1 }, borderRadius: 0 },
        textFrame: {
          padding: 10, text: "距离不是唯一变量", textStyle: { base: theme.textStyles.small, color: theme.colors.ink, fontWeight: "bold" }, textAlign: "center", verticalAnchor: "middle" },
        animation: { effect: "fade", start: "afterPrevious", duration: 300 },
      }),
    ],
  });
}
