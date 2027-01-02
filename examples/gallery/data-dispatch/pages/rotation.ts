import { chart, rect, roundRect, text } from "@faslide/sdk";
import { formatNumber, planets, rotationDays } from "../lib/data";
import theme from "../theme";
import { dispatchSlide } from "../ui/frame";

export function rotationSlide() {
  return dispatchSlide({
    id: "rotation-periods",
    index: "03",
    label: "CLOCKS / 自转周期",
    notes: "自转周期柱状图使用绝对值；金星与天王星为逆行自转，单独标注。",
    children: [
      text({ id: "rotation-title", frame: [48, 84, 1000, 54], text: "一天，可以短到 9.9 小时", textStyle: theme.textStyles.title }),
      text({ id: "rotation-subtitle", frame: [48, 142, 1080, 28], text: "木星转得最快；金星的一次自转，比它的一年还长。", textStyle: theme.textStyles.body }),
      chart({
        frame: [48, 194, 760, 430],
        type: "bar",
        title: "自转周期 / 小时（绝对值）",
        categories: planets.map((planet) => planet.name),
        series: [{ name: "Rotation period (h)", values: planets.map((planet) => Math.abs(planet.rotationHours)) }],
        style: theme.chartStyles.news,
        showLegend: false,
        showDataLabels: true,
      }),
      rect({ id: "rotation-side-panel", frame: [840, 194, 360, 430], style: { fill: theme.colors.ink, stroke: { color: theme.colors.ink, width: 1.5 } } }),
      text({ id: "rotation-side-label", frame: [868, 218, 304, 22], text: "FASTEST / SLOWEST", textStyle: { base: theme.textStyles.label, color: theme.colors.yellow } }),
      text({ id: "rotation-fast-value", frame: [868, 258, 304, 62], text: "9.9 h", textStyle: { base: theme.textStyles.metric, color: theme.colors.surface, fontSize: 54 } }),
      text({ id: "rotation-fast-copy", frame: [868, 326, 304, 48], text: "木星：太阳系最短的一天", textStyle: { base: theme.textStyles.body, color: theme.colors.surface } }),
      text({ id: "rotation-slow-value", frame: [868, 402, 304, 62], text: "243 d", textStyle: { base: theme.textStyles.metric, color: theme.colors.yellow, fontSize: 48 } }),
      text({ id: "rotation-slow-copy", frame: [868, 470, 304, 48], text: "金星：约 243 个地球日，且逆向自转", textStyle: { base: theme.textStyles.body, color: theme.colors.surface } }),
      roundRect({
        id: "rotation-retrograde",
        frame: [868, 548, 304, 48],
        style: { fill: theme.colors.red, stroke: { color: theme.colors.surface, width: 1 }, borderRadius: 0 },
        textFrame: {
          padding: 10, text: "逆行自转：金星 / 天王星", textStyle: { base: theme.textStyles.small, color: theme.colors.white, fontWeight: "bold" }, textAlign: "center", verticalAnchor: "middle" },
        animation: { effect: "fade", start: "afterPrevious", duration: 300 },
      }),
      text({ id: "rotation-note", frame: [48, 636, 1152, 20], text: `换算：地球日 = |自转小时| ÷ 24。水星约 ${formatNumber(rotationDays(1407.6), 1)} 个地球日。`, textStyle: theme.textStyles.code }),
    ],
  });
}
