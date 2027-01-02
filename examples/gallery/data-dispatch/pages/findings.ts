import { libraryIcon } from "@faslide/sdk/icons";
import { line, rect, roundRect, text } from "@faslide/sdk";
import theme from "../theme";
import { dispatchSlide } from "../ui/frame";

const FINDINGS = [
  { id: "heat", value: "464°C / 167°C", title: "温度并不随距离单调变化", copy: "金星比水星离太阳更远，但事实表中的平均温度更高。", color: theme.colors.red, icon: "thermometer" },
  { id: "day", value: "9.9 h", title: "木星拥有最短的一天", copy: "它的自转周期不到 10 小时，比地球快约 2.4 倍。", color: theme.colors.blue, icon: "clock" },
  { id: "moons", value: "274", title: "土星的卫星家族最大", copy: "按本次事实表快照，土星已确认卫星数量为 274 颗。", color: theme.colors.green, icon: "moon" },
] as const;

export function findingsSlide() {
  return dispatchSlide({
    id: "findings",
    index: "09",
    label: "EDITORIAL / 三条读数",
    notes: "编辑性总结：温度异常、最短一天、最多卫星。",
    children: [
      text({ id: "findings-title", frame: [48, 84, 1000, 54], text: "三条值得带走读数", textStyle: theme.textStyles.title }),
      text({ id: "findings-subtitle", frame: [48, 142, 1080, 28], text: "不只展示数据，也指出数据之间最有意思的关系。", textStyle: theme.textStyles.body }),
      ...FINDINGS.flatMap((finding, index) => {
        const y = 194 + index * 146;
        return [
          rect({ id: `finding-panel-${finding.id}`, frame: [48, y, 1152, 126], style: { fill: theme.colors.surface, stroke: { color: theme.colors.ink, width: 1.5 } } }),
          rect({ id: `finding-bar-${finding.id}`, frame: [48, y, 12, 126], style: { fill: finding.color, stroke: "none" } }),
          libraryIcon({ icon: finding.icon, frame: [84, y + 43, 44, 44], style: { stroke: { color: finding.color, width: 1.6 } } }),
          text({ id: `finding-value-${finding.id}`, frame: [152, y + 34, 328, 58], text: finding.value, textStyle: { base: theme.textStyles.metric, color: finding.color, fontSize: finding.value.length > 8 ? 32 : 44 }, textAlign: "right" }),
          line({ id: `finding-divider-${finding.id}`, from: [512, y + 24], to: [512, y + 102], style: { stroke: { color: theme.colors.border, width: 1 } } }),
          text({ id: `finding-title-${finding.id}`, frame: [548, y + 22, 560, 34], text: finding.title, textStyle: { base: theme.textStyles.body, fontSize: 21, fontWeight: "bold" } }),
          text({ id: `finding-copy-${finding.id}`, frame: [548, y + 64, 560, 44], text: finding.copy, textStyle: theme.textStyles.small }),
          roundRect({
            id: `finding-index-${finding.id}`,
            frame: [1136, y + 18, 40, 32],
            style: { fill: finding.color, stroke: "none", borderRadius: 0 },
            textFrame: {
              padding: 4, text: `0${index + 1}`, textStyle: { base: theme.textStyles.code, color: theme.colors.white, fontWeight: "bold" }, textAlign: "center", verticalAnchor: "middle" },
            animation: { effect: "fade", duration: 220, delay: index * 120 },
          }),
        ];
      }),
    ],
  });
}
